import { EdgeTTS } from 'node-edge-tts';

export const obterTTSProviderId = () => (process.env.TTS_PROVIDER || process.env.TTS_PROVEDOR || 'edge').toLowerCase();
export const obterVozNarrador = () => process.env.TTS_NARRATOR_VOICE || process.env.TTS_VOZ_NARRADOR || (obterTTSProviderId() === 'openai' ? 'alloy' : obterTTSProviderId() === 'elevenlabs' ? '' : 'pt-BR-AntonioNeural');

export class TTSProvider {
  async *stream() {
    throw new Error('O provedor de voz não implementou streaming.');
  }
}

class EdgeTTSProvider extends TTSProvider {
  async *stream(text, voiceId) {
    const idioma = /^([a-z]{2}-[A-Z]{2})-/.exec(voiceId)?.[1] || 'pt-BR';
    const tts = new EdgeTTS({
      voice: voiceId,
      lang: idioma,
      outputFormat: 'audio-24khz-48kbitrate-mono-mp3',
      rate: '+8%',
      timeout: 20000,
    });
    for await (const chunk of tts.streamAudio(text)) {
      if (Buffer.isBuffer(chunk)) yield chunk;
    }
  }
}

class OpenAITTSProvider extends TTSProvider {
  async *stream(text, voiceId) {
    const key = process.env.TTS_OPENAI_API_KEY;
    if (!key) throw new Error('Configure TTS_OPENAI_API_KEY no .env.');
    const base = (process.env.TTS_OPENAI_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const response = await fetch(base + '/audio/speech', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: process.env.TTS_OPENAI_MODEL || 'gpt-4o-mini-tts',
        voice: voiceId || 'alloy',
        input: text,
        response_format: 'mp3',
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error(`OpenAI TTS ${response.status}: ${(await response.text()).slice(0, 200)}`);
    if (!response.body) throw new Error('OpenAI TTS não disponibilizou um fluxo de áudio.');
    for await (const chunk of response.body) yield Buffer.from(chunk);
  }
}

class ElevenLabsTTSProvider extends TTSProvider {
  async *stream(text, voiceId) {
    const key = process.env.TTS_ELEVENLABS_API_KEY;
    if (!key) throw new Error('Configure TTS_ELEVENLABS_API_KEY no .env.');
    if (!voiceId || !/^[A-Za-z0-9_-]{8,100}$/.test(voiceId)) throw new Error('voiceId inválido para ElevenLabs.');
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/stream?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({
        model_id: process.env.TTS_ELEVENLABS_MODEL || 'eleven_multilingual_v2',
        text,
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error(`ElevenLabs TTS ${response.status}: ${(await response.text()).slice(0, 200)}`);
    if (!response.body) throw new Error('ElevenLabs não disponibilizou um fluxo de áudio.');
    for await (const chunk of response.body) yield Buffer.from(chunk);
  }
}

export function criarTTSProvider() {
  const providerId = obterTTSProviderId();
  if (providerId === 'edge') return new EdgeTTSProvider();
  if (providerId === 'openai') return new OpenAITTSProvider();
  if (providerId === 'elevenlabs') return new ElevenLabsTTSProvider();
  throw new Error(`TTS_PROVEDOR desconhecido: ${providerId}`);
}
