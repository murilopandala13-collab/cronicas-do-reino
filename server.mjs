// Crônicas do Reino: servidor do site próprio (Node 20+, com Edge TTS em streaming).
// Serve o jogo, guarda contas e mesas em arquivo, envia mudanças em tempo real e chama a IA do Mestre.
import http from 'node:http';
import { lerJSONTolerante } from './json-tolerante.mjs';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
const COMPRIMIDOS = new Map(); // arquivos estáticos já comprimidos, por caminho e versão
import { fileURLToPath } from 'node:url';
import { criarTTSProvider, obterTTSProviderId, obterVozNarrador, resolverVoz, prepararTextoVoz, descreverTTS, HUMORES_VALIDOS, NARRADORES_VALIDOS } from './tts.mjs';
import { musicaInfo, servirMusica } from './musica.mjs';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
carregarEnv(path.join(RAIZ, '.env'));
const PORTA = Number(process.env.PORTA || process.env.PORT || 8080);
// v23.2: se a hospedagem ligou um volume (a Railway avisa pelo RAILWAY_VOLUME_MOUNT_PATH), os dados vão para ele, seja qual for o caminho escolhido.
const DADOS = path.resolve(RAIZ, process.env.RAILWAY_VOLUME_MOUNT_PATH || process.env.DADOS || 'dados');
const NA_RAILWAY = Object.keys(process.env).some((k) => k.startsWith('RAILWAY_'));
const GUARDA_DADOS = !NA_RAILWAY || Boolean(process.env.RAILWAY_VOLUME_MOUNT_PATH);   // falso = contas e mesas somem a cada publicação
// v22: canal de sugestões. O relay (FormSubmit, Formspree ou outro) é configurável; nenhum segredo vai para o navegador.
const RETORNO_EMAIL = process.env.RETORNO_EMAIL || 'murilo.bispo2007@gmail.com';
const RETORNO_URL = process.env.RETORNO_URL === 'off' ? '' : (process.env.RETORNO_URL || `https://formsubmit.co/ajax/${RETORNO_EMAIL}`);
const RETORNO_ORIGEM = process.env.RETORNO_ORIGEM || 'https://cronicas-do-reinoo-production.up.railway.app';
const retornos = new Map();
// Sem IA_PROVEDOR, uma chave do Google (AQ. ou AIza) já liga o Gemini: no servidor basta definir IA_CHAVE.
const IA = (process.env.IA_PROVEDOR || (/^(AQ\.|AIza)/.test(process.env.IA_CHAVE || '') ? 'gemini' : 'local')).toLowerCase();
const LIMITE_DIA = Number(process.env.LIMITE_DIARIO || 300);
const CODIGO = process.env.CODIGO_CONVITE || '';
fs.mkdirSync(DADOS, { recursive: true });
const PASTA_VOZ = path.join(DADOS, 'voz-cache');
fs.mkdirSync(PASTA_VOZ, { recursive: true });

function carregarEnv(arq) {
  if (!fs.existsSync(arq)) return;
  for (const l of fs.readFileSync(arq, 'utf8').split(/\r?\n/)) {
    const m = l.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const URL_GEMINI = 'https://generativelanguage.googleapis.com/v1beta/openai';
// v30: a fila começa pelo modelo que respondeu mais rápido nos testes; se um demora ou falha, o próximo assume.
const modelosGemini = () => (process.env.IA_MODELO || 'gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-flash-lite-latest').split(',').map((m) => m.trim()).filter(Boolean);
// Nos modelos "lite", pedir raciocínio deixava a resposta lenta a ponto de estourar o tempo; neles o raciocínio fica desligado.
const esforcoGemini = (model) => (/lite/.test(model) ? { reasoning_effort: 'none' } : { reasoning_effort: 'low' });
const ESPERA_PRIMEIRO = Number(process.env.IA_ESPERA || 9000), ESPERA_ULTIMO = 45000;
const usoIA = { ok: 0, falhas: 0, trocas: 0, ultimo: '', ultimoErro: '' };
function iaSemConfiguracao() {
  if (IA === 'pollinations') return !process.env.IA_CHAVE;
  return IA !== 'local' && !process.env.IA_CHAVE && !process.env.IA_URL;
}
function erroConfiguracaoIA() {
  return IA === 'pollinations'
    ? 'A API atual do Pollinations exige uma chave em IA_CHAVE no .env do servidor.'
    : 'O dono do site ainda não configurou a chave da IA (IA_CHAVE).';
}

// ---------- Persistência ----------
const ARQ_BANCO = path.join(DADOS, 'banco.json');
const ARQ_CONTAS = path.join(DADOS, 'contas.json');
const ler = (a, padrao) => { try { return JSON.parse(fs.readFileSync(a, 'utf8')); } catch { return padrao; } };
const banco = new Map(Object.entries(ler(ARQ_BANCO, {})));
const contas = ler(ARQ_CONTAS, {}); // id -> { nome, hash, sal, criada }
const ARQ_SESSOES = path.join(DADOS, 'sessoes.json');
// v23: sessões guardadas em disco, para o jogador ser reconhecido ao voltar mesmo depois de o servidor reiniciar.
const sessoes = new Map(Object.entries(ler(ARQ_SESSOES, {})).filter(([, id]) => contas[id])); // token -> id
const gravarSessoes = () => { try { fs.writeFileSync(ARQ_SESSOES, JSON.stringify(Object.fromEntries(sessoes))); } catch (e) { console.error('[sessoes]', e.message); } };
let gravarT = null;
function gravar() {
  clearTimeout(gravarT);
  gravarT = setTimeout(() => {
    const tmp = ARQ_BANCO + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(Object.fromEntries(banco)));
    fs.renameSync(tmp, ARQ_BANCO);
    fs.writeFileSync(ARQ_CONTAS, JSON.stringify(contas));
  }, 400);
}
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { clearTimeout(gravarT); fs.writeFileSync(ARQ_BANCO, JSON.stringify(Object.fromEntries(banco))); fs.writeFileSync(ARQ_CONTAS, JSON.stringify(contas)); process.exit(0); });

// ---------- Contas ----------
const hashSenha = (senha, sal) => crypto.scryptSync(senha, sal, 32).toString('hex');
const idDe = (nome) => 'u_' + crypto.createHash('sha256').update(nome.toLowerCase()).digest('hex').slice(0, 16);
function cookie(req, nome) { const m = (req.headers.cookie || '').match(new RegExp('(?:^|; )' + nome + '=([^;]+)')); return m ? decodeURIComponent(m[1]) : null; }
const usuario = (req) => { const id = sessoes.get(cookie(req, 'cr_sessao')); return id && contas[id] ? id : null; };
// v23: entrada por e-mail e pelo Google (opcional: só liga com GOOGLE_CLIENT_ID definido).
const GOOGLE_CLIENT_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();
const E_MAIL = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[A-Za-z]{2,24}$/;
const normEmail = (x) => String(x || '').trim().toLowerCase();
// v23.2: tag DIVINO, só do dono do site. O dono é reconhecido pelo e-mail da conta: DONO_EMAIL (lista separada por vírgula)
// ou a impressão digital abaixo, que não revela o endereço. Quem decide é o servidor; o navegador não consegue se dar a tag.
const digitalDono = (em) => crypto.createHash('sha256').update('cr-dono:' + em).digest('hex');
const DONOS = new Set(['987c00c9c73a623d48423ab5617f67fb95f20c6cd3b454ba4a2980a715f92119', 'da73a30a03853dc3833330bea9db2894ede0299fa6fecd5fa7673505537521b8', ...String(process.env.DONO_EMAIL || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean).map(digitalDono)]);
const ehDono = (uid) => { const em = contas[uid]?.email; return Boolean(em) && DONOS.has(digitalDono(em)); };
const contaPorEmail = (em) => (em ? Object.keys(contas).find((i) => contas[i].email === em) || null : null);
function novaSessao(id, seguro) {
  const tok = crypto.randomBytes(24).toString('hex'); sessoes.set(tok, id);
  if (sessoes.size > 5000) sessoes.delete(sessoes.keys().next().value);
  gravarSessoes();
  return { 'set-cookie': `cr_sessao=${tok}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${seguro ? '; Secure' : ''}` };
}

