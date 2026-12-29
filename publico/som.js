/*!
 * Crônicas do Reino - motor de som procedural (Web Audio API pura, sem arquivos de áudio).
 * Global: CRSom. Música adaptativa por humor/mundo, ambientes, efeitos, stingers, duck e faixa externa.
 * Arquivo único, script clássico. Não depende de nada do index.html.
 */
(function (G) {
'use strict';

/* ================= utilidades ================= */
const LSG = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const LSS = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const numLS = (k, pad) => { const r = LSG(k), v = Number(r); return r === null || !Number.isFinite(v) ? pad : Math.min(1, Math.max(0, v)); };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const st2r = (s) => Math.pow(2, s / 12);
const curva = (v) => Math.pow(clamp(v, 0, 1), 1.6);
const mulberry = (seed) => { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const hashS = (s) => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const AGORA = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

const HUMORES = ['aventura', 'exploracao', 'tensao', 'desconfianca', 'tristeza', 'escolha', 'misterio', 'combate', 'boss', 'vitoria', 'calmo', 'taverna', 'romance', 'terror', 'comedia', 'epico', 'viagem', 'furtivo', 'lobby', 'login', 'mesa', 'criacao'];
const MUNDOS = ['reino', 'mar', 'conto', 'espaco', 'herois', 'misterio', 'piratas', 'livre'];
const CENAS = ['lobby', 'taverna', 'vila', 'floresta', 'estrada', 'ruinas', 'caverna', 'pantano', 'cidade', 'santuario', 'mar', 'montanha', 'acampamento', 'submarino', 'espaco', 'metropole', 'castelo', 'navio'];

/* ================= estado ================= */
const E = {
  c: null, offline: false,
  fx: LSG('cr-fx') !== '0', musica: LSG('cr-musica') === '1',
  volFx: numLS('cr-volfx', 0.55), volMus: numLS('cr-volmus', 0.35), volAmb: numLS('cr-volamb', 0.3), // padrões de quem nunca mexeu nos controles (valor salvo tem prioridade)
  v: 0, nos: 0, decks: [], deck: null, pedido: { humor: null, cena: null, mundo: 'livre', intensidade: null, combate: false },
  ambs: new Map(), ambChave: '', timer: null, oculto: false, duckOn: false, cpu: 0, ate: 0, lixo: [], ext: null, memoria: {}, ultimo: {}, pw: {}, buf: {}, ksc: new Map(), ksOrdem: [],
};

/* ganhos de cada barramento com o controle no máximo (música/ambiente ~9 dB e efeitos ~6 dB abaixo da versão anterior) */
const G_MUS = 0.3, G_FX = 1.0, G_ST = 0.72, G_AMB = 0.74;
/* janela de criação de nós: as notas são calculadas por compasso, mas só viram nós de áudio JAN segundos antes de soar */
const JAN = 0.5, JAN_FOLGA = 1.1, TICK = 250, FRENTE = 1.3;
const kr = (p) => { try { p.automationRate = 'k-rate'; } catch (e) {} return p; }; // automação por bloco (128 amostras): muito mais leve que por amostra
const segurar = (p, t) => { try { if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else p.cancelScheduledValues(t); } catch (e) { try { p.cancelScheduledValues(t); } catch (e2) {} } };
/* tarefas de limpeza no relógio do áudio (não dependem de setTimeout: valem com a aba suspensa e no contexto offline) */
function depois(seg, fn) { E.lixo.push({ t: E.c.currentTime + seg, fn }); }
function varrer() { if (!E.lixo.length) return; const t = E.c.currentTime, fica = []; for (const x of E.lixo) { if (x.t > t) fica.push(x); else { try { x.fn(); } catch (e) {} } } E.lixo = fica; }
/* fila de eventos adiados: instrumentos chamados com t além da janela ficam guardados e são criados perto da hora */
let FILA = [];
const adiavel = (fn) => function (d, t) {
  if (t > E.ate && t > E.c.currentTime + 0.25) { FILA.push({ t, fn, a: arguments }); return; }
  return fn.apply(null, arguments);
};
function despejar(ate) {
  if (!FILA.length) return; const agora = E.c.currentTime, lista = FILA; FILA = [];
  for (const e of lista) {
    if (e.t > ate) { FILA.push(e); continue; }
    if (e.a[0].morto) continue;
    if (!E.offline) { if (e.t < agora - 0.12) continue; if (e.t < agora + 0.004) e.a[1] = agora + 0.004; } // atrasou (aba travada): descarta em vez de tocar em rajada
    try { e.fn.apply(null, e.a); } catch (x) { if (!E.errFila) { E.errFila = 1; console.warn('CRSom: evento adiado', x); } }
  }
}

/* ================= grafo mestre ================= */
function curvaSuave() {
  const n = 2048, a = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1, ax = Math.abs(x); a[i] = ax < 0.85 ? x : Math.sign(x) * (0.85 + 0.11 * Math.tanh((ax - 0.85) / 0.11)); }
  return a;
}
function gerarIR(c, dur, dec, f0, f1, seed) {
  const sr = c.sampleRate, n = Math.floor(sr * dur), b = c.createBuffer(2, n, sr), R = mulberry(seed);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch); let lp = 0;
    for (let i = 0; i < n; i++) {
      const tt = i / n, fc = f0 + (f1 - f0) * Math.pow(tt, 0.6), k = 1 - Math.exp(-2 * Math.PI * fc / sr);
      lp += k * ((R() * 2 - 1) - lp);
      let a = Math.exp(-tt * dec) * Math.min(1, i / (sr * 0.006));
      d[i] = lp * a * 3.2;
    }
    for (let j = 0; j < 7; j++) { const p = Math.floor(sr * (0.011 + j * 0.0093 + R() * 0.006)); if (p < n) d[p] += (R() < 0.5 ? -1 : 1) * (0.55 - j * 0.05); } // reflexões iniciais
  }
  return b;
}
function ruidoBuf(c, tipo, seg) {
  const sr = c.sampleRate, X = Math.floor(sr * 0.2), n = Math.floor(sr * seg) + X, raw = new Float32Array(n), R = mulberry(tipo === 'branco' ? 11 : tipo === 'rosa' ? 23 : 37);
  if (tipo === 'branco') for (let i = 0; i < n; i++) raw[i] = R() * 2 - 1;
  else if (tipo === 'rosa') { let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0; for (let i = 0; i < n; i++) { const w = R() * 2 - 1; b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926; } }
  else { let l = 0; for (let i = 0; i < n; i++) { l = (l + 0.02 * (R() * 2 - 1)) / 1.02; raw[i] = l * 3.5; } }
  const len = n - X, b = c.createBuffer(1, len, sr), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = raw[i];
  for (let i = 0; i < X; i++) { const w = i / X; d[i] = raw[i] * w + raw[len + i] * (1 - w); } // laço sem estalo
  return b;
}
function montar(c) {
  const g = (v = 1) => { const n = c.createGain(); n.gain.value = v; return n; };
  const bq = (tipo, f, q = 0.7) => { const n = c.createBiquadFilter(); n.type = tipo; n.frequency.value = f; n.Q.value = q; return n; };
  E.c = c; E.pw = {}; E.ksc = new Map(); E.ksOrdem = []; E.lixo = []; FILA = []; if (!E.offline) E.ate = 0;
  E.buf = { branco: ruidoBuf(c, 'branco', 3), rosa: ruidoBuf(c, 'rosa', 6), marrom: ruidoBuf(c, 'marrom', 6) };
  const pre = g(1), hp = bq('highpass', 34, 0.6);
  // mestre: passa-altas -> limitador -> teto suave (nunca passa de 0,96) -> saída. Um compressor só: menos CPU e sem "bombear".
  const lim = c.createDynamicsCompressor(); lim.threshold.value = -10; lim.knee.value = 8; lim.ratio.value = 20; lim.attack.value = 0.003; lim.release.value = 0.14;
  const sh = c.createWaveShaper(); sh.curve = curvaSuave();
  const fim = g(0.6); // compensa o ganho automático de compensação do limitador
  pre.connect(hp); hp.connect(lim); lim.connect(sh); sh.connect(fim); fim.connect(c.destination);
  E.pre = pre; E.fim = fim;
  // música: mix -> filtro de intensidade -> compressor -> volume -> duck -> oculto -> pre
  E.musMix = g(1); E.musFilt = bq('lowpass', 9000, 0.5); E.musComp = c.createDynamicsCompressor();
  E.musComp.threshold.value = -20; E.musComp.knee.value = 12; E.musComp.ratio.value = 3; E.musComp.attack.value = 0.02; E.musComp.release.value = 0.3;
  E.musVol = g(0); E.musDuck = g(1); E.ocultoG = g(1);
  E.musMix.connect(E.musFilt); E.musFilt.connect(E.musComp); E.musComp.connect(E.musVol); E.musVol.connect(E.musDuck); E.musDuck.connect(E.ocultoG); E.ocultoG.connect(pre);
  // reverb único (um convolver curto para música, efeitos e ambiente; antes eram dois, o item fixo mais caro do grafo)
  const revIn = g(1), revHp = bq('highpass', 230, 0.5), rev = c.createConvolver(), revLp = bq('lowpass', 6200, 0.5), revOut = g(0.62);
  rev.buffer = gerarIR(c, 1.25, 5.2, 6500, 1300, 77); revIn.connect(revHp); revHp.connect(rev); rev.connect(revLp); revLp.connect(revOut); revOut.connect(E.ocultoG);
  // envio da música: passa por espelhos do volume e do duck para o reverb obedecer os dois
  const revMin = g(1); E.revMV = g(0); E.revMD = g(1); revMin.connect(E.revMV); E.revMV.connect(E.revMD); E.revMD.connect(revIn);
  E.revM = { in: revMin, out: revOut };
  // delay musical em ping-pong
  const dIn = g(1), dL = c.createDelay(2), dR = c.createDelay(2), fb1 = g(0.3), fb2 = g(0.3), dlp = bq('lowpass', 2600, 0.5), dout = g(0.5);
  dL.delayTime.value = 0.375; dR.delayTime.value = 0.375;
  dIn.connect(dL); dL.connect(dlp); dlp.connect(dout); dL.connect(fb1); fb1.connect(dR); dR.connect(fb2); fb2.connect(dL); dR.connect(dout);
  const pL = c.createStereoPanner ? c.createStereoPanner() : null;
  if (pL) { pL.pan.value = 0; dout.connect(pL); pL.connect(E.musMix); } else dout.connect(E.musMix);
  E.delM = { in: dIn, tL: dL.delayTime, tR: dR.delayTime };
  // efeitos
  E.busFx = g(0); E.busFx.connect(pre);
  const fxSend = g(0.2); E.revFin = g(1.1); E.revFin.connect(revIn);
  E.busFx.connect(fxSend); fxSend.connect(E.revFin);
  E.stFx = { in: E.busFx };
  // stingers (música rápida avulsa)
  E.busSt = g(0); E.busSt.connect(E.ocultoG); const stS = g(0.35); E.busSt.connect(stS); stS.connect(E.revFin);
  E.stSt = { in: E.busSt };
  // ambiente: camadas -> duck -> volume -> pre (+ envio de reverb curto)
  E.ambIn = g(1); E.ambDuck = g(1); E.ambVol = g(0); const aS = g(0.3);
  E.ambIn.connect(E.ambDuck); E.ambDuck.connect(E.ambVol); E.ambVol.connect(E.ocultoG); E.ambVol.connect(aS); aS.connect(E.revFin);
  // faixa externa passa pelo bus da música
  E.extG = g(0); E.extG.connect(E.musMix);
  E.synthG = g(1); E.synthG.connect(E.musMix);
  E.vib = {}; for (const [k, hz, ct] of [['a', 5.1, 13], ['b', 5.5, 7], ['c', 5.9, 18], ['d', 4.6, 5], ['f', 0.19, 260]]) { const o = c.createOscillator(), gg = g(ct); o.frequency.value = hz; o.connect(gg); o.start(); E.vib[k] = gg; }
  aplicarVolumes(true);
}
function aplicarVolumes(imediato) {
  const c = E.c; if (!c) return; const t = c.currentTime, tc = imediato ? 0.001 : 0.06;
  const ligadoMus = E.musica, tem = (E.fx || E.musica);
  for (const p of [E.musVol.gain, E.revMV.gain]) p.setTargetAtTime(ligadoMus ? curva(E.volMus) * G_MUS : 0, t, imediato ? 0.001 : 0.12);
  E.busFx.gain.setTargetAtTime(E.fx ? curva(E.volFx) * G_FX : 0, t, tc);
  E.busSt.gain.setTargetAtTime(tem ? curva(Math.max(E.fx ? E.volFx : 0, E.musica ? E.volMus : 0)) * G_ST : 0, t, tc);
  E.ambVol.gain.setTargetAtTime(tem ? curva(E.volAmb) * G_AMB : 0, t, imediato ? 0.001 : 0.15);
  if (E.ext) ajustarExtMedia();
}

/* ================= voz, envelopes, fontes ================= */
function Vz() {
  const ns = [], lp = []; let n = 0;
  return {
    vib(os, k) { const b = E.vib[k]; kr(os.detune); b.connect(os.detune); lp.push(() => b.disconnect(os.detune)); },
    lfoF(fl) { const b = E.vib.f; kr(fl.frequency); b.connect(fl.frequency); lp.push(() => b.disconnect(fl.frequency)); },
    nd(x) { ns.push(x); E.nos++; return x; },
    go(s, t0, t1, off) {
      n++; E.v++; ns.push(s);
      s.onended = () => { E.v--; if (--n === 0) { E.nos -= ns.length; for (let i = 0; i < lp.length; i++) { try { lp[i](); } catch (e) {} } for (let i = 0; i < ns.length; i++) { try { ns[i].disconnect(); } catch (e) {} } } };
      E.nos++; if (off !== undefined) s.start(t0, off); else s.start(t0); s.stop(t1); return s;
    },
  };
}
const lotado = (m = 96) => !E.offline && E.v > m; // teto de fontes simultâneas (com a fila adiada, E.v é o que está soando de verdade)
function adsr(gn, t, vol, a, dur, r, sus = 1, dc = 0) {
  const p = gn.gain, te = t + Math.max(dur, a);
  p.setValueAtTime(0, t); p.linearRampToValueAtTime(vol, t + a);
  if (sus < 1 && dc > 0) p.setTargetAtTime(vol * sus, t + a, dc);
  p.setTargetAtTime(0, te, r / 4.5);
  if (r < 0.2) return te + r * 1.5;
  p.setTargetAtTime(0, te + r, 0.018); return te + r + 0.11; // -39 dB em te+r; fecha o resto em ~0,1 s
}
/* panorama: até 4 panners fixos por destino (±0,4 e ±0,8), reaproveitados; antes era um StereoPanner novo por nota */
function porta(vz, d, pan) {
  if (!pan || !E.c.createStereoPanner) return d.in;
  const q = clamp(Math.round(pan * 2.5), -2, 2); if (!q) return d.in;
  const ps = d.pans || (d.pans = {}); let p = ps[q];
  if (!p) { p = ps[q] = E.c.createStereoPanner(); p.pan.value = q * 0.4; p.connect(d.in); if (d.nos) d.nos.push(p); }
  return p;
}
function pw(nome) {
  if (E.pw[nome]) return E.pw[nome];
  const H = {
    flauta: [1, 0.32, 0.1, 0.04, 0.02, 0.01], clarinete: [1, 0, 0.5, 0, 0.26, 0, 0.12, 0, 0.06, 0, 0.03],
    palheta: [1, 0.75, 0.55, 0.42, 0.3, 0.22, 0.15, 0.1, 0.07, 0.05, 0.03], piano: [1, 0.55, 0.38, 0.22, 0.14, 0.09, 0.055, 0.035, 0.02],
    metal: [1, 0.85, 0.65, 0.5, 0.38, 0.28, 0.2, 0.14, 0.1, 0.07, 0.05, 0.03], orgao: [1, 0.6, 0.4, 0.5, 0.15, 0.2, 0.08], fagote: [1, 0.7, 0.35, 0.3, 0.18, 0.12, 0.07, 0.04],
    oboe: [1, 0.9, 0.7, 0.45, 0.3, 0.18, 0.1, 0.06], suave: [1, 0.25, 0.08, 0.03],
  }[nome] || [1];
  const re = new Float32Array(H.length + 1), im = new Float32Array(H.length + 1); for (let i = 0; i < H.length; i++) im[i + 1] = H[i];
  return (E.pw[nome] = E.c.createPeriodicWave(re, im));
}
function vibrato(vz, alvo, t, t1, taxa, cents, atraso) {
  const c = E.c, l = c.createOscillator(), lg = vz.nd(c.createGain()); l.frequency.value = taxa * rnd(0.94, 1.06);
  lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, t + atraso); lg.gain.linearRampToValueAtTime(cents, t + atraso + 0.45);
  kr(alvo); l.connect(lg); lg.connect(alvo); vz.go(l, t, t1);
}
function ruido0(d, t, dur, o = {}) {
  if (lotado()) return; const c = E.c, vz = Vz(), s = c.createBufferSource(); s.buffer = E.buf[o.cor || 'branco']; s.loop = true;
  const fl = vz.nd(c.createBiquadFilter()); fl.type = o.tipo || 'bandpass'; fl.frequency.setValueAtTime(o.f || 1000, t); if (o.ate) { if (dur > 0.25) kr(fl.frequency); fl.frequency.exponentialRampToValueAtTime(o.ate, t + Math.max(dur, 0.02)); } fl.Q.value = o.q === undefined ? 1 : o.q;
  const gn = vz.nd(c.createGain()), a = o.atk === undefined ? 0.003 : o.atk, stop = adsr(gn, t, o.vol === undefined ? 0.1 : o.vol, a, Math.max(0, dur - a), o.rel === undefined ? Math.min(0.08, dur * 0.5) : o.rel);
  let no = fl; if (o.f2) { const f2 = vz.nd(c.createBiquadFilter()); f2.type = o.tipo2 || 'lowpass'; f2.frequency.value = o.f2; fl.connect(f2); no = f2; }
  s.connect(fl); no.connect(gn); gn.connect(porta(vz, d, o.pan)); vz.go(s, t, stop, rnd(0, 2));
}
/* tom simples: oscilador com envelope, filtro e glissando opcionais (efeitos e utilidades) */
function tom0(d, t, f, dur, o = {}) {
  if (lotado() || !(f > 0)) return; const c = E.c, vz = Vz(), os = c.createOscillator();
  if (o.onda) os.setPeriodicWave(pw(o.onda)); else os.type = o.tipo || 'sine';
  os.frequency.setValueAtTime(f, t); if (o.ate) os.frequency.exponentialRampToValueAtTime(o.ate, t + (o.glt || dur)); if (o.desaf) os.detune.value = o.desaf;
  const gn = vz.nd(c.createGain()), stop = adsr(gn, t, o.vol === undefined ? 0.1 : o.vol, o.atk === undefined ? 0.006 : o.atk, dur, o.rel === undefined ? 0.15 : o.rel, o.sus === undefined ? 1 : o.sus, o.dc || 0);
  let no = os; if (o.corte) { const fl = vz.nd(c.createBiquadFilter()); fl.type = 'lowpass'; fl.frequency.setValueAtTime(o.corte, t); if (o.corteAte) { kr(fl.frequency); fl.frequency.exponentialRampToValueAtTime(o.corteAte, t + dur); } fl.Q.value = o.q || 0.7; os.connect(fl); no = fl; }
  if (o.vib) vibrato(vz, os.detune, t, stop, o.vibTx || 5.5, o.vib, o.vibAt || 0.1);
  no.connect(gn); gn.connect(porta(vz, d, o.pan)); vz.go(os, t, stop);
}
const ruido = adiavel(ruido0), tom = adiavel(tom0);

