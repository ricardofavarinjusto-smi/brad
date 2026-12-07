-- "Somente visualizar" no Corte/Colagem: quem tem essa liberação só enxerga os pedidos próprios
create or replace function public.so_proprios() returns boolean
language sql stable security definer set search_path = public as $$
  select not public.eh_master() and public.minhas_perms() && array['proprios','verCorte','verColagem']
$$;
revoke execute on function public.so_proprios() from anon, public;
grant execute on function public.so_proprios() to authenticated;
drop policy docs_ler on public.docs;
create policy docs_ler on public.docs for select to authenticated using (
  case col
    when 'pedidos' then not public.so_proprios() or public.pedido_meu(data)
    when 'processos' then public.tem_modulo('ger')
    else true end);
