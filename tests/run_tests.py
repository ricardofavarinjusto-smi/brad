"""Testes automáticos do app Pedidos e Entregas (Brad).

Como rodar (na pasta do app):  python3 -m http.server 8766 &  python3 tests/run_tests.py
Cada teste abre o app do zero, com dados de teste próprios (nada de dados reais),
usando um banco simulado (tests/mock.js) no lugar do banco do Claude.
"""
import datetime, hashlib, json, sys, traceback
from playwright.sync_api import sync_playwright

URL = 'http://localhost:8766/index.html'
CHROME = '/usr/bin/google-chrome'
HOJE = datetime.date.today().isoformat()
MOCK = open(__file__.rsplit('/', 1)[0] + '/mock.js').read()

# ---------- fábricas de dados ----------
def hash_antigo(login, senha):
    return hashlib.sha256(f'bf:{login}:{senha}'.encode()).hexdigest()

def pedido(id, **kw):
    p = dict(id=id, numero=1000 + len(id) * 7 + sum(map(ord, id)) % 500, nota='', cliente='Cliente ' + id,
             status='novo', rota='STI FOZ', data=HOJE, cidade='Medianeira', loja='Matriz',
             endereco='Rua Teste, 100', hist=[])
    p.update(kw)
    return p

def usuario(login, perms, senha='123456', **kw):
    u = dict(login=login, nome=login.title(), hash=hash_antigo(login, senha), perms=perms)
    u.update(kw)
    return u

def montar_mock(pedidos=(), usuarios=(), rotasdia=None, dono=False):
    m = MOCK.replace('// seed a user', 'store.pedidos=' + json.dumps({p['id']: p for p in pedidos}) + ';'
                     + ('store.rotasdia=' + json.dumps(rotasdia) + ';' if rotasdia else ''))
    m = m.replace("perms:['consulta','relatorio']}};", "perms:['consulta','relatorio']}};Object.assign(store.usuarios,"
                  + json.dumps({u['login']: u for u in usuarios}) + ");")
    m = m.replace("const owner=localStorage.getItem('mockOwner')==='1';", f"const owner={'true' if dono else 'false'};")
    return m

class App:
    def __init__(self, browser, largura=900, **dados):
        self.ctx = browser.new_context(viewport={'width': largura, 'height': 900})
        self.ctx.add_init_script(montar_mock(**dados))
        self.pg = self.ctx.new_page()
        self.erros = []
        self.pg.on('pageerror', lambda e: self.erros.append(str(e)))
        self.pg.on('dialog', lambda d: d.accept())
        self.pg.goto(URL)
        self.pg.wait_for_timeout(700)

    def entrar_dono(self):
        self.pg.click('#ldonoBtn'); self.pg.wait_for_timeout(300)

    def entrar(self, login, senha='123456'):
        self.pg.fill('#lusr', login); self.pg.fill('#lsen', senha)
        self.pg.click('#flogin button[type=submit]'); self.pg.wait_for_timeout(700)

    def js(self, code):
        return self.pg.evaluate(code)

    def fechar(self):
        assert not self.erros, 'erros de JavaScript na página: ' + '; '.join(self.erros)
        self.ctx.close()

# ---------- testes ----------
TESTES = []
def teste(nome):
    def reg(fn):
        TESTES.append((nome, fn)); return fn
    return reg

@teste('deve recusar login quando a senha está errada')
def _(b):
    a = App(b, usuarios=[usuario('joao', ['mod:log', 'lista'])])
    a.entrar('joao', 'errada')
    assert a.pg.is_visible('#lmsg') and 'incorretos' in a.pg.inner_text('#lmsg')
    a.fechar()

@teste('deve aceitar senha nova (pbkdf2) e senha antiga (sha256)')
def _(b):
    a = App(b, dono=True)
    ok = a.js("""async()=>{const h=await hash('maria','segredo1');
      return [await confereSenha({login:'maria',hash:h},'segredo1'),await confereSenha({login:'maria',hash:h},'outra'),
              await confereSenha({login:'ana',hash:await hashAntigo('ana','x1')},'x1')]}""")
    assert ok == [True, False, True], ok
    a.fechar()

