// Narração por voz: vários provedores, elenco de vozes por NPC e interpretação por humor da cena.
//
// Provedores (TTS_PROVIDER): auto | edge | gemini | google | azure | elevenlabs | openai
//   auto  = usa o primeiro que tiver chave configurada (elevenlabs > gemini > google > azure > openai) e, sem chave, o Edge (grátis).
// Se o provedor escolhido falhar numa fala, o servidor tenta o Edge antes de desistir (TTS_FALLBACK=nao desliga).
import { EdgeTTS } from 'node-edge-tts';

const env = (...nomes) => { for (const n of nomes) if (process.env[n]) return process.env[n]; return ''; };
const hash = (s) => [...String(s || '')].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
const pick = (lista, semente) => lista[hash(semente) % lista.length];

// ---------- Escolha do provedor ----------
const TEM = {
  elevenlabs: () => Boolean(env('TTS_ELEVENLABS_API_KEY')),
  gemini: () => Boolean(env('TTS_GEMINI_API_KEY', 'GEMINI_API_KEY')),
  google: () => Boolean(env('TTS_GOOGLE_API_KEY')),
  azure: () => Boolean(env('TTS_AZURE_KEY')),
  openai: () => Boolean(env('TTS_OPENAI_API_KEY')),
  edge: () => true,
};
export function obterTTSProviderId() {
  const pedido = (env('TTS_PROVIDER', 'TTS_PROVEDOR') || 'edge').toLowerCase();
  if (pedido !== 'auto') return TEM[pedido] ? pedido : 'edge';
  return ['elevenlabs', 'gemini', 'google', 'azure', 'openai'].find((p) => TEM[p]()) || 'edge';
}

// ---------- Vozes de cada provedor ----------
// Edge: hoje só existem duas vozes pt-BR. A variedade vem de tom (pitch) e ritmo (rate) por personagem.
const EDGE = { f: 'pt-BR-FranciscaNeural', m: 'pt-BR-AntonioNeural' };
// Gemini TTS e Chirp 3 HD compartilham os nomes. Gênero confirmado pelo catálogo do Google Cloud.
const GEMINI = {
  f: ['Achernar', 'Aoede', 'Autonoe', 'Callirrhoe', 'Despina', 'Erinome', 'Gacrux', 'Kore', 'Laomedeia', 'Leda', 'Pulcherrima', 'Sulafat', 'Vindemiatrix', 'Zephyr'],
  m: ['Achird', 'Algenib', 'Algieba', 'Alnilam', 'Charon', 'Enceladus', 'Fenrir', 'Iapetus', 'Orus', 'Puck', 'Rasalgethi', 'Sadachbia', 'Sadaltager', 'Schedar', 'Umbriel', 'Zubenelgenubi'],
};
// Timbres para escolher por papel (nomes do catálogo acima).
const GEMINI_PAPEL = {
  narrador: ['Charon', 'Algieba', 'Rasalgethi', 'Schedar'],
  idoso_m: ['Algenib', 'Rasalgethi', 'Umbriel'], idoso_f: ['Gacrux', 'Vindemiatrix'],
  crianca_m: ['Puck', 'Sadachbia'], crianca_f: ['Leda', 'Zephyr'],
  grave: ['Algenib', 'Umbriel', 'Fenrir', 'Alnilam'], agudo: ['Puck', 'Zephyr', 'Laomedeia', 'Sadachbia'],
};
const AZURE = {
  f: ['Francisca', 'Brenda', 'Elza', 'Giovanna', 'Leila', 'Manuela', 'Thalita', 'Yara'],
  m: ['Antonio', 'Donato', 'Fabio', 'Humberto', 'Julio', 'Nicolau', 'Valerio'],
  crianca: ['Leticia'],
};
const OPENAI = { f: ['nova', 'shimmer', 'coral', 'sage', 'marin'], m: ['onyx', 'echo', 'ash', 'fable', 'cedar', 'verse', 'ballad'], narrador: ['onyx', 'fable', 'cedar'] };
const OPENAI_VOZES = new Set([...OPENAI.f, ...OPENAI.m, 'alloy']);

