-- Só usuário ATIVO no BRad lê dados (desativado ou conta sem perfil não lê nada)
create or replace function public.ativo_brad() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists(select 1 from perfis where id = auth.uid() and ativo)
$$;
revoke execute on function public.ativo_brad() from anon, public;
grant execute on function public.ativo_brad() to authenticated;

drop policy docs_ler on public.docs;
create policy docs_ler on public.docs for select to authenticated using (
  public.ativo_brad() and case col
    when 'pedidos' then not public.so_proprios() or public.pedido_meu(data)
    when 'processos' then public.tem_modulo('ger')
    else true end);

-- perfis: cada um sempre lê o próprio (para o app saber se está desativado); os demais só se ativo
drop policy perfis_ler on public.perfis;
create policy perfis_ler on public.perfis for select to authenticated using (id = auth.uid() or public.ativo_brad());

-- fotos e vídeos: só usuário ativo vê e envia
drop policy midias_ler on storage.objects;
create policy midias_ler on storage.objects for select to authenticated using (bucket_id = 'midias' and public.ativo_brad());
drop policy midias_enviar on storage.objects;
create policy midias_enviar on storage.objects for insert to authenticated with check (bucket_id = 'midias' and public.ativo_brad());

-- numeração da rota para vendedores: só usuário ativo
create or replace function public.rota_paradas(p_rota text, p_data text)
returns setof jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', id) || (data - array(select k from jsonb_object_keys(data) k
           where k not in ('rota','data','saida','rotaOrdem','numero','status','endereco','localGps','redesp','cidade','endManual','fonte')))
         || case when coalesce(data->>'endManual','') <> 'true' and data ? 'obs' then jsonb_build_object('obs', data->'obs') else '{}'::jsonb end
  from docs where col = 'pedidos' and public.ativo_brad()
    and data->>'rota' = p_rota and data->>'data' = p_data and data->>'status' <> 'cancelado'
$$;