// ---------- Tempo real (SSE) ----------
const clientes = new Set(); // { res, uid, presenca, visto }
// Salas privadas: só o criador, quem joga e quem digitou o código recebem (e gravam) os documentos da mesa.
const mesaDoCaminho = (c) => /^mesas\/([^/]+)/.exec(c || '')?.[1] || null;
function podeVer(uid, caminho) {
  const id = mesaDoCaminho(caminho); if (!id) return true;
  const mesa = banco.get('mesas/' + id); if (!mesa || !mesa.privada) return true;
  return Boolean(mesa.criador === uid || mesa.jogadores?.[uid] || mesa.convidados?.[uid]);
}
function enviarDoc(caminho, dados) { const txt = `event: doc\ndata: ${JSON.stringify({ caminho, dados })}\n\n`; for (const c of clientes) if (podeVer(c.uid, caminho)) c.res.write(txt); }
const tentativasCodigo = new Map();
function enviar(ev, dados, so) { const txt = `event: ${ev}\ndata: ${JSON.stringify(dados)}\n\n`; for (const c of clientes) if (!so || so === c) c.res.write(txt); }
function enviarSala(mesaId, ev, dados) { const txt = `event: ${ev}\ndata: ${JSON.stringify(dados)}\n\n`; for (const c of clientes) if (c.presenca?.mesa === mesaId) c.res.write(txt); }
function pares() { return [...clientes].filter((c) => Date.now() - c.visto < 60000).map((c) => ({ by: c.uid, presence: c.presenca || {} })); }
setInterval(() => { enviar('peers', { peers: pares() }); for (const c of clientes) c.res.write(': ping\n\n'); }, 20000);

// ---------- Travas (leases) ----------
const travas = new Map();

// ---------- IA do Mestre ----------
const usoDia = new Map(); const ultimaChamada = new Map();
let ultimaChamadaGlobal = 0;
async function chamarIA(prompt) {
  const sistema = 'Você é o Mestre de um RPG. Responda SOMENTE com um objeto JSON válido, sem texto fora dele e sem blocos de código.';
  if (IA === 'local') throw new Error('IA local: o Mestre generativo usa o motor integrado.');
  if (IA === 'pollinations') {
    const headers = { 'content-type': 'application/json' };
    if (process.env.IA_CHAVE) headers.authorization = 'Bearer ' + process.env.IA_CHAVE;
    const r = await fetch(process.env.IA_URL || 'https://gen.pollinations.ai/v1/chat/completions', {
      method: 'POST',
      headers,
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        ...(process.env.IA_MODELO ? { model: process.env.IA_MODELO } : {}),
        messages: [{ role: 'system', content: sistema }, { role: 'user', content: prompt }],
        response_format: { type: 'json_object' },
      }),
    });
    if (!r.ok) throw new Error('IA ' + r.status + ': ' + (await r.text()).slice(0, 300));
    const j = await r.json();
    return j.choices?.[0]?.message?.content || '';
  }
  if (IA === 'anthropic') {
    const r = await fetch(process.env.IA_URL || 'https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.IA_CHAVE || '', 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: process.env.IA_MODELO || 'claude-sonnet-5-5', max_tokens: 2000, system: sistema, messages: [{ role: 'user', content: prompt }] }),
    });
    if (!r.ok) throw new Error('IA ' + r.status + ': ' + (await r.text()).slice(0, 300));
    const j = await r.json();
    return (j.content || []).map((b) => b.text || '').join('');
  }
  if (IA === 'gemini') {
    let erro;
    for (const model of modelosGemini()) {
      try {
        const r = await fetch((process.env.IA_URL || URL_GEMINI).replace(/\/+$/, '') + '/chat/completions', {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (process.env.IA_CHAVE || '') },
          signal: AbortSignal.timeout(model === modelosGemini().at(-1) ? ESPERA_ULTIMO : 15000),
          body: JSON.stringify({ model, ...esforcoGemini(model), messages: [{ role: 'system', content: sistema }, { role: 'user', content: prompt }], response_format: { type: 'json_object' } }),
        });
        if (!r.ok) throw new Error('IA ' + r.status + ' (' + model + '): ' + (await r.text()).slice(0, 200));
        const c = (await r.json()).choices?.[0]?.message?.content;
        if (c) { usoIA.ok++; usoIA.ultimo = model; return c; }
        throw new Error('resposta vazia (' + model + ')');
      } catch (e) { erro = e; usoIA.trocas++; usoIA.ultimoErro = String(e.message).slice(0, 120); console.error('[gemini]', e.message); }
    }
    throw erro || new Error('sem modelo Gemini');
  }
  const r = await fetch((process.env.IA_URL || 'https://api.openai.com/v1') + '/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (process.env.IA_CHAVE || '') },
    body: JSON.stringify({ model: process.env.IA_MODELO || 'gpt-4o-mini', messages: [{ role: 'system', content: sistema }, { role: 'user', content: prompt }], response_format: { type: 'json_object' } }),
  });
  if (!r.ok) throw new Error('IA ' + r.status + ': ' + (await r.text()).slice(0, 300));
  const j = await r.json();
  return j.choices?.[0]?.message?.content || '';
}
function extrairJSON(t) { return lerJSONTolerante(t); }   // v30: conserta defeitos pequenos em vez de descartar a resposta

// ---------- Voz em streaming compartilhado ----------
const ttsProvider = criarTTSProvider();
const filasVoz = new Map();
const sessoesVoz = new Map();
const vozUso = new Map();

const ESPECIES_VALIDAS = new Set(['humano', 'raposa', 'lobo', 'urso', 'coruja', 'gato', 'texugo', 'cervo', 'coelho', 'rato', 'corvo', 'dragao', 'ave', 'sapo', 'cavalo']);
/** Perfil de quem fala (o servidor escolhe a voz exata): sanitiza o que vem do navegador. */
function resolverPerfil(b) {
  const p = b?.perfil && typeof b.perfil === 'object' ? b.perfil : {};
  return {
    papel: p.papel === 'npc' ? 'npc' : 'narrador',
    nome: String(p.nome || '').slice(0, 40),
    genero: p.genero === 'f' || p.genero === 'm' ? p.genero : undefined,
    idade: ['crianca', 'jovem', 'adulto', 'idoso'].includes(p.idade) ? p.idade : 'adulto',
    especie: ESPECIES_VALIDAS.has(p.especie) ? p.especie : 'humano',
    tracos: (Array.isArray(p.tracos) ? p.tracos : []).slice(0, 3).map((t) => String(t).slice(0, 20)),
    humor: HUMORES_VALIDOS.includes(p.humor) ? p.humor : undefined,
    voz: NARRADORES_VALIDOS.includes(p.voz) ? p.voz : undefined,
    excluir: NARRADORES_VALIDOS.includes(p.excluir) ? p.excluir : undefined,
  };
}