@teste('deve esconder Foto/print e + Manual quando o usuário não tem "Incluir pedidos"')
def _(b):
    a = App(b, usuarios=[usuario('sem', ['mod:log', 'lista']), usuario('com', ['mod:log', 'lista', 'incluir'])])
    a.entrar('sem')
    assert not a.pg.is_visible('#novo') and not a.pg.is_visible('#foto') and not a.pg.is_visible('#phint')
    assert a.js("(()=>{abrir();return document.getElementById('dlg').open})()") is False
    a.fechar()
    a = App(b, usuarios=[usuario('com', ['mod:log', 'lista', 'incluir'])])
    a.entrar('com')
    assert a.pg.is_visible('#novo') and a.pg.is_visible('#foto')
    a.fechar()

@teste('deve liberar Processos só para quem tem o módulo Gerencial')
def _(b):
    a = App(b, usuarios=[usuario('ger', ['mod:ger', 'relatorio']), usuario('log', ['mod:log', 'lista'])])
    a.entrar('ger'); assert a.js("pode('processos')") is True; a.fechar()
    a = App(b, usuarios=[usuario('log', ['mod:log', 'lista'])])
    a.entrar('log'); assert a.js("pode('processos')") is False; a.fechar()

@teste('deve registrar a mudança de status em Processos e desfazer')
def _(b):
    a = App(b, dono=True, pedidos=[pedido('p1', nota='374187', cliente='Elane')])
    a.entrar_dono()
    a.js("""async()=>{await mudar(todosPedidos.find(x=>x.id==='p1'),'corte');await new Promise(r=>setTimeout(r,200));
      const o=todosPedidos.find(x=>x.id==='p1');await salvar({...o,endereco:'Rua B, 200'})}""")
    a.pg.wait_for_timeout(300)
    a.pg.click('[data-modk=ger]'); a.pg.click('#nav [data-m=processos]'); a.pg.wait_for_timeout(400)
    assert a.pg.locator('.procrow', has_text='Status').count() == 1
    a.pg.locator('.procrow', has_text='Status').locator('[data-prdesf]').click(); a.pg.wait_for_timeout(500)
    st, end = a.js("(()=>{const p=todosPedidos.find(x=>x.id==='p1');return [p.status,p.endereco]})()")
    assert st == 'novo' and end == 'Rua B, 200', (st, end)
    a.fechar()

@teste('deve mostrar ao motorista só as rotas dele que estão Na rota')
def _(b):
    peds = [pedido('a', status='rota', rota='STI FOZ', telefone='45999887766'),
            pedido('b', status='rota', rota='CASCAVEL'),
            pedido('c', status='novo', rota='STI FOZ')]
    a = App(b, largura=420, pedidos=peds, usuarios=[usuario('carlos', ['mod:ent', 'entregas'])],
            rotasdia={'sti-foz_' + HOJE: dict(nome='STI FOZ', data=HOJE, saida=1, motorista='Carlos', veiculo='ABC1D23')})
    a.entrar('carlos')
    titulos = a.pg.locator('#entregas .entcard h2').all_inner_texts()
    assert titulos == ['STI FOZ'], titulos
    assert a.pg.locator('#entregas a.wa').first.get_attribute('href') == 'https://wa.me/5545999887766'
    a.fechar()

@teste('deve registrar entrega parcial com o que faltou')
def _(b):
    peds = [pedido('a', status='rota'), pedido('b', status='rota', endereco='Rua 2')]
    a = App(b, largura=420, pedidos=peds, usuarios=[usuario('carlos', ['mod:ent', 'entregas'])],
            rotasdia={'sti-foz_' + HOJE: dict(nome='STI FOZ', data=HOJE, saida=1, motorista='Carlos')})
    a.entrar('carlos')
    a.pg.locator('[data-entok]').first.click(); a.pg.click('[data-et=parcial]')
    a.pg.click('[data-et=okparc]'); a.pg.wait_for_timeout(200)
    assert a.js("todosPedidos.filter(x=>x.status==='entregue').length") == 0, 'não deve aceitar parcial sem o que faltou'
    a.pg.fill('#etFalta', '10 telhas'); a.pg.click('[data-et=okparc]'); a.pg.wait_for_timeout(500)
    ep = a.js("(()=>{const p=todosPedidos.find(x=>x.status==='entregue');return p&&p.entParcial&&p.entParcial.falta})()")
    assert ep == '10 telhas', ep
    a.fechar()

