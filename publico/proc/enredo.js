/* Arquivo 7/8: diretor de drama (arco, vilão com relógio, rede de pistas, reviravoltas, tipos de cena, tensão, saga). */
(function (G) {
  'use strict';
  const MP = (G.MestreProc = G.MestreProc || {});
  const N = MP.nucleo, MU = MP.mundos, NPC = MP.npc, COM = MP.combate;

  const BASE_TENS = { encontro: 3, pista: 4, ambiental: 6, emboscada: 8, dilema: 6, descoberta: 3, perseguicao: 8, negociacao: 4, viagem: 2, descanso: 1, boss: 10, epilogo: 2 };
  const ALVO_TENS = [3, 4, 5, 5, 6, 8, 9, 10, 3];
  const PERDA = { reino: 'o reino inteiro paga o preço', mar: 'o recife nunca mais será o mesmo', conto: 'o inverno vira para sempre e os desejos se perdem', espaco: 'a fronteira inteira cai nas mãos erradas', herois: 'Porto Aurora perde tudo o que a faz querida', misterio: 'a cidade esquece quem é', piratas: 'os mares ficam nas mãos de quem não merece', livre: 'tudo o que o grupo veio defender se perde' };
  const TIT_CENA = { encontro: 'Um encontro inesperado', pista: 'Os rastros', ambiental: 'O perigo do lugar', emboscada: 'Emboscada', dilema: 'Uma escolha difícil', descoberta: 'Uma descoberta', perseguicao: 'A perseguição', negociacao: 'O preço do trato', viagem: 'A estrada', descanso: 'Um respiro', boss: 'O confronto', epilogo: 'O desfecho' };
  const OBJ_CENA = { encontro: 'Conversar e ganhar a confiança de quem sabe algo.', pista: 'Examinar o lugar e achar a próxima pista.', ambiental: 'Atravessar o perigo juntos.', emboscada: 'Vencer ou afastar a ameaça.', dilema: 'Decidir o que vale mais.', descoberta: 'Entender o que foi encontrado.', perseguicao: 'Alcançar quem foge.', negociacao: 'Fechar um trato justo.', viagem: 'Chegar ao próximo lugar.', descanso: 'Recuperar as forças e conversar.', boss: 'Enfrentar o responsável por tudo.', epilogo: 'Fechar o capítulo e olhar para o que vem.' };

  const HAZ = {
    floresta: [{ i: 'Um estalo enorme: uma árvore velha começa a tombar bem na direção do caminho.', f: 'A árvore vem abaixo, levantando folhas e galhos como uma onda.', ps: ['Acrobacia', 'Atletismo'], d: '1d4' }, { i: 'O céu fecha de repente, e uma chuva grossa transforma a trilha em lama escorregadia.', f: 'A lama engole botas e firmeza, e o grupo desce o declive em desordem.', ps: ['Sobrevivência', 'Atletismo'], d: '1d4' }],
    caverna: [{ i: 'O teto geme, e poeira fina desce em fios: a rocha acima está cedendo.', f: 'Pedras do tamanho de cabeças despencam, e o grupo corre entre elas.', ps: ['Atletismo', 'Acrobacia'], d: '1d6' }, { i: 'A água sobe pelos pés, gelada, e o túnel mais baixo já está alagando.', f: 'A água invade tudo, e atravessar vira nadar contra a corrente.', ps: ['Atletismo', 'Resistência'], d: '1d4' }],
    pantano: [{ i: 'O chão amolece: sob a lama escura há areia movediça, e o grupo já pisou na beirada.', f: 'A lama sobe até os joelhos e puxa para baixo com uma força preguiçosa e certeira.', ps: ['Atletismo', 'Sobrevivência'], d: '1d4' }],
    montanha: [{ i: 'Um rumor surdo desce da encosta: a neve acima solta uma placa inteira.', f: 'A neve rola em direção ao caminho, e é correr ou ficar enterrado.', ps: ['Atletismo', 'Sobrevivência'], d: '1d6' }, { i: 'O vento vira uma muralha, e a trilha estreita vira uma corda bamba.', f: 'Uma rajada pega todos de lado, e o precipício parece ficar mais perto.', ps: ['Acrobacia', 'Resistência'], d: '1d6' }],
    ruinas: [{ i: 'O piso estala: sob as lajes há um vazio, e o chão começa a ceder em círculos.', f: 'As lajes afundam em cascata, e o buraco se abre sob todos.', ps: ['Acrobacia', 'Atletismo'], d: '1d6' }],
    estrada: [{ i: 'A ponte de madeira à frente range e se inclina: está se soltando de um dos lados.', f: 'A ponte cede de uma vez, e o rio embaixo cobra a pressa de quem cruzava.', ps: ['Acrobacia', 'Atletismo'], d: '1d4' }, { i: 'Uma tempestade de poeira cobre a estrada num segundo, e fica impossível ver o próprio braço.', f: 'A poeira entra em tudo, e o caminho some debaixo dos pés.', ps: ['Sobrevivência', 'Resistência'], d: '1d4' }],
    mar: [{ i: 'O mar se levanta de repente: uma onda grande vem de lado, e a água escorre pelas tábuas.', f: 'A onda varre o convés, levando cordas, caixas e a firmeza de todos.', ps: ['Atletismo', 'Resistência'], d: '1d4' }],
    navio: [{ i: 'O vento muda de uma vez, e a vela maior estala: o navio adernou perigosamente de lado.', f: 'O convés vira ladeira, e quem não se segura escorrega até a amurada.', ps: ['Atletismo', 'Acrobacia'], d: '1d4' }, { i: 'Uma tempestade fecha o céu, e o navio começa a dançar sobre ondas do tamanho de casas.', f: 'A tempestade joga o navio como brinquedo, e a água salgada leva o que não está amarrado.', ps: ['Resistência', 'Sobrevivência'], d: '1d6' }],
    submarino: [{ i: 'Uma corrente forte aparece do nada e puxa tudo na direção do Abismo, redemoinho e bolhas.', f: 'O redemoinho gira todos como meias na máquina de lavar, e o equilíbrio vai para o espaço.', ps: ['Atletismo', 'Acrobacia'], d: '1d4' }],
    espaco: [{ i: 'Um alarme rasga o ar: há um vazamento de pressão num dos compartimentos, e a escotilha começa a fechar.', f: 'O ar assobia para fora, e todos correm contra a porta que se fecha.', ps: ['Tecnologia', 'Atletismo'], d: '1d6' }, { i: 'A nave sacode: um enxame de detritos atravessa a rota, e os escudos piscam em âmbar.', f: 'Os destroços batem no casco com um ruído de martelo, e a nave inteira vibra.', ps: ['Tecnologia', 'Acrobacia'], d: '1d6' }],
    metropole: [{ i: 'Uma explosão de fagulhas, e o poste mais próximo despenca na rua, cheio de cabos soltos.', f: 'Os cabos chicoteiam, e a rua vira um tabuleiro de faíscas.', ps: ['Acrobacia', 'Atletismo'], d: '1d4' }],
    cidade: [{ i: 'Um incêndio brota de uma oficina, e a fumaça preta sobe rápido pela rua apertada.', f: 'O fogo salta de telhado em telhado, e a rua vira um corredor de calor.', ps: ['Resistência', 'Atletismo'], d: '1d4' }, { i: 'Uma multidão em pânico vem na direção do grupo, empurrando tudo pela frente.', f: 'A multidão arrasta o grupo como maré, e cada passo é disputado.', ps: ['Atletismo', 'Acrobacia'], d: '1d4' }],
    vila: [{ i: 'Um touro solto vem pela rua principal, derrubando banquinhas e bom senso.', f: 'O touro passa como um trovão, e as pessoas voam para os lados.', ps: ['Acrobacia', 'Lidar com animais'], d: '1d4' }],
    santuario: [{ i: 'Um tremor sacode o santuário: as velas tombam, e o teto de pedra começa a soltar poeira dourada.', f: 'Pedras e fogo caem juntos, e todos correm em direção à porta.', ps: ['Acrobacia', 'Atletismo'], d: '1d4' }],
    castelo: [{ i: 'Os candelabros balançam, e o grande lustre do salão solta um estalo seco bem acima de todos.', f: 'O lustre despenca num estrondo de cristal, espalhando cacos por toda parte.', ps: ['Acrobacia', 'Atletismo'], d: '1d4' }],
    taverna: [{ i: 'Uma briga de bêbados explode no salão, e cadeiras, canecas e punhos começam a voar.', f: 'A briga vira uma onda, e todos no meio levam alguma coisa na cabeça.', ps: ['Acrobacia', 'Defesa'], d: '1d4' }],
    acampamento: [{ i: 'O vento vira, e uma chuva de brasas sobe da fogueira em direção às barracas e ao mato seco.', f: 'O fogo pega nas barracas, e tudo vira correria com água e botas.', ps: ['Atletismo', 'Sobrevivência'], d: '1d4' }],
  };
  const DILEMAS = [
    { a: 'ajudar {npc} agora, que está em apuros', b: 'seguir direto para {destino} e deixar {npc} para trás', fa: 'O grupo escolheu ajudar {npc} antes de seguir viagem.', fb: 'O grupo deixou {npc} sem socorro para não perder tempo.', ka: /ajud|socorr|salv|fica|resgat/, kb: /segu|deix|ignor|ir |vamos|passar|abandon/, ra: 1, tickB: 1 },
    { a: 'poupar quem se rendeu, que oferece uma informação em troca', b: 'entregar a pessoa às autoridades e ficar sem a informação', fa: 'O grupo poupou quem se rendeu em troca de informação.', fb: 'O grupo entregou o rendido às autoridades.', ka: /poup|solt|troca|inform|perdo|deix/, kb: /entreg|prend|autoridad|guarda|castig/, ra: 0, tickB: 0 },
    { a: 'aceitar o trato tentador do inimigo, que promete ajuda por um favor', b: 'recusar e seguir sozinhos, com menos recursos', fa: 'O grupo aceitou um trato perigoso com {vilao}.', fb: 'O grupo recusou o trato de {vilao}.', ka: /aceit|trato|favor|concord|fech/, kb: /recus|nao|jamais|sozinh|nunca|dispens/, ra: 0, tickB: 0, tickA: 1 },
    { a: 'devolver {coisa} ao dono legítimo, que tem pouco e precisa muito', b: 'ficar com {coisa}, que pode ser a chave do caso', fa: 'O grupo devolveu {coisa} ao dono legítimo.', fb: 'O grupo ficou com {coisa}, apesar do dono legítimo.', ka: /devolv|entreg|dono|honest|justo/, kb: /fica|guard|levar|mant|pega/, ra: 1, tickB: 0 },
  ];

  // ---------- Arco ----------
  /** Proper nouns da premissa podem virar nomes de lugares ou o título do vilão. */
  function nomesDaPremissa(prem) {
    const s = String(prem || ''), out = [];
    const re = /(?:^|[.!?]\s+|[,;:]\s+|\s)((?:[A-ZÁÉÍÓÚÂÊÔÃÕÇ][\wÀ-ÿ'-]+)(?:\s+(?:de|do|da|dos|das)\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ][\wÀ-ÿ'-]+|\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ][\wÀ-ÿ'-]+)*)/g;
    let m; const stop = new Set(['Num', 'Uma', 'Um', 'Quem', 'Mas', 'Hoje', 'Ontem', 'Toda', 'Todo', 'Cada', 'Vocês', 'Eles', 'Elas', 'Ele', 'Ela', 'No', 'Na', 'Os', 'As', 'O', 'A', 'Ao', 'Dizem', 'Essa', 'Esse', 'Dois', 'Duas', 'Três', 'Nem', 'Se', 'E', 'De', 'Quando', 'Depois', 'Antes', 'Aqui', 'Ali', 'Lá', 'Alguém', 'Nada', 'Por', 'Para', 'Com']);
    while ((m = re.exec(s))) { const n = m[1].trim(); if (n.length > 3 && !stop.has(n) && !out.includes(n)) out.push(n); }
    return out.slice(0, 6);
  }
  const TITULO_VIL = /^(Rainha|Rei|Capitão|Capitã|Lorde|Senhor|Senhora|Dona|Doutor|Doutora|Barão|Baronesa|Conselheiro|Prefeito|Mestre|Condessa|Duquesa|Comodoro|Almirante|Madame|General|Professor|Dr\.)\b/;
  function novoArco(R, W, P, E, camada) {
    camada = camada || 0;
    const v = R.pick(W.vilao, 'vil');
    const prems = nomesDaPremissa(E.mesa.premissa);
    let nome = R.pick(v.nome, 'vnome');
    const tit = prems.find((x) => TITULO_VIL.test(x) && x.split(/\s+/).length <= 4);
    if (tit && camada === 0) nome = tit;
    if (camada > 0 && P.arc) { for (let i = 0; i < 8 && N.norm(nome) === N.norm(P.arc.vilao.nome); i++) nome = R.pick(v.nome, 'vnome'); }
    const lugaresPrem = prems.filter((x) => !TITULO_VIL.test(x) && x !== nome);
    const usados = Object.values(P.npcs).map((n) => n.nome).concat(P.lugares.map((l) => l.nome));
    const cenaSede = W.cenas.includes(v.sede) ? v.sede : W.cenas[0];
    const lugarVilao = (camada === 0 && lugaresPrem[0] && R.chance(0.5)) ? `${R.pick(W.lugares[cenaSede] || ['Lugar'], 'lt0')} de ${lugaresPrem[0]}` : MU.nomeLugar(R, W, cenaSede, usados);
    const coisa = R.pick(W.coisas, 'coisa'), perigo = R.pick(W.perigos, 'perigo');
    const esp = W === MU.MUNDOS.mar ? 'sapo' : 'humano';
    const modelos = W.inimigos.filter((m) => m.vida[1] >= 12);
    const arc = {
      camada, coisa, perigo, lugarVilao, cenaVilao: cenaSede, lugaresPrem,
      vilao: { nome, desc: v.desc, plano: v.plano, marcos: v.marcos.map((x) => R.tpl(x, { coisa })), fraqueza: v.fraqueza, bordao: v.bordao, quer: v.quer, esp, modeloChefe: modelos.length ? modelos[0] : null },
      clock: { cur: 0, max: 6, marco: 0 }, etapa: 0, feitas: 0, meta: 10, twist: 0, traidor: null, destino: null, pistas: [], ultimaPistaT: 0, resolvido: false,
    };
    arc.pistas = [
      { id: 'quem', t: `os rastros e os relatos apontam para ${nome}, ${v.desc}`, achada: false },
      { id: 'plano', t: `${nome} pretende ${v.plano}`, achada: false },
      { id: 'onde', t: `o esconderijo de ${nome} fica em ${lugarVilao}`, achada: false, destino: { nome: lugarVilao, cena: cenaSede } },
      { id: 'fraqueza', t: `${nome} ${v.fraqueza}`, achada: false },
      { id: 'traidor', t: `alguém de confiança do grupo anda passando informações a ${nome}`, achada: false },
    ];
    return arc;
  }
  const pistasAchadas = (P) => P.arc ? P.arc.pistas.filter((x) => x.achada).length : 0;
  const proximaPista = (P) => P.arc && P.arc.pistas.find((x) => !x.achada && !(x.id === 'traidor' && P.arc.twist < 2));
  /** Entrega a próxima pista: marca, registra fato e (às vezes) aponta um destino. */
  function entregarPista(R, W, P, E, via) {
    const p = proximaPista(P); if (!p) return null;
    p.achada = true; P.arc.ultimaPistaT = P.t;
    let destino = null;
    if (p.destino) { destino = p.destino; P.arc.destino = { nome: destino.nome, cena: destino.cena, visitado: false }; if (!P.lugares.some((l) => l.nome === destino.nome)) P.lugares.push({ nome: destino.nome, cena: destino.cena, r: null }); }
    return { texto: p.t, destino, id: p.id };
  }
  /** Distribui saberes ao NPC: rumor, lugar, perigo, tesouro, segredo e (se houver) a próxima pista. */
  function semearSaberes(R, W, P, E, npc, comPista) {
    const A = P.arc; const vars = { coisa: A.coisa, perigo: A.perigo, vilao: A.vilao.nome, lugar: (P.lugares[R.int(0, Math.max(0, P.lugares.length - 1))] || { nome: A.lugarVilao }).nome };
    const sab = npc.saberes;
    const tem = (k) => sab.some((s) => s.k === k && !s.usado);
    if (!tem('rumor')) sab.push({ k: 'rumor', t: R.tpl(R.pick(W.rumores, 'rum'), vars), c: 'livre' });
    if (!tem('perigo')) sab.push({ k: 'perigo', t: R.pick([`${A.perigo} anda rondando, e quem sai à noite não volta como foi`, `há sinais de ${A.vilao.nome} por perto, e eles nunca vêm sozinhos`, `os que se meteram com ${A.perigo} voltaram calados`], 'per'), c: 'livre' });
    if (!tem('tesouro') && R.chance(0.6)) sab.push({ k: 'tesouro', t: `${A.coisa} passou por aqui, e quem a levou foi visto indo para ${vars.lugar}`, c: R.pick(['livre', 'troca'], 'ct') });
    if (!tem('lugar')) sab.push({ k: 'lugar', t: `o caminho mais seguro até ${vars.lugar} passa pelos fundos, longe dos olhos de quem vigia`, c: 'livre' });
    if (!tem('segredo')) sab.push({ k: 'segredo', t: `${npc.segredo.replace(/^(já|sabe|deve|viu|guarda|foi|tem|inventou|conhece)/, (m) => m)}`, c: 'confianca', eh_segredo: true });
    if (comPista) { const p = proximaPista(P); if (p && !sab.some((s) => s.k === 'pista' && s.pid === p.id)) { const cond = npc.tr.includes('ganancioso') ? 'troca' : npc.tr.includes('medroso') ? 'medo' : npc.tr.includes('mentiroso') ? 'troca' : 'confianca'; sab.push({ k: 'pista', t: p.t, c: R.chance(0.35) ? 'livre' : cond, pid: p.id }); } }
    if (sab.length > 7) sab.splice(0, sab.length - 7);
  }

  // ---------- Pontos de interesse e cenário ----------
  function poisDaCena(R, cenaTipo, n) {
    const a = MU.AMB[cenaTipo] || MU.AMB.estrada;
    return R.sample(a.pois, n || 3).map((x) => ({ n: x, usado: 0 }));
  }
  function sentido(R, cenaTipo, P) {
    const s = MU.sentidos(R, cenaTipo);
    const q = R.f();
    let t = q < 0.45 ? s.ver : q < 0.8 ? s.ouvir : s.cheirar;
    const mix = R.chance(0.35);
    if (mix) t += ' ' + (q < 0.45 ? (R.chance(0.5) ? s.ouvir : s.cheirar) : s.ver);
    return t;
  }
  function horaTexto(R, P, cenaTipo) {
    const h = MU.HORAS[P.hora % MU.HORAS.length];
    if (['espaco', 'submarino'].includes(cenaTipo)) return R.pick(['As luzes de bordo mudam de turno.', 'O relógio de bordo marca o fim de mais um ciclo.', 'A luz azul do alto perde intensidade, e a noite do recife chega.'], 'hora_i');
    if (['taverna', 'castelo', 'caverna'].includes(cenaTipo)) return '';
    if (R.chance(0.5)) return `${N.cap(h)}, ${R.pick(MU.CLIMA_TEMPO, 'tempo').replace(/^./, (c) => c.toLowerCase())}`;
    return R.pick(MU.CLIMA_TEMPO, 'tempo');
  }

  // ---------- Complicações, relógio ----------
  const COMPLIC = {
    baixa: ['Um barulho curto vem de trás, e quando alguém olha não há nada, só uma marca fresca no chão.', 'Uma criança ou um bicho passa correndo com um bilhete amassado e some antes que alguém o alcance.', 'O vento traz um pedaço de conversa de longe, e dele só se entende uma palavra: {coisa}.', 'Alguém no outro lado do lugar encara o grupo por tempo demais e depois finge ter se distraído.', 'Um mensageiro apressado esbarra em alguém e some sem pedir desculpas, deixando cair uma moeda de cunhagem estranha.'],
    media: ['Passos pesados se aproximam por um lado, e logo se percebe que são mais de dois pares.', 'Uma porta bate com força, e todos olham: um sinal de alarme que ninguém ali sabe de quem veio.', 'O tempo vira de uma vez, e o que era plano de tarde passa a ser corrida contra o aguaceiro.', 'Alguém corre para avisar que {vilao} já sabe do grupo e mandou gente atrás.', 'Algo cai e quebra num canto: um frasco, uma tábua, um engano, e com ele a certeza de estar sendo observado.'],
    alta: ['O chão treme: o que quer que {vilao} tenha preparado se mexe, e todos sentem que o prazo encurtou.', 'Uma sombra grande cobre o grupo por um instante e passa, e o lugar inteiro fica em silêncio total.', 'Um grito rasga o ar, e, logo em seguida, o barulho de metal contra metal vem de perto.'],
  };
  function tickRelogio(R, W, P, E, motivo) {
    const c = P.arc.clock;
    if (P.arc.resolvido) return null;
    c.cur++;
    const marcoI = Math.min(P.arc.vilao.marcos.length - 1, Math.floor((c.cur - 1) * P.arc.vilao.marcos.length / c.max));
    if (c.cur >= c.max) { c.cur = c.max - 2; c.marco = 0; return { texto: `${N.cap(P.arc.vilao.nome)} dá um passo definitivo: ${P.arc.vilao.marcos[P.arc.vilao.marcos.length - 1].replace(/^./, (x) => x)}. O prazo estourou por ora, e agora o grupo paga o preço de ter demorado.`, estourou: true, fato: `${P.arc.vilao.nome} avançou o próprio plano: ${P.arc.vilao.marcos[P.arc.vilao.marcos.length - 1]}.` }; }
    if (marcoI >= c.marco && c.cur % 2 === 0) { c.marco = marcoI + 1; const m = P.arc.vilao.marcos[marcoI]; return { texto: `Ao fundo, o mundo piora: ${m}.`, fato: marcoI >= 1 ? `Por causa de ${P.arc.vilao.nome}, ${m}.` : null }; }
    return null;
  }

  // ---------- Escolha da próxima cena ----------
  function escolherProximaCena(R, W, P, E) {
    const A = P.arc, caminho = [];
    const rec = P.rec.slice(-3);
    const alvo = ALVO_TENS[Math.min(ALVO_TENS.length - 1, A.etapa)];
    const nj = (E.chars || []).length;
    const achadas = pistasAchadas(P);
    // obrigações
    if (A.etapa >= 6 && !A.resolvido) return 'boss';
    if (A.twist === 1) return 'emboscada';
    const temInim = !!(E.mesa.inimigos && E.mesa.inimigos.length);
    const cands = { encontro: 3, pista: 3, ambiental: 2, emboscada: 2.2, dilema: 1.5, descoberta: 1.5, perseguicao: 1.2, negociacao: 1.4, descanso: 1.3 };
    for (const k of Object.keys(cands)) {
      let w = cands[k];
      w *= 1 / (1 + Math.abs(BASE_TENS[k] - alvo) * 0.55);
      if (rec.includes(k)) w *= 0.15;
      if (P.rec.length && P.rec[P.rec.length - 1] === k) w = 0;
      if (k === 'descanso' && P.tens < 6 && P.rec.slice(-4).includes('emboscada') === false) w *= 0.3;
      if (k === 'emboscada' && P.rec.slice(-3).includes('emboscada')) w *= 0.3;
      if (k === 'perseguicao' && A.etapa < 2) w = 0;
      if (k === 'dilema' && A.etapa < 2) w *= 0.3;
      if (k === 'pista' && !proximaPista(P)) w *= 0.3;
      if (k === 'ambiental' && !HAZ[E.cenaTipo]) w = 0;
      if (k === 'negociacao' && A.etapa < 1) w = 0;
      if (k === 'emboscada' && temInim) w = 0;
      cands[k] = w;
    }
    // etapa por pistas
    if (A.etapa >= 3 && P.rec.slice(-6).indexOf('descanso') < 0 && A.etapa === 5) return 'descanso';
    return R.peso(Object.entries(cands).filter(([, w]) => w > 0));
  }
  /** Etapa do arco a partir das cenas feitas e das pistas. */
  function atualizarEtapa(P) {
    const A = P.arc, achadas = pistasAchadas(P), r = A.feitas / A.meta;
    let e = Math.floor(r * 6);
    if (achadas < 3) e = Math.min(e, 4);
    if (achadas < 1) e = Math.min(e, 2);
    if (A.twist < 2 && achadas >= 3 && e >= 3) e = Math.min(e, 3);
    A.etapa = Math.max(A.etapa, Math.min(6, e));
    if (A.etapa >= 4 && A.twist === 0 && achadas >= 2) A.twist = 1;
  }

  // ---------- Abertura de cenas ----------
  const ABRE_ENC = ['{sentido} Junto {de_poi1}, {npc} {gesto}, claramente esperando alguém.', '{ver} Foi então que {npc}, que estava perto {de_poi1}, se virou para o grupo e {gesto}.', '{ouvir} Uma voz chama: {npc} faz sinal, perto {de_poi1}, e {gesto}.', 'Ninguém esperava, mas {npc} está ali, junto {de_poi1}, e {gesto}, como quem tem pressa de contar algo.'];
  const ABERT_NPC = {
    curioso: ['Vocês aí! Têm cara de quem conhece histórias. Eu tenho uma pergunta.', 'Psiu! Vocês não são daqui, são? Preciso saber de uma coisa.'],
    medroso: ['Psiu! Falem baixo. Posso ter uma palavra com vocês antes que alguém note?', 'Por favor, cheguem mais perto. Não quero ser visto falando.'],
    ganancioso: ['Ah, clientes! Digo, visitantes. Tenho algo que vale muito, e talvez interesse a vocês.', 'Ora, bons ventos trazem boa gente, e boa gente traz moedas, não é mesmo?'],
    orgulhoso: ['Finalmente alguém de bom senso por aqui. Tenho um assunto de importância.', 'Vocês devem ser os que andam fazendo barulho. Bom. Preciso de alguém assim.'],
    brincalhao: ['Eis os heróis do dia! Ou do cochilo, ainda não decidi. Cheguem aqui!', 'Ei, vocês! Antes que perguntem: sim, eu sei de tudo, e não, não vou contar de graça.'],
    paranoico: ['Vocês foram seguidos? Não? Tem certeza? Então venham.', 'Quem mandou vocês? Não, esqueçam. Venham logo.'],
    bondoso: ['Vocês parecem cansados. Venham, venham, tenho algo a dizer e um lugar para sentar.', 'Ah, gente nova! Que bom. Preciso muito de ajuda, e vocês têm cara de quem ajuda.'],
    solene: ['Viajantes. Uma palavra, se me permitem. O assunto é grave.', 'Antes de seguirem, ouçam o que tenho a dizer. Não será longo, mas será importante.'],
    _: ['Ei, vocês! Podem me dar um minuto?', 'Vocês parecem gente decidida. Tenho um assunto para tratar.', 'Cheguem aqui, por favor. Não vai demorar.'],
  };
  function falaAbertura(R, n, ctx) {
    const t1 = n.tr.find((t) => ABERT_NPC[t]);
    let t = R.pick(ABERT_NPC[t1] || ABERT_NPC._, 'abnpc');
    t += ' ' + NPC.aplicarVoz(R, n, R.tpl(R.pick(['Eu sou {nome}, {papel}.', 'Me chamam de {nome}. Sou {papel}.', '{nome}, {papel}, às ordens.'], 'ab_ap'), { nome: n.nome, papel: n.papel }), ctx);
    const q = R.tpl('E o que eu preciso é simples: {quer}.', { quer: n.quer });
    return NPC.aplicarVoz(R, n, t + ' ' + q, ctx);
  }
  function achaNpcLivre(R, W, P, E, evitar) {
    const ativos = Object.values(P.npcs).filter((n) => n.status === 'ativo' && n.id !== evitar && P.t - (n.visto || 0) >= 3);
    if (ativos.length >= 3 && R.chance(0.6)) return R.pick(ativos, 'npc_re');
    return null;
  }
  /** Cria (ou reaproveita) um NPC; respeita no máximo um nome novo por resposta. */
  function obterNpc(R, W, P, E, opts) {
    opts = opts || {};
    if (!opts.novo) { const r = achaNpcLivre(R, W, P, E, opts.evitar); if (r) return r; }
    if (P.nomesNovos >= 1) { const qualquer = Object.values(P.npcs).filter((n) => n.status === 'ativo' && n.id !== opts.evitar); if (qualquer.length) return R.pick(qualquer, 'npc_q'); }
    const npc = NPC.criarNpc(R, W, P, opts);
    let k = npc.id, i = 2; while (P.npcs[k]) k = npc.id + (i++); npc.id = k; P.npcs[k] = npc;
    P.nomesNovos++; P.novosNpcs.push(npc.id);
    // limita o número de NPCs guardados
    const ks = Object.keys(P.npcs); if (ks.length > 14) { const velho = ks.filter((x) => x !== k && P.npcs[x].status === 'ativo').sort((a, b) => (P.npcs[a].visto || 0) - (P.npcs[b].visto || 0))[0]; if (velho) delete P.npcs[velho]; }
    return npc;
  }
  const poiArt = (p) => N.prep('de', p).replace(/^de /, '');  // "a ponte" -> "da ponte" sem o "de"
  function poiDe(p) { return N.prep('de', p); } // "da ponte"

  /** Monta o contexto de variáveis de cenário. */
  function varsCena(R, W, P, E, cena) {
    const A = P.arc, pois = (cena && cena.pois) || [];
    const ps = pois.length ? pois : [{ n: 'o lugar' }];
    const v = { ver: '', ouvir: '', cheirar: '', coisa: A.coisa, perigo: A.perigo, vilao: A.vilao.nome, destino: A.destino ? A.destino.nome : A.lugarVilao, passo: (E.mesa.objetivo && E.mesa.objetivo.atual) || 'seguir o chamado', local: E.mesa.local || W.nome, moeda: W.moeda, grupo: W.grupo, gente: W.gente };
    for (let i = 0; i < 3; i++) { const p = (ps[i] || ps[0]).n; v['poi' + (i + 1)] = p; v['de_poi' + (i + 1)] = poiDe(p); }
    // "d{poi1}" -> o nome com contração do "de"
    return v;
  }
  function trocaD(s, vars) { return s.replace(/\bd\{poi(\d)\}/g, (m, i) => vars['de_poi' + i]); }

  function abrirCena(R, W, P, E, tipo, opts) {
    opts = opts || {};
    const cenaTipo = opts.cenaTipo || E.cenaTipo;
    const cena = { tipo, cenaTipo, turnos: 0, prog: 0, max: 2, limite: 5, pois: poisDaCena(R, cenaTipo, 3), npc: null, resolvida: false, ini: null, dado: null, t0: P.t };
    P.cena = cena; P.rec.push(tipo); if (P.rec.length > 8) P.rec.shift();
    const out = { texto: '', falas: [], efeitos: {}, grupo: null, teste: null, teste_grupo: null, conversa: null, clima: null, novosIni: [] };
    const v = varsCena(R, W, P, E, cena);
    v.sentido = sentido(R, cenaTipo, P); v.ver = MU.sentidos(R, cenaTipo).ver; v.ouvir = MU.sentidos(R, cenaTipo).ouvir;
    const A = P.arc;
    switch (tipo) {
      case 'encontro': {
        const npc = opts.npc || obterNpc(R, W, P, E, { evitar: P.conv && P.conv.npc });
        semearSaberes(R, W, P, E, npc, true); cena.npc = npc.id; cena.max = 99; cena.limite = 7;
        P.conv = { npc: npc.id, trocas: 0, desde: P.t };
        v.npc = NPC.ref(R, npc, 'nome'); v.gesto = NPC.gesto(R, npc, npc.humor);
        out.texto = trocaD(R.tpl(R.pick(ABRE_ENC, 'ab_enc'), v), v);
        out.falas.push({ npc: npc.nome, especie: npc.esp, texto: falaAbertura(R, npc, { mundo: E.mundoKey }) });
        out.conversa = npc.nome; out.clima = 'aventura';
        break;
      }
      case 'pista': {
        cena.max = 2; cena.limite = 5; cena.clue = R.int(0, 2);
        out.texto = N.limpar(R.tpl(R.pick(['{sentido} Há o que investigar aqui: {poi1}, {poi2} e {poi3}. Alguma coisa neste lugar guarda a resposta de que o grupo precisa, e não vai se entregar sozinha.', '{ver} O olhar do grupo se divide entre {poi1}, {poi2} e {poi3}. Algo aqui esconde uma peça do quebra-cabeça, e o tempo para achá-la não é infinito.', '{ouvir} Entre {poi1}, {poi2} e {poi3}, o grupo sente que uma pista está esperando, só falta decidir por onde começar.'], 'ab_pis'), v));
        out.clima = 'misterio'; break;
      }
      case 'ambiental': {
        const lista = HAZ[cenaTipo] || HAZ.estrada; const hz = R.pick(lista, 'haz_' + cenaTipo);
        cena.dado = { f: hz.f, ps: hz.ps, d: hz.d }; cena.max = 1; cena.limite = 2;
        out.texto = N.limpar(`${v.sentido} ${hz.i}`);
        const per = R.pick(hz.ps, 'haz_p'); const nota = N.clamp(6 + Math.floor(A.etapa / 2), 5, 9);
        out.teste_grupo = { pericia: per, dificuldade: nota >= 8 ? 'complexa' : 'media', nota, motivo: 'atravessar o perigo juntos', dano_se_falhar: hz.d };
        out.clima = 'tensao'; break;
      }
      case 'emboscada': case 'boss': {
        const boss = tipo === 'boss';
        const grupo = COM.criarGrupo(R, W, P, E, { chefe: boss });
        cena.max = 99; cena.limite = 30; cena.ini = grupo.map((g) => g.nome); out.grupo = grupo;
        const ent = COM.entrada(R, W, P, E, grupo, { poi: cena.pois[0] && cena.pois[0].n });
        out.texto = ent.texto + (boss ? ` ${R.pick(['Este é o momento para o qual tudo se encaminhava.', 'Cada pista, cada escolha, cada favor chegou até aqui.'], 'boss_i')}` : '');
        out.falas.push(ent.fala); out.clima = boss ? 'boss' : 'combate';
        if (!boss && A.twist === 1) { out.twist = true; }
        break;
      }
      case 'dilema': {
        const d = R.pick(DILEMAS, 'dil'); const npc = obterNpc(R, W, P, E, { evitar: P.conv && P.conv.npc });
        const vv = { npc: npc.nome, destino: v.destino, coisa: A.coisa, vilao: A.vilao.nome };
        cena.dado = { a: R.tpl(d.a, vv), b: R.tpl(d.b, vv), fa: R.tpl(d.fa, vv), fb: R.tpl(d.fb, vv), ka: d.ka.source, kb: d.kb.source, ra: d.ra, tickB: d.tickB || 0, tickA: d.tickA || 0, npc: npc.id }; cena.max = 1; cena.limite = 3; cena.npc = npc.id;
        out.texto = N.limpar(`${v.sentido} ${R.pick(['O grupo chega a uma encruzilhada que não é de estrada.', 'Aqui, sem tempo para pensar, surge uma escolha que não tem resposta fácil.', 'As coisas se complicam: não dá para fazer tudo, e cada opção tem seu custo.'], 'dil_i')} É hora de decidir entre ${cena.dado.a} e ${cena.dado.b}.`);
        out.clima = 'escolha'; break;
      }
      case 'descoberta': {
        cena.max = 1; cena.limite = 3; const [item, ti] = R.pick(W.loot, 'loot_d'); cena.dado = { item, tipo: ti };
        out.texto = N.limpar(R.tpl(R.pick(['{sentido} Sob {poi1}, algo reluz: um esconderijo esquecido, quase invisível para quem não olhasse com cuidado.', '{ver} Ao pisar perto {de_poi1}, o chão soa oco, e uma tábua ou pedra solta revela um vão estreito com algo dentro.', '{ouvir} Um detalhe fora do lugar entrega o segredo: perto {de_poi1}, há um compartimento escondido, e ele não está vazio.'], 'ab_desc'), v));
        out.clima = 'exploracao'; break;
      }
      case 'perseguicao': {
        cena.max = 3; cena.limite = 6; const npc = obterNpc(R, W, P, E, { evitar: P.conv && P.conv.npc, novo: false }); cena.npc = npc.id; cena.dado = { quem: npc.nome };
        out.texto = N.limpar(`${v.sentido} Sem aviso, ${npc.nome}, ${npc.papel}, sai disparando pela primeira saída com ${A.coisa} debaixo do braço. Se escapar, o rastro se apaga e o prazo encurta.`);
        out.clima = 'tensao'; break;
      }
      case 'negociacao': {
        const npc = obterNpc(R, W, P, E, { evitar: P.conv && P.conv.npc }); semearSaberes(R, W, P, E, npc, true); cena.npc = npc.id; cena.max = 2; cena.limite = 5;
        P.conv = { npc: npc.id, trocas: 0, desde: P.t }; v.npc = NPC.ref(R, npc, 'nome'); cena.preco = R.int(4, 12);
        out.texto = N.limpar(`${v.sentido} ${v.npc}, ${npc.papel}, ${NPC.gesto(R, npc, npc.humor)} e deixa claro que só trata de negócios: o que o grupo procura tem preço, e ${npc.g === 'f' ? 'ela' : 'ele'} sabe exatamente qual.`);
        out.falas.push({ npc: npc.nome, especie: npc.esp, texto: NPC.aplicarVoz(R, npc, R.tpl('Digamos {p} {moeda} e conversamos. Ou então, um favor: {q}.', { p: cena.preco, moeda: W.moeda, q: npc.quer }), { mundo: E.mundoKey }) });
        out.conversa = npc.nome; out.clima = 'desconfianca'; break;
      }
      case 'descanso': {
        cena.max = 2; cena.limite = 4;
        out.texto = N.limpar(`${v.sentido} ${R.pick(['Por um momento o perigo parece longe, e o grupo respira.', 'Há uma pausa rara na confusão, e ninguém quer ser o primeiro a quebrá-la.', 'O ritmo da história desacelera: é a hora de cuidar das feridas e das ideias.'], 'desc_i')}`);
        out.clima = 'calmo'; break;
      }
      case 'epilogo': {
        cena.max = 1; cena.limite = 3; out.clima = 'vitoria'; out.texto = ''; break;
      }
      default: out.texto = v.sentido; break;
    }
    out.texto = trocaD(out.texto, v);
    return out;
  }

  // ---------- Situação contínua da cena (parágrafo 2) ----------
  const PRESSAO = {
    encontro: ['{npc} espera uma resposta, e o tempo de espera começa a pesar.', 'Enquanto {npc} aguarda, o que se passa ao redor continua: ninguém ali tem o dia inteiro.', 'A conversa ainda está no começo, e {npc} deixa claro que não vai repetir o que já disse.'],
    pista: ['Ainda resta muito a olhar: {poiResto}. O que se esconde aqui não vai esperar para sempre.', 'Falta pouco para fechar a imagem, mas ainda existe {poiResto} a investigar.', '{poiResto} continua intocado, e é justamente ali que o olhar insiste em voltar.'],
    ambiental: ['O perigo não espera ninguém decidir; cada segundo conta.', 'O chão, o ar e o tempo conspiram: é preciso agir juntos.'],
    emboscada: ['A luta segue, e o fôlego começa a pesar.', 'Cada segundo de hesitação custa caro.', 'O terreno ao redor muda a cada golpe, e quem o usar melhor leva vantagem.'],
    dilema: ['A decisão precisa ser tomada agora: o tempo da hesitação já acabou.', 'O olhar de todos recai sobre o grupo: ninguém vai escolher por ele.'],
    descoberta: ['O que foi achado pede que alguém o examine antes que a curiosidade passe.', 'Há algo ali que não deveria ter sido achado tão fácil, e isso preocupa.'],
    perseguicao: ['A distância encurta e alarga conforme o caminho, e cada curva é uma decisão.', 'O alvo vai se afastando, e o que cada um escolher agora faz a diferença.'],
    negociacao: ['{npc} observa em silêncio, de braços cruzados, medindo o quanto o grupo está disposto a dar.', 'O preço está na mesa, e ninguém vai pagar por vocês.'],
    descanso: ['O fogo ou a calma dura pouco, e as conversas baixas ganham espaço.', 'Em silêncio, cada um se ocupa do que carrega por dentro.'],
    boss: ['Este combate é diferente: cada golpe decide mais do que parece.', 'Tudo o que foi construído até aqui pesa sobre este momento.'],
  };
  function poiResto(cena) { const r = cena.pois.filter((p) => !p.usado); return r.length ? r.map((p) => p.n).slice(0, 2).join(' e ') : 'um último detalhe'; }

  const FRAC_PRESS = [
    ['Longe dali, {marco}.', 'E, longe da vista de todos, {marco}.', 'Enquanto o grupo age, {marco}.'],
  ];
  /** Parágrafo de situação: sentidos + pressão da cena + complicação opcional. */
  function situacao(R, W, P, E, extra) {
    const cena = P.cena || { tipo: 'pista', pois: [], cenaTipo: E.cenaTipo };
    const v = varsCena(R, W, P, E, cena);
    const ps = [];
    if (extra && extra.conv) { ps.push(extra.conv); }
    else ps.push(sentido(R, cena.cenaTipo || E.cenaTipo, P));
    const pool = PRESSAO[cena.tipo] || PRESSAO.pista;
    let npcNome = ''; if (cena.npc && P.npcs[cena.npc]) npcNome = P.npcs[cena.npc].nome;
    const pr = R.tpl(R.pick(pool, 'press_' + cena.tipo), Object.assign(v, { npc: npcNome || 'alguém', poiResto: poiResto(cena) }));
    if (!(extra && extra.sem_pressao)) ps.push(pr);
    return trocaD(N.limpar(ps.join(' ')), v);
  }
  function complicacao(R, W, P, E, nivel) {
    const pool = COMPLIC[nivel] || COMPLIC.baixa;
    return R.tpl(R.pick(pool, 'comp_' + nivel), { coisa: P.arc.coisa, vilao: P.arc.vilao.nome });
  }

  // ---------- Resolução de cenas ----------
  /** Termina a cena atual: devolve texto de desfecho, efeitos e fatos. */
  function resolver(R, W, P, E, desfecho) {
    const cena = P.cena, A = P.arc, out = { texto: '', efeitos: {}, fatos: [], pista: null, xp: 0 };
    if (!cena || cena.resolvida) return out;
    cena.resolvida = true; A.feitas++; if (!desfecho || desfecho !== 'parcial') { /* nada */ }
    const quem = (E.chars[0] && E.chars[0].uid);
    switch (cena.tipo) {
      case 'pista': case 'descoberta': case 'perseguicao': case 'negociacao': case 'encontro': {
        const p = entregarPista(R, W, P, E, cena.tipo);
        if (p) { out.pista = p; out.fatos.push(`O grupo descobriu: ${p.texto}.`); }
        break;
      }
      case 'ambiental': out.xp = 5; break;
      case 'descanso': break;
      default: break;
    }
    if (cena.tipo === 'descoberta' || (cena.tipo === 'perseguicao' && desfecho !== 'parcial') || (cena.tipo === 'negociacao' && desfecho !== 'parcial')) {
      const d = cena.dado && cena.dado.item ? [cena.dado.item, cena.dado.tipo] : R.pick(W.loot, 'loot_r');
      if (quem) out.efeitos.itens_ganhos = [{ uid: R.pick(E.chars, 'loot_u').uid, item: d[0], tipo: d[1] }];
    }
    if (cena.tipo === 'descanso') { out.efeitos.cura = E.chars.filter((c) => c.vida < c.vidaMax).slice(0, 4).map((c) => ({ uid: c.uid, dados: '1d6' })); out.efeitos.mana = E.chars.slice(0, 3).map((c) => ({ uid: c.uid, qtd: 3 })); }
    return out;
  }

  // ---------- Clima ----------
  function climaDe(R, W, P, E, ctx) {
    const cena = P.cena || {}; const ts = cena.tipo;
    const m = ctx || {};
    if (m.vitoria) return 'vitoria';
    if (m.romance) return 'romance';
    if (ts === 'boss') return 'boss';
    if (E.mesa.inimigos && E.mesa.inimigos.length || ts === 'emboscada') return 'combate';
    if (m.humor === 'triste') return 'tristeza';
    if (m.humor === 'desconfiado' || m.humor === 'irritado') return 'desconfianca';
    if (ts === 'dilema') return 'escolha';
    if (ts === 'perseguicao') return 'tensao';
    if (ts === 'ambiental') return 'tensao';
    if (ts === 'descanso') return 'calmo';
    if (ts === 'viagem') return 'viagem';
    if (ts === 'epilogo') return 'vitoria';
    if (m.furtivo) return 'furtivo';
    if (P.tens >= 8 && (E.mundoKey === 'misterio' || E.mundoKey === 'conto')) return 'terror';
    if (E.mundoKey === 'mar' && P.tens < 6) return 'comedia';
    if (E.mundoKey === 'mar' && ts !== 'emboscada') return 'comedia';
    if (E.cenaTipo === 'taverna' && ts === 'encontro') return 'taverna';
    if (ts === 'pista') return 'misterio';
    if (P.arc && P.arc.etapa >= 5) return 'epico';
    if (ts === 'encontro') return P.tens >= 6 ? 'tensao' : 'aventura';
    return ts === 'descoberta' ? 'exploracao' : 'aventura';
  }

  // ---------- Saga ----------
  const SUBS_CAP = ['A Última Luz', 'O Peso do Silêncio', 'Os Passos na Neblina', 'O Preço da Pressa', 'Entre Dois Fogos', 'O Juramento Quebrado', 'A Estrada de Sal', 'Onde as Sombras Dormem', 'O Nome Esquecido', 'A Porta Sem Chave', 'O Canto do Corvo', 'A Hora do Lobo'];
  function tituloCapitulo(R, W, P, E, tipoAnt) {
    const A = P.arc, l = E.mesa.local || 'a Estrada';
    const modelos = { encontro: [`O Encontro em ${l}`, `Uma Palavra em ${l}`, `O Pedido de ${NPC.primeiroNome((P.npcs[(P.cena && P.cena.npc)] || { nome: 'um Desconhecido' }).nome)}`], pista: ['Os Rastros de ' + A.vilao.nome.split(/\s+/).slice(-1)[0], 'O que o Chão Guardava', 'Sinais na Poeira'], ambiental: ['O Perigo de ' + l, 'A Travessia', 'Contra o Vento'], emboscada: ['Sombras em ' + l, 'O Golpe na Escuridão', 'A Armadilha'], dilema: ['A Escolha Difícil', 'O Peso de um Sim', 'Dois Caminhos'], descoberta: ['O Segredo Escondido', 'O que Brilhava na Terra'], perseguicao: ['A Corrida', 'Atrás da Sombra'], negociacao: ['O Preço do Trato', 'Moedas e Promessas'], descanso: ['Uma Noite de Fogueira', 'O Respiro'], viagem: ['A Estrada de ' + l], boss: ['A Batalha de ' + l, 'O Ajuste de Contas'], epilogo: ['Depois da Tempestade'] };
    const t = R.pick((modelos[tipoAnt] || []).concat(SUBS_CAP), 'tit_cap');
    return N.txt(t, 60);
  }
  function planoCapitulo(R, W, P, E, ctx) {
    const A = P.arc, p = proximaPista(P);
    const q = p ? `Como descobrir ${p.id === 'quem' ? 'quem está por trás de tudo' : p.id === 'plano' ? 'o que ' + A.vilao.nome + ' quer' : p.id === 'onde' ? 'onde ' + A.vilao.nome + ' se esconde' : p.id === 'fraqueza' ? 'como vencer ' + A.vilao.nome : 'em quem confiar'}?` : `Como enfrentar ${A.vilao.nome}?`;
    return N.txt(`Pergunta: ${q} Obstáculo: ${A.perigo}, o relógio de ${A.vilao.nome} (${A.clock.cur}/${A.clock.max}) e alguém que mente. Termina quando o grupo achar a pista ou vencer o perigo.`, 300);
  }
  function titulosSaga(R, W, P, E) {
    const A = P.arc; const l = E.mesa.local || 'a Fronteira';
    const base = [
      [`${l} e o Chamado`, `A Sombra de ${A.vilao.nome.split(/\s+/).slice(-1)[0]}`, `O Primeiro Chamado`, `O Despertar em ${l}`],
      [`A Guerra das Sombras`, `O Mal Maior`, `O Inverno do Coração`, `A Traição Silenciosa`],
      [`A Última Batalha`, `O Reino Renascido`, `O Amanhecer Final`, `A Canção do Retorno`],
    ];
    return base.map((g, i) => N.txt(R.pick(g, 'tit_l' + i), 60));
  }
  function arcosSaga(P, W) {
    const A = P.arc;
    return [N.txt(`O grupo responde ao chamado, enfrenta ${A.vilao.nome} e vence, mas a vitória custa caro.`, 300), N.txt('O mal era maior do que parecia: alianças se partem, e o livro termina numa virada sombria.', 300), N.txt('Tudo o que foi plantado se reúne numa batalha final, e as escolhas dos personagens decidem o destino de todos.', 300)];
  }

  MP.enredo = { BASE_TENS, ALVO_TENS, PERDA, TIT_CENA, OBJ_CENA, HAZ, DILEMAS, nomesDaPremissa, novoArco, pistasAchadas, proximaPista, entregarPista, semearSaberes, poisDaCena, sentido, horaTexto, tickRelogio, complicacao, escolherProximaCena, atualizarEtapa, abrirCena, situacao, resolver, climaDe, obterNpc, varsCena, trocaD, tituloCapitulo, planoCapitulo, titulosSaga, arcosSaga, falaAbertura };
})(typeof window !== 'undefined' ? window : globalThis);