function sessaoVoz(mesaId, sessionId, perfil) {
  const key = `${mesaId}\0${sessionId}`;
  const perfilKey = JSON.stringify(perfil);
  let state = sessoesVoz.get(key);
  if (!state) {
    state = { key, mesaId, sessionId, perfil, perfilKey, recebidas: new Set(), pendentes: 0, encerrada: false, finalizada: false, cancelada: false, corrente: null, seqAtivo: null, pularSeq: null };
    sessoesVoz.set(key, state);
  }
  if (state.perfilKey !== perfilKey) throw new Error('A voz desta sessão já foi definida.');
  return state;
}

function concluirSessaoVoz(state) {
  if (state.encerrada && state.pendentes === 0 && !state.finalizada) {
    state.finalizada = true;
    enviarSala(state.mesaId, 'voice', { type: 'end', sessionId: state.sessionId });
    const timer = setTimeout(() => sessoesVoz.delete(state.key), 30 * 60 * 1000);
    timer.unref?.();
  }
}

const extDe = (formato) => (formato === 'audio/wav' ? '.wav' : '.mp3');
function cacheVoz(text, voz, formato) {
  const id = crypto.createHash('sha256').update(`${voz.chave}\0${text}`).digest('hex');
  return path.join(PASTA_VOZ, id + extDe(formato));
}

function enfileirarFrase({ mesaId, sessionId, seq, text, perfil }) {
  const state = sessaoVoz(mesaId, sessionId, perfil);
  if (state.encerrada || state.cancelada || state.recebidas.has(seq)) return false;
  state.recebidas.add(seq);
  state.pendentes++;
  const fila = filasVoz.get(mesaId) || { itens: [], ativa: false };
  fila.itens.push({ state, seq, text });
  filasVoz.set(mesaId, fila);
  if (state.recebidas.size === 1) enviarSala(mesaId, 'voice', { type: 'session', sessionId });
  processarFilaVoz(mesaId, fila);
  return true;
}

async function emitirAudioCache(state, seq, buffer) {
  const tamanho = 8192;
  for (let i = 0; i < buffer.length; i += tamanho) {
    if (state.cancelada || state.pularSeq === seq) break;
    enviarSala(state.mesaId, 'voice', { type: 'chunk', sessionId: state.sessionId, seq, audio: buffer.subarray(i, i + tamanho).toString('base64') });
    await new Promise((resolve) => setImmediate(resolve));
  }
}

/** Toca uma frase com um provedor: usa o cache se existir; senão transmite o áudio e grava o cache. Devolve true se emitiu áudio. */
async function falarFrase(state, seq, text, voz, anunciar) {
  const mesaId = state.mesaId;
  const formato = ttsProvider.formato(voz);
  const cached = cacheVoz(text, voz, formato);
  if (fs.existsSync(cached)) { anunciar(formato); await emitirAudioCache(state, seq, fs.readFileSync(cached)); return true; }
  const partes = [];
  const iterator = ttsProvider.stream(text, voz)[Symbol.asyncIterator]();
  state.corrente = iterator;
  while (!state.cancelada && state.pularSeq !== seq) {
    const item = await iterator.next();
    if (item.done) break;
    if (state.cancelada || state.pularSeq === seq) break;
    const chunk = Buffer.from(item.value);
    if (!chunk.length) continue;
    if (!partes.length) anunciar(formato);
    partes.push(chunk);
    enviarSala(mesaId, 'voice', { type: 'chunk', sessionId: state.sessionId, seq, audio: chunk.toString('base64') });
  }
  if (state.cancelada || state.pularSeq === seq) await iterator.return?.();
  state.corrente = null;
  if (!state.cancelada && state.pularSeq !== seq && partes.length) {
    const tmp = cached + '.' + crypto.randomBytes(6).toString('hex') + '.tmp';
    fs.writeFileSync(tmp, Buffer.concat(partes));
    try { fs.renameSync(tmp, cached); } catch (e) { fs.rmSync(tmp, { force: true }); if (!fs.existsSync(cached)) throw e; }
  }
  return partes.length > 0;
}

async function processarFilaVoz(mesaId, fila) {
  if (fila.ativa) return;
  fila.ativa = true;
  while (fila.itens.length) {
    const { state, seq, text } = fila.itens.shift();
    if (state.cancelada) {
      state.pendentes = Math.max(0, state.pendentes - 1);
      concluirSessaoVoz(state);
      continue;
    }
    state.seqAtivo = seq;
    let anunciada = false;
    // O formato só é anunciado quando o primeiro áudio chega (o provedor pode cair para o Edge no meio do caminho).
    const anunciar = (formato) => { if (anunciada) return; anunciada = true; enviarSala(mesaId, 'voice', { type: 'phrase', sessionId: state.sessionId, seq, format: formato }); };
    try {
      const falado = prepararTextoVoz(text);
      if (!falado) throw new Error('texto vazio');
      const principal = obterTTSProviderId();
      try {
        const ok = await falarFrase(state, seq, falado, resolverVoz(state.perfil, principal), anunciar);
        if (!ok && !state.cancelada && state.pularSeq !== seq) throw Object.assign(new Error('O provedor de voz não retornou áudio.'), { tentarEdge: true });
      } catch (e) {
        if (!e.tentarEdge || anunciada || principal === 'edge' || state.cancelada || state.pularSeq === seq) throw e;
        await falarFrase(state, seq, falado, resolverVoz(state.perfil, 'edge'), anunciar);
      }
    } catch (e) {
      if (!state.cancelada && state.pularSeq !== seq) {
        console.error('[voz]', e.message);
        enviarSala(mesaId, 'voice', { type: 'error', sessionId: state.sessionId, seq, error: 'Não foi possível gerar o áudio desta fala.' });
      }
    } finally {
      state.corrente = null;
      state.seqAtivo = null;
      state.pularSeq = null;
      state.pendentes = Math.max(0, state.pendentes - 1);
      if (anunciada) enviarSala(mesaId, 'voice', { type: 'phrase-end', sessionId: state.sessionId, seq });
      concluirSessaoVoz(state);
    }
  }
  fila.ativa = false;
  if (!fila.itens.length) filasVoz.delete(mesaId);
}

function encerrarSessaoVoz(mesaId, sessionId) {
  const state = sessoesVoz.get(`${mesaId}\0${sessionId}`);
  if (!state) return;
  state.encerrada = true;
  concluirSessaoVoz(state);
}

