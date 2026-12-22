# Crônicas do Reino: site próprio

RPG de mesa online para 1 a 8 jogadores, com um Mestre de IA. Este pacote roda **fora do Claude**: tem login próprio, salva as mesas no servidor e pode usar um Mestre local ou uma API externa.

## O que tem aqui

| Arquivo | Para que serve |
|---|---|
| `server.mjs` / `tts.mjs` | Servidor e provedores de voz em streaming (Node 20+) |
| `publico/` | O jogo, o adaptador `plataforma.js`, o ícone e o manifesto de app |
| `package.json` | Dependência do Edge TTS e comandos do projeto |
| `.env.example` | Modelo das configurações (copie para `.env`) |
| `INICIAR-WINDOWS.bat` / `iniciar.sh` | Liga o site no seu computador |
| `Dockerfile` | Para hospedar em qualquer serviço que aceite Docker |
| `netlify.toml` / `netlify/functions/api.mjs` | Front-end no Netlify com proxy seguro para o backend Node |

## 1. Mestre de IA

O padrão neste pacote de configuração é Pollinations usando `openai/gpt-5.4-nano`, com streaming. O endpoint atual exige uma chave criada em [enter.pollinations.ai](https://enter.pollinations.ai/); configure-a em `IA_CHAVE`. O modelo e endpoint podem mudar conforme o catálogo do serviço. O Mestre local continua disponível com `IA_PROVEDOR=local`, sem streaming de tokens. Para outros provedores, configure `anthropic` ou `openai`.

Para usar outro provedor ou aumentar os limites:

- **Pollinations**: `IA_PROVEDOR=pollinations`, `IA_MODELO=openai/gpt-5.4-nano`, `IA_URL=https://gen.pollinations.ai/v1/chat/completions` e preencha `IA_CHAVE`.
- **Gemini (Google)**: crie a chave em aistudio.google.com e preencha só `IA_CHAVE` (o servidor reconhece chaves `AQ.` e `AIza` e usa `IA_PROVEDOR=gemini` sozinho). Modelos padrão: `gemini-3.1-flash-lite`, com `gemini-3.5-flash-lite` de reserva; troque em `IA_MODELO` (lista separada por vírgula).
- **Claude (Anthropic)**: crie a chave em console.anthropic.com e use `IA_PROVEDOR=anthropic`.
- **OpenAI ou serviço compatível**: use `IA_PROVEDOR=openai` e preencha `IA_CHAVE`; para outro serviço, também preencha `IA_URL`.

Use `LIMITE_DIARIO` para controlar quantas respostas cada jogador pode pedir por dia.

**Nunca** coloque a chave no navegador, num print ou num repositório público. Ela fica só no `.env` do servidor.

## 2. Narração por voz

O motor padrão é o Edge TTS, com a voz `pt-BR-AntonioNeural`. Com uma IA externa que transmite tokens, o texto é dividido em frases enquanto a resposta chega; o servidor transmite os pedaços de áudio para a mesa e os jogadores os reproduzem em fila. Pollinations atual exige chave e oferece modelos com limites/condições que podem mudar. NPCs recebem vozes próprias. Há controles para pular a fala atual e interromper a narração. No modo `IA_PROVEDOR=local`, o Mestre gera a resposta completa antes de iniciar a voz. A latência do serviço online da Microsoft varia com a rede e não permite garantir áudio em menos de um segundo.

O Edge TTS não precisa de chave, mas usa um serviço online da Microsoft: o texto narrado sai do seu servidor. Para trocar de motor, configure `TTS_PROVIDER=openai` ou `TTS_PROVIDER=elevenlabs` e coloque a chave correspondente somente no `.env` (`TTS_OPENAI_API_KEY` ou `TTS_ELEVENLABS_API_KEY`). O OpenAI TTS usa `TTS_NARRATOR_VOICE=alloy` por padrão; ElevenLabs precisa do ID de voz da sua conta em `TTS_NARRATOR_VOICE`.

O áudio já gerado é reutilizado a partir do cache `dados/voz-cache`. Mantenha essa pasta no volume persistente da hospedagem.

## 3. Rodar no seu computador

1. Instale o Node.js 20 ou mais novo (nodejs.org).
2. Opcional: copie `.env.example` para `.env`. O script do Windows instala a dependência de voz na primeira execução; em Mac/Linux, rode `npm install`.
3. **Windows:** dois cliques em `INICIAR-WINDOWS.bat`. **Mac ou Linux:** `./iniciar.sh`.
4. Abra http://localhost:8080. Quem estiver no mesmo Wi-Fi entra pelo IP do seu PC, por exemplo `http://192.168.0.10:8080`.

### Amigos em outra rede, com o site no seu PC

Instale o `cloudflared` (gratuito, da Cloudflare) e rode, com o site ligado:

```
cloudflared tunnel --url http://localhost:8080
```

Ele mostra um endereço `https://...trycloudflare.com`. Mande esse endereço aos amigos. Ele muda toda vez e só funciona com o seu PC ligado.

## 4. Publicar na internet (24 horas no ar)

O projeto usa o Netlify para servir o front-end estático e um serviço Node/Docker separado para a API. O Netlify encaminha `/api/*` ao backend; assim, login, SSE e voz continuam na mesma origem do navegador.

### Backend Node (Render, Railway ou similar)

- **Comando de início:** `node server.mjs`
- **Variáveis:** as mesmas do `.env` (`IA_PROVEDOR`, `IA_CHAVE`, `IA_MODELO`, `TTS_PROVIDER`, `TTS_NARRATOR_VOICE`, chaves TTS, `LIMITE_DIARIO`, `CODIGO_CONVITE`)
- **Disco persistente:** monte um volume e aponte `DADOS` para ele (exemplo: `DADOS=/dados`). Sem isso, contas e mesas se perdem quando o serviço reinicia.
- **HTTPS:** os serviços de hospedagem já dão. O login funciona melhor com https.

O `Dockerfile` já configura o servidor e respeita a variável de porta (`PORT`) fornecida pelo Railway. Configure o volume Railway no caminho `/dados` e defina `DADOS=/dados`. Como volumes Railway são montados como `root`, defina também `RAILWAY_RUN_UID=0` nas variáveis do serviço para permitir que o servidor grave os arquivos. Configure `IA_CHAVE` como segredo no host do backend (ou no `.env` local); nunca a publique no front-end. Mantenha uma cópia de `dados/` antes de migrar e não sobrescreva o banco remoto sem conferir o backup.

### Front-end Netlify

1. Conecte ao Netlify um repositório que contenha esta pasta; a configuração `netlify.toml` publica `publico/` e instala a função de proxy.
2. Em **Environment variables** do site Netlify, defina `BACKEND_URL` com a URL HTTPS pública do serviço Node (sem caminho `/api`).
3. Publique o site. As chamadas `/api/*`, incluindo o fluxo SSE, passam pela função e seguem ao backend.
4. Configure as chaves de IA e TTS no serviço Node, não no front-end Netlify.

O diretório `dados/` local não é enviado automaticamente. Para preservar as campanhas existentes, faça backup e migre seus arquivos para o volume persistente do backend por um meio seguro antes de apontar jogadores ao novo endereço. O arquivo `.env` não deve ser enviado ao GitHub.

Com uma VPS e Docker:

```
docker build -t cronicas .
docker run -d --name cronicas -p 8080:8080 -v cronicas-dados:/dados --env-file .env --restart unless-stopped cronicas
```

## 5. Como os jogadores entram

- Cada pessoa abre o site, escolhe um nome e uma senha. Se o nome for novo, a conta é criada na hora.
- Para só os seus convidados criarem conta, preencha `CODIGO_CONVITE` e passe o código para eles.
- No celular ou no PC, o navegador oferece **Instalar app** (no Chrome: menu ⋮ e depois "Instalar"), e o jogo ganha ícone e janela próprios.

## Segurança e cuidados

- Qualquer pessoa logada vê e pode jogar em todas as mesas do site, como numa taverna. Para grupos fechados, use `CODIGO_CONVITE`.
- As senhas são guardadas com hash (scrypt). As mesas ficam em `dados/banco.json`: faça cópia dessa pasta de vez em quando.
- Este servidor foi feito para grupos de amigos, até algumas dezenas de pessoas. Para abrir ao público em larga escala, vale trocar o arquivo por um banco de dados de verdade.

## Diferenças para a versão dentro do Claude

- A voz do Mestre é sintetizada no servidor e compartilhada pela mesa; o ditado usa o reconhecimento de fala do navegador (no Chrome funciona melhor).
- O Mestre usa a IA que você configurar, e não a sua conta Claude.
