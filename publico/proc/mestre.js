/* Arquivo 8/8: o Mestre. Monta a resposta completa (mesmo JSON da IA + clima + proc). API: MestreProc.responder(entrada), MestreProc.dicas(entrada). */
(function (G) {
  'use strict';
  const MP = (G.MestreProc = G.MestreProc || {});
  const N = MP.nucleo, MU = MP.mundos, INT = MP.intencao, NPC = MP.npc, COM = MP.combate, MAN = MP.manejo, ENR = MP.enredo;
  const clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));

  const JEITOS = { proverbios: 'fala por provérbios', formal: 'formal e cerimonioso', giria: 'descontraído, com o falar do povo da sua terra', gagueira: 'nervoso, gagueja', rimas: 'fala em rimas', curto: 'seco, de frases curtas', bicho: 'fala com sons de bicho', nautico: 'fala com termos de marujo', tecnico: 'literal, com jargão técnico', bordao: 'tem um bordão', normal: 'calmo e observador' };
  const REGIAO_CENA = { vila: 'vila', castelo: 'castelo', floresta: 'floresta', pinheiral: 'acampamento', mina: 'caverna', neve: 'montanha', vulcao: 'montanha', deserto: 'ruinas', pantano: 'pantano', porto: 'mar', ilhas: 'mar' };
  const REG_CENA = { taverna: 'vila', vila: 'vila', floresta: 'floresta', estrada: 'castelo', ruinas: 'floresta', caverna: 'mina', pantano: 'pantano', cidade: 'castelo', santuario: 'floresta', mar: 'porto', montanha: 'neve', acampamento: 'pinheiral', castelo: 'castelo' };
  const REG_VIZ = { vila: ['castelo', 'porto', 'pantano', 'deserto', 'floresta'], castelo: ['vila', 'mina', 'neve', 'pinheiral', 'floresta', 'vulcao'], floresta: ['castelo', 'neve', 'pantano', 'vila'], pinheiral: ['vulcao', 'castelo', 'deserto'], mina: ['castelo', 'vulcao', 'neve'], neve: ['mina', 'castelo', 'floresta'], vulcao: ['mina', 'pinheiral', 'castelo'], deserto: ['pinheiral', 'vila', 'ilhas'], pantano: ['vila', 'floresta'], porto: ['vila', 'ilhas'], ilhas: ['porto', 'deserto'] };
  const REG_PALAVRA = [[/gel[oa]|neve|nevad|invern|glacia|frio/i, 'neve'], [/vulc|lava|drag[aã]o|cinza|brasa/i, 'vulcao'], [/desert|areia|duna|pir[âa]mide|o[áa]sis/i, 'deserto'], [/p[âa]ntan|brejo|charco|cripta|lodo/i, 'pantano'], [/ilha|arquip|alto.mar|mar aberto/i, 'ilhas'], [/porto|cais|farol|navio|praia|doca/i, 'porto'], [/mina|gruta|cavern|colina/i, 'mina'], [/castel|pal[áa]cio|trono|fortaleza|muralha/i, 'castelo'], [/pinh/i, 'pinheiral'], [/torre|mago|ru[íi]na|bosque|florest|mata\b/i, 'floresta'], [/vila|aldeia|tavern|pra[çc]a|mercad|estalagem/i, 'vila']];
  const ARQ_PAPEL = [[/guarda|sentinela|soldad|capit|cavaleir|oficial|policial|marujo|contramestre|seguran/i, 'guerreiro'], [/ladr|contraband|batedor|grumete|gatun/i, 'ladino'], [/diplomat|mercador|comerci|dono|estalaj|prefeito|conselheir|assessor|vendedor/i, 'diplomata'], [/eruditos?|bibliotec|professor|cientist|cart[óo]graf|estudante|doutor/i, 'erudito'], [/ca[çc]ador|guia|rastread|mensageir/i, 'cacador'], [/mago|bruxo|m[íi]stic|monge|feiticeir|sacerdot|guardi/i, 'mistico'], [/curandeir|m[ée]dic|boticár/i, 'curandeiro'], [/bardo|poeta|artista|repórter/i, 'bardo'], [/engenheir|mec[âa]nic|inventor|ferreir|rob[ôo]|piloto/i, 'inventor']];
  const ESP_FERA = ['raposa', 'lobo', 'urso', 'coruja', 'gato', 'texugo', 'coelho', 'cervo', 'tigre', 'rato', 'dragao'];
  const SKILL_ARQ = { guerreiro: 'Armas pesadas', barbaro: 'Armas pesadas', ladino: 'Armas leves', cacador: 'Pontaria', mistico: 'Magia ofensiva', monge: 'Briga', bardo: 'Armas leves', diplomata: 'Armas leves', erudito: 'Armas leves', curandeiro: 'Defesa', inventor: 'Pontaria', aprendiz: 'Briga' };

  // ---------- Entrada ----------
  function classificaGatilho(g) {
    g = String(g || '');
    if (/^\s*\[ABERTURA DA SAGA/.test(g)) return 'abertura_saga';
    if (/^\s*\[ABERTURA/.test(g)) return 'abertura';
    if (/^\s*\[CONTINUAR/.test(g)) return 'continuar';
    if (/^\s*\[RODADA/.test(g)) return 'rodada';
    if (/^\s*\[AÇÃO COM RESULTADO|^\s*\[ACAO COM RESULTADO/.test(g)) return 'acao';
    if (/^\s*\[RESULTADO OFICIAL DO TESTE/.test(g)) return 'teste';
    if (/^\s*\[TESTE EM GRUPO/.test(g)) return 'teste_grupo';
    return 'livre';
  }
  function grauCod(s) { s = N.norm(s || ''); if (/critic/.test(s) && /sucesso/.test(s)) return 'cs'; if (/critic/.test(s) && /falha/.test(s)) return 'cf'; if (/sucesso/.test(s)) return 's'; if (/falha/.test(s)) return 'f'; return null; }
  function prepararEntrada(entrada) {
    entrada = entrada || {};
    const mesa = Object.assign({ nome: '', premissa: '', tom: '', local: '', cena: '', npcs: {}, inimigos: [], aliados: [], missoes: [], mapa: [], jogadores: {}, objetivo: {}, turnos: 0 }, entrada.mesa || {});
    if (!mesa.npcs || typeof mesa.npcs !== 'object') mesa.npcs = {};
    for (const k of ['inimigos', 'aliados', 'missoes', 'mapa']) if (!Array.isArray(mesa[k])) mesa[k] = [];
    const chars = (Array.isArray(entrada.chars) ? entrada.chars : []).filter((c) => c && c.uid).map((c) => Object.assign({ nome: 'Viajante', vida: 10, vidaMax: 10, nivel: 1, moedas: 0, inventario: [], condicoes: [] }, c));
    if (!chars.length) chars.push({ uid: 'u0', nome: 'Viajante', vida: 10, vidaMax: 10, nivel: 1, moedas: 0, inventario: [], condicoes: [] });
    const msgs = Array.isArray(entrada.msgs) ? entrada.msgs : [];
    const mk = (entrada.mundo && entrada.mundo.chave) || mesa.mundo;
    const mundoKey = MU.MUNDOS[mk] ? mk : 'livre';
    const W = MU.MUNDOS[mundoKey];
    const gatilho = String(entrada.gatilho || '');
    const gat = classificaGatilho(gatilho);
    let ult = -1; for (let i = msgs.length - 1; i >= 0; i--) if (msgs[i].autor === 'mestre') { ult = i; break; }
    let pend = msgs.filter((m, i) => m.autor === 'jogador' && (m.respondida === false || (m.respondida === undefined && i > ult)));
    if (!pend.length && entrada.ultima) pend = [entrada.ultima];
    if (!pend.length && gat !== 'abertura' && gat !== 'abertura_saga' && gat !== 'continuar') { const u = [...msgs].reverse().find((m) => m.autor === 'jogador'); if (u) pend = [u]; }
    const porUid = Object.fromEntries(chars.map((c) => [c.uid, c]));
    const acoes = pend.map((m) => ({ char: porUid[m.uid] || chars.find((c) => c.nome === m.nome) || chars[0], texto: String(m.texto || ''), fala: Boolean(m.fala), passou: Boolean(m.passou), rol: m.rol || null, grau: grauCod(m.rol && m.rol.grau) || (m.passou ? null : 's') })).filter((a) => a.texto || a.passou);
    if (gat === 'rodada' || gat === 'acao') { const ug = grauCod((/Resultado: (Sucesso crítico|Sucesso|Falha crítica|Falha)/.exec(gatilho) || [])[1]); if (ug && acoes[0] && !acoes[0].rol) acoes[0].grau = ug; }
    let teste = null;
    if (gat === 'teste') { const m = /RESULTADO OFICIAL DO TESTE[^\]]*\]\s*([^:]+?) tentou: (.*?)\. ([^,]+), [^:]+: (Sucesso crítico|Sucesso|Falha crítica|Falha)/.exec(gatilho); teste = { nome: m ? m[1] : '', motivo: m ? m[2] : '', pericia: m ? m[3] : '', grau: grauCod(m ? m[4] : 'Falha') }; teste.char = chars.find((c) => c.nome === teste.nome) || chars[0]; }
    let tgrupo = null;
    if (gat === 'teste_grupo') tgrupo = { ok: /Resultado do GRUPO: SUCESSO/.test(gatilho) };
    const cenaTipo = N.CENAS.includes(mesa.cena) ? mesa.cena : (W.cenas && N.CENAS.includes(W.cenas[0]) ? W.cenas[0] : 'estrada');
    return { mesa, chars, msgs, gatilho, gat, acoes, teste, tgrupo, mundoKey, W, cenaTipo, semente: entrada.semente == null ? 'cr' : entrada.semente, regioes: entrada.regioes || null, agora: entrada.agora || 0 };
  }

  // ---------- Estado ----------
  function novoProc(E) { return { v: 1, t: 0, mundo: E.mundoKey, npcs: {}, conv: null, arc: null, cena: null, ini: {}, atq: {}, hora: 1, tens: 3, rec: [], sugAnt: [], foco: 0, lugares: [], h: {}, fr: [], farsas: [], fatosL: [], nomesNovos: 0, novosNpcs: [], ultAtq: null, tickT: 0, livro: 1 }; }
  function carregarProc(E) {
    let P = clone(E.mesa.proc);
    if (!P || P.v !== 1 || P.mundo !== E.mundoKey) P = novoProc(E);
    P.nomesNovos = 0; P.novosNpcs = []; P.lugares = P.lugares || []; P.npcs = P.npcs || {}; P.rec = P.rec || []; P.sugAnt = P.sugAnt || []; P.ini = P.ini || {}; P.atq = P.atq || {}; P.farsas = P.farsas || []; P.fatosL = P.fatosL || []; P.h = P.h || {}; P.fr = P.fr || [];
    return P;
  }
  const chaveNpc = (nome) => N.norm(nome).replace(/[^a-z0-9]+/g, '-').slice(0, 24);
  function mapaJeito(txt) {
    const t = N.norm(txt || '');
    if (/proverb/.test(t)) return 'proverbios'; if (/formal|cerimon/.test(t)) return 'formal'; if (/giria|descontra|brincalh/.test(t)) return 'giria'; if (/gag|nervos|trem/.test(t)) return 'gagueira'; if (/rima/.test(t)) return 'rimas'; if (/seco|curto|poucas|lacon/.test(t)) return 'curto'; if (/bicho|som de/.test(t)) return 'bicho'; if (/nautic|marujo/.test(t)) return 'nautico'; if (/tecnic|jargao|literal/.test(t)) return 'tecnico'; if (/bordao/.test(t)) return 'bordao';
    return 'normal';
  }
  function sincronizar(R, E, P, W) {
    for (const [k, n] of Object.entries(E.mesa.npcs || {})) {
      if (!n || !n.nome) continue;
      let alvo = Object.values(P.npcs).find((x) => N.norm(x.nome) === N.norm(n.nome));
      if (!alvo) {
        const rr = N.criarR('stub:' + n.nome, { h: {}, fr: [] });
        const tr = []; const t = N.norm([n.jeito, n.papel].join(' '));
        if (/brincalh/.test(t)) tr.push('brincalhao'); if (/desconf|paran/.test(t)) tr.push('paranoico'); if (/orgulh/.test(t)) tr.push('orgulhoso'); if (/gananc|mercador|comerc/.test(t)) tr.push('ganancioso'); if (/medros|nervos/.test(t)) tr.push('medroso'); if (/solen|sabio|erudit/.test(t)) tr.push('solene'); if (/leal|guard|sentinel/.test(t)) tr.push('leal'); if (/curios/.test(t)) tr.push('curioso'); if (/bond|gentil|curandeir/.test(t)) tr.push('bondoso');
        let guard = 0; while (tr.length < 2 && guard++ < 20) { const x = rr.pick(NPC.TRACOS, 'trs'); if (!tr.includes(x)) tr.push(x); }
        alvo = { id: chaveNpc(n.nome) || k, nome: n.nome, esp: N.ESPECIES.includes(n.especie) ? n.especie : 'humano', g: NPC.generoDoPapel(rr, n.papel || 'viajante'), papel: n.papel || 'viajante', animal: null, tr: tr.slice(0, 3), jeito: mapaJeito(n.jeito), quer: n.quer || '', segredo: n.segredo || '', humor: 'neutro', hT: 0, rel: {}, mem: [], dito: [], n: 0, status: 'ativo', saberes: [], bordao: rr.pick(W.interj, 'bd'), agenda: null, visto: n.visto || 0, stub: true };
        let id = alvo.id, i = 2; while (P.npcs[id]) id = alvo.id + i++; alvo.id = id; P.npcs[id] = alvo;
      }
      alvo.relBase = typeof n.relacao === 'number' ? n.relacao : 0;
      if (!alvo.quer && n.quer) alvo.quer = n.quer;
    }
    const vivos = (E.mesa.inimigos || []).filter((e) => e && e.vida > 0);
    for (const e of vivos) {
      const antes = P.ini[e.nome] || {};
      const modelo = W.inimigos.find((m) => N.norm(e.nome).includes(N.norm(m.n))) || null;
      const tat = antes.tatica || (modelo && modelo.tatica) || ({ fera: 'bruto', humanoide: 'bruto', monstro: 'bruto', espirito: 'espirito', chefe: 'chefe' }[e.tipo] || 'bruto');
      P.ini[e.nome] = Object.assign({}, antes, { nome: e.nome, tipo: e.tipo, vidaMax: e.vidaMax || e.vida, nota: e.nota, tatica: tat, boss: e.tipo === 'chefe' || antes.boss, g: antes.g || (modelo && modelo.g) || 'm', esp: antes.esp || (modelo && modelo.esp) || 'humano', base: antes.base || (modelo && modelo.n) || e.nome, prov: antes.prov || (modelo && modelo.prov) || ['Hoje vocês não passam.'], vidaAntes: antes.vida == null ? e.vida : antes.vida, vida: e.vida });
    }
    return vivos;
  }
  const relDe = (n, uid) => (n.rel[uid] != null ? n.rel[uid] : (n.relBase || 0));
  function mudarRel(n, uid, d) { n.rel[uid] = N.clamp(relDe(n, uid) + d, -3, 3); }

  // ---------- Texto ----------
  const INT_VERBO = { saudar: ['cumprimenta', 'cumprimentando', 'cumprimentar'], perguntar: ['pergunta', 'perguntando', 'perguntar'], elogiar: ['elogia', 'elogiando', 'elogiar'], flertar: ['flerta com educação', 'flertando de leve', 'flertar'], ofender: ['ofende', 'ofendendo', 'ofender'], ameacar: ['ameaça', 'ameaçando', 'ameaçar'], subornar: ['faz uma oferta', 'fazendo uma oferta', 'fazer uma oferta'], mentir: ['conta uma história', 'contando uma história', 'contar uma história'], prometer: ['dá a sua palavra', 'dando a sua palavra', 'dar a sua palavra'], pedir_ajuda: ['pede ajuda', 'pedindo ajuda', 'pedir ajuda'], oferecer_ajuda: ['oferece ajuda', 'oferecendo ajuda', 'oferecer ajuda'], despedir: ['se despede', 'se despedindo', 'se despedir'], piada: ['faz uma piada', 'fazendo uma piada', 'fazer uma piada'], performance: ['se apresenta', 'se apresentando', 'se apresentar'], acusar: ['acusa', 'acusando', 'acusar'], aceitar: ['aceita', 'aceitando', 'aceitar'], recusar: ['recusa', 'recusando', 'recusar'], recrutar: ['convida para o grupo', 'convidando para o grupo', 'convidar para o grupo'], conversar: ['responde', 'respondendo', 'responder'], absurdo: ['diz algo difícil de acreditar', 'dizendo algo difícil de acreditar', 'dizer algo difícil de acreditar'] };
  const TOP_FR = { nome: 'quem é', self: 'a vida', missao: 'o que precisa ser feito', perigo: 'os perigos da região', segredo: 'o que anda escondendo', tesouro: 'o que vale a pena achar', lugar: 'o caminho', rumores: 'as novidades', item: 'o objeto', outro_npc: 'outra pessoa' };
  const REAC = {
    cs: ['{npc} é pego de surpresa pela força do que ouviu', 'a conversa vira num instante a favor do grupo', 'o que {j} disse ressoa de um jeito raro'],
    s: ['a conversa flui', 'o tom foi o certo', 'as palavras encontram o caminho', 'o que foi dito é levado a sério'],
    f: ['as palavras saem tortas', 'a fala não convence ninguém', 'o que foi dito cai mal'],
    cf: ['o que {j} diz soa tão mal que o clima azeda de vez', 'a fala desanda, e o silêncio que vem depois é pior que uma resposta', 'a frase sai tão errada que até quem escuta de longe se encolhe'],
  };
  const TOM_PRE = { gritado: ['O grito de {j} ecoa por perto', 'Aos berros, {j}'], exaltado: ['Com a voz exaltada, {j}'], educado: ['Com boa educação, {j}', 'Com todo o respeito, {j}'], rude: ['Sem papas na língua, {j}', 'Seco, {j}'], curto: ['Com poucas palavras, {j}'], neutro: ['{j}', '{j}', '{j}'] };
  function aeDe(c) { const g = N.genero(c); return g === 'f' ? 'a' : g === 'n' ? 'e' : 'o'; }
  function p1Conversa(R, W, P, E, a, n, I, grau, r) {
    const j = a.char.nome;
    const iv = INT_VERBO[I.int] || INT_VERBO.conversar;
    let top = '';
    if (I.int === 'perguntar' && I.topico && TOP_FR[I.topico]) top = ' sobre ' + TOP_FR[I.topico];
    if (I.topico === 'outro_npc' && r && r.alvoNome) top = ' sobre ' + r.alvoNome;
    const npcRef = NPC.ref(R, n, R.pick(['nome', 'papel', 'nome'], 'refn'));
    const gesto = NPC.gesto(R, n, r.humor);
    const pre = R.tpl(R.pick(TOM_PRE[I.tom] || TOM_PRE.neutro, 'tompre'), { j });
    const kw = R.chance(0.7) ? (I.obj || I.item || I.lugar || I.poi || null) : null;
    const reac = R.tpl(R.pick(REAC[grau] || REAC.s, 'reac_' + grau), { npc: npcRef, j });
    const forma = R.f();
    const alvo = /^(o|a) /.test(npcRef) ? ' ' + N.prep('a', npcRef) : ' ' + npcRef;
    const alvoTxt = ['perguntar', 'saudar', 'despedir', 'elogiar', 'ofender', 'ameacar', 'acusar'].includes(I.int) ? alvo : '';
    let t;
    if (forma < 0.4) t = `${pre} ${iv[0]}${alvoTxt}${top}, e ${reac}.`;
    else if (forma < 0.7) t = `${N.cap(npcRef)} ${gesto} enquanto ${j} segue ${iv[1]}${top}, e ${reac}.`;
    else t = `${pre} aproveita para ${iv[2]}${alvoTxt}${top}, e ${reac}.`;
    if (kw) t += ' ' + R.pick([`Ao ouvir falar ${N.prep('de', kw)}, ${npcRef} ${NPC.gesto(R, n, r.humor)}.`, `A menção ${N.prep('a', kw)} fica no ar, e ${npcRef} ${NPC.gesto(R, n, r.humor)}.`], 'kw');
    else t += ` ${N.cap(npcRef)} ${gesto}.`;
    return N.limpar(t);
  }
  const OUTROS_EXTRAS = { s: ['{n} {acao}, e isso ajuda a abrir caminho.', 'Ao mesmo tempo, {n} {acao}, e dá certo.'], f: ['Ao mesmo tempo, {n} {acao}, mas não funciona e atrapalha.', 'No mesmo instante, {n} {acao}, e o resultado não é o esperado.'], cs: ['E, para completar, {n} {acao} com tanta precisão que todos reparam.'], cf: ['Para piorar, {n} {acao}, e tudo desanda ainda mais.'] };
  function linhaExtra(R, a, I) {
    if (a.passou) return `${a.char.nome} observa, sem agir, e acompanha tudo de perto.`;
    const acao = I.acaoPassado || (I.verbo && I.verbo.pret ? `${I.verbo.pret} ${I.obj || 'o que podia'}` : 'faz a sua parte');
    return R.tpl(R.pick(OUTROS_EXTRAS[a.grau] || OUTROS_EXTRAS.s, 'extra_' + a.grau), { n: a.char.nome, acao });
  }

  // ---------- Regiões ----------
  function regiaoAtual(E) {
    const l = (E.mesa.mapa || []).find((x) => x.nome === E.mesa.local); if (l && l.r) return l.r;
    for (const [re, k] of REG_PALAVRA) if (re.test(E.mesa.local || '')) return k;
    return REG_CENA[E.cenaTipo] || 'vila';
  }
  const regioesViz = (E) => { const r = E.regioes; const o = {}; if (r) for (const [k, x] of Object.entries(r)) if (x && x.viz) o[k] = x.viz; return Object.keys(o).length ? o : REG_VIZ; };
  function proximoPasso(E, de, para) {
    if (de === para) return para; const V = regioesViz(E); if ((V[de] || []).includes(para)) return para;
    const fila = [[de]], vis = new Set([de]);
    while (fila.length) { const c = fila.shift(); const u = c[c.length - 1]; for (const v of V[u] || []) { if (vis.has(v)) continue; vis.add(v); const nc = c.concat(v); if (v === para) return nc[1]; fila.push(nc); } }
    return para;
  }

  // ---------- Sugestões ----------
  const FAIXA = { simples: [1, 3], media: [4, 7], complexa: [8, 12], extrema: [13, 19] };
  function nota(R, dif) { const f = FAIXA[dif] || FAIXA.media; return R.int(f[0], f[1]); }
  function sg(R, texto, pericia, dif, tipo, extra) { return Object.assign({ texto, tipo: tipo || 'acao', pericia, dificuldade: dif, nota: nota(R, dif) }, extra || {}); }
  function permitida(p, E) {
    if (N.ARCANAS.includes(p)) return E.chars.some((c) => c.sobrenatural === true || (c.sobrenatural !== false && c.genero !== 'contemporaneo') || ((c.hab || {})[p] > 0));
    if (p === 'Tecnologia') return E.chars.some((c) => c.genero !== 'medieval');
    return true;
  }
  const FALA_TOP = {
    rumores: [['Alguma novidade por aí, {n}? Tenho ouvidos abertos.', 'Persuasão', 'simples'], ['Ouvi uns boatos estranhos. Você sabe de algo?', 'Intuição', 'media']],
    perigo: [['O que mais assusta você por aqui, {n}?', 'Persuasão', 'simples'], ['Que perigo devemos temer daqui para frente?', 'Intuição', 'media']],
    lugar: [['Como chego a {destino} sem chamar atenção, {n}?', 'Persuasão', 'media'], ['Qual o caminho mais seguro até {destino}?', 'Intuição', 'simples']],
    tesouro: [['Você sabe onde posso achar algo de valor?', 'Negociação', 'media'], ['Corre por aí que {coisa} anda por perto. É verdade?', 'Persuasão', 'media']],
    segredo: [['Tem algo que você não está me contando, {n}.', 'Intuição', 'complexa'], ['Se me contar seu segredo, guardo o meu.', 'Persuasão', 'complexa']],
    missao: [['O que você precisa de nós, {n}?', 'Persuasão', 'simples'], ['Fale do seu problema. Talvez a gente possa ajudar.', 'Intuição', 'simples']],
    self: [['Fale um pouco de você, {n}. Quero saber com quem converso.', 'Persuasão', 'simples']],
    pista: [['Sabe de alguma pista sobre {vilao}?', 'Persuasão', 'media'], ['O que você viu que ninguém mais viu?', 'Intuição', 'media']],
  };
  const FALA_TOM = [
    ['Quanto custa essa informação, {n}?', 'Negociação', 'media'], ['Fale agora, {n}, ou eu mesmo descubro.', 'Intimidação', 'complexa'], ['Você parece o mais sensato por aqui, {n}.', 'Persuasão', 'simples'], ['Prometo guardar segredo, {n}. Pode confiar.', 'Persuasão', 'media'], ['Fui enviado de longe com ordens. Pode falar à vontade.', 'Enganação', 'complexa'], ['Já sei de quase tudo, só quero confirmar um detalhe.', 'Enganação', 'media'], ['Se me ajudar, eu também ajudo você.', 'Negociação', 'media'],
  ];
  function sugConversa(R, W, P, E, n, vars) {
    const topicos = [];
    const kind = (k) => (n.saberes || []).some((s) => s.k === k && !s.usado);
    if (kind('pista')) topicos.push('pista');
    for (const k of ['rumor', 'perigo', 'lugar', 'tesouro', 'segredo']) if (kind(k)) topicos.push(k === 'rumor' ? 'rumores' : k);
    if (n.quer && !n.pedidoFeito) topicos.push('missao'); if (!n.apresentado) topicos.push('self');
    const falas = []; const usados = new Set();
    const tenta = (c) => { const t = N.limpar(R.tpl(c[0], vars)); if (usados.has(c[1]) || t.length > 110) return false; usados.add(c[1]); falas.push(sg(R, t, c[1], c[2], 'fala')); return true; };
    const cands = [];
    for (const k of R.sample(topicos.length ? topicos : ['rumores', 'perigo'], 3)) cands.push(...R.sample(FALA_TOP[k] || FALA_TOP.rumores, 1));
    cands.push(...R.sample(FALA_TOM, 3));
    for (const c of cands) { if (falas.length >= 2) break; tenta(c); }
    for (const c of FALA_TOM) { if (falas.length >= 2) break; tenta(c); }
    return falas;
  }
  const ACAO_FIM = [
    ['Agradecer a {n} e ir examinar {poi}', 'Investigação', 'media'], ['Deixar {n} e seguir para {destino}', 'Sobrevivência', 'media'], ['Encerrar a conversa e voltar ao que importa', 'Intuição', 'media'], ['Se afastar de {n} e vigiar os arredores', 'Percepção', 'simples'], ['Dar as costas a {n} e verificar {poi}', 'Percepção', 'simples'],
  ];
  function sugContexto(R, conv, out, vars) {
    const ult = [...out.falas].reverse().find((f) => f.npc === conv.nome); const r = [];
    if (!ult) return r;
    const t = ult.texto; const n = vars.n;
    if (conv.ofertaPreco) { r.push(sg(R, N.limpar(`Aceito o preço de ${conv.ofertaPreco} moedas, ${n}. Fale.`), 'Negociação', 'media', 'fala'), sg(R, `Isso é caro demais, ${n}. Faço por metade.`, 'Negociação', 'complexa', 'fala')); }
    else if (/\?\s*["”]?$/.test(t.trim()) || /\?/.test(t.slice(-60))) { r.push(sg(R, R.pick(['Responder com franqueza: viemos deter o que ameaça esta terra.', 'Dizer que o grupo veio ajudar, sem entrar em detalhes.'], 'ctx_resp'), 'Persuasão', 'simples', 'fala'), sg(R, R.pick(['Inventar uma desculpa e esperar que ele acredite.', 'Dizer que estão só de passagem e mudar de assunto.'], 'ctx_men'), 'Enganação', 'media', 'fala'), sg(R, `Devolver a pergunta: e você, ${n}, o que esconde?`, 'Intuição', 'complexa', 'fala')); }
    else if (/favor|ajud|preciso|pedir/i.test(t)) { r.push(sg(R, `Aceitar ajudar ${n}, mas pedir algo em troca.`, 'Negociação', 'media', 'fala'), sg(R, `Recusar com educação e explicar os motivos.`, 'Persuasão', 'simples', 'fala')); }
    else if (/segredo|cuidado|perigo|rastro|apontam/i.test(t)) { r.push(sg(R, `Perguntar mais sobre o que ${n} acabou de dizer.`, 'Intuição', 'media', 'fala'), sg(R, `Duvidar em voz alta: ${n}, como sabe disso?`, 'Intuição', 'complexa', 'fala')); }
    return r;
  }
  function melhorAtaque(E) {
    const c = E.chars[0]; const hab = c.hab || {};
    const cands = ['Armas pesadas', 'Armas leves', 'Pontaria', 'Briga', 'Magia ofensiva'].filter((p) => permitida(p, E));
    const arq = SKILL_ARQ[c.arquetipo];
    const melhor = cands.slice().sort((a, b) => (hab[b] || 0) - (hab[a] || 0))[0];
    return (hab[melhor] || 0) > 0 ? melhor : (arq && cands.includes(arq) ? arq : cands[0] || 'Briga');
  }
  function sugCombate(R, W, P, E, vivos) {
    const ini = vivos[0], out = [];
    const nm = (e) => COM.refIni(P.ini[e.nome] || { g: 'm', nome: e.nome, boss: e.tipo === 'chefe' });
    const ata = melhorAtaque(E);
    const alvo = vivos.slice().sort((a, b) => a.vida - b.vida)[0];
    out.push(sg(R, R.pick([`Atacar ${nm(alvo)} pelo ponto mais fraco`, `Avançar sobre ${nm(alvo)} sem dar espaço`, `Concentrar o golpe ${N.prep('em', nm(alvo))}`], 'sc_a'), ata, 'complexa', 'acao', { alvo: alvo.nome }));
    const pois = (P.cena && P.cena.pois) || [];
    const poi = pois.length ? R.pick(pois, 'sc_poi').n : 'o terreno';
    const opts = [
      sg(R, `Usar ${poi} para derrubar ${nm(ini)}`, R.pick(['Atletismo', 'Acrobacia'], 'sc_ac'), 'complexa'),
      sg(R, `Proteger quem está mais exposto enquanto ${nm(ini)} reage`, 'Defesa', 'complexa'),
      sg(R, `Intimidar ${nm(ini)} para que recue`, 'Intimidação', 'complexa'),
      sg(R, `Distrair ${nm(ini)} e abrir espaço para os aliados`, 'Enganação', 'complexa'),
      sg(R, `Observar o jeito de lutar ${N.prep('de', nm(ini))} e achar a brecha`, 'Percepção', 'media'),
    ];
    if (E.chars.some((c) => c.vida < c.vidaMax * 0.5)) opts.unshift(sg(R, 'Cuidar de quem está ferido antes que a luta piore', 'Medicina', 'media'));
    if (ini.tipo === 'espirito' && permitida('Ilusão', E)) opts.unshift(sg(R, `Acender uma luz forte contra ${nm(ini)}`, 'Ilusão', 'complexa'));
    out.push(...R.sample(opts, 4));
    return out;
  }
  const deV = (nome) => N.prep('de', nome.replace(/^(O|A|Os|As) /, (m) => m.toLowerCase()));
  function sugGeral(R, W, P, E) {
    const cena = P.cena || { tipo: 'pista', pois: [] }, A = P.arc; const v = ENR.varsCena(R, W, P, E, cena);
    const pois = cena.pois || []; const poi = (i) => (pois[i] ? pois[i].n : 'o lugar');
    const destino = A.destino && !A.destino.visitado ? A.destino.nome : null;
    const c = []; const t = cena.tipo;
    if (destino && t !== 'viagem') c.push(sg(R, R.pick([`Seguir para ${destino}`, `Partir rumo a ${destino} antes que o rastro esfrie`], 'sg_dest'), 'Sobrevivência', 'media', 'acao', { destino: true }));
    if (t === 'pista') {
      const livres = pois.filter((p) => !p.usado);
      const fr = [['Examinar {p} com cuidado', 'Investigação', 'media'], ['Procurar sinais de passagem perto {dp}', 'Sobrevivência', 'media'], ['Perguntar a quem está por perto sobre {p}', 'Persuasão', 'simples'], ['Subir para ver {p} de cima', 'Atletismo', 'media'], ['Vigiar {p} em silêncio', 'Percepção', 'simples'], ['Remexer {p} atrás de algo escondido', 'Prestidigitação', 'media'], ['Lembrar o que se sabe sobre {p}', 'Conhecimento', 'media']];
      for (const x of R.sample(fr, 5)) { const p = livres.length ? R.pick(livres, 'sg_pl').n : poi(0); c.push(sg(R, N.limpar(x[0].replace('{p}', p).replace('{dp}', N.prep('de', p))), x[1], x[2])); }
    } else if (t === 'ambiental') {
      c.push(sg(R, 'Ajudar o mais próximo a sair do perigo', 'Atletismo', 'complexa'), sg(R, 'Procurar uma saída antes que seja tarde', 'Percepção', 'media'), sg(R, 'Proteger o grupo e aguentar firme', 'Resistência', 'complexa'));
    } else if (t === 'dilema' && cena.dado) {
      c.push(sg(R, N.cap(cena.dado.a).slice(0, 135), 'Persuasão', 'media'), sg(R, N.cap(cena.dado.b).slice(0, 135), 'Sobrevivência', 'media'), sg(R, 'Tentar uma terceira saída, ganhando tempo para pensar', 'Intuição', 'complexa'));
    } else if (t === 'descoberta') {
      c.push(sg(R, 'Examinar o achado antes de tocar em qualquer coisa', 'Investigação', 'media'), sg(R, 'Recolher o que foi achado e sair discretamente', 'Prestidigitação', 'media'), sg(R, 'Mostrar o achado a quem sabe mais, pedindo uma opinião', 'Persuasão', 'simples'));
    } else if (t === 'perseguicao' && cena.dado) {
      c.push(sg(R, `Correr atrás de ${cena.dado.quem}`, 'Atletismo', 'complexa'), sg(R, `Cortar caminho por ${poi(0)}`, 'Acrobacia', 'complexa'), sg(R, `Gritar para ${cena.dado.quem} parar de uma vez`, 'Intimidação', 'media'), sg(R, 'Observar para onde a fuga leva', 'Percepção', 'media'));
    } else if (t === 'descanso') {
      c.push(sg(R, 'Montar guarda e deixar os outros dormirem', 'Percepção', 'simples'), sg(R, 'Cuidar dos ferimentos de quem precisa', 'Medicina', 'simples'), sg(R, 'Puxar conversa com o mais calado do grupo', 'Persuasão', 'simples'), sg(R, 'Conferir o mapa e repassar o que já se sabe', 'Conhecimento', 'simples'));
    } else {
      c.push(sg(R, `Observar ${poi(0)} em busca de sinais ${deV(A.vilao.nome)}`, 'Percepção', 'simples'), sg(R, `Examinar ${poi(1)} de perto`, 'Investigação', 'media'), sg(R, 'Procurar alguém por perto que possa conversar', 'Persuasão', 'simples'));
    }
    c.push(sg(R, 'Preparar o equipamento e se manter em alerta', 'Defesa', 'simples'), sg(R, `Procurar um ponto alto para ver ${v.local || 'o lugar'} melhor`, 'Atletismo', 'media'), sg(R, 'Anotar o que se sabe e traçar o próximo passo', 'Conhecimento', 'simples'), sg(R, 'Caminhar pelo lugar sem pressa, atento aos detalhes', 'Sobrevivência', 'simples'), sg(R, 'Esperar um momento e deixar o lugar mostrar o que esconde', 'Intuição', 'simples'));
    return c;
  }
  function escolherSugestoes(R, W, P, E, cands, conv) {
    const vistos = new Set(P.sugAnt.map(N.norm));
    const usados = new Set(); const out = [];
    const ok = (s) => s && s.texto && s.texto.length <= (s.tipo === 'fala' ? 110 : 140) && !vistos.has(N.norm(s.texto)) && permitida(s.pericia, E);
    const first = cands.filter(ok);
    if (conv) {
      const falas = []; const acoes = [];
      for (const s of first) { if (s.tipo === 'fala' && falas.length < 2 && !falas.some((x) => x.pericia === s.pericia)) falas.push(s); }
      for (const s of first) { if (s.tipo !== 'fala' && acoes.length < 1) acoes.push(s); }
      const base = falas.concat(acoes); if (base.length === 3) return base;
      for (const s of cands) { if (base.length >= 3) break; if (!base.includes(s) && permitida(s.pericia, E)) base.push(s); }
      if (base.length === 3) return base;
    }
    const dest = first.find((s) => s.destino);
    if (dest) { out.push(dest); usados.add(dest.pericia); }
    for (const s of first) { if (out.length >= 3) break; if (out.includes(s) || usados.has(s.pericia)) continue; out.push(s); usados.add(s.pericia); }
    for (const s of cands) { if (out.length >= 3) break; if (!out.includes(s) && s.texto && permitida(s.pericia, E) && !usados.has(s.pericia)) { out.push(s); usados.add(s.pericia); } }
    let i = 0; const emergencia = ['Observar o que mudou ao redor', 'Avançar com cautela', 'Conversar com quem estiver por perto'];
    while (out.length < 3) { out.push(sg(R, emergencia[i], ['Percepção', 'Sobrevivência', 'Persuasão'][i], 'simples')); i++; }
    return out.slice(0, 3);
  }

  // ---------- Efeitos ----------
  const novoEf = () => ({ dano: [], cura: [], xp: [], moedas: [], itens_ganhos: [], itens_perdidos: [], condicoes: [], inimigos_novos: [], dano_inimigo: [], inimigos_saem: [], relacao: [], mana: [], npcs_mortos: [], reputacao: {}, aliado_novo: null, aliado_sai: [], dano_aliado: [], cura_aliado: [], missao_nova: null, missao_concluida: null, local: null, regiao: null, cena: null });
  function mesclar(ef, x) { if (!x) return; for (const [k, v] of Object.entries(x)) { if (Array.isArray(ef[k]) && Array.isArray(v)) ef[k].push(...v); else if (v != null && !Array.isArray(v)) ef[k] = v; } }
  function aliadoDe(n, R) {
    let raca = 'humano', especie;
    if (n.esp !== 'humano') { raca = 'fera'; especie = ESP_FERA.includes(n.esp) ? n.esp : ({ corvo: 'coruja', ave: 'coruja', sapo: 'rato', cavalo: 'cervo' }[n.esp] || 'raposa'); }
    let arq = 'diplomata'; for (const [re, a] of ARQ_PAPEL) if (re.test(n.papel)) { arq = a; break; }
    return Object.assign({ nome: n.nome, raca, arquetipo: arq, idade: String(R.int(20, 60)) }, especie ? { especie } : {});
  }

  function novaResp() { return { p1: [], p2: [], falas: [], ef: novoEf(), fatos: [], teste: null, teste_grupo: null, conversa: null, clima: null, npcsFicha: [], concluida: false, resumoCena: '' }; }
  const dedupeNome = (arr) => { const v = new Set(); return arr.filter((x) => { const k = N.norm(x.npc) + '|' + x.texto; if (v.has(k)) return false; v.add(k); return true; }); };

  function garantirArco(R, W, P, E) {
    if (!P.arc) P.arc = ENR.novoArco(R, W, P, E, 0);
    if (!P.cena) P.cena = { tipo: 'pista', cenaTipo: E.cenaTipo, turnos: 0, prog: 0, max: 2, limite: 5, pois: ENR.poisDaCena(R, E.cenaTipo, 3), resolvida: true, t0: P.t };
    if (P.cena.cenaTipo !== E.cenaTipo && !P.cena.resolvida) { P.cena.cenaTipo = E.cenaTipo; P.cena.pois = ENR.poisDaCena(R, E.cenaTipo, 3); }
  }
  const nomeDoNpcAtivo = (P) => (P.conv && P.npcs[P.conv.npc] ? P.npcs[P.conv.npc] : null);

  function objetivoAtual(P) {
    const A = P.arc, cena = P.cena || {};
    if (A.destino && !A.destino.visitado && (cena.resolvida || cena.tipo === 'viagem')) return `Seguir a pista até ${A.destino.nome}`;
    if (cena.tipo === 'boss') return `Derrotar ${A.vilao.nome} antes que seja tarde`;
    const npc = cena.npc && P.npcs[cena.npc];
    switch (cena.tipo) {
      case 'encontro': return npc ? `Conquistar a confiança de ${npc.nome} e descobrir o que ${npc.g === 'f' ? 'ela' : 'ele'} sabe` : 'Conversar e descobrir o que o outro sabe';
      case 'pista': return `Examinar o lugar e achar a próxima pista sobre ${A.vilao.nome}`;
      case 'negociacao': return npc ? `Fechar um trato justo com ${npc.nome}` : 'Fechar um trato justo';
      case 'emboscada': return 'Sobreviver à emboscada e descobrir quem a mandou';
      case 'ambiental': return 'Atravessar o perigo juntos';
      case 'dilema': return 'Decidir o que o grupo está disposto a sacrificar';
      case 'perseguicao': return `Alcançar ${cena.dado ? cena.dado.quem : 'o fugitivo'}`;
      case 'descanso': return 'Recuperar o fôlego e decidir o próximo passo';
      default: return `Seguir o rastro de ${A.vilao.nome}`;
    }
  }
  function proximasCenas(P) {
    const A = P.arc; const lista = []; const t = P.cena ? P.cena.tipo : 'pista';
    lista.push({ titulo: ENR.TIT_CENA[t] || 'A cena atual', objetivo: ENR.OBJ_CENA[t] || 'Seguir a história.' });
    if (A.destino && !A.destino.visitado) lista.push({ titulo: `A chegada a ${A.destino.nome}`.slice(0, 70), objetivo: `Chegar a ${A.destino.nome} e enfrentar o que houver lá.`.slice(0, 180) });
    else lista.push({ titulo: A.etapa >= 5 ? 'O confronto' : 'O próximo rastro', objetivo: A.etapa >= 5 ? `Enfrentar ${A.vilao.nome}.` : `Descobrir mais sobre ${A.vilao.nome}.` });
    lista.push({ titulo: A.etapa >= 4 ? 'O ajuste de contas' : 'A pressão aumenta', objetivo: A.etapa >= 4 ? 'Resolver o conflito central e arcar com as consequências.' : `O relógio de ${A.vilao.nome} avança e exige uma resposta.` });
    return lista.slice(0, 3);
  }

  function acaoOk(ap) { return typeof ap === 'string' && ap.length >= 8 && !/\s(a|o|as|os|de|do|da|em|no|na|um|uma|e|que|para|com|por|ao|à)$/i.test(ap.trim()); }
  function analisarAcao(E, P, a) {
    const ctx = {
      npcs: Object.values(P.npcs).map((n) => ({ key: n.id, nome: n.nome, papel: n.papel })).concat((E.mesa.aliados || []).map((x) => ({ key: 'aliado:' + x.nome, nome: x.nome, papel: '' }))),
      lugares: [...(E.mesa.mapa || []).map((l) => l.nome), ...P.lugares.map((l) => l.nome)], inimigos: (E.mesa.inimigos || []).map((e) => e.nome), itens: (a.char.inventario || []).map((i) => (typeof i === 'string' ? i : i.nome)), pois: ((P.cena && P.cena.pois) || []).map((p) => p.n), char: a.char,
      generoInimigo: Object.fromEntries(Object.values(P.ini).map((i) => [i.nome, i.g])),
    };
    const I = INT.analisar(a.texto, a.fala, ctx); if (!acaoOk(I.acaoPassado)) I.acaoPassado = null; return I;
  }

  // ---------- Abertura ----------
  const HORAS_ABERT = ['Era fim de tarde', 'Era uma manhã fria', 'A noite começava a cair', 'O dia ainda estava acordando'];
  function primeiraSentenca(s) { s = String(s || '').trim().replace(/\s+/g, ' '); const m = /^(.{40,260}?[.!?])(\s|$)/.exec(s); return m ? m[1] : s.slice(0, 240); }
  const ARQ_NOME = { guerreiro: ['guerreiro', 'guerreira'], ladino: ['ladino', 'ladina'], diplomata: ['diplomata', 'diplomata'], erudito: ['erudito', 'erudita'], cacador: ['caçador', 'caçadora'], mistico: ['místico', 'mística'], barbaro: ['bárbaro', 'bárbara'], bardo: ['bardo', 'barda'], curandeiro: ['curandeiro', 'curandeira'], monge: ['monge', 'monge'], inventor: ['inventor', 'inventora'], aprendiz: ['aprendiz', 'aprendiz'] };
  const adjTraco = (t, g) => { t = String(t || '').trim().toLowerCase(); if (!t) return ''; if (g === 'f') return t.replace(/o$/, 'a').replace(/or$/, 'ora'); if (g === 'n') return t.replace(/o$/, 'e'); return t; };
  function apresentarGrupo(R, E) {
    const cs = E.chars;
    const desc = cs.map((c) => { const g = N.genero(c); const arq = ARQ_NOME[c.arquetipo]; const tr = (c.tracos || []).filter(Boolean); const art = g === 'f' ? 'a ' : g === 'n' ? '' : 'o '; const parts = [arq ? arq[g === 'f' ? 1 : 0] : null, tr.length ? adjTraco(R.pick(tr, 'tr_' + c.uid), g) : null].filter(Boolean); return parts.length ? `${art}${parts.join(' ')} ${c.nome}` : c.nome; });
    if (cs.length === 1) return `${desc[0]} chegou ${N.genero(cs[0]) === 'f' ? 'sozinha' : 'sozinho'} e sem muito aviso`;
    const ult = desc.pop();
    return `${desc.join(', ')} e ${ult} chegaram por caminhos diferentes, e foi o mesmo chamado que os juntou`;
  }
  function ganchoPessoal(R, c) {
    const g = N.genero(c), nome = c.nome; const fa = g === 'f' ? 'a' : 'o';
    const D = { medroso: [`${nome} sente o medo apertar por dentro, mas segue em frente`, `o coração de ${nome} dispara, e a coragem precisa de um empurrão`], timido: [`${nome}, tímid${fa} como é, deixa as palavras presas na garganta`], desajeitado: [`os pés de ${nome} se enrolam na hora errada`], barulhento: [`cada passo de ${nome} soa mais alto do que devia`], distraido: [`${nome}, distraíd${fa}, quase deixa passar um detalhe importante`], azarado: [`${nome} tem a impressão de que a sorte hoje decidiu tirar folga`], semmagia: [`${nome} sente falta de qualquer dom para o que é mágico`], fragil: [`${nome} sente o corpo reclamar mais do que devia`] };
    const des = (c.desvantagens || c.desv || []).map((x) => N.norm(String(x)).replace(/[^a-z]/g, '')).filter((x) => D[x]);
    if (des.length && R.chance(0.5)) return R.pick(D[R.pick(des, 'gdes')], 'gdes_t');
    const tr = (c.tracos || []).map((t) => N.norm(t).replace(/[^a-z]/g, ''));
    const V = (...a) => R.pick(a, 'gt_' + nome);
    const T = { corajoso: V(`${nome} dá um passo à frente antes que alguém peça`, `${nome} mantém a mão perto da arma e o queixo erguido`, `${nome} encara o perigo de frente, como sempre`), curioso: V(`${nome}, curios${fa}, não consegue tirar os olhos do que ninguém mais notou`, `${nome} se inclina para ver melhor o que ninguém mais olhou`), sarcastico: V(`${nome} solta um comentário seco que quebra a tensão`, `${nome} revira os olhos e murmura algo ferino`), leal: V(`${nome} confere se todos estão por perto antes de qualquer outra coisa`, `${nome} se mantém um passo atrás dos amigos, vigiando`), desconfiado: `${nome} nota o que não encaixa, e guarda a dúvida`, gentil: V(`${nome} oferece um gesto de cuidado a quem parece precisar`, `${nome} sorri para quem está por perto, tentando acalmar o ambiente`), impulsivo: V(`${nome} mal contém a vontade de agir primeiro e pensar depois`, `${nome} bate o pé no chão, impaciente`), calculista: V(`${nome} faz as contas em silêncio, medindo riscos`, `${nome} conta saídas e distâncias com o olhar`), bemhumorado: `${nome} arranca um meio sorriso mesmo no aperto`, orgulhoso: `${nome} endireita os ombros, como quem tem algo a provar`, sonhador: `${nome} deixa o olhar escapar para longe, pensando em outra coisa`, teimoso: `${nome} planta os pés e recusa a ideia de recuar`, honrado: `${nome} lembra, em voz baixa, o que é certo`, ganancioso: `${nome} calcula, sem querer, quanto aquilo pode valer`, protetor: `${nome} se põe, sem pensar, entre o grupo e o perigo`, timido: `${nome} fala pouco e observa muito` };
    for (const t of tr) if (T[t]) return T[t];
    return null;
  }

  function abertura(R, W, P, E, out) {
    P.arc = ENR.novoArco(R, W, P, E, 0);
    const A = P.arc, saga = !!E.mesa.saga;
    const local = E.mesa.local || (W.lugares && 'o ponto de partida') || 'o ponto de partida';
    const cenaTipo = E.cenaTipo;
    if (!P.lugares.some((l) => l.nome === local)) P.lugares.push({ nome: local, cena: cenaTipo, r: null });
    const poss = ENR.abrirCena(R, W, P, E, 'encontro', {});
    const npc = P.npcs[P.cena.npc];
    const hora = R.pick(HORAS_ABERT, 'ab_hora');
    const sent = ENR.sentido(R, cenaTipo, P);
    const prem = primeiraSentenca(E.mesa.premissa);
    const grupo = apresentarGrupo(R, E);
    const liv = saga ? R.pick(['Assim começa a história.', 'Toda grande história começa com um passo pequeno.', 'Foi assim, sem ninguém saber, que tudo começou.'], 'ab_l') + ' ' : '';
    out.p1.push(N.limpar(`${liv}${hora} em ${local}. ${sent} ${prem ? prem + ' ' : ''}${N.cap(grupo)}.`));
    const ganchos = E.chars.slice(0, 3).map((c) => ganchoPessoal(R, c)).filter(Boolean);
    if (ganchos.length) out.p1[0] = N.limpar(out.p1[0] + ' ' + N.cap(R.pick(ganchos, 'ab_gp')) + '.');
    const ele = npc.g === 'f' ? 'ela' : 'ele';
    out.p2.push(N.limpar(R.pick([`${poss.texto} O chamado é claro: ${A.vilao.nome}, ${A.vilao.desc}, pretende ${A.vilao.plano}.`, `${poss.texto} O que ${ele} tem a dizer tem a ver com ${A.vilao.nome}, ${A.vilao.desc}, que pretende ${A.vilao.plano}.`], 'ab_cham')));
    out.falas.push(...poss.falas);
    out.conversa = npc.nome; out.clima = poss.clima || 'aventura';
    npc.visto = P.t; P.nomesNovos = 1; out.npcsFicha.push(npc.id);
    const titulo = `Deter ${A.vilao.nome}`.slice(0, 70);
    A.missaoTitulo = titulo;
    out.ef.missao_nova = { titulo, objetivo: N.txt(`Impedir que ${A.vilao.nome} consiga ${A.vilao.plano}.`, 200) };
    out.ef.local = local; out.ef.cena = cenaTipo;
    if (E.mundoKey === 'reino') out.ef.regiao = regiaoAtual(E);
    out.objetivo = { principal: N.txt(`Impedir que ${A.vilao.nome} consiga ${A.vilao.plano}; se falharem, ${ENR.PERDA[E.mundoKey] || ENR.PERDA.livre}.`, 180), atual: N.txt(objetivoAtual(P), 160) };
    out.fatos.push(`O chamado partiu de ${local}: ${A.vilao.nome} quer ${A.vilao.plano}.`);
    P.tens = 3;
    return out;
  }

  // ---------- Viagem ----------
  function viajar(R, W, P, E, a, I, out) {
    const A = P.arc; const atual = E.mesa.local;
    let nome = null, cenaDest = null, regiao = null;
    const conhecido = (E.mesa.mapa || []).concat(P.lugares).find((l) => I.lugar && l.nome === I.lugar);
    if (conhecido) { nome = conhecido.nome; cenaDest = conhecido.cena; regiao = conhecido.r; }
    else if (A.destino && !A.destino.visitado && !I.lugar) { nome = A.destino.nome; cenaDest = A.destino.cena; }
    if (nome === atual) nome = null;
    const reino = E.mundoKey === 'reino';
    if (!nome) {
      let cenaK = null; const kw = [[/floresta|mata|bosque/i, 'floresta'], [/castelo|palácio|palacio|fortaleza/i, 'castelo'], [/vila|aldeia|povoado/i, 'vila'], [/cidade|mercado/i, 'cidade'], [/caverna|gruta|mina/i, 'caverna'], [/ruína|ruina|templo|torre/i, 'ruinas'], [/montanha|serra|pico/i, 'montanha'], [/pântano|pantano|brejo/i, 'pantano'], [/mar\b|cais|navio|barco|porto/i, 'mar'], [/taverna|estalagem|pousada/i, 'taverna'], [/estrada|caminho|trilha/i, 'estrada'], [/santuário|santuario|capela/i, 'santuario']];
      for (const [re, k] of kw) if (re.test(a.texto)) { cenaK = k; break; }
      cenaK = cenaK && W.cenas.includes(cenaK) ? cenaK : (R.pick(W.cenas.filter((c) => c !== E.cenaTipo), 'v_c') || W.cenas[0]);
      cenaDest = cenaK; nome = MU.nomeLugar(R, W, cenaK, P.lugares.map((l) => l.nome).concat([atual]), A.lugaresPrem);
      P.nomesNovos++;
    }
    let regFinal = null, rota = '';
    if (reino) {
      const r0 = regiaoAtual(E); let rd = regiao;
      if (!rd) for (const [re, k] of REG_PALAVRA) if (re.test(nome + ' ' + a.texto)) { rd = k; break; }
      if (!rd) rd = R.pick(regioesViz(E)[r0] || ['vila'], 'v_rd');
      const passo = proximoPasso(E, r0, rd);
      if (passo !== rd) rota = ` O caminho até ${nome} é longo: o grupo cruza primeiro por terras de ${(E.regioes && E.regioes[passo] && E.regioes[passo].nome) || passo}.`;
      regFinal = passo;
      if (passo !== rd || !conhecido) { cenaDest = REGIAO_CENA[passo] || cenaDest; if (passo !== rd) nome = MU.nomeLugar(R, W, W.cenas.includes(cenaDest) ? cenaDest : 'estrada', P.lugares.map((l) => l.nome), A.lugaresPrem); }
    }
    if (!N.CENAS.includes(cenaDest)) cenaDest = W.cenas[0];
    const hora0 = MU.HORAS[P.hora % MU.HORAS.length];
    P.hora = (P.hora + 2) % MU.HORAS.length;
    if (!P.lugares.some((l) => l.nome === nome)) P.lugares.push({ nome, cena: cenaDest, r: regFinal });
    if (P.lugares.length > 16) P.lugares.shift();
    if (A.destino && A.destino.nome === nome) A.destino.visitado = true;
    const antes = E.mesa.local;
    E.mesa.local = nome; E.cenaTipo = cenaDest; E.mesa.cena = cenaDest;
    out.ef.local = nome; out.ef.cena = cenaDest; if (regFinal) out.ef.regiao = regFinal;
    const s = MU.sentidos(R, cenaDest);
    const low = (x) => String(x || '').replace(/\.$/, '').replace(/^./, (c) => c.toLowerCase());
    P.conv = null; out.conversa = null;
    const sai = R.pick([`O grupo deixa ${antes} para trás e segue pelo caminho escolhido.`, `Com o rumo decidido, o grupo se despede de ${antes} e se põe a andar.`, `Nada de pressa vã: ${antes} fica para trás, e o caminho pede passos firmes.`], 'v_sai');
    const meio = R.pick([`Pelo trajeto, ${low(s.ouvir)}, e o tempo corre: ${hora0} cede espaço a outra luz.`, `O cenário vai mudando pelo caminho, até que ${low(s.ver)}.`, `Horas depois, o cansaço aparece nas pernas e nas conversas curtas, até que o terreno muda e ${low(s.cheirar)}.`], 'v_meio');
    out.p1.push(N.limpar(`${sai} ${meio}${rota} ${R.pick(['Ao fim da jornada, o grupo chega a', 'No fim, o caminho termina em', 'Por fim, aparece à frente'], 'v_chega')} ${nome}.`));
    return { nome, cena: cenaDest };
  }

  // ---------- Conversa ----------
  function conversar(R, W, P, E, a, I, grau, n, out) {
    const uid = a.char.uid;
    if (!P.conv || P.conv.npc !== n.id) P.conv = { npc: n.id, trocas: 0, desde: P.t };
    NPC.esfriarHumor(n, P.t);
    if (n.rel[uid] == null) n.rel[uid] = n.relBase || 0;
    const conf = n.confianca; n.confianca = false;
    const outro = Object.values(P.npcs).find((x) => x.id !== n.id && x.status === 'ativo' && x.visto > 0);
    const alvoNpc = I.npc && I.npc !== n.id ? P.npcs[I.npc] : null;
    const falsoLugar = (P.lugares.filter((l) => l.nome !== P.arc.lugarVilao)[0] || { nome: 'o outro lado do rio' }).nome;
    const proxima = ENR.proximaPista(P);
    const rctx = { uid, jog: a.char.nome, local: E.mesa.local, trocas: P.conv.trocas + 1, outroNome: outro ? outro.nome : null, alvoNpc, falso: proxima ? `o rastro segue para ${falsoLugar}` : null, confianca: conf, preco: n.ofertaPreco, pago: n.pago, podeRecrutar: (E.mesa.aliados || []).length < 4, sr: N.genero(a.char) === 'f' ? 'a senhora' : N.genero(a.char) === 'm' ? 'o senhor' : 'vossa mercê', ae: aeDe(a.char), lembrar: true, mundoKey: E.mundoKey, mundo: E.mundoKey };
    const r = NPC.reagir(R, W, P, n, I, grau, rctx);
    if (alvoNpc) r.alvoNome = alvoNpc.nome;
    n.humor = r.humor; n.hT = P.t; n.visto = P.t; n.n++;
    if (r.relDelta) { mudarRel(n, uid, r.relDelta); out.ef.relacao.push({ npc: n.nome, delta: r.relDelta > 0 ? 1 : -1 }); }
    if (r.mem && !r.mem.hidden) NPC.anotar(n, P.t, r.mem.k, uid, r.mem.ref, r.mem.peso);
    if (r.mem && r.mem.hidden) NPC.anotar(n, P.t, r.mem.k, uid, '', 0.5);
    if (r.confianca) n.confianca = true;
    if (r.preco) n.ofertaPreco = r.preco;
    if ((I.int === 'subornar' || I.int === 'aceitar') && n.ofertaPreco && r.ato !== 'insulto') {
      const c = a.char;
      if ((c.moedas || 0) >= n.ofertaPreco && (r.pago || I.int === 'aceitar' || grau === 's' || grau === 'cs')) { out.ef.moedas.push({ uid: c.uid, qtd: -n.ofertaPreco }); n.pago = true; out.fatos.push(`${c.nome} pagou ${n.ofertaPreco} ${W.moeda} a ${n.nome}.`); n.ofertaPreco = 0; }
    }
    if (r.mentiu) P.farsas.push({ npc: n.id, quando: P.t + 3, texto: r.mentiu });
    if (r.promessa) { n.promessas = (n.promessas || 0) + 1; out.fatos.push(`${a.char.nome} prometeu algo a ${n.nome}.`); }
    if (r.confessou) out.fatos.push(`${n.nome} confessou o que fez, sob pressão.`);
    if (r.romance) out.clima = 'romance';
    if (r.pedir && r.pedir.aceito && !n.missaoPedida) { n.missaoPedida = true; out.ef.missao_nova = { titulo: N.txt(`Ajudar ${n.nome}`, 70), objetivo: N.txt(n.quer, 200) }; out.fatos.push(`${a.char.nome} se ofereceu para ajudar ${n.nome}: ${n.quer}.`); n.agenda = { tipo: 'retorno', prox: P.t + 8 }; }
    if (r.pedir) n.pedidoFeito = true;
    if (r.saber) {
      r.saber.usado = 1;
      if (r.saber.k === 'pista' && r.saber.pid) {
        const pp = P.arc.pistas.find((x) => x.id === r.saber.pid);
        if (pp && !pp.achada) { pp.achada = true; P.arc.ultimaPistaT = P.t; out.pistaAchada = pp; out.fatos.push(`${n.nome} revelou: ${pp.t}.`); if (pp.destino) { P.arc.destino = { nome: pp.destino.nome, cena: pp.destino.cena, visitado: false }; if (!P.lugares.some((l) => l.nome === pp.destino.nome)) P.lugares.push({ nome: pp.destino.nome, cena: pp.destino.cena, r: null }); } }
      } else if (r.saber.eh_segredo) out.fatos.push(`${n.nome} revelou um segredo: ${r.saber.t}.`);
    }
    P.conv.trocas++;
    out.p1.push(p1Conversa(R, W, P, E, a, n, I, grau, r));
    if (P.luto && P.t - P.luto.t <= 12 && P.luto.nome !== n.nome) { const ml = n.tr.includes('medroso') ? `${P.luto.nome} está morto, e foram vocês... Fiquem longe de mim!` : n.tr.includes('leal') || n.tr.includes('orgulhoso') ? `Vocês mataram ${P.luto.nome}. Isso não será esquecido, e eu não vou ajudar ninguém que tem as mãos sujas assim.` : `Ouvi o que fizeram com ${P.luto.nome}. Falem rápido, e depois sumam.`; r.texto = ml + ' ' + r.texto; }
    out.falas.push({ npc: n.nome, especie: n.esp, texto: N.limpar(r.texto) });
    n.dito = (n.dito || []).concat(N.hash(r.texto) & 0xffff).slice(-12);
    out.humorFinal = n.humor;
    return r;
  }

  function fecharConversa(R, W, P, E, a, n, r, out) {
    const uid = a.char.uid, rel = relDe(n, uid);
    const c = a.char; let tipo; const dados = {};
    const sab = (n.saberes || []).find((s) => s.k === 'pista' && !s.usado);
    const pistaP = ENR.proximaPista(P);
    if (r.fim === 'hostil' || rel <= -2) tipo = 'recusa';
    else if (r.fim === 'parte') tipo = 'parte';
    else if (rel >= 2 && n.tr.some((t) => ['leal', 'bondoso', 'corajoso', 'curioso', 'brincalhao'].includes(t)) && (E.mesa.aliados || []).length < 4 && !n.recusouAliado && R.chance(0.55)) tipo = 'aliado';
    else if (pistaP && (sab || R.chance(0.7)) && rel >= -1) tipo = 'pista';
    else if (n.quer && !n.missaoPedida && R.chance(0.5)) tipo = 'missao';
    else tipo = R.chance(0.5) ? 'item' : 'parte';
    const ctx = { jog: c.nome, sr: N.genero(c) === 'f' ? 'a senhora' : 'o senhor', mundoKey: E.mundoKey, mundo: E.mundoKey };
    if (tipo === 'pista') {
      const p = ENR.entregarPista(R, W, P, E, 'npc');
      if (p) { dados.s = p.texto; out.fatos.push(`${n.nome} revelou: ${p.texto}.`); if (sab) sab.usado = 1; out.pistaAchada = P.arc.pistas.find((x) => x.id === p.id); } else tipo = 'parte';
    }
    if (tipo === 'item') { const [item, ti] = R.pick(W.loot, 'loot_f'); dados.item = item; out.ef.itens_ganhos.push({ uid: c.uid, item, tipo: ti }); }
    if (tipo === 'missao') { out.ef.missao_nova = { titulo: N.txt(`Ajudar ${n.nome}`, 70), objetivo: N.txt(n.quer, 200) }; n.missaoPedida = true; out.fatos.push(`${n.nome} pediu ajuda: ${n.quer}.`); n.agenda = { tipo: 'retorno', prox: P.t + 8 }; }
    if (tipo === 'aliado') { out.ef.aliado_novo = aliadoDe(n, R); n.status = 'aliado'; out.fatos.push(`${n.nome} se juntou ao grupo.`); }
    if (tipo === 'recusa' && r.fim === 'hostil') n.status = 'rival';
    out.falas.push({ npc: n.nome, especie: n.esp, texto: N.limpar(NPC.fecho(R, W, P, n, tipo, dados, ctx)) });
    if (tipo === 'pista' || tipo === 'item') { out.ef.relacao.push({ npc: n.nome, delta: 1 }); mudarRel(n, uid, 1); NPC.anotar(n, P.t, 'ajudou', uid, 'quando me deu o que precisava', 1); }
    P.conv = null; out.conversa = null; out.fechou = tipo;
    if (n.status === 'ativo') n.agenda = n.agenda || { tipo: R.pick(['some', 'noticia'], 'agd'), prox: P.t + R.int(6, 10) };
    return tipo;
  }

  function periciaAtq(a, I) { const r = a.rol && a.rol.pericia; return r && /Armas|Pontaria|Briga|Magia/.test(r) ? r : (I && I.int === 'magia' ? 'Magia ofensiva' : 'Armas pesadas'); }

  /** Ataque do jogador contra um NPC: vira inimigo, revida, foge ou chama a guarda. */
  function atacarNpc(R, W, P, E, a, n, out, grau) {
    const uid = a.char.uid, nomeChar = a.char.nome;
    const covarde = n.tr.includes('medroso') || /mercador|vendedor|escriba|bibliotec|dono|estalaj|aprendiz|crian|vel[ha]/i.test(n.papel);
    const guarda = /guarda|soldad|capit|sentinela|marujo|cavaleir|patrulh/i.test(n.papel);
    out.p1.push(N.limpar(R.pick([`${nomeChar} parte para cima de ${n.nome}, e o que era conversa vira briga num piscar de olhos.`, `Sem aviso, ${nomeChar} avança contra ${n.nome}. O ar muda: o lugar inteiro percebe o que acaba de acontecer.`, `${nomeChar} saca a arma contra ${n.nome}, e as palavras dão lugar ao aço.`], 'atk_npc_t')));
    for (let k = 0; k < 2; k++) out.ef.relacao.push({ npc: n.nome, delta: -1 });
    mudarRel(n, uid, -3); n.status = 'rival'; NPC.anotar(n, P.t, 'ameacou', uid, 'quando levantou a mão contra mim', 3); n.humor = covarde ? 'assustado' : 'irritado'; n.hT = P.t;
    out.fatos.push(`${nomeChar} atacou ${n.nome}, que agora é inimigo do grupo.`);
    const ja = (E.mesa.inimigos || []).some((e) => e.vida > 0 && N.norm(e.nome) === N.norm(n.nome));
    if (false && covarde && !ja) {   // desligado na 21: quem é atacado entra em combate, nunca foge sem lutar
      out.p1.push(N.limpar(`${N.cap(NPC.ref(R, n, 'nome'))} não revida: larga o que tinha nas mãos e foge aos gritos, jurando que vai chamar a guarda. O que deixou para trás é pouco, mas o recado ficou: ${nomeChar} agora tem fama de violento${aeDe(a.char) === 'a' ? 'a' : ''} por aqui.`.replace('violentoa', 'violenta')));
      out.falas.push({ npc: n.nome, especie: n.esp, texto: NPC.aplicarVoz(R, n, R.pick(['Socorro! Guardas! Estão tentando me matar!', 'Você enlouqueceu! Vou contar a todo mundo o que você fez!', 'Fiquem longe de mim! Nunca mais volto a falar com vocês!'], 'atk_foge'), { mundo: E.mundoKey }) });
      n.status = 'ausente'; n.agenda = { tipo: 'noticia', prox: P.t + 4 }; P.conv = null; out.conversa = null; out.fatos.push(`${n.nome} fugiu para chamar ajuda.`);
      out.clima = 'tensao'; P.tens = Math.min(10, P.tens + 2); return;
    }
    const modelo = { n: n.nome, g: n.g, tipo: guarda ? 'humanoide' : 'humanoide', vida: guarda ? [12, 16] : [8, 12], nota: guarda ? [9, 11] : [7, 9], tatica: covarde ? 'covarde' : (guarda ? 'bruto' : 'astuto'), esp: n.esp, prov: ['Então é assim que vai ser?! Vocês vão se arrepender disso!', 'Eu confiei em vocês! Agora vão pagar!', 'Se queriam briga, vão ter briga!', 'Eu só queria conversar, e olhem o que fizeram!'], atq: [] };
    const ini = COM.criarInimigo(R, W, P, E, modelo, [], COM.nivelMedio(E)); ini.nome = N.txt(n.nome, 30); ini.proprio = true; ini.base = n.nome;
    out.ef.inimigos_novos.push({ nome: ini.nome, tipo: ini.tipo, vida: ini.vida, nota: ini.nota });
    P.ini[ini.nome] = Object.assign({}, ini, { vida: ini.vida, vidaMax: ini.vida, vidaAntes: ini.vida });
    if (guarda || R.chance(0.35)) out.p1.push(N.limpar(R.pick([`Um apito soa ao longe: a notícia da agressão corre mais depressa que qualquer pessoa.`, `Gritos de alarme se espalham, e logo se ouvem passos apressados vindo na direção da briga.`], 'atk_alarme')));
    P.conv = null; out.conversa = null; out.novaBriga = true; out.clima = 'combate'; P.tens = Math.min(10, P.tens + 3);
  }

  const CAT_MASSA = /\b(mat(ar|o|e|em|ando)|destru\w+|acab\w+ com|elimin\w+|aniquil\w+|exterminar?|explod\w+|incendi\w+|queim\w+|arras\w+|chacin\w+|varr\w+)\b[^.!?]{0,50}\b(todos|todas|toda a|todo o|tudo|a vila|a cidade|a aldeia|todo mundo|geral|moradores|habitantes|inocentes)\b|\b(meteoro|apocalipse|chacina|genocidio|extermin\w+)\b/;
  function acaoJogador(R, W, P, E, out, acts, prim, I, grau, vivos) {
    const cena = P.cena, uid = prim.char.uid;
    let social = INT.INTENCOES_SOCIAIS.has(I.int);
    const emCombate = vivos.length > 0;
    const res = { resolveu: false, npc: null };
    const nomeChar = prim.char.nome;
    const ok = grau === 'cs' || grau === 's';
    // ataque a NPC fora de combate (ou mesmo durante, se o alvo é explícito e não é inimigo)
    if (I.int === 'atacar' && I.npcExplicito && I.npc && P.npcs[I.npc] && !/^aliado:/.test(I.npc) && P.npcs[I.npc].status !== 'ausente' && !vivos.some((v) => N.norm(v.nome) === N.norm(P.npcs[I.npc].nome))) {
      atacarNpc(R, W, P, E, prim, P.npcs[I.npc], out, grau); return res;
    }
    if (emCombate && I.int === 'viajar') I.int = 'fugir';
    if (emCombate) {
      const alvoNome = I.inimigo || (vivos[0] && vivos[0].nome);
      if ((social && !['saudar', 'despedir', 'conversar'].includes(I.int)) || ['ameacar', 'ofender', 'subornar', 'mentir', 'piada'].includes(I.int)) {
        const ini = P.ini[alvoNome] || Object.values(P.ini)[0];
        if (ini) {
          if (ok && ['ameacar', 'ofender', 'mentir'].includes(I.int) && (ini.tatica === 'covarde' || ini.vida / ini.vidaMax < 0.5) && !ini.boss) {
            out.p1.push(N.limpar(COM.fillIni(R, R.pick(['As palavras de {n} acertam onde a lâmina não chegou: {ini} hesita, olha em volta, e larga tudo o que tinha, correndo para longe.', '{Ini} ouve {n} e perde a coragem de uma vez: recua, tropeça e some entre as sombras.'], 'c_int'), ini, { n: nomeChar })));
            out.ef.inimigos_saem.push(ini.nome); ini.fugiu = true; out.fatos.push(`${ini.nome} fugiu depois de ser intimidado por ${nomeChar}.`);
            out.falas.push({ npc: ini.nome, especie: ini.esp || 'humano', texto: R.pick(['Tá bom, tá bom, eu me mando!', 'Isso não vale o meu pagamento!', 'Chega! Eu desisto!'], 'c_fuga') });
          } else out.p1.push(N.limpar(COM.fillIni(R, ok ? R.pick(['{n} diz o que precisava dizer, e {ini} hesita por um segundo, o que já ajuda os outros a ganhar espaço.', 'A voz de {n} corta o barulho da luta, e {ini} perde o ritmo, só um pouco.'], 'c_pal_ok') : R.pick(['{ini} dá uma risada curta diante das palavras de {n}, e continua como se nada tivesse sido dito.', 'O que {n} diz se perde no barulho, e {ini} nem se vira.'], 'c_pal_f'), ini, { n: nomeChar })));
        }
        return res;
      }
      if (['atacar', 'magia'].includes(I.int) || (prim.rol && /Armas|Pontaria|Briga|Magia ofensiva/.test(prim.rol.pericia))) {
        const ini = P.ini[alvoNome] || P.ini[vivos[0].nome];
        const dano = ini ? Math.max(0, (ini.vidaAntes == null ? ini.vida : ini.vidaAntes) - ini.vida) : 0;
        out.p1.push(COM.narrarAtaque(R, W, P, E, { n: nomeChar, pericia: periciaAtq(prim, I), grau, ini, dano, fracao: ini ? ini.vida / (ini.vidaMax || ini.vida || 1) : 1, morto: false, acaoPassado: I.acaoPassado }));
      } else if (I.int === 'fugir') {
        if (ok && !vivos.some((v) => v.tipo === 'chefe')) { out.p1.push(`${nomeChar} abre caminho e puxa o grupo para fora do alcance. Os inimigos ficam para trás, rosnando, mas a briga acaba por aqui.`); out.ef.inimigos_saem.push(...vivos.map((v) => v.nome)); vivos.forEach((v) => { if (P.ini[v.nome]) P.ini[v.nome].fugiu = true; }); out.fugiu = true; res.resolveu = true; out.fatos.push('O grupo fugiu de uma briga.'); }
        else out.p1.push(`${nomeChar} tenta recuar, mas ${ok ? 'o chefe bloqueia a única saída, e fugir não é uma opção' : 'os inimigos fecham a saída, e recuar custa caro'}.`);
      } else {
        const m = MAN.manejar(R, W, P, E, { I, grau, char: prim.char, obj: I.obj, poi: cena.pois && cena.pois[0] && cena.pois[0].n });
        out.p1.push(m.texto); mesclar(out.ef, m.efeitos);
        const ini = P.ini[alvoNome];
        if (ini && ['proteger', 'esconder', 'usar_item', 'quebrar', 'incendiar', 'escalar'].includes(I.int) && ok && R.chance(0.6)) { out.ef.dano_inimigo.push({ nome: ini.nome, dados: '1d4' }); out.p1.push(`O terreno e a ideia de ${nomeChar} ajudam: ${COM.refIni(ini)} sente o golpe.`); }
        if (I.int === 'usar_item' || I.int === 'incendiar' || /luz|tocha|fogo|lanterna|brilho/.test(I.n || '')) out.luz = true;
      }
      for (const x of acts.slice(1, 3)) out.p1.push(linhaExtra(R, x, analisarAcao(E, P, x)));
      return res;
    }
    if (I.int === 'viajar') {
      const v = viajar(R, W, P, E, prim, I, out);
      res.viajou = true; res.resolveu = true; out.viajou = true; out.fatos.push(`O grupo seguiu para ${v.nome}.`);
      if (!ok) out.p1.push(N.limpar(R.pick(['O caminho cobra seu preço: lama, desvios e um tropeço aqui e ali.', 'A viagem é mais dura do que parecia, e o cansaço pesa nos ombros.'], 'v_f')));
      if (grau === 'cf') out.ef.condicoes.push({ uid, condicao: 'exausto' });
      return res;
    }
    // Catástrofe: destruição em massa (meteoro, matar todos, queimar a vila). Sempre tem consequência pesada e fiel ao que o jogador escreveu.
    if (CAT_MASSA.test(N.norm(prim.texto)) && !emCombate) {
      const loc = E.mesa.local || 'a vila', grupo = E.mesa.local ? 'povo de ' + E.mesa.local : 'povo local';
      const pres = Object.values(P.npcs).filter((n) => !['morto', 'ausente'].includes(n.status));
      const frase = N.txt(prim.texto, 140).replace(/[.!?]+$/, '');
      out.ef.mana.push({ uid, qtd: -10 });
      if (ok) {
        for (const n of pres) { n.status = 'morto'; out.ef.npcs_mortos.push(n.nome); }
        out.ef.reputacao[grupo] = -5;
        out.ef.condicoes.push({ uid, condicao: 'exausto' });
        out.p1.push(N.limpar(`${nomeChar} esvazia toda a energia que tem: "${frase}". O céu se parte em um clarão, e o que vem a seguir não tem volta. ${R.pick(['O estrondo apaga todos os outros sons, e quando a poeira baixa, ' + loc + ' é só fumaça e silêncio.', 'Gritos duram poucos segundos. Depois, só o estalo das chamas e o cheiro de cinza.', 'A terra treme, o chão racha, e ninguém tem tempo de fugir.'], 'cat_s')}${pres.length ? (pres.length === 1 ? ' Entre os mortos está ' : ' Entre os mortos estão ') + pres.slice(0, 3).map((n) => n.nome).join(', ') + '.' : ''} ${nomeChar} fica de joelhos, sem forças e sem mana, com a certeza de que nada será como antes.`));
        out.fatos.push(`${nomeChar} destruiu ${loc} e matou quem estava lá. A reputação do grupo está manchada.`);
        out.clima = 'terror'; P.tens = Math.min(10, (P.tens || 0) + 3); out.tensExtra = (out.tensExtra || 0) + 2;
        out.ef.inimigos_novos.push({ nome: 'Caçador de Recompensas', tipo: 'humanoide', vida: 14, nota: 10 });
        P.ini['Caçador de Recompensas'] = { nome: 'Caçador de Recompensas', tipo: 'humanoide', vida: 14, vidaMax: 14, vidaAntes: 14, nota: 10 };
      } else {
        out.ef.reputacao[grupo] = -2;
        out.p1.push(N.limpar(`${nomeChar} tenta: "${frase}". A energia sobe, escapa do controle e se desfaz em faíscas no ar, sem alcançar ninguém. ${R.pick(['Quem estava por perto viu tudo e já corre para longe, gritando que há um louco entre eles.', 'Os moradores recuam, assustados, e ninguém vai esquecer a ameaça.'], 'cat_f')}`));
        out.ef.condicoes.push({ uid, condicao: 'exausto' });
        out.clima = 'tensao'; out.tensExtra = (out.tensExtra || 0) + 2;
      }
      return res;
    }
    let alvo = I.npc && !/^aliado:/.test(I.npc) ? P.npcs[I.npc] : null;
    const aliadoAlvo = I.npc && /^aliado:/.test(I.npc) ? (E.mesa.aliados || []).find((x) => 'aliado:' + x.nome === I.npc) : null;
    const npcCena = cena.npc && P.npcs[cena.npc] && cena.tipo !== 'perseguicao' ? P.npcs[cena.npc] : null;
    const npcConv = nomeDoNpcAtivo(P);
    if (!alvo && social) alvo = npcConv || ((['encontro', 'negociacao', 'dilema'].includes(cena.tipo) && !cena.resolvida) ? npcCena : null);
    if (alvo && alvo.status === 'rival' && !I.npcExplicito && !npcConv) alvo = null;
    let presente = null;
    if (alvo && /\b(presente|entrego|ofere[cç]o|dou|dar|entregar)\b/i.test(prim.texto) && !/moeda|\d/.test(prim.texto)) { const inv = (prim.char.inventario || []).map((x) => (typeof x === 'string' ? x : x.nome)); const normT = N.norm(prim.texto); presente = inv.find((x) => normT.includes(N.norm(x).split(' ')[0])) || null; if (presente || /presente/.test(normT)) { I.int = 'elogiar'; I.presente = true; social = true; } }
    if (social && aliadoAlvo) {
      const op = N.limpar(R.pick(['{a} responde sem hesitar: Conte comigo. Mas o passo importante é {passo}.', '{a} coça o queixo antes de falar: Eu acho que devíamos ouvir mais antes de decidir.', '{a} sorri de canto: Você sabe que eu estou do seu lado, mas escolha com cuidado.'], 'aliado_r').replace('{a}', aliadoAlvo.nome).replace('{passo}', (E.mesa.objetivo && E.mesa.objetivo.atual) || 'seguir adiante'));
      out.p1.push(N.limpar(`${nomeChar} troca algumas palavras com ${aliadoAlvo.nome}, e o companheiro responde.`));
      out.falas.push({ npc: aliadoAlvo.nome, especie: aliadoAlvo.raca === 'fera' && N.ESPECIES.includes(aliadoAlvo.especie) ? aliadoAlvo.especie : 'humano', texto: op });
      return res;
    }
    if (social && alvo && !['ausente', 'morto'].includes(alvo.status)) {
      if (I.int === 'recrutar' && alvo.status === 'aliado') { out.p1.push(`${alvo.nome} já está com o grupo.`); return res; }
      res.npc = alvo;
      const r = conversar(R, W, P, E, prim, I, grau, alvo, out);
      if (I.presente) { out.p1.push(N.limpar(`${nomeChar} estende ${presente ? (/[aãá]$/i.test(presente) ? 'a ' : 'o ') + presente.toLowerCase() : 'um presente'} a ${NPC.ref(R, alvo, 'nome')}, e o gesto não passa despercebido.`).replace('um(a) ', '')); if (presente) out.ef.itens_perdidos.push({ uid, item: presente }); if (ok) { out.ef.relacao.push({ npc: alvo.nome, delta: 1 }); mudarRel(alvo, uid, 1); NPC.anotar(alvo, P.t, 'ajudou', uid, 'quando me deu um presente', 1); out.fatos.push(`${nomeChar} presenteou ${alvo.nome}.`); } }
      for (const x of acts.slice(1, 3)) out.p1.push(linhaExtra(R, x, analisarAcao(E, P, x)));
      if (r.aliado && (E.mesa.aliados || []).length < 4) { out.ef.aliado_novo = aliadoDe(alvo, R); alvo.status = 'aliado'; out.fatos.push(`${alvo.nome} se juntou ao grupo.`); P.conv = null; out.conversa = null; res.resolveu = cena.tipo === 'encontro' || cena.tipo === 'negociacao'; out.fechou = 'aliado'; return res; }
      if (r.fim === 'hostil') { fecharConversa(R, W, P, E, prim, alvo, r, out); res.resolveu = true; return res; }
      if (r.fim === 'parte' && I.int === 'despedir') { out.p1.push(N.limpar(`${N.cap(NPC.ref(R, alvo, 'nome'))} ${R.pick(['acena e volta ao que fazia', 'se afasta sem olhar para trás', 'ergue a mão em despedida'], 'desp_g')}.`)); P.conv = null; out.conversa = null; out.fechou = 'parte'; res.resolveu = cena.tipo === 'encontro' || cena.tipo === 'negociacao'; alvo.agenda = alvo.agenda || { tipo: 'noticia', prox: P.t + R.int(6, 9) }; return res; }
      if (r.fim !== 'parte' && P.conv.trocas >= 3) {
        const prevTexto = out.falas.pop();
        fecharConversa(R, W, P, E, prim, alvo, r, out);
        const fechoFala = out.falas.pop(); const unido = N.txt(`${prevTexto.texto} ${fechoFala.texto}`, 800);
        out.falas.push(`${prevTexto.texto} ${fechoFala.texto}`.length <= 800 ? { npc: prevTexto.npc, especie: prevTexto.especie, texto: unido } : fechoFala);
        res.resolveu = true;
      } else out.conversa = alvo.nome;
      if (cena.tipo === 'negociacao') cena.prog += (grau === 'cs' ? 2 : grau === 's' ? 1 : 0);
      return res;
    }
    if (social && !alvo) {
      out.p1.push(N.limpar(`${nomeChar} fala, e as palavras ficam no ar: ${R.pick(['ninguém por perto parece ter prestado atenção', 'só o eco do lugar responde', 'quem passa finge não ouvir'], 'sv_a')}.`));
      if (ok || R.chance(0.5)) out.chamaEncontro = true;
      return res;
    }
    if (I.int === 'atacar' && !vivos.length) { const alvoA = (alvo && !['ausente', 'morto'].includes(alvo.status) ? alvo : null) || (npcConv && !['ausente', 'morto'].includes(npcConv.status) ? npcConv : null) || (npcCena && !cena.resolvida ? npcCena : null) || Object.values(P.npcs).filter((x) => x.status === 'ativo' && P.t - (x.visto || 0) <= 6 && !x.fugiu).sort((a, b) => (b.visto || 0) - (a.visto || 0))[0]; if (alvoA) { atacarNpc(R, W, P, E, prim, alvoA, out, grau); return res; } }
    // manejo genérico
    const poiHit = cena.pois && I.poi ? cena.pois.find((p) => p.n === I.poi) : null;
    const objNp = I.obj || (poiHit ? poiHit.n : null);
    const poiCena = cena.pois && cena.pois.length ? (poiHit ? poiHit.n : R.pick(cena.pois, 'man_poi').n) : null;
    const alvoCura = I.int === 'curar' ? (E.chars.slice().sort((x, y) => x.vida / x.vidaMax - y.vida / y.vidaMax)[0] || prim.char).uid : null;
    const m = MAN.manejar(R, W, P, E, { I, grau, char: prim.char, obj: objNp, poi: poiCena, alvoCura });
    out.p1.push(m.texto); mesclar(out.ef, m.efeitos);
    if (m.fato) out.fatos.push(m.fato);
    out.tensExtra = (out.tensExtra || 0) + (m.tens || 0); out.alerta = out.alerta || m.alerta;
    if (I.int === 'esconder' && ok) out.furtivo = true;
    if (I.int === 'usar_item' && I.item && ok && /t[oô]nico|po[çc][aã]o|elixir|cantil|frasco|injetor|chocolate|energ/i.test(I.item)) {
      if (/mana|ess[eê]ncia|c[eé]lula|energ/i.test(I.item)) out.ef.mana.push({ uid, qtd: 4 }); else out.ef.cura.push({ uid, dados: '1d6' });
      out.ef.itens_perdidos.push({ uid, item: I.item });
    }
    if (cena.tipo === 'pista') {
      const alvoPoi = poiHit || (cena.pois || []).find((p) => !p.usado);
      let ganho = m.prog || 0;
      if (ganho > 0 && alvoPoi) { alvoPoi.usado = 1; if ((cena.pois || []).indexOf(alvoPoi) === cena.clue) ganho += 1; }
      cena.prog += ganho;
    } else if (cena.tipo !== 'ambiental') cena.prog += (m.prog || 0);
    if (cena.tipo === 'dilema' && cena.dado && !cena.resolvida) {
      const tn = I.n || N.norm(prim.texto); let ka = false, kb = false; try { ka = new RegExp(cena.dado.ka, 'i').test(tn); kb = new RegExp(cena.dado.kb, 'i').test(tn); } catch (e) { /* ignora */ }
      const opcao = ka && !kb ? 'a' : kb && !ka ? 'b' : (ka && kb ? 'a' : (R.chance(0.5) ? 'a' : 'b'));
      out.fatos.push(opcao === 'a' ? cena.dado.fa : cena.dado.fb);
      out.p1.push(N.limpar(`A decisão está tomada, e pesa: ${(opcao === 'a' ? cena.dado.fa : cena.dado.fb).replace(/^O grupo /, 'o grupo ')}`));
      const dn = P.npcs[cena.dado.npc];
      if (dn) { const d = opcao === 'a' ? (cena.dado.ra ? 1 : 0) : (cena.dado.tickB ? -1 : 0); if (d) { out.ef.relacao.push({ npc: dn.nome, delta: d }); mudarRel(dn, uid, d); } }
      if (opcao === 'b' && cena.dado.tickB) P.arc.clock.cur = Math.min(P.arc.clock.max - 1, P.arc.clock.cur + 1);
      if (opcao === 'a' && cena.dado.tickA) P.arc.clock.cur = Math.min(P.arc.clock.max - 1, P.arc.clock.cur + 1);
      cena.prog = 99;
    }
    for (const x of acts.slice(1, 3)) out.p1.push(linhaExtra(R, x, analisarAcao(E, P, x)));
    cena.turnos++;
    if (cena.tipo === 'encontro' && !cena.resolvida && !social) { cena.ignorado = (cena.ignorado || 0) + 1; if (cena.ignorado >= 3 && npcCena) res.saiuNpc = npcCena; }
    const fim = cena.tipo === 'ambiental' ? false : (cena.prog >= cena.max || cena.turnos >= cena.limite);
    if (fim && !['emboscada', 'boss', 'encontro'].includes(cena.tipo)) res.resolveu = true;
    if (res.saiuNpc) { const n = res.saiuNpc; out.p1.push(N.limpar(`${N.cap(NPC.ref(R, n, 'nome'))} espera o quanto pode, depois ajeita as coisas e se afasta, murmurando que quem não escuta perde a chance.`)); n.agenda = { tipo: 'noticia', prox: P.t + 5 }; P.conv = null; out.conversa = null; res.resolveu = true; out.fatos.push(`${n.nome} desistiu de esperar o grupo.`); }
    return res;
  }

  function turno(R, W, P, E, out) {
    const A = P.arc;
    const vivos = sincronizar(R, E, P, W);
    const acts = E.acoes;
    const prim = acts.find((x) => !x.passou) || acts[0] || null;
    let I = null, grau = 's', resolveuCena = false;
    out.foco = E.chars[(P.foco++) % E.chars.length];
    if (prim && !prim.passou) { I = analisarAcao(E, P, prim); grau = prim.grau || 's'; }
    const antesVivos = Object.values(P.ini).filter((i) => i.vida > 0 && !i.fugiu);
    const sumiram = antesVivos.filter((i) => !vivos.some((v) => v.nome === i.nome) && !(out.ef.inimigos_saem || []).includes(i.nome));
    for (const s of sumiram) P.ini[s.nome].vida = 0;
    const venceu = sumiram.length > 0 && !vivos.length;
    if (E.gat === 'teste_grupo') {
      const f = P.cena && P.cena.dado && P.cena.dado.f;
      if (E.tgrupo && E.tgrupo.ok) out.p1.push(N.limpar(R.pick([`O grupo trabalha em conjunto, cada um cobrindo o outro, e o perigo passa sem levar nada de valor. ${R.pick(['Ofegantes, todos se olham, sujos mas inteiros.', 'Há alguns arranhões, mas nada que um bom descanso não resolva.'], 'tg_ok2')}`, 'Com disciplina e um pouco de sorte, o grupo atravessa o trecho perigoso e deixa o susto lá atrás.'], 'tg_ok')));
      else out.p1.push(N.limpar(`${f || 'O perigo cobra o seu preço.'} O grupo escapa, mas não sem marcas: ${R.pick(['roupas rasgadas, mãos esfoladas e alguns palavrões em voz baixa', 'um bom susto, alguns hematomas e muita lama', 'o orgulho ferido e o corpo dolorido'], 'tg_f2')}.`));
      if (P.cena) { P.cena.prog = 1; resolveuCena = true; }
      out.clima = 'tensao';
    } else if (E.gat === 'teste') {
      const t = E.teste; const ini = P.ultAtq && P.ini[P.ultAtq] ? P.ini[P.ultAtq] : Object.values(P.ini)[0];
      if (ini && vivos.length) out.p1.push(N.limpar(COM.narrarDefesa(R, t.char.nome, ini, t.grau)));
      else out.p1.push(N.limpar(t.grau === 'cs' || t.grau === 's' ? `${t.char.nome} reage a tempo, e o perigo passa raspando.` : `${t.char.nome} não reage a tempo, e o perigo cobra o seu preço.`));
      out.semTeste = true;
    }
    if (venceu) {
      const quem = prim ? prim.char.nome : E.chars[0].nome; const ult = sumiram[sumiram.length - 1];
      if (prim && I && /atacar|magia/.test(I.int)) out.p1.push(COM.narrarAtaque(R, W, P, E, { n: quem, pericia: periciaAtq(prim, I), grau, ini: P.ini[ult.nome], morto: true, fracao: 0, acaoPassado: I.acaoPassado }));
      const vit = COM.vitoria(R, W, P, E, quem, sumiram);
      out.p1.push(vit.texto); out.ef.itens_ganhos.push(...vit.itens);
      out.vitoria = true; out.fatos.push(`O grupo derrotou ${sumiram.map((s) => s.nome).join(' e ')}.`);
      for (const s of sumiram) { const nn = Object.values(P.npcs).find((x) => N.norm(x.nome) === N.norm(s.nome)); if (nn && P.ini[s.nome] && P.ini[s.nome].proprio) { nn.status = 'morto'; out.ef.npcs_mortos.push(nn.nome); out.ef.reputacao[E.mesa.local ? 'povo de ' + E.mesa.local : 'povo local'] = -2; out.fatos.push(`${nn.nome} foi morto pelo grupo, e a notícia vai correr.`); P.luto = { nome: nn.nome, t: P.t }; for (const o of Object.values(P.npcs)) if (o.status === 'ativo') { for (const c of E.chars) mudarRel(o, c.uid, -1); o.humor = o.tr.includes('medroso') ? 'assustado' : 'irritado'; o.hT = P.t; } } }
      if (P.cena && P.cena.tipo === 'boss') { A.resolvido = true; out.bossDerrotado = true; }
      resolveuCena = true; P.ini = {}; P.atq = {}; out.clima = 'vitoria'; P.tens = Math.max(2, P.tens - 4);
    } else if (E.gat === 'continuar' || !prim) {
      if (!vivos.length && E.gat !== 'teste' && E.gat !== 'teste_grupo') {
        const npc = nomeDoNpcAtivo(P);
        if (npc && P.conv) { out.p1.push(N.limpar(`${N.cap(NPC.ref(R, npc, 'nome'))} ${NPC.gesto(R, npc, npc.humor)} e espera, em silêncio, que alguém retome a conversa.`)); out.conversa = npc.nome; npc.silencios = (npc.silencios || 0) + 1; if (npc.silencios >= 2) { npc.humor = 'desconfiado'; out.falas.push({ npc: npc.nome, especie: npc.esp, texto: NPC.aplicarVoz(R, npc, R.pick(['Estão calados por quê? Se não tem nada a dizer, eu tenho o que fazer.', 'O silêncio de vocês me incomoda mais do que qualquer pergunta.', 'Falem de uma vez, ou eu sigo meu caminho.'], 'sil_f'), { mundo: E.mundoKey }) }); } }
        else out.p1.push(N.limpar(`O momento de calma se estende, e o grupo aproveita para notar o que antes passava batido. ${R.pick(['O tempo, porém, não espera ninguém.', 'Nada fica parado por muito tempo.', 'O mundo, de qualquer jeito, continua andando.'], 'cont_f')}`));
        P.cena.turnos++; P.cena.prog += 1;
        const gp = out.foco ? ganchoPessoal(R, out.foco) : null; if (gp) out.p1.push(N.cap(gp) + '.');
      }
    } else if (E.gat !== 'teste' && E.gat !== 'teste_grupo') {
      const res = acaoJogador(R, W, P, E, out, acts, prim, I, grau, vivos);
      if (res) resolveuCena = resolveuCena || res.resolveu;
    }
    return { vivos, I, a: prim, grau, resolveuCena, venceu };
  }

  function montar(E, P, R, W) {
    const out = novaResp();
    P.t++;
    garantirArco(R, W, P, E);
    if (E.gat === 'abertura' || E.gat === 'abertura_saga') { sincronizar(R, E, P, W); abertura(R, W, P, E, out); return finalizar(E, P, R, W, out); }
    const A = P.arc;
    const t = turno(R, W, P, E, out);
    let vivosAgora = (E.mesa.inimigos || []).filter((e) => e && e.vida > 0).filter((e) => !out.ef.inimigos_saem.includes(e.nome) && !(P.ini[e.nome] && P.ini[e.nome].fugiu));
    if (out.ef.inimigos_novos.length) vivosAgora = vivosAgora.concat(out.ef.inimigos_novos.map((i) => Object.assign({ vidaMax: i.vida }, i)));
    if (out.vitoria) vivosAgora = [];
    // reação dos inimigos
    if (vivosAgora.length) {
      const lista = vivosAgora.map((v) => Object.assign({}, P.ini[v.nome] || {}, v));
      const aptos = E.chars.filter((c) => !(c.condicoes || []).includes('caído'));
      const alvoChar = (aptos.length ? aptos : E.chars).slice().sort((x, y) => (P.atq[x.uid] || -9) - (P.atq[y.uid] || -9))[0];
      const rc = COM.reacao(R, W, P, E, lista, alvoChar, { luz: out.luz, semTeste: out.semTeste || out.novaBriga });
      if (rc.texto) out.p2.push(N.limpar(rc.texto));
      out.falas.push(...rc.falas);
      if (rc.teste && !out.teste) out.teste = rc.teste;
      for (const s of rc.saem) { out.ef.inimigos_saem.push(s); if (P.ini[s]) P.ini[s].fugiu = true; out.fatos.push(`${s} fugiu da luta.`); }
      for (const nv of rc.novos) { out.ef.inimigos_novos.push({ nome: nv.nome, tipo: nv.tipo, vida: nv.vida, nota: nv.nota }); P.ini[nv.nome] = Object.assign({}, nv, { vidaMax: nv.vida, vidaAntes: nv.vida }); }
      if (rc.danoLuz) out.ef.dano_inimigo.push({ nome: rc.danoLuz, dados: '1d4' });
      out.ef.condicoes.push(...(rc.condicoes || []));
      if (rc.teste) P.ultAtq = (lista[0] && lista[0].nome) || null;
      if (rc.clima) out.clima = rc.clima;
      out.combate = true;
      if ((E.mesa.aliados || []).length && R.chance(0.45)) { const al = R.pick(E.mesa.aliados, 'al_c'); out.falas.push({ npc: al.nome, especie: al.raca === 'fera' && N.ESPECIES.includes(al.especie) ? al.especie : 'humano', texto: N.limpar(COM.opiniaoAliado(R, al, lista, objetivoAtual(P))) }); }
    }
    for (const v of vivosAgora) if (P.ini[v.nome]) { P.ini[v.nome].vidaAntes = v.vida; P.ini[v.nome].vida = v.vida; }
    const resolveu = t.resolveuCena;
    const cena = P.cena;
    let transicao = null;
    if (out.chamaEncontro && !vivosAgora.length) transicao = ENR.abrirCena(R, W, P, E, 'encontro', {});
    if (resolveu && cena && !cena.resolvida && !out.vitoria && !out.fugiu && !out.viajou) {
      const rs = ENR.resolver(R, W, P, E, null);
      out.concluida = true;
      if (rs.pista) out.pistaAchada = P.arc.pistas.find((x) => x.id === rs.pista.id);
      if (rs.texto) out.p2.push(rs.texto);
      mesclar(out.ef, rs.efeitos); out.fatos.push(...(rs.fatos || []));
      out.resumoCena = N.limpar(`${ENR.TIT_CENA[cena.tipo]}: ${out.fatos.slice(-2).join(' ')}`).slice(0, 500);
      if (rs.xp) E.chars.slice(0, 2).forEach((c) => out.ef.xp.push({ uid: c.uid, qtd: rs.xp, motivo: 'superou um perigo' }));
      if (cena.tipo === 'pista' && rs.pista) out.p1.push(N.limpar(R.pick([`Peça por peça, o quadro se fecha: ${rs.pista.texto}.`, `A resposta aparece, finalmente: ${rs.pista.texto}.`, `Um detalhe se encaixa no outro, e fica claro que ${rs.pista.texto}.`], 'pista_r')));
      else if (rs.pista && ['descoberta', 'perseguicao', 'negociacao'].includes(cena.tipo)) out.p1.push(N.limpar(`No fim das contas, o que o grupo conseguiu aqui mostra que ${rs.pista.texto}.`));
    }
    if ((out.vitoria || out.fugiu || out.viajou) && cena && !cena.resolvida) { cena.resolvida = true; A.feitas = (A.feitas || 0) + 1; out.concluida = true; out.resumoCena = N.limpar(out.vitoria ? `Vitória em combate. ${out.fatos.slice(-1).join(' ')}` : out.fatos.slice(-1).join(' ')).slice(0, 500); }
    if (out.fechou && cena && !cena.resolvida && ['encontro', 'negociacao'].includes(cena.tipo)) { cena.resolvida = true; A.feitas = (A.feitas || 0) + 1; out.concluida = true; }
    if (out.novaBriga) out.concluida = false;
    if ((out.fechou || out.concluida) && cena && cena.resolvida) out.concluida = true;
    // relógio do vilão
    if (((P.t - (P.tickT || 0) >= 4) || out.alerta) && !A.resolvido && !(cena && cena.tipo === 'boss') && !vivosAgora.length) {
      P.tickT = P.t; const tk = ENR.tickRelogio(R, W, P, E, 'tempo');
      if (tk) { out.p2.push(N.limpar(tk.texto)); if (tk.fato) out.fatos.push(tk.fato); out.marco = true; if (tk.estourou) { out.estourou = true; P.tens = Math.min(10, P.tens + 2); } }
    }
    for (const f of P.farsas.slice()) if (f.quando <= P.t && !out.conversa && !vivosAgora.length) {
      const n = P.npcs[f.npc]; P.farsas.splice(P.farsas.indexOf(f), 1); if (!n) continue;
      out.p2.push(N.limpar(`Algo não bate: o que ${n.nome} contou sobre o rastro era falso, e o grupo só percebe agora que ${NPC.ref(R, n, 'nome')} mentiu.`));
      out.fatos.push(`${n.nome} mentiu sobre uma pista.`); out.ef.relacao.push({ npc: n.nome, delta: -1 }); mudarRel(n, E.chars[0].uid, -1); NPC.anotar(n, P.t, 'mentiu', null, '', 1); n.humor = 'neutro'; break;
    }
    for (const n of Object.values(P.npcs)) if (n.agenda && n.agenda.prox <= P.t && (n.status === 'ativo' || n.status === 'ausente' || n.status === 'rival') && !vivosAgora.length && !out.conversa && !transicao && !(cena && cena.tipo === 'boss') && !out.agendou) {
      out.agendou = true;
      if (n.agenda.tipo === 'some') { n.status = 'ausente'; out.p2.push(N.limpar(`Enquanto isso, ${NPC.ref(R, n, 'nome')} some do lugar sem dizer nada: dizem que foi para ${(P.lugares.find((l) => l.nome !== E.mesa.local) || { nome: A.lugarVilao }).nome}.`)); out.fatos.push(`${n.nome} sumiu da vista de todos.`); }
      else if (n.status === 'rival' || n.status === 'ausente') { out.p2.push(N.limpar(`Corre a notícia de que ${n.nome} anda falando mal do grupo por aí, e o nome de vocês já não é recebido com a mesma boa vontade.`)); out.fatos.push(`${n.nome} espalhou histórias contra o grupo.`); n.status = 'rival'; }
      else if (n.agenda.tipo === 'retorno') { out.p2.push(N.limpar(`${N.cap(NPC.ref(R, n, 'nome'))} reaparece, ofegante.`)); out.falas.push({ npc: n.nome, especie: n.esp, texto: N.limpar(NPC.aplicarVoz(R, n, R.pick(['E então, conseguiram o que combinamos? O tempo está acabando.', 'Lembram do que eu pedi? Não deixem para depois.'], 'ret_f'), { mundo: E.mundoKey })) }); n.visto = P.t; P.conv = { npc: n.id, trocas: 0, desde: P.t }; out.conversa = n.nome; }
      else { out.p2.push(N.limpar(`${N.cap(NPC.ref(R, n, 'nome'))} aparece, apressad${n.g === 'f' ? 'a' : 'o'}, trazendo notícias: ${R.tpl(R.pick(W.rumores, 'ag_r'), { coisa: A.coisa, lugar: (P.lugares[0] || { nome: A.lugarVilao }).nome, vilao: A.vilao.nome, perigo: A.perigo })}.`)); n.visto = P.t; P.conv = { npc: n.id, trocas: 0, desde: P.t }; out.conversa = n.nome; }
      n.agenda = null; break;
    }
    if (out.concluida && !out.novaBriga && !transicao) {
      if (A.resolvido && !out.epilogo) transicao = abrirEpilogo(R, W, P, E, out);
      else {
        ENR.atualizarEtapa(P);
        let tipo = ENR.escolherProximaCena(R, W, P, E);
        if (out.viajou) { tipo = (A.etapa >= 6 && !A.resolvido) ? 'boss' : (ENR.proximaPista(P) && ENR.pistasAchadas(P) < 3 ? 'pista' : (R.chance(0.5) ? 'pista' : 'encontro')); }
        if (tipo === 'emboscada' && vivosAgora.length) tipo = 'pista';
        transicao = ENR.abrirCena(R, W, P, E, tipo, {});
        if (tipo === 'emboscada' && A.twist === 1) aplicarReviravolta(R, W, P, E, out, transicao);
      }
    }
    if (transicao) {
      if (transicao.texto) out.p2.push(transicao.texto);
      out.falas.push(...(transicao.falas || []));
      if (transicao.grupo && transicao.grupo.length) {
        for (const g of transicao.grupo.slice(0, 4)) { if (out.ef.inimigos_novos.length >= 4) break; out.ef.inimigos_novos.push({ nome: g.nome, tipo: g.tipo, vida: g.vida, nota: g.nota }); P.ini[g.nome] = Object.assign({}, g, { vidaMax: g.vida, vidaAntes: g.vida }); out.fatos.push(`${g.nome} entrou na luta.`); }
        const alvoChar = E.chars[R.int(0, E.chars.length - 1)]; const g0 = transicao.grupo[0];
        const tat = COM.TATICA[g0.boss ? 'chefe' : g0.tatica] || COM.TATICA.bruto;
        if (!out.teste) { out.teste = { uid: alvoChar.uid, pericia: R.pick(tat.teste, 'tt_i'), dificuldade: 'complexa', nota: N.clamp(g0.nota - 1, 7, 12), motivo: `escapar do primeiro ataque de ${g0.nome}`.slice(0, 120), alvo: null, dano_se_falhar: g0.boss ? '1d6' : tat.dano }; P.atq[alvoChar.uid] = P.t; P.ultAtq = g0.nome; }
      }
      if (transicao.teste_grupo && !out.teste) out.teste_grupo = transicao.teste_grupo;
      if (transicao.conversa) out.conversa = transicao.conversa;
      if (transicao.clima) out.clima = out.clima || transicao.clima;
      out.novaCena = true;
      if (transicao.efeitos) mesclar(out.ef, transicao.efeitos);
    } else if (!out.p2.length && !out.combate) {
      out.p2.unshift(ENR.situacao(R, W, P, E, null));
    }
    const alvoT = ENR.ALVO_TENS[Math.min(ENR.ALVO_TENS.length - 1, A.etapa)];
    if (!vivosAgora.length && !out.marco && !transicao && P.tens + 2 < alvoT && R.chance(0.4) && P.t % 2 === 1 && (!P.cena || P.cena.tipo !== 'descanso')) { out.p2.push(N.limpar(ENR.complicacao(R, W, P, E, P.tens < 3 ? 'baixa' : 'media'))); out.alerta = true; }
    if (out.foco && R.chance(0.35) && E.chars.length > 1) { const gp = ganchoPessoal(R, out.foco); if (gp && (!t.a || t.a.char.uid !== out.foco.uid)) out.p2.push(N.cap(gp) + '.'); }
    if (out.conversa && R.chance(0.4)) {
      const outro = Object.values(P.npcs).find((x) => x.status === 'ativo' && x.nome !== out.conversa && P.t - (x.visto || 0) <= 12 && x.visto > 0);
      if (outro && out.falas.length < 3) out.falas.push({ npc: outro.nome, especie: outro.esp, texto: N.limpar(NPC.aparte(R, outro, out.conversa, E.chars[0].nome, { mundo: E.mundoKey })) });
      else if ((E.mesa.aliados || []).length && out.falas.length < 3) { const al = R.pick(E.mesa.aliados, 'al_a'); out.falas.push({ npc: al.nome, especie: al.raca === 'fera' && N.ESPECIES.includes(al.especie) ? al.especie : 'humano', texto: N.limpar(R.pick(['Eu não confio nem um pouco em quem fala bonito demais.', 'Ouça tudo, mas decida você. Eu estou com você de qualquer jeito.', 'Se precisar de apoio, é só olhar para mim.'], 'al_ap')) }); }
    }
    return finalizar(E, P, R, W, out);
  }

  function abrirEpilogo(R, W, P, E, out) {
    const A = P.arc; out.epilogo = true;
    const nj = E.chars.map((c) => c.nome); const lista = nj.length > 1 ? nj.slice(0, -1).join(', ') + ' e ' + nj[nj.length - 1] : nj[0];
    const cust = R.pick([`o preço da vitória foi alto: ${A.coisa} se perdeu para sempre`, 'nem todos saíram intactos, e há perdas que nenhuma comemoração apaga', 'a paz que volta traz junto um vazio que ninguém sabe preencher ainda', 'por trás do alívio, fica a certeza de que alguém lá fora ainda guarda rancor'], 'ep_cost');
    out.p1.push(N.limpar(`${A.vilao.nome} está derrotado, e ${cust}.`));
    const hook = R.pick(['Mas, entre os pertences do derrotado, há um bilhete sem assinatura, com um nome que ninguém conhece.', 'Mesmo assim, ao longe, uma luz que não existia antes se acende, e todos sentem que a história está longe do fim.', 'Pouco depois, um mensageiro chega com notícias de outro canto do mundo, e é impossível ignorar o que ele conta.'], 'ep_hook');
    const texto = N.limpar(`${lista} respiram, enfim. ${hook}`);
    P.cena = { tipo: 'epilogo', cenaTipo: E.cenaTipo, turnos: 0, prog: 0, max: 1, limite: 3, pois: ENR.poisDaCena(R, E.cenaTipo, 3), resolvida: false, t0: P.t };
    out.fatos.push(`${A.vilao.nome} foi vencido, mas ${cust}.`);
    const mt = (E.mesa.missoes || []).find((m) => !m.feita && m.titulo === A.missaoTitulo) || (E.mesa.missoes || []).find((m) => !m.feita);
    if (mt) out.ef.missao_concluida = mt.titulo;
    E.chars.slice(0, 2).forEach((c) => out.ef.xp.push({ uid: c.uid, qtd: 15, motivo: 'missão concluída' }));
    return { texto, falas: [], clima: 'vitoria', efeitos: {} };
  }
  function aplicarReviravolta(R, W, P, E, out, tr) {
    const A = P.arc; A.twist = 2;
    const cand = Object.values(P.npcs).filter((n) => n.status === 'ativo' || n.status === 'aliado');
    const traidor = cand.find((n) => n.tr.some((t) => ['mentiroso', 'ambicioso', 'ganancioso'].includes(t)) && (n.relBase || 0) >= 0) || cand.sort((a, b) => (b.n || 0) - (a.n || 0))[0];
    if (!traidor) return;
    A.traidor = traidor.id; traidor.status = 'rival';
    const pp = A.pistas.find((x) => x.id === 'traidor'); if (pp) pp.achada = true;
    tr.texto += ' ' + N.limpar(`E, entre os atacantes, aparece ${traidor.nome}, ${traidor.papel}, que até então parecia estar do lado do grupo.`);
    tr.falas = tr.falas || []; tr.falas.unshift({ npc: traidor.nome, especie: traidor.esp, texto: NPC.aplicarVoz(R, traidor, `Nada pessoal, mas ${A.vilao.nome} paga melhor. ${A.vilao.bordao || ''}`, { mundo: E.mundoKey }) });
    for (let i = 0; i < 3; i++) out.ef.relacao.push({ npc: traidor.nome, delta: -1 });
    out.fatos.push(`${traidor.nome} traiu o grupo e serve a ${A.vilao.nome}.`);
    NPC.anotar(traidor, P.t, 'abandonou', null, 'quando mais precisei', 3);
  }

  function fixCase(txt, E, P) {
    const nomes = new Set();
    for (const n of Object.values(P.npcs)) nomes.add(n.nome);
    for (const i of Object.values(P.ini)) if (i.proprio) nomes.add(i.nome);
    for (const l of P.lugares) nomes.add(l.nome);
    for (const c of E.chars) nomes.add(c.nome);
    for (const a of E.mesa.aliados || []) nomes.add(a.nome);
    if (P.arc) nomes.add(P.arc.vilao.nome.replace(/^(O|A|Os|As) /, ''));
    for (const nm of nomes) { if (!nm || nm.length < 4 || !/[A-ZÁÉÍÓÚ]/.test(nm[0])) continue; const re = new RegExp('(^|[^\\wÀ-ÿ])' + nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\wÀ-ÿ])', 'gi'); txt = txt.replace(re, (m, p1) => p1 + nm); }
    return txt;
  }
  function finalizar(E, P, R, W, out) {
    const A = P.arc; const saga = E.mesa.saga; let sagaOut = null;
    if (saga) {
      sagaOut = {};
      if (E.gat === 'abertura_saga') { sagaOut.titulos = ENR.titulosSaga(R, W, P, E); sagaOut.arcos = ENR.arcosSaga(P, W); sagaOut.novo_capitulo = N.txt(ENR.tituloCapitulo(R, W, P, E, 'encontro'), 60); sagaOut.plano = ENR.planoCapitulo(R, W, P, E); }
      else {
        const nCap = saga.turnosCap != null ? saga.turnosCap : 0; const cena = P.cena || {};
        const fimCena = out.concluida || out.novaCena; const livro = saga.livro || 1, cap = saga.capitulo || 1;
        if (P.arcFechado && nCap >= 8 && cap >= 4 && !saga.fim) {
          if (livro < 3) {
            sagaOut.livro_concluido = true;
            const prox = P.arcProx || ENR.novoArco(R, W, P, E, livro);
            out.p1.push(N.limpar(livro === 1 ? `Assim termina o Livro I: a vitória veio, mas custou caro, e ${prox.vilao.nome} já observa de longe, como quem sabe que ${A.vilao.nome} era só a primeira sombra.` : `Assim termina o Livro II: o que parecia um triunfo ruiu, ${prox.vilao.nome} deixou claro quem manda de verdade, e o grupo se vê dividido entre a dúvida e a coragem.`));
            out.fatos.push(`${prox.vilao.nome} se revelou uma ameaça maior.`);
            P.arc = prox; P.arc.camada = livro; P.livro = livro + 1; P.arcFechado = false; P.arcProx = null; P.cena = null;
            sagaOut.novo_capitulo = N.txt(ENR.tituloCapitulo(R, W, P, E, 'encontro'), 60); sagaOut.plano = ENR.planoCapitulo(R, W, P, E);
          } else { sagaOut.fim = true; out.p1.push(N.limpar(`E assim, com a última página virada, a história chega ao fim. O que o grupo escolheu pelo caminho ficou gravado no mundo, e ${A.vilao.nome} é só uma lembrança que os mais velhos contam aos mais novos.`)); }
        } else if (fimCena && nCap >= 8 && !(cena.tipo === 'boss' && !A.resolvido)) {
          sagaOut.novo_capitulo = N.txt(ENR.tituloCapitulo(R, W, P, E, P.rec[P.rec.length - 2] || 'pista'), 60); sagaOut.plano = ENR.planoCapitulo(R, W, P, E);
        }
        if (!sagaOut.plano && (!saga.plano || nCap === 0)) sagaOut.plano = ENR.planoCapitulo(R, W, P, E);
      }
    }
    if (out.epilogo) { P.arcFechado = true; P.arcProx = ENR.novoArco(R, W, P, E, (A.camada || 0) + 1); }
    if (P.arcFechado && !saga && P.cena && P.cena.tipo === 'epilogo' && !out.epilogo && P.cena.turnos >= 1) {
      P.arc = P.arcProx || ENR.novoArco(R, W, P, E, (A.camada || 0) + 1); P.arcFechado = false; P.arcProx = null;
      out.p2.push(N.limpar(`${R.pick(['Passam-se alguns dias de paz.', 'O tempo corre, e a poeira assenta.'], 'novo_arc')} Então algo novo se mexe: ${P.arc.vilao.nome}, ${P.arc.vilao.desc}, começa a ser mencionado em cada conversa.`));
      out.ef.missao_nova = { titulo: N.txt(`Deter ${P.arc.vilao.nome}`, 70), objetivo: N.txt(`Impedir que ${P.arc.vilao.nome} consiga ${P.arc.vilao.plano}.`, 200) }; P.arc.missaoTitulo = out.ef.missao_nova.titulo; P.cena = null;
    }
    if (P.cena && P.cena.tipo === 'epilogo' && !out.epilogo) { P.cena.turnos++; if (P.cena.turnos >= 2 && !P.cena.resolvida) { P.cena.resolvida = true; out.concluida = true; } }
    const arcoAtual = P.arc;
    const base = P.cena ? ENR.BASE_TENS[P.cena.tipo] || 4 : 4;
    P.tens = N.clamp(Math.round(P.tens * 0.55 + base * 0.45 + (out.tensExtra || 0) + (out.combate ? 1 : 0)), 0, 10);
    const clima = ENR.climaDe(R, W, P, E, { vitoria: out.vitoria, romance: out.clima === 'romance', humor: out.humorFinal, furtivo: out.furtivo });
    if (!out.clima || out.clima === 'aventura' || out.clima === 'taverna') out.clima = out.clima === 'romance' ? 'romance' : clima;
    if (out.vitoria) out.clima = 'vitoria';
    if (!N.CLIMAS.includes(out.clima)) out.clima = 'aventura';
    let p1 = out.p1.filter(Boolean).join(' '); let p2 = out.p2.filter(Boolean).join(' ');
    if (!p1) p1 = N.limpar(ENR.sentido(R, E.cenaTipo, P));
    if (!p2) p2 = N.limpar(ENR.situacao(R, W, P, E, null));
    const objetivo = out.objetivo || { principal: (E.mesa.objetivo && E.mesa.objetivo.principal) || N.txt(`Impedir que ${arcoAtual.vilao.nome} consiga ${arcoAtual.vilao.plano}; se falharem, ${ENR.PERDA[E.mundoKey] || ENR.PERDA.livre}.`, 180), atual: N.txt(objetivoAtual(P), 160) };
    const fatos = N.uniq(out.fatos.map((f) => N.limpar(f)).filter(Boolean)).slice(0, 4);
    for (const f of fatos) P.fatosL.push(f); P.fatosL = P.fatosL.slice(-8);
    const resumo = N.txt(((E.mesa.resumo ? E.mesa.resumo + ' ' : '') + fatos.join(' ')).slice(-690), 700);
    const sug = montarSugestoes(R, W, P, E, out);
    P.sugAnt = P.sugAnt.concat(sug.map((s) => s.texto)).slice(-9);
    const fichas = [...new Set(out.npcsFicha.concat(P.novosNpcs || []))].map((id) => P.npcs[id]).filter(Boolean).slice(0, 3).map((n) => ({ nome: n.nome, especie: n.esp, papel: N.txt(n.papel, 140), quer: N.txt(n.quer, 140), jeito: N.txt(JEITOS[n.jeito] || JEITOS.normal, 140), segredo: N.txt(n.segredo, 140) }));
    const atoPage = (E.mesa.enredo && E.mesa.enredo.atoAtual) || 1;
    const atoMeu = A.etapa >= 5 ? 3 : A.etapa >= 3 ? 2 : 1;
    const enredo = { cena_concluida: Boolean(out.concluida), avancar_ato: atoMeu > atoPage && Boolean(out.concluida), ajuste: out.concluida ? N.txt(`O plano incorpora as escolhas do grupo: ${(fatos[0] || 'a última decisão').slice(0, 150)}`, 220) : '', proximas_cenas: proximasCenas(P) };
    const resp = {
      narracao: N.txt(fixCase(`${p1}\n\n${p2}`, E, P), 3000),
      falas: dedupeNome(out.falas).filter((f) => f.texto).slice(0, 3).map((f) => ({ npc: N.txt(f.npc, 40), especie: N.ESPECIES.includes(f.especie) ? f.especie : 'humano', texto: N.txt(f.texto, 800) })),
      conversa: out.conversa || null, sugestoes: sug, objetivo,
      fatos_novos: fatos.map((t) => ({ tipo: /traiu|aliado|junt/.test(t) ? 'npc' : /prometeu/.test(t) ? 'promessa' : /derrot|entrou na luta|fugiu/.test(t) ? 'inimigo' : 'fato', referencia: (t.match(/[A-ZÁÉÍÓÚ][\wÀ-ÿ'-]+(?: [A-ZÁÉÍÓÚ][\wÀ-ÿ'-]+)?/) || [''])[0].slice(0, 40), texto: N.txt(t, 180) })),
      npcs_ficha: fichas, efeitos: out.ef, resumo, resumo_cena: out.resumoCena || '', enredo, clima: out.clima,
      teste: out.teste || null, teste_grupo: !out.teste && out.teste_grupo ? out.teste_grupo : null,
    };
    if (sagaOut) resp.saga = sagaOut;
    return resp;
  }

  function montarSugestoes(R, W, P, E, out) {
    const conv = out.conversa && P.conv && P.npcs[P.conv.npc];
    const vivos = (E.mesa.inimigos || []).filter((e) => e && e.vida > 0 && !out.ef.inimigos_saem.includes(e.nome) && !(P.ini[e.nome] && P.ini[e.nome].fugiu)).concat(out.ef.inimigos_novos.map((i) => Object.assign({ vidaMax: i.vida }, i)));
    const A = P.arc; let cands;
    if (vivos.length && !out.vitoria) cands = sugCombate(R, W, P, E, vivos);
    else if (conv) {
      const vars = { n: NPC.primeiroNome(conv.nome), destino: A.destino ? A.destino.nome : A.lugarVilao, coisa: A.coisa, vilao: A.vilao.nome };
      const falas = sugContexto(R, conv, out, vars).concat(sugConversa(R, W, P, E, conv, vars));
      const pois = (P.cena && P.cena.pois) || [];
      const acs = R.sample(ACAO_FIM, 3).map((x) => sg(R, N.limpar(R.tpl(x[0], { n: NPC.primeiroNome(conv.nome), poi: pois.length ? R.pick(pois, 'af_poi').n : 'o lugar', destino: A.destino ? A.destino.nome : (P.lugares.find((l) => l.nome !== E.mesa.local) || { nome: 'a estrada' }).nome, passo: (objetivoAtual(P) || 'o próximo passo').slice(0, 60) })), x[1], x[2]));
      cands = falas.concat(acs, sugGeral(R, W, P, E));
    } else cands = sugGeral(R, W, P, E);
    return escolherSugestoes(R, W, P, E, cands, Boolean(conv && !vivos.length));
  }

  const PROIB = /undefined|NaN|\[object/g;
  const CAMPOS_TXT = new Set(['narracao', 'texto', 'objetivo', 'principal', 'atual', 'resumo', 'resumo_cena', 'ajuste', 'titulo', 'motivo', 'quer', 'segredo', 'jeito', 'papel', 'referencia', 'plano', 'novo_capitulo']);
  function higienizar(o, k) {
    if (typeof o === 'string') { const s = o.replace(PROIB, ''); return CAMPOS_TXT.has(k) ? N.limpar(s).replace(/\.\.(?!\.)/g, '.').replace(/(\b(?:com|de|por|contra|sobre|ao|a|e|para|que|do|da|dos|das|pelo|pela|no|na|como|se|seu|sua|tem|ver) )(O|A|Os|As) (?=[A-ZÁÉÍÓÚ])/g, (m, p1, art) => p1 + art.toLowerCase() + ' ') : s; }
    if (Array.isArray(o)) return o.map((x) => higienizar(x, k));
    if (o && typeof o === 'object') { const r = {}; for (const [kk, v] of Object.entries(o)) r[kk] = higienizar(v, kk); return r; }
    return o;
  }
  function validar(resp, E) {
    const uids = new Set(E.chars.map((c) => c.uid));
    const ef = resp.efeitos; const lim = (a, n) => (Array.isArray(a) ? a.slice(0, n) : []);
    ef.dano = lim(ef.dano, 4).filter((d) => uids.has(d.uid)).map((d) => ({ uid: d.uid, dados: /^\d+d\d+$/.test(d.dados) ? d.dados : '1d4', motivo: N.txt(d.motivo || '', 60) }));
    ef.cura = lim(ef.cura, 4).filter((d) => uids.has(d.uid)).map((d) => ({ uid: d.uid, dados: /^\d+d\d+$/.test(d.dados) ? d.dados : '1d4' }));
    ef.xp = lim(ef.xp, 2).filter((d) => uids.has(d.uid)).map((d) => ({ uid: d.uid, qtd: N.clamp(d.qtd, 5, 20), motivo: N.txt(d.motivo || 'marco da história', 40) }));
    ef.moedas = lim(ef.moedas, 2).filter((d) => uids.has(d.uid) && d.qtd).map((d) => ({ uid: d.uid, qtd: N.clamp(d.qtd, -50, 50) }));
    ef.itens_ganhos = lim(ef.itens_ganhos, 3).filter((d) => uids.has(d.uid) && d.item).map((d) => ({ uid: d.uid, item: N.txt(d.item, 40), tipo: ['arma', 'armadura', 'amuleto', 'consumivel', 'outro'].includes(d.tipo) ? d.tipo : 'outro' }));
    ef.itens_perdidos = lim(ef.itens_perdidos, 3).filter((d) => uids.has(d.uid) && d.item);
    ef.condicoes = lim(ef.condicoes, 4).filter((d) => uids.has(d.uid) && ['ferido', 'envenenado', 'assustado', 'exausto', 'inspirado', 'atordoado'].includes(d.condicao));
    const existentes = new Set((E.mesa.inimigos || []).map((e) => N.norm(e.nome))); const vistos = new Set();
    ef.inimigos_novos = lim(ef.inimigos_novos, 4).filter((e) => { const k = N.norm(e.nome); if (!e.nome || existentes.has(k) || vistos.has(k)) return false; vistos.add(k); return true; }).map((e) => ({ nome: N.txt(e.nome, 30), tipo: ['fera', 'humanoide', 'monstro', 'espirito', 'chefe'].includes(e.tipo) ? e.tipo : 'monstro', vida: N.clamp(e.vida, 4, e.tipo === 'chefe' ? 60 : 30), nota: N.clamp(e.nota, 4, 19) }));
    ef.dano_inimigo = lim(ef.dano_inimigo, 3).filter((d) => d && d.nome);
    ef.inimigos_saem = lim(ef.inimigos_saem, 6);
    ef.relacao = lim(ef.relacao, 3).filter((d) => d.npc && (d.delta === 1 || d.delta === -1));
    ef.mana = lim(ef.mana, 4).filter((d) => uids.has(d.uid)).map((d) => ({ uid: d.uid, qtd: N.clamp(d.qtd, -10, 10) }));
    ef.npcs_mortos = lim(ef.npcs_mortos, 4).filter((x) => typeof x === 'string').map((x) => N.txt(x, 40));
    { const rp = {}; for (const [k, v] of Object.entries(ef.reputacao || {}).slice(0, 3)) if (typeof v === 'number' && v) rp[N.txt(k, 40)] = N.clamp(v, -5, 5); ef.reputacao = rp; }
    ef.aliado_sai = []; ef.dano_aliado = lim(ef.dano_aliado, 3); ef.cura_aliado = lim(ef.cura_aliado, 3);
    if (ef.aliado_novo && typeof ef.aliado_novo === 'object') { const a = ef.aliado_novo; ef.aliado_novo = { nome: N.txt(a.nome, 30), raca: ['humano', 'elfo', 'anao', 'meioorc', 'pequenino', 'fera'].includes(a.raca) ? a.raca : 'humano', arquetipo: ['guerreiro', 'ladino', 'diplomata', 'erudito', 'cacador', 'mistico'].includes(a.arquetipo) ? a.arquetipo : 'diplomata', idade: N.txt(a.idade || '30', 6), ...(a.especie ? { especie: a.especie } : {}) }; } else ef.aliado_novo = null;
    if (ef.missao_nova && ef.missao_nova.titulo) ef.missao_nova = { titulo: N.txt(ef.missao_nova.titulo, 70), objetivo: N.txt(ef.missao_nova.objetivo || '', 200) }; else ef.missao_nova = null;
    if (typeof ef.missao_concluida !== 'string') ef.missao_concluida = null;
    if (ef.cena && !N.CENAS.includes(ef.cena)) ef.cena = null;
    if (ef.regiao && !(E.regioes ? E.regioes[ef.regiao] : REG_VIZ[ef.regiao])) ef.regiao = null;
    ef.local = ef.local ? N.txt(ef.local, 60) : null; ef.cena = ef.cena || null; ef.regiao = ef.regiao || null;
    if (resp.teste) { const t = resp.teste; if (!uids.has(t.uid) || !N.HAB.includes(t.pericia)) resp.teste = null; else { t.nota = N.clamp(t.nota, 4, 19); t.dificuldade = ['simples', 'media', 'complexa', 'extrema', 'impossivel'].includes(t.dificuldade) ? t.dificuldade : 'complexa'; if (!/^\d+d\d+$/.test(t.dano_se_falhar || '')) t.dano_se_falhar = null; } }
    if (resp.teste_grupo) { const t = resp.teste_grupo; if (resp.teste || !N.HAB.includes(t.pericia)) resp.teste_grupo = null; else t.nota = N.clamp(t.nota, 1, 19); }
    for (const s of resp.sugestoes) { if (!N.HAB.includes(s.pericia)) s.pericia = 'Percepção'; s.nota = N.clamp(s.nota, 1, 19); s.texto = N.txt(s.texto, s.tipo === 'fala' ? 110 : 140); delete s.destino; delete s.alvo; }
    resp.sugestoes = resp.sugestoes.slice(0, 3); resp.falas = resp.falas.slice(0, 3);
    if (typeof resp.narracao !== 'string' || !resp.narracao) resp.narracao = 'O momento se estende, e o grupo precisa decidir o que fazer.';
    resp.narracao = N.txt(resp.narracao, 3000);
    return resp;
  }

  function emergencia(E, P, R, err) {
    const s = MU.sentidos(R, E.cenaTipo);
    const nome = E.chars[0].nome;
    const sg1 = (t, p, d) => ({ texto: t, tipo: 'acao', pericia: p, dificuldade: d, nota: 3 });
    const resp = { narracao: N.limpar(`${s.ver} ${s.ouvir}\n\nA ação de ${nome} muda o clima do lugar por um instante, e o grupo precisa decidir o que fazer a seguir.`), falas: [], conversa: null, sugestoes: [sg1('Observar o que mudou ao redor', 'Percepção', 'simples'), sg1('Conversar com quem estiver por perto', 'Persuasão', 'simples'), sg1('Avançar com cautela', 'Sobrevivência', 'simples')], objetivo: { principal: (E.mesa.objetivo && E.mesa.objetivo.principal) || 'Seguir o chamado', atual: (E.mesa.objetivo && E.mesa.objetivo.atual) || 'Descobrir o próximo passo' }, fatos_novos: [], npcs_ficha: [], efeitos: novoEf(), resumo: E.mesa.resumo || '', resumo_cena: '', enredo: { cena_concluida: false, avancar_ato: false, ajuste: '', proximas_cenas: [{ titulo: 'A cena atual', objetivo: 'Seguir a história.' }, { titulo: 'O próximo rastro', objetivo: 'Descobrir mais.' }] }, clima: 'aventura', teste: null, teste_grupo: null };
    resp.erroInterno = String((err && err.message) || err) + ' @ ' + String((err && err.stack || '').split('\n').slice(1, 3).join(' | '));
    return resp;
  }

  function responder(entrada) {
    const E = prepararEntrada(entrada); const W = E.W;
    let P = carregarProc(E);
    const R = N.criarR(`${E.semente}|${E.mesa.nome || ''}|${E.mesa.turnos || 0}|${P.t}`, P);
    let resp; const copia = clone(P);
    try { resp = montar(E, P, R, W); }
    catch (err) { P = copia; P.t++; resp = emergencia(E, P, R, err); }
    resp = validar(higienizar(resp), E);
    { const ids = Object.keys(P.npcs); if (ids.length > 9) { const prot = new Set([P.conv && P.conv.npc, P.cena && P.cena.npc, P.arc && P.arc.traidor].filter(Boolean)); const cand = ids.filter((i) => !prot.has(i) && P.npcs[i].status !== 'aliado').sort((a, b) => (P.npcs[a].visto || 0) - (P.npcs[b].visto || 0)); for (const i of cand.slice(0, ids.length - 9)) delete P.npcs[i]; } }
    for (const k of Object.keys(P.h)) if (Array.isArray(P.h[k])) P.h[k] = P.h[k].slice(-5);
    P.fr = (P.fr || []).slice(-100);
    for (const n of Object.values(P.npcs)) { n.dito = (n.dito || []).slice(-8); n.mem = (n.mem || []).slice(-6); n.saberes = (n.saberes || []).slice(-7); }
    P.ini = Object.fromEntries(Object.entries(P.ini).filter(([, v]) => v.vida > 0 && !v.fugiu).map(([k, v]) => [k, { nome: v.nome, tipo: v.tipo, vida: v.vida, vidaMax: v.vidaMax, vidaAntes: v.vidaAntes, tatica: v.tatica, boss: v.boss, proprio: v.proprio, provUsadas: (v.provUsadas || []).slice(-6), g: v.g, esp: v.esp, base: v.base, fase2: v.fase2, nota: v.nota, prov: (v.prov || []).slice(0, 4) }]));
    let json = JSON.stringify(P);
    if (json.length > 36000) { P.fr = P.fr.slice(-80); P.h = {}; for (const n of Object.values(P.npcs)) { n.dito = []; n.mem = (n.mem || []).slice(-2); } P.lugares = P.lugares.slice(-8); json = JSON.stringify(P); }
    resp.proc = JSON.parse(json);
    return resp;
  }

  function dicas(entrada) {
    try {
      const E = prepararEntrada(entrada); const P = carregarProc(E);
      if (!P.arc) return 'MOTOR PROCEDURAL: ainda sem estado; abra a história com um contato, um vilão com relógio e três pontos de interesse.';
      const A = P.arc; const partes = [];
      const hum = Object.values(P.npcs).filter((n) => n.status !== 'ausente').sort((a, b) => (b.visto || 0) - (a.visto || 0)).slice(0, 4).map((n) => `${n.nome} (${n.humor}, ${(n.tr || []).slice(0, 2).join('/')}, rel ${n.relBase || 0}${n.mem && n.mem.length ? ', lembra: ' + n.mem[n.mem.length - 1].k : ''})`);
      if (hum.length) partes.push('Humores: ' + hum.join('; ') + '.');
      partes.push(`Vilão ${A.vilao.nome}: relógio ${A.clock.cur}/${A.clock.max}${A.clock.marco < A.vilao.marcos.length ? ', próximo sinal: ' + A.vilao.marcos[Math.min(A.clock.marco, A.vilao.marcos.length - 1)] : ''}.`);
      const pend = A.pistas.filter((x) => !x.achada && !(x.id === 'traidor' && A.twist < 2)); const ach = A.pistas.filter((x) => x.achada).length;
      partes.push(`Pistas achadas ${ach}/${A.pistas.length}${pend[0] ? '; próxima a revelar: ' + pend[0].t : ''}.`);
      const alvo = ENR.ALVO_TENS[Math.min(ENR.ALVO_TENS.length - 1, A.etapa)];
      partes.push(`Tensão ${P.tens}/10, alvo ${alvo}${P.tens + 2 < alvo ? ' (suba o ritmo)' : P.tens > alvo + 2 ? ' (dê respiro)' : ''}. Cena: ${P.cena ? P.cena.tipo : 'nenhuma'}${P.conv && P.npcs[P.conv.npc] ? ', conversa com ' + P.npcs[P.conv.npc].nome + ' (' + P.conv.trocas + ' trocas)' : ''}.`);
      partes.push('Complicação sugerida: ' + (P.tens + 2 < alvo ? 'um sinal de ' + A.vilao.nome + ' ou um estranho com pressa' : 'deixe o grupo respirar e mostre uma consequência de escolha anterior') + '.');
      if (A.destino && !A.destino.visitado) partes.push('Destino apontado: ' + A.destino.nome + '.');
      const s = partes.join(' ');
      return s.length > 900 ? s.slice(0, 897) + '...' : s;
    } catch (e) { return ''; }
  }

  MP.responder = responder; MP.dicas = dicas; MP.versao = '1.0';
  MP.interno = { prepararEntrada, carregarProc, validar, sugGeral };
})(typeof window !== 'undefined' ? window : globalThis);