/* ================= instrumentos ================= */
const I = {};
function ksBuf(f, bright, decay, len) {
  const sr = E.c.sampleRate, N = Math.max(2, Math.round(sr / clamp(f, 50, 3200))), chave = N + '|' + bright + '|' + decay + '|' + len;
  let r = E.ksc.get(chave); if (r) return r;
  const n = Math.floor(sr * len), b = E.c.createBuffer(1, n, sr), x = b.getChannelData(0), R = mulberry(N * 31 + Math.floor(bright * 100));
  let pr = 0; for (let i = 0; i < N; i++) { pr += bright * ((R() * 2 - 1) - pr); x[i] = pr; }
  for (let i = N; i < n; i++) x[i] = decay * 0.5 * (x[i - N] + x[i - N + 1 < n ? i - N + 1 : i - N]);
  let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(x[i])); const k = 0.9 / (pk || 1); for (let i = 0; i < n; i++) x[i] *= k;
  const fade = Math.floor(sr * 0.05); for (let i = 0; i < fade; i++) x[n - 1 - i] *= i / fade;
  r = { buf: b, f0: sr / N, dur: len }; E.ksc.set(chave, r); E.ksOrdem.push(chave);
  if (E.ksOrdem.length > 220) { for (let i = 0; i < 60; i++) E.ksc.delete(E.ksOrdem.shift()); }
  return r;
}
/* corda dedilhada (Karplus-Strong): harpa, alaúde, pizzicato, banjo */
I.ks = (d, t, f, dur, v, o = {}) => {
  if (lotado()) return; f = clamp(f, 55, 3200); const c = E.c, vz = Vz(), b = ksBuf(f, o.bright === undefined ? 0.6 : o.bright, o.decay === undefined ? 0.998 : o.decay, o.len || 2.2);
  const s = c.createBufferSource(); s.buffer = b.buf; s.playbackRate.value = f / b.f0;
  const fl = vz.nd(c.createBiquadFilter()); fl.type = 'lowpass'; fl.frequency.value = o.corte || clamp(f * 7 + 1400, 1800, 6500); fl.Q.value = 0.5;
  const gn = vz.nd(c.createGain()), ring = Math.min(o.ring || b.dur * 0.8, b.dur - 0.15);
  gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(v, t + 0.002); gn.gain.setValueAtTime(v, t + ring * 0.55); gn.gain.setTargetAtTime(0, t + ring * 0.55, ring * 0.14);
  s.connect(fl); fl.connect(gn); gn.connect(porta(vz, d, o.pan)); vz.go(s, t, t + ring + 0.25);
};
I.harpa = (d, t, f, du, v, o) => I.ks(d, t, f, du, v * 1.0, { bright: 0.5, decay: 0.9985, len: 2.3, ring: 1.85, ...o });
I.alaude = (d, t, f, du, v, o) => I.ks(d, t, f, du, v * 1.05, { bright: 0.36, decay: 0.9972, len: 1.8, ring: 1.4, corte: 3600, ...o });
I.pizz = (d, t, f, du, v, o) => I.ks(d, t, f, du, v * 1.1, { bright: 0.75, decay: 0.994, len: 1.0, ring: 0.55, corte: 4200, ...o });
I.banjo = (d, t, f, du, v, o) => I.ks(d, t, f, du, v * 0.9, { bright: 0.95, decay: 0.9965, len: 1.2, ring: 0.8, corte: 5200, ...o });
/* FM: sinos, mallets, caixinha de música, celesta */
I.fm = (d, t, f, dur, v, o = {}) => {
  if (lotado()) return; f = clamp(f, 80, 3600); const c = E.c, vz = Vz(), ca = c.createOscillator(), mo = c.createOscillator(), mg = vz.nd(c.createGain());
  const ratio = o.ratio || 3.5, idx = (o.idx === undefined ? 2 : o.idx) * f, dec = o.dec || 1.6;
  ca.frequency.value = f; mo.frequency.value = f * ratio; mg.gain.setValueAtTime(idx, t); mg.gain.setTargetAtTime(idx * 0.12, t, dec * 0.18);
  mo.connect(mg); mg.connect(ca.frequency);
  const gn = vz.nd(c.createGain()), a = o.atk || 0.002; gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(v, t + a); gn.gain.setTargetAtTime(0, t + a, dec * 0.22); gn.gain.setTargetAtTime(0, t + a + dec * 0.9, 0.025);
  ca.connect(gn); gn.connect(porta(vz, d, o.pan)); const fim = t + a + dec * 0.9 + 0.16; vz.go(ca, t, fim); vz.go(mo, t, fim);
};
I.sino = (d, t, f, du, v, o) => I.fm(d, t, f, du, v, { ratio: 3.5, idx: 1.6, dec: 1.9, ...o });
I.celesta = (d, t, f, du, v, o) => I.fm(d, t, f, du, v, { ratio: 4, idx: 0.7, dec: 1.2, ...o });
I.caixinha = (d, t, f, du, v, o) => I.fm(d, t, f, du, v, { ratio: 5, idx: 0.9, dec: 0.8, ...o });
I.marimba = (d, t, f, du, v, o) => I.fm(d, t, f, du, v, { ratio: 4, idx: 1.3, dec: 0.32, ...o });
I.glock = (d, t, f, du, v, o) => I.fm(d, t, f, du, v * 0.8, { ratio: 3.99, idx: 0.6, dec: 1.0, ...o });
I.sinograve = (d, t, f, du, v, o) => { I.fm(d, t, f, du, v, { ratio: 2.76, idx: 1.5, dec: 3.4, ...o }); I.fm(d, t, f * 0.5, du, v * 0.6, { ratio: 1.0, idx: 0.3, dec: 3.6, ...o }); };
I.epiano = (d, t, f, du, v, o) => I.fm(d, t, f, du, v * 0.9, { ratio: 1, idx: 0.55, dec: 1.4, atk: 0.004, ...o });
/* sopros */
I.flauta = (d, t, f, dur, v, o = {}) => {
  if (lotado()) return; const c = E.c, vz = Vz(), os = c.createOscillator(); os.setPeriodicWave(pw('flauta')); os.frequency.value = f;
  const gn = vz.nd(c.createGain()), stop = adsr(gn, t, v, o.atk || 0.07, dur, o.rel || 0.14);
  const fl = vz.nd(c.createBiquadFilter()); fl.type = 'lowpass'; fl.frequency.value = clamp(f * 5, 1500, 5200); fl.Q.value = 0.4;
  vz.vib(os, 'a');
  os.connect(fl); fl.connect(gn); const p = porta(vz, d, o.pan); gn.connect(p); vz.go(os, t, stop);
  if (dur < 0.3) return; const ns = c.createBufferSource(); ns.buffer = E.buf.rosa; ns.loop = true; const nf = vz.nd(c.createBiquadFilter()); nf.type = 'bandpass'; nf.frequency.value = clamp(f * 2.2, 1200, 4200); nf.Q.value = 1.6;
  const ng = vz.nd(c.createGain()); adsr(ng, t, v * 0.22, o.atk || 0.07, dur, o.rel || 0.14); ns.connect(nf); nf.connect(ng); ng.connect(p); vz.go(ns, t, stop, rnd(0, 3));
};
function sopro(nome, onda, corteK, vib, atkD, rm) {
  return (d, t, f, dur, v, o = {}) => {
    if (lotado()) return; const c = E.c, vz = Vz(), os = c.createOscillator(); os.setPeriodicWave(pw(onda)); os.frequency.value = f;
    const gn = vz.nd(c.createGain()), stop = adsr(gn, t, v, o.atk || atkD, dur, o.rel || rm);
    const fl = vz.nd(c.createBiquadFilter()); fl.type = 'lowpass'; kr(fl.frequency); fl.frequency.setValueAtTime(clamp(f * corteK * 0.6, 400, 4000), t); fl.frequency.linearRampToValueAtTime(clamp(f * corteK, 500, 4600), t + 0.12); fl.Q.value = 0.8;
    vz.vib(os, 'b'); os.connect(fl); fl.connect(gn); gn.connect(porta(vz, d, o.pan)); vz.go(os, t, stop);
  };
}
I.clarinete = sopro('clarinete', 'clarinete', 5, 9, 0.05, 0.12);
I.fagote = sopro('fagote', 'fagote', 4, 8, 0.04, 0.1);
I.oboe = sopro('oboe', 'oboe', 4.5, 10, 0.05, 0.12);
I.acordeao = (d, t, f, dur, v, o = {}) => {
  if (lotado()) return; const c = E.c, vz = Vz(), gn = vz.nd(c.createGain()), stop = adsr(gn, t, v * 0.8, o.atk || 0.035, dur, o.rel || 0.09);
  const fl = vz.nd(c.createBiquadFilter()); fl.type = 'lowpass'; fl.frequency.value = clamp(f * 4, 900, 3200); fl.Q.value = 0.6;
  const tr = vz.nd(c.createGain()); tr.gain.value = 0.88; const l = c.createOscillator(), lg = vz.nd(c.createGain()); l.frequency.value = 5.8; lg.gain.value = 0.1; l.connect(lg); lg.connect(tr.gain); vz.go(l, t, stop);
  for (const dt of [-8, 7]) { const os = c.createOscillator(); os.setPeriodicWave(pw('palheta')); os.frequency.value = f; os.detune.value = dt; os.connect(fl); vz.go(os, t, stop); }
  fl.connect(tr); tr.connect(gn); gn.connect(porta(vz, d, o.pan));
};
I.rabeca = (d, t, f, dur, v, o = {}) => {
  if (lotado()) return; const c = E.c, vz = Vz(), os = c.createOscillator(); os.type = 'sawtooth'; os.frequency.value = f;
  const gn = vz.nd(c.createGain()), stop = adsr(gn, t, v * 0.7, o.atk || 0.06, dur, o.rel || 0.1);
  const lp = vz.nd(c.createBiquadFilter()); lp.type = 'lowpass'; lp.frequency.value = clamp(f * 4.5, 1400, 4200); lp.Q.value = 0.7;
  const pk = vz.nd(c.createBiquadFilter()); pk.type = 'peaking'; pk.frequency.value = 1250; pk.Q.value = 1.2; pk.gain.value = 6;
  vz.vib(os, 'c'); os.connect(lp); lp.connect(pk); pk.connect(gn); gn.connect(porta(vz, d, o.pan)); vz.go(os, t, stop);
  if (dur < 0.3) return; const ns = c.createBufferSource(); ns.buffer = E.buf.rosa; ns.loop = true; const nf = vz.nd(c.createBiquadFilter()); nf.type = 'bandpass'; nf.frequency.value = clamp(f * 3, 1200, 3600); nf.Q.value = 1;
  const ng = vz.nd(c.createGain()); adsr(ng, t, v * 0.1, 0.05, dur, 0.1); ns.connect(nf); nf.connect(ng); ng.connect(gn); vz.go(ns, t, stop, rnd(0, 3));
};
/* cordas de ensemble: saws desafinados, ataque lento, vibrato */
I.cordas = (d, t, f, dur, v, o = {}) => {
  if (lotado(80)) return; const c = E.c, vz = Vz(), gn = vz.nd(c.createGain()), a = o.atk || 0.45, um = o.n === 1, stop = adsr(gn, t, v * (um ? 0.72 : 0.55), a, dur, o.rel || 0.7);
  const fl = vz.nd(c.createBiquadFilter()); fl.type = 'lowpass'; kr(fl.frequency); fl.frequency.setValueAtTime(clamp(f * 2.2, 500, 1400), t); fl.frequency.linearRampToValueAtTime(o.corte || clamp(f * 4.5, 900, 3000), t + a + 0.2); fl.Q.value = 0.6;
  for (const dt of (um ? [rnd(-6, 6)] : [-10, 9])) { const os = c.createOscillator(); os.type = 'sawtooth'; os.frequency.value = f; os.detune.value = dt + rnd(-2, 2); if (dur > 0.35) vz.vib(os, 'b'); os.connect(fl); vz.go(os, t, stop); }
  fl.connect(gn); gn.connect(porta(vz, d, o.pan));
};
I.cordasC = (d, t, f, dur, v, o) => I.cordas(d, t, f, dur, v, { atk: 0.04, rel: 0.12, n: 2, ...o }); // spiccato/marcato (ritmado)
I.brass = (d, t, f, dur, v, o = {}) => {
  if (lotado(80)) return; const c = E.c, vz = Vz(), gn = vz.nd(c.createGain()), a = o.atk || 0.05, um = o.n === 1, stop = adsr(gn, t, v * (um ? 0.72 : 0.55), a, dur, o.rel || 0.14);
  const fl = vz.nd(c.createBiquadFilter()); fl.type = 'lowpass'; fl.Q.value = 1.1; kr(fl.frequency); const fh = clamp(f * (3 + 3.5 * (o.br === undefined ? 0.7 : o.br)), 900, 4200);
  fl.frequency.setValueAtTime(f * 1.3, t); fl.frequency.exponentialRampToValueAtTime(fh, t + a + 0.06); fl.frequency.setTargetAtTime(fh * 0.6, t + a + 0.1, 0.5);
  for (const dt of (um ? [0] : [-6, 6])) { const os = c.createOscillator(); os.type = 'sawtooth'; os.frequency.value = f; os.detune.value = dt; os.connect(fl); vz.go(os, t, stop); }
  fl.connect(gn); gn.connect(porta(vz, d, o.pan));
};
I.trompa = (d, t, f, dur, v, o) => I.brass(d, t, f, dur, v * 0.9, { atk: 0.09, br: 0.35, ...o });
I.tuba = (d, t, f, dur, v, o = {}) => {
  if (lotado()) return; const c = E.c, vz = Vz(), gn = vz.nd(c.createGain()), stop = adsr(gn, t, v * 0.8, 0.02, dur, o.rel || 0.07);
  const fl = vz.nd(c.createBiquadFilter()); fl.type = 'lowpass'; kr(fl.frequency); fl.frequency.setValueAtTime(900, t); fl.frequency.exponentialRampToValueAtTime(380, t + 0.18); fl.Q.value = 1;
  const a = c.createOscillator(), b = c.createOscillator(); a.type = 'sawtooth'; b.type = 'square'; a.frequency.value = f; b.frequency.value = f; b.detune.value = 5; const bg = vz.nd(c.createGain()); bg.gain.value = 0.5; a.connect(fl); b.connect(bg); bg.connect(fl);
  fl.connect(gn); gn.connect(porta(vz, d, o.pan)); vz.go(a, t, stop); vz.go(b, t, stop);
};
/* piano seco */
I.piano = (d, t, f, dur, v, o = {}) => {
  if (lotado()) return; const c = E.c, vz = Vz(), gn = vz.nd(c.createGain()), tau = clamp(0.22 + 70 / f, 0.25, 1.4) * (o.dec || 1);
  gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(v, t + 0.004); gn.gain.setTargetAtTime(v * 0.0001, t + 0.004, tau);
  const stop = t + Math.min(dur + 0.9, tau * 6 + 0.1); if (dur < tau * 4) { gn.gain.setTargetAtTime(0, t + dur, 0.1); }
  const fl = vz.nd(c.createBiquadFilter()); fl.type = 'lowpass'; kr(fl.frequency); fl.frequency.setValueAtTime(clamp(f * 9, 1500, 6000), t); fl.frequency.setTargetAtTime(clamp(f * 2.5, 600, 2400), t, 0.25); fl.Q.value = 0.5;
  const og = vz.nd(c.createGain()); og.gain.value = 0.55; og.connect(fl);
  for (const dt of [-3, 3]) { const os = c.createOscillator(); os.setPeriodicWave(pw('piano')); os.frequency.value = f; os.detune.value = dt; os.connect(og); vz.go(os, t, stop); }
  fl.connect(gn); const p = porta(vz, d, o.pan); gn.connect(p);
  ruido(d, t, 0.025, { f: clamp(f * 3, 800, 3000), q: 1, vol: v * 0.1, pan: o.pan });
};
/* pads sintéticos */
I.pad = (d, t, f, dur, v, o = {}) => {
  if (lotado(80)) return; const c = E.c, vz = Vz(), a = o.atk || 1.0, gn = vz.nd(c.createGain()), stop = adsr(gn, t, v * 0.5, a, dur, o.rel || 1.4);
  const fl = vz.nd(c.createBiquadFilter()); fl.type = 'lowpass'; kr(fl.frequency); fl.frequency.setValueAtTime(o.corte0 || 500, t); fl.frequency.linearRampToValueAtTime(o.corte || 1700, t + a + dur * 0.4); fl.Q.value = 0.9;
  const tipos = o.tipos || ['sawtooth', 'sawtooth'], dts = [-9, 8];
  for (let i = 0; i < tipos.length; i++) { const os = c.createOscillator(); os.type = tipos[i]; os.frequency.value = f; os.detune.value = dts[i] + rnd(-3, 3); os.connect(fl); vz.go(os, t, stop); }
  vz.lfoF(fl); fl.connect(gn); gn.connect(porta(vz, d, o.pan));
};
I.pad80 = (d, t, f, dur, v, o) => I.pad(d, t, f, dur, v * 0.9, { atk: 0.7, corte: 2300, tipos: ['sawtooth', 'sawtooth'], ...o });
I.coro = (d, t, f, dur, v, o = {}) => {
  if (lotado(72)) return; const c = E.c, vz = Vz(), a = o.atk || 0.6, um = o.n === 1, gn = vz.nd(c.createGain()), stop = adsr(gn, t, v * (um ? 0.9 : 0.7), a, dur, o.rel || 0.8);
  const V = { a: [[800, 1], [1150, 0.5], [2900, 0.2]], o: [[450, 1], [800, 0.45], [2830, 0.12]], u: [[325, 1], [700, 0.4], [2530, 0.1]] }[o.vogal || 'a'];
  const src = vz.nd(c.createGain()); src.gain.value = 0.5;
  for (const dt of (um ? [rnd(-5, 5)] : [-8, 8])) { const os = c.createOscillator(); os.type = 'sawtooth'; os.frequency.value = f; os.detune.value = dt; vz.vib(os, 'a'); os.connect(src); vz.go(os, t, stop); }
  for (const [fq, ga] of (um ? V.slice(0, 2) : V)) { const bp = vz.nd(c.createBiquadFilter()); bp.type = 'bandpass'; bp.frequency.value = fq; bp.Q.value = 7; const bg = vz.nd(c.createGain()); bg.gain.value = ga * 1.6; src.connect(bp); bp.connect(bg); bg.connect(gn); }
  gn.connect(porta(vz, d, o.pan));
};
/* baixos */
I.baixo = (d, t, f, dur, v, o = {}) => {
  if (lotado()) return; f = Math.max(f, 41); const tipo = o.tipo || 'ac';
  if (tipo === 'tuba') { I.tuba(d, t, f, dur, v, o); return; }
  if (tipo === 'fagote') { I.fagote(d, t, f * 2, dur, v * 0.9, o); return; }
  const c = E.c, vz = Vz(), gn = vz.nd(c.createGain());
  const fl = vz.nd(c.createBiquadFilter()); fl.type = 'lowpass'; fl.Q.value = tipo === 'syn' ? 4 : 0.7; if (tipo !== 'sub') kr(fl.frequency);
  let stop;
  if (tipo === 'sub') { stop = adsr(gn, t, v * 0.9, 0.04, dur, 0.3); fl.frequency.value = 300; const a = c.createOscillator(), b = c.createOscillator(), bg = vz.nd(c.createGain()); a.frequency.value = f; b.frequency.value = f * 2; bg.gain.value = 0.18; a.connect(fl); b.connect(bg); bg.connect(fl); vz.go(a, t, stop); vz.go(b, t, stop); }
  else if (tipo === 'syn') { stop = adsr(gn, t, v * 0.6, 0.006, dur * 0.85, 0.08, 0.5, 0.12); fl.frequency.setValueAtTime(f * 7, t); fl.frequency.setTargetAtTime(f * 1.8, t, 0.1); const a = c.createOscillator(), s = c.createOscillator(), sg = vz.nd(c.createGain()); a.type = 'sawtooth'; a.frequency.value = f; s.frequency.value = f; sg.gain.value = 0.7; a.connect(fl); s.connect(sg); sg.connect(fl); vz.go(a, t, stop); vz.go(s, t, stop); }
  else { stop = adsr(gn, t, v, 0.006, dur * 0.8, 0.12, 0.45, 0.22); fl.frequency.setValueAtTime(clamp(f * 9, 300, 1400), t); fl.frequency.setTargetAtTime(clamp(f * 2.5, 150, 500), t, 0.08); const a = c.createOscillator(), b = c.createOscillator(), bg = vz.nd(c.createGain()); a.type = 'triangle'; a.frequency.value = f; b.type = 'sawtooth'; b.frequency.value = f; bg.gain.value = 0.22; a.connect(fl); b.connect(bg); bg.connect(fl); vz.go(a, t, stop); vz.go(b, t, stop); }
  fl.connect(gn); gn.connect(porta(vz, d, o.pan));
};
I.synlead = (d, t, f, dur, v, o = {}) => {
  if (lotado()) return; const c = E.c, vz = Vz(), gn = vz.nd(c.createGain()), stop = adsr(gn, t, v * 0.5, 0.012, dur, o.rel || 0.25, 0.6, 0.2);
  const fl = vz.nd(c.createBiquadFilter()); fl.type = 'lowpass'; fl.Q.value = 2; kr(fl.frequency); fl.frequency.setValueAtTime(clamp(f * 8, 1000, 4500), t); fl.frequency.setTargetAtTime(clamp(f * 2.4, 700, 2200), t, 0.3);
  for (const [tp, dt] of [['sawtooth', -7], ['square', 7]]) { const os = c.createOscillator(); os.type = tp; os.frequency.value = f; os.detune.value = dt; const og = vz.nd(c.createGain()); og.gain.value = tp === 'square' ? 0.4 : 0.7; os.connect(og); og.connect(fl); vz.go(os, t, stop); }
  fl.connect(gn); gn.connect(porta(vz, d, o.pan));
};
I.arpsyn = (d, t, f, dur, v, o = {}) => {
  if (lotado()) return; const c = E.c, vz = Vz(), gn = vz.nd(c.createGain()); gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(v * 0.45, t + 0.004); gn.gain.setTargetAtTime(0, t + 0.01, 0.1); const stop = t + 0.8;
  const fl = vz.nd(c.createBiquadFilter()); fl.type = 'lowpass'; fl.Q.value = 3; kr(fl.frequency); fl.frequency.setValueAtTime(clamp(f * 7, 1200, 4800), t); fl.frequency.setTargetAtTime(clamp(f * 1.5, 500, 1500), t, 0.08);
  const a = c.createOscillator(); a.type = 'sawtooth'; a.frequency.value = f; a.detune.value = rnd(-5, 5); a.connect(fl); fl.connect(gn); gn.connect(porta(vz, d, o.pan)); vz.go(a, t, stop);
};
for (const k of Object.keys(I)) I[k] = adiavel(I[k]); // todos os instrumentos entram na fila adiada
/* percussão sintetizada */
const D = {};
const DR = adiavel((d, t, f0, f1, tauPitch, dur, v, o = {}) => {
  if (lotado()) return; const c = E.c, vz = Vz(), os = c.createOscillator(), gn = vz.nd(c.createGain()); os.frequency.setValueAtTime(f0, t); os.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + tauPitch);
  gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(v, t + 0.002); gn.gain.setTargetAtTime(0, t + 0.004, dur / 4.5); gn.gain.setTargetAtTime(0, t + dur, 0.018); os.connect(gn); gn.connect(porta(vz, d, o.pan)); vz.go(os, t, t + dur + 0.11);
});
D.bumbo = (d, t, v, o) => { DR(d, t, 135, 46, 0.075, 0.26, v * 1.0, o); ruido(d, t, 0.012, { tipo: 'lowpass', f: 2200, vol: v * 0.22, pan: o && o.pan }); };
D.surdo = (d, t, v, o) => { DR(d, t, 98, 55, 0.11, 0.55, v * 1.0, o); ruido(d, t, 0.05, { tipo: 'lowpass', f: 420, vol: v * 0.3, pan: o && o.pan }); };
D.taiko = (d, t, v, o) => { DR(d, t, 128, 62, 0.14, 0.95, v * 1.0, o); DR(d, t, 190, 100, 0.05, 0.22, v * 0.35, o); ruido(d, t, 0.06, { tipo: 'bandpass', f: 650, q: 0.8, vol: v * 0.3, pan: o && o.pan }); };
D.timpano = (d, t, v, o) => { DR(d, t, 118, 78, 0.18, 1.2, v * 0.95, o); ruido(d, t, 0.04, { tipo: 'bandpass', f: 500, q: 1, vol: v * 0.18, pan: o && o.pan }); };
D.tom = (d, t, v, o) => { const f = (o && o.f) || 160; DR(d, t, f * 1.4, f, 0.06, 0.35, v * 0.9, o); };
D.caixa = (d, t, v, o) => { DR(d, t, 215, 170, 0.04, 0.13, v * 0.5, o); ruido(d, t, 0.17, { f: 2300, q: 0.7, vol: v * 0.38, f2: 6000, rel: 0.11, pan: o && o.pan }); };
D.clave = (d, t, v, o) => { tom(d, t, 1850, 0.02, { vol: v * 0.3, atk: 0.001, rel: 0.05, pan: o && o.pan }); tom(d, t, 2700, 0.01, { vol: v * 0.1, atk: 0.001, rel: 0.03, pan: o && o.pan }); };
D.bloco = (d, t, v, o) => { tom(d, t, (o && o.f) || 880, 0.02, { vol: v * 0.35, atk: 0.001, rel: 0.07, ate: ((o && o.f) || 880) * 0.82, pan: o && o.pan }); ruido(d, t, 0.01, { f: 2500, vol: v * 0.08 }); };
D.chimbal = (d, t, v, o) => ruido(d, t, (o && o.aberto) ? 0.3 : 0.06, { tipo: 'highpass', f: 5200, f2: 9500, q: 0.5, vol: v * 0.12, rel: (o && o.aberto) ? 0.22 : 0.04, pan: o && o.pan });
D.shaker = (d, t, v, o) => ruido(d, t, 0.07, { f: 5600, q: 0.8, f2: 9000, vol: v * 0.13, atk: 0.018, rel: 0.045, pan: o && o.pan });
D.pandeiro = (d, t, v, o) => { ruido(d, t, 0.1, { f: 3600, q: 0.9, f2: 8000, vol: v * 0.22, atk: 0.002, rel: 0.07, pan: o && o.pan }); tom(d, t, 200, 0.03, { vol: v * 0.12, atk: 0.001, rel: 0.08, ate: 150, pan: o && o.pan }); };
D.prato = (d, t, v, o) => { const dur = (o && o.dur) || 1.4; ruido(d, t, dur, { f: 4300, q: 0.35, f2: 8200, vol: v * 0.1, atk: (o && o.atk) || 0.004, rel: dur * 0.8, pan: o && o.pan }); tom(d, t, 3100, 0.05, { vol: v * 0.015, rel: dur * 0.5, tipo: 'triangle' }); };
D.triangulo = (d, t, v, o) => { for (const [f, g] of [[2650, 1], [3980, 0.5], [5230, 0.2]]) tom(d, t + 0.0, f * rnd(0.998, 1.002), 0.01, { vol: v * 0.05 * g, atk: 0.001, rel: 1.3 }); };
D.palmas = (d, t, v, o) => { for (let i = 0; i < 3; i++) ruido(d, t + i * 0.011, 0.035, { f: 1500, q: 1.2, f2: 4200, vol: v * 0.2 * (1 - i * 0.2), rel: 0.03 }); };
D.sinoMao = (d, t, v) => I.sino(d, t, 1760 * rnd(0.99, 1.01), 0, v * 0.5, { dec: 0.7 });
function rufar(d, t, dur, v0, v1, passo, inst = 'caixa') { for (let x = 0; x < dur; x += passo) { const k = x / dur; D[inst](d, t + x + rnd(-0.003, 0.003), v0 + (v1 - v0) * k); } }

