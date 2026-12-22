// Trilha sonora gerada por IA (opcional). Sem chave, o jogo usa o sintetizador do navegador (grátis).
//
// Como funciona: o navegador pede GET /api/musica?humor=combate&mundo=reino.
//   1. Se existir um arquivo seu em publico/musica/<humor>-<mundo>.mp3 (ou <humor>.mp3), ele é usado (opção 100% grátis).
//   2. Senão, se já foi gerada antes, serve do cache (dados/musica-cache).
//   3. Senão, se houver chave (MUSICA_PROVIDER), gera UMA vez em segundo plano (responde 202) e guarda para sempre.
//   4. Sem nada disso, responde 404 e o navegador continua com a música sintetizada.
// A geração é paga pelo provedor: o custo é limitado por MUSICA_LIMITE_DIA (padrão 30 faixas por dia no total).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const env = (...nomes) => { for (const n of nomes) if (process.env[n]) return process.env[n]; return ''; };
const pastaCache = () => { const d = path.join(path.resolve(RAIZ, process.env.DADOS || 'dados'), 'musica-cache'); fs.mkdirSync(d, { recursive: true }); return d; };
const pastaPropria = () => path.join(RAIZ, 'publico', 'musica');

export const HUMORES = ['aventura', 'exploracao', 'tensao', 'desconfianca', 'tristeza', 'escolha', 'misterio', 'combate', 'boss', 'vitoria', 'calmo', 'taverna', 'romance', 'terror', 'comedia', 'epico', 'viagem', 'furtivo', 'lobby'];
export const MUNDOS = ['reino', 'mar', 'conto', 'espaco', 'herois', 'misterio', 'piratas', 'livre'];

// Descrições em inglês (os modelos de música respondem melhor).
const HUMOR_PROMPT = {
  aventura: 'cheerful adventurous theme, upbeat tempo, bright major key, memorable melody, lively rhythm, sense of journey',
  exploracao: 'gentle exploration music, curious and wondrous, light plucked strings and soft flute, open and airy, moderate tempo',
  tensao: 'slow building suspense, low strings tremolo, ticking pulse, rising tension, uneasy, minimal melody',
  desconfianca: 'sparse pizzicato strings and muted woodwinds, uncertain, suspicious mood, playful dissonance, quiet and creeping',
  tristeza: 'melancholic sad theme, slow solo piano and warm cellos, minor key, tender and mournful, emotional',
  escolha: 'suspenseful decision moment, pulsing low drone, expectant, unresolved harmony, slow heartbeat percussion, contemplative',
  misterio: 'mysterious ambient, celesta and soft bells, eerie pads, wandering harp, dreamlike and curious',
  combate: 'intense battle music, driving war drums, aggressive staccato strings, brass stabs, fast tempo, urgent',
  boss: 'epic boss battle, massive choir, heavy percussion, deep brass, dramatic and menacing, powerful climax',
  vitoria: 'triumphant victory fanfare, bright brass and strings, joyful celebration, resolving to a warm calm ending',
  calmo: 'peaceful campfire music, soft acoustic guitar or lute, gentle and warm, slow tempo, restful',
  taverna: 'lively medieval tavern folk music, fiddle, lute, hand drums, danceable, jolly, swing feel',
  romance: 'tender romantic theme, soft strings and harp, warm and intimate, slow waltz feel',
  terror: 'dark horror ambience, dissonant drones, distant whispers, scraping textures, unsettling, very slow',
  comedia: 'quirky comedic music, pizzicato, bassoon and tuba, bouncy staccato, cartoon mischief, playful',
  epico: 'heroic cinematic orchestral theme, soaring strings, french horns, timpani, grand and inspiring',
  viagem: 'traveling road music, steady marching rhythm, acoustic strings, hopeful, rolling landscapes, medium tempo',
  furtivo: 'stealth music, light tiptoeing rhythm, plucked strings, soft percussion, quiet and syncopated, tense but playful',
  lobby: 'welcoming fantasy tavern menu theme, warm lute and flute, inviting, calm and cozy, gentle',
};
const MUNDO_PROMPT = {
  reino: 'medieval fantasy kingdom, lute, flute, harp, orchestral strings',
  mar: 'undersea cartoon comedy, accordion, marimba, bubbly cheerful textures',
  conto: 'fairy tale animated film style, music box, celesta, lush strings, magical sparkle',
  espaco: 'space opera, warm analog synth pads, arpeggios, cinematic sub bass',
  herois: 'superhero adventure, heroic brass, snare drum, modern orchestral with electric guitar accents',
  misterio: 'retro 1980s mystery, analog synthesizers, dry piano, low clarinet, small-town suspense',
  piratas: 'pirate sea shanty adventure, fiddle, accordion, tambourine, swashbuckling',
  livre: 'fantasy adventure',
};
export function promptMusica(humor, mundo) {
  return `${HUMOR_PROMPT[humor] || HUMOR_PROMPT.exploracao}. ${MUNDO_PROMPT[mundo] || ''}. Instrumental, no vocals, seamless loop, video game soundtrack, high quality.`;
}