// ---------- Elenco de narradores ----------
// Narrador padrão (homem/mulher) + vozes de PERSONAGEM (arquétipos de fantasia, sem imitar nenhuma pessoa real).
// Quando um personagem é escolhido como narrador, ele sai do elenco dos NPCs (perfil.excluir).
export const ELENCO_NARRADOR = {
  homem: { nome: 'Narrador', desc: 'Voz masculina clássica de audiolivro', genero: 'm', gemini: 'Charon', rate: -4, pitch: -3, dica: 'narrador de audiolivro de RPG, voz masculina' },
  mulher: { nome: 'Narradora', desc: 'Voz feminina clássica de audiolivro', genero: 'f', gemini: 'Aoede', rate: -4, pitch: -1, dica: 'narradora de audiolivro de RPG, voz feminina' },
  mago_anciao: { nome: 'O Mago Ancião', desc: 'Sábio, rouco e pausado, como um velho mago', genero: 'm', gemini: 'Algenib', rate: -14, pitch: -9, dica: 'mago ancião, voz rouca e sábia, fala pausada e misteriosa' },
  rei_epico: { nome: 'O Rei Épico', desc: 'Grave, solene e grandioso', genero: 'm', gemini: 'Rasalgethi', rate: -8, pitch: -12, dica: 'rei lendário, voz grave, solene e grandiosa' },
  cavaleiro_heroi: { nome: 'O Cavaleiro Herói', desc: 'Firme, corajoso e inspirador', genero: 'm', gemini: 'Fenrir', rate: 0, pitch: -4, dica: 'cavaleiro heroico, voz firme, corajosa e inspiradora' },
  bardo_brincalhao: { nome: 'O Bardo Brincalhão', desc: 'Animado, caloroso e cheio de graça', genero: 'm', gemini: 'Puck', rate: 8, pitch: 4, dica: 'bardo de taverna, voz alegre, teatral e brincalhona' },
  vilao_sombrio: { nome: 'O Senhor Sombrio', desc: 'Baixo, lento e ameaçador', genero: 'm', gemini: 'Umbriel', rate: -12, pitch: -16, dica: 'vilão sombrio, voz baixa, lenta e ameaçadora' },
  feiticeira_sombria: { nome: 'A Feiticeira Sombria', desc: 'Sussurrada, sedutora e misteriosa', genero: 'f', gemini: 'Gacrux', rate: -10, pitch: -6, dica: 'feiticeira sombria, voz suave, sussurrada e misteriosa' },
  rainha_elfa: { nome: 'A Rainha Élfica', desc: 'Etérea, elegante e serena', genero: 'f', gemini: 'Vindemiatrix', rate: -6, pitch: 2, dica: 'rainha élfica, voz etérea, elegante e serena' },
  heroina_aventureira: { nome: 'A Heroína Aventureira', desc: 'Vibrante, decidida e cheia de energia', genero: 'f', gemini: 'Zephyr', rate: 6, pitch: 3, dica: 'heroína aventureira, voz vibrante e decidida' },
  sabia_ancia: { nome: 'A Sábia Anciã', desc: 'Acolhedora, lenta e cheia de memórias', genero: 'f', gemini: 'Leda', rate: -14, pitch: -6, dica: 'anciã sábia, voz acolhedora e lenta, de quem viu muitas eras' },
};
export const NARRADORES_VALIDOS = Object.keys(ELENCO_NARRADOR);
export const listarNarradores = () => Object.entries(ELENCO_NARRADOR).map(([id, v]) => ({ id, nome: v.nome, desc: v.desc, genero: v.genero, personagem: id !== 'homem' && id !== 'mulher' }));

