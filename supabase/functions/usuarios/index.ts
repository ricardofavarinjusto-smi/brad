// Cadastro de usuários (só usuário master). Cria/edita o login no Supabase Auth e o perfil com as liberações.
// Login do app "anapaula" vira o e-mail interno "anapaula@brad.local" (ninguém precisa de e-mail de verdade).
// verify_jwt desligado porque o primeiro acesso (criar o master) acontece antes de existir login;
// a função confere o login sozinha e só libera sem login quando ainda não há nenhum usuário.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const DOMINIO = "brad.local";
const SENHA_MIN = 6;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const quem = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: { user } } = await quem.auth.getUser();
    const { count } = await admin.from("perfis").select("id", { count: "exact", head: true });
    const primeiroAcesso = (count ?? 0) === 0;
    if (!primeiroAcesso) {
      if (!user) return json({ erro: "não autenticado" }, 401);
      const { data: eu } = await admin.from("perfis").select("perms,ativo").eq("id", user.id).single();
      if (!eu?.ativo || !eu.perms?.includes("master")) return json({ erro: "só usuário master cadastra usuários" }, 403);
    }

    const b = await req.json();
    const login = String(b.login ?? "").trim().toLowerCase().replace(/\s+/g, "");
    if (!/^[a-z0-9._-]{2,40}$/.test(login)) return json({ erro: "login inválido" }, 400);
    const email = `${login}@${DOMINIO}`;
    const { data: atual } = await admin.from("perfis").select("id,perms").eq("login", login).maybeSingle();

    if (b.acao === "excluir") {
      if (primeiroAcesso) return json({ erro: "nada a excluir" }, 400);
      if (!atual) return json({ ok: true });
      if (atual.id === user?.id) return json({ erro: "você não pode excluir o seu próprio usuário" }, 400);
      if (atual.perms?.includes("master")) {
        const { count: m } = await admin.from("perfis").select("id", { count: "exact", head: true }).contains("perms", ["master"]);
        if ((m ?? 0) <= 1) return json({ erro: "este é o último usuário master" }, 400);
      }
      await admin.auth.admin.deleteUser(atual.id);
      return json({ ok: true });
    }

    // salvar (criar ou atualizar)
    const perms: string[] = primeiroAcesso ? ["master"] : (Array.isArray(b.perms) ? b.perms.map(String) : []);
    const perfil = {
      login, nome: String(b.nome ?? login).trim(), perms,
      vendedor: String(b.vendedor ?? ""), funcao: b.funcao ?? null, atualizado: new Date().toISOString(),
    };
    if (b.senha != null && b.senha !== "" && String(b.senha).length < SENHA_MIN)
      return json({ erro: `a senha precisa ter pelo menos ${SENHA_MIN} caracteres` }, 400);

    let id = atual?.id;
    if (!id) {
      if (!b.senha) return json({ erro: "informe a senha" }, 400);
      const { data, error } = await admin.auth.admin.createUser({ email, password: String(b.senha), email_confirm: true });
      if (error) return json({ erro: error.message }, 400);
      id = data.user.id;
    } else if (b.senha) {
      const { error } = await admin.auth.admin.updateUserById(id, { password: String(b.senha) });
      if (error) return json({ erro: error.message }, 400);
    }
    const { error } = await admin.from("perfis").upsert({ id, ...perfil });
    if (error) return json({ erro: error.message }, 400);
    return json({ ok: true, id });
  } catch (e) {
    return json({ erro: String(e) }, 500);
  }
});

function json(b: unknown, status = 200) {
  return new Response(JSON.stringify(b), { status, headers: { ...CORS, "content-type": "application/json" } });
}
