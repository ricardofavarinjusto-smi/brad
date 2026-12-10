-- numeração das paradas da rota inteira, para quem só enxerga os próprios pedidos (sem nome do cliente nem valores)
create or replace function public.rota_paradas(p_rota text, p_data text)
returns setof jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', id) || (data - array(select k from jsonb_object_keys(data) k
           where k not in ('rota','data','saida','rotaOrdem','numero','status','endereco','localGps','redesp','cidade','endManual','fonte')))
         || case when coalesce(data->>'endManual','') <> 'true' and data ? 'obs' then jsonb_build_object('obs', data->'obs') else '{}'::jsonb end
  from docs where col = 'pedidos' and auth.uid() is not null
    and data->>'rota' = p_rota and data->>'data' = p_data and data->>'status' <> 'cancelado'
$$;
revoke execute on function public.rota_paradas(text, text) from anon, public;
grant execute on function public.rota_paradas(text, text) to authenticated;