// ---------- Interpretação ----------
// Humor da cena (o mesmo vocabulário de "clima" do Mestre) -> ritmo/tom/volume e uma direção de atuação em texto.
const HUMORES = {
  aventura: { rate: 6, pitch: 3, vol: 0, dica: 'animado, de aventura, ritmo vivo' },
  exploracao: { rate: 0, pitch: 0, vol: 0, dica: 'curioso, aberto, com leve encantamento' },
  tensao: { rate: -8, pitch: -4, vol: -5, dica: 'tenso, contido, suspense crescente' },
  desconfianca: { rate: -6, pitch: -3, vol: -5, dica: 'desconfiado, cauteloso, falando baixo' },
  tristeza: { rate: -14, pitch: -7, vol: -12, dica: 'triste, melancólico, voz pesada e lenta' },
  escolha: { rate: -4, pitch: 0, vol: 0, dica: 'sério, deixando a decisão no ar' },
  misterio: { rate: -10, pitch: -5, vol: -8, dica: 'misterioso, quase sussurrado' },
  combate: { rate: 12, pitch: 3, vol: 6, dica: 'intenso, urgente, ofegante' },
  boss: { rate: 2, pitch: -8, vol: 8, dica: 'épico, grave, ameaçador' },
  vitoria: { rate: 4, pitch: 5, vol: 3, dica: 'triunfante, orgulhoso' },
  calmo: { rate: -6, pitch: -1, vol: -4, dica: 'calmo, acolhedor, sem pressa' },
  taverna: { rate: 5, pitch: 2, vol: 2, dica: 'caloroso, brincalhão, de taverna' },
  romance: { rate: -8, pitch: 0, vol: -8, dica: 'terno, suave' },
  terror: { rate: -12, pitch: -9, vol: -8, dica: 'sombrio, assustador, voz trêmula' },
  comedia: { rate: 7, pitch: 6, vol: 2, dica: 'cômico, expressivo, tom de desenho animado' },
  epico: { rate: -2, pitch: -4, vol: 6, dica: 'épico, solene, grandioso' },
  viagem: { rate: 2, pitch: 0, vol: 0, dica: 'fluido, em movimento' },
  furtivo: { rate: -8, pitch: -3, vol: -14, dica: 'sussurrando, em segredo' },
};
// Criaturas: o tom muda o "tamanho" da voz.
const ESPECIE = {
  rato: { pitch: 26, rate: 12, agudo: true }, coelho: { pitch: 20, rate: 10, agudo: true }, ave: { pitch: 22, rate: 8, agudo: true },
  gato: { pitch: 8, rate: 0 }, raposa: { pitch: 10, rate: 6 }, sapo: { pitch: -16, rate: -6, grave: true }, cervo: { pitch: 2, rate: -4 },
  coruja: { pitch: -6, rate: -10 }, corvo: { pitch: -12, rate: -2, grave: true }, lobo: { pitch: -16, rate: -2, grave: true },
  texugo: { pitch: -12, rate: -4, grave: true }, urso: { pitch: -24, rate: -10, grave: true }, cavalo: { pitch: -8, rate: 2 },
  dragao: { pitch: -30, rate: -14, grave: true },
};
const clampN = (n, a, b) => Math.max(a, Math.min(b, Math.round(n)));
const pct = (n) => `${n >= 0 ? '+' : ''}${n}%`;

/**
 * Elenco de vozes: transforma o perfil de quem fala (papel, nome, espécie, gênero, idade, traços) na voz exata do provedor.
 * É determinístico: o mesmo NPC sempre tem a mesma voz.
 */