/* ================= teoria musical ================= */
const MODOS = { maior: [0, 2, 4, 5, 7, 9, 11], menor: [0, 2, 3, 5, 7, 8, 10], dorico: [0, 2, 3, 5, 7, 9, 10], frigio: [0, 1, 3, 5, 7, 8, 10], lidio: [0, 2, 4, 6, 7, 9, 11], mixo: [0, 2, 4, 5, 7, 9, 10], menorH: [0, 2, 3, 5, 7, 8, 11] };
const NUMR = { I: 0, II: 2, III: 4, IV: 5, V: 7, VI: 9, VII: 11 };
const ROM = /^([b#]?)(VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)(.*)$/;
const ACS = new Map();
function acorde(tok) {
  if (ACS.has(tok)) return ACS.get(tok);
  const m = ROM.exec(tok); if (!m) throw new Error('acorde inválido ' + tok);
  const up = m[2] === m[2].toUpperCase(), r = (NUMR[m[2].toUpperCase()] + (m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0) + 12) % 12, suf = m[3];
  let iv = up ? [0, 4, 7] : [0, 3, 7];
  if (suf.includes('°') || suf.includes('dim')) iv = [0, 3, 6]; if (suf.includes('sus')) iv = [0, 5, 7]; if (suf === '5') iv = [0, 7, 12];
  if (suf.includes('M7')) iv = iv.concat(11); else if (suf.includes('7')) iv = iv.concat(10); if (suf.includes('add9')) iv = iv.concat(14); if (suf.includes('6')) iv = iv.concat(9);
  const o = { r, iv, pcs: new Set(iv.map((x) => (r + x) % 12)), nome: tok }; ACS.set(tok, o); return o;
}
const parseProg = (s) => s.trim().split(/\s+/).map((b) => b.split('/').map(acorde));

/* ================= paletas por mundo ================= */
const MUNDO = {
  reino: { lead: 'flauta', harm: 'alaude', pad: 'cordas', baixo: 'ac', contra: 'clarinete', sino: 'sino', pref: ['dorico', 'menor', 'mixo'], kit: {}, rv: 1, oct: 0, ass: 'harpa' },
  mar: { lead: 'acordeao', harm: 'banjo', pad: 'acordeao', baixo: 'tuba', contra: 'flauta', sino: 'glock', pref: ['maior', 'mixo'], kit: { bumbo: 'surdo', taiko: 'surdo' }, rv: 0.9, oct: 0, stac: 0.85, ass: 'bolhas' },
  conto: { lead: 'celesta', harm: 'caixinha', pad: 'cordas', baixo: 'ac', contra: 'flauta', sino: 'celesta', pref: ['maior', 'lidio'], kit: { bumbo: null, taiko: 'timpano', caixa: 'clave', chimbal: 'shaker', surdo: null }, rv: 1.25, oct: 0, ass: 'brilho', tempo: 0.95 },
  espaco: { lead: 'synlead', harm: 'arpsyn', pad: 'pad', baixo: 'sub', contra: 'pad80', sino: 'epiano', pref: ['lidio', 'frigio', 'menor'], kit: { caixa: 'bloco', taiko: 'bumbo', surdo: 'bumbo' }, rv: 1.6, oct: 0, dl: 0.55, ass: 'varredura' },
  herois: { lead: 'brass', harm: 'cordasC', pad: 'cordas', baixo: 'ac', contra: 'trompa', sino: 'sino', pref: ['maior', 'mixo', 'menor'], kit: { bumbo: 'timpano', surdo: 'timpano' }, rv: 1.1, oct: 0, ass: 'timp' },
  misterio: { lead: 'piano', harm: 'piano', pad: 'pad80', baixo: 'syn', contra: 'clarinete', sino: 'sinograve', pref: ['dorico', 'frigio', 'menorH'], kit: { surdo: 'bumbo', taiko: 'surdo' }, rv: 1.15, oct: 0, ass: 'plink', tempo: 0.93 },
  piratas: { lead: 'rabeca', harm: 'banjo', pad: 'acordeao', baixo: 'tuba', contra: 'acordeao', sino: 'glock', pref: ['dorico', 'mixo', 'menor'], kit: { taiko: 'surdo' }, rv: 0.85, oct: 0, ass: 'pandeiro' },
  livre: { lead: 'flauta', harm: 'harpa', pad: 'cordas', baixo: 'ac', contra: 'clarinete', sino: 'sino', pref: [], kit: {}, rv: 1, oct: 0, ass: 'sino' },
};
/* ajuste de volume por instrumento (equaliza a sonoridade entre eles) */
const TR = {flauta:0.42,alaude:1.37,harpa:1.9,pizz:1.76,banjo:2.3,sino:0.73,celesta:0.79,caixinha:0.86,marimba:1.2,glock:0.99,sinograve:0.51,epiano:0.87,clarinete:0.4,fagote:0.52,oboe:0.6,acordeao:0.63,rabeca:0.66,cordas:0.77,cordasC:0.82,brass:0.82,trompa:0.83,tuba:0.58,piano:1.03,pad:1.5,pad80:1.5,coro:2.6,synlead:1.4,arpsyn:2.2,ac:0.69,syn:0.77,sub:0.5};
const BAIXOS = { ac: 1, syn: 1, sub: 1, tuba: 1, fagote: 1 };
function tocar(nome, d, t, m, dur, v, o) {
  m = clamp(m, 28, 96); const f = mtof(m), vv = v * (TR[nome] || 1);
  const fn = I[nome]; if (fn) fn(d, t, f, dur, vv, o);
}
function tocarBaixo(nome, d, t, m, dur, v, o) { I.baixo(d, t, mtof(clamp(m, 28, 60)), dur, v * (TR[nome] || 1), { ...o, tipo: nome }); }

/* ================= padrões de percussão (4/4 = 16 passos; sufixos _68/_34 = 12) ================= */
const PAT = {
  folk: [['bumbo', 'x.......x.......', 0.8], ['pandeiro', '..x...x...x...x.', 0.5], ['shaker', 'x.x.x.x.x.x.x.x.', 0.35]],
  folk2: [['pandeiro', 'x.xxx.xxx.xxx.xx', 0.45], ['surdo', '....x.......x...', 0.55], ['triangulo', 'X...............', 0.5]],
  suave: [['bumbo', 'x.......x.......', 0.35], ['shaker', 'x...x...x...x...', 0.28], ['triangulo', 'X...............', 0.45]],
  marcha: [['surdo', 'X...x...X...x...', 0.8], ['caixa', 'x.x.xxx.x.x.xxx.', 0.42], ['shaker', 'x.x.x.x.x.x.x.x.', 0.3]],
  taverna: [['bumbo', 'x.....x.x.......', 0.85], ['palmas', '....x.......x...', 0.75], ['pandeiro', 'x.x.x.x.x.x.x.x.', 0.5], ['shaker', '..x...x...x...x.', 0.3]],
  combate: [['bumbo', 'X..xX...X.xxX...', 0.95], ['taiko', 'X.......X.......', 0.9], ['caixa', '....X.......X.o.', 0.75], ['chimbal', 'x.x.x.x.x.x.x.x.', 0.5]],
  combate2: [['tom', '..o...o...o...o.', 0.55], ['prato', 'X...............', 0.7], ['caixa', 'o.......o.....o.', 0.28]],
  boss: [['bumbo', 'X..xX.x.X..xX.xx', 0.95], ['taiko', 'X...X...X...X...', 1], ['caixa', '..X...X...X...XX', 0.8], ['prato', 'X...............', 0.85]],
  coracao: [['surdo', 'X.x.............', 0.85]],
  coracao2: [['taiko', 'X.......x.......', 0.7]],
  desc: [['bloco', '..o.....x...o...', 0.5], ['clave', '........o.......', 0.4]],
  pulso: [['surdo', 'x...x...x...x...', 0.38], ['shaker', 'x.x.x.x.x.x.x.x.', 0.25]],
  comedia: [['bloco', 'x.x...x.x.x...x.', 0.7], ['bumbo', 'x...x...x...x...', 0.6], ['clave', '..x...x...x...x.', 0.4]],
  furtivo: [['clave', 'x..x..x...x..x..', 0.5], ['shaker', '..x...x...x...x.', 0.3], ['bloco', '......x.......x.', 0.28]],
  epico: [['timpano', 'X.......x.x.....', 0.9], ['taiko', '....X.......X...', 0.8], ['prato', 'X...............', 0.55], ['caixa', 'x.x.x.x.x.x.x.x.', 0.22]],
  eletro: [['bumbo', 'X...X...X...X...', 0.7], ['chimbal', '..x...x...x...x.', 0.4], ['shaker', 'xxxxxxxxxxxxxxxx', 0.13]],
  folk_68: [['bumbo', 'x.....x.....', 0.8], ['pandeiro', '..x.x...x.x.', 0.5], ['shaker', 'x.x.x.x.x.x.', 0.3]],
  folk2_68: [['pandeiro', 'x.xx.xx.xx.x', 0.45], ['surdo', 'x.....x.....', 0.55]],
  suave_68: [['bumbo', 'x...........', 0.35], ['shaker', 'x..x..x..x..', 0.25]],
  taverna_68: [['bumbo', 'x.....x.....', 0.85], ['palmas', '...x..x.x...', 0.7], ['pandeiro', 'x.xx.xx.xx.x', 0.5]],
  marcha_68: [['surdo', 'x.....x.....', 0.8], ['caixa', 'x.x.xxx.x.x.', 0.42], ['shaker', 'x.x.x.x.x.x.', 0.3]],
  comedia_68: [['bloco', 'x.x...x.x...', 0.7], ['bumbo', 'x.....x.....', 0.6], ['clave', '..x...x...x.', 0.4]],
  suave_34: [['bumbo', 'x...........', 0.35], ['shaker', '....x...x...', 0.25], ['triangulo', 'X...........', 0.4]],
  folk_34: [['bumbo', 'x...........', 0.6], ['pandeiro', '....x...x...', 0.45], ['shaker', 'x.x.x.x.x.x.', 0.25]],
};
const FLEX68 = { aventura: 'folk', taverna: 'taverna', viagem: 'marcha', comedia: 'comedia', exploracao: 'suave', lobby: 'suave' };

/* ================= humores ================= */
const C_VIVO = [[1], [0.5, 0.5], [0.5, 0.5], [0.75, 0.25], [0.25, 0.25, 0.5], [0.5, 0.25, 0.25], [1, 1]];
const C_SUAVE = [[1], [1], [0.5, 0.5], [0.75, 0.25], [2], [1, 1]];
const C_LENTO = [[2], [1, 1], [1.5, 0.5], [1], [1, 0.5, 0.5]];
const C_STAC = [[0.5, 0.5], [0.25, 0.25, 0.5], [0.5, 0.25, 0.25], [0.25, 0.25, 0.25, 0.25], [0.5, 0.5]];
const C_SINC = [[0.75, 0.25], [0.5, 0.5], [0.25, 0.5, 0.25], [0.75, 0.25]];
const C_68 = [[1], [0.5, 0.5], [1 / 3, 1 / 3, 1 / 3], [2 / 3, 1 / 3], [0.5, 0.5], [1 / 3, 1 / 3, 1 / 3]];
const H = {};
H.aventura = { bpm: [128, 140], int: 0.6, cells: C_VIVO, pausa: 0.05, salto: 0.22, flex: 1, tons: [0, 2, 5, 7, 9],
  sets: [{ modo: 'maior', A: ['I vi IV V I vi V I', 'I IV vi V I IV V I', 'I iii IV V I IV V I'], B: ['IV I ii V', 'vi iii IV V'] }, { modo: 'mixo', A: ['I bVII IV V I bVII V I', 'I bVII IV I I bVII IV V'], B: ['IV I bVII V'] }, { modo: 'lidio', A: ['I II I V I II V I'], B: ['vi II IV V'] }],
  camadas: [{ r: 'pad', est: 'sust', min: 0, v: 0.5 }, { r: 'baixo', est: 'raiz', min: 0, v: 0.9 }, { r: 'harm', est: 'dedilhado', min: 0.05, v: 0.85 }, { r: 'harm', est: 'contratempo', min: 0.4, v: 0.7 }, { r: 'lead', est: 'motivo', min: 0, v: 1 }, { r: 'contra', est: 'longa', min: 0.55, v: 0.7 }, { r: 'perc', est: 'folk', min: 0.2, v: 0.9 }, { r: 'perc', est: 'folk2', min: 0.55, v: 0.8 }] };
H.exploracao = { bpm: [96, 108], int: 0.5, cells: C_SUAVE, pausa: 0.12, salto: 0.2, flex: 1, tons: [2, 5, 7, 0, 9],
  sets: [{ modo: 'lidio', A: ['I II I V I II V I', 'I II vii V I vi II I'], B: ['vi IV II V'] }, { modo: 'maior', A: ['I IV I V I vi V I', 'I V vi iii IV I V I'], B: ['IV V iii V'] }, { modo: 'mixo', A: ['I IV bVII IV I IV V I'], B: ['bVII IV I V'] }],
  camadas: [{ r: 'pad', est: 'sust', min: 0, v: 0.45 }, { r: 'baixo', est: 'raiz2', min: 0.1, v: 0.7 }, { r: 'harm', est: 'arpejo', min: 0, v: 0.8 }, { r: 'lead', est: 'motivo', min: 0.05, v: 0.9 }, { r: 'contra', est: 'longa', min: 0.6, v: 0.6 }, { r: 'perc', est: 'suave', min: 0.35, v: 0.8 }, { r: 'tex', est: 'sinos', min: 0.3, v: 0.5 }] };
H.tensao = { bpm: [82, 94], int: 0.35, cells: C_SINC, pausa: 0.3, salto: 0.3, auto: { de: 0.15, ate: 1, n: 36 }, tons: [0, 2, 4, 9],
  sets: [{ modo: 'menorH', A: ['i bVI iv V i bII V V', 'i bVI bII V i iv V V'], B: ['iv bVI bII V'] }, { modo: 'frigio', A: ['i bII i bII i bVII bII V'], B: ['bVI bII i V'] }],
  camadas: [{ r: 'pad', est: 'drone', min: 0, v: 0.6, inst: 'sub' }, { r: 'pad', est: 'quintas', min: 0.1, v: 0.5 }, { r: 'harm', est: 'pulso8', min: 0.3, v: 0.7, inst: 'cordasC' }, { r: 'harm', est: 'ostinato', min: 0.62, v: 0.8, inst: 'cordasC' }, { r: 'perc', est: 'coracao', min: 0.18, v: 0.9 }, { r: 'tex', est: 'ruidos', min: 0.02, v: 0.9 }, { r: 'tex', est: 'sinosGraves', min: 0.05, v: 0.8, cada: 3 }, { r: 'lead', est: 'esparso', min: 0.45, v: 0.6 }, { r: 'tex', est: 'riser', min: 0.55, v: 0.7, cada: 4 }, { r: 'perc', est: 'rufarTimp', min: 0.78, v: 0.8 }] };
H.desconfianca = { bpm: [88, 98], int: 0.4, cells: C_SINC, pausa: 0.35, salto: 0.4, tons: [3, 5, 8, 10], dis: true, noSnap: true,
  sets: [{ modo: 'menor', A: ['i bII i V i bVI bII V', 'i bII i bV i bII V i'], B: ['iv bII bV V'] }, { modo: 'frigio', A: ['i bII i bII i bVI bII V'], B: ['bVI bII bV V'] }],
  camadas: [{ r: 'pad', est: 'quintas', min: 0, v: 0.35 }, { r: 'harm', est: 'pizz', min: 0, v: 0.9 }, { r: 'baixo', est: 'esparso', min: 0, v: 0.8 }, { r: 'lead', est: 'duvida', min: 0.25, v: 0.85 }, { r: 'perc', est: 'desc', min: 0.4, v: 0.7 }, { r: 'tex', est: 'sinosGraves', min: 0.6, v: 0.5, cada: 3 }] };
H.tristeza = { bpm: [54, 64], int: 0.4, cells: C_LENTO, pausa: 0.1, salto: 0.14, aug: 2, tons: [9, 2, 4, 7], inst: { lead: 'oboe', harm: 'piano' },
  sets: [{ modo: 'menor', A: ['i bVI bIII bVII i iv V i', 'i bVII bVI V i bVI iv i'], B: ['iv bVI bII V'] }, { modo: 'dorico', A: ['i IV i bVII i IV bVII i'], B: ['bVII bVI IV V'] }],
  camadas: [{ r: 'pad', est: 'sust', min: 0, v: 0.55 }, { r: 'harm', est: 'arpLento', min: 0, v: 0.8 }, { r: 'baixo', est: 'raiz', min: 0.1, v: 0.5, inst: 'sub' }, { r: 'lead', est: 'motivo', min: 0, v: 0.9 }, { r: 'contra', est: 'longa', min: 0.45, v: 0.65, inst: 'cordas' }, { r: 'tex', est: 'sinos', min: 0.55, v: 0.4 }] };
H.escolha = { bpm: [70, 78], int: 0.5, cells: C_SINC, pausa: 0.25, salto: 0.2, semRes: true, tons: [2, 7, 9, 0],
  sets: [{ modo: 'dorico', A: ['i IV i IV i bVII IV V', 'i bVII IV bVII i IV bVII V'], B: ['bVI bVII IV V'] }, { modo: 'lidio', A: ['Isus II Isus V Isus II IV V'], B: ['vi II IV V'] }],
  camadas: [{ r: 'pad', est: 'sust', min: 0, v: 0.45 }, { r: 'baixo', est: 'pulso', min: 0.1, v: 0.7 }, { r: 'harm', est: 'pulso8', min: 0, v: 0.75 }, { r: 'perc', est: 'coracao2', min: 0.2, v: 0.6 }, { r: 'lead', est: 'motivo', min: 0.25, v: 0.8, aug: 2 }, { r: 'perc', est: 'pulso', min: 0.55, v: 0.8 }, { r: 'tex', est: 'sinos', min: 0.4, v: 0.5 }] };
H.misterio = { bpm: [64, 76], int: 0.45, cells: C_SUAVE, pausa: 0.3, salto: 0.3, tons: [2, 4, 9, 11], inst: {},
  sets: [{ modo: 'dorico', A: ['i bVII bVI V i bII bVII V', 'i IV bVII IV i bVI bVII V'], B: ['bVI bVII iv V'] }, { modo: 'menorH', A: ['i iv V i bVI bII V V'], B: ['iv bVI V V'] }, { modo: 'frigio', A: ['i bII bVII bII i bVI bII V'], B: ['iv bII bVII V'] }],
  camadas: [{ r: 'pad', est: 'quintas', min: 0, v: 0.5 }, { r: 'harm', est: 'sinosRand', min: 0, v: 0.7 }, { r: 'baixo', est: 'drone', min: 0.1, v: 0.6 }, { r: 'lead', est: 'esparso', min: 0.25, v: 0.75 }, { r: 'harm', est: 'arpLento', min: 0.5, v: 0.55 }, { r: 'tex', est: 'drone', min: 0.4, v: 0.4 }, { r: 'perc', est: 'coracao2', min: 0.7, v: 0.5 }] };
H.combate = { eco: true, bpm: [150, 162], int: 0.7, cells: C_STAC, pausa: 0.04, salto: 0.3, stac: 0.7, tons: [2, 4, 9, 7], inst: { lead: 'brass', contra: 'trompa', harm: 'cordasC', pad: 'cordas' },
  sets: [{ modo: 'menor', A: ['i bVI bVII V i bVI V i', 'i i bVI bVII i bVI V i'], B: ['bVI bVII bIII V'] }, { modo: 'dorico', A: ['i IV i bVII i bVI V i'], B: ['bVI bVII IV V'] }, { modo: 'frigio', A: ['i bII i bVII i bVI bII V'], B: ['bVI bVII bII V'] }],
  camadas: [{ r: 'perc', est: 'combate', min: 0, v: 1 }, { r: 'baixo', est: 'pulso', min: 0, v: 0.95 }, { r: 'harm', est: 'ostinato', min: 0.05, v: 0.85 }, { r: 'pad', est: 'curto', min: 0.15, v: 0.6 }, { r: 'lead', est: 'motivo', min: 0.2, v: 0.9 }, { r: 'perc', est: 'combate2', min: 0.45, v: 0.9, fill: 1 }, { r: 'contra', est: 'longa', min: 0.6, v: 0.7 }, { r: 'tex', est: 'impacto', min: 0.55, v: 0.8, cada: 4 }] };
H.boss = { eco: true, bpm: [138, 150], int: 0.9, cells: C_STAC, pausa: 0.03, salto: 0.35, stac: 0.75, tons: [2, 4, 9], inst: { lead: 'brass', contra: 'trompa', harm: 'cordasC', pad: 'cordas' },
  sets: [{ modo: 'menor', A: ['i bVI bVII i bII bVI V i', 'i bVII bVI V i bVI iv V'], B: ['bVI bVII bII V'] }, { modo: 'menorH', A: ['i iv V i bVI bII V i'], B: ['bVI iv bII V'] }],
  camadas: [{ r: 'perc', est: 'boss', min: 0, v: 1 }, { r: 'baixo', est: 'pulso', min: 0, v: 1 }, { r: 'pad', est: 'coro', min: 0, v: 0.8 }, { r: 'harm', est: 'ostinato', min: 0, v: 0.9 }, { r: 'lead', est: 'motivo', min: 0, v: 0.95 }, { r: 'perc', est: 'combate2', min: 0.3, v: 0.9, fill: 1 }, { r: 'contra', est: 'longa', min: 0.4, v: 0.8 }, { r: 'tex', est: 'impacto', min: 0.3, v: 0.9, cada: 4 }, { r: 'tex', est: 'sinosGraves', min: 0.6, v: 0.6, cada: 4 }] };
H.vitoria = { bpm: [108, 116], int: 0.6, cells: C_VIVO, pausa: 0.08, salto: 0.18, tons: [0, 5, 7, 2], aberto: 2,
  sets: [{ modo: 'maior', A: ['I IV V I I vi ii V', 'I V IV I vi IV V I'], B: ['IV I ii V'] }],
  camadas: [{ r: 'fanfarra', est: 'fanfarra', min: 0, v: 1, ate: 2 }, { r: 'perc', est: 'epico', min: 0, v: 0.8, ate: 2 }, { r: 'pad', est: 'sust', min: 0, v: 0.55, de: 1 }, { r: 'harm', est: 'arpejo', min: 0, v: 0.8, de: 2 }, { r: 'lead', est: 'motivo', min: 0, v: 0.95, de: 2 }, { r: 'baixo', est: 'raiz', min: 0, v: 0.8, de: 2 }, { r: 'perc', est: 'folk', min: 0.3, v: 0.7, de: 4 }] };
H.calmo = { bpm: [60, 70], int: 0.4, cells: C_SUAVE, pausa: 0.2, salto: 0.14, aug: 2, tons: [5, 7, 0, 2],
  sets: [{ modo: 'maior', A: ['I iii IV V I vi IV V', 'I IV I V I vi IV I'], B: ['vi IV I V'] }, { modo: 'lidio', A: ['I II I V I iii II V'], B: ['vi II I V'] }, { modo: 'mixo', A: ['I IV I bVII I IV bVII V'], B: ['vi IV bVII V'] }],
  camadas: [{ r: 'pad', est: 'sust', min: 0, v: 0.5 }, { r: 'harm', est: 'arpLento', min: 0, v: 0.85 }, { r: 'lead', est: 'motivo', min: 0.05, v: 0.8 }, { r: 'baixo', est: 'drone', min: 0.3, v: 0.5 }, { r: 'contra', est: 'longa', min: 0.5, v: 0.55 }, { r: 'tex', est: 'sinos', min: 0.45, v: 0.4 }] };
H.taverna = { bpm: [112, 124], int: 0.65, cells: C_VIVO, pausa: 0.06, salto: 0.25, swing: 0.3, flex: 1, tons: [2, 7, 9, 0],
  sets: [{ modo: 'mixo', A: ['I bVII IV V I bVII V I', 'I IV I V I IV V I'], B: ['IV I bVII V'] }, { modo: 'dorico', A: ['i bVII IV V i bVII V i', 'i IV bVII IV i bVII V i'], B: ['bVII bVI IV V'] }, { modo: 'maior', A: ['I V vi V I IV V I'], B: ['IV I V V'] }],
  camadas: [{ r: 'perc', est: 'taverna', min: 0, v: 0.9 }, { r: 'baixo', est: 'oompah', min: 0, v: 0.95 }, { r: 'harm', est: 'contratempo', min: 0, v: 0.85 }, { r: 'lead', est: 'motivo', min: 0, v: 1 }, { r: 'contra', est: 'terca', min: 0.4, v: 0.65 }, { r: 'pad', est: 'sust', min: 0.5, v: 0.4 }] };
H.romance = { bpm: [60, 68], int: 0.4, cells: C_SUAVE, pausa: 0.1, salto: 0.16, metro: '3/4', tons: [5, 0, 7, 2],
  sets: [{ modo: 'maior', A: ['I iii vi V I IV ii V', 'I vi IV V I iii IV V'], B: ['vi IV ii V'] }, { modo: 'lidio', A: ['I II I V I iii II V'], B: ['vi II IV V'] }],
  camadas: [{ r: 'pad', est: 'sust', min: 0, v: 0.5 }, { r: 'harm', est: 'arpLento', min: 0, v: 0.85 }, { r: 'lead', est: 'motivo', min: 0, v: 0.9 }, { r: 'baixo', est: 'valsa', min: 0.15, v: 0.65 }, { r: 'contra', est: 'longa', min: 0.35, v: 0.7, inst: 'cordas' }, { r: 'perc', est: 'suave', min: 0.5, v: 0.5 }] };
H.terror = { bpm: [48, 58], int: 0.45, cells: C_LENTO, pausa: 0.5, salto: 0.4, dis: true, noSnap: true, tons: [0, 1, 6, 9], inst: {},
  sets: [{ modo: 'frigio', A: ['i bII i bII i bV bII V', 'i bII bVII bII i bV i bII'], B: ['bVI bII bV V'] }, { modo: 'menorH', A: ['i bII i bV i bVI bII V'], B: ['iv bII bV V'] }],
  camadas: [{ r: 'pad', est: 'drone', min: 0, v: 0.8, inst: 'sub' }, { r: 'pad', est: 'cluster', min: 0.15, v: 0.55 }, { r: 'tex', est: 'ruidos', min: 0.1, v: 0.6 }, { r: 'tex', est: 'sinosGraves', min: 0.3, v: 0.6, cada: 2 }, { r: 'perc', est: 'coracao2', min: 0.5, v: 0.8 }, { r: 'lead', est: 'esparso', min: 0.45, v: 0.5 }, { r: 'harm', est: 'pizz', min: 0.7, v: 0.6 }] };
H.comedia = { bpm: [128, 144], int: 0.6, cells: C_STAC, pausa: 0.1, salto: 0.3, stac: 0.5, flex: 1, tons: [0, 5, 7], inst: { baixo: 'tuba' },
  sets: [{ modo: 'maior', A: ['I vi ii V I IV V I', 'I IV I V I vi V I'], B: ['IV I V V'] }],
  camadas: [{ r: 'baixo', est: 'oompah', min: 0, v: 0.95 }, { r: 'harm', est: 'contratempo', min: 0, v: 0.7 }, { r: 'lead', est: 'motivo', min: 0, v: 0.95 }, { r: 'perc', est: 'comedia', min: 0.2, v: 0.8 }, { r: 'contra', est: 'corridas', min: 0.45, v: 0.7 }, { r: 'pad', est: 'curto', min: 0.6, v: 0.3 }] };
H.epico = { eco: true, bpm: [106, 118], int: 0.75, cells: C_VIVO, pausa: 0.04, salto: 0.25, tons: [2, 7, 9, 0], inst: { lead: 'brass', contra: 'trompa', harm: 'cordasC', pad: 'cordas' },
  sets: [{ modo: 'maior', A: ['I V vi IV I V IV I', 'I iii IV V I vi V I'], B: ['IV I V vi'] }, { modo: 'dorico', A: ['i bVII IV i i bVII V i'], B: ['bVI bVII IV V'] }, { modo: 'lidio', A: ['I II vi V I II V I'], B: ['IV V iii V'] }],
  camadas: [{ r: 'pad', est: 'sust', min: 0, v: 0.65 }, { r: 'baixo', est: 'raiz', min: 0, v: 0.9 }, { r: 'harm', est: 'ostinato8', min: 0.1, v: 0.75 }, { r: 'lead', est: 'motivo', min: 0, v: 1 }, { r: 'perc', est: 'epico', min: 0.2, v: 0.95 }, { r: 'contra', est: 'longa', min: 0.45, v: 0.75 }, { r: 'pad', est: 'coro', min: 0.6, v: 0.7 }, { r: 'tex', est: 'impacto', min: 0.7, v: 0.7, cada: 4 }] };
H.viagem = { bpm: [100, 112], int: 0.55, cells: C_VIVO, pausa: 0.08, salto: 0.2, flex: 1, tons: [2, 5, 7, 9],
  sets: [{ modo: 'maior', A: ['I IV I V I IV V I', 'I V IV I I vi V I'], B: ['IV V iii vi'] }, { modo: 'mixo', A: ['I bVII IV I I bVII V I'], B: ['IV bVII I V'] }, { modo: 'dorico', A: ['i IV i bVII i IV V i'], B: ['bVII IV i V'] }],
  camadas: [{ r: 'perc', est: 'marcha', min: 0, v: 0.85 }, { r: 'baixo', est: 'oompah', min: 0, v: 0.85 }, { r: 'harm', est: 'dedilhado', min: 0.05, v: 0.8 }, { r: 'lead', est: 'motivo', min: 0, v: 0.95 }, { r: 'pad', est: 'sust', min: 0.2, v: 0.4 }, { r: 'contra', est: 'longa', min: 0.5, v: 0.6 }] };
H.furtivo = { bpm: [94, 106], int: 0.45, cells: C_SINC, pausa: 0.25, salto: 0.3, stac: 0.5, tons: [3, 7, 10, 2], noSnap: false,
  sets: [{ modo: 'dorico', A: ['i bVII i bVI i bVII bVI V', 'i bII i bVII i bVI V V'], B: ['iv bVII bVI V'] }, { modo: 'menor', A: ['i bVI i bVII i bVI bVII V'], B: ['iv bII V V'] }],
  camadas: [{ r: 'baixo', est: 'sinc', min: 0, v: 0.85 }, { r: 'harm', est: 'pizzSinc', min: 0, v: 0.9 }, { r: 'perc', est: 'furtivo', min: 0, v: 0.8 }, { r: 'lead', est: 'motivo', min: 0.4, v: 0.7 }, { r: 'pad', est: 'quintas', min: 0.55, v: 0.3 }, { r: 'tex', est: 'sinosGraves', min: 0.6, v: 0.4, cada: 3 }] };
H.lobby = { bpm: [78, 86], int: 0.5, cells: C_SUAVE, pausa: 0.1, salto: 0.18, flex: 1, tons: [2, 7, 9, 4],
  sets: [{ modo: 'dorico', A: ['i IV i V i bVII IV V', 'i bVII bVI bVII i IV bVII V'], B: ['bVI bVII IV V'] }, { modo: 'mixo', A: ['I IV I V I bVII IV V'], B: ['vi IV bVII V'] }],
  camadas: [{ r: 'harm', est: 'dedilhado', min: 0, v: 0.85 }, { r: 'pad', est: 'sust', min: 0, v: 0.45 }, { r: 'baixo', est: 'raiz', min: 0, v: 0.75 }, { r: 'lead', est: 'motivo', min: 0, v: 0.95 }, { r: 'perc', est: 'suave', min: 0.3, v: 0.7 }, { r: 'contra', est: 'longa', min: 0.5, v: 0.6 }, { r: 'tex', est: 'sinos', min: 0.4, v: 0.45 }] };
/* ---- trilhas das telas de menu: três peças diferentes entre si (tom, modo, compasso, andamento e timbres fixos) ----
 * login   = lenta e acolhedora: Mi bemol maior, 4/4, ~64 bpm, piano arpejado + cordas + clarinete.
 * mesa    = valsa calma e sonhadora: Sol lídio, 3/4, ~82 bpm, alaúde + pad suave + oboé + sininhos.
 * criacao = aventura leve: Ré mixolídio, 6/8 (giga), ~100 bpm, harpa + flauta + pizzicato + percussão folk. */
H.login = { eco: true, quente: true, bpm: [62, 66], int: 0.45, cells: C_LENTO, pausa: 0.18, salto: 0.12, aug: 2, tons: [3], inst: { lead: 'clarinete', harm: 'piano', pad: 'cordas', contra: 'trompa', baixo: 'sub' },
  sets: [{ modo: 'maior', A: ['IM7 vi IVM7 V Iadd9 iii IVM7 Vsus', 'Iadd9 IVM7 vi V IM7 iii IVM7 V'], B: ['IVM7 iii vi Vsus'] }],
  camadas: [{ r: 'pad', est: 'sust', min: 0, v: 0.5 }, { r: 'harm', est: 'arpLento', min: 0, v: 0.8 }, { r: 'baixo', est: 'raiz', min: 0, v: 0.55 }, { r: 'lead', est: 'motivo', min: 0, v: 0.8 }, { r: 'contra', est: 'longa', min: 0.6, v: 0.5 }, { r: 'tex', est: 'sinos', min: 0.55, v: 0.35 }] };
H.mesa = { eco: true, bpm: [80, 84], int: 0.45, cells: C_SUAVE, pausa: 0.15, salto: 0.16, metro: '3/4', tons: [7], inst: { lead: 'oboe', harm: 'alaude', pad: 'pad', contra: 'flauta', baixo: 'ac' },
  sets: [{ modo: 'lidio', A: ['I II I V I iii II V', 'I II vi V I II iii I'], B: ['vi II IV V'] }],
  camadas: [{ r: 'harm', est: 'arpejo', min: 0, v: 1 }, { r: 'pad', est: 'sust', min: 0, v: 0.55 }, { r: 'baixo', est: 'valsa', min: 0, v: 0.8 }, { r: 'lead', est: 'motivo', min: 0, v: 0.95 }, { r: 'tex', est: 'sinos', min: 0.2, v: 0.5 }, { r: 'contra', est: 'longa', min: 0.6, v: 0.5 }, { r: 'perc', est: 'suave', min: 0.65, v: 0.5 }] };
H.criacao = { eco: true, bpm: [156, 164], int: 0.55, cells: C_VIVO, pausa: 0.07, salto: 0.22, metro: '6/8', tons: [2], inst: { lead: 'flauta', harm: 'harpa', pad: 'cordas', contra: 'trompa', baixo: 'ac' },
  sets: [{ modo: 'mixo', A: ['I bVII IV V I bVII V I', 'I IV I V I bVII IV I'], B: ['IV I bVII V'] }],
  camadas: [{ r: 'baixo', est: 'oompah', min: 0, v: 0.8 }, { r: 'harm', est: 'dedilhado', min: 0, v: 0.8 }, { r: 'harm', est: 'contratempo', min: 0.3, v: 0.55, inst: 'pizz' }, { r: 'lead', est: 'motivo', min: 0, v: 0.95 }, { r: 'pad', est: 'sust', min: 0.2, v: 0.35 }, { r: 'perc', est: 'folk', min: 0.25, v: 0.6 }, { r: 'contra', est: 'longa', min: 0.5, v: 0.55 }, { r: 'tex', est: 'sinos', min: 0.5, v: 0.4 }] };
const MENU = { lobby: 1, login: 1, mesa: 1, criacao: 1 };
/* cena -> humor padrão quando só a cena é informada */
const HUMOR_CENA = { lobby: 'lobby', taverna: 'taverna', vila: 'aventura', floresta: 'exploracao', estrada: 'viagem', ruinas: 'misterio', caverna: 'tensao', pantano: 'desconfianca', cidade: 'exploracao', santuario: 'calmo', mar: 'aventura', montanha: 'epico', acampamento: 'calmo', submarino: 'misterio', espaco: 'exploracao', metropole: 'exploracao', castelo: 'misterio', navio: 'aventura' };
const PARA_PICO = { combate: 1, boss: 1 };

/* ================= voicing e acordes ================= */
function voicing(deck, ch, lo, n) {
  const base = deck.tonicPc + ch.r, tones = ch.iv.slice(0, n || 4).map((i) => (base + i) % 12), prev = deck.vl, cand = [];
  for (let i = 0; i < tones.length; i++) {
    const rot = tones.slice(i).concat(tones.slice(0, i)); let m = lo + ((rot[0] - lo) % 12 + 12) % 12; const notas = [m];
    for (let j = 1; j < rot.length; j++) { let x = notas[j - 1] + (((rot[j] - notas[j - 1]) % 12) + 12) % 12; if (x === notas[j - 1]) x += 12; notas.push(x); }
    cand.push(notas);
  }
  let melhor = cand[0], mc = 1e9;
  for (const c of cand) { let cost = 0; if (prev) for (let i = 0; i < Math.min(prev.length, c.length); i++) cost += Math.abs(prev[i] - c[i]); cost += Math.max(0, c[c.length - 1] - (lo + 18)) * 2; if (cost < mc) { mc = cost; melhor = c; } }
  deck.vl = melhor; return melhor;
}
function pitchesAcorde(deck, ch, lo, hi) {
  const base = deck.tonicPc + ch.r, out = [];
  for (let m = lo; m <= hi; m++) { const pc = (((m - base) % 12) + 12) % 12; if (ch.iv.some((i) => i % 12 === pc)) out.push(m); }
  return out;
}
const raizBaixo = (deck, ch) => { let m = 36 + ((deck.tonicPc + ch.r) % 12); if (m > 47) m -= 12; return m; };
function degMidi(deck, deg, ch) {
  const M = deck.modo; let pc = M[((deg % 7) + 7) % 7]; if (ch && pc === 10 && ((deg % 7) + 7) % 7 === 6 && ch.pcs.has(11)) pc = 11;
  let m = deck.tonicM + 12 * Math.floor(deg / 7) + pc + 12 * deck.leadOct; while (m > 90) m -= 12; return m;
}
const pcDeg = (deck, deg) => deck.modo[((deg % 7) + 7) % 7];
function ancora(deck, ch, perto, prefer) {
  let melhor = perto, mc = 1e9;
  for (let d = perto - 4; d <= perto + 4; d++) {
    const pc = pcDeg(deck, d) % 12; let ok = ch.pcs.has(pc) || (ch.pcs.has(11) && pc === 10 && ((d % 7) + 7) % 7 === 6);
    if (prefer) ok = ok && prefer.has(pc);
    if (!ok) continue; const c = Math.abs(d - perto) + (d < 0 || d > 11 ? 3 : 0); if (c < mc) { mc = c; melhor = d; }
  }
  return melhor;
}

/* ================= motivos e frases ================= */
function gerarMotivo(R, mood, bs, nb) {
  const cells = mood.cells, notas = []; let s = 0, dg = 0;
  for (let b = 0; b < nb; b++) {
    const cell = cells[Math.floor(R() * cells.length)]; let durs = cell.map((x) => Math.max(1, Math.round(x * bs)));
    if (cell.reduce((a, c) => a + c, 0) > 1.5) { durs = cell.map((x) => Math.max(1, Math.round(x * bs))); }
    // preenche/corta a célula para caber no resto da barra
    let tot = 0; durs = durs.filter((x) => { if (tot >= (nb - b) * bs) return false; tot += x; return true; });
    for (let i = 0; i < durs.length; i++) {
      const rest = !(notas.length === 0) && R() < mood.pausa;
      if (!rest) { let st = 0; if (notas.length) { const u = R(); st = u < 0.12 ? 0 : u < 0.12 + (mood.salto || 0.2) ? (R() < 0.5 ? -1 : 1) * (2 + Math.floor(R() * 2)) : (R() < 0.5 ? -1 : 1); if (dg + st > 5 || dg + st < -4) st = -st; } dg += st; notas.push({ s, d: durs[i], dg }); }
      s += durs[i];
    }
    s = (b + 1) * bs;
  }
  if (!notas.length) notas.push({ s: 0, d: bs, dg: 0 });
  return { n: notas, len: nb * bs };
}
const invMotivo = (M) => ({ n: M.n.map((x) => ({ ...x, dg: -x.dg })), len: M.len });
function varRitmo(R, M, bs) {
  const n = M.n.map((x) => ({ ...x })), c = n.map((x, i) => i).filter((i) => n[i].d >= 2);
  if (c.length) { const i = c[Math.floor(R() * c.length)], a = n[i], d1 = Math.ceil(a.d / 2); n.splice(i + 1, 0, { s: a.s + d1, d: a.d - d1, dg: a.dg + (R() < 0.5 ? 1 : -1) }); a.d = d1; }
  return { n, len: M.len };
}
function barraMelodia(deck, bi, ch0, R) {
  const mood = deck.mood, nb = deck.nb, bs = deck.bs, sec = Math.floor(bi / 16), pb = bi % 16, p = pb >> 2, k = pb & 3, M = deck.motivo, MB = deck.motivoB;
  const a0 = deck.anc + (sec % 3 === 1 && p === 3 ? 1 : 0); let notas, base = a0;
  const seqs = [0, 1, -1, 2], aSeq = seqs[(sec + p) % 4];
  const posic = (mot, ancDeg) => mot.n.map((x) => ({ s: x.s, d: x.d, deg: ancDeg + x.dg, v: 1 }));
  const cad = (tipo, perto, ch) => {
    let alvo = tipo === 'plena' ? ancora(deck, ch, perto, new Set([ch.r % 12, (ch.r + (ch.iv[1] || 4)) % 12])) : ancora(deck, ch, perto);
    if (deck.mood.semRes) alvo = ancora(deck, ch, perto);
    const dir = alvo >= perto ? -1 : 1, out = [], steps = [alvo + dir * 2, alvo + dir * 1]; const bsx = bs;
    if (nb >= 4) { out.push({ s: 0, d: bsx, deg: steps[0], v: 1 }, { s: bsx, d: bsx, deg: steps[1], v: 0.9 }, { s: 2 * bsx, d: Math.max(1, nb * bsx - 2 * bsx - (deck.mood.pausa > 0.2 ? Math.round(bsx / 2) : 0)), deg: alvo, v: 1 }); }
    else if (nb === 3) out.push({ s: 0, d: bsx, deg: steps[1], v: 0.9 }, { s: bsx, d: 2 * bsx - 1, deg: alvo, v: 1 });
    else out.push({ s: 0, d: bsx, deg: steps[1], v: 0.9 }, { s: bsx, d: bsx - 1, deg: alvo, v: 1 });
    return out;
  };
  if (p === 0) { if (k === 0) notas = posic(M, ancora(deck, ch0, a0)); else if (k === 1) notas = posic(M, ancora(deck, ch0, a0 + aSeq)); else if (k === 2) notas = posic(varRitmo(R, M, bs), ancora(deck, ch0, a0 + 2)); else notas = cad(deck.mood.semRes ? 'meia' : 'meia', a0 + 1, ch0); }
  else if (p === 1) { if (k === 0) notas = posic(M, ancora(deck, ch0, a0)); else if (k === 1) notas = posic(M, ancora(deck, ch0, a0 + aSeq)); else if (k === 2) notas = posic(invMotivo(M), ancora(deck, ch0, a0 + 1)); else notas = cad('plena', a0, ch0); }
  else if (p === 2) { if (k === 0) notas = posic(MB, ancora(deck, ch0, a0 + 1)); else if (k === 1) notas = posic(MB, ancora(deck, ch0, a0 - 1)); else if (k === 2) notas = posic(varRitmo(R, M, bs), ancora(deck, ch0, a0 + 4)); else notas = cad('meia', a0 + 2, ch0); }
  else { if (k === 0) notas = posic(M, ancora(deck, ch0, a0)); else if (k === 1) notas = posic(varRitmo(R, M, bs), ancora(deck, ch0, a0 + aSeq)); else if (k === 2) notas = posic(M, ancora(deck, ch0, a0 + 1)); else notas = cad('plena', a0, ch0); }
  // limita a tessitura
  for (const x of notas) { while (x.deg > deck.degMax) x.deg -= 7; while (x.deg < deck.degMin) x.deg += 7; }
  return notas;
}

/* ================= geradores por camada ================= */
const GEN = {};
const velH = (v) => v * rnd(0.88, 1.1);
function acAt(c, step) { const cs = c.ch; return cs.length > 1 && step >= c.steps / 2 ? cs[cs.length - 1] : cs[0]; }
const hum = (c) => (c.deck.mood.dis ? rnd(-0.012, 0.012) : rnd(-0.006, 0.006));
const ST = (c, step) => c.t0 + step * c.sp + (c.swing && c.steps === 16 && step % 4 >= 2 ? c.swing * c.sp * 0.66 : 0);
const insNome = (c, L, papel) => L.inst || c.deck.mood.inst?.[papel] || c.deck.P[papel];

GEN.pad = (c, L, st) => {
  const nome = insNome(c, L, 'pad'), est = L.est, d = c.deck, dur = c.sp * c.steps;
  if (est === 'drone') { const r = raizBaixo(d, c.ch[0]); const o = { atk: 1.8, rel: 2.2, corte: 380, corte0: 160, tipos: ['sine', 'triangle'] }; if (c.k % 2 === 0) { if (nome === 'sub') { tocarBaixo('sub', st, c.t0, r + 12, dur * 2 + 1, 0.3, {}); tocar('pad', st, c.t0, r + 12, dur * 2, 0.16, o); } else tocar('pad', st, c.t0, r + 12, dur * 2, 0.2, o); } return; }
  if (est === 'cluster') { if (c.k % 2 === 0) { const r = 48 + ((d.tonicPc + c.ch[0].r) % 12); for (const x of [0, 1, 6, 7]) tocar('cordas', st, c.t0 + rnd(0, 0.3), r + x, dur * 2, 0.16, { atk: 2.2, rel: 2.5, corte: 900, n: 2 }); } return; }
  if (est === 'quintas') { const ch = c.ch[0], r = 48 + ((d.tonicPc + ch.r) % 12); if (c.k % 2 === 0) { tocar(nome === 'sub' ? 'cordas' : nome, st, c.t0, r, dur * 2, 0.2, { atk: 1.2, rel: 1.6, corte: 700 }); tocar(nome === 'sub' ? 'cordas' : nome, st, c.t0 + 0.05, r + 7, dur * 2, 0.15, { atk: 1.4, rel: 1.6, corte: 700 }); } return; }
  const eco = !!d.mood.eco; // humores densos (ou de menu): um oscilador por nota de acorde
  if (est === 'coro') { const ch = c.ch[0], r = 48 + ((d.tonicPc + ch.r) % 12); if (c.k % 2 === 0) for (const x of (eco ? [0, 7] : [0, 7, 12])) tocar('coro', st, c.t0, r + x, dur * 2 - 0.2, eco ? 0.33 : 0.28, { vogal: x === 7 ? 'o' : 'a', atk: 0.8, rel: 1.1, n: eco ? 1 : 2 }); return; }
  const lo = est === 'curto' ? 55 : 52, nn = c.ch.length;
  for (let i = 0; i < nn; i++) {
    const v = voicing(d, c.ch[i], lo, 4), t = c.t0 + i * (c.steps / nn) * c.sp, du = (dur / nn) * (est === 'curto' ? 0.6 : 1) + (est === 'curto' ? 0 : 0.35);
    for (let j = 0; j < v.length; j++) tocar(nome, st, t + j * 0.012, v[j], du, velH(0.17 / Math.sqrt(v.length / 3)), est === 'curto' ? { atk: 0.04, rel: 0.25, n: 1 } : eco ? { n: 1 } : {});
  }
};
GEN.baixo = (c, L, st) => {
  const nome = insNome(c, L, 'baixo'), d = c.deck, nb = c.nb, bs = c.bs, est = L.est;
  const nota = (step, m, du, v) => tocarBaixo(nome, st, ST(c, step) + hum(c), m, du * c.sp, velH(v), {});
  const ch = (s) => acAt(c, s), ra = (s) => raizBaixo(d, ch(s)), qu = (s) => ra(s) + 7, oi = (s) => ra(s) + 12;
  const prox = c.chNext[0], proxR = raizBaixo(d, prox);
  if (est === 'drone') { if (c.k % 2 === 0) tocarBaixo('sub', st, c.t0, ra(0) + 12, c.steps * c.sp * 2, 0.32, {}); return; }
  if (est === 'esparso') { if (c.R() < 0.55) nota(Math.floor(c.R() * 3) * bs, ra(0), bs * 1.2, 0.65); if (c.R() < 0.3) nota(bs * 2 + Math.floor(c.R() * 2) * bs, qu(0), bs, 0.5); return; }
  if (est === 'valsa') { nota(0, ra(0), bs * 1.5, 0.7); return; }
  if (est === 'pulso') { for (let s = 0; s < c.steps; s += bs / 2 | 0 || 1) nota(s, s % bs === 0 ? ra(s) : (c.R() < 0.3 ? oi(s) : ra(s)), bs * 0.4, s % bs === 0 ? 0.85 : 0.55); return; }
  if (est === 'oompah') {
    if (nb === 3) { nota(0, ra(0), bs * 0.7, 0.85); return; }
    if (nb === 2) { nota(0, ra(0), bs * 0.8, 0.85); nota(bs, qu(bs), bs * 0.8, 0.75); return; }
    for (let b = 0; b < nb; b++) nota(b * bs, b % 2 === 0 ? ra(b * bs) : qu(b * bs), bs * 0.7, b % 2 === 0 ? 0.9 : 0.7); return;
  }
  if (est === 'walk') { const ds = [ra(0), ra(0) + 4, ra(0) + 7, proxR + (proxR < ra(0) ? 1 : -1)]; for (let b = 0; b < Math.min(nb, 4); b++) nota(b * bs, ds[b], bs * 0.9, 0.8); return; }
  if (est === 'sinc') { const pos = [0, 3, 6, 10, 12].map((x) => Math.round(x * c.steps / 16)).filter((x) => x < c.steps); pos.forEach((s, i) => nota(s, i === 3 ? qu(s) : ra(s), 2, i === 0 ? 0.9 : 0.65)); return; }
  if (est === 'raiz2') { nota(0, ra(0), bs * 2, 0.8); if (nb >= 3) nota(2 * bs, c.R() < 0.5 ? qu(2 * bs) : oi(2 * bs), bs * 1.5, 0.6); return; }
  // 'raiz' padrão
  nota(0, ra(0), nb >= 4 ? bs * 1.8 : bs * (nb - 0.4), 0.9);
  if (nb >= 4) { nota(2 * bs, c.R() < 0.5 ? qu(2 * bs) : ra(2 * bs) + (c.R() < 0.5 ? 12 : 0), bs * 1.2, 0.65); if (c.R() < 0.4) nota(3 * bs + bs / 2 | 0, proxR + (proxR > ra(0) ? -1 : 1) * (c.R() < 0.5 ? 1 : 2), bs * 0.5, 0.5); }
  else if (nb === 2) nota(bs, qu(bs), bs * 0.8, 0.6);
};
GEN.harm = (c, L, st) => {
  const nome = insNome(c, L, 'harm'), d = c.deck, est = L.est, nb = c.nb, bs = c.bs, vb = 0.2;
  const forte = /cordasC|brass/.test(nome); const ins = (step, m, du, v, o) => tocar(nome, st, ST(c, step) + hum(c), m, du * c.sp, velH(v), o);
  const pits = (s, lo, hi) => pitchesAcorde(d, acAt(c, s), lo, hi);
  if (est === 'arpejo' || est === 'dedilhado' || est === 'arpLento') {
    const passo = est === 'arpLento' ? bs : bs === 6 ? 2 : bs / 2, pat = est === 'dedilhado' ? [0, 2, 1, 2, 3, 2, 1, 2] : est === 'arpLento' ? [0, 1, 2, 3, 2, 1] : [0, 1, 2, 3, 2, 1, 2, 1];
    let i = 0; for (let s = 0; s < c.steps; s += passo) { const p = pits(s, 50, 76), idx = pat[i % pat.length]; const m = p.length ? p[Math.min(p.length - 1, idx + (est === 'arpLento' ? 1 : 2))] : 60; if (est !== 'arpLento' && c.R() < 0.08) { i++; continue; } ins(s, m, passo * 2.2, (i % 2 === 0 ? 1 : 0.7) * 0.34); i++; } return;
  }
  if (est === 'contratempo') {
    const hits = nb === 3 ? [1, 2] : nb === 2 ? [0.34, 0.67, 1.34, 1.67] : [0.5, 1.5, 2.5, 3.5]; hits.forEach((b, hi) => { const s = Math.round(b * bs), p = pits(s, 54, 70); if (p.length < 3) return; const ps = [p[0], p[1], p[2], p[3] || p[0] + 12].slice(0, 3); ps.forEach((m, j) => ins(s, m, bs * 0.4, 0.2, {})); }); return;
  }
  if (est === 'pulso8') { for (let s = 0; s < c.steps; s += bs / 2) { const p = pits(s, 55, 74); ins(s, p[(Math.floor(s / (bs / 2)) % 2) ? 2 : 0] || 62, bs * 0.4, (s % bs === 0 ? 0.3 : 0.2) * (forte ? 1.2 : 1), forte ? { atk: 0.015, rel: 0.1, n: 1 } : {}); } return; }
  if (est === 'ostinato' || est === 'ostinato8') {
    const passo = est === 'ostinato8' ? bs / 2 : Math.max(1, Math.floor(bs / 2)) / (c.int > 0.6 && est === 'ostinato' ? 2 : 1) || 1;
    const pp = est === 'ostinato8' ? bs / 2 : bs / 2; let i = 0;
    for (let s = 0; s < c.steps; s += pp) { const ac = acAt(c, s), r = 48 + ((d.tonicPc + ac.r) % 12) + 12, m = i % 4 === 2 ? r + 7 : i % 4 === 3 ? r + (ac.iv[1] || 4) : r; ins(s, m, pp * 0.8, (s % bs === 0 ? 0.28 : 0.2), { atk: 0.01, rel: 0.08, n: 1 }); i++; } return;
  }
  if (est === 'pizz' || est === 'pizzSinc') {
    const pos = est === 'pizzSinc' ? [0.75, 1.5, 2.25, 3, 3.5].map((x) => Math.round(x * bs)) : [0, 1, 2, 3, 0.5, 1.5, 2.5, 3.5].map((x) => Math.round(x * bs)); const prob = est === 'pizzSinc' ? 0.8 : 0.22 + c.int * 0.3;
    pos.forEach((s) => { if (s >= c.steps || c.R() > prob) return; const p = pits(s, 52, 74); let m = p[Math.floor(c.R() * p.length)] || 60; if (c.deck.mood.dis && c.R() < 0.3) m += c.R() < 0.5 ? 1 : -1; ins(s, m, bs * 0.4, 0.3, {}); }); return;
  }
  if (est === 'sinosRand' || est === 'sinos') { for (let s = 0; s < c.steps; s += bs) if (c.R() < 0.35) { const p = pits(s, 66, 90), m = p[Math.floor(c.R() * p.length)]; if (m) tocar(c.deck.P.sino, st, ST(c, s + Math.floor(c.R() * bs)), m, 1, 0.16, {}); } if (est === 'sinosRand' && c.R() < 0.4) { const p = pits(0, 48, 64); tocar(nome, st, ST(c, bs), p[0] || 55, 1, 0.15); } return; }
};
GEN.lead = (c, L, st) => {
  const d = c.deck, mood = d.mood, nome = insNome(c, L, 'lead'), est = L.est, aug = L.aug || mood.aug || 0, stac = (mood.stac || 1) * (d.P.stac || 1);
  if (c.sec % 3 === 2 && c.p === 0 && c.k < 4 && !L.noBreak && est !== 'duvida') return; // pausa de respiro a cada 3 seções
  const emitir = (notas, escala) => {
    for (const x of notas) {
      const ch = acAt(c, Math.min(c.steps - 1, x.s)); let m = degMidi(d, x.deg, ch);
      const s0 = x.s * escala, du = Math.max(1, x.d * escala) * c.sp * (stac < 1 ? stac : 1);
      tocar(nome, st, ST(c, s0) + hum(c), m, du, velH(0.34 * (x.v || 1)), {});
    }
  };
  if (est === 'duvida' || est === 'esparso') {
    const bs = c.bs, n = est === 'duvida' ? (c.R() < 0.4 ? 0 : 1 + (c.R() < 0.5 ? 1 : 0)) : (c.k % 2 === 0 && c.R() < 0.75 ? 1 : 0);
    let usados = []; for (let i = 0; i < n; i++) {
      const s = Math.floor(c.R() * (c.nb * 2)) * (bs / 2 | 0 || 1); if (s >= c.steps || usados.some((u) => Math.abs(u - s) < bs)) continue; usados.push(s);
      const ch = acAt(c, s), p = pitchesAcorde(d, ch, 62, 82); let m = p[Math.floor(c.R() * p.length)] || 67;
      if (est === 'duvida' && c.R() < 0.45) m += c.R() < 0.5 ? 1 : -1; if (est === 'duvida' && c.k === 3 && i === n - 1) m = pitchesAcorde(d, c.chNext[0], 64, 80)[0] + 2;
      tocar(nome, st, ST(c, s) + hum(c), m, (est === 'esparso' ? bs * 2.5 : bs * 0.8) * c.sp, velH(0.3), {});
    }
    return;
  }
  if (aug) {
    if (c.k % 2 === 1) return; const bi2 = c.bi; let notas = barraMelodia(d, c.k === 0 ? bi2 : bi2 + 1, c.k === 0 ? c.ch[0] : c.chNext[0], c.R); // k=0 motivo, k=2 cadência (vira k=3 virtual)
    emitir(notas, aug); return;
  }
  emitir(barraMelodia(d, c.bi, c.ch[0], c.R), 1);
};
GEN.contra = (c, L, st) => {
  const d = c.deck, nome = insNome(c, L, 'contra'), est = L.est, bs = c.bs;
  if (est === 'corridas') { if (c.k % 2 === 1 && c.R() < 0.7) { const p = pitchesAcorde(d, c.ch[0], 60, 84); const subir = c.R() < 0.5; for (let i = 0; i < 6; i++) { const m = p[subir ? Math.min(p.length - 1, i) : Math.max(0, p.length - 1 - i)] || 64; tocar('marimba', st, ST(c, c.steps - 6 + i), m, 1, 0.22, {}); } } return; }
  const ch = c.ch[0], baseLo = 55, pits = pitchesAcorde(d, ch, baseLo, 74); if (!pits.length) return;
  let alvo = pits.reduce((a, b) => (Math.abs(b - (d.contraAnt || 64)) < Math.abs(a - (d.contraAnt || 64)) ? b : a), pits[0]); d.contraAnt = alvo;
  if (est === 'terca') { if (c.k % 2 === 0) { const p = pitchesAcorde(d, ch, 60, 76), m = p[Math.floor(p.length / 2)]; tocar(nome, st, c.t0 + 0.02, m, c.sp * c.steps * 0.9, 0.2, {}); } return; }
  if (c.k % 2 === 0) tocar(nome, st, c.t0 + rnd(0, 0.04), alvo, c.sp * c.steps * (c.R() < 0.5 ? 1.9 : 0.95), velH(0.24), {});
};
GEN.perc = (c, L, st) => {
  const d = c.deck, kit = d.P.kit; let nomePat = L.est;
  if (c.steps === 12 && c.metro === '6/8' && PAT[nomePat + '_68']) nomePat += '_68'; else if (c.steps === 12 && c.metro === '3/4') nomePat = PAT[nomePat + '_34'] ? nomePat + '_34' : 'suave_34';
  if (L.est === 'rufarTimp') { if (c.k === 3) rufar(st, ST(c, c.steps - c.bs * 2), c.bs * 2 * c.sp, 0.2, 0.7, c.sp * c.bs / 4, 'timpano'); return; }
  const pat = PAT[nomePat] || PAT.folk;
  for (const [inst, str, v0] of pat) {
    const nome = inst in kit ? kit[inst] : inst; if (!nome || !D[nome]) continue; const pad = (str + '.'.repeat(c.steps)).slice(0, c.steps);
    for (let s = 0; s < c.steps; s++) {
      const ch = pad[s]; if (ch === '.') continue; const v = v0 * (ch === 'X' ? 1 : ch === 'o' ? 0.4 : 0.78) * rnd(0.88, 1.08) * 0.34;
      D[nome](st, ST(c, s) + rnd(-0.004, 0.004), v, { pan: nome === 'shaker' || nome === 'pandeiro' ? rnd(-0.4, 0.4) : 0 });
    }
  }
  if (L.fill && c.k === 3 && c.R() < 0.7) { const f0 = c.steps - c.bs; for (let i = 0; i < c.bs; i++) D.tom(st, ST(c, f0 + i), 0.2 + i * 0.03, { f: 200 - i * (80 / c.bs), pan: -0.3 + i * 0.12 }); }
};
GEN.fanfarra = (c, L, st) => {
  const d = c.deck, b = c.bi, ch = c.ch[0], r = 55 + ((d.tonicPc + ch.r) % 12), nome = insNome(c, L, 'lead') === 'brass' ? 'brass' : 'brass', bs = c.bs;
  const seq = b === 0 ? [[0, 0, 1], [1, 4, 1], [2, 7, 1], [3, 12, 3]] : [[0, 5, 1], [1, 4, 1], [2, 2, 1], [3, 0, 5]];
  for (const [bt, x, du] of seq) { tocar(nome, st, ST(c, bt * bs), r + x + (b === 0 ? 0 : 7), du * bs * c.sp * (bt === 3 ? 1.9 : 0.8), 0.34, { br: 0.9, atk: 0.03 }); if (bt === 3 || b === 1) tocar(nome, st, ST(c, bt * bs), r + x - 12 + (b === 0 ? 0 : 7), du * bs * c.sp, 0.2, { br: 0.6 }); }
  if (b === 1) tocar('coro', st, c.t0 + 3 * bs * c.sp, r + 12, 3 * bs * c.sp, 0.16, { vogal: 'a' });
};
GEN.tex = (c, L, st) => {
  const d = c.deck, est = L.est, bs = c.bs; if (L.cada && c.bi % L.cada !== 0) return; const sino = d.P.sino;
  if (est === 'sinos') { const n = c.R() < 0.5 ? 1 : 2; for (let i = 0; i < n; i++) { const s = Math.floor(c.R() * c.steps), p = pitchesAcorde(d, acAt(c, s), 72, 93), m = p[Math.floor(c.R() * p.length)]; if (m) tocar(sino, st, ST(c, s), m, 1, 0.14, {}); } return; }
  if (est === 'sinosGraves') { const p = pitchesAcorde(d, c.ch[0], 48, 66), m = p[Math.floor(c.R() * p.length)]; if (m) tocar('sinograve', st, c.t0 + c.R() * c.sp * c.steps * 0.5, m, 2, 0.28, {}); return; }
  if (est === 'drone') { if (c.k % 2 === 0) tocar('pad', st, c.t0, raizBaixo(d, c.ch[0]) + 24, c.sp * c.steps * 2, 0.13, { atk: 2, rel: 2.5, corte: 650, corte0: 200 }); return; }
  if (est === 'riser') { const t = c.t0, dur = c.sp * c.steps * 1.8; ruido(st, t, dur, { f: 400, ate: 3600, q: 1.5, vol: 0.14, atk: dur * 0.85, rel: 0.15, f2: 5000 }); tom(st, t, 70, dur, { vol: 0.1, atk: dur * 0.9, rel: 0.3, ate: 110, corte: 400 }); return; }
  if (est === 'impacto') { D.taiko(st, c.t0, 0.5); D.prato(st, c.t0, 0.6, { dur: 2 }); tom(st, c.t0, 60, 0.4, { vol: 0.18, ate: 40, rel: 0.5 }); return; }
  if (est === 'ruidos') { const n = c.R() < 0.6 ? 1 : 0; for (let i = 0; i < n; i++) { const t = c.t0 + c.R() * c.steps * c.sp * 0.8, tipo = c.R(); if (tipo < 0.4) ruido(st, t, 2.2, { f: 300, ate: 1400, q: 3, vol: 0.05, atk: 1, rel: 1, f2: 3000 }); else if (tipo < 0.7) tom(st, t, rnd(180, 300), 2.5, { vol: 0.06, tipo: 'sine', atk: 1.2, rel: 1.5, ate: rnd(120, 200), vib: 25, vibTx: 3 }); else { for (let j = 0; j < 5; j++) ruido(st, t + j * 0.07, 0.04, { f: rnd(1400, 2800), q: 4, vol: 0.05 }); } } return; }
};
/* assinatura de cada mundo: pequeno floreio ocasional (não depende do humor) */
const ASS = {
  harpa: (c, s) => { const p = pitchesAcorde(c.deck, c.ch[0], 60, 88); const n = 6 + Math.floor(c.R() * 3); for (let i = 0; i < n; i++) tocar('harpa', s, c.t0 + i * 0.05, p[Math.min(p.length - 1, i)] || 70, 1, 0.22, {}); },
  bolhas: (c, s) => { for (let i = 0; i < 3 + Math.floor(c.R() * 3); i++) tom(s, c.t0 + i * rnd(0.05, 0.14), rnd(300, 500), 0.05, { vol: 0.06, atk: 0.004, rel: 0.05, ate: rnd(700, 1100), glt: 0.06 }); },
  brilho: (c, s) => { const p = pitchesAcorde(c.deck, c.ch[0], 76, 96); for (let i = 0; i < 5; i++) tocar('celesta', s, c.t0 + i * 0.07, p[Math.min(p.length - 1, i % p.length)] || 84, 1, 0.12, {}); },
  varredura: (c, s) => { ruido(s, c.t0, 2.2, { f: 300, ate: 3200, q: 2, vol: 0.06, atk: 1.2, rel: 0.9, f2: 4500 }); const p = pitchesAcorde(c.deck, c.ch[0], 60, 84); for (let i = 0; i < 6; i++) tocar('arpsyn', s, c.t0 + 0.5 + i * 0.12, p[i % p.length] + (i > 3 ? 12 : 0), 1, 0.16, {}); },
  timp: (c, s) => { D.timpano(s, c.t0, 0.55); D.prato(s, c.t0, 0.25, { dur: 1.6 }); },
  plink: (c, s) => { const p = pitchesAcorde(c.deck, c.ch[0], 70, 88); tocar('piano', s, c.t0 + c.R() * 1.5, p[Math.floor(c.R() * p.length)] || 76, 1, 0.22, {}); tocar('sinograve', s, c.t0 + 0.2, (p[0] || 70) - 24, 2, 0.14, {}); },
  pandeiro: (c, s) => { for (let i = 0; i < 6; i++) D.pandeiro(s, c.t0 + i * c.sp * c.bs / 2, 0.3 + (i % 2) * 0.1); },
  sino: (c, s) => { const p = pitchesAcorde(c.deck, c.ch[0], 74, 92); tocar('sino', s, c.t0 + c.R(), p[Math.floor(c.R() * p.length)] || 80, 1, 0.14, {}); },
};

/* ================= decks (uma "faixa" sintetizada por humor) ================= */
const NIVEL = { pad: 0.8, baixo: 1, harm: 0.9, lead: 1, contra: 0.75, perc: 0.85, tex: 0.7, fanfarra: 1 };
const RV = { pad: 0.45, harm: 0.3, lead: 0.32, contra: 0.35, baixo: 0.04, perc: 0.12, tex: 0.55, fanfarra: 0.3 };
const DL = { lead: 0.12, harm: 0.1, contra: 0.06 };
const ASS_OFF = new Set(['terror', 'tensao', 'desconfianca', 'tristeza', 'escolha', 'furtivo', 'vitoria']);
function mkStem(deck, papel, nivel0) {
  const c = E.c, g = c.createGain(); g.gain.value = 0; const nos = [g]; g.connect(deck.out);
  const rv = (RV[papel] || 0.2) * deck.P.rv; if (rv > 0) { const r = c.createGain(); r.gain.value = rv; g.connect(r); r.connect(E.revM.in); nos.push(r); }
  const dl = (DL[papel] || 0) * (deck.P.dl ? 3.5 : 1); if (dl > 0) { const x = c.createGain(); x.gain.value = dl; g.connect(x); x.connect(E.delM.in); nos.push(x); }
  deck.nos.push(...nos); return { in: g, g, papel, nivel: nivel0, nos: deck.nos };
}
function criarDeck(humor, mundoNome, intUser, tIni) {
  const mood = H[humor], P = MUNDO[mundoNome] || MUNDO.livre, key = humor + '|' + mundoNome, c = E.c;
  const meter = P === MUNDO.piratas && mood.flex ? '6/8' : mood.metro || '4/4';
  const mk = key + '|' + meter; let mem = E.memoria[mk];
  const deck = { humor, mundo: mundoNome, chave: key, mood, P, meter, parado: false, nos: [], barra: 0, vl: null, contraAnt: 64, stems: [], int: intUser === null || intUser === undefined ? mood.int : intUser };
  deck.out = c.createGain(); deck.out.gain.value = 0; deck.out.connect(E.synthG); deck.nos.push(deck.out);
  if (!mem) {
    const seed = Math.floor(Math.random() * 2147483647), R = mulberry(seed);
    // preferir os modos do mundo, sem excluir os demais
    const pesos = mood.sets.map((s) => (P.pref.includes(s.modo) ? 3 : 1)), tot = pesos.reduce((a, b) => a + b, 0); let u = R() * tot, si = 0; for (; si < pesos.length - 1; si++) { u -= pesos[si]; if (u < 0) break; }
    const set = mood.sets[si], nb = meter === '4/4' ? 4 : meter === '3/4' ? 3 : 2, bs = meter === '6/8' ? 6 : 4, cells = meter === '6/8' ? C_68 : mood.cells;
    const motivo = gerarMotivo(R, { ...mood, cells }, bs, nb), motivoB = varRitmo(R, invMotivo(gerarMotivo(R, { ...mood, cells }, bs, nb)), bs);
    const f = R(); mem = { seed, si, tonicPc: mood.tons[Math.floor(R() * mood.tons.length)], A: Math.floor(R() * set.A.length), B: Math.floor(R() * set.B.length), bpm: mood.bpm[0] + f * (mood.bpm[1] - mood.bpm[0]), motivo, motivoB, anc: [2, 2, 3, 4][Math.floor(R() * 4)] };
    E.memoria[mk] = mem;
  }
  const set = mood.sets[mem.si]; deck.seed = mem.seed; deck.modoNome = set.modo; deck.modo = MODOS[set.modo]; deck.tonicPc = mem.tonicPc; deck.tonicM = 60 + mem.tonicPc - (mem.tonicPc > 6 ? 12 : 0);
  deck.nb = meter === '4/4' ? 4 : meter === '3/4' ? 3 : 2; deck.bs = meter === '6/8' ? 6 : 4; deck.steps = deck.nb * deck.bs;
  let bpm = mem.bpm * (P.tempo || 1); if (meter === '6/8') bpm *= 0.62; deck.bpm = bpm; deck.sp = 60 / bpm / deck.bs;
  deck.progA = parseProg(set.A[mem.A]); deck.progB = parseProg(set.B[mem.B]); deck.motivo = mem.motivo; deck.motivoB = mem.motivoB; deck.anc = mem.anc;
  deck.degMin = -2; deck.degMax = 11; deck.leadOct = P.oct || 0; deck.swing = meter === '4/4' ? mood.swing || 0 : 0;
  mood.camadas.forEach((L, i) => { const s = mkStem(deck, L.r, NIVEL[L.r] || 0.8); deck.stems.push(s); });
  deck.stAss = mkStem(deck, 'tex', 0.6); deck.stAss.g.gain.value = 0.7;
  deck.prox = tIni; deck.tIni = tIni; return deck;
}
function intEfetiva(deck, bi) {
  const m = deck.mood; if (!m.auto) return deck.int;
  const per = Math.round(m.auto.n * 1.5), ph = Math.min(1, (bi % per) / m.auto.n);
  return clamp(m.auto.de + (m.auto.ate - m.auto.de) * ph + (deck.int - m.int) * 0.8, 0, 1);
}
function alvoStem(L, eff, bi, deck) {
  if ((L.de !== undefined && bi < L.de) || (L.ate !== undefined && bi >= L.ate)) return 0;
  const a = L.min <= 0 ? 1 : clamp((eff - L.min) / 0.2, 0, 1), m = L.max !== undefined ? clamp((L.max - eff) / 0.2, 0, 1) : 1;
  return a * m * (L.v === undefined ? 1 : L.v) * (NIVEL[L.r] || 0.8);
}
function aplicarStems(deck, eff, bi, quando, tc, inicial) {
  deck.mood.camadas.forEach((L, i) => { const s = deck.stems[i], al = alvoStem(L, eff, bi, deck); s.alvo = al; if (inicial) s.g.gain.setValueAtTime(al, quando); else s.g.gain.setTargetAtTime(al, quando, tc); });
}
function agendarBarra(deck, t0) {
  const mood = deck.mood, bi = deck.barra, sec = Math.floor(bi / 16), pb = bi % 16, p = pb >> 2, k = pb & 3;
  const eff = intEfetiva(deck, bi), now = E.c.currentTime;
  const progDe = (pp) => (pp === 2 ? [deck.progB, 0] : [deck.progA, pp === 0 ? 0 : 4]);
  const [prog, off] = progDe(p), ch = prog[off + k];
  let chNext; if (k < 3) chNext = prog[off + k + 1]; else { const [pr2, of2] = progDe((p + 1) % 4); chNext = pr2[of2]; }
  const c = { deck, t0, sp: deck.sp, steps: deck.steps, bs: deck.bs, nb: deck.nb, ch, chNext, bi, sec, p, k, R: mulberry(deck.seed ^ Math.imul(bi + 1, 2654435761)), swing: deck.swing, metro: deck.meter, int: eff };
  aplicarStems(deck, eff, bi, Math.max(now, t0 - 0.05), 0.45, bi === 0);
  E.musFilt.frequency.setTargetAtTime((mood.quente || deck.humor === 'terror' || deck.humor === 'tristeza' || deck.humor === 'misterio' ? 3200 : 4200) + 6800 * eff, Math.max(now, t0 - 0.1), 0.8);
  mood.camadas.forEach((L, i) => {
    const s = deck.stems[i]; if (s.alvo < 0.02) return;
    const fn = GEN[L.r]; if (fn) fn(c, L, s);
  });
  if (!ASS_OFF.has(deck.humor) && k === 0 && bi >= 2 && eff > 0.2 && c.R() < 0.3 && ASS[deck.P.ass]) ASS[deck.P.ass](c, deck.stAss);
}
function tickDecks(ate) {
  const agora = E.c.currentTime;
  for (const d of E.decks) {
    if (d.parado) continue;
    if (!E.offline && d.prox < agora + 0.02) d.prox = agora + 0.15; // ficou para trás (aba em segundo plano ou página travada): realinha sem rajada
    while (d.prox < ate) {
      try { agendarBarra(d, d.prox); } catch (e) { if (!d.err) { d.err = 1; console.warn('CRSom: erro ao agendar música', e); } }
      d.prox += d.sp * d.steps; d.barra++;
    }
  }
}
/* desmonta um deck parado por completo: marca os stems como mortos (a fila adiada ignora), desliga todos os nós e solta as referências */
function descartar(d) {
  if (d.fim) return; d.fim = true; d.parado = true; for (const s of d.stems) s.morto = true; if (d.stAss) d.stAss.morto = true;
  for (const n of d.nos) { try { n.disconnect(); } catch (e) {} } d.nos.length = 0; d.stems = []; d.stAss = null;
  const i = E.decks.indexOf(d); if (i >= 0) E.decks.splice(i, 1); if (E.deck === d) E.deck = null;
}
function trocarMusica(humor, mundo, intUser) {
  const c = E.c, agora = c.currentTime, velho = E.deck && !E.deck.parado ? E.deck : null, urg = !!PARA_PICO[humor], vivo = !E.offline || E.comoVivo;
  const menu = !!(velho && MENU[humor] && MENU[velho.humor]); // entre telas de menu: troca rápida (até 1,2 s) com fusão longa, sem marcação
  let tIni = agora + 0.15;
  if (velho && vivo) tIni = urg ? agora + 0.12 : clamp(velho.prox, agora + 0.3, agora + (menu ? 1.2 : 4.8));
  const novo = criarDeck(humor, mundo, intUser, tIni); E.decks.push(novo); E.deck = novo;
  const rampa = urg ? 0.08 : menu ? 0.8 : 0.3; novo.out.gain.setValueAtTime(0, Math.max(agora, tIni - 0.04)); novo.out.gain.linearRampToValueAtTime(1, tIni + rampa);
  if (velho) {
    velho.parado = true; const tc = urg ? 0.16 : menu ? 0.45 : 0.55; segurar(velho.out.gain, tIni); velho.out.gain.setTargetAtTime(0, tIni, tc);
    depois(tIni - agora + tc * 8 + 1, () => descartar(velho));
  }
  // marcações de transição (discretas)
  if (velho && vivo && !menu) {
    if (humor === 'combate' || humor === 'boss') { D.taiko(E.stSt, tIni, 0.5); D.prato(E.stSt, tIni, 0.45, { dur: 1.8 }); tom(E.stSt, tIni, 70, 0.3, { vol: 0.2, ate: 40, rel: 0.5 }); }
    else if (humor === 'tensao' || humor === 'terror') { const du = Math.min(1.4, tIni - agora - 0.05); if (du > 0.5) ruido(E.stSt, tIni - du, du, { f: 300, ate: 3000, q: 1.5, vol: 0.12, atk: du * 0.9, rel: 0.1, f2: 4500 }); }
    else if (humor !== 'vitoria') { const du = Math.min(1.0, tIni - agora - 0.05); if (du > 0.4) ruido(E.stSt, tIni - du, du, { f: 500, ate: 2600, q: 1, vol: 0.05, atk: du * 0.9, rel: 0.12, f2: 4000 }); }
  }
  return novo;
}
function pararMusica(rapido) {
  const c = E.c; if (!c) return; for (const d of E.decks) { if (d.parado) continue; d.parado = true; segurar(d.out.gain, c.currentTime); d.out.gain.setTargetAtTime(0, c.currentTime, rapido ? 0.05 : 0.25); depois(3, () => descartar(d)); }
  E.deck = null;
}

/* ================= clima ================= */
function normalizar(o) {
  const p = E.pedido; if (o.humor !== undefined) p.humor = o.humor; if (o.cena !== undefined) p.cena = o.cena; if (o.mundo !== undefined) p.mundo = o.mundo; if (o.intensidade !== undefined) p.intensidade = o.intensidade; if (o.combate !== undefined) p.combate = !!o.combate;
  if (!MUNDOS.includes(p.mundo)) p.mundo = 'livre'; if (p.cena && !CENAS.includes(p.cena)) p.cena = null;
  let humor = p.humor; if (!H[humor]) humor = p.cena ? HUMOR_CENA[p.cena] : 'calmo';
  if (p.combate && !PARA_PICO[humor]) humor = 'combate';
  return { humor, cena: p.cena, mundo: p.mundo, int: p.intensidade === null || p.intensidade === undefined || !Number.isFinite(Number(p.intensidade)) ? null : clamp(Number(p.intensidade), 0, 1) };
}
function aplicarClima() {
  if (!E.c) return; const r = normalizar({});
  E.ultimo = r;
  setAmbiente(r.cena, r.mundo, r.humor);
  if (!E.musica) return;
  if (!E.deck || E.deck.parado || E.deck.chave !== r.humor + '|' + r.mundo) trocarMusica(r.humor, r.mundo, r.int);
  else if (r.int !== null && Math.abs(r.int - E.deck.int) > 0.015) {
    E.deck.int = r.int; const eff = intEfetiva(E.deck, E.deck.barra); aplicarStems(E.deck, eff, E.deck.barra, E.c.currentTime, 0.6, false);
  } else if (r.int === null && E.deck.int !== E.deck.mood.int && E.pedidoIntNull) { E.deck.int = E.deck.mood.int; }
}
function clima(o) {
  o = o || {}; const antes = E.pedido.intensidade; normalizar(o); E.pedidoIntNull = o.intensidade === null;
  if (o.intensidade === null) E.pedido.intensidade = null;
  if (!E.c) return; aplicarClima();
}

/* ================= stingers ================= */
const STING = {
  vitoria: (S, t, R) => { [0, 4, 7, 12].forEach((x, i) => tocar('brass', S, t + [0, 0.13, 0.26, 0.42][i], R + x, i === 3 ? 1.5 : 0.22, 0.34, { br: 0.9, atk: 0.03 })); D.timpano(S, t, 0.7); D.prato(S, t + 0.42, 0.5, { dur: 2 }); tocar('coro', S, t + 0.42, R + 12, 1.6, 0.18, { vogal: 'a' }); [12, 16, 19, 24, 28].forEach((x, i) => tocar('harpa', S, t + 0.7 + i * 0.07, R + x + 12, 1, 0.22)); },
  derrota: (S, t, R) => { [7, 3, 0].forEach((x, i) => tocar('cordas', S, t + i * 0.5, R - 5 + x, 1.3, 0.3, { atk: 0.15, rel: 1.2 })); tocar('sinograve', S, t + 1.0, R - 24, 3, 0.32); D.taiko(S, t + 1.0, 0.5); },
  descoberta: (S, t, R) => { [12, 16, 19, 24].forEach((x, i) => tocar('harpa', S, t + i * 0.08, R + x, 1, 0.28)); tocar('celesta', S, t + 0.36, R + 31, 1, 0.2); tocar('sino', S, t + 0.36, R + 19, 1, 0.16); ruido(S, t, 0.7, { f: 2500, ate: 5000, q: 2, vol: 0.03, atk: 0.3, rel: 0.3 }); },
  revelacao: (S, t, R) => { tocar('pad', S, t, R - 12, 3, 0.3, { atk: 1, rel: 1.6, corte: 700, corte0: 200 }); ruido(S, t, 1.2, { f: 300, ate: 3000, q: 1.2, vol: 0.07, atk: 1, rel: 0.2 }); [0, 7, 11, 14].forEach((x, i) => tocar('piano', S, t + 1.0 + i * 0.03, R + x, 2, 0.28)); tocar('sino', S, t + 1.0, R + 31, 2, 0.2); },
  perigo: (S, t, R) => { tocar('brass', S, t, R - 12, 0.6, 0.34, { br: 0.5, atk: 0.02 }); tocar('brass', S, t, R - 6, 0.6, 0.3, { br: 0.5, atk: 0.02 }); D.taiko(S, t, 0.7); D.taiko(S, t + 0.3, 0.55); ruido(S, t, 0.8, { f: 200, ate: 1800, q: 1.5, vol: 0.08, atk: 0.4, rel: 0.2 }); },
  nivel: (S, t, R) => { [0, 4, 7, 12, 16].forEach((x, i) => tocar('harpa', S, t + i * 0.08, R + x + 12, 1, 0.26)); [0, 4, 7].forEach((x) => tocar('brass', S, t + 0.45, R + x, 0.9, 0.22, { br: 0.7, atk: 0.04 })); tocar('sino', S, t + 0.45, R + 31, 1.5, 0.16); },
};
function stinger(nome) {
  if (!E.c || !STING[nome] || !(E.fx || E.musica) || E.oculto) return;
  const d = E.deck, R = 55 + (d ? d.tonicPc : 0), t = E.c.currentTime + 0.03;
  if (E.musica && E.deck) for (const p of [E.musDuck.gain, E.revMD.gain]) { p.setTargetAtTime(E.duckOn ? 0.3 : 0.55, t, 0.05); p.setTargetAtTime(E.duckOn ? 0.35 : 1, t + 1.6, 0.6); }
  STING[nome](E.stSt, t, R);
}

/* ================= duck e faixa externa ================= */
function duck(on) {
  E.duckOn = !!on; if (!E.c) return; const t = E.c.currentTime, a = on ? 0.355 : 1;
  for (const p of [E.musDuck.gain, E.revMD.gain, E.ambDuck.gain]) { segurar(p, t); p.setTargetAtTime(a, t, on ? 0.12 : 0.7); }
  if (E.ext && E.ext.el) ajustarExtMedia();
}
function ajustarExtMedia() {
  const x = E.ext; if (!x || !x.el) return; const v = (E.musica ? curva(E.volMus) * G_MUS : 0) * (E.duckOn ? 0.355 : 1) * (E.oculto ? 0 : 1) * x.vol;
  try { x.el.volume = clamp(v, 0, 1); } catch (e) {}
}
function pararExt(seg) {
  const x = E.ext; if (!x) return; E.ext = null; const c = E.c, t = c ? c.currentTime : 0;
  if (x.g && c) { x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(0, t, seg / 4); setTimeout(() => { try { x.src.stop(); } catch (e) {} try { x.g.disconnect(); } catch (e) {} }, seg * 1000 + 300); }
  if (x.el) { const el = x.el, t0 = Date.now(); const iv = setInterval(() => { const k = 1 - (Date.now() - t0) / (seg * 1000); if (k <= 0) { clearInterval(iv); try { el.pause(); el.src = ''; } catch (e) {} } else { try { el.volume = clamp(el.volume * 0.9, 0, 1); } catch (e) {} } }, 80); }
}
function sintetizadoVolta() { if (!E.c) return; const t = E.c.currentTime; E.synthMudo = false; E.synthG.gain.cancelScheduledValues(t); E.synthG.gain.setTargetAtTime(1, t, 0.8); E.extG.gain.setTargetAtTime(0, t, 0.6); }
async function faixaExterna(op) {
  E.extPend = op || null; if (!E.c) return; const c = E.c, seq = (E.extSeq = (E.extSeq || 0) + 1);
  if (!op || !op.url) { pararExt(1.6); sintetizadoVolta(); E.erroExt = null; return; }
  const vol = op.volume === undefined ? 1 : clamp(Number(op.volume) || 0, 0, 1.5), loop = op.loop !== false;
  const aoFalhar = (e) => { if (seq !== E.extSeq) return; E.erroExt = String((e && e.message) || e); console.warn('CRSom: faixa externa falhou, voltando à música sintetizada:', E.erroExt); pararExt(0.5); sintetizadoVolta(); };
  const ligar = (x) => {
    pararExt(1.8); E.ext = x; const t = c.currentTime; E.erroExt = null;
    E.extG.gain.cancelScheduledValues(t); E.extG.gain.setTargetAtTime(1, t, 0.7); E.synthG.gain.cancelScheduledValues(t); E.synthG.gain.setTargetAtTime(0, t, 0.7);
    setTimeout(() => { if (E.ext === x) E.synthMudo = true; }, 4500);
  };
  try {
    if (op.fluxo) throw new Error('fluxo');
    const resp = await fetch(op.url); if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const ab = await resp.arrayBuffer(); const buf = await c.decodeAudioData(ab); if (seq !== E.extSeq) return;
    const src = c.createBufferSource(); src.buffer = buf; src.loop = loop; const g = c.createGain(); g.gain.value = vol; src.connect(g); g.connect(E.extG); src.start();
    const x = { src, g, vol, url: op.url, tipo: 'buffer' }; src.onended = () => { if (E.ext === x && !loop) { E.ext = null; sintetizadoVolta(); } }; ligar(x);
  } catch (e1) {
    if (seq !== E.extSeq) return;
    try { // sem CORS: toca pelo elemento de áudio (sem passar pelo grafo; o duck e o volume são aplicados no elemento)
      const el = new Audio(); el.preload = 'auto'; el.loop = loop; el.src = op.url;
      await new Promise((ok, no) => { const to = setTimeout(() => no(new Error('tempo esgotado')), 9000); el.oncanplay = () => { clearTimeout(to); ok(); }; el.onerror = () => { clearTimeout(to); no(new Error('erro de mídia')); }; });
      if (seq !== E.extSeq) return; const x = { el, vol, url: op.url, tipo: 'elemento' }; el.volume = 0; await el.play(); ligar(x); E.extG.gain.setTargetAtTime(0, c.currentTime, 0.1); ajustarExtMedia();
      el.onerror = () => { if (E.ext === x) aoFalhar(new Error('erro de mídia')); };
    } catch (e2) { aoFalhar(e1 && e1.message ? e1 : e2); }
  }
}

/* ================= ambientes (camas sonoras contínuas + eventos esparsos) ================= */
const AMBREC = {
  lobby: { taverna: 0.45, fogueira: 0.3 }, taverna: { taverna: 1, fogueira: 0.35 }, vila: { vento: 0.3, floresta: 0.35, taverna: 0.1 }, floresta: { floresta: 1, vento: 0.25, grilos: 0.15 },
  estrada: { vento: 0.45, floresta: 0.35 }, ruinas: { vento: 0.5, gotas: 0.35 }, caverna: { gotas: 0.8, vento: 0.2 }, pantano: { pantano: 1, grilos: 0.5, gotas: 0.15 },
  cidade: { taverna: 0.22, vento: 0.2, floresta: 0.2 }, santuario: { vento: 0.2, floresta: 0.3, gotas: 0.15 }, mar: { ondas: 1, vento: 0.4 }, montanha: { vento: 1 },
  acampamento: { fogueira: 0.9, grilos: 0.6, vento: 0.2 }, submarino: { bolhas: 1, ondas: 0.25 }, espaco: { nave: 1 }, metropole: { cidade: 1, vento: 0.1 },
  castelo: { vento: 0.4, gotas: 0.2, fogueira: 0.15 }, navio: { ondas: 0.8, vento: 0.35, rangido: 0.8 },
};
const AMB = {};
function lyr(amp) {
  const c = E.c, g = c.createGain(); g.gain.value = 0; g.connect(E.ambIn);
  const L = { out: g, amp, srcs: [], nos: [g], prox: c.currentTime + rnd(0.3, 1.5), d: { in: g }, vol: 0 }; L.d.nos = L.nos;
  L.g = (v) => { const n = c.createGain(); n.gain.value = v; L.nos.push(n); return n; };
  L.f = (tipo, f, q = 0.7) => { const n = c.createBiquadFilter(); n.type = tipo; n.frequency.value = f; n.Q.value = q; kr(n.frequency); L.nos.push(n); return n; };
  L.ns = (cor, dest) => { const s = c.createBufferSource(); s.buffer = E.buf[cor]; s.loop = true; s.connect(dest); s.start(c.currentTime, rnd(0, 2.5)); L.srcs.push(s); return s; };
  L.lfo = (hz, prof, alvo, tipo) => { const o = c.createOscillator(), n = L.g(prof); o.type = tipo || 'sine'; o.frequency.value = hz; o.connect(n); n.connect(alvo); o.start(); L.srcs.push(o); return o; };
  L.osc = (tipo, f, dest, ganho) => { const o = c.createOscillator(); o.type = tipo; o.frequency.value = f; const n = L.g(ganho); o.connect(n); n.connect(dest); o.start(); L.srcs.push(o); return o; };
  return L;
}
AMB.vento = () => {
  const L = lyr(0.9), a = L.f('bandpass', 380, 0.6), ga = L.g(0.9); L.ns('marrom', a); a.connect(ga); ga.connect(L.out);
  L.lfo(0.07, 200, a.frequency); L.lfo(0.13, 110, a.frequency); L.lfo(0.05, 0.3, ga.gain);
  const b = L.f('bandpass', 900, 5), gb = L.g(0.06); L.ns('rosa', b); b.connect(gb); gb.connect(L.out); L.lfo(0.04, 220, b.frequency); L.lfo(0.09, 0.04, gb.gain);
  const r = L.f('lowpass', 130, 0.5), gr = L.g(0.55); L.ns('marrom', r); r.connect(gr); gr.connect(L.out); return L;
};
AMB.ondas = () => {
  const L = lyr(0.9), a = L.f('lowpass', 800, 0.5), ga = L.g(0.35); L.ns('rosa', a); a.connect(ga); ga.connect(L.out);
  L.lfo(0.11, 0.3, ga.gain); L.lfo(0.063, 0.2, ga.gain); L.lfo(0.11, 600, a.frequency);
  const b = L.f('highpass', 1800, 0.4), lp = L.f('lowpass', 5200, 0.4), gb = L.g(0.05); L.ns('branco', b); b.connect(lp); lp.connect(gb); gb.connect(L.out); L.lfo(0.11, 0.05, gb.gain);
  const r = L.f('lowpass', 160, 0.5), gr = L.g(0.5); L.ns('marrom', r); r.connect(gr); gr.connect(L.out); L.lfo(0.063, 0.3, gr.gain); return L;
};
AMB.chuva = () => {
  const L = lyr(0.6), a = L.f('highpass', 800, 0.5), b = L.f('lowpass', 6000, 0.5), g = L.g(0.35); L.ns('branco', a); a.connect(b); b.connect(g); g.connect(L.out);
  const c2 = L.f('lowpass', 1400, 0.5), g2 = L.g(0.5); L.ns('rosa', c2); c2.connect(g2); g2.connect(L.out); return L;
};
AMB.fogueira = () => {
  const L = lyr(0.7), r = L.f('lowpass', 220, 0.5), gr = L.g(0.5); L.ns('marrom', r); r.connect(gr); gr.connect(L.out); L.lfo(0.4, 0.12, gr.gain); L.lfo(0.9, 0.08, gr.gain);
  L.tick = (ate) => { while (L.prox < ate) { const t = L.prox, pop = Math.random() < 0.08; ruido(L.d, t, pop ? 0.04 : rnd(0.006, 0.02), { f: pop ? 700 : rnd(1500, 4200), q: pop ? 1 : 2.5, vol: pop ? 0.2 : rnd(0.04, 0.16), tipo: pop ? 'lowpass' : 'bandpass', atk: 0.001, rel: 0.01, pan: rnd(-0.6, 0.6) }); L.prox += -Math.log(1 - Math.random()) * 0.11; } };
  return L;
};
AMB.grilos = () => {
  const L = lyr(0.5), freqs = [3550, 3900, 4250, 3300]; L.tick = (ate) => { while (L.prox < ate) { const t = L.prox, f = pick(freqs) * rnd(0.98, 1.02), n = 3 + Math.floor(Math.random() * 3), pan = rnd(-0.8, 0.8); for (let i = 0; i < n; i++) tom(L.d, t + i * 0.045, f, 0.02, { vol: 0.12, atk: 0.006, rel: 0.02, pan }); L.prox += rnd(0.35, 1.6); } }; return L;
};
AMB.floresta = () => {
  const L = lyr(0.8), a = L.f('bandpass', 3000, 0.5), g = L.g(0.5); L.ns('rosa', a); a.connect(g); g.connect(L.out); L.lfo(0.15, 0.3, g.gain); L.lfo(0.07, 500, a.frequency);
  const b = L.f('lowpass', 700, 0.5), gb = L.g(0.18); L.ns('rosa', b); b.connect(gb); gb.connect(L.out);
  L.tick = (ate) => { while (L.prox < ate) { const t = L.prox, pan = rnd(-0.8, 0.8); if (Math.random() < 0.06) { for (let i = 0; i < 2; i++) tom(L.d, t + i * 0.34, 760 - i * 130, 0.18, { vol: 0.1, atk: 0.02, rel: 0.1, ate: 740 - i * 140, pan }); } else { const n = 2 + Math.floor(Math.random() * 4), f0 = rnd(2300, 3500), tipo = Math.random(); for (let i = 0; i < n; i++) { const f = f0 * (tipo < 0.5 ? 1 + i * 0.08 : 1 - i * 0.05) * rnd(0.97, 1.03); tom(L.d, t + i * rnd(0.09, 0.13), f, 0.05, { vol: 0.1, atk: 0.008, rel: 0.05, ate: f * rnd(0.85, 1.2), glt: 0.07, pan }); } } L.prox += rnd(2, 7); } };
  return L;
};
AMB.gotas = () => {
  const L = lyr(0.8), b = L.f('lowpass', 180, 0.5), gb = L.g(0.12); L.ns('marrom', b); b.connect(gb); gb.connect(L.out);
  L.tick = (ate) => { while (L.prox < ate) { const f = rnd(650, 1700); tom(L.d, L.prox, f, 0.03, { vol: 0.13, atk: 0.002, rel: 0.16, ate: f * 0.75, glt: 0.07, pan: rnd(-0.7, 0.7) }); if (Math.random() < 0.35) tom(L.d, L.prox + 0.11, f * 1.5, 0.02, { vol: 0.04, atk: 0.002, rel: 0.1 }); L.prox += rnd(1.1, 4.5); } }; return L;
};
AMB.pantano = () => {
  const L = lyr(0.7), r = L.f('lowpass', 210, 0.5), gr = L.g(0.5); L.ns('marrom', r); r.connect(gr); gr.connect(L.out); L.lfo(0.2, 0.1, gr.gain);
  const w = L.f('bandpass', 2400, 0.8), gw = L.g(0.05); L.ns('rosa', w); w.connect(gw); gw.connect(L.out); L.lfo(0.3, 0.04, gw.gain);
  L.tick = (ate) => { while (L.prox < ate) { const t = L.prox, f = rnd(95, 150), pan = rnd(-0.8, 0.8), n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) tom(L.d, t + i * 0.11, f * (1 - i * 0.04), 0.07, { tipo: 'sawtooth', vol: 0.1, atk: 0.012, rel: 0.05, corte: 480, q: 3, ate: f * 0.8, glt: 0.09, pan }); if (Math.random() < 0.3) tom(L.d, t + 0.7, rnd(220, 400), 0.04, { vol: 0.07, atk: 0.003, rel: 0.12, ate: 700, glt: 0.07 }); L.prox += rnd(2.2, 7); } };
  return L;
};
AMB.taverna = () => {
  const L = lyr(0.9), faixas = [[350, 0.38], [700, 0.3], [1500, 0.16]];
  for (const [f, v] of faixas) { const b = L.f('bandpass', f, 1.1), g = L.g(v); L.ns('rosa', b); b.connect(g); g.connect(L.out); L.lfo(rnd(2.4, 6.5), v * 0.55, g.gain); L.lfo(rnd(0.15, 0.4), v * 0.3, g.gain); }
  L.tick = (ate) => {
    while (L.prox < ate) {
      const t = L.prox, u = Math.random(), pan = rnd(-0.7, 0.7);
      if (u < 0.35) { const f = rnd(1900, 3000); I.fm(L.d, t, f, 0, 0.1, { ratio: 2.9, idx: 0.9, dec: 0.35, pan }); I.fm(L.d, t + 0.02, f * 1.18, 0, 0.06, { ratio: 3.3, idx: 0.8, dec: 0.3, pan }); }
      else if (u < 0.6) { tom(L.d, t, 190, 0.05, { vol: 0.12, atk: 0.002, rel: 0.1, ate: 95, pan }); ruido(L.d, t, 0.03, { f: 900, q: 1, vol: 0.05, pan }); }
      else if (u < 0.82) { const f0 = rnd(170, 230), n = 3 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { const tt = t + i * 0.17; tom(L.d, tt, f0 * (1 - i * 0.04), 0.11, { tipo: 'sawtooth', vol: 0.05, atk: 0.02, rel: 0.08, corte: 1500, pan }); tom(L.d, tt, f0 * 3.4, 0.11, { vol: 0.012, atk: 0.02, rel: 0.08, pan }); ruido(L.d, tt, 0.05, { f: 1800, q: 1, vol: 0.02, pan }); } }
      else { tom(L.d, t, rnd(120, 150), 0.03, { vol: 0.1, atk: 0.003, rel: 0.12, ate: 70, pan }); }
      L.prox += rnd(1.6, 6);
    }
  }; return L;
};
AMB.cidade = () => {
  const L = lyr(0.8), r = L.f('lowpass', 150, 0.5), gr = L.g(0.7); L.ns('marrom', r); r.connect(gr); gr.connect(L.out); L.lfo(0.05, 0.08, gr.gain);
  const b = L.f('bandpass', 750, 0.35), gb = L.g(0.16); L.ns('rosa', b); b.connect(gb); gb.connect(L.out); L.lfo(0.08, 0.06, gb.gain);
  L.tick = (ate) => { while (L.prox < ate) { const t = L.prox, du = rnd(3.5, 5.5), de = Math.random() < 0.5; ruido(L.d, t, du, { f: de ? 250 : 800, ate: de ? 800 : 250, q: 1.2, vol: 0.1, atk: du * 0.45, rel: du * 0.45, cor: 'rosa', pan: de ? -0.5 : 0.5 }); if (Math.random() < 0.12) { tom(L.d, t + 1, 420, 0.25, { tipo: 'square', vol: 0.015, corte: 900, atk: 0.01, rel: 0.05 }); tom(L.d, t + 1.35, 520, 0.2, { tipo: 'square', vol: 0.012, corte: 900, atk: 0.01, rel: 0.05 }); } L.prox += rnd(8, 22); } }; return L;
};
AMB.nave = () => {
  const L = lyr(0.8), f1 = L.f('lowpass', 170, 0.6); L.osc('sawtooth', 55, f1, 0.35); L.osc('sawtooth', 55.35, f1, 0.35); f1.connect(L.out);
  const f2 = L.f('lowpass', 400, 0.5), g2 = L.g(0.12); L.osc('sine', 110, f2, 1); f2.connect(g2); g2.connect(L.out); L.lfo(0.08, 0.06, g2.gain);
  const b = L.f('bandpass', 1800, 0.8), gb = L.g(0.03); L.ns('rosa', b); b.connect(gb); gb.connect(L.out); L.lfo(0.13, 0.025, gb.gain);
  L.tick = (ate) => { while (L.prox < ate) { const f = pick([1320, 1760, 990]); tom(L.d, L.prox, f, 0.05, { vol: 0.045, atk: 0.005, rel: 0.12, pan: rnd(-0.6, 0.6) }); tom(L.d, L.prox + 0.11, f * 1.25, 0.05, { vol: 0.035, atk: 0.005, rel: 0.12 }); L.prox += rnd(6, 16); } }; return L;
};
AMB.bolhas = () => {
  const L = lyr(0.8), r = L.f('lowpass', 230, 0.5), gr = L.g(0.55); L.ns('marrom', r); r.connect(gr); gr.connect(L.out); L.lfo(0.1, 0.12, gr.gain);
  L.tick = (ate) => { while (L.prox < ate) { const n = 1 + Math.floor(Math.random() * 4), pan = rnd(-0.7, 0.7); for (let i = 0; i < n; i++) { const f = rnd(260, 800); tom(L.d, L.prox + i * rnd(0.06, 0.2), f, 0.06, { vol: 0.1, atk: 0.004, rel: 0.06, ate: f * rnd(1.8, 2.8), glt: 0.09, pan }); } L.prox += rnd(0.5, 2.6); } }; return L;
};
AMB.rangido = () => {
  const L = lyr(0.5); L.tick = (ate) => { while (L.prox < ate) { const f = rnd(95, 150), du = rnd(0.6, 1.2); tom(L.d, L.prox, f, du, { tipo: 'sawtooth', vol: 0.05, atk: 0.1, rel: 0.2, ate: f * rnd(0.8, 1.3), corte: 600, q: 6, corteAte: 1100, vib: 30, vibTx: 7, pan: rnd(-0.5, 0.5) }); L.prox += rnd(6, 15); } }; return L;
};
function removerAmb(L) {
  const t = E.c.currentTime; segurar(L.out.gain, t); L.out.gain.setTargetAtTime(0, t, 0.9); L.morto = true;
  depois(5.5, () => { L.d.morto = true; for (const s of L.srcs) { try { s.stop(); } catch (e) {} try { s.disconnect(); } catch (e) {} } for (const n of L.nos) { try { n.disconnect(); } catch (e) {} } L.srcs = []; L.nos = []; });
}
function setAmbiente(cena, mundo, humor) {
  const rec = cena ? AMBREC[cena] || {} : {}, mult = PARA_PICO[humor] ? 0.45 : humor === 'terror' || humor === 'tensao' ? 0.85 : 1, chave = (cena || '-') + '|' + mult;
  if (chave === E.ambChave) return; E.ambChave = chave; const t = E.c.currentTime;
  for (const [nome, L] of E.ambs) if (!(nome in rec)) { removerAmb(L); E.ambs.delete(nome); }
  for (const [nome, v] of Object.entries(rec)) {
    let L = E.ambs.get(nome); if (!L) { L = AMB[nome](); E.ambs.set(nome, L); }
    L.vol = v * mult; segurar(L.out.gain, t); L.out.gain.setTargetAtTime(L.vol * L.amp, t, E.offline ? 0.05 : 1.4);
  }
}
function tickAmb(ate) { for (const L of E.ambs.values()) if (L.tick && !L.morto) { try { L.tick(ate); } catch (e) { if (!L.err) { L.err = 1; console.warn('CRSom: ambiente', e); } } } }

/* ================= efeitos sonoros ================= */
const FXS = {}, FXG = {};
const knock = (S, t, v, pan, f) => { f = f || rnd(330, 640); tom(S, t, f, 0.015, { vol: v * 0.8, atk: 0.001, rel: 0.055, ate: f * 0.8, pan }); tom(S, t, f * 2.4, 0.01, { vol: v * 0.3, atk: 0.001, rel: 0.03, pan }); ruido(S, t, 0.012, { f: rnd(1500, 3000), q: 2, vol: v * 0.45, atk: 0.001, rel: 0.01, pan }); };
const faiscas = (S, t, n, f0, f1, v) => { for (let i = 0; i < n; i++) I.fm(S, t + i * rnd(0.03, 0.07), rnd(f0, f1), 0, v * rnd(0.6, 1), { ratio: pick([2, 3, 4]), idx: 0.5, dec: rnd(0.25, 0.6), pan: rnd(-0.8, 0.8) }); };
const moedaNota = (S, t, v, f) => { f = f || rnd(2000, 2500); I.fm(S, t, f, 0, v, { ratio: 2.9, idx: 0.8, dec: 0.4 }); I.fm(S, t + 0.065, f * 1.34, 0, v * 0.8, { ratio: 3.1, idx: 0.7, dec: 0.45 }); ruido(S, t, 0.01, { f: 4000, q: 2, vol: v * 0.12, rel: 0.01 }); };
const clang = (S, t, v, f, pan) => { f = f || 1150; I.fm(S, t, f, 0, v, { ratio: 2.76, idx: 1.4, dec: 0.45, pan }); I.fm(S, t, f * 1.52, 0, v * 0.5, { ratio: 3.4, idx: 1, dec: 0.3, pan }); ruido(S, t, 0.015, { f: 3000, q: 1.5, vol: v * 0.2, rel: 0.02, pan }); };
FXS.clique = (S, t) => { const v = Math.floor(Math.random() * 3), f = rnd(0.95, 1.05); if (v === 0) { ruido(S, t, 0.012, { f: 2600 * f, q: 2.5, vol: 0.1, atk: 0.001, rel: 0.012 }); tom(S, t, 760 * f, 0.02, { vol: 0.1, atk: 0.001, rel: 0.03, ate: 620 * f }); } else if (v === 1) tom(S, t, 980 * f, 0.03, { vol: 0.11, atk: 0.001, rel: 0.05, ate: 640 * f, glt: 0.04 }); else { tom(S, t, 1320 * f, 0.01, { vol: 0.08, atk: 0.001, rel: 0.04, tipo: 'triangle' }); ruido(S, t, 0.01, { f: 3200, q: 1.5, vol: 0.05, rel: 0.012 }); } };
/* toque: estalo de interface bem curto e baixo (dispara em todo clique de botão): 1 oscilador, ~40 ms */
FXS.toque = (S, t) => { const f = rnd(0.96, 1.04); tom(S, t, 1250 * f, 0.006, { vol: 0.035, atk: 0.002, rel: 0.022, ate: 980 * f, glt: 0.02 }); };
FXS.hover = (S, t) => { tom(S, t, rnd(1700, 1900), 0.01, { vol: 0.03, atk: 0.002, rel: 0.035 }); };
FXS.rolar = (S, t) => { const n = 9 + Math.floor(Math.random() * 5); let x = 0, gap = 0.045; for (let i = 0; i < n && x < 1.4; i++) { knock(S, t + x, 0.3 * (1 - (i / n) * 0.55), rnd(-0.5, 0.5)); x += gap; gap *= rnd(1.13, 1.27); } };
FXS.pousar = (S, t) => { knock(S, t, 0.5, rnd(-0.2, 0.2), rnd(220, 270)); knock(S, t + 0.1, 0.2, 0.2, rnd(300, 380)); knock(S, t + 0.17, 0.09, -0.2, rnd(350, 420)); tom(S, t, 120, 0.04, { vol: 0.15, atk: 0.001, rel: 0.1, ate: 70 }); };
FXS.pagina = (S, t) => { ruido(S, t, 0.34, { f: 1300, ate: 3800, q: 0.8, vol: 0.14, atk: 0.07, rel: 0.2, f2: 5200 }); for (let i = 0; i < 3; i++) ruido(S, t + 0.1 + i * rnd(0.05, 0.09), 0.03, { f: rnd(2500, 4200), q: 2, vol: 0.05, rel: 0.02 }); ruido(S, t + 0.26, 0.1, { f: 900, q: 1, vol: 0.06, rel: 0.08, f2: 3000 }); };
FXS.selo = (S, t) => { tom(S, t, 150, 0.05, { vol: 0.34, atk: 0.002, rel: 0.12, ate: 62 }); ruido(S, t, 0.14, { tipo: 'lowpass', f: 700, q: 0.7, vol: 0.12, atk: 0.01, rel: 0.1 }); ruido(S, t + 0.1, 0.05, { f: 1800, q: 2, vol: 0.05, rel: 0.04 }); I.fm(S, t + 0.01, 620, 0, 0.05, { ratio: 2, idx: 0.5, dec: 0.2 }); };
FXS.moeda = (S, t) => moedaNota(S, t, 0.12);
FXS.ouro = (S, t) => { const n = 4 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) moedaNota(S, t + i * rnd(0.05, 0.1), 0.09 * (1 - i * 0.07), rnd(1900, 2600)); };
FXS.item = (S, t) => { tocar('marimba', S, t, 74 + pick([0, 2, 4]), 1, 0.3); tocar('marimba', S, t + 0.09, 81 + pick([0, 2]), 1, 0.3); tom(S, t, 450, 0.06, { vol: 0.05, atk: 0.01, rel: 0.08, ate: 900, glt: 0.08 }); };
FXS.equipar = (S, t) => { ruido(S, t, 0.16, { f: 2200, ate: 4600, q: 1.8, vol: 0.09, atk: 0.03, rel: 0.1 }); knock(S, t + 0.13, 0.28, 0, 200); clang(S, t + 0.14, 0.05, 1500); };
FXS.pocao = (S, t) => { for (let i = 0; i < 3; i++) tom(S, t + i * rnd(0.1, 0.14), rnd(300, 380), 0.07, { vol: 0.14, atk: 0.006, rel: 0.06, ate: rnd(150, 200), glt: 0.08, vib: 60, vibTx: 14 }); ruido(S, t, 0.4, { f: 600, q: 1, vol: 0.02, atk: 0.1, rel: 0.2, f2: 2000 }); tocar('harpa', S, t + 0.42, 84, 1, 0.22); tocar('harpa', S, t + 0.5, 88, 1, 0.2); };
FXS.cura = (S, t) => { const sc = [0, 2, 4, 7, 9, 12, 16]; sc.forEach((x, i) => tocar('harpa', S, t + i * 0.065 + rnd(0, 0.01), 72 + x, 1, 0.26 * (0.8 + i * 0.05))); tocar('glock', S, t + 0.46, 96, 1, 0.16); tocar('sino', S, t + 0.46, 88, 1, 0.1); ruido(S, t + 0.1, 0.6, { f: 3000, ate: 5200, q: 2, vol: 0.02, atk: 0.3, rel: 0.3 }); };
FXS.mana = (S, t) => { ruido(S, t, 0.5, { f: 500, ate: 4200, q: 2.5, vol: 0.05, atk: 0.14, rel: 0.25, f2: 5200 }); tom(S, t, 440, 0.45, { vol: 0.07, atk: 0.12, rel: 0.25, ate: 880, vib: 20, vibTx: 7 }); faiscas(S, t + 0.15, 5, 1400, 3000, 0.08); };
FXS.magia = (S, t) => { ruido(S, t, 0.7, { f: 400, ate: 5000, q: 2, vol: 0.06, atk: 0.2, rel: 0.3, f2: 5400 }); tom(S, t, 330, 0.6, { vol: 0.07, atk: 0.2, rel: 0.3, ate: 990, vib: 25, vibTx: 6 }); faiscas(S, t + 0.2, 7, 1500, 3200, 0.09); tocar('sino', S, t + 0.55, 91, 1, 0.14); };
FXS.fogo = (S, t) => { ruido(S, t, 0.7, { tipo: 'lowpass', f: 900, ate: 3600, q: 0.8, vol: 0.18, atk: 0.12, rel: 0.4, cor: 'rosa' }); tom(S, t, 140, 0.6, { vol: 0.16, atk: 0.05, rel: 0.4, ate: 60 }); for (let i = 0; i < 9; i++) ruido(S, t + 0.1 + i * rnd(0.04, 0.09), 0.015, { f: rnd(1500, 4000), q: 2, vol: 0.06, rel: 0.012 }); };
FXS.gelo = (S, t) => { ruido(S, t, 0.05, { f: 3500, q: 1.5, vol: 0.14, atk: 0.001, rel: 0.04 }); faiscas(S, t, 7, 1800, 3400, 0.11); tocar('glock', S, t + 0.1, 91, 1, 0.18); tocar('glock', S, t + 0.17, 95, 1, 0.14); ruido(S, t + 0.1, 0.6, { f: 4000, q: 3, vol: 0.02, atk: 0.2, rel: 0.4 }); };
FXS.raio = (S, t) => { ruido(S, t, 0.12, { f: 3000, q: 0.8, vol: 0.2, atk: 0.001, rel: 0.1, f2: 6000 }); tom(S, t, 2200, 0.15, { tipo: 'sawtooth', vol: 0.08, atk: 0.001, rel: 0.05, ate: 180, corte: 2500 }); tom(S, t, 60, 0.3, { vol: 0.22, atk: 0.003, rel: 0.3, ate: 42 }); ruido(S, t + 0.08, 1.1, { tipo: 'lowpass', f: 400, ate: 120, q: 0.6, vol: 0.18, atk: 0.1, rel: 0.7, cor: 'marrom' }); };
FXS.sombra = (S, t) => { for (const dt of [-12, 11]) tom(S, t, 130, 0.8, { tipo: 'sawtooth', vol: 0.06, atk: 0.35, rel: 0.5, ate: 70, desaf: dt, corte: 500, corteAte: 180 }); ruido(S, t, 0.9, { tipo: 'lowpass', f: 500, ate: 150, q: 0.7, vol: 0.12, atk: 0.35, rel: 0.4, cor: 'marrom' }); tom(S, t + 0.1, 880, 0.7, { vol: 0.02, atk: 0.4, rel: 0.4, ate: 300, vib: 40, vibTx: 5 }); };
FXS.luz = (S, t) => { [0, 4, 7, 12].forEach((x, i) => tom(S, t + i * 0.04, 523.25 * st2r(x), 0.7, { vol: 0.055, atk: 0.22, rel: 0.5, vib: 6, vibTx: 5 })); faiscas(S, t + 0.25, 7, 2000, 3500, 0.07); tocar('glock', S, t + 0.3, 96, 1, 0.14); };
FXS.espada = (S, t) => { ruido(S, t, 0.17, { f: 1200, ate: 3800, q: 2, vol: 0.2, atk: 0.03, rel: 0.1, f2: 5000 }); clang(S, t + 0.11, 0.12, rnd(1000, 1300)); };
FXS.golpe = (S, t) => { ruido(S, t, 0.12, { f: 1000, ate: 3200, q: 1.5, vol: 0.16, atk: 0.02, rel: 0.08, f2: 4800 }); D.bumbo(S, t + 0.08, 0.38); ruido(S, t + 0.08, 0.06, { tipo: 'lowpass', f: 1400, vol: 0.14, rel: 0.05 }); clang(S, t + 0.09, 0.05, 1500); };
FXS.bloqueio = (S, t) => { clang(S, t, 0.2, rnd(950, 1200)); clang(S, t + 0.03, 0.1, 1700); knock(S, t, 0.25, 0, 180); };
FXS.dano = (S, t) => { D.surdo(S, t, 0.5); tom(S, t, 250, 0.12, { tipo: 'triangle', vol: 0.15, atk: 0.005, rel: 0.1, ate: 110, corte: 700 }); ruido(S, t, 0.08, { tipo: 'lowpass', f: 900, vol: 0.14, rel: 0.06 }); };
FXS.critico = (S, t) => { [0, 4, 7].forEach((x, i) => tocar('brass', S, t + i * 0.07, 62 + x, 0.14, 0.34, { br: 0.8, atk: 0.015 })); tocar('brass', S, t + 0.24, 74, 0.7, 0.36, { br: 0.9, atk: 0.02 }); tocar('brass', S, t + 0.24, 67, 0.7, 0.28, { br: 0.9, atk: 0.02 }); D.prato(S, t + 0.24, 0.4, { dur: 1.2 }); D.timpano(S, t + 0.24, 0.5); tocar('sino', S, t + 0.26, 98, 1, 0.14); faiscas(S, t + 0.3, 5, 2200, 3400, 0.07); };
FXS.falha = (S, t) => { const o = { tipo: 'sawtooth', vol: 0.08, atk: 0.03, rel: 0.1, corte: 750, q: 2 }; tom(S, t, 233, 0.2, { ...o, ate: 220, glt: 0.2 }); tom(S, t + 0.24, 208, 0.2, { ...o, ate: 196, glt: 0.2 }); tom(S, t + 0.48, 185, 0.6, { ...o, rel: 0.2, ate: 130, glt: 0.55, vib: 45, vibTx: 6.5, vibAt: 0.15, corteAte: 450 }); };
FXS.falhacritica = (S, t) => { const o = { tipo: 'sawtooth', vol: 0.085, atk: 0.03, rel: 0.12, corte: 700, q: 2 }; [[233, 0], [208, 0.27], [185, 0.54]].forEach(([f, d]) => tom(S, t + d, f, 0.22, { ...o, ate: f * 0.94, glt: 0.22 })); tom(S, t + 0.82, 160, 0.9, { ...o, rel: 0.3, ate: 95, glt: 0.85, vib: 55, vibTx: 6, vibAt: 0.15, corteAte: 380 }); D.surdo(S, t + 0.85, 0.35); tocar('pizz', S, t + 1.6, 52, 1, 0.3); };
FXS.sucesso = (S, t) => { [0, 4, 7].forEach((x, i) => tocar('marimba', S, t + i * 0.075, 72 + x, 1, 0.3)); tocar('sino', S, t + 0.2, 91, 1, 0.14); tocar('glock', S, t + 0.2, 84, 1, 0.1); };
FXS.xp = (S, t) => { tocar('glock', S, t, 88, 1, 0.22); tocar('glock', S, t + 0.085, 93, 1, 0.2); faiscas(S, t + 0.1, 2, 2600, 3400, 0.05); };
FXS.nivel = (S, t) => { [0, 4, 7, 12, 16].forEach((x, i) => tocar('harpa', S, t + i * 0.08, 67 + x, 1, 0.26)); [0, 4, 7].forEach((x) => tocar('brass', S, t + 0.5, 62 + x, 0.9, 0.2, { br: 0.7, atk: 0.05 })); tocar('sino', S, t + 0.5, 95, 1.5, 0.15); faiscas(S, t + 0.55, 6, 2000, 3400, 0.07); };
FXS.objetivo = (S, t) => { ruido(S, t, 0.25, { f: 1100, ate: 2800, q: 1, vol: 0.07, atk: 0.06, rel: 0.12, f2: 4000 }); [[0, 62], [0.2, 69], [0.4, 74]].forEach(([d, m], i) => { tocar('trompa', S, t + 0.1 + d, m, 0.4, 0.3, { atk: 0.04 }); }); tocar('celesta', S, t + 0.5, 86, 1, 0.16); tocar('sino', S, t + 0.5, 98, 1, 0.1); };
FXS.chegou = (S, t) => { [[0, 67], [0.17, 71], [0.34, 74]].forEach(([d, m]) => { tocar('flauta', S, t + d, m, 0.3, 0.3, {}); tocar('marimba', S, t + d, m + 12, 1, 0.16); }); tocar('harpa', S, t + 0.5, 79, 1, 0.2); };
FXS.viagem = (S, t) => { ruido(S, t, 1.4, { f: 300, ate: 900, q: 0.8, vol: 0.09, atk: 0.5, rel: 0.6, cor: 'rosa', f2: 1800 }); for (let i = 0; i < 6; i++) { const x = t + 0.1 + i * 0.27 + rnd(-0.01, 0.01); ruido(S, x, 0.07, { tipo: 'lowpass', f: rnd(520, 820), vol: 0.16, atk: 0.004, rel: 0.05, pan: i % 2 ? 0.25 : -0.25, cor: 'rosa' }); tom(S, x, 85, 0.04, { vol: 0.08, atk: 0.003, rel: 0.06, ate: 60, pan: i % 2 ? 0.25 : -0.25 }); } };
FXS.abrir = (S, t) => { tom(S, t, rnd(95, 120), 0.5, { tipo: 'sawtooth', vol: 0.05, atk: 0.1, rel: 0.15, ate: rnd(140, 180), glt: 0.5, corte: 500, corteAte: 1000, q: 5, vib: 25, vibTx: 9 }); ruido(S, t + 0.06, 0.3, { f: 900, ate: 2600, q: 1, vol: 0.05, atk: 0.08, rel: 0.15, f2: 4200 }); knock(S, t + 0.52, 0.2, 0, 300); clang(S, t + 0.52, 0.04, 2100); };
FXS.mensagem = (S, t) => { tocar('glock', S, t, 93, 1, 0.12); tocar('glock', S, t + 0.1, 100, 1, 0.09); faiscas(S, t + 0.12, 2, 3000, 3600, 0.03); };
FXS.combate = (S, t) => { tocar('brass', S, t, 55, 0.5, 0.34, { br: 0.8, atk: 0.03 }); tocar('brass', S, t + 0.5, 62, 0.9, 0.36, { br: 0.9, atk: 0.03 }); tocar('brass', S, t + 0.5, 55, 0.9, 0.26, { br: 0.9, atk: 0.03 }); for (let i = 0; i < 7; i++) D.taiko(S, t + i * 0.07, 0.25 + i * 0.07); D.taiko(S, t + 0.5, 0.8); D.prato(S, t + 0.5, 0.4, { dur: 1.4 }); };
FXS.vitoria = (S, t) => STING.vitoria(S, t, 60);
FXS.derrota = (S, t) => STING.derrota(S, t, 57);
FXS.furtivo = (S, t) => { for (let i = 0; i < 3; i++) { const x = t + i * 0.19; tocar('pizz', S, x, 62 + i * 2, 1, 0.14); ruido(S, x, 0.05, { tipo: 'lowpass', f: 600, vol: 0.05, rel: 0.04, pan: i % 2 ? 0.3 : -0.3, cor: 'rosa' }); } ruido(S, t + 0.1, 0.4, { f: 2500, q: 0.7, vol: 0.02, atk: 0.2, rel: 0.2, f2: 4000 }); };
FXS.arrombar = (S, t) => { let x = 0; for (let i = 0; i < 6; i++) { x += rnd(0.07, 0.17); I.fm(S, t + x, rnd(2200, 3000), 0, 0.07, { ratio: 3.7, idx: 0.6, dec: 0.06 }); ruido(S, t + x, 0.01, { f: 3500, q: 2, vol: 0.05, rel: 0.01 }); } knock(S, t + x + 0.15, 0.3, 0, 150); clang(S, t + x + 0.15, 0.08, 1900); };
FXS.tesouro = (S, t) => { FXS.abrir(S, t); tocar('harpa', S, t + 0.6, 72, 1, 0.22); [0, 4, 7, 12, 16, 19, 24].forEach((x, i) => tocar('harpa', S, t + 0.7 + i * 0.06, 72 + x, 1, 0.22)); for (let i = 0; i < 6; i++) moedaNota(S, t + 0.75 + i * rnd(0.05, 0.1), 0.08, rnd(1900, 2600)); tocar('sino', S, t + 1.15, 96, 1.5, 0.13); };
FXS.risada = (S, t) => { const f0 = rnd(190, 240), n = 4; for (let i = 0; i < n; i++) { const x = t + i * 0.16, f = f0 * (1 - i * 0.05); ruido(S, x, 0.03, { f: 1800, q: 1, vol: 0.03, rel: 0.02 }); for (const [fq, g] of [[800, 1], [1250, 0.5]]) { const bp = E.c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fq; bp.Q.value = 5; const gn = E.c.createGain(); gn.gain.value = 1; const vz = Vz(); vz.nd(bp); vz.nd(gn); const os = E.c.createOscillator(); os.type = 'sawtooth'; os.frequency.setValueAtTime(f, x); os.frequency.linearRampToValueAtTime(f * 0.92, x + 0.11); const ev = E.c.createGain(); ev.gain.setValueAtTime(0, x); ev.gain.linearRampToValueAtTime(0.06 * g * 4, x + 0.015); ev.gain.setTargetAtTime(0, x + 0.05, 0.03); vz.nd(ev); os.connect(bp); bp.connect(ev); ev.connect(S.in); vz.go(os, x, x + 0.25); } } tocar('marimba', S, t + 0.7, 79, 1, 0.12); };
FXS.ploc = (S, t) => { const f = rnd(380, 520); tom(S, t, f, 0.04, { vol: 0.16, atk: 0.003, rel: 0.05, ate: f * 2.1, glt: 0.07 }); tom(S, t + 0.07, f * 0.8, 0.02, { vol: 0.06, atk: 0.002, rel: 0.04, ate: f * 1.4 }); };
FXS.aviso = (S, t) => { I.fm(S, t, 784, 0, 0.2, { ratio: 2, idx: 0.5, dec: 0.5 }); I.fm(S, t + 0.15, 1047, 0, 0.2, { ratio: 2, idx: 0.5, dec: 0.7 }); };
FXS.alerta = (S, t) => { for (let i = 0; i < 3; i++) I.fm(S, t + i * 0.14, i === 1 ? 880 : 988, 0, 0.2, { ratio: 2, idx: 0.7, dec: 0.3 }); tom(S, t, 110, 0.4, { vol: 0.08, atk: 0.01, rel: 0.3, corte: 300, tipo: 'triangle' }); };
FXS.ouvirComecar = (S, t) => { ruido(S, t, 0.16, { f: 700, ate: 1700, q: 0.6, vol: 0.08, atk: 0.07, rel: 0.1, cor: 'rosa', f2: 2600 }); tom(S, t, 520, 0.12, { vol: 0.035, atk: 0.05, rel: 0.1, ate: 700 }); };
FXS.ouvirFim = (S, t) => { ruido(S, t, 0.2, { f: 1700, ate: 600, q: 0.6, vol: 0.06, atk: 0.02, rel: 0.16, cor: 'rosa', f2: 2600 }); tom(S, t, 680, 0.1, { vol: 0.025, atk: 0.01, rel: 0.12, ate: 480 }); };
Object.assign(FXG, { clique: 2.2, hover: 2, ouvirComecar: 1.6, ouvirFim: 1.6, combate: 0.7, vitoria: 0.75, derrota: 0.75, critico: 0.8, cura: 0.85, nivel: 0.85, viagem: 1.3, ploc: 1.4 });
const ALIAS = { dado: 'rolar', porta: 'abrir', missao: 'objetivo', queda: 'derrota' };
const FX_CRIT = new Set(['rolar', 'pousar', 'critico', 'falhacritica', 'combate', 'nivel', 'vitoria', 'derrota', 'sucesso', 'falha']);
const EFEITOS = Object.keys(FXS).concat(Object.keys(ALIAS));
const ultFx = {};
function efeito(nome, o) {
  o = o || {}; nome = ALIAS[nome] || nome; const f = FXS[nome]; if (!f) return false;
  if (!E.fx) return false; const c = garantir(false); if (!c) return false;
  if (!E.offline && (c.state !== 'running' || E.oculto)) return false;
  const T = AGORA();
  // sons de interface: 'toque' e 'clique' no mesmo gesto (ou colados) viram um só som; o pedido conta como atendido (true), não como falha.
  // (antes 'toque' era apelido de 'clique' e dividia com ele um limitador de 35 ms que devolvia false: era a "falha" do teste automático)
  if (nome === 'clique' || nome === 'toque') { if (!E.offline && T - (ultFx.ui || 0) < 45) return true; ultFx.ui = T; }
  if (nome === 'hover' && T - (ultFx[nome] || 0) < 35) return false; if (nome === 'xp' && T - (ultFx[nome] || 0) < 60) return false; ultFx[nome] = T;
  if (!E.offline && E.v > (FX_CRIT.has(nome) ? 120 : 90)) return false;
  const g = c.createGain(); g.gain.value = (FXG[nome] === undefined ? 1 : FXG[nome]) * (o.volume === undefined ? 1 : o.volume); g.connect(E.busFx); const S = { in: g };
  try { f(S, c.currentTime + 0.012 + (o.atraso || 0), o); } catch (e) { console.warn('CRSom: efeito', nome, e); }
  depois(6.5 + (o.atraso || 0), () => { S.morto = true; try { g.disconnect(); } catch (e) {} if (S.pans) for (const k in S.pans) { try { S.pans[k].disconnect(); } catch (e) {} } });
  return true;
}

