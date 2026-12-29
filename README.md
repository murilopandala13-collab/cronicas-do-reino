# Crônicas do Reino

**[English](#english) · [Português](#português)**

Play online: https://cronicas-do-reinoo-production.up.railway.app

---

## English

**Crônicas do Reino** ("Chronicles of the Realm") is an online tabletop RPG for 1 to 8 players, played in the browser. An AI Game Master narrates the story, voices the NPCs and reacts to what the players write, while the rules (dice, combat, progression) run in plain JavaScript. The game is in Brazilian Portuguese.

### Features

- **AI Game Master** with a local rule-based engine as fallback, so the game still works without an AI key.
- **Multiplayer tables** in real time: open tables anyone can join, or private rooms by code or invite link (`?mesa=CODE`).
- **Persistent world state**: dead NPCs stay dead, choices change relationships and unlock different endings across three acts.
- **Characters**: six races, twelve classes, layered portraits, levels up to 75, inventory with item rarities.
- **Combat** with d20 rolls, enemy health bars and reaction choices.
- **Accounts** with saved characters, tags and achievements.
- **Narration and sound**: text-to-speech narrator, music by situation and sound effects.
- **Desktop and phone layouts.**

### Tech

Node.js 22 server with no framework (`server.mjs`), a single-page front end in `publico/`, real-time updates over Server-Sent Events and JSON files for storage. The only runtime dependency is `node-edge-tts`.

### Run locally

```bash
npm install
npm start        # http://localhost:8080
npm test         # or: node --test testes/
```

Configuration is optional and goes in a `.env` file (see `.env.example`). Set `IA_PROVEDOR` and `IA_CHAVE` to use an AI Game Master; without them the local engine narrates. Set `DADOS` to choose where accounts and tables are stored.

### Deploy

The included `Dockerfile` runs the server. Mount a persistent volume for the data folder, otherwise accounts and tables are lost on each deploy.

### Credits

**Original soundtrack** by Murilo ([@murilopandala13-collab](https://github.com/murilopandala13-collab)), made with Google Gemini: *Morning at the Stone Hearth*, *Sundial over Stone*, *March of the Quickened*, *Liturgy of the Fallen Sun*, *Before the Altar*, *Saffron and Stone*, *Salt Water Drift*, *Low Tide in the Thicket* and *Before the Blade Falls* (in `publico/musicas/`).

Third-party assets and fonts are listed in [CREDITS.md](CREDITS.md). More detail (in Portuguese) in [LEIA-ME.md](LEIA-ME.md).

---

## Português

**Crônicas do Reino** é um RPG de mesa online para 1 a 8 jogadores, jogado no navegador. Um Mestre com IA narra a história, dá voz aos NPCs e reage ao que os jogadores escrevem, enquanto as regras (dados, combate, progressão) rodam em JavaScript. O jogo é em português do Brasil.

### O que tem

- **Mestre com IA**, com um motor local por regras de reserva: o jogo funciona mesmo sem chave de IA.
- **Mesas multijogador** em tempo real: mesas abertas para qualquer pessoa, ou salas privadas por código ou link de convite (`?mesa=CÓDIGO`).
- **Mundo com memória**: NPC morto continua morto, escolhas mudam relações e levam a finais diferentes ao longo de três atos.
- **Personagens**: seis raças, doze classes, retratos em camadas, níveis até 75 e bolsa com raridade de itens.
- **Combate** com d20, barra de vida dos inimigos e escolha de reação.
- **Contas** com personagens salvos, tags e conquistas.
- **Narração e som**: narrador por voz sintetizada, música por situação e efeitos sonoros.
- **Telas para computador e celular.**

### Tecnologia

Servidor Node.js 22 sem framework (`server.mjs`), página única em `publico/`, atualizações em tempo real por Server-Sent Events e arquivos JSON como armazenamento. A única dependência em execução é `node-edge-tts`.

### Rodar no seu computador

```bash
npm install
npm start        # http://localhost:8080
npm test         # ou: node --test testes/
```

A configuração é opcional e fica num arquivo `.env` (veja `.env.example`). Defina `IA_PROVEDOR` e `IA_CHAVE` para usar o Mestre com IA; sem elas, o motor local narra. `DADOS` escolhe onde contas e mesas são guardadas.

### Publicar

O `Dockerfile` incluído sobe o servidor. Ligue um volume permanente à pasta de dados, senão contas e mesas se perdem a cada publicação.

### Créditos

**Trilha sonora original** de Murilo ([@murilopandala13-collab](https://github.com/murilopandala13-collab)), feita com o Google Gemini: *Morning at the Stone Hearth*, *Sundial over Stone*, *March of the Quickened*, *Liturgy of the Fallen Sun*, *Before the Altar*, *Saffron and Stone*, *Salt Water Drift*, *Low Tide in the Thicket* e *Before the Blade Falls* (em `publico/musicas/`).

Recursos e fontes de terceiros estão em [CREDITS.md](CREDITS.md). Mais detalhes em [LEIA-ME.md](LEIA-ME.md).
