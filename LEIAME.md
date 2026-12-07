# Brad — Pedidos e Entregas (BR Ferro e Aço)

App de pedidos, corte, colagem, rotas e entregas. Roda no navegador, no Windows (instalado pelo Chrome/Edge),
no Android (app gerado pelo GitHub) e no iPhone (Safari → Adicionar à Tela de Início).

Endereço: https://ricardofavarinjusto-smi.github.io/brad/

## Pastas
- `web/` — o app (HTML, CSS, JavaScript). `web/config.js` recebe o endereço do Supabase e o token do Mapbox.
- `web/js/00-supabase.js` — ponte entre o app e o Supabase (banco, login, fotos, IA, mapas).
- `web/sw.js` — entrega as fotos e vídeos com o login de quem está usando.
- `supabase/migrations/` — estrutura do banco com as permissões conferidas no servidor.
- `supabase/functions/ia` — leitura das fotos dos pedidos pela IA (chave da Anthropic em segredo no Supabase).
- `supabase/functions/usuarios` — cadastro de usuários (só master).
- `.github/workflows/` — publica o app (site), gera o app de Android e aplica o banco no Supabase.
- `tests/` — testes automáticos.

## Passo a passo da virada
1. Supabase: aplicar `supabase/migrations`, publicar as funções `ia` e `usuarios`, guardar o segredo `ANTHROPIC_API_KEY`.
2. Preencher `web/config.js` (URL do projeto, anon key, token pk. do Mapbox).
3. GitHub: enviar este projeto, ligar o GitHub Pages (Actions) e rodar "App Android".
4. App antigo (Claude): Gerencial → Cadastro → Migração → Exportar tudo.
5. Brad: primeiro acesso cria o master; Gerencial → Cadastro → Migração → Importar os arquivos.
6. Passar as senhas provisórias à equipe; cada um troca tocando no próprio nome.
7. Tirar o compartilhamento do app antigo no claude.ai.