function dividirFrases(text) {
  const frases = String(text).match(/[^.!?…]+(?:[.!?…]+["”’')\]]*|$)/gu) || [String(text)];
  const resultado = [];
  for (const frase of frases.map((x) => x.trim()).filter(Boolean)) {
    if (frase.length <= 600) { resultado.push(frase); continue; }
    let atual = '';
    for (const palavra of frase.split(/\s+/)) {
      if (atual && (atual + ' ' + palavra).length > 600) { resultado.push(atual); atual = ''; }
      atual += (atual ? ' ' : '') + palavra;
    }
    if (atual) resultado.push(atual);
  }
  return resultado;
}

function limitarUsoVoz(uid) {
  const agora = Date.now();
  const usos = (vozUso.get(uid) || []).filter((t) => agora - t < 60000);
  if (usos.length >= 80) return false;
  vozUso.set(uid, [...usos, agora]);
  return true;
}

function membroDaMesa(uid, mesaId) {
  const mesa = banco.get(`mesas/${mesaId}`);
  return Boolean(mesa && (mesa.jogadores?.[uid] || mesa.criador === uid));
}

function narracaoParcial(raw) {
  const chave = /"narracao"\s*:\s*"/g.exec(raw);
  if (!chave) return null;
  let i = chave.index + chave[0].length, out = '';
  while (i < raw.length) {
    const c = raw[i++];
    if (c === '"') return out;
    if (c !== '\\') { out += c; continue; }
    if (i >= raw.length) break;
    const esc = raw[i++];
    const simples = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
    if (Object.hasOwn(simples, esc)) { out += simples[esc]; continue; }
    if (esc === 'u' && /^[0-9a-f]{4}$/i.test(raw.slice(i, i + 4))) {
      out += String.fromCharCode(parseInt(raw.slice(i, i + 4), 16)); i += 4; continue;
    }
    break;
  }
  return out;
}

function extrairFrasesProntas(buffer, final = false) {
  const saida = [];
  let resto = buffer;
  const limite = /[.!?…]+["”’')\]]*\s+/u;
  let match;
  while ((match = limite.exec(resto))) {
    const parte = resto.slice(0, match.index + match[0].length).trim();
    if (parte) saida.push(parte);
    resto = resto.slice(match.index + match[0].length);
  }
  if (final && resto.trim()) saida.push(resto.trim());
  return { frases: saida, resto: final ? '' : resto };
}

async function chamarIAStream(prompt, onSentence) {
  const sistema = 'Você é o Mestre de um RPG. Responda SOMENTE com um objeto JSON válido, sem texto fora dele e sem blocos de código.';
  let response, leitorPronto = null, primeiroPedaco = null;
  if (IA === 'anthropic') {
    response = await fetch(process.env.IA_URL || 'https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.IA_CHAVE || '', 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: process.env.IA_MODELO || 'claude-sonnet-5-5', max_tokens: 2000, stream: true, system: sistema, messages: [{ role: 'user', content: prompt }] }),
      signal: AbortSignal.timeout(60000),
    });
  } else {
    const url = IA === 'pollinations' ? process.env.IA_URL || 'https://gen.pollinations.ai/v1/chat/completions' : (process.env.IA_URL || (IA === 'gemini' ? URL_GEMINI : 'https://api.openai.com/v1')).replace(/\/+$/, '') + '/chat/completions';
    const headers = { 'content-type': 'application/json' };
    if (process.env.IA_CHAVE) headers.authorization = 'Bearer ' + process.env.IA_CHAVE;
    const modelos = IA === 'gemini' ? modelosGemini() : [process.env.IA_MODELO || ''];
    for (let k = 0; k < modelos.length; k++) {
      const ultimo = k === modelos.length - 1, ctl = new AbortController();
      // Prazo até o primeiro pedaço de texto: quem demora perde a vez para o próximo modelo.
      let prazo = setTimeout(() => ctl.abort(), IA === 'gemini' ? (ultimo ? ESPERA_ULTIMO : ESPERA_PRIMEIRO) : 60000);
      try {
        leitorPronto = null; primeiroPedaco = null;
        response = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            ...(modelos[k] ? { model: modelos[k] } : {}),
            ...(IA === 'gemini' ? esforcoGemini(modelos[k]) : {}),
            messages: [{ role: 'system', content: sistema }, { role: 'user', content: prompt }],
            response_format: { type: 'json_object' },
            stream: true,
          }),
          signal: ctl.signal,
        });
        if (response.ok && IA === 'gemini' && response.body && response.headers.get('content-type')?.includes('text/event-stream')) {
          leitorPronto = response.body.getReader(); primeiroPedaco = await leitorPronto.read();
        }
        clearTimeout(prazo); prazo = setTimeout(() => ctl.abort(), 75000);   // teto da resposta inteira
        if (response.ok) { usoIA.ok++; usoIA.ultimo = modelos[k]; break; }
        if (ultimo) break;
        usoIA.trocas++; usoIA.ultimoErro = modelos[k] + ' ' + response.status; console.error('[ia-stream]', modelos[k], response.status);
      } catch (e) { clearTimeout(prazo); usoIA.ultimoErro = modelos[k] + ' ' + String(e.message).slice(0, 80); if (ultimo) { usoIA.falhas++; throw e; } usoIA.trocas++; console.error('[ia-stream]', modelos[k], e.message); }
    }
  }
  if (!response.ok) { usoIA.falhas++; throw new Error(`IA ${response.status}: ${(await response.text()).slice(0, 300)}`); }
  if (!response.body) throw new Error('A IA não disponibilizou um fluxo de resposta.');
  if (!response.headers.get('content-type')?.includes('text/event-stream')) {
    const data = await response.json();
    const text = IA === 'anthropic' ? (data.content || []).map((part) => part.text || '').join('') : data.choices?.[0]?.message?.content || '';
    const answer = extrairJSON(text);
    for (const sentence of dividirFrases(answer.narracao || '')) await onSentence(sentence);
    return answer;
  }

  const reader = leitorPronto || response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '', raw = '', narracao = '', frasePendente = '';
  const enviarTokens = async (delta) => {
    raw += delta;
    const completa = narracaoParcial(raw);
    if (completa === null || completa.length < narracao.length) return;
    frasePendente += completa.slice(narracao.length);
    narracao = completa;
    const prontas = extrairFrasesProntas(frasePendente);
    frasePendente = prontas.resto;
    for (const frase of prontas.frases) await onSentence(frase);
  };
  const tratarEvento = async (event) => {
    const data = event.split(/\r?\n/).filter((line) => line.startsWith('data:')).map((line) => line.slice(5).trimStart()).join('\n');
    if (!data || data === '[DONE]') return;
    const parsed = JSON.parse(data);
    const delta = IA === 'anthropic'
      ? parsed.type === 'content_block_delta' ? parsed.delta?.text || '' : ''
      : parsed.choices?.[0]?.delta?.content || '';
    if (delta) await enviarTokens(delta);
  };
  while (true) {
    const { value, done } = primeiroPedaco || await reader.read(); primeiroPedaco = null;
    buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
    let match;
    while ((match = /\r?\n\r?\n/.exec(buffer))) {
      const event = buffer.slice(0, match.index);
      buffer = buffer.slice(match.index + match[0].length);
      await tratarEvento(event);
    }
    if (done) break;
  }
  if (buffer.trim()) await tratarEvento(buffer);
  const restantes = extrairFrasesProntas(frasePendente, true);
  for (const frase of restantes.frases) await onSentence(frase);
  return extrairJSON(raw);
}