/* ================= contexto, timer, visibilidade ================= */
function podeCriar() { try { return !navigator.userActivation || navigator.userActivation.hasBeenActive; } catch (e) { return true; } }
function criarCtx() {
  const AC = G.AudioContext || G.webkitAudioContext; if (!AC) return null;
  try { const c = new AC({ latencyHint: 'interactive' }); montar(c); } catch (e) { try { const c = new AC(); montar(c); } catch (e2) { E.c = null; console.warn('CRSom: sem áudio', e2); return null; } }
  if (!E.timer) E.timer = setInterval(tick, TICK);
  if (E.extPend) faixaExterna(E.extPend);
  aplicarClima(); return E.c;
}
function garantir(forcar) {
  if (!E.c) { if (!forcar && !podeCriar()) return null; if (!criarCtx()) return null; }
  if (E.c.state === 'suspended' && !E.offline && !E.oculto) { try { const p = E.c.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
  return E.c;
}
function tick() {
  const c = E.c; if (!c || E.offline || c.state !== 'running' || E.oculto) return; const t0 = AGORA(), agora = c.currentTime;
  // só cria nós para o que soa dentro da janela; o resto do compasso fica na fila (leve).
  // Se o timer atrasar (página travando), abre a janela por uns 10 s para a música não falhar.
  const dt = t0 - (E.tUlt || t0); E.tUlt = t0; if (dt > TICK + 150) E.folga = 40; else if (E.folga > 0) E.folga--;
  E.ate = agora + (E.folga > 0 ? JAN_FOLGA : JAN);
  if (!E.synthMudo && E.musica) tickDecks(agora + FRENTE);
  if ((E.fx || E.musica) && E.volAmb > 0.001) { for (const L of E.ambs.values()) if (L.prox < agora - 0.3) L.prox = agora + rnd(0.2, 1); tickAmb(E.ate); }
  despejar(E.ate); varrer();
  E.cpu = E.cpu * 0.9 + (AGORA() - t0) * 0.1;
}
function aoVisib() {
  const c = E.c; if (!c || E.offline) return;
  if (document.hidden) { E.oculto = true; c.currentTime; E.ocultoG.gain.cancelScheduledValues(c.currentTime); E.ocultoG.gain.setTargetAtTime(0, c.currentTime, 0.1); ajustarExtMedia(); setTimeout(() => { if (E.oculto && c.state === 'running') c.suspend().catch(() => {}); }, 700); }
  else { E.oculto = false; const volta = () => { E.ocultoG.gain.cancelScheduledValues(c.currentTime); E.ocultoG.gain.setTargetAtTime(1, c.currentTime + 0.05, 0.5); ajustarExtMedia(); }; try { c.resume().then(volta, volta); } catch (e) { volta(); } }
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', aoVisib);

/* ================= API pública ================= */
const CRSom = {
  desbloquear() { const c = garantir(true); if (!c) return Promise.resolve('indisponivel'); const p = c.state === 'running' ? Promise.resolve() : c.resume().catch(() => {}); return p.then(() => { aplicarClima(); return c.state; }); },
  efeito, clima, stinger, duck, faixaExterna,
  estado() {
    const d = E.deck, c = E.c, r = E.ultimo || {};
    return { humor: r.humor || null, cena: r.cena || E.pedido.cena || null, mundo: r.mundo || E.pedido.mundo, intensidade: d ? d.int : null, tocando: !!(E.musica && d && !d.parado && c && c.state === 'running'), ctxState: c ? c.state : 'inexistente', fx: E.fx, musica: E.musica, duck: E.duckOn,
      bpm: d ? Math.round(d.bpm * (d.meter === '6/8' ? 1 : 1)) : null, tom: d ? d.tonicPc : null, modo: d ? d.modoNome : null, compasso: d ? d.meter : null, barra: d ? d.barra : null, secao: d ? Math.floor(d.barra / 16) : null,
      vozes: E.v, nos: E.nos, fila: FILA.length, decks: E.decks.length, ambientes: [...E.ambs.keys()], cpu: Math.round(E.cpu * 100) / 100, externa: E.ext ? { url: E.ext.url, tipo: E.ext.tipo } : null, erroExterna: E.erroExt || null, oculto: E.oculto };
  },
  TEMAS: Object.keys(H).map((k) => k), HUMORES, MUNDOS, CENAS, EFEITOS,
  /* ganchos de teste (contexto offline) */
  /* o.comoVivo: troca de música com os tempos do jogo real; o.vol: [música, efeitos, ambiente] */
  _ctxParaTeste(ctx, o) { o = o || {}; const v = o.vol || [0.6, 0.8, 0.5]; E.offline = true; E.comoVivo = !!o.comoVivo; E.fx = true; E.musica = true; E.volMus = v[0]; E.volFx = v[1]; E.volAmb = v[2]; E.c = null; E.decks = []; E.deck = null; E.ambs = new Map(); E.ambChave = ''; E.memoria = {}; E.v = 0; E.nos = 0; E.ate = Infinity; montar(ctx); aplicarVolumes(true); return CRSom; },
  /* agenda a música até seg; com ate, só cria nós até esse instante (como o timer real faz com a janela JAN) */
  _agendar(seg, ate) { if (ate !== undefined) E.ate = ate; tickDecks(seg); tickAmb(Math.min(seg, E.ate)); despejar(E.ate); varrer(); },
  _E: E, _I: I, _D: D, _FXS: FXS, _FXG: FXG, _TR: TR, _STING: STING, _tocar: tocar, _H: H, _AMB: AMB, _AMBREC: AMBREC, _MUNDO: MUNDO,
};
const props = {
  fx: [() => E.fx, (v) => { E.fx = !!v; LSS('cr-fx', E.fx ? '1' : '0'); if (E.c) aplicarVolumes(); }],
  musica: [() => E.musica, (v) => { const era = E.musica; E.musica = !!v; LSS('cr-musica', E.musica ? '1' : '0'); if (!E.c) return; aplicarVolumes(); if (E.musica && !era) { garantir(false); aplicarClima(); } else if (!E.musica && era) pararMusica(); }],
  volFx: [() => E.volFx, (v) => { E.volFx = clamp(Number(v) || 0, 0, 1); LSS('cr-volfx', String(E.volFx)); if (E.c) aplicarVolumes(); }],
  volMus: [() => E.volMus, (v) => { E.volMus = clamp(Number(v) || 0, 0, 1); LSS('cr-volmus', String(E.volMus)); if (E.c) aplicarVolumes(); }],
  volAmb: [() => E.volAmb, (v) => { E.volAmb = clamp(Number(v) || 0, 0, 1); LSS('cr-volamb', String(E.volAmb)); if (E.c) aplicarVolumes(); }],
};
for (const k in props) Object.defineProperty(CRSom, k, { get: props[k][0], set: props[k][1], enumerable: true });
G.CRSom = CRSom;
})(typeof window !== 'undefined' ? window : globalThis);
