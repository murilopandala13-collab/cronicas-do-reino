// Adaptador: oferece ao jogo os mesmos serviços que ele usa dentro do Claude
// (banco em tempo real, conta, presença, Mestre de IA, voz e ditado), agora pelo servidor do site.
(() => {
  'use strict';
  const api = async (url, corpo) => {
    const r = await fetch(url, corpo === undefined ? { credentials: 'same-origin' } : { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.erro || 'falha'), { code: j.code || (r.status === 429 ? 'rate_limited' : 'invalid_argument'), status: r.status });
    return j;
  };

  // ---------- Login ----------
  let eu = null;
  const pronto = (async () => {
    eu = await api('/api/eu').catch(() => ({ id: null }));
    if (eu.id) return;
    await new Promise((ok) => {
      const st = document.createElement('style');
      st.textContent = `#login{position:fixed;inset:0;z-index:100;display:grid;place-items:center;overflow:auto;background:#141019 radial-gradient(#ffffff0a 1.2px,transparent 1.4px) 0 0/22px 22px;padding:1rem;font-family:Nunito,system-ui,sans-serif;color:#f3efe8}
#login form{width:min(420px,100%);background:#1e1a24;border:1px solid #3a3443;border-radius:22px;box-shadow:0 18px 50px #0009;padding:1.6rem 1.4rem 1.3rem}
#login h1{font-family:Cinzel,Fredoka,Nunito,serif;margin:0 0 .15rem;font-size:1.7rem;color:#f0b35a;text-align:center}
#login h2{margin:1.1rem 0 .8rem;font-size:1.02rem;font-weight:800;color:#f3efe8}
#login .sub{margin:0;color:#a79fb3;font-weight:600;font-size:.88rem;text-align:center}
#login label{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
#login input{display:block;width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:.95rem 1rem;margin:0 0 .7rem;border:1px solid #4a4356;border-radius:14px;background:#1e1a24;color:#f3efe8}
#login input::placeholder{color:#a79fb3}
#login input:focus{outline:2px solid #f0b35a;outline-offset:1px;border-color:#f0b35a}
#login button{font:800 1rem Nunito,system-ui,sans-serif;cursor:pointer;min-height:48px;width:100%;border-radius:999px;margin:0}
#login .principal{margin-top:.5rem;border:0;background:#e8792b;color:#fff}
#login .principal:disabled{opacity:.55;cursor:default}
#login .elo{display:block;width:auto;min-height:44px;margin:.5rem auto 0;background:none;border:0;color:#f3efe8;font-size:.92rem;padding:0 .8rem}
#login .nota{margin:.2rem 0 0;padding:.7rem .8rem;border-radius:12px;background:#2a2532;color:#d8d2e0;font-size:.86rem;line-height:1.45}
#login .sep{height:1px;background:#3a3443;margin:1.1rem 0}
#login .google{display:flex;align-items:center;justify-content:center;gap:.55rem;border:0;background:#2a2532;color:#f3efe8;margin-bottom:.7rem}
#lgGoogle{display:flex;justify-content:center;min-height:44px;margin-bottom:.7rem;color-scheme:light}
#login .outra{border:1.5px solid #f0b35a;background:none;color:#f0b35a}
#login .erro{color:#ff8f7a;font-weight:800;min-height:1.3em;margin:.6rem 0 0;font-size:.9rem;text-align:center}
#login .mudo{position:fixed;top:14px;right:14px;width:48px;height:48px;min-height:0;border-radius:50%;font-size:1.3rem;background:#2a2532;border:1px solid #3a3443;color:#fff}`;
      document.head.append(st);
      const G = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.5z"/><path fill="#34A853" d="M12 23.5c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1-3 0-5.5-2-6.4-4.7H1.8v3A11.5 11.5 0 0 0 12 23.5z"/><path fill="#FBBC05" d="M5.6 14.2a6.9 6.9 0 0 1 0-4.4v-3H1.8a11.5 11.5 0 0 0 0 10.4z"/><path fill="#EA4335" d="M12 5.1c1.7 0 3.2.6 4.4 1.7l3.3-3.3A11.5 11.5 0 0 0 1.8 6.8l3.8 3C6.5 7.1 9 5.1 12 5.1z"/></svg>';
      const f = document.createElement('div'); f.id = 'login';
      f.innerHTML = `<form novalidate><h1>Crônicas do Reino</h1><p class="sub">A taverna está aberta.</p><h2 id="lgTitulo">Entrar na taverna</h2>
<label for="lgApelido">Como quer ser chamado</label><input id="lgApelido" maxlength="30" autocomplete="nickname" placeholder="Como quer ser chamado na taverna" hidden>
<label for="lgNome">Nome de usuário ou e-mail</label><input id="lgNome" autocomplete="username" maxlength="120" placeholder="Nome de usuário ou e-mail">
<label for="lgSenha">Senha</label><input id="lgSenha" type="password" autocomplete="current-password" placeholder="Senha">
${eu.convite ? '<label for="lgCod">Código de convite</label><input id="lgCod" autocomplete="off" placeholder="Código de convite (só para conta nova)" hidden>' : ''}
<button class="principal" id="lgEntrar">Entrar</button>
<button type="button" class="elo" id="lgEsqueci">Esqueceu a senha?</button><p class="nota" id="lgNota" hidden>Ainda não existe recuperação automática de senha: o jogo não envia e-mails. Se a sua conta entra pelo Google, use o botão do Google. Se não, crie uma conta nova.</p>
<p class="erro" role="alert"></p><div class="sep"></div>
<div id="lgGoogle" hidden></div><button type="button" class="google" id="lgGoogleOff">${G}<span>Entrar com o Google</span></button>
<p class="nota" id="lgNotaG" hidden style="margin:-.2rem 0 .7rem">A entrada pelo Google ainda está sendo ligada neste servidor. Por enquanto, entre com nome ou e-mail e senha.</p><button type="button" class="outra" id="lgTrocar">Criar nova conta</button></form>`;
      document.body.append(f);
      const q = (x) => f.querySelector(x), erro = q('.erro');
      // Dois modos na mesma tela: entrar numa conta que existe, ou criar uma nova.
      let modo = 'entrar';
      const pintarModo = () => {
        const criar = modo === 'criar';
        q('#lgTitulo').textContent = criar ? 'Criar nova conta' : 'Entrar na taverna';
        q('#lgApelido').hidden = !criar; if (q('#lgCod')) q('#lgCod').hidden = !criar;
        q('#lgNome').placeholder = criar ? 'Nome de usuário ou e-mail para entrar' : 'Nome de usuário ou e-mail';
        q('#lgSenha').placeholder = criar ? 'Senha (4 ou mais caracteres)' : 'Senha'; q('#lgSenha').autocomplete = criar ? 'new-password' : 'current-password';
        q('#lgEntrar').textContent = criar ? 'Criar conta e entrar' : 'Entrar';
        q('#lgTrocar').textContent = criar ? 'Já tenho conta' : 'Criar nova conta';
        q('#lgEsqueci').hidden = criar; if (criar) q('#lgNota').hidden = true; erro.textContent = '';
      };
      q('#lgTrocar').addEventListener('click', () => { modo = modo === 'criar' ? 'entrar' : 'criar'; pintarModo(); (modo === 'criar' ? q('#lgApelido') : q('#lgNome')).focus(); });
      q('#lgEsqueci').addEventListener('click', () => { q('#lgNota').hidden = !q('#lgNota').hidden; });
      q('#lgGoogleOff').addEventListener('click', () => { erro.textContent = ''; const n = q('#lgNotaG'); n.hidden = !n.hidden; });
      // Música calma na entrada (começa no primeiro toque, como o navegador exige) e botão de mudo.
      try {
        const S0 = window.CRSom, mudo = document.createElement('button'); mudo.type = 'button'; mudo.className = 'mudo'; mudo.setAttribute('aria-label', 'Ligar ou desligar a música');
        const pinta = () => { mudo.textContent = S0 && S0.musica ? '🎵' : '🔇'; };
        const tocar = () => { if (!S0 || !f.isConnected) return; S0.desbloquear().then(() => { if (f.isConnected) S0.clima({ humor: 'login', cena: 'lobby', mundo: 'livre' }); }).catch(() => {}); };
        mudo.addEventListener('click', (e) => { e.stopPropagation(); if (!S0) return; S0.musica = !S0.musica; pinta(); tocar(); });
        f.addEventListener('pointerdown', tocar, { once: true }); f.addEventListener('keydown', tocar, { once: true });
        pinta(); f.append(mudo);
      } catch (e) { console.warn('[som]', e); }
      // /api/entrar só devolve id e nome; a configuração de voz e música vem de /api/eu.
      const entrou = async (r) => { eu = { ...r, ...(await api('/api/eu').catch(() => ({}))) }; f.remove(); ok(); };
      // Botão oficial do Google, só quando o servidor tem GOOGLE_CLIENT_ID. Sem ele (ou sem rede até o Google), fica o botão de aviso.
      if (eu.googleClientId) {
        const sc = document.createElement('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true;
        sc.onload = () => {
          try {
            window.google.accounts.id.initialize({ client_id: eu.googleClientId, callback: async (resp) => {
              try { await entrou(await api('/api/entrar/google', { credential: resp.credential, codigo: q('#lgCod')?.value || '' })); }
              catch (err) { erro.textContent = err.message; }
            } });
            const cx = q('#lgGoogle');
            window.google.accounts.id.renderButton(cx, { theme: 'filled_black', size: 'large', text: 'signin_with', shape: 'pill', locale: 'pt-BR', width: Math.min(340, f.querySelector('form').clientWidth - 40) });
            cx.hidden = false; q('#lgGoogleOff').hidden = true;
          } catch (e) { console.warn('[google]', e); }
        };
        document.head.append(sc);
      }
      f.querySelector('form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const nome = q('#lgNome').value.trim(), senha = q('#lgSenha').value;
        if (nome.length < 2) { erro.textContent = 'Escreva o seu nome de usuário ou e-mail.'; q('#lgNome').focus(); return; }
        if (senha.length < 4) { erro.textContent = 'A senha precisa de 4 ou mais caracteres.'; q('#lgSenha').focus(); return; }
        const bt = q('#lgEntrar'); bt.disabled = true; erro.textContent = '';
        try { await entrou(await api('/api/entrar', { nome, senha, modo, apelido: modo === 'criar' ? q('#lgApelido').value.trim() : '', codigo: q('#lgCod')?.value || '' })); }
        catch (err) { erro.textContent = err.message; bt.disabled = false; }
      });
      q('#lgNome').focus();
    });
  })();

  // ---------- Banco local espelhado ----------
  const store = new Map(); const subs = new Set(); let carregado = false;
  const notificar = () => queueMicrotask(() => { for (const f of [...subs]) f(); });
  const copia = (d) => (d === undefined ? undefined : JSON.parse(JSON.stringify(d)));
  const snap = (p) => { const d = store.get(p); return { id: p.split('/').pop(), exists: d !== undefined, data: () => copia(d), metadata: { fromCache: !carregado, hasPendingWrites: false } }; };
  let seq = 0;
  const novoId = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 7);
  const escrever = (op, caminho, dados) => api('/api/db', { op, caminho, dados });
  const docRef = (p) => ({
    id: p.split('/').pop(), path: p,
    get: async () => snap(p),
    set: async (d) => { const v = copia(d); store.set(p, v); notificar(); await escrever('set', p, v); },
    update: async (d) => { if (!store.has(p)) throw Object.assign(new Error('não existe'), { code: 'not_found' }); const v = copia(d); store.set(p, { ...store.get(p), ...v }); notificar(); await escrever('update', p, v); },
    delete: async () => { store.delete(p); notificar(); await escrever('delete', p); },
    acquire: async ({ ttlMs } = {}) => api('/api/trava', { caminho: p, ttlMs }),
    collection: (c) => colRef(p + '/' + c),
    onSnapshot: (prox, erro) => { let ult = null; const f = () => { if (!carregado) return; const s = JSON.stringify(store.get(p) ?? null); if (s !== ult) { ult = s; try { prox(snap(p)); } catch (e) { console.error(e); } } }; subs.add(f); f(); return () => subs.delete(f); },
  });
  const colRef = (p, q = {}) => {
    const lista = () => {
      const prof = p.split('/').length + 1;
      let docs = [...store.keys()].filter((k) => k.startsWith(p + '/') && k.split('/').length === prof).map(snap);
      for (const [campo, opr, val] of q.where || []) docs = docs.filter((d) => { const v = d.data()?.[campo]; return opr === '==' ? v === val : opr === '<' ? v < val : opr === '<=' ? v <= val : opr === '>' ? v > val : opr === '>=' ? v >= val : opr === '!=' ? v !== val : true; });
      if (q.ordem) docs.sort((a, b) => { const x = a.data()?.[q.ordem], y = b.data()?.[q.ordem]; return (x > y ? 1 : x < y ? -1 : 0) * (q.dir === 'desc' ? -1 : 1); });
      if (q.lim) docs = docs.slice(0, q.lim);
      return docs;
    };
    const resultado = (docs, mud = []) => ({ docs, size: docs.length, empty: !docs.length, docChanges: () => mud, metadata: { fromCache: !carregado } });
    return {
      path: p,
      doc: (id) => docRef(p + '/' + (id || novoId())),
      add: async (d) => { const r = docRef(p + '/' + novoId()); await r.set(d); return r; },
      where: (c, o, v) => colRef(p, { ...q, where: [...(q.where || []), [c, o, v]] }),
      orderBy: (c, dir = 'asc') => colRef(p, { ...q, ordem: c, dir }),
      limit: (n) => colRef(p, { ...q, lim: n }),
      get: async () => resultado(lista()),
      onSnapshot: (prox) => {
        let antes = null;
        const f = () => {
          if (!carregado) return;
          const docs = lista(); const agora = new Map(docs.map((d) => [d.id, JSON.stringify(d.data())]));
          if (antes && antes.size === agora.size && [...agora].every(([k, v]) => antes.get(k) === v)) return;
          const mud = docs.filter((d) => !antes || !antes.has(d.id)).map((d) => ({ type: 'added', doc: d }));
          antes = agora; try { prox(resultado(docs, mud)); } catch (e) { console.error(e); }
        };
        subs.add(f); f(); return () => subs.delete(f);
      },
    };
  };
  const db = { doc: docRef, collection: colRef };

  // ---------- Tempo real ----------
  let ouvintesPares = new Set(); let ouvintesVoz = new Set(); let ultimosPares = { peers: [] };
  function conectar() {
    const es = new EventSource('/api/stream');
    es.addEventListener('init', (e) => { store.clear(); for (const [k, v] of Object.entries(JSON.parse(e.data))) store.set(k, v); carregado = true; notificar(); });
    es.addEventListener('doc', (e) => { const { caminho, dados } = JSON.parse(e.data); if (dados === null) store.delete(caminho); else store.set(caminho, dados); notificar(); });
    es.addEventListener('peers', (e) => { ultimosPares = JSON.parse(e.data); for (const f of ouvintesPares) f(ultimosPares); });
    es.addEventListener('voice', (e) => { const data = JSON.parse(e.data); for (const f of ouvintesVoz) f(data); });
    es.onerror = () => { if (es.readyState === 2) setTimeout(conectar, 3000); };
  }

  // ---------- Serviços ----------
  let presencaAtual = {};
  const room = {
    presence: async (p) => { presencaAtual = p || {}; await api('/api/presenca', presencaAtual).catch(() => {}); },
    onPeers: (f) => { ouvintesPares.add(f); f(ultimosPares); return () => ouvintesPares.delete(f); },
  };
  setInterval(() => { if (eu?.id) api('/api/presenca', presencaAtual).catch(() => {}); }, 25000);
  const user = {
    id: async () => eu?.id || null,
    can: async () => true,
    profiles: async (ids) => api('/api/perfis?ids=' + encodeURIComponent(ids.join(','))),
  };
  const sample = async () => ({ text: '' });
  sample.json = (prompt) => eu?.ia === 'local' ? Promise.reject({ code: 'local_mestre' }) : api('/api/mestre', { prompt });
  sample.stream = async (prompt, options = {}) => {
    if (eu?.ia === 'local') throw Object.assign(new Error('A IA local não transmite tokens.'), { code: 'local_mestre' });
    const response = await fetch('/api/mestre/stream', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt, ...options }),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw Object.assign(new Error(error.erro || 'O Mestre não respondeu.'), { code: error.code || 'invalid_json', status: response.status });
    }
    if (!response.body) throw new Error('O navegador não conseguiu abrir o fluxo do Mestre.');
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let buffer = '', eventName = '', data = [];
    const consumir = () => {
      if (!data.length) { eventName = ''; return null; }
      const value = data.join('\n');
      data = [];
      const name = eventName;
      eventName = '';
      if (name === 'complete') return JSON.parse(value);
      if (name === 'error') {
        const error = JSON.parse(value);
        throw Object.assign(new Error(error.erro || 'O Mestre não conseguiu terminar.'), { code: error.code || 'invalid_json' });
      }
      return null;
    };
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
      const linhas = buffer.split(/\r?\n/);
      buffer = linhas.pop() || '';
      for (const linha of linhas) {
        if (!linha) {
          const result = consumir();
          if (result) return result;
        } else if (linha.startsWith('event:')) eventName = linha.slice(6).trim();
        else if (linha.startsWith('data:')) data.push(linha.slice(5).trimStart());
      }
      if (done) break;
    }
    if (buffer.startsWith('data:')) data.push(buffer.slice(5).trimStart());
    const result = consumir();
    if (result) return result;
    throw new Error('O fluxo do Mestre terminou sem uma resposta completa.');
  };
  const tts = (() => {
    const sessoes = new Set(), frases = new Map(), fila = [], manuais = new Set();
    let atual = null, habilitada = true;
    try { habilitada = localStorage.getItem('cr-autovoz') !== '0'; } catch {}
    const chave = (sessionId, seq) => `${sessionId}:${seq}`;
    let falandoFim = null, falando = false;
    // Avisa o resto do jogo quando a narração começa e termina (a música abaixa enquanto alguém fala).
    const marcarFala = () => {
      const agora = Boolean(atual);
      if (agora) { clearTimeout(falandoFim); falandoFim = null; if (!falando) { falando = true; window.dispatchEvent(new CustomEvent('cr-voz-estado', { detail: { falando: true } })); } }
      else if (falando && !falandoFim) falandoFim = setTimeout(() => { falandoFim = null; if (!atual && falando) { falando = false; window.dispatchEvent(new CustomEvent('cr-voz-estado', { detail: { falando: false } })); } }, 700);
    };
    const atualizarFila = () => {
      if (atual || !habilitada) { marcarFala(); return; }
      atual = fila.shift() || null;
      marcarFala();
      if (!atual) return;
      const audio = atual.audio;
      if (atual.fallback && atual.finalizado) tocarFallback(atual);
      else if (audio) audio.play().catch(() => {});
    };
    const avancar = (item) => {
      if (atual !== item) return;
      item.audio?.pause();
      if (item.url) URL.revokeObjectURL(item.url);
      frases.delete(chave(item.sessionId, item.seq));
      atual = null;
      atualizarFila();
      marcarFala();
    };
    const tocarFallback = (item) => {
      if (!item.finalizado || item.audio.src) return;
      item.url = URL.createObjectURL(new Blob(item.partes, { type: item.formato || 'audio/mpeg' }));
      item.audio.src = item.url;
      item.audio.play().catch(() => {});
    };
    const prepararFrase = (data) => {
      const item = { sessionId: data.sessionId, seq: data.seq, audio: new Audio(), partes: [], anexos: [], bytes: 0, formato: data.format || 'audio/mpeg', fallback: !window.MediaSource || (data.format || 'audio/mpeg') !== 'audio/mpeg' || !MediaSource.isTypeSupported('audio/mpeg'), finalizado: false, url: null, media: null, source: null };
      item.audio.preload = 'auto';
      item.audio.onended = () => avancar(item);
      item.audio.onerror = () => avancar(item);
      if (!item.fallback) {
        item.media = new MediaSource();
        item.url = URL.createObjectURL(item.media);
        item.audio.src = item.url;
        item.media.addEventListener('sourceopen', () => {
          if (item.media.readyState !== 'open') return;
          item.source = item.media.addSourceBuffer(data.format || 'audio/mpeg');
          item.source.addEventListener('updateend', () => {
            if (item.anexos.length && !item.source.updating) item.source.appendBuffer(item.anexos.shift());
            else if (item.finalizado && item.media.readyState === 'open' && !item.source.updating) item.media.endOfStream();
            if (atual === item && item.source.buffered.length) item.audio.play().catch(() => {});
          });
          if (item.anexos.length) item.source.appendBuffer(item.anexos.shift());
          else if (item.finalizado) item.media.endOfStream();
        }, { once: true });
      }
      frases.set(chave(item.sessionId, item.seq), item);
      fila.push(item);
      atualizarFila();
    };
    const controlarLocal = (sessionId, action, seq) => {
      if (action === 'stop') {
        for (let i = fila.length - 1; i >= 0; i--) {
          if (!sessionId || fila[i].sessionId === sessionId) {
            const item = fila.splice(i, 1)[0];
            item.audio.pause();
            if (item.url) URL.revokeObjectURL(item.url);
            frases.delete(chave(item.sessionId, item.seq));
          }
        }
      }
      if (atual && (!sessionId || atual.sessionId === sessionId) && (action === 'stop' || seq === undefined || atual.seq === seq)) avancar(atual);
    };
    ouvintesVoz.add((data) => {
      if (data.type === 'session') { sessoes.add(data.sessionId); return; }
      if (data.type === 'end') {
        sessoes.delete(data.sessionId);
        if (manuais.delete(data.sessionId)) {
          try { habilitada = localStorage.getItem('cr-autovoz') !== '0'; } catch { habilitada = true; }
          if (!habilitada) controlarLocal(null, 'stop');
        }
        return;
      }
      if (!habilitada) return;
      if (data.type === 'phrase') { prepararFrase(data); return; }
      if (data.type === 'chunk') {
        const item = frases.get(chave(data.sessionId, data.seq));
        if (!item) return;
        const raw = atob(data.audio), bytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
        item.bytes += bytes.length;
        if (item.fallback) item.partes.push(bytes);
        else if (!item.source || item.source.updating) item.anexos.push(bytes);
        else item.source.appendBuffer(bytes);
        if (atual === item && item.fallback && !item.audio.src) tocarFallback(item);
        return;
      }
      if (data.type === 'phrase-end') {
        const item = frases.get(chave(data.sessionId, data.seq));
        if (!item) return;
        item.finalizado = true;
        if (item.fallback) tocarFallback(item);
        else if (item.source && !item.source.updating && item.media.readyState === 'open') {
          while (item.anexos.length && !item.source.updating) item.source.appendBuffer(item.anexos.shift());
          if (!item.source.updating && !item.anexos.length) item.media.endOfStream();
        }
        if (!item.bytes) avancar(item);
        return;
      }
      if (data.type === 'error') {
        const item = frases.get(chave(data.sessionId, data.seq));
        if (item) {
          if (atual === item) avancar(item);
          else {
            const pos = fila.indexOf(item);
            if (pos >= 0) fila.splice(pos, 1);
            if (item.url) URL.revokeObjectURL(item.url);
            frases.delete(chave(item.sessionId, item.seq));
          }
        }
        window.dispatchEvent(new CustomEvent('cr-voice-error', { detail: data.error || 'Não foi possível gerar o áudio.' }));
        return;
      }
      if (data.type === 'control') controlarLocal(data.sessionId, data.action, data.seq);
    });
    const enviarControle = async (sessionId, action, seq) => {
      if (!sessionId) { if (action === 'stop') controlarLocal(null, 'stop'); return; }
      await api('/api/voz/control', { mesaId: presencaAtual.mesa, sessionId, action, ...(Number.isInteger(seq) ? { seq } : {}) });
    };
    return {
      speak: (text, options = {}) => {
        if (options.manual) { habilitada = true; manuais.add(options.sessionId); }
        return api('/api/voz/speak', { text, ...options, mesaId: options.mesaId || presencaAtual.mesa }).catch((error) => {
          if (options.manual) {
            manuais.delete(options.sessionId);
            try { habilitada = localStorage.getItem('cr-autovoz') !== '0'; } catch { habilitada = true; }
          }
          throw error;
        });
      },
      stop: async (sessionId) => { if (sessionId) return enviarControle(sessionId, 'stop'); controlarLocal(null, 'stop'); },
      stopAll: async () => {
        controlarLocal(null, 'stop');
        await api('/api/voz/control', { mesaId: presencaAtual.mesa, sessionId: '', action: 'stop-table' });
      },
      stopCurrent: async () => { if (atual) { const { sessionId, seq } = atual; controlarLocal(sessionId, 'stop'); await enviarControle(sessionId, 'stop', seq); } },
      skip: async () => { if (atual) { const { sessionId, seq } = atual; controlarLocal(sessionId, 'skip', seq); await enviarControle(sessionId, 'skip', seq); } },
      setEnabled: (value) => { habilitada = Boolean(value); if (!habilitada) controlarLocal(null, 'stop'); else atualizarFila(); },
      hasSession: (sessionId) => sessoes.has(sessionId),
      get provider() { return eu?.tts || 'edge'; },
      get musica() { return eu?.musica || { ativa: false }; },
      get narratorVoice() { return eu?.ttsVoice || 'pt-BR-AntonioNeural'; },
    };
  })();
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const dictation = Rec ? (() => {
    const finais = new Set(), estados = new Set(); let rec = null;
    return {
      start: async () => { rec = new Rec(); rec.lang = 'pt-BR'; rec.interimResults = false; rec.onresult = (e) => { for (const r of e.results) if (r.isFinal) for (const f of finais) f({ text: r[0].transcript }); }; rec.onstart = () => estados.forEach((f) => f({ state: 'listening' })); rec.onend = () => estados.forEach((f) => f({ state: 'idle' })); rec.start(); },
      stop: async () => rec?.stop(),
      onFinal: (f) => finais.add(f), onState: (f) => estados.add(f),
    };
  })() : null;

  const servicos = { db, user, room, sample, tts, dictation };
  window.claude = Object.freeze({
    use: async (nome) => { await pronto; if (!window.__crConectado) { window.__crConectado = true; conectar(); } return servicos[nome] ?? null; },
  });
  window.__CR_SITE = true;
})();
