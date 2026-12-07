// Leitura das fotos dos pedidos por IA (substitui o "sample" do Claude).
// A chave da Anthropic fica em segredo no Supabase (ANTHROPIC_API_KEY); o app nunca a vê.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const MODELOS: Record<string, string> = {
  // "default" = leitura de pedido; "rapido" = tarefas simples. Troque aqui ou pelos segredos.
  default: Deno.env.get("IA_MODELO") ?? "claude-haiku-5-5",
  rapido: Deno.env.get("IA_MODELO_RAPIDO") ?? "claude-haiku-5-5",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    // só usuário logado e ativo
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return json({ erro: "não autenticado" }, 401);
    if (!Deno.env.get("ANTHROPIC_API_KEY")) return json({ erro: "chave da IA não configurada" }, 503);

    const { prompt, imagens = [], modelTier = "default" } = await req.json();
    if (!prompt || typeof prompt !== "string") return json({ erro: "prompt vazio" }, 400);
    if (imagens.length > 4) return json({ erro: "no máximo 4 imagens" }, 400);

    const content: unknown[] = imagens.map((im: { data: string; tipo: string }) => ({
      type: "image",
      source: { type: "base64", media_type: im.tipo || "image/jpeg", data: im.data },
    }));
    content.push({ type: "text", text: prompt + "\n\nResponda somente com o JSON pedido, sem texto antes ou depois." });

    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: MODELOS[modelTier] ?? MODELOS.default,
        max_tokens: 2000,
        messages: [{ role: "user", content }],
      }),
    });
    if (!r.ok) return json({ erro: "IA indisponível", status: r.status, detalhe: (await r.text()).slice(0, 300) }, 502);
    const out = await r.json();
    const texto = (out.content ?? []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("");
    const m = texto.match(/[\[{][\s\S]*[\]}]/);
    if (!m) return json({ erro: "resposta sem JSON" }, 502);
    return json({ resultado: JSON.parse(m[0]) });
  } catch (e) {
    return json({ erro: String(e) }, 500);
  }
});

function json(b: unknown, status = 200) {
  return new Response(JSON.stringify(b), { status, headers: { ...CORS, "content-type": "application/json" } });
}
