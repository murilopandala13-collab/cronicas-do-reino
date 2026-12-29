// Crônicas do Reino — cenário vivo (atualização 27).
// Um <canvas> fixo atrás da página, desenhado em camadas leves (Canvas 2D, sem imagens).
// O que aparece depende do tema (claro = manhã na planície, escuro = noite astral) e da tela:
//   base      perfil, entrada e demais telas: colinas em paralaxe, borboletas e coelhos (dia) ou lua, estrelas e cadentes (noite)
//   aventura  abas Mesas e Convites: aventureiros correndo e um acampamento ao fundo
//   armario   criação de personagem: camarim com luz que reage a cada troca de visual
//   mesa      mesa ativa: fundo discreto na cor do bioma e do ato, sem figuras
// Intensidade: 'ligado' (30 quadros/s), 'reduzido' (10 quadros/s e menos figuras) ou 'estatico' (um quadro só).
// Guardada em localStorage 'cr-cenario'. Sem escolha, quem pede menos movimento no sistema recebe 'estatico'.
// Nada aqui toca regra de jogo, sincronia ou retratos.
(() => {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis;
  const MODOS = ['ligado', 'reduzido', 'estatico'];

  // ---------- partes puras (testadas em testes/cenario.test.mjs) ----------
  const contextoDe = (t) => (t.jogo ? 'mesa' : t.criar ? 'armario' : t.lobby && (t.aba === 'mesas' || t.aba === 'novo') ? 'aventura' : 'base');
  const limites = (modo, largura) => {
    const pequeno = largura < 700, k = modo === 'ligado' ? 1 : modo === 'reduzido' ? 0.4 : 0.6;
    const n = (grande) => Math.max(1, Math.round((pequeno ? grande / 2 : grande) * k));
    return { fps: modo === 'ligado' ? 30 : modo === 'reduzido' ? 10 : 0, estrelas: n(90), borboletas: n(6), vagalumes: n(10), aventureiros: n(3), particulas: n(16), escala: modo === 'ligado' ? 1.5 : 1 };
  };
  const modoValido = (v, menosMovimento) => (MODOS.includes(v) ? v : menosMovimento ? 'estatico' : 'ligado');
  const BIOMAS = {
    taverna: ['#2b160d', '#4a2814', '#ffb35a'], vila: ['#0b1a36', '#1a3a68', '#a9d6ff'], floresta: ['#08201a', '#14402f', '#9be8a8'],
    estrada: ['#121b38', '#2c3a6c', '#ffd78a'], caverna: ['#120f20', '#261e40', '#bba8ff'], ruinas: ['#171425', '#302a48', '#cdbcff'],
    submarino: ['#03222f', '#0a4a60', '#8fe6ff'], espaco: ['#04051a', '#151b50', '#ffffff'], castelo: ['#1e1432', '#4a2752', '#ffc2e0'],
  };
  const biomaDe = (cena) => { const c = String(cena || '').toLowerCase(); return Object.keys(BIOMAS).find((k) => c.includes(k)) || (/mar|recife|agua/.test(c) ? 'submarino' : /mata|bosque/.test(c) ? 'floresta' : 'vila'); };
  const API = { MODOS, contextoDe, limites, modoValido, biomaDe, BIOMAS };
  G.CRCenario = API;
  if (typeof document === 'undefined') return;

  // ---------- estado ----------
  const D = document, raiz = D.documentElement;
  const mq = G.matchMedia ? G.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  let escolha = null; try { escolha = localStorage.getItem('cr-cenario'); } catch {}
  let modo = modoValido(escolha, mq.matches);
  const cv = D.createElement('canvas'); cv.id = 'cenarioVivo'; cv.setAttribute('aria-hidden', 'true');
  const g = cv.getContext('2d');
  let W = 0, H = 0, L = limites(modo, 1200), ctxAtual = '', escuro = true, bioma = 'vila', ato = 1, raf = 0, ultimo = 0, rolagem = 0, clarao = 0;
  let E = {};
  const medida = { quadros: 0, ms: 0, desde: 0, fps: 0, custo: 0 };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const CORES_ASA = ['#ff7ab6', '#ffd24a', '#7ad7ff', '#b28bff', '#ff9a5a', '#8ff0a4'];
  const CORES_ROUPA = ['#e2574c', '#4f7fe0', '#d5ad67', '#4cc38a', '#b06ad9', '#f08a4b'];

  function temaEscuro() {
    if (raiz.dataset.luz === 'dia') return false;
    if (raiz.dataset.estilo === 'noite' || raiz.dataset.theme === 'dark') return true;
    if (raiz.dataset.theme === 'light') return false;
    return !!(G.matchMedia && G.matchMedia('(prefers-color-scheme: dark)').matches);
  }
  function contexto() {
    const vis = (id) => { const e = D.getElementById(id); return !!e && !e.hidden; };
    return contextoDe({ jogo: vis('jogo'), criar: vis('criar'), lobby: vis('lobby'), aba: D.querySelector('#lobby .corpo')?.dataset.aba });
  }

  function montar() {
    L = limites(modo, W);
    E = { estrelas: [], borbo: [], vaga: [], avent: [], part: [], roupas: [], coelho: null, cadente: null, proxCoelho: rnd(3, 9), proxCadente: rnd(4, 10) };
    for (let i = 0; i < L.estrelas; i++) E.estrelas.push({ x: Math.random(), y: Math.random() * 0.62, r: rnd(0.5, 1.6), f: rnd(0.6, 2.2), p: rnd(0, 6.3) });
    for (let i = 0; i < L.borboletas; i++) E.borbo.push({ cx: rnd(0.08, 0.92), cy: rnd(0.45, 0.8), ax: rnd(0.04, 0.12), ay: rnd(0.03, 0.08), f: rnd(0.12, 0.3), p: rnd(0, 6.3), cor: CORES_ASA[i % CORES_ASA.length] });
    for (let i = 0; i < L.vagalumes; i++) E.vaga.push({ x: Math.random(), y: rnd(0.55, 0.95), f: rnd(0.2, 0.6), p: rnd(0, 6.3) });
    for (let i = 0; i < L.aventureiros; i++) E.avent.push({ x: rnd(-0.2, 1), v: rnd(0.035, 0.07) * (i % 2 ? -1 : 1), s: rnd(0.9, 1.3), p: rnd(0, 6.3), cor: CORES_ROUPA[i % CORES_ROUPA.length] });
    for (let i = 0; i < L.particulas; i++) E.part.push({ x: Math.random(), y: Math.random(), r: rnd(1, 3.2), v: rnd(0.008, 0.03), p: rnd(0, 6.3) });
    for (let i = 0; i < 6; i++) E.roupas.push({ cor: CORES_ROUPA[i], p: rnd(0, 6.3), l: rnd(0.8, 1.15) });
  }
  function medir() {
    const esc = Math.min(G.devicePixelRatio || 1, L.escala || 1);
    W = G.innerWidth; H = G.innerHeight; L = limites(modo, W);
    cv.width = Math.round(W * Math.min(G.devicePixelRatio || 1, L.escala)); cv.height = Math.round(H * Math.min(G.devicePixelRatio || 1, L.escala));
    g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); void esc;
  }

  // ---------- desenho ----------
  const grad = (cores, y0, y1) => { const q = g.createLinearGradient(0, y0, 0, y1); cores.forEach((c, i) => q.addColorStop(i / (cores.length - 1), c)); return q; };
  const morroY = (x, i, t) => H * (0.62 + i * 0.11) + Math.sin(x * (0.0042 - i * 0.0009) + i * 1.7 + t * 0.012 * (i + 1)) * (34 - i * 6) + Math.sin(x * 0.011 + i * 4.1) * 9 - Math.min(40, rolagem * 0.03 * (i + 1));
  function morro(i, cor, t) {
    g.fillStyle = cor; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W + 24; x += 24) g.lineTo(x, morroY(x, i, t));
    g.lineTo(W, H); g.closePath(); g.fill();
  }
  function ceuNoite(t) {
    g.fillStyle = grad(['#060a22', '#131d55', '#3a2a6e', '#7c4370'], 0, H * 0.95); g.fillRect(0, 0, W, H);
    for (const e of E.estrelas) { g.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * e.f + e.p)); g.fillStyle = '#fff'; g.beginPath(); g.arc(e.x * W, e.y * H, e.r, 0, 6.3); g.fill(); }
    g.globalAlpha = 1;
    const k = (t / 420) % 1, mx = W * (0.12 + 0.76 * k), my = H * (0.2 - Math.sin(k * Math.PI) * 0.1), mr = Math.max(22, Math.min(W, H) * 0.05);
    const halo = g.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 5); halo.addColorStop(0, 'rgba(255,236,190,.35)'); halo.addColorStop(1, 'rgba(255,236,190,0)');
    g.fillStyle = halo; g.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
    g.fillStyle = '#fff1cf'; g.beginPath(); g.arc(mx, my, mr, 0, 6.3); g.fill();
    g.fillStyle = 'rgba(190,170,140,.35)'; g.beginPath(); g.arc(mx - mr * 0.3, my - mr * 0.2, mr * 0.22, 0, 6.3); g.arc(mx + mr * 0.25, my + mr * 0.3, mr * 0.15, 0, 6.3); g.fill();
    const c = E.cadente;
    if (c) { const q = (t - c.t) / 0.9; if (q >= 1) E.cadente = null; else { const x = c.x + c.dx * q, y = c.y + c.dy * q, r = g.createLinearGradient(x, y, x - c.dx * 0.25, y - c.dy * 0.25); r.addColorStop(0, `rgba(255,255,255,${1 - q})`); r.addColorStop(1, 'rgba(255,255,255,0)'); g.strokeStyle = r; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x - c.dx * 0.25, y - c.dy * 0.25); g.stroke(); } }
    else if (L.fps && t > E.proxCadente) { E.cadente = { t, x: rnd(0.1, 0.8) * W, y: rnd(0.05, 0.3) * H, dx: rnd(180, 320), dy: rnd(70, 140) }; E.proxCadente = t + rnd(modo === 'reduzido' ? 14 : 6, modo === 'reduzido' ? 30 : 14); }
  }
  function ceuDia(t) {
    g.fillStyle = grad(['#4fb0f2', '#9ad8fb', '#ffeccb'], 0, H * 0.9); g.fillRect(0, 0, W, H);
    const sx = W * 0.82, sy = H * 0.16, sr = Math.max(26, Math.min(W, H) * 0.06), halo = g.createRadialGradient(sx, sy, sr * 0.5, sx, sy, sr * 5);
    halo.addColorStop(0, 'rgba(255,244,190,.75)'); halo.addColorStop(1, 'rgba(255,244,190,0)'); g.fillStyle = halo; g.fillRect(sx - sr * 5, sy - sr * 5, sr * 10, sr * 10);
    g.fillStyle = '#fff6c2'; g.beginPath(); g.arc(sx, sy, sr, 0, 6.3); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 3; i++) { const x = ((t * (6 + i * 3) + i * W * 0.4) % (W + 300)) - 150, y = H * (0.12 + i * 0.09), s = 1 + i * 0.25; g.beginPath(); g.ellipse(x, y, 46 * s, 15 * s, 0, 0, 6.3); g.ellipse(x + 34 * s, y + 5, 34 * s, 12 * s, 0, 0, 6.3); g.ellipse(x - 30 * s, y + 6, 30 * s, 11 * s, 0, 0, 6.3); g.fill(); }
  }
  function borboletas(t) {
    for (const b of E.borbo) {
      const x = (b.cx + Math.sin(t * b.f + b.p) * b.ax + Math.sin(t * b.f * 2.3) * 0.015) * W, y = (b.cy + Math.cos(t * b.f * 1.4 + b.p) * b.ay) * H, a = Math.abs(Math.sin(t * 9 + b.p)) * 0.9 + 0.1;
      g.fillStyle = b.cor; g.beginPath(); g.ellipse(x - 4 * a, y, 5 * a, 6, -0.4, 0, 6.3); g.ellipse(x + 4 * a, y, 5 * a, 6, 0.4, 0, 6.3); g.fill();
      g.fillStyle = '#3b2a20'; g.fillRect(x - 0.8, y - 4, 1.6, 8);
    }
  }
  function vagalumes(t) {
    for (const v of E.vaga) { const x = (v.x + Math.sin(t * v.f + v.p) * 0.03) * W, y = (v.y + Math.cos(t * v.f * 0.7 + v.p) * 0.03) * H, a = 0.25 + 0.75 * Math.abs(Math.sin(t * 1.3 + v.p)); g.globalAlpha = a; g.fillStyle = '#ffe98a'; g.beginPath(); g.arc(x, y, 1.8, 0, 6.3); g.fill(); g.globalAlpha = a * 0.25; g.beginPath(); g.arc(x, y, 6, 0, 6.3); g.fill(); }
    g.globalAlpha = 1;
  }
  function coelho(t, dt) {
    let c = E.coelho;
    if (!c) { if (!L.fps || t < E.proxCoelho) return; const dir = Math.random() < 0.5 ? 1 : -1; c = E.coelho = { x: dir > 0 ? -30 : W + 30, dir, p: 0 }; }
    c.x += c.dir * 70 * dt; c.p += dt * 7;
    const y = morroY(c.x, 1, t) - 6 - Math.abs(Math.sin(c.p)) * 9;
    g.fillStyle = escuro ? '#c3cbf2' : '#ffffff'; g.beginPath(); g.ellipse(c.x, y, 8, 5.5, 0, 0, 6.3); g.arc(c.x + c.dir * 7, y - 4, 3.6, 0, 6.3); g.arc(c.x - c.dir * 8, y - 1, 2.2, 0, 6.3); g.fill();
    g.beginPath(); g.ellipse(c.x + c.dir * 6, y - 10, 1.5, 5, c.dir * 0.2, 0, 6.3); g.ellipse(c.x + c.dir * 9, y - 9.5, 1.5, 5, c.dir * 0.45, 0, 6.3); g.fill();
    if (c.x < -40 || c.x > W + 40) { E.coelho = null; E.proxCoelho = t + rnd(modo === 'reduzido' ? 18 : 7, modo === 'reduzido' ? 34 : 16); }
  }
  function aventureiros(t, dt) {
    const fx = W * 0.7, fy = morroY(fx, 1, t) - 2, pisca = 0.75 + 0.25 * Math.sin(t * 11) * Math.sin(t * 7.3);
    const luz = g.createRadialGradient(fx, fy - 8, 2, fx, fy - 8, 90); luz.addColorStop(0, `rgba(255,170,70,${0.5 * pisca})`); luz.addColorStop(1, 'rgba(255,170,70,0)');
    g.fillStyle = luz; g.fillRect(fx - 90, fy - 98, 180, 180);
    g.fillStyle = '#ff8a2a'; g.beginPath(); g.moveTo(fx - 7, fy); g.quadraticCurveTo(fx - 3, fy - 12 * pisca, fx, fy - 20 * pisca); g.quadraticCurveTo(fx + 4, fy - 10, fx + 7, fy); g.fill();
    g.fillStyle = '#ffe07a'; g.beginPath(); g.moveTo(fx - 3, fy); g.quadraticCurveTo(fx, fy - 11 * pisca, fx + 3, fy); g.fill();
    const sombra = escuro ? '#0b1130' : '#35553a';
    for (const s of [-1, 1]) { const x = fx + s * 24, y = morroY(x, 1, t); g.fillStyle = sombra; g.beginPath(); g.ellipse(x, y - 6, 6, 7, 0, 0, 6.3); g.arc(x, y - 16, 4, 0, 6.3); g.fill(); }
    for (const a of E.avent) {
      if (L.fps) { a.x += a.v * dt; a.p += dt * 9; if (a.x > 1.15) a.x = -0.15; if (a.x < -0.15) a.x = 1.15; }
      const x = a.x * W, s = a.s, y = morroY(x, 1, t), dir = a.v > 0 ? 1 : -1, pe = Math.sin(a.p) * 5 * s, salto = Math.max(0, Math.sin(a.p * 0.11 + a.s * 9)) > 0.985 ? 6 : 0;
      g.fillStyle = a.cor; g.beginPath(); g.moveTo(x, y - 15 * s - salto); g.lineTo(x - dir * 9 * s, y - 5 * s - salto + Math.sin(a.p) * 1.5); g.lineTo(x, y - 6 * s - salto); g.fill();
      g.strokeStyle = sombra; g.lineWidth = 2.6 * s; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y - 14 * s - salto); g.lineTo(x, y - 6 * s - salto); g.moveTo(x, y - 6 * s - salto); g.lineTo(x + pe, y - salto); g.moveTo(x, y - 6 * s - salto); g.lineTo(x - pe, y - salto); g.moveTo(x, y - 12 * s - salto); g.lineTo(x + dir * 5 * s, y - 9 * s - salto - pe * 0.3); g.stroke();
      g.fillStyle = sombra; g.beginPath(); g.arc(x, y - 17.5 * s - salto, 3.2 * s, 0, 6.3); g.fill();
      if (escuro) { g.fillStyle = 'rgba(255,214,120,.9)'; g.beginPath(); g.arc(x + dir * 6 * s, y - 8 * s - salto, 1.6, 0, 6.3); g.fill(); }
    }
  }
  // ---------- objetos parados: dão vida ao lugar sem custar animação ----------
  const FUNDO = [['arvore', 0.05, 0.7], ['arvore', 0.11, 0.55], ['pinheiro', 0.4, 0.6], ['pinheiro', 0.45, 0.8], ['castelo', 0.8, 1], ['arvore', 0.95, 0.6]];
  const MEIO = [['arvore', 0.03, 1], ['casa', 0.2, 1], ['casa', 0.27, 0.8], ['arvore', 0.33, 1.05], ['pedra', 0.5, 1], ['pinheiro', 0.57, 1], ['pinheiro', 0.61, 0.8], ['casa', 0.78, 0.9], ['arvore', 0.9, 1.15]];
  const FRENTE = [['capim', 0.04], ['flor', 0.09], ['pedra', 0.15], ['capim', 0.22], ['flor', 0.27], ['flor', 0.31], ['capim', 0.38], ['capim', 0.62], ['flor', 0.67], ['pedra', 0.74], ['capim', 0.8], ['flor', 0.86], ['flor', 0.9], ['capim', 0.96]];
  const CORES_FLOR = ['#ff7eb6', '#ffd166', '#ffffff', '#c59bff', '#ff9f6b'];
  const OBJ = {
    arvore(x, y, u) {
      g.fillStyle = escuro ? '#0b1233' : '#7a5230'; g.fillRect(x - 3 * u, y - 26 * u, 6 * u, 28 * u);
      g.fillStyle = escuro ? '#101a45' : '#3f9a4a'; for (const [dx, dy, r] of [[-11, -34, 14], [10, -36, 15], [0, -50, 17]]) { g.beginPath(); g.arc(x + dx * u, y + dy * u, r * u, 0, 6.3); g.fill(); }
      if (!escuro) { g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.arc(x - 5 * u, y - 54 * u, 8 * u, 0, 6.3); g.fill(); }
    },
    pinheiro(x, y, u) {
      g.fillStyle = escuro ? '#0b1233' : '#6d4a2c'; g.fillRect(x - 2.5 * u, y - 10 * u, 5 * u, 12 * u);
      g.fillStyle = escuro ? '#0e1840' : '#2f7d4a'; for (let k = 0; k < 3; k++) { const b = y - (8 + k * 15) * u, l = (17 - k * 4) * u; g.beginPath(); g.moveTo(x - l, b); g.lineTo(x + l, b); g.lineTo(x, b - 24 * u); g.closePath(); g.fill(); }
    },
    casa(x, y, u) {
      g.fillStyle = escuro ? '#1a2350' : '#f3e2c1'; g.fillRect(x - 17 * u, y - 22 * u, 34 * u, 24 * u);
      g.fillStyle = escuro ? '#0d1438' : '#b5533c'; g.beginPath(); g.moveTo(x - 22 * u, y - 21 * u); g.lineTo(x, y - 42 * u); g.lineTo(x + 22 * u, y - 21 * u); g.closePath(); g.fill();
      g.fillStyle = escuro ? '#0b1233' : '#7a5230'; g.fillRect(x - 4 * u, y - 12 * u, 8 * u, 14 * u);
      g.fillStyle = escuro ? '#ffd27a' : '#8fc7e8'; g.fillRect(x + 7 * u, y - 16 * u, 6 * u, 6 * u); g.fillRect(x - 13 * u, y - 16 * u, 6 * u, 6 * u);
      g.fillStyle = escuro ? '#0d1438' : '#9c6b4a'; g.fillRect(x + 8 * u, y - 44 * u, 5 * u, 12 * u);
    },
    castelo(x, y, u) {
      const c = escuro ? '#16205a' : '#cfd3dc', s2 = escuro ? '#0f1746' : '#aab0bd', tel = escuro ? '#0c1238' : '#5b6bb0';
      g.fillStyle = c; g.fillRect(x - 34 * u, y - 40 * u, 68 * u, 42 * u);
      for (let k = -34; k < 34; k += 12) g.fillRect(x + k * u, y - 47 * u, 7 * u, 8 * u);
      g.fillStyle = s2; for (const dx of [-44, 30]) { g.fillRect(x + dx * u, y - 66 * u, 14 * u, 68 * u); }
      g.fillRect(x - 8 * u, y - 82 * u, 16 * u, 44 * u);
      g.fillStyle = tel; for (const [dx, by, l] of [[-37, -66, 11], [37, -66, 11], [0, -82, 12]]) { g.beginPath(); g.moveTo(x + (dx - l) * u, y + by * u); g.lineTo(x + (dx + l) * u, y + by * u); g.lineTo(x + dx * u, y + (by - 22) * u); g.closePath(); g.fill(); }
      g.fillStyle = escuro ? '#0b1233' : '#6d4a2c'; g.beginPath(); g.moveTo(x - 7 * u, y + 2 * u); g.lineTo(x - 7 * u, y - 12 * u); g.arc(x, y - 12 * u, 7 * u, Math.PI, 0); g.lineTo(x + 7 * u, y + 2 * u); g.closePath(); g.fill();
      g.fillStyle = escuro ? '#ffd27a' : '#5f6f8f'; for (const [dx, dy] of [[-39, -52], [35, -52], [-2, -66], [-20, -28], [16, -28]]) g.fillRect(x + dx * u, y + dy * u, 4 * u, 7 * u);
      g.fillStyle = '#e0554a'; g.fillRect(x - 0.6 * u, y - 116 * u, 1.2 * u, 12 * u); g.beginPath(); g.moveTo(x, y - 116 * u); g.lineTo(x + 11 * u, y - 112 * u); g.lineTo(x, y - 108 * u); g.closePath(); g.fill();
    },
    pedra(x, y, u) {
      g.fillStyle = escuro ? '#141c48' : '#9aa1ab'; g.beginPath(); g.moveTo(x - 16 * u, y + 2 * u); g.lineTo(x - 12 * u, y - 9 * u); g.lineTo(x - 2 * u, y - 15 * u); g.lineTo(x + 10 * u, y - 11 * u); g.lineTo(x + 16 * u, y + 2 * u); g.closePath(); g.fill();
      g.fillStyle = escuro ? '#1b2558' : '#b9bfc8'; g.beginPath(); g.moveTo(x - 9 * u, y - 7 * u); g.lineTo(x - 2 * u, y - 13 * u); g.lineTo(x + 6 * u, y - 10 * u); g.lineTo(x - 1 * u, y - 5 * u); g.closePath(); g.fill();
    },
    capim(x, y, u, n) {
      g.strokeStyle = escuro ? '#0d1740' : '#3d8f42'; g.lineWidth = 2.2 * u; g.lineCap = 'round';
      for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(x + k * 4 * u, y + 3 * u); g.quadraticCurveTo(x + k * 5 * u, y - 10 * u, x + (k * 7 + (n % 3) - 1) * u, y - (16 + ((k + n) % 3) * 5) * u); g.stroke(); }
    },
    flor(x, y, u, n) {
      g.strokeStyle = escuro ? '#0d1740' : '#3d8f42'; g.lineWidth = 1.6 * u;
      for (let k = 0; k < 3; k++) { const fx = x + (k - 1) * 9 * u, fy = y - (9 + ((k + n) % 3) * 4) * u; g.beginPath(); g.moveTo(fx, y + 2 * u); g.lineTo(fx, fy); g.stroke(); g.fillStyle = escuro ? 'rgba(190,200,255,.55)' : CORES_FLOR[(n + k) % CORES_FLOR.length]; g.beginPath(); g.arc(fx, fy, 3.2 * u, 0, 6.3); g.fill(); if (!escuro) { g.fillStyle = '#ffe066'; g.beginPath(); g.arc(fx, fy, 1.2 * u, 0, 6.3); g.fill(); } }
    },
  };
  function objetos(lista, i, t, esc, afunda) {
    const peq = W < 700;
    lista.forEach(([k, fx, s = 1], n) => { if (peq && n % 2) return; const x = fx * W; OBJ[k](x, morroY(x, i, t) + afunda, esc * s, n); });
  }
  function estrada(t) {
    const u = Math.max(0.6, Math.min(1.3, W / 1300)), xb = W * 0.5, topo = morroY(W * 0.56, 2, t) + 6;
    g.fillStyle = escuro ? 'rgba(40,52,110,.55)' : '#d9c08a'; g.beginPath();
    g.moveTo(xb - 90 * u, H); g.quadraticCurveTo(xb - 10 * u, (H + topo) / 2, W * 0.56 - 9 * u, topo);
    g.lineTo(W * 0.56 + 9 * u, topo); g.quadraticCurveTo(xb + 60 * u, (H + topo) / 2, xb + 110 * u, H); g.closePath(); g.fill();
  }
  function cenaAberta(t, dt) {
    const m = escuro ? ['#1c2760', '#131b47', '#0a1030'] : ['#a9df8c', '#7fc86a', '#54a64d'];
    if (escuro) ceuNoite(t); else ceuDia(t);
    const u = Math.max(0.55, Math.min(1.25, W / 1300));
    morro(0, m[0], t); objetos(FUNDO, 0, t, u * 0.75, 5); morro(1, m[1], t); objetos(MEIO, 1, t, u, 6);
    if (ctxAtual === 'aventura') aventureiros(t, dt); else coelho(t, dt);
    morro(2, m[2], t); estrada(t); objetos(FRENTE, 2, t, u * 1.25, 10);
    if (escuro) vagalumes(t); else borboletas(t);
  }
  function armario(t) {
    clarao = Math.max(0, clarao - 0.03);
    g.fillStyle = grad(escuro ? ['#191335', '#2c1c40', '#3a2238'] : ['#fbeed6', '#f2ddb6', '#e6c896'], 0, H); g.fillRect(0, 0, W, H);
    g.fillStyle = escuro ? 'rgba(255,255,255,.035)' : 'rgba(120,80,30,.06)'; for (let x = 0; x < W; x += 56) g.fillRect(x, 0, 22, H * 0.8);
    const cy = H * 0.8; g.fillStyle = escuro ? '#1a1024' : '#b98a55'; g.fillRect(0, cy, W, H - cy);
    g.fillStyle = escuro ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.2)'; for (let x = -40; x < W; x += 120) g.fillRect(x, cy + 6, 110, 3);
    const lx = W * 0.5, ly = H * 0.1, lr = Math.max(W, H) * 0.6, forca = 0.28 + 0.04 * Math.sin(t * 1.6) + clarao * 0.35, luz = g.createRadialGradient(lx, ly, 10, lx, ly, lr);
    luz.addColorStop(0, `rgba(255,214,140,${forca})`); luz.addColorStop(1, 'rgba(255,214,140,0)'); g.fillStyle = luz; g.fillRect(0, 0, W, H);
    const mad = escuro ? '#3b2748' : '#9a6a3c', mad2 = escuro ? '#4b3359' : '#b98350', ax = W * 0.03, aw = Math.min(210, W * 0.2), ay = H * 0.3;
    g.fillStyle = mad; g.fillRect(ax, ay, aw, cy - ay); g.fillStyle = mad2; g.fillRect(ax + 8, ay + 10, aw / 2 - 12, cy - ay - 20); g.fillRect(ax + aw / 2 + 4, ay + 10, aw / 2 - 12, cy - ay - 20);
    g.fillStyle = '#d5ad67'; g.beginPath(); g.arc(ax + aw / 2 - 10, (ay + cy) / 2, 3.5, 0, 6.3); g.arc(ax + aw / 2 + 10, (ay + cy) / 2, 3.5, 0, 6.3); g.fill();
    const rx0 = W * 0.72, rx1 = W * 0.98, ry = H * 0.33; g.strokeStyle = '#d5ad67'; g.lineWidth = 4; g.beginPath(); g.moveTo(rx0, ry); g.lineTo(rx1, ry); g.stroke();
    E.roupas.forEach((r, i) => {
      const x = rx0 + ((i + 0.5) / E.roupas.length) * (rx1 - rx0), ang = Math.sin(t * 1.1 + r.p) * (0.035 + clarao * 0.16), h = H * 0.24 * r.l, w = Math.min(46, (rx1 - rx0) / 7);
      g.save(); g.translate(x, ry); g.rotate(ang); g.strokeStyle = '#d5ad67'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 12); g.stroke();
      g.fillStyle = r.cor; g.beginPath(); g.moveTo(-w * 0.35, 12); g.lineTo(w * 0.35, 12); g.lineTo(w * 0.55, h); g.lineTo(-w * 0.55, h); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(-w * 0.1, 16, w * 0.14, h - 22); g.restore();
    });
    for (const p of E.part) { const y = ((p.y - t * p.v * 0.6) % 1 + 1) % 1; g.globalAlpha = (0.25 + clarao * 0.5) * Math.abs(Math.sin(t * 0.8 + p.p)); g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc((p.x + Math.sin(t * 0.3 + p.p) * 0.02) * W, y * H * 0.8, p.r * 0.7, 0, 6.3); g.fill(); }
    g.globalAlpha = 1;
  }
  function mesa(t) {
    const c = BIOMAS[bioma] || BIOMAS.vila;
    g.fillStyle = grad([c[0], c[1], c[0]], 0, H); g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.5; morro(1, c[0], t); g.globalAlpha = 1;
    for (const p of E.part) {
      const y = ((p.y - t * p.v) % 1 + 1) % 1, x = (p.x + Math.sin(t * 0.25 + p.p) * 0.03) * W; g.globalAlpha = 0.14 + 0.2 * Math.abs(Math.sin(t * 0.6 + p.p));
      if (bioma === 'submarino') { g.strokeStyle = c[2]; g.lineWidth = 1; g.beginPath(); g.arc(x, y * H, p.r * 1.6, 0, 6.3); g.stroke(); } else { g.fillStyle = c[2]; g.beginPath(); g.arc(x, y * H, p.r, 0, 6.3); g.fill(); }
    }
    g.globalAlpha = 1;
    if (ato === 2) { g.fillStyle = 'rgba(150,40,40,.07)'; g.fillRect(0, 0, W, H); } else if (ato >= 3) { g.fillStyle = 'rgba(213,173,103,.08)'; g.fillRect(0, 0, W, H); }
    if (!escuro) { g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(0, 0, W, H); }
  }
  function desenhar(t, dt) {
    const t0 = performance.now();
    if (ctxAtual === 'mesa') mesa(t); else if (ctxAtual === 'armario') armario(t); else cenaAberta(t, dt);
    medida.quadros++; medida.ms += performance.now() - t0;
    if (t0 - medida.desde >= 1000) { medida.fps = Math.round((medida.quadros * 1000) / (t0 - medida.desde)); medida.custo = +(medida.ms / Math.max(1, medida.quadros)).toFixed(2); medida.quadros = 0; medida.ms = 0; medida.desde = t0; }
  }

  // ---------- laço ----------
  function quadro(ts) {
    raf = 0;
    if (D.hidden || !L.fps) return;
    raf = requestAnimationFrame(quadro);
    const passo = 1000 / L.fps; if (ts - ultimo < passo - 2) return;
    const dt = Math.min(0.1, (ts - ultimo) / 1000 || 0); ultimo = ts;
    desenhar(ts / 1000, dt);
  }
  function parado() { desenhar(18, 0); }
  function ligar() { if (raf) cancelAnimationFrame(raf); raf = 0; if (L.fps && !D.hidden) { ultimo = performance.now(); raf = requestAnimationFrame(quadro); } else if (!D.hidden) parado(); }
  function conferir(forca) {
    const c = contexto(), e = temaEscuro(), b = biomaDe(D.body.dataset.cena), a = Number(D.body.dataset.ato) || 1;
    if (!forca && c === ctxAtual && e === escuro && b === bioma && a === ato) return;
    ctxAtual = c; escuro = e; bioma = b; ato = a; raiz.dataset.cenario = c; montar(); if (!L.fps) parado();
  }
  function iniciar() {
    D.body.prepend(cv); raiz.classList.add('cv-vivo'); raiz.dataset.cenarioModo = modo;
    medir(); conferir(true); ligar();
    setInterval(() => conferir(false), 400);
    let espera = 0; G.addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(() => { medir(); montar(); if (!L.fps) parado(); }, 150); });
    G.addEventListener('scroll', () => { rolagem = G.scrollY || 0; }, { passive: true });
    D.addEventListener('visibilitychange', ligar);
    D.addEventListener('click', (ev) => { if (ctxAtual === 'armario' && ev.target.closest && ev.target.closest('#criar button, #criar input')) { clarao = 1; if (!L.fps) parado(); } }, true);
    D.addEventListener('input', (ev) => { if (ctxAtual === 'armario' && ev.target.closest && ev.target.closest('#criar')) clarao = Math.max(clarao, 0.6); }, true);
  }
  API.modo = (novo) => {
    if (novo === undefined) return modo;
    if (!MODOS.includes(novo)) return modo;
    modo = novo; try { localStorage.setItem('cr-cenario', novo); } catch {}
    raiz.dataset.cenarioModo = modo; medir(); montar(); ligar(); return modo;
  };
  API.estado = () => ({ modo, contexto: ctxAtual, escuro, bioma, ato, fps: L.fps ? medida.fps : 0, custoMs: medida.custo, alvo: L.fps, pausado: !raf && !!L.fps, figuras: { estrelas: E.estrelas?.length, borboletas: E.borbo?.length, aventureiros: E.avent?.length, particulas: E.part?.length }, tela: [cv.width, cv.height] });
  if (D.body) iniciar(); else D.addEventListener('DOMContentLoaded', iniciar);
})();