// ---------- HTTP ----------
/** O dia da jornada nunca diminui e o diário nunca perde páginas, mesmo se dois jogadores gravarem ao mesmo tempo ou um aparelho estiver com dados velhos. */
function protegerJornada(atual, dados, op) {
  const diaAt = Number(atual.dia) || 0;
  if ('dia' in dados ? (Number(dados.dia) || 0) < diaAt : op === 'set' && diaAt) dados.dia = atual.dia;
  const dAt = Array.isArray(atual.diario) ? atual.diario : [];
  if (!dAt.length || (op !== 'set' && !('diario' in dados))) return;
  const novo = Array.isArray(dados.diario) ? dados.diario : [], visto = new Set(novo.map((x) => `${x?.d}|${x?.t}`));
  const falta = dAt.filter((x) => !visto.has(`${x?.d}|${x?.t}`));
  if (falta.length) dados.diario = [...falta, ...novo].sort((x, y) => (Number(x?.d) || 0) - (Number(y?.d) || 0)).slice(-240);
}
const CAMINHO_OK = /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*$/;
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.json': 'application/json', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.webp': 'image/webp' };
const json = (res, cod, obj, extra = {}) => { res.writeHead(cod, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra }); res.end(JSON.stringify(obj)); };
function corpo(req, max = 400000) {
  return new Promise((ok, falha) => { let t = ''; req.on('data', (c) => { t += c; if (t.length > max) { falha(new Error('grande')); req.destroy(); } }); req.on('end', () => { try { ok(t ? JSON.parse(t) : {}); } catch (e) { falha(e); } }); });
}
const tentativas = new Map();