export function resolverVoz(perfil = {}, provedor = obterTTSProviderId()) {
  const papel = perfil.papel === 'npc' ? 'npc' : 'narrador';
  const esc = papel === 'narrador' && ELENCO_NARRADOR[perfil.voz] ? ELENCO_NARRADOR[perfil.voz] : null;
  if (esc) perfil = { ...perfil, genero: esc.genero };
  const excl = papel === 'npc' && ELENCO_NARRADOR[perfil.excluir] ? ELENCO_NARRADOR[perfil.excluir] : null;
  const nome = String(perfil.nome || (papel === 'narrador' ? 'narrador' : 'npc')).slice(0, 60);
  const genero = perfil.genero === 'f' || perfil.genero === 'm' ? perfil.genero : (hash(nome) % 2 ? 'f' : 'm');
  const idade = ['crianca', 'jovem', 'adulto', 'idoso'].includes(perfil.idade) ? perfil.idade : 'adulto';
  const esp = ESPECIE[perfil.especie] || null;
  const humor = HUMORES[perfil.humor] ? perfil.humor : (papel === 'narrador' ? 'exploracao' : 'calmo');
  const H = HUMORES[humor];
  const tracos = (Array.isArray(perfil.tracos) ? perfil.tracos : []).map((t) => String(t).toLowerCase());
  const mod = { rate: 0, pitch: 0 };
  if (papel === 'narrador') { mod.rate = esc ? esc.rate : -4; mod.pitch = esc ? esc.pitch : -3; }
  if (idade === 'crianca') { mod.pitch += 22; mod.rate += 6; }
  if (idade === 'idoso') { mod.pitch -= 7; mod.rate -= 12; }
  if (esp) { mod.pitch += esp.pitch; mod.rate += esp.rate; }
  if (tracos.some((t) => /nervos|medros|t[ií]mid|assustad/.test(t))) { mod.rate += 5; mod.pitch += 4; }
  if (tracos.some((t) => /solene|orgulh|nobre|frio|calcul/.test(t))) { mod.rate -= 6; mod.pitch -= 3; }
  if (tracos.some((t) => /brincalh|bem-humor|anim|curios|sonhad/.test(t))) { mod.rate += 5; mod.pitch += 3; }
  // Variação individual para que dois NPCs do mesmo tipo não soem idênticos.
  const ind = papel === 'npc' ? { pitch: (hash(nome + 'p') % 9) - 4, rate: (hash(nome + 'r') % 7) - 3 } : { pitch: 0, rate: 0 };
  const rate = clampN(mod.rate + ind.rate + H.rate, -40, 40);
  const pitchT = clampN(mod.pitch + ind.pitch + H.pitch, -40, 40);
  const vol = clampN(H.vol, -30, 20);
  const direcao = [papel === 'narrador' ? (esc ? esc.dica : 'narrador de audiolivro de RPG') : `${perfil.especie && perfil.especie !== 'humano' ? 'criatura (' + perfil.especie + ')' : 'personagem'} chamado ${nome}`,
    idade === 'crianca' ? 'voz infantil' : idade === 'idoso' ? 'voz idosa e cansada' : '', tracos.slice(0, 2).join(' e '), H.dica].filter(Boolean).join(', ');
  const base = { papel, nome, genero, idade, humor, provedor, rate, pitch: pitchT, vol, direcao };

  if (provedor === 'gemini' || provedor === 'google') {
    const cat = papel === 'narrador' ? GEMINI_PAPEL.narrador
      : idade === 'idoso' ? GEMINI_PAPEL['idoso_' + genero]
        : idade === 'crianca' ? GEMINI_PAPEL['crianca_' + genero]
          : esp?.grave ? GEMINI_PAPEL.grave.filter((v) => GEMINI[genero].includes(v) || genero === 'n').concat(GEMINI_PAPEL.grave)
            : esp?.agudo ? GEMINI_PAPEL.agudo : GEMINI[genero];
    const configurado = env('TTS_NARRATOR_VOICE', 'TTS_VOZ_NARRADOR');
    let voz = papel === 'narrador' && esc ? esc.gemini : papel === 'narrador' && GEMINI.f.concat(GEMINI.m).includes(configurado) ? configurado : pick(cat, nome);
    if (excl && voz === excl.gemini) voz = pick(GEMINI[genero].filter((v) => v !== excl.gemini), nome);
    return { ...base, id: voz, chave: `${provedor}|${voz}|${humor}|${rate}|${pitchT}|${vol}|${perfil.especie || ''}|${idade}` };
  }
  if (provedor === 'azure') {
    const lista = idade === 'crianca' ? AZURE.crianca : AZURE[genero];
    const configurado = env('TTS_NARRATOR_VOICE', 'TTS_VOZ_NARRADOR');
    const voz = papel === 'narrador' && /^pt-BR-[A-Za-z]+Neural$/.test(configurado) ? configurado.slice(6, -6) : papel === 'narrador' ? 'Antonio' : pick(lista, nome);
    return { ...base, id: voz, chave: `azure|${voz}|${rate}|${pitchT}|${vol}` };
  }
  if (provedor === 'openai') {
    const configurado = env('TTS_NARRATOR_VOICE', 'TTS_VOZ_NARRADOR');
    const voz = papel === 'narrador' ? (esc ? (esc.genero === 'f' ? 'sage' : 'onyx') : OPENAI_VOZES.has(configurado) ? configurado : pick(OPENAI.narrador, 'n')) : pick(OPENAI[genero], nome);
    return { ...base, id: voz, chave: `openai|${voz}|${humor}|${rate}|${perfil.especie || ''}|${idade}|${nome}` };
  }
  if (provedor === 'elevenlabs') {
    // Mapa opcional de vozes da conta: TTS_ELEVENLABS_VOICES={"narrador":"id","f":["id"],"m":["id"],"crianca":"id","idoso":"id"}
    let mapa = {}; try { mapa = JSON.parse(env('TTS_ELEVENLABS_VOICES') || '{}'); } catch {}
    const um = (v, s) => (Array.isArray(v) ? pick(v, s) : v);
    const padrao = env('TTS_NARRATOR_VOICE', 'TTS_VOZ_NARRADOR');
    const voz = papel === 'narrador' ? (um(mapa.narrador, 'n') || padrao)
      : (idade === 'crianca' && um(mapa.crianca, nome)) || (idade === 'idoso' && um(mapa['idoso_' + genero] || mapa.idoso, nome)) || um(mapa[genero], nome) || padrao;
    return { ...base, id: voz, chave: `eleven|${voz}|${humor}|${rate}|${nome}` };
  }
  // Edge: duas vozes de base e muita variação de tom.
  const voz = EDGE[genero];
  if (excl && excl.genero === genero && Math.abs(pitchT - clampN(excl.pitch + H.pitch, -40, 40)) < 6) base.pitch = clampN(pitchT + 8, -40, 40);
  const pitchE = base.pitch;
  return { ...base, id: voz, chave: `edge|${voz}|${rate}|${pitchE}|${vol}` };
}

