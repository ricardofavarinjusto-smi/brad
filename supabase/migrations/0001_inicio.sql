-- Brad (Pedidos e Entregas) — estrutura inicial do banco no Supabase.
-- As liberações agora são conferidas NO SERVIDOR (RLS), não só na tela.

-- ---------- perfis dos usuários (ligados ao login do Supabase) ----------
create table public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  login text unique not null,
  nome text not null,
  perms text[] not null default '{}',   -- 'master' ou 'mod:log','lista','incluir','rota',... (mesmas chaves do app)
  vendedor text default '',
  funcao text,                           -- id da função (config/funcoes)
  ativo boolean not null default true,
  atualizado timestamptz not null default now()
);
alter table public.perfis enable row level security;

-- liberações de quem está chamando (security definer para não cair em recursão de RLS)
create or replace function public.minhas_perms() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce((select perms from perfis where id = auth.uid() and ativo), '{}')
$$;
create or replace function public.eh_master() returns boolean
language sql stable security definer set search_path = public as $$
  select 'master' = any(public.minhas_perms())
$$;
create or replace function public.tem(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.eh_master() or p = any(public.minhas_perms())
$$;
-- "somente visualização": não grava nada
create or replace function public.pode_gravar() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists(select 1 from perfis where id = auth.uid() and ativo)
         and (public.eh_master() or not ('leitura' = any(public.minhas_perms())))
$$;
-- módulo liberado (usuários antigos sem 'mod:' seguem pelas liberações internas)
create or replace function public.tem_modulo(m text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.eh_master() or ('mod:' || m) = any(public.minhas_perms())
         or not exists(select 1 from unnest(public.minhas_perms()) x where x like 'mod:%')
$$;

create policy perfis_ler on public.perfis for select to authenticated using (true);
create policy perfis_master on public.perfis for all to authenticated using (public.eh_master()) with check (public.eh_master());

-- ---------- documentos do app (mesmo formato do banco do Claude: coleção + id + dados) ----------
create table public.docs (
  col text not null,
  id text not null,
  data jsonb not null default '{}',
  atualizado timestamptz not null default now(),
  primary key (col, id)
);
create index docs_col_idx on public.docs (col);
create index docs_pedidos_status_idx on public.docs ((data->>'status')) where col = 'pedidos';
create index docs_processos_t_idx on public.docs ((data->>'t')) where col = 'processos';
alter table public.docs enable row level security;

-- pedido do próprio vendedor (para quem tem "ver somente os pedidos que ele emitiu")
create or replace function public.pedido_meu(d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from perfis p where p.id = auth.uid() and (
    d->>'criadoPor' = p.login
    or lower(coalesce(d->>'vendedor','')) = lower(coalesce(nullif(p.vendedor,''), p.nome))))
$$;

create policy docs_ler on public.docs for select to authenticated using (
  case col
    when 'pedidos' then public.eh_master() or not ('proprios' = any(public.minhas_perms())) or public.pedido_meu(data)
    when 'processos' then public.tem_modulo('ger')
    else true end);

create policy docs_incluir on public.docs for insert to authenticated with check (
  public.pode_gravar() and case col
    when 'pedidos' then public.tem('incluir')
    when 'config' then public.eh_master() or id not in ('funcoes')
    else true end);

create policy docs_alterar on public.docs for update to authenticated
  using (public.pode_gravar() and (col <> 'pedidos' or public.eh_master() or not ('proprios' = any(public.minhas_perms())) or public.pedido_meu(data)))
  with check (public.pode_gravar() and (col <> 'config' or id <> 'funcoes' or public.eh_master())
              and (col <> 'processos' or public.tem_modulo('ger')));

create policy docs_excluir on public.docs for delete to authenticated using (
  public.pode_gravar() and case col
    when 'pedidos' then public.eh_master() or public.tem('lista')
    when 'processos' then public.eh_master()
    else true end);

-- Processos não pode ser alterado por quem não é do Gerencial: só se grava inclusão (insert) e o "desfeito".
-- (a policy docs_alterar já exige o módulo Gerencial para alterar processos)

-- atualização parcial: junta os campos e remove os que vierem null (como o update do banco do Claude)
create or replace function public.doc_mesclar(p_col text, p_id text, p_patch jsonb) returns void
language plpgsql security invoker set search_path = public as $$
begin
  update docs set data = (data || p_patch)
                       - (select coalesce(array_agg(k), '{}') from jsonb_each(p_patch) e(k, v) where v = 'null'::jsonb),
                  atualizado = now()
   where col = p_col and id = p_id;
  if not found then raise exception 'documento % / % não encontrado', p_col, p_id; end if;
end $$;

-- número do pedido: sequência no servidor (dois aparelhos nunca pegam o mesmo número)
create sequence public.numero_pedido start 1001;
create or replace function public.proximo_numero() returns bigint
language plpgsql security definer set search_path = public as $$
declare n bigint; maior bigint;
begin
  if not public.tem('incluir') then raise exception 'sem liberação para incluir pedidos'; end if;
  select coalesce(max((data->>'numero')::bigint), 1000) into maior from docs where col = 'pedidos';
  n := nextval('numero_pedido');
  if n <= maior then perform setval('numero_pedido', maior + 1); n := maior + 1; end if;
  return n;
end $$;

-- tempo real: o app recebe as mudanças na hora
alter publication supabase_realtime add table public.docs;
alter publication supabase_realtime add table public.perfis;
alter table public.docs replica identity full;

-- ---------- fotos e vídeos ----------
insert into storage.buckets (id, name, public) values ('midias', 'midias', false) on conflict do nothing;
create policy midias_ler on storage.objects for select to authenticated using (bucket_id = 'midias');
create policy midias_enviar on storage.objects for insert to authenticated with check (bucket_id = 'midias' and public.pode_gravar());
create policy midias_apagar on storage.objects for delete to authenticated using (bucket_id = 'midias' and public.eh_master());

-- tela de entrada: saber se já existe algum usuário (para mostrar o "primeiro acesso")
create or replace function public.existem_usuarios() returns boolean
language sql stable security definer set search_path = public as $$ select exists(select 1 from perfis) $$;
grant execute on function public.existem_usuarios() to anon, authenticated;

-- gravação inteira de um documento: altera se já existe (regras de alteração), inclui se não existe (regras de inclusão)
create or replace function public.doc_gravar(p_col text, p_id text, p_data jsonb) returns void
language plpgsql security invoker set search_path = public as $$
begin
  update docs set data = p_data, atualizado = now() where col = p_col and id = p_id;
  if not found then insert into docs(col, id, data) values (p_col, p_id, p_data); end if;
end $$;