@teste('deve achar pedidos repetidos e complementos igual ao cálculo antigo (regressão do índice)')
def _(b):
    peds = [pedido('a', nota='370001'), pedido('b', nota='370001', status='colagem'),
            pedido('c', nota='370002', obs='complemento do pedido nº 370001'),
            pedido('d', nota='370003', status='entregue'), pedido('e', nota='370003')]
    a = App(b, dono=True, pedidos=peds)
    a.entrar_dono()
    r = a.js("""(()=>{const g=id=>todosPedidos.find(x=>x.id===id);
      return {dupA:dupsDe(g('a')).map(x=>x.id),dupE:dupsDe(g('e')).map(x=>x.id),
              ligA:[...ligados(g('a')).matchAll(/data-ped="([^"]+)"/g)].map(x=>x[1]),
              ligC:[...ligados(g('c')).matchAll(/data-ped="([^"]+)"/g)].map(x=>x[1])}})()""")
    assert r == {'dupA': ['b'], 'dupE': [], 'ligA': ['c'], 'ligC': ['a']}, r
    a.fechar()

@teste('deve abrir o módulo no topo da página')
def _(b):
    a = App(b, dono=True, pedidos=[pedido(f'p{i}') for i in range(30)])
    a.entrar_dono()
    a.js("window.scrollTo(0,document.body.scrollHeight)")
    a.pg.click('[data-modk=ger]'); a.pg.wait_for_timeout(200)
    assert a.js('scrollY') == 0
    a.fechar()

@teste('deve aplicar as liberações da função ao usuário e propagar quando a função muda')
def _(b):
    a = App(b, dono=True)
    a.entrar_dono()
    a.pg.click('[data-modk=ger]'); a.pg.click('#nav [data-m=cadastro]'); a.pg.click('[data-csec=usuarios]')
    a.pg.click('[data-usub=funcoes]'); a.pg.fill('[data-cf=nome]', 'Vendedor')
    a.pg.check('#cad-funcoes [data-perm="mod:log"]'); a.pg.uncheck('#cad-funcoes [data-perm=rota]'); a.pg.uncheck('#cad-funcoes [data-perm=consulta]')
    a.pg.click('[data-fsave]'); a.pg.wait_for_timeout(300)
    a.pg.click('[data-usub=usuarios]'); a.pg.click('[data-unovo]')
    a.pg.fill('[data-cu=nome]', 'Teste'); a.pg.fill('[data-cu=login]', 'tv'); a.pg.fill('[data-cu=senha]', '123456')
    a.pg.select_option('[data-cu=funcao]', label='Vendedor'); a.pg.click('[data-usave]'); a.pg.wait_for_timeout(400)
    assert a.js("usuarios.find(u=>u.login==='tv').perms") == ['mod:log', 'lista', 'incluir']
    a.pg.click('[data-usub=funcoes]'); a.pg.click('[data-fedit]'); a.pg.check('#cad-funcoes [data-perm=rota]')
    a.pg.click('[data-fsave]'); a.pg.wait_for_timeout(500)
    assert 'rota' in a.js("usuarios.find(u=>u.login==='tv').perms")
    a.fechar()

def main():
    falhas = 0
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME)
        for nome, fn in TESTES:
            try:
                fn(b); print('✓', nome)
            except Exception as e:
                falhas += 1; print('✗', nome, '\n   ', (str(e) or traceback.format_exc()).strip().splitlines()[-1])
        b.close()
    print(f'\n{len(TESTES) - falhas}/{len(TESTES)} testes passaram')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
