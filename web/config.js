/* Configuração do Brad. Preenchida na migração com os dados do projeto Supabase e do Mapbox.
   A "anonKey" e o token "pk." do Mapbox são públicos por natureza (ficam no app de qualquer jeito);
   a proteção dos dados está nas permissões do banco (RLS). Nunca coloque aqui a chave service_role nem a da Anthropic. */
window.BRAD_CFG = {
  supabaseUrl: 'https://idkvgxcdblxqxisdywpo.supabase.co',
  anonKey: 'sb_publishable_bI_I_GuQj5wCad0AAwJnDQ_wlH3Bpep',
  mapboxToken: '', // fica no banco (config/mapbox), para não ir para o código público
};