// ---------- Provedores ----------
export function provedorMusica() {
  const p = (env('MUSICA_PROVIDER') || 'auto').toLowerCase();
  if (['nenhum', 'none', 'nao', 'não', '0'].includes(p)) return null;
  const elevenlabs = Boolean(env('MUSICA_ELEVENLABS_API_KEY', 'TTS_ELEVENLABS_API_KEY'));
  const stability = Boolean(env('MUSICA_STABILITY_API_KEY'));
  if (p === 'elevenlabs') return elevenlabs ? 'elevenlabs' : null;
  if (p === 'stability') return stability ? 'stability' : null;
  return stability ? 'stability' : elevenlabs ? 'elevenlabs' : null;   // auto: o mais barato por faixa primeiro
}
const duracaoSeg = () => Math.max(30, Math.min(180, Number(env('MUSICA_DURACAO')) || 90));

async function gerarElevenLabs(prompt) {
  const r = await fetch('https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128', {
    method: 'POST', signal: AbortSignal.timeout(280000),
    headers: { 'xi-api-key': env('MUSICA_ELEVENLABS_API_KEY', 'TTS_ELEVENLABS_API_KEY'), 'content-type': 'application/json' },
    body: JSON.stringify({ prompt, music_length_ms: duracaoSeg() * 1000, model_id: env('MUSICA_ELEVENLABS_MODEL') || 'music_v2_5', force_instrumental: true }),
  });
  if (!r.ok) throw new Error(`ElevenLabs Music ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return Buffer.from(await r.arrayBuffer());
}
async function gerarStability(prompt) {
  const f = new FormData();
  f.set('prompt', prompt); f.set('model', env('MUSICA_STABILITY_MODEL') || 'stable-audio-2.5'); f.set('duration', String(Math.min(190, duracaoSeg()))); f.set('output_format', 'mp3');
  const r = await fetch('https://api.stability.ai/v2beta/audio/stable-audio-2/text-to-audio', {
    method: 'POST', body: f, signal: AbortSignal.timeout(280000),
    headers: { authorization: 'Bearer ' + env('MUSICA_STABILITY_API_KEY'), accept: 'audio/*' },
  });
  if (!r.ok) throw new Error(`Stable Audio ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return Buffer.from(await r.arrayBuffer());
}

// ---------- Estado ----------
const gerando = new Map();   // chave -> Promise
const falhou = new Map();    // chave -> até quando não tentar de novo
let contagemDia = { dia: '', n: 0 };
const chaveDe = (humor, mundo) => `${humor}-${porMundo() ? mundo : 'geral'}`;
const porMundo = () => /^(1|sim|true|s)$/i.test(env('MUSICA_POR_MUNDO'));
const limiteDia = () => Number(env('MUSICA_LIMITE_DIA')) || 30;

function arquivoPronto(humor, mundo) {
  const nomes = [`${humor}-${mundo}`, humor];
  for (const base of nomes) for (const ext of ['.mp3', '.ogg', '.wav', '.m4a']) { const f = path.join(pastaPropria(), base + ext); if (fs.existsSync(f)) return { arquivo: f, ext, origem: 'arquivo' }; }
  const c = path.join(pastaCache(), chaveDe(humor, mundo) + '.mp3');
  if (fs.existsSync(c)) return { arquivo: c, ext: '.mp3', origem: 'gerada' };
  return null;
}

export function musicaInfo() {
  const prop = fs.existsSync(pastaPropria()) ? fs.readdirSync(pastaPropria()).filter((n) => /\.(mp3|ogg|wav|m4a)$/i.test(n)).length : 0;
  const provedor = provedorMusica();
  return { provedor, arquivos: prop, ativa: Boolean(provedor || prop) };
}

/** Pede a geração de uma faixa (idempotente). Retorna a Promise em andamento ou null se não puder gerar agora. */
export function pedirGeracao(humor, mundo) {
  const chave = chaveDe(humor, mundo), provedor = provedorMusica();
  if (!provedor) return null;
  if (gerando.has(chave)) return gerando.get(chave);
  if ((falhou.get(chave) || 0) > Date.now()) return null;
  const dia = new Date().toISOString().slice(0, 10);
  if (contagemDia.dia !== dia) contagemDia = { dia, n: 0 };
  if (contagemDia.n >= limiteDia()) return null;
  contagemDia.n++;
  const p = (async () => {
    try {
      const prompt = promptMusica(humor, porMundo() ? mundo : 'livre');
      const audio = provedor === 'stability' ? await gerarStability(prompt) : await gerarElevenLabs(prompt);
      if (audio.length < 20000) throw new Error('áudio pequeno demais');
      const destino = path.join(pastaCache(), chave + '.mp3'), tmp = destino + '.' + crypto.randomBytes(4).toString('hex') + '.tmp';
      fs.writeFileSync(tmp, audio); fs.renameSync(tmp, destino);
      console.log(`[musica] gerada: ${chave} (${(audio.length / 1024).toFixed(0)} KB, ${provedor})`);
    } catch (e) {
      console.error('[musica]', chave, e.message);
      falhou.set(chave, Date.now() + 10 * 60 * 1000);
      contagemDia.n = Math.max(0, contagemDia.n - 1);
    } finally { gerando.delete(chave); }
  })();
  gerando.set(chave, p);
  return p;
}

const TIPOS = { '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4' };
export function servirMusica(req, res, url, uid, json) {
  const humor = String(url.searchParams.get('humor') || ''), mundo = MUNDOS.includes(url.searchParams.get('mundo')) ? url.searchParams.get('mundo') : 'livre';
  if (!HUMORES.includes(humor)) return json(res, 400, { erro: 'humor inválido' });
  const pronta = arquivoPronto(humor, mundo);
  if (pronta) {
    const tamanho = fs.statSync(pronta.arquivo).size, range = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    const cab = { 'content-type': TIPOS[pronta.ext], 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=86400', 'x-origem': pronta.origem };
    if (range) {
      const ini = range[1] ? Number(range[1]) : 0, fim = range[2] ? Math.min(Number(range[2]), tamanho - 1) : tamanho - 1;
      if (ini > fim || ini >= tamanho) { res.writeHead(416, { 'content-range': `bytes */${tamanho}` }); return res.end(); }
      res.writeHead(206, { ...cab, 'content-range': `bytes ${ini}-${fim}/${tamanho}`, 'content-length': fim - ini + 1 });
      return fs.createReadStream(pronta.arquivo, { start: ini, end: fim }).pipe(res);
    }
    res.writeHead(200, { ...cab, 'content-length': tamanho });
    return fs.createReadStream(pronta.arquivo).pipe(res);
  }
  if (!provedorMusica()) return json(res, 404, { erro: 'sem música externa configurada' });
  const g = pedirGeracao(humor, mundo);
  if (!g) return json(res, 404, { erro: 'não foi possível gerar agora' });
  return json(res, 202, { gerando: true, tentarEmSeg: 25 });
}