const srv = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  const seguro = req.headers['x-forwarded-proto'] === 'https' || process.env.HTTPS === '1';
  try {
    // --- Contas ---
    if (p === '/api/entrar' && req.method === 'POST') {
      const ip = req.socket.remoteAddress; const n = (tentativas.get(ip) || []).filter((t) => Date.now() - t < 60000);
      if (n.length > 10) return json(res, 429, { erro: 'Muitas tentativas. Espere um minuto.' });
      tentativas.set(ip, [...n, Date.now()]);
      const { nome = '', senha = '', codigo = '', modo = '', apelido = '' } = await corpo(req);
      const bruto = String(nome).trim(), sh = String(senha), ehEmail = bruto.includes('@');
      if (ehEmail && !E_MAIL.test(bruto)) return json(res, 400, { erro: 'Confira o e-mail: ele parece incompleto.' });
      const nm = ehEmail ? bruto.split('@')[0].slice(0, 30) : bruto.slice(0, 30), em = ehEmail ? normEmail(bruto) : '';
      if (nm.length < 2 || sh.length < 4) return json(res, 400, { erro: 'Nome com 2+ letras (ou um e-mail) e senha com 4+ caracteres.' });
      let id = ehEmail ? contaPorEmail(em) || idDe('mail:' + em) : idDe(nm);
      // Quem criou a conta com e-mail e apelido também entra pelo apelido, se ele for de uma conta só.
      if (!ehEmail && !contas[id]) { const iguais = Object.keys(contas).filter((i) => String(contas[i].nome || '').toLowerCase() === nm.toLowerCase()); if (iguais.length === 1) id = iguais[0]; }
      const apel = String(apelido).replace(/[<>]/g, '').trim().slice(0, 30);
      if (contas[id] && modo === 'criar') return json(res, 409, { erro: 'Já existe uma conta com este nome ou e-mail. Toque em "Já tenho conta".' });
      if (!contas[id] && modo === 'entrar') return json(res, 404, { erro: 'Não achei esta conta. Confira o que escreveu ou toque em "Criar nova conta".' });
      if (!contas[id]) {
        if (CODIGO && codigo !== CODIGO) return json(res, 403, { erro: 'Código de convite inválido.' });
        const sal = crypto.randomBytes(16).toString('hex');
        contas[id] = { nome: apel.length >= 2 ? apel : nm, sal, hash: hashSenha(sh, sal), criada: Date.now(), ...(em ? { email: em } : {}) }; gravar();
      } else if (!contas[id].hash) {
        return json(res, 401, { erro: 'Esta conta entra pelo botão do Google.' });
      } else if (!crypto.timingSafeEqual(Buffer.from(hashSenha(sh, contas[id].sal), 'hex'), Buffer.from(contas[id].hash, 'hex'))) {
        return json(res, 401, { erro: 'Senha incorreta para esta conta.' });
      }
      return json(res, 200, { id, nome: contas[id].nome }, novaSessao(id, seguro));
    }
    if (p === '/api/entrar/google' && req.method === 'POST') {
      if (!GOOGLE_CLIENT_ID) return json(res, 503, { erro: 'A entrada pelo Google não está configurada neste servidor.' });
      const ip = req.socket.remoteAddress; const n = (tentativas.get(ip) || []).filter((t) => Date.now() - t < 60000);
      if (n.length > 10) return json(res, 429, { erro: 'Muitas tentativas. Espere um minuto.' });
      tentativas.set(ip, [...n, Date.now()]);
      const { credential = '', codigo = '' } = await corpo(req, 8000);
      if (typeof credential !== 'string' || credential.length < 100 || credential.length > 4096) return json(res, 400, { erro: 'Resposta do Google incompleta.' });
      let inf = null;
      try { const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential), { signal: AbortSignal.timeout(8000) }); inf = r.ok ? await r.json() : null; }
      catch { return json(res, 502, { erro: 'Não foi possível falar com o Google agora. Entre com nome ou e-mail e senha.' }); }
      // O servidor confere com o Google que o token é para ESTE site, está no prazo e veio do emissor certo.
      if (!inf || inf.aud !== GOOGLE_CLIENT_ID || !['accounts.google.com', 'https://accounts.google.com'].includes(inf.iss) || !inf.sub || Number(inf.exp) * 1000 < Date.now()) return json(res, 401, { erro: 'O Google não confirmou esta entrada.' });
      let id = Object.keys(contas).find((i) => contas[i].google === inf.sub) || null;
      if (!id) {
        if (CODIGO && codigo !== CODIGO) return json(res, 403, { erro: 'Código de convite inválido.' });
        id = 'g_' + crypto.createHash('sha256').update(String(inf.sub)).digest('hex').slice(0, 16);
        const em = String(inf.email_verified) === 'true' ? normEmail(inf.email) : '';
        contas[id] = { nome: String(inf.given_name || inf.name || 'Aventureiro').replace(/[<>]/g, '').trim().slice(0, 30) || 'Aventureiro', google: String(inf.sub), criada: Date.now(), ...(em && !contaPorEmail(em) ? { email: em } : {}) };
        gravar();
      }
      return json(res, 200, { id, nome: contas[id].nome }, novaSessao(id, seguro));
    }
    if (p === '/api/sair' && req.method === 'POST') { sessoes.delete(cookie(req, 'cr_sessao')); gravarSessoes(); return json(res, 200, { ok: true }, { 'set-cookie': 'cr_sessao=; Path=/; Max-Age=0' }); }
    if (p === '/api/eu') { const id = usuario(req); return json(res, 200, id ? { id, nome: contas[id]?.nome, email: contas[id]?.email || '', google: Boolean(contas[id]?.google), dono: ehDono(id), guardado: GUARDA_DADOS, convite: Boolean(CODIGO), ia: IA, iaUso: usoIA, tts: obterTTSProviderId(), ttsVoice: obterVozNarrador(), musica: musicaInfo() } : { id: null, googleClientId: GOOGLE_CLIENT_ID, convite: Boolean(CODIGO), ia: IA, iaUso: usoIA, tts: obterTTSProviderId(), ttsVoice: obterVozNarrador() }); }

    if (p.startsWith('/api/')) {
      const uid = usuario(req);
      if (!uid) return json(res, 401, { erro: 'Entre na sua conta.' });
      if (p === '/api/conta' && req.method === 'POST') {   // v23: ligar ou tirar o e-mail da conta
        const { email } = await corpo(req, 2000); const em = normEmail(email);
        if (em && !E_MAIL.test(em)) return json(res, 400, { erro: 'Confira o e-mail: ele parece incompleto.' });
        const dono = contaPorEmail(em);
        if (em && dono && dono !== uid) return json(res, 409, { erro: 'Este e-mail já está em outra conta.' });
        if (em) contas[uid].email = em; else delete contas[uid].email;
        { const k = 'usuarios/' + uid; if (banco.has(k)) { banco.set(k, { ...banco.get(k), divino: ehDono(uid) }); enviarDoc(k, banco.get(k)); } }
        gravar(); return json(res, 200, { ok: true, email: contas[uid].email || '', dono: ehDono(uid) });
      }
      if (p === '/api/perfis') { const ids = (url.searchParams.get('ids') || '').split(',').slice(0, 50); return json(res, 200, Object.fromEntries(ids.map((i) => [i, { name: contas[i]?.nome || 'Aventureiro' }]))); }
      if (p === '/api/stream') {
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' });
        const c = { res, uid, presenca: {}, visto: Date.now() }; clientes.add(c);
        enviar('init', Object.fromEntries([...banco].filter(([k]) => podeVer(uid, k))), c); enviar('peers', { peers: pares() }, c);
        req.on('close', () => { clientes.delete(c); enviar('peers', { peers: pares() }); });
        return;
      }
      if (p === '/api/presenca' && req.method === 'POST') {
        const b = await corpo(req, 2000);
        for (const c of clientes) if (c.uid === uid) { c.presenca = { mesa: typeof b.mesa === 'string' ? b.mesa.slice(0, 60) : null }; c.visto = Date.now(); }
        enviar('peers', { peers: pares() }); return json(res, 200, { ok: true });
      }
      if (p === '/api/voz/speak' && req.method === 'POST') {
        const b = await corpo(req, 12000);
        const mesaId = String(b.mesaId || ''), sessionId = String(b.sessionId || ''), text = String(b.text || '').trim();
        if (!/^[A-Za-z0-9_-]{1,60}$/.test(mesaId) || !/^[A-Za-z0-9_-]{8,100}$/.test(sessionId) || !text || text.length > 6000) return json(res, 400, { erro: 'Pedido de voz inválido.' });
        if (!membroDaMesa(uid, mesaId)) return json(res, 403, { erro: 'Você não participa desta mesa.' });
        if (!limitarUsoVoz(uid)) return json(res, 429, { erro: 'Muitas falas em pouco tempo. Aguarde um instante.' });
        const perfil = resolverPerfil(b);
        try {
          const existente = sessoesVoz.get(`${mesaId}\0${sessionId}`);
          if (existente) {
            if (existente.perfilKey !== JSON.stringify(perfil)) return json(res, 409, { erro: 'A voz desta sessão já foi definida.' });
            return json(res, 200, { ok: true, reused: true });
          }
          const frases = dividirFrases(text);
          if (!frases.length || frases.length > 40) return json(res, 400, { erro: 'A fala excede o limite de frases.' });
          frases.forEach((frase, seq) => enfileirarFrase({ mesaId, sessionId, seq, text: frase, perfil }));
          encerrarSessaoVoz(mesaId, sessionId);
          return json(res, 202, { ok: true, reused: false });
        } catch (e) { console.error('[voz]', e.message); return json(res, 502, { erro: 'Não foi possível iniciar a voz.' }); }
      }
      if (p === '/api/voz/control' && req.method === 'POST') {
        const b = await corpo(req, 2000);
        const mesaId = String(b.mesaId || ''), sessionId = String(b.sessionId || ''), action = String(b.action || ''), requestedSeq = Number.isInteger(b.seq) && b.seq >= 0 ? b.seq : null;
        if (!/^[A-Za-z0-9_-]{1,60}$/.test(mesaId) || (action !== 'stop-table' && !/^[A-Za-z0-9_-]{8,100}$/.test(sessionId)) || !['skip', 'stop', 'stop-table'].includes(action)) return json(res, 400, { erro: 'Controle de voz inválido.' });
        if (!membroDaMesa(uid, mesaId)) return json(res, 403, { erro: 'Você não participa desta mesa.' });
        if (action === 'stop-table') {
          const estados = [...sessoesVoz.values()].filter((item) => item.mesaId === mesaId);
          const fila = filasVoz.get(mesaId);
          if (fila) {
            fila.itens = fila.itens.filter((item) => {
              if (!estados.includes(item.state)) return true;
              item.state.pendentes = Math.max(0, item.state.pendentes - 1);
              return false;
            });
          }
          for (const state of estados) {
            state.cancelada = true;
            state.encerrada = true;
            state.corrente?.return?.().catch(() => {});
            enviarSala(mesaId, 'voice', { type: 'control', sessionId: state.sessionId, action: 'stop' });
            concluirSessaoVoz(state);
          }
          return json(res, 200, { ok: true });
        }
        const state = sessoesVoz.get(`${mesaId}\0${sessionId}`);
        if (!state) return json(res, 404, { erro: 'A fala não está mais ativa.' });
        if (action === 'stop') {
          state.cancelada = true;
          state.encerrada = true;
          const fila = filasVoz.get(mesaId);
          if (fila) {
            const restantes = [];
            for (const item of fila.itens) {
              if (item.state === state) state.pendentes = Math.max(0, state.pendentes - 1);
              else restantes.push(item);
            }
            fila.itens = restantes;
          }
          state.corrente?.return?.().catch(() => {});
          concluirSessaoVoz(state);
        } else {
          if (requestedSeq !== null && state.seqAtivo === requestedSeq) {
            state.pularSeq = requestedSeq;
            state.corrente?.return?.().catch(() => {});
          }
        }
        enviarSala(mesaId, 'voice', { type: 'control', sessionId, action, seq: action === 'skip' ? requestedSeq ?? state.seqAtivo : state.seqAtivo });
        return json(res, 200, { ok: true });
      }
      if (p === '/api/mesa/codigo' && req.method === 'POST') {
        const n = (tentativasCodigo.get(uid) || []).filter((t) => Date.now() - t < 60000);
        if (n.length >= 12) return json(res, 429, { erro: 'Muitas tentativas. Espere um minuto.' });
        tentativasCodigo.set(uid, [...n, Date.now()]);
        const cod = String((await corpo(req, 2000)).codigo || '').trim().toUpperCase();
        if (!/^[A-Z0-9]{4,10}$/.test(cod)) return json(res, 400, { erro: 'Código inválido.' });
        let achada = null;
        for (const [k, v] of banco) if (/^mesas\/[^/]+$/.test(k) && String(v?.codigo || '').toUpperCase() === cod) { achada = k; break; }
        if (!achada) return json(res, 404, { erro: 'Nenhuma mesa com esse código.' });
        const mesa = banco.get(achada);
        if (mesa.privada && !podeVer(uid, achada)) {
          banco.set(achada, { ...mesa, convidados: { ...(mesa.convidados || {}), [uid]: true } }); gravar();
          enviarDoc(achada, banco.get(achada));
          for (const c of clientes) if (c.uid === uid) for (const [k, v] of banco) if (k.startsWith(achada + '/')) c.res.write(`event: doc\ndata: ${JSON.stringify({ caminho: k, dados: v })}\n\n`);
        }
        return json(res, 200, { id: achada.slice(6) });
      }
      if (p === '/api/db' && req.method === 'POST') {
        const { op, caminho, dados } = await corpo(req);
        const segs = String(caminho || '').split('/');
        if (!CAMINHO_OK.test(caminho || '') || segs.length % 2 !== 0 || segs.length > 8) return json(res, 400, { erro: 'caminho inválido' });
        if (!podeVer(uid, caminho)) return json(res, 403, { erro: 'Esta sala é privada.' });
        if (segs[0] === 'usuarios' && segs[1] !== uid) return json(res, 403, { erro: 'Só o dono altera este perfil.' });
        if (segs[0] === 'config' && !ehDono(uid)) return json(res, 403, { erro: 'Só o dono do site altera esta configuração.' });   // v23: perfil, tags e personagens salvos são de quem os criou
        const eraPrivada = segs.length === 2 && segs[0] === 'mesas' && Boolean(banco.get(caminho)?.privada);
        if (op === 'delete') { banco.delete(caminho); }
        else {
          if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return json(res, 400, { erro: 'dados inválidos' });
          if (JSON.stringify(dados).length > 250000) return json(res, 413, { erro: 'documento grande demais' });
          if (segs[0] === 'usuarios' && segs.length === 2) dados.divino = ehDono(uid);
          if (segs[0] === 'mesas' && segs.length === 2 && banco.has(caminho)) protegerJornada(banco.get(caminho), dados, op);   // a marca do dono vem sempre do servidor
          if (op === 'update') { if (!banco.has(caminho)) return json(res, 404, { erro: 'não existe', code: 'not_found' }); banco.set(caminho, { ...banco.get(caminho), ...dados }); }
          else if (op === 'set') banco.set(caminho, dados);
          else return json(res, 400, { erro: 'operação inválida' });
        }
        gravar();
        // Se a mesa virou privada agora, quem não pode mais ver recebe a remoção dela.
        if (segs.length === 2 && segs[0] === 'mesas' && banco.get(caminho)?.privada && !eraPrivada) { const txt = `event: doc\ndata: ${JSON.stringify({ caminho, dados: null })}\n\n`; for (const c of clientes) if (!podeVer(c.uid, caminho)) c.res.write(txt); }
        enviarDoc(caminho, banco.get(caminho) ?? null); return json(res, 200, { ok: true });
      }
      if (p === '/api/voz/amostra' && req.method === 'GET') {
        const id = url.searchParams.get('voz') || 'homem';
        if (!NARRADORES_VALIDOS.includes(id)) return json(res, 400, { erro: 'Narrador desconhecido.' });
        if (!limitarUsoVoz(uid)) return json(res, 429, { erro: 'Muitas amostras em pouco tempo. Aguarde um instante.' });
        try {
          const voz = resolverVoz({ papel: 'narrador', voz: id, humor: 'exploracao' }, obterTTSProviderId());
          const texto = 'Bem-vindos, aventureiros. A estrada é longa, a noite cai, e o destino do reino agora está em suas mãos.';
          const formato = ttsProvider.formato(voz), arq = cacheVoz(texto, voz, formato);
          let audio;
          if (fs.existsSync(arq)) audio = fs.readFileSync(arq);
          else {
            const partes = []; for await (const c of ttsProvider.stream(texto, voz)) partes.push(Buffer.from(c));
            if (!partes.length) throw new Error('sem áudio');
            audio = Buffer.concat(partes); fs.writeFileSync(arq, audio);
          }
          res.writeHead(200, { 'content-type': formato, 'cache-control': 'private, max-age=3600', 'content-length': audio.length });
          return res.end(audio);
        } catch (e) { console.error('[amostra]', e.message); return json(res, 502, { erro: 'Não foi possível gerar a amostra agora.' }); }
      }
      if (p === '/api/musica' && req.method === 'GET') return servirMusica(req, res, url, uid, json);
      if (p === '/api/retorno' && req.method === 'POST') {   // v22: sugestões e problemas
        const d = await corpo(req, 6000), texto = String(d?.texto || '').trim().slice(0, 2000), tipo = ['sugestao', 'problema', 'elogio'].includes(d?.tipo) ? d.tipo : 'sugestao';
        if (texto.length < 5) return json(res, 400, { erro: 'Mensagem curta demais.' });
        const agora = Date.now(), usos = (retornos.get(uid) || []).filter((t) => agora - t < 3600000);
        if (usos.length >= 5) return json(res, 429, { erro: 'Muitas mensagens. Tente mais tarde.' });
        usos.push(agora); retornos.set(uid, usos);
        const reg = { t: new Date(agora).toISOString(), uid, nome: contas[uid]?.nome || '', tipo, versao: String(d?.versao || '').slice(0, 10), mesa: String(d?.mesa || '').slice(0, 40), texto };
        let guardado = false; try { fs.mkdirSync(DADOS, { recursive: true }); fs.appendFileSync(path.join(DADOS, 'retornos.jsonl'), JSON.stringify(reg) + '\n'); guardado = true; } catch {}
        let enviado = false;
        if (RETORNO_URL) { try { const r = await fetch(RETORNO_URL, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', origin: RETORNO_ORIGEM, referer: RETORNO_ORIGEM + '/' }, body: JSON.stringify({ _subject: `Crônicas do Reino: ${tipo}`, _template: 'table', _captcha: 'false', tipo, jogador: reg.nome, versao: reg.versao, mesa: reg.mesa, mensagem: texto }), signal: AbortSignal.timeout(8000) }); const j = await r.json().catch(() => ({})); enviado = r.ok && String(j.success) !== 'false'; } catch {} }
        return json(res, 200, { ok: true, enviado, guardado, email: RETORNO_EMAIL });
      }
      if (p === '/api/trava' && req.method === 'POST') {
        const { caminho, ttlMs = 3000 } = await corpo(req, 2000);
        const t = travas.get(caminho);
        if (t && t.ate > Date.now() && t.uid !== uid) return json(res, 200, { acquired: false });
        travas.set(caminho, { uid, ate: Date.now() + Math.min(60000, Number(ttlMs) || 3000) }); return json(res, 200, { acquired: true });
      }
      if (p === '/api/mestre' && req.method === 'POST') {
        if (iaSemConfiguracao()) return json(res, 503, { code: 'not_granted', erro: erroConfiguracaoIA() });
        const dia = new Date().toISOString().slice(0, 10), k = uid + dia;
        if ((usoDia.get(k) || 0) >= LIMITE_DIA) return json(res, 429, { code: 'rate_limited', erro: 'Limite diário do Mestre atingido.' });
        const intervalo = IA === 'pollinations' && !process.env.IA_CHAVE ? 45000 : 2500;
        const agora = Date.now();
        if (agora - (ultimaChamada.get(uid) || 0) < intervalo || agora - ultimaChamadaGlobal < (IA === 'gemini' ? 500 : intervalo)) return json(res, 429, { code: 'rate_limited', erro: 'Calma, aventureiro. O Mestre gratuito precisa de alguns segundos.' });
        ultimaChamada.set(uid, agora); ultimaChamadaGlobal = agora; usoDia.set(k, (usoDia.get(k) || 0) + 1);
        const { prompt } = await corpo(req, 300000);
        try { const txt = await chamarIA(String(prompt || '').slice(0, 120000)); return json(res, 200, extrairJSON(txt)); }
        catch (e) { console.error('[mestre]', e.message); return json(res, 502, { code: 'invalid_json', erro: 'O Mestre não respondeu direito.' }); }
      }
      if (p === '/api/mestre/stream' && req.method === 'POST') {
        if (IA === 'local') return json(res, 409, { code: 'local_mestre', erro: 'A IA local não transmite tokens.' });
        if (iaSemConfiguracao()) return json(res, 503, { code: 'not_granted', erro: erroConfiguracaoIA() });
        const dia = new Date().toISOString().slice(0, 10), k = uid + dia;
        if ((usoDia.get(k) || 0) >= LIMITE_DIA) return json(res, 429, { code: 'rate_limited', erro: 'Limite diário do Mestre atingido.' });
        const intervalo = IA === 'pollinations' && !process.env.IA_CHAVE ? 45000 : 2500;
        const agora = Date.now();
        if (agora - (ultimaChamada.get(uid) || 0) < intervalo || agora - ultimaChamadaGlobal < (IA === 'gemini' ? 500 : intervalo)) return json(res, 429, { code: 'rate_limited', erro: 'Calma, aventureiro. O Mestre gratuito precisa de alguns segundos.' });
        const b = await corpo(req, 300000);
        const mesaId = String(b.mesaId || ''), sessionId = String(b.sessionId || '');
        if (!/^[A-Za-z0-9_-]{1,60}$/.test(mesaId) || !membroDaMesa(uid, mesaId)) return json(res, 403, { erro: 'Você não participa desta mesa.' });
        const voiceEnabled = b.voiceEnabled === true;
        let perfil = null;
        if (voiceEnabled) {
          if (!/^[A-Za-z0-9_-]{8,100}$/.test(sessionId)) return json(res, 400, { erro: 'Sessão de voz inválida.' });
          perfil = resolverPerfil(b);
          if (!limitarUsoVoz(uid)) return json(res, 429, { erro: 'Muitas falas em pouco tempo. Aguarde um instante.' });
        }
        ultimaChamada.set(uid, agora); ultimaChamadaGlobal = agora; usoDia.set(k, (usoDia.get(k) || 0) + 1);
        const prompt = String(b.prompt || '').slice(0, 120000);
        res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' });
        const event = (name, data) => res.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
        let seq = 0;
        try {
          const answer = await chamarIAStream(prompt, async (sentence) => {
            event('sentence', { text: sentence });
            if (voiceEnabled && seq < 40) enfileirarFrase({ mesaId, sessionId, seq: seq++, text: sentence, perfil });
          });
          if (!answer || typeof answer !== 'object' || !answer.narracao) throw new Error('sem JSON narrativo');
          if (voiceEnabled) encerrarSessaoVoz(mesaId, sessionId);
          event('complete', answer);
        } catch (e) {
          if (voiceEnabled) encerrarSessaoVoz(mesaId, sessionId);
          console.error('[mestre-stream]', e.message);
          event('error', { code: 'invalid_json', erro: 'O Mestre não conseguiu terminar a resposta.' });
        }
        return res.end();
      }
      return json(res, 404, { erro: 'não encontrado' });
    }

    // --- Arquivos ---
    let arq = p === '/' ? '/index.html' : p;
    const alvo = path.join(RAIZ, 'publico', path.normalize(arq).replace(/^(\.\.[/\\])+/, ''));
    if (!alvo.startsWith(path.join(RAIZ, 'publico')) || !fs.existsSync(alvo) || fs.statSync(alvo).isDirectory()) { res.writeHead(404); return res.end('Não encontrado'); }
    // ETag: o navegador revalida e, se nada mudou, recebe 304 sem baixar de novo. Texto vai comprimido (pesa muito menos no celular).
    const st = fs.statSync(alvo), etag = `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`, tipo = TIPOS[path.extname(alvo)] || 'application/octet-stream';
    const cab = { 'content-type': tipo, 'cache-control': 'no-cache', etag, vary: 'accept-encoding', 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin' };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, cab); return res.end(); }
    const aceita = String(req.headers['accept-encoding'] || ''), comprime = /^(text\/|application\/(javascript|json|manifest\+json)|image\/svg)/.test(tipo) && st.size > 1024 && st.size < 4e6;
    const enc = comprime && /\bbr\b/.test(aceita) ? 'br' : comprime && /\bgzip\b/.test(aceita) ? 'gzip' : null;
    if (enc) {
      const k = `${enc}|${alvo}|${etag}`; let buf = COMPRIMIDOS.get(k);
      if (!buf) { const cru = fs.readFileSync(alvo); buf = enc === 'br' ? zlib.brotliCompressSync(cru, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } }) : zlib.gzipSync(cru, { level: 6 }); if (COMPRIMIDOS.size > 200) COMPRIMIDOS.clear(); COMPRIMIDOS.set(k, buf); }
      res.writeHead(200, { ...cab, 'content-encoding': enc, 'content-length': buf.length }); return res.end(buf);
    }
    const faixa = /^audio\//.test(tipo) && /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ''));
    if (faixa && (faixa[1] || faixa[2])) {
      let ini = faixa[1] ? Number(faixa[1]) : Math.max(0, st.size - Number(faixa[2])), fim = faixa[1] && faixa[2] ? Math.min(Number(faixa[2]), st.size - 1) : st.size - 1;
      if (!(ini <= fim) || ini >= st.size) { res.writeHead(416, { 'content-range': `bytes */${st.size}` }); return res.end(); }
      res.writeHead(206, { ...cab, 'accept-ranges': 'bytes', 'content-range': `bytes ${ini}-${fim}/${st.size}`, 'content-length': fim - ini + 1 });
      return fs.createReadStream(alvo, { start: ini, end: fim }).pipe(res);
    }
    res.writeHead(200, { ...cab, ...(/^audio\//.test(tipo) ? { 'accept-ranges': 'bytes' } : {}), 'content-length': st.size });
    fs.createReadStream(alvo).pipe(res);
  } catch (e) {
    console.error(e); if (!res.headersSent) json(res, 500, { erro: 'erro interno' });
  }
});
srv.listen(PORTA, () => console.log(`Crônicas do Reino no ar: http://localhost:${PORTA}  (IA: ${IA}${iaSemConfiguracao() ? ', configure IA_CHAVE' : ''}; voz: ${obterTTSProviderId()})`));
