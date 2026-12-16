# Gera publico/index.html a partir do jogo da versão Claude, trocando o que depende da plataforma.
import sys
src = sys.argv[1] if len(sys.argv) > 1 else '../ogt-lite/index.html'
s = open(src).read()
def r(x, y, cnt=1):
    global s
    assert s.count(x) == cnt, (s.count(x), x[:90]); s = s.replace(x, y)
r('<script>', '<script src="/plataforma.js"></script>\n<script>')
r('  <claude-people></claude-people>\n  <claude-share></claude-share>\n', '  <button class="topo-btn" id="sairConta" title="Sair da conta" style="width:auto;padding:0 .7rem;font-size:.85rem">Sair</button>\n')
r('<head>', '<head>\n<link rel="manifest" href="/manifest.webmanifest">\n<link rel="icon" href="/icone.svg" type="image/svg+xml">\n<meta name="theme-color" content="#3b2a55">')
# r("Compartilhe esta página (botão Compartilhar no topo) e dê acesso de Contribuidor ou Editor.", "Mande o endereço deste site para seus amigos: eles criam uma conta e entram na mesa.")
r("""if (!window.claude?.use) { aviso('<b>Abra esta página pelo Claude</b> para jogar: a mesa, o Mestre e o salvamento dependem da sua conta.'); return; }""", """if (!window.claude?.use) { aviso('<b>Não foi possível carregar o jogo.</b> Recarregue a página.'); return; }
  $('#sairConta')?.addEventListener('click', () => fetch('/api/sair', { method: 'POST' }).finally(() => location.reload()));
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});""")
r("""'Entre na sua conta Claude para abrir mesas.'""", """'Entre na sua conta para abrir mesas.'""")
r("""'Seu acesso no Claude é só de leitura: você entra em mesas como convidado, mas não abre novas. Para abrir, peça acesso de Contribuidor.'""", """'Sem permissão para salvar. Entre de novo na sua conta.'""")
r("""'Você não autorizou esta página a usar o Claude.'""", """'O Mestre de IA não está configurado neste site (falta a chave da IA).'""")
r("""'Limite de uso do Claude atingido. Tente daqui a pouco.'""", """'Limite de uso do Mestre atingido. Tente daqui a pouco.'""")
r("""'<b>Este link só abre o jogo para quem foi convidado.</b> Entre na sua conta Claude e peça ao dono da mesa para convidar o seu e-mail como Editor (só ter o link não basta).'""", """'<b>Entre na sua conta</b> para ver e jogar nas mesas.'""")
r("""<button class="btn sm" id="instalar" hidden style="background:var(--sol);color:#2b1d14">Instalar no PC</button>""", """<button class="btn sm" id="instalar" hidden style="background:var(--sol);color:#2b1d14">Instalar app</button>""")
s = s.replace("""  use('desktop').then(""", """  addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); const b = $('#instalar'); b.hidden = false; b.onclick = () => { ev.prompt(); b.hidden = true; }; });
  use('desktop').then(""", 1)
open('publico/index.html', 'w').write(s)
import shutil, os
shutil.copyfile(os.path.join(os.path.dirname(src) or '.', 'mapa.jpg'), 'publico/mapa.jpg')
print('publico/index.html gerado')