export const HUMORES_VALIDOS = Object.keys(HUMORES);
export const obterVozNarrador = () => resolverVoz({ papel: 'narrador' }).id;

/** Descrição do que o servidor oferece (vai para /api/eu). */
export const descreverTTS = () => ({ provider: obterTTSProviderId(), narratorVoice: obterVozNarrador() });

// ---------- Texto para fala ----------
export function prepararTextoVoz(texto) {
  return String(texto || '')
    .replace(/[*_#`~>]+/g, '')
    .replace(/\u2026|\.{3,}/g, ', ')
    .replace(/\bSr\./g, 'Senhor').replace(/\bSra\./g, 'Senhora').replace(/\bDr\./g, 'Doutor').replace(/\bDra\./g, 'Doutora')
    .replace(/\s+—\s+/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// ---------- Utilidades de áudio ----------
function pcmParaWav(pcm, taxa = 24000, canais = 1) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(canais, 22); h.writeUInt32LE(taxa, 24); h.writeUInt32LE(taxa * canais * 2, 28);
  h.writeUInt16LE(canais * 2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
async function* corpoEmPedacos(response, nome) {
  if (!response.ok) throw new Error(`${nome} ${response.status}: ${(await response.text()).slice(0, 200)}`);
  if (!response.body) throw new Error(`${nome} não disponibilizou áudio.`);
  for await (const chunk of response.body) yield Buffer.from(chunk);
}
const ssmlEsc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));

// ---------- Provedores ----------
export class TTSProvider {
  formato() { return 'audio/mpeg'; }
  async *stream() { throw new Error('O provedor de voz não implementou streaming.'); }
}

class EdgeTTSProvider extends TTSProvider {
  async *stream(text, voz) {
    const tts = new EdgeTTS({
      voice: voz.id, lang: 'pt-BR', outputFormat: 'audio-24khz-48kbitrate-mono-mp3',
      rate: pct(voz.rate), pitch: pct(voz.pitch), volume: pct(voz.vol), timeout: 20000,
    });
    for await (const chunk of tts.streamAudio(text)) if (Buffer.isBuffer(chunk)) yield chunk;
  }
}

class GeminiTTSProvider extends TTSProvider {
  formato() { return 'audio/wav'; }
  async *stream(text, voz) {
    const key = env('TTS_GEMINI_API_KEY', 'GEMINI_API_KEY');
    const modelo = env('TTS_GEMINI_MODEL') || 'gemini-3.8-flash-tts';
    const base = (env('TTS_GEMINI_URL') || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
    const estilo = `${voz.direcao}. Fale em português do Brasil.`;
    const headers = { 'x-goog-api-key': key, 'content-type': 'application/json' };
    const modo = (env('TTS_GEMINI_API') || 'interactions').toLowerCase();
    let dados = null, ultimoErro = '';
    if (modo !== 'generate') {
      const r = await fetch(`${base}/interactions`, {
        method: 'POST', headers, signal: AbortSignal.timeout(45000),
        body: JSON.stringify({
          model: modelo,
          input: [{ type: 'user_input', content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style: estilo }] }] }],
          response_format: { type: 'audio' },
          generation_config: { speech_config: [{ voice: voz.id }] },
        }),
      });
      if (r.ok) dados = await r.json(); else ultimoErro = `interactions ${r.status}: ${(await r.text()).slice(0, 200)}`;
    }
    if (!dados) {
      // Formato clássico (generateContent), usado por modelos *-tts anteriores.
      const r = await fetch(`${base}/models/${encodeURIComponent(env('TTS_GEMINI_MODEL_CLASSICO') || 'gemini-2.5-flash-preview-tts')}:generateContent`, {
        method: 'POST', headers, signal: AbortSignal.timeout(45000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Diga com a seguinte direção (${estilo}): ${text}` }] }],
          generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voz.id } } } },
        }),
      });
      if (!r.ok) throw new Error(`Gemini TTS: ${ultimoErro || ''} | generateContent ${r.status}: ${(await r.text()).slice(0, 200)}`);
      dados = await r.json();
    }
    // A resposta traz o áudio em base64, em lugares diferentes conforme a versão da API.
    let b64 = null, mime = '';
    const achar = (o) => {
      if (!o || b64) return;
      if (typeof o !== 'object') return;
      if (typeof o.data === 'string' && o.data.length > 400 && (!o.mime_type && !o.mimeType || /audio/i.test(o.mime_type || o.mimeType))) { b64 = o.data; mime = o.mime_type || o.mimeType || ''; return; }
      if (o.inlineData?.data) { b64 = o.inlineData.data; mime = o.inlineData.mimeType || ''; return; }
      for (const v of Object.values(o)) achar(v);
    };
    achar(dados);
    if (!b64) throw new Error('Gemini TTS não retornou áudio.');
    const bruto = Buffer.from(b64, 'base64');
    if (/wav|wave/i.test(mime) || bruto.subarray(0, 4).toString() === 'RIFF') yield bruto;
    else yield pcmParaWav(bruto, Number(/rate=(\d+)/.exec(mime)?.[1]) || 24000);
  }
}

class GoogleTTSProvider extends TTSProvider {
  async *stream(text, voz) {
    const r = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
      method: 'POST', headers: { 'X-Goog-Api-Key': env('TTS_GOOGLE_API_KEY'), 'content-type': 'application/json' }, signal: AbortSignal.timeout(30000),
      body: JSON.stringify({ input: { text }, voice: { languageCode: 'pt-BR', name: `pt-BR-Chirp3-HD-${voz.id}` }, audioConfig: { audioEncoding: 'MP3', speakingRate: Math.max(0.5, Math.min(1.6, 1 + voz.rate / 100)) } }),
    });
    if (!r.ok) throw new Error(`Google TTS ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const j = await r.json();
    if (!j.audioContent) throw new Error('Google TTS não retornou áudio.');
    yield Buffer.from(j.audioContent, 'base64');
  }
}

class AzureTTSProvider extends TTSProvider {
  async *stream(text, voz) {
    const regiao = env('TTS_AZURE_REGION') || 'brazilsouth';
    const ssml = `<speak version="1.0" xml:lang="pt-BR"><voice name="pt-BR-${voz.id}Neural"><prosody rate="${pct(voz.rate)}" pitch="${pct(voz.pitch)}" volume="${pct(voz.vol)}">${ssmlEsc(text)}</prosody></voice></speak>`;
    const r = await fetch(`https://${regiao}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST', signal: AbortSignal.timeout(30000),
      headers: { 'Ocp-Apim-Subscription-Key': env('TTS_AZURE_KEY'), 'content-type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-24khz-96kbitrate-mono-mp3', 'User-Agent': 'cronicas-do-reino' },
      body: ssml,
    });
    yield* corpoEmPedacos(r, 'Azure TTS');
  }
}

class OpenAITTSProvider extends TTSProvider {
  async *stream(text, voz) {
    const key = env('TTS_OPENAI_API_KEY');
    const base = (env('TTS_OPENAI_URL') || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const r = await fetch(base + '/audio/speech', {
      method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, signal: AbortSignal.timeout(30000),
      body: JSON.stringify({ model: env('TTS_OPENAI_MODEL') || 'gpt-4o-mini-tts', voice: voz.id, input: text, instructions: `Fale em português do Brasil, com sotaque brasileiro natural. Atue: ${voz.direcao}.`, response_format: 'mp3' }),
    });
    yield* corpoEmPedacos(r, 'OpenAI TTS');
  }
}

class ElevenLabsTTSProvider extends TTSProvider {
  async *stream(text, voz) {
    const key = env('TTS_ELEVENLABS_API_KEY');
    if (!voz.id || !/^[A-Za-z0-9_-]{8,100}$/.test(voz.id)) throw new Error('Defina TTS_NARRATOR_VOICE (ou TTS_ELEVENLABS_VOICES) com IDs de voz da sua conta ElevenLabs.');
    const intensa = ['combate', 'boss', 'comedia', 'vitoria', 'terror'].includes(voz.humor);
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voz.id)}/stream?output_format=mp3_44100_128`, {
      method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json' }, signal: AbortSignal.timeout(30000),
      body: JSON.stringify({
        model_id: env('TTS_ELEVENLABS_MODEL') || 'eleven_multilingual_v2', text,
        voice_settings: { stability: intensa ? 0.3 : 0.5, similarity_boost: 0.75, style: intensa ? 0.5 : 0.2, use_speaker_boost: true, speed: Math.max(0.7, Math.min(1.2, 1 + voz.rate / 100)) },
      }),
    });
    yield* corpoEmPedacos(r, 'ElevenLabs TTS');
  }
}

const PROVEDORES = { edge: EdgeTTSProvider, gemini: GeminiTTSProvider, google: GoogleTTSProvider, azure: AzureTTSProvider, openai: OpenAITTSProvider, elevenlabs: ElevenLabsTTSProvider };
const instancias = {};
export const provedorPorId = (id) => (instancias[id] ||= new (PROVEDORES[id] || EdgeTTSProvider)());

/** Fala com o provedor escolhido; se ele falhar, tenta o Edge (grátis) com uma voz equivalente. */
export function criarTTSProvider() {
  const principal = obterTTSProviderId();
  return {
    principal,
    formato: (voz) => provedorPorId(voz?.provedor || principal).formato(),
    async *stream(text, voz) {
      const alvo = voz?.provedor || principal;
      let saiu = false;
      try {
        for await (const chunk of provedorPorId(alvo).stream(text, voz)) { saiu = true; yield chunk; }
        if (saiu) return;
        throw new Error('sem áudio');
      } catch (e) {
        if (saiu || alvo === 'edge' || /^(nao|não|0|false)$/i.test(env('TTS_FALLBACK'))) throw e;
        console.warn(`[voz] ${alvo} falhou (${e.message}); usando o Edge.`);
        throw Object.assign(e, { tentarEdge: true });
      }
    },
  };
}
