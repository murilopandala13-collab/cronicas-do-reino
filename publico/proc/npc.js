/* Arquivo 4/7: NPCs vivos (personalidade, humor, memória, agenda) e gerador de falas por gramática combinatória. */
(function (G) {
  'use strict';
  const MP = (G.MestreProc = G.MestreProc || {});
  const N = MP.nucleo, MU = MP.mundos;

  const TRACOS = ['bondoso', 'ganancioso', 'medroso', 'orgulhoso', 'curioso', 'leal', 'mentiroso', 'sarcastico', 'solene', 'brincalhao', 'paranoico', 'saudoso', 'corajoso', 'ambicioso', 'ingenuo', 'rabugento', 'supersticioso', 'esperto'];
  const SEGREDOS = ['já trabalhou para {vilao} e se arrepende', 'sabe onde {coisa} está escondida e não contou a ninguém', 'deve dinheiro a quem não devia', 'viu {perigo} de perto e fugiu sem avisar ninguém', 'guarda uma carta de {vilao} que nunca respondeu', 'foi quem deixou {coisa} para ser achada', 'tem um irmão no lado de {vilao}', 'inventou metade das histórias que conta', 'tem medo de que descubram que não é quem diz ser', 'conhece uma passagem secreta em {lugar} e jurou nunca usá-la'];
  const FEM_CAB = /(a|ora|triz|esa|essa|ã)$/, MASC_CAB = /(o|ão|or|eiro|ário|ico|ês|ô|ói)$/;
  const AMBIG = new Set(['guia', 'sentinela', 'cientista', 'policial', 'comerciante', 'viajante', 'estudante', 'monge', 'grumete', 'contramestre', 'oficial', 'repórter', 'contrabandista', 'zelador', 'engenheira']);
  function generoDoPapel(R, papel) {
    const head = String(papel).split(/\s+/)[0].toLowerCase();
    if (AMBIG.has(head) && head !== 'zelador' && head !== 'engenheira') return R.chance(0.5) ? 'f' : 'm';
    if (FEM_CAB.test(head) && !/(o|ão)$/.test(head)) return 'f';
    if (MASC_CAB.test(head)) return 'm';
    return R.chance(0.5) ? 'f' : 'm';
  }
  const cabeca = (papel) => String(papel).split(/\s+/)[0].toLowerCase();

  // ---------- Criação ----------
  function criarNpc(R, W, P, o) {
    o = o || {};
    const pap = o.papel || R.pick(W.papeis, 'papel');
    let esp = pap.esp || o.esp;
    if (!esp) esp = R.peso(W.esp);
    const g = o.g || generoDoPapel(R, pap.p);
    const usados = Object.values(P.npcs).map((n) => n.nome);
    const nome = o.nome || MU.nomeNpc(R, W, esp, g, usados);
    const tr = N.uniq([...(pap.tr || []), R.pick(TRACOS, 'tr')]).slice(0, 3);
    const vars = vilVars(P, W);
    const npc = {
      id: o.id || N.norm(nome).replace(/[^a-z0-9]+/g, '-').slice(0, 24), nome, esp, g, papel: pap.p, animal: (W.animais && W.animais[esp] && (pap.a || R.pick(W.animais[esp], 'anim'))) || pap.a || null,
      tr, jeito: o.jeito || pap.j || 'normal', quer: R.tpl(pap.q, vars), segredo: R.tpl(R.pick(SEGREDOS, 'segr'), vars),
      humor: 'neutro', hT: 0, rel: {}, mem: [], dito: [], n: 0, status: 'ativo', saberes: [], bordao: R.pick(W.interj, 'bordao'),
      loc: o.loc || null, agenda: null, visto: P.t,
    };
    return npc;
  }
  function vilVars(P, W) {
    return { coisa: P.arc ? P.arc.coisa : W.coisas[0], perigo: P.arc ? P.arc.perigo : W.perigos[0], vilao: P.arc ? P.arc.vilao.nome : 'o inimigo', lugar: P.arc ? P.arc.lugarVilao : 'o fim da estrada' };
  }
  const arto = (n) => (n.g === 'f' ? 'a' : 'o');
  /** Formas de se referir ao NPC, para variar a prosa. */
  function ref(R, n, forma) {
    const head = cabeca(n.papel);
    const f = forma || R.pick(['nome', 'papel', 'nome', 'animal', 'pron'], 'refnpc');
    if (f === 'papel') return `${arto(n)} ${head}`;
    if (f === 'animal' && n.animal) return `${arto(n)} ${n.animal}`;
    if (f === 'animal' && n.esp !== 'humano') return `${arto(n)} ${n.esp === 'dragao' ? 'dragão' : n.esp}`;
    if (f === 'pron') return n.g === 'f' ? 'ela' : 'ele';
    return n.nome;
  }
  const primeiroNome = (nome) => String(nome).replace(/^(Mestre|Dona|Tio|Tia|Velho|Velha|Irmão|Irmã|Capitão|Capitã|Senhora|Seu|Doutor|Doutora|Dr\.|Professor|Sir|Madrinha|Padrinho|Dama|Duquesa|Chefe|Oficial|Agente|Zelador|Fiscal|Imediato|Contramestre|Madame|Navegador|Engenheira|Príncipe|Comodoro|Barão)\s+/i, '');

  // ---------- Gestos (narração) ----------
  const GESTO_HUMOR = {
    neutro: ['cruza os dedos sobre o peito', 'considera as palavras com calma', 'inclina a cabeça de leve', 'ajeita o que tem nas mãos', 'faz uma pausa antes de responder'],
    animado: ['abre um sorriso largo', 'bate palmas uma única vez', 'se inclina para a frente, de olhos acesos', 'solta uma risada curta', 'ganha cor no rosto'],
    desconfiado: ['estreita os olhos', 'dá meio passo para trás', 'olha para os lados antes de responder', 'cruza os braços e examina cada um', 'baixa a voz sem querer'],
    irritado: ['bufa, impaciente', 'fecha a cara', 'bate o dedo na bancada', 'aperta os lábios até virarem uma linha', 'vira de lado, mal disfarçando a raiva'],
    assustado: ['recua até esbarrar na parede', 'engole em seco', 'olha para a saída mais próxima', 'treme as mãos e as esconde nas dobras da roupa', 'encolhe os ombros'],
    triste: ['desvia o olhar para o chão', 'suspira fundo', 'afrouxa os ombros', 'esfrega os olhos com as costas da mão', 'fica um instante em silêncio'],
    encantado: ['arregala os olhos, sem jeito', 'ajeita a roupa às pressas', 'esquece o que fazia e sorri', 'leva a mão ao peito', 'cora até as orelhas'],
    divertido: ['ri baixinho, balançando a cabeça', 'dá um tapinha na própria perna', 'ergue uma sobrancelha, achando graça', 'abafa uma gargalhada', 'sorri de canto'],
  };
  const GESTO_ESP = {
    raposa: ['arrepia o pelo avermelhado', 'balança a cauda felpuda', 'ergue as orelhas pontudas'], lobo: ['eriça os pelos da nuca', 'mostra um brilho de presas', 'fareja o ar'], urso: ['funga fundo, largo como uma porta', 'coça a barriga com a pata enorme', 'se ergue em toda a altura'], coruja: ['gira a cabeça num ângulo impossível', 'pisca devagar, uma vez', 'estufa as penas'],
    gato: ['balança a ponta da cauda', 'lambe a pata, fingindo desinteresse', 'estreita as pupilas'], texugo: ['raspa as garras no chão', 'franze o focinho listrado', 'funga e resmunga'], cervo: ['mexe as orelhas', 'ergue a cabeça com os chifres à mostra', 'bate o casco'], coelho: ['treme o focinho', 'bate uma pata no chão', 'ergue as orelhas, alerta'],
    rato: ['esfrega as patinhas', 'agita os bigodes', 'olha de lado'], corvo: ['sacode as penas negras', 'inclina a cabeça de lado', 'bate o bico duas vezes'], dragao: ['solta um fio de fumaça pelas ventas', 'move a cauda, e o chão treme', 'desenrola o pescoço comprido'], ave: ['eriça as penas', 'bate as asas uma vez', 'inclina o bico'],
    sapo: ['infla a garganta e solta um coaxar curto', 'pisca devagar', 'estala a língua'], cavalo: ['bate o casco no chão', 'sacode a crina', 'bufa pelas narinas'],
  };
  function gesto(R, n, humor) {
    const base = GESTO_HUMOR[humor] || GESTO_HUMOR.neutro;
    if (n.esp !== 'humano' && GESTO_ESP[n.esp] && R.chance(0.4)) return R.pick(GESTO_ESP[n.esp], 'gesp_' + n.esp);
    return R.pick(base, 'ghum_' + humor);
  }

  // ---------- Humor ----------
  const HUMOR_PESO = { neutro: 0, animado: 1, encantado: 1.5, divertido: 1, triste: -0.3, assustado: -0.5, desconfiado: -1, irritado: -2 };
  const tem = (n, t) => n.tr.includes(t);
  /** Atualiza o humor do NPC conforme o que o jogador fez e quão bem foi. grau: cs|s|f|cf. */
  function novoHumor(n, int, grau, tom) {
    const ok = grau === 'cs' || grau === 's', crit = grau === 'cs' || grau === 'cf';
    let h = n.humor;
    const tr = (t) => tem(n, t);
    switch (int) {
      case 'elogiar': h = ok ? (tr('orgulhoso') || tr('ingenuo') || tr('saudoso') ? 'encantado' : tr('paranoico') ? 'desconfiado' : 'animado') : (tr('sarcastico') || tr('paranoico') ? 'desconfiado' : h); break;
      case 'flertar': h = ok ? (tr('orgulhoso') || tr('ingenuo') || tr('brincalhao') ? 'encantado' : tr('rabugento') || tr('solene') ? 'desconfiado' : 'divertido') : (tr('rabugento') ? 'irritado' : 'divertido'); break;
      case 'ofender': h = tr('medroso') ? 'assustado' : tr('bondoso') || tr('saudoso') ? 'triste' : tr('brincalhao') && ok ? 'divertido' : 'irritado'; break;
      case 'ameacar': h = ok ? (tr('corajoso') || tr('orgulhoso') || tr('rabugento') ? 'irritado' : 'assustado') : (tr('medroso') ? 'assustado' : 'irritado'); if (ok && (tr('corajoso') || tr('orgulhoso')) && crit) h = 'assustado'; break;
      case 'piada': h = ok ? (tr('solene') || tr('rabugento') ? 'neutro' : 'divertido') : (tr('sarcastico') ? 'divertido' : 'desconfiado'); break;
      case 'performance': h = ok ? 'animado' : 'divertido'; break;
      case 'mentir': h = ok ? h : 'desconfiado'; break;
      case 'acusar': h = ok ? (tr('orgulhoso') ? 'irritado' : 'assustado') : 'irritado'; break;
      case 'prometer': h = ok ? (n.humor === 'desconfiado' ? 'neutro' : 'animado') : 'desconfiado'; break;
      case 'oferecer_ajuda': h = ok ? 'animado' : h === 'triste' ? 'triste' : 'neutro'; break;
      case 'pedir_ajuda': h = ok ? h : (tr('ganancioso') ? 'desconfiado' : h); break;
      case 'subornar': h = ok ? (tr('ganancioso') ? 'animado' : tr('orgulhoso') ? 'irritado' : h) : 'desconfiado'; break;
      case 'saudar': h = ok && h === 'neutro' ? (tr('bondoso') || tr('brincalhao') ? 'animado' : 'neutro') : h; break;
      case 'perguntar': h = !ok && (h === 'neutro' || h === 'animado') ? 'desconfiado' : (ok && h === 'desconfiado' && crit ? 'neutro' : h); break;
      case 'recusar': h = tr('rabugento') ? 'irritado' : h === 'animado' ? 'triste' : h; break;
      case 'aceitar': h = ok ? 'animado' : h; break;
      case 'absurdo': h = tr('medroso') || tr('supersticioso') ? 'assustado' : tr('brincalhao') ? 'divertido' : 'desconfiado'; break;
      default: break;
    }
    if (tom === 'rude' && h === 'animado') h = 'neutro';
    return h;
  }
  /** Humor volta ao neutro com o tempo. */
  function esfriarHumor(n, t) { if (n.humor !== 'neutro' && t - (n.hT || 0) >= 5) { n.humor = 'neutro'; n.hT = t; } }

  // ---------- Memória ----------
  const MEM_FRASE = {
    ajudou: ['Não esqueci que você me ajudou {ref}.', 'Ainda lembro que você me ajudou {ref}, e isso conta muito.', 'Você me deu uma mão {ref}. Isso eu não esqueço.'],
    prometeu: ['Você me prometeu {ref}. Ainda estou esperando.', 'E aquela promessa, {ref}? Palavra dada, palavra cobrada.', 'Não esqueci o que você jurou {ref}.'],
    ofendeu: ['Ainda me lembro do que você me disse {ref}.', 'Você não foi gentil comigo {ref}, e eu guardo essas coisas.', 'Depois do que ouvi {ref}, é um milagre eu estar conversando.'],
    mentiu: ['Da última vez você mentiu para mim. Pense bem no que vai dizer agora.', 'Já me enganaram uma vez {ref}. Não vai ser de novo.', 'Mentira {ref}, lembra? Eu lembro.'],
    ameacou: ['Ainda sinto o gosto da sua ameaça {ref}.', 'Você me ameaçou {ref}. Não é assim que se ganha confiança.', 'Falou grosso comigo {ref}. Hoje fala mais baixo?'],
    elogiou: ['Gente educada como você é rara. Lembro do que me disse {ref}.', 'Não esqueci seus elogios {ref}. Fizeram bem.', 'Foi simpático comigo {ref}, e eu retribuo.'],
    subornou: ['Você já me pagou {ref}, então sei como trabalha.', 'Dinheiro eu lembro: você me pagou {ref}.'],
    abandonou: ['Da última vez você me deixou na mão {ref}.', 'Você sumiu {ref}, quando mais precisei.'],
    cumpriu: ['Você cumpriu o que prometeu {ref}. Isso pesa a seu favor.', 'Palavra cumprida {ref}: eu notei.'],
  };
  const QUANDO = ['lá atrás', 'na outra vez', 'outro dia', 'há pouco', 'ainda há pouco'];
  function lembrar(R, n, uid, t, jog) {
    const cand = (n.mem || []).filter((m) => (!m.uid || m.uid === uid) && t - m.t >= 2 && (m.rep || 0) < 2 && t - (m.ult || -9) >= 4);
    if (!cand.length) return null;
    cand.sort((a, b) => (b.peso || 1) - (a.peso || 1) || b.t - a.t);
    const m = cand[0]; m.rep = (m.rep || 0) + 1; m.ult = t;
    const pool = MEM_FRASE[m.k]; if (!pool) return null;
    let f = R.pick(pool, 'mem_' + m.k).replace('{ref}', m.ref ? m.ref : R.pick(QUANDO, 'quando'));
    return { texto: f, m };
  }
  function anotar(n, t, k, uid, ref, peso) {
    n.mem = n.mem || [];
    if (n.mem.some((m) => m.k === k && m.uid === uid && t - m.t < 4)) return;
    n.mem.push({ k, uid, t, ref: ref || '', peso: peso || 1, rep: 0 });
    while (n.mem.length > 8) n.mem.shift();
  }

  // ---------- Voz (estilo de fala) ----------
  const PROVERBIOS = ['Quem semeia vento colhe tempestade.', 'Água mole em pedra dura, tanto bate até que fura.', 'Cão que ladra não morde, mas quem ouve fica de olho.', 'Quem espera sempre alcança, desde que não durma no caminho.', 'De grão em grão a galinha enche o papo.', 'A pressa é inimiga da perfeição e amiga do tropeço.', 'Nem tudo que reluz é ouro, nem tudo que é velho é inútil.', 'Cada macaco no seu galho, cada segredo no seu baú.', 'Quem avisa amigo é.', 'Pelo rastro se conhece o bicho.', 'A noite é boa conselheira, mas péssima companheira.', 'Palavra dita não volta, como flecha solta.'];
  const RIMAS = ['Quem tem pressa come cru, e quem espera acha o baú.', 'Fala pouca, cabeça boa, de quem ouve o mundo à toa.', 'Quem não arrisca não petisca, e quem arrisca às vezes belisca.', 'Conversa franca e coração, valem mais que um bom bastão.', 'Passo firme, olho aberto, o caminho fica perto.', 'Quem mente demais se enrola, quem fala certo vai embora.', 'Trato feito é trato firme, quem quebrar o jura e se arrime.'];
  const SONS = { lobo: ['Grrr…', 'Rrrr.'], urso: ['Grrmf…', 'Hrrm.'], gato: ['Prrr…', 'Miau.'], raposa: ['Hm-hm!', 'Ih-ih.'], coruja: ['Huu… huu.', 'Uh.'], corvo: ['Cra!', 'Crááá.'], cavalo: ['Frrrr.', 'Ihiiii!'], rato: ['Quiic!', 'Tsc-tsc.'], sapo: ['Croac!', 'Blup.'], ave: ['Piu!', 'Cuic!'], cervo: ['Hmm.', 'Brr.'], coelho: ['Tum-tum!', 'Nhac.'], texugo: ['Grmpf.', 'Hunf.'], dragao: ['Hrrrmm.', 'Fffsss.'], humano: ['Ei.', 'Ora.'] };
  const SONS_MAR = ['Blub!', 'Clac-clac!', 'Bluuub.', 'Glub, glub.', 'Splish!'];
  const TECNICO = ['Afirmativo.', 'Processando.', 'Dados registrados.', 'Alerta.', 'Confirmado.', 'Calculando.'];
  function aplicarVoz(R, n, t, ctx) {
    const j = n.jeito;
    const sr = ctx && ctx.sr;
    switch (j) {
      case 'proverbios': return R.chance(0.65) ? `${t} ${R.pick(PROVERBIOS, 'prov')}` : t;
      case 'rimas': return R.chance(0.7) ? `${t} ${R.pick(RIMAS, 'rima')}` : t;
      case 'formal': {
        let x = t.replace(/\bvoc[êe]s\b/g, 'os senhores').replace(/\bvoc[êe]\b/g, sr || 'o senhor').replace(/\bBoas\b/g, 'Bom dia').replace(/\bpra\b/g, 'para').replace(/\btá\b/g, 'está');
        if (R.chance(0.3)) x = R.pick(['Permita-me dizer: ', 'Com todo o respeito, ', 'Se me permite, '], 'form') + x.charAt(0).toLowerCase() + x.slice(1);
        return x;
      }
      case 'giria': {
        let x = t.replace(/\bpara\b/g, 'pra').replace(/\bestá\b/g, 'tá').replace(/\bvocê\b/g, R.chance(0.5) ? 'cê' : 'você');
        if (R.chance(0.45)) x += ' ' + R.pick(['Tá ligado?', 'Beleza?', 'Firmeza?', 'Né?', 'Pode crer.'], 'gir');
        return x;
      }
      case 'gagueira': {
        let c = 0;
        return t.replace(/\b(eu|não|você|vocês|por|que|se|é|a|o|e)\b/gi, (m) => (c++ < 3 && R.chance(0.45) && m.length > 1 ? `${m[0]}-${m}` : m));
      }
      case 'curto': {
        const fr = t.split(/(?<=[.!?…])\s+/).filter(Boolean);
        let x = fr.slice(0, 2).join(' ');
        if (x.length > 150) x = fr[0];
        return x;
      }
      case 'bicho': { const s = W_MAR(ctx) ? R.pick(SONS_MAR, 'somm') : R.pick(SONS[n.esp] || SONS.humano, 'som_' + n.esp); return `${s} ${t}`; }
      case 'nautico': return R.chance(0.6) ? `${R.pick(['Por Netuno!', 'Pela barra do leme!', 'Mil tubarões!', 'Valha-me o convés!'], 'naut')} ${t}` : t;
      case 'tecnico': return `${R.pick(TECNICO, 'tec')} ${t.replace(/\bSim\b/g, 'Afirmativo').replace(/\bNão\b/g, 'Negativo')}`;
      case 'bordao': return R.chance(0.55) ? `${t} ${n.bordao}` : t;
      default: return t;
    }
  }
  const W_MAR = (ctx) => ctx && ctx.mundo === 'mar';

  // ---------- Gramática de falas ----------
  const ABERT = {
    neutro: ['Hum.', 'Pois bem.', 'Certo.', 'Ora.', 'Entendo.', 'Veja bem.'],
    animado: ['Ah, que bom!', 'Excelente!', 'Isso sim é conversa!', 'Gosto disso!', 'Ora, que alegria!', 'Muito bem!'],
    desconfiado: ['Hmm…', 'E por que quer saber?', 'Estranho, isso.', 'Sei.', 'Humm. Interessante.', 'Quem mandou perguntar?'],
    irritado: ['Hmpf.', 'Francamente!', 'Ora, essa!', 'Que falta de modos.', 'Chega disso!', 'Era só o que me faltava.'],
    assustado: ['E-eu…', 'Por favor, falem baixo!', 'Não me façam mal!', 'Ai…', 'Pelo amor de tudo!', 'Calma, calma!'],
    triste: ['Ah…', 'Se você soubesse…', 'Bem…', 'É…', 'Faz tempo que ninguém pergunta isso.'],
    encantado: ['Oh!', 'Mas que gentileza!', 'Fico até sem palavras.', 'Que encanto!', 'Oh, céus.'],
    divertido: ['Ha!', 'Essa foi boa!', 'Gostei de você.', 'Ah, essa eu não esperava!', 'Ora, ora!'],
  };
  // saudações por calor
  const SAUDAR = {
    quente: ['Boas, {jog}! Não é todo dia que aparece gente assim por aqui. Sou {nome}, {papel}.', '{jog}! Que bom ver você. Entre, fique à vontade.', 'Ora, {jog}, o prazer é meu. Em que {nome} pode ajudar?', 'Bem-vindo{ae}, {jog}. Aqui você é bem tratado{ae}.'],
    morno: ['Boas, {jog}. Sou {nome}, {papel}. O que traz vocês até aqui?', 'Olá. Você deve ser {jog}. Já ouvi falar de vocês.', 'Bom dia, {jog}. Não costumo ver vocês por estas bandas.', 'Ora, visitas. Em que posso ser útil?'],
    frio: ['Hmpf. Olá. Seja breve, {jog}.', 'Ah. É você. Diga logo o que quer.', 'Bom dia, se é que vale. Vá direto ao ponto.'],
    hostil: ['Não tenho nada a dizer a você, {jog}.', 'Sai da minha frente.', 'Volte quando tiver modos.'],
  };
  // v21.1: quem já foi apresentado não cumprimenta como se fosse a primeira vez
  const SAUDAR_DENOVO = {
    quente: ['{jog}! De volta? Fale, estou ouvindo.', 'Você de novo, {jog}. Que bom. O que falta?', 'Diga, {jog}. Onde tínhamos parado?'],
    morno: ['Pois não, {jog}. Continue.', 'Você outra vez. O que foi agora?', 'Ainda aqui, {jog}? Diga.', 'Sim? Onde tínhamos parado?'],
    frio: ['De novo você. Seja breve.', 'Já falamos, {jog}. O que mais quer?', 'Ainda aqui? Diga logo.'],
    hostil: ['Já disse que não tenho nada a dizer a você.', 'Você de novo. Suma.', 'Não insista, {jog}.'],
  };
  const PRESENTE = ['Me chamam de {nome}. Sou {papel} por aqui e já vi coisa demais para me assustar fácil.', 'O nome é {nome}. {papel_c} da região, a seu dispor, dentro do razoável.', 'Eu? {nome}, {papel}. Não há muito mais a dizer, a não ser que você pergunte direito.', '{nome}, {papel}. Algumas pessoas dizem que falo demais; outras, que falo de menos.'];
  const SELF = {
    quer: ['Neste momento, o que eu mais quero é {quer}. Só isso.', 'Para ser franco, só penso em {quer}.', 'Vou dizer sem rodeios: preciso {quer_inf}, e não tenho ninguém para me ajudar.'],
    passado: ['Trabalho como {papel} há mais tempo do que gostaria de contar.', 'Já fui mais jovem, mais ingênuo e bem mais barulhento. Hoje sou {papel}.', 'Minha vida é isto aqui: {papel}, todos os dias, com chuva ou sol.'],
  };
  // entrega de saber: envelope + fato
  const ENVELOPE = {
    quente: ['Venha cá, que eu conto: {s}.', 'Vocês parecem de confiança. Escutem: {s}.', 'Já que perguntou com educação, {s}.', 'Pelo que sei, {s}. E não conto isso a qualquer um.'],
    morno: ['Pelo que sei, {s}.', 'Escute, que vou dizer uma vez só: {s}.', 'Dizem por aí que {s}.', 'O que posso falar é que {s}.', 'Bem, {s}. É tudo o que sei.'],
    frio: ['Se é tão importante: {s}. Agora me deixe.', '{s}. Satisfeito?', 'Pois bem, {s}. Mas não foi de mim que ouviu.'],
  };
  const ESQUIVA = {
    nao_sabe: ['Isso eu não sei, {jog}. {outro_c}', 'Nunca ouvi falar disso, e olhe que ouço tudo.', 'Sobre isso, minha memória está em branco. {outro_c}', 'Não saberia lhe dizer. {outro_c}'],
    segredo: ['Isso eu prefiro não dizer.', 'Algumas coisas valem mais caladas do que contadas.', 'Não é assunto para se tratar em voz alta.', 'Perguntar é de graça, mas responder custa caro.'],
    muda: ['Mas deixemos isso de lado. {pergunta}', 'Falemos de outra coisa. {pergunta}', 'Isso não vem ao caso agora. {pergunta}'],
  };
  const PERGUNTA_VOLTA = ['E vocês, o que procuram aqui, afinal?', 'Mas e você, {jog}? Por que quer saber?', 'Antes disso, me diga: de onde vocês vieram?', 'E quem garante que vocês são de confiança?', 'Mas por que tanto interesse, hein?', 'Me diga uma coisa: vocês trabalham para quem?', 'O que vocês pretendem fazer com isso?'];
  const BARGANHA = {
    moeda: ['Informação custa, {jog}. Digamos {preco} {moeda} e a língua solta.', 'Eu falo, mas {preco} {moeda} ajudam a memória.', 'Tenho o que você quer. Por {preco} {moeda}, é seu.'],
    favor: ['Faço um trato: você me ajuda {quer_ger}, e eu conto o que sei.', 'Não é de graça. Primeiro, me faça um favor: {quer_inf}.', 'Troca justa: me ajude {quer_ger}, e falamos.'],
  };
  const MENTE = ['Isso? Ah, {s_falso}. Garanto.', 'Eu juro por tudo que é sagrado: {s_falso}.', 'Pelo que vi com estes olhos, {s_falso}. Podem confiar.', 'Se querem saber, {s_falso}. Fui eu mesmo quem viu.'];
  const REAGE = {
    elogiar: {
      orgulhoso: ['Ora, é verdade, não nego. Só não precisava dizer tão alto.', 'Finalmente alguém com bom olho para as coisas.', 'Hm. Você tem razão, mas continue.'],
      ingenuo: ['Eu? Sério mesmo? Ninguém nunca disse isso!', 'Ai, assim eu fico sem graça…', 'Que bonito de ouvir, obrigado de coração.'],
      paranoico: ['Elogio de graça? Quem paga a conta disso depois?', 'Muito gentil, mas o que você quer de mim, de verdade?'],
      sarcastico: ['Que gentil. Você ensaiou isso no caminho?', 'Bajulação logo cedo. Gosto, mas desconfio.'],
      _: ['Que gentileza a sua, {jog}.', 'Obrigado. Poucos dizem isso em voz alta.', 'Ora, isso me deixa de bom humor.', 'Agradeço. Nem sempre ouço coisas boas.'],
    },
    flertar: {
      rabugento: ['Pare com isso. Tenho mais o que fazer.', 'Que atrevimento! Guarde as gracinhas.'],
      solene: ['Fico lisonjeado, mas tenho deveres que me prendem.', 'Agradeço o gesto, porém não é o momento nem o lugar.'],
      _: ['Ora, {jog}, assim eu coro! Mas vamos manter o respeito, sim?', 'Hahaha! Você é ousado. Gostei da coragem, só não da pressa.', 'Fico lisonjeado, de verdade. Mas hoje tenho a cabeça em outros assuntos.', 'Que gentileza! Vamos devagar, que a conversa está boa.'],
    },
    ofender: {
      medroso: ['E-eu não quis incomodar… por favor, não grite!', 'Calma! Não precisa falar assim!'],
      bondoso: ['Isso doeu, {jog}. Eu só queria ajudar.', 'Não precisava ser tão duro. Mas eu entendo.'],
      brincalhao: ['Ha! Já ouvi insulto pior vindo de uma galinha.', 'Essa foi fraquinha. Quer tentar de novo?'],
      orgulhoso: ['Como ousa falar assim comigo?!', 'Repita isso e vai se arrepender, {jog}.'],
      _: ['Que falta de educação, {jog}. Pense melhor antes de abrir a boca.', 'Isso não se diz a ninguém. Muito menos a mim.', 'Vou fingir que não ouvi, mas guardo.'],
    },
    ameacar_cede: ['Está bem, está bem! Eu falo, mas por favor, abaixe isso!', 'Calma, {jog}! Não precisa disso! Eu conto tudo!', 'Tudo bem, tudo bem. Vocês venceram. Só não me machuquem.'],
    ameacar_resiste: ['Acha que me mete medo? Já enfrentei coisa pior que você.', 'Pode ameaçar à vontade. Não vai me arrancar nada assim.', 'Ora, vá em frente. Quero ver se tem coragem.'],
    ameacar_ri: ['Ha! Essa ameaça mal assusta uma galinha.', 'Sério? Isso foi uma ameaça? Que fofura.'],
    suborno_ok: ['Hmm. Isso muda tudo. Trato feito, {jog}.', 'Dinheiro fala alto. Tudo bem, vou ouvir sua proposta.', 'Já que insiste com tanta gentileza… vamos negociar.'],
    suborno_nao: ['Não sou homem de se vender por tão pouco.', 'Guarde o seu dinheiro, {jog}. Hoje não funciona.', 'Com tão pouco? Quem pensa que sou?'],
    suborno_orgulho: ['Está me oferecendo dinheiro? Que insulto!', 'Suborno? Em mim? Retire a oferta agora mesmo.'],
    prometer_ok: ['Quero acreditar. Palavra é palavra, {jog}. Não me falhe.', 'Está bem. Vou contar com isso. Não me deixe esperando.', 'Gosto de gente que promete olhando nos olhos. Vamos ver se cumpre.'],
    prometer_dud: ['Promessas, promessas. O vento leva todas elas.', 'Muito bonito de falar. Quero ver cumprir.', 'Já ouvi isso antes, e acabei na mão de ninguém.'],
    pedir_ok: ['Posso ajudar, sim. Mas não esqueça: um favor cobra outro.', 'Tudo bem, {jog}. Não custa tentar.', 'Vou ajudar, só desta vez. Não me abuse.'],
    pedir_nao: ['Não posso, {jog}. Tenho meus próprios problemas.', 'Ajudar? Com o quê, exatamente? Eu mal me viro sozinho.', 'Hoje não. Quem sabe amanhã, se eu estiver de bom humor.'],
    oferece_ok: ['Aceito de coração! Preciso mesmo de alguém como vocês: {quer}.', 'Que bom ouvir isso! Veja, o que eu preciso é {quer_inf}. Aceita?', 'Quer ajudar? Então escute: tudo o que eu quero é {quer}.'],
    oferece_nao: ['Agradeço, mas não preciso da ajuda de estranhos.', 'Gentileza sua. Mas prefiro me virar sozinho.'],
    piada_ri: ['Ha ha ha! Essa foi ótima! Conte outra.', 'Pffft… ora, não devia rir disso, mas ri. Boa.', 'Você é engraçado, {jog}. Isso ajuda.'],
    piada_seca: ['Hm. Não tenho humor para isso.', 'Engraçado. Eu estaria rindo, se não estivesse tão ocupado.', 'Isso era uma piada? Que coisa estranha.'],
    acusar_nega: ['Eu? Que absurdo! Retire o que disse!', 'Acusação grave, {jog}. Tem provas?', 'Está enganado. Nunca faria isso.'],
    acusar_cede: ['Está bem… eu fiz, mas tive meus motivos.', 'Ah, tá bom. Eu conto. Mas não me entreguem.', 'Quem te contou? Não importa. É verdade, e me arrependo.'],
    aceitar: ['Combinado, então. Fico feliz.', 'Ótimo! Gosto de gente que decide rápido.', 'Então está feito. Cada um cumpre a sua parte.'],
    recusar: ['Pena. Eu esperava outra resposta.', 'Entendo. Mas a oferta pode não durar.', 'Tudo bem, {jog}. A porta continua aberta.'],
    absurdo: ['Como é que é? Não entendi nada, mas parece perigoso.', 'Você está bem? Porque isso soou como coisa de quem bateu a cabeça.', 'Ha, essa eu vou contar na taverna.', 'Isso… não é possível, {jog}. Ninguém faz isso. Ninguém.'],
    conversar: ['Interessante o que diz, {jog}.', 'Hmm, vejo por esse lado também.', 'Pode ser. Já pensei nisso, mas nunca em voz alta.', 'Há verdade nisso que você diz.', 'Faz sentido. Continue.'],
    despedir: ['Vá em paz, {jog}. Se precisar, sabe onde me achar.', 'Até breve, então. Cuidado na estrada.', 'Boa sorte a vocês. Vão precisar.', 'Vá logo, então. E não se esqueça do que combinamos.'],
    recrutar_ok: ['Por que não? Estou cansado de ficar parado. Aceito!', 'Contem comigo. Vou pegar minhas coisas.', 'Sabe que eu estava esperando um convite desses? Aceito.'],
    recrutar_nao: ['Agradeço, mas minha vida é aqui. Quem sabe mais adiante.', 'Preciso ainda de {quer_c}. Sem isso, não saio daqui.', 'Ainda não confio em vocês o bastante para isso.'],
  };
  // marcas de traço, adicionadas ao fim com chance
  const TAG = {
    ganancioso: ['E nada disso é de graça, ouviu?', 'Aliás, uma gorjeta nunca fez mal a ninguém.', 'Quem sabe uns trocados ajudam a memória.'],
    medroso: ['Falem baixo, por favor. As paredes escutam.', 'Se alguém perguntar, eu nunca disse nada.', 'Melhor irmos logo, esse lugar me dá arrepios.'],
    orgulhoso: ['E lembrem-se de com quem estão falando.', 'Não é todo dia que ouvem isso de alguém como eu.', 'Registrem isso: foi um favor.'],
    curioso: ['Mas conte-me, o que tem aí nessa bolsa?', 'E essa história de vocês, de onde vem, afinal?', 'Eu adoraria saber o que vocês descobriram até agora.'],
    leal: ['Faço isso pelos que confiam em mim, e por mais ninguém.', 'Minha palavra vale mais que ouro.', 'Quem é leal comigo, tem a minha porta aberta.'],
    mentiroso: ['Podem confiar, eu nunca minto. Quase nunca.', 'Cada palavra é pura verdade, juro.', 'Se alguém disser o contrário, é inveja.'],
    sarcastico: ['Mas claro, que grande novidade.', 'Surpreendente. Quase não acreditei.', 'Ah, como eu adoro ser interrompido.'],
    solene: ['Que isso seja dito e guardado.', 'Peso as palavras antes de falar. Faça o mesmo.', 'Há coisas que exigem respeito, e esta é uma delas.'],
    brincalhao: ['Ha! E ainda dizem que não tenho jeito para conversa.', 'Se isso não der certo, ao menos rimos.', 'Falando nisso, ouvi uma piada sobre isso outro dia.'],
    paranoico: ['Vocês não foram seguidos, foram?', 'Quem mais sabe que estão aqui?', 'Ainda não decidi se vocês são amigos ou espiões.'],
    saudoso: ['No meu tempo era tudo diferente.', 'Antigamente isso não acontecia por aqui.', 'Essa conversa me lembra uns dias bons que já se foram.'],
    corajoso: ['Eu iria junto, se me deixassem.', 'Medo é coisa que a gente enfrenta de frente.', 'Não é perigo que me assusta.'],
    ambicioso: ['Quem chega primeiro, leva tudo, lembrem-se.', 'Alguém precisa lucrar com essa confusão, e não será outro.', 'Um dia ainda vão falar de mim com respeito.'],
    ingenuo: ['Espero que tenha ajudado!', 'Eu sempre acreditei nas pessoas, sabia?', 'Nunca pensei que isso fosse importante.'],
    rabugento: ['Mas é claro que ninguém me ouve.', 'Em minha época a gente respeitava a conversa alheia.', 'Que coisa mais chata ter que explicar tudo.'],
    supersticioso: ['Cuidado com as sextas-feiras, hein.', 'Bata na madeira, só por precaução.', 'Dizem que falar demais atrai mau agouro.'],
    esperto: ['Mas isso vocês já tinham percebido, não é?', 'Eu vejo mais do que digo, sempre.', 'O truque é saber quando ficar calado.'],
    bondoso: ['Se precisarem de qualquer coisa, é só pedir.', 'Cuidem-se, ouviram?', 'Eu só quero que todo mundo fique bem.'],
  };
  const GANCHO = {
    pergunta: PERGUNTA_VOLTA,
    aviso: ['Mas tomem cuidado com {perigo}.', 'E não se esqueçam: {perigo} não perdoa descuidos.', 'Fiquem atentos. {perigo} anda mais perto do que parece.'],
    convite: ['Se quiserem saber mais, é só continuar perguntando.', 'Há mais coisa por trás disso, se vocês tiverem estômago.', 'Se estiverem dispostos, posso contar o resto.'],
    pedido: ['Aliás, preciso de um favor: {quer_inf}. Podem ajudar?', 'Já que estão aí: eu também preciso de ajuda, {quer_inf}.', 'Uma coisa, antes que esqueça: {quer_inf}. Isso interessa a vocês?'],
  };
  const OUTRO_NPC = ['Mas talvez {outro} saiba mais.', 'Pergunte a {outro}, que vê tudo.', 'Tente falar com {outro}.'];

  /** Calor da relação: quente, morno, frio, hostil. */
  const calor = (d) => (d >= 2 ? 'quente' : d >= 0 ? 'morno' : d >= -2 ? 'frio' : 'hostil');
  const inf = (s) => String(s || '').replace(/^(para |de )/, '');

  /** Escolhe a fala de um NPC. Devolve {texto, humor, relDelta, saber, pedir, preco, mem, fim}. */
  function reagir(R, W, P, n, I, grau, ctx) {
    const ok = grau === 'cs' || grau === 's', crit = grau === 'cs' || grau === 'cf';
    const relJog = (n.rel[ctx.uid] || 0);
    const tr = (t) => tem(n, t);
    let disp = relJog + (HUMOR_PESO[n.humor] || 0) + (grau === 'cs' ? 2 : grau === 's' ? 1 : grau === 'f' ? -1 : -2) * 0.8;
    if (I.tom === 'educado') disp += 0.5; if (I.tom === 'rude') disp -= 1;
    if (tr('bondoso')) disp += 0.6; if (tr('rabugento')) disp -= 0.6; if (tr('paranoico') && relJog < 1) disp -= 0.6;
    const c = calor(disp);
    const vars = {
      jog: ctx.jog, nome: n.nome, papel: n.papel, papel_c: N.cap(n.papel), quer: n.quer, quer_inf: inf(n.quer), quer_ger: inf(n.quer), quer_c: n.quer, moeda: W.moeda, preco: ctx.preco || 3 + R.int(0, 6), ae: n.g === 'f' ? 'a' : 'o',
      perigo: P.arc ? P.arc.perigo : W.perigos[0], coisa: P.arc ? P.arc.coisa : W.coisas[0], vilao: P.arc ? P.arc.vilao.nome : 'o inimigo', lugar: ctx.local, outro: ctx.outroNome || 'alguém da vila', outro_c: ctx.outroNome ? R.tpl(R.pick(OUTRO_NPC, 'outro_npc'), { outro: ctx.outroNome }) : '', pergunta: R.pick(PERGUNTA_VOLTA, 'pv').replace('{jog}', ctx.jog),
    };
    vars.quer_ger = 'a ' + inf(n.quer).replace(/^(\w+)ar\b/, '$1ar');
    vars.quer_ger = inf(n.quer);
    const r = { texto: '', humor: novoHumor(n, I.int, grau, I.tom), relDelta: 0, saber: null, pedir: null, preco: null, mem: null, fim: null, ato: '' };
    const partes = [];
    const T = (pool, key) => R.tpl(R.pick(pool, key), vars);
    const tagChance = 0.35;
    let abrir = R.chance(0.55);
    const int = I.int;
    const sabe = (k) => n.saberes.find((s) => (s.k === k) && !s.usado);
    const condOk = (s) => !s.c || s.c === 'livre' || (s.c === 'confianca' && (relJog >= 1 || disp >= 1.5 || ok && crit)) || (s.c === 'medo' && n.humor === 'assustado') || (s.c === 'troca' && (ctx.pago || relJog >= 2 || disp >= 2.5)) || (ctx.confianca);

    if (int === 'saudar') {
      r.ato = 'saudar'; partes.push(n.apresentado || ctx.jaFalou ? T(SAUDAR_DENOVO[c], 'saud_' + c) : T(SAUDAR[c], 'sau_' + c)); abrir = false;
      if (!n.apresentado) { n.apresentado = 1; }
      if (ok && c !== 'hostil' && R.chance(0.5)) partes.push(T(GANCHO.pergunta, 'gp'));
    } else if (int === 'perguntar') {
      const top = I.topico || 'rumores';
      if (top === 'nome' || top === 'self') {
        r.ato = 'apresenta';
        if (c === 'hostil' || (c === 'frio' && !ok)) partes.push(T(ESQUIVA.segredo, 'esq_s'));
        else {
          if (top === 'nome' || !n.apresentado) partes.push(T(PRESENTE, 'pres'));
          if (top === 'self' || R.chance(0.4)) partes.push(T(SELF[R.chance(0.6) ? 'quer' : 'passado'], 'self'));
          n.apresentado = 1;
          if (top === 'self' && ok) r.pedir = { texto: n.quer };
        }
      } else if (top === 'outro_npc') {
        r.ato = 'fofoca';
        const alvo = ctx.alvoNpc;
        if (!alvo) partes.push(T(ESQUIVA.nao_sabe, 'esq_n'));
        else {
          const op = ok ? R.pick([`Conheço {o}, sim. É ${alvo.papel}, e ${alvo.g === 'f' ? 'está' : 'está'} sempre por aqui.`, `{o}? ${N.cap(alvo.papel)}. Gente de ${ok ? 'confiança, acho' : 'quem desconfio'}.`, `Ah, {o}. ${alvo.quer ? 'Anda atrás de uma coisa: ' + alvo.quer + '.' : 'Anda com a cabeça cheia.'}`], 'fof') : R.pick(['Não me meto na vida alheia.', 'Sobre {o}, prefiro não falar.'], 'fof2');
          partes.push(op.replace(/\{o\}/g, alvo.nome));
        }
      } else if (top === 'missao') {
        r.ato = 'missao';
        if (ok && condOk({ c: 'livre' })) { partes.push(T(REAGE.oferece_ok, 'of_ok').replace('Aceito de coração! ', '')); r.pedir = { texto: n.quer }; }
        else partes.push(T(ESQUIVA.muda, 'esq_m'));
      } else {
        const tipos = { perigo: ['perigo'], segredo: ['segredo', 'pista'], tesouro: ['tesouro', 'rumor'], lugar: ['lugar', 'pista'], rumores: ['rumor', 'perigo', 'lugar'], item: ['pista', 'tesouro', 'rumor'] }[top] || ['rumor'];
        let s = null; for (const k of tipos) { s = sabe(k); if (s) break; }
        if (!s && top !== 'segredo') s = sabe('pista') || sabe('rumor');
        if (!s) { r.ato = 'esquiva'; partes.push(T(ESQUIVA.nao_sabe, 'esq_n')); }
        else if (!ok) {
          r.ato = 'esquiva';
          if (tr('mentiroso') && relJog <= 0 && ctx.falso) { r.ato = 'mente'; partes.push(R.tpl(R.pick(MENTE, 'mente'), { s_falso: ctx.falso })); r.mentiu = ctx.falso; }
          else if (tr('ganancioso') || s.c === 'troca') { r.ato = 'barganha'; r.preco = vars.preco; partes.push(T(BARGANHA.moeda, 'barg_m')); }
          else partes.push(T(R.chance(0.5) ? ESQUIVA.segredo : ESQUIVA.muda, 'esq_x'));
        } else if (!condOk(s)) {
          if (s.c === 'troca') { r.ato = 'barganha'; if (R.chance(0.5) || !n.quer) { r.preco = vars.preco; partes.push(T(BARGANHA.moeda, 'barg_m')); } else { partes.push(T(BARGANHA.favor, 'barg_f')); r.pedir = { texto: n.quer }; } }
          else { r.ato = 'esquiva'; partes.push(T(ESQUIVA.segredo, 'esq_s')); if (relJog < 1 && R.chance(0.6)) partes.push(R.pick(['Ganhe minha confiança primeiro.', 'Não dou isso a quem acabei de conhecer.', 'Mostre que merece e eu falo.'], 'conf')); }
        } else {
          r.ato = 'entrega'; r.saber = s;
          const env = ENVELOPE[c === 'hostil' ? 'frio' : c];
          partes.push(R.tpl(R.pick(env, 'env_' + c), { s: s.t, jog: ctx.jog }));
          if (crit) partes.push(R.pick(['E vou além: ', 'Aliás, ', 'Já que estamos nisso, '], 'alem') + R.pick(['abram os olhos nas próximas horas.', 'não confiem em qualquer sombra.', 'vão precisar de sorte.'], 'alem2'));
        }
      }
    } else if (int === 'elogiar') {
      r.ato = 'elogio'; const pool = REAGE.elogiar[n.tr.find((t) => REAGE.elogiar[t])] || REAGE.elogiar._;
      partes.push(T(ok ? pool : REAGE.elogiar.paranoico.concat(REAGE.elogiar.sarcastico), 'elg')); if (ok) { r.relDelta = crit || relJog < 1 ? 1 : 0; r.mem = { k: 'elogiou' }; }
    } else if (int === 'flertar') {
      r.ato = 'flerte'; const t1 = n.tr.find((t) => REAGE.flertar[t]); partes.push(T(REAGE.flertar[t1 && !ok ? t1 : t1 && R.chance(0.5) ? t1 : '_'] || REAGE.flertar._, 'flt')); if (ok && !t1) r.relDelta = 1;
      r.romance = ok && !t1;
    } else if (int === 'ofender') {
      r.ato = 'ofensa'; const t1 = n.tr.find((t) => REAGE.ofender[t]); partes.push(T(REAGE.ofender[t1] || REAGE.ofender._, 'ofn')); r.relDelta = -1; r.mem = { k: 'ofendeu', peso: 2 };
    } else if (int === 'ameacar') {
      if (ok && !(tr('corajoso') || tr('orgulhoso')) || crit && ok) { r.ato = 'cede'; partes.push(T(REAGE.ameacar_cede, 'am_c')); r.relDelta = -1; r.confianca = true; r.mem = { k: 'ameacou', peso: 2 }; }
      else if (tr('brincalhao') && !ok) { r.ato = 'ri'; partes.push(T(REAGE.ameacar_ri, 'am_r')); r.relDelta = -1; r.mem = { k: 'ameacou' }; }
      else { r.ato = 'resiste'; partes.push(T(REAGE.ameacar_resiste, 'am_x')); r.relDelta = -1; r.mem = { k: 'ameacou', peso: 2 }; if (crit && !ok && (tr('corajoso') || tr('leal'))) r.fim = 'hostil'; }
    } else if (int === 'subornar') {
      if (tr('orgulhoso') && !tr('ganancioso') && !ok) { r.ato = 'insulto'; partes.push(T(REAGE.suborno_orgulho, 'sub_o')); r.relDelta = -1; }
      else if (ok || tr('ganancioso')) { r.ato = 'aceita_suborno'; partes.push(T(REAGE.suborno_ok, 'sub_ok')); r.pago = true; r.mem = { k: 'subornou' }; }
      else { r.ato = 'recusa_suborno'; partes.push(T(REAGE.suborno_nao, 'sub_n')); }
    } else if (int === 'prometer') {
      if (ok && c !== 'hostil') { r.ato = 'confia'; partes.push(T(REAGE.prometer_ok, 'pr_ok')); r.relDelta = relJog < 2 ? 1 : 0; r.mem = { k: 'prometeu', ref: I.obj ? 'sobre ' + I.obj : '', peso: 2 }; r.promessa = true; }
      else { r.ato = 'duvida'; partes.push(T(REAGE.prometer_dud, 'pr_d')); }
    } else if (int === 'pedir_ajuda') {
      if (ok && c !== 'hostil') { r.ato = 'ajuda'; partes.push(T(REAGE.pedir_ok, 'pd_ok')); r.pedir = { texto: n.quer, troca: true }; }
      else { r.ato = 'nega'; partes.push(T(REAGE.pedir_nao, 'pd_n')); }
    } else if (int === 'oferecer_ajuda') {
      if (c !== 'hostil' && (ok || n.quer)) { r.ato = 'aceita_ajuda'; partes.push(T(REAGE.oferece_ok, 'of_ok')); r.pedir = { texto: n.quer, aceito: true }; r.relDelta = 1; r.mem = { k: 'ajudou', ref: 'quando ofereceu ajuda' }; }
      else { r.ato = 'dispensa'; partes.push(T(REAGE.oferece_nao, 'of_n')); }
    } else if (int === 'piada' || int === 'performance') {
      r.ato = 'riso'; partes.push(T(ok && !(tr('solene') || tr('rabugento')) ? REAGE.piada_ri : REAGE.piada_seca, 'pia')); r.relDelta = ok && !(tr('solene') || tr('rabugento')) ? 1 : 0;
    } else if (int === 'acusar') {
      if (ok && (tr('medroso') || tr('ingenuo') || tr('bondoso') || crit)) { r.ato = 'confessa'; partes.push(T(REAGE.acusar_cede, 'ac_c')); r.confianca = true; r.confessou = true; }
      else { r.ato = 'nega'; partes.push(T(REAGE.acusar_nega, 'ac_n')); r.relDelta = -1; }
    } else if (int === 'aceitar') {
      r.ato = 'aceita'; partes.push(T(REAGE.aceitar, 'ace')); r.relDelta = 0; r.fechaTrato = true;
    } else if (int === 'recusar') {
      r.ato = 'recusa_jog'; partes.push(T(REAGE.recusar, 'rec'));
    } else if (int === 'despedir') {
      r.ato = 'despede'; partes.push(T(REAGE.despedir, 'dsp')); abrir = false; r.fim = 'parte';
    } else if (int === 'recrutar') {
      if (ok && relJog >= 1 && ctx.podeRecrutar) { r.ato = 'junta'; partes.push(T(REAGE.recrutar_ok, 'rcr_ok')); r.aliado = true; r.relDelta = 1; }
      else { r.ato = 'nao_junta'; partes.push(T(REAGE.recrutar_nao, 'rcr_n')); }
    } else if (int === 'absurdo') {
      r.ato = 'absurdo'; partes.push(T(REAGE.absurdo, 'abs'));
    } else if (int === 'mentir') {
      if (ok && !tr('paranoico') && !tr('esperto')) { r.ato = 'engole'; partes.push(R.pick(['Ah, então é isso. Faz sentido, não faz?', 'Hum. Se é assim que diz, acredito.', 'Ora, quem diria! Então estamos do mesmo lado.'], 'mnt_ok')); r.enganou = true; r.mem = { k: 'mentiu', hidden: true }; }
      else { r.ato = 'desconfia'; partes.push(R.pick(['Hm. Essa história tem mais furos que rede de pescador.', 'Não acredito em uma palavra, {jog}.', 'Você é péssimo mentindo. Tente a verdade.'], 'mnt_n').replace('{jog}', ctx.jog)); r.relDelta = -1; r.mem = { k: 'mentiu', peso: 2 }; }
    } else {
      r.ato = 'conversa'; partes.push(T(REAGE.conversar, 'conv'));
      if (ok && R.chance(0.5)) { const s = sabe('rumor'); if (s && condOk(s)) { r.saber = s; partes.push(R.tpl(R.pick(ENVELOPE.morno, 'env_morno'), { s: s.t })); } }
    }
    // abertura por humor
    let texto = partes.join(' ');
    if (abrir && r.ato !== 'saudar' && r.ato !== 'despede') texto = R.pick(ABERT[r.humor] || ABERT.neutro, 'ab_' + r.humor) + ' ' + texto;
    // gancho final
    const fecha = ctx.trocas >= 3 || r.fim;
    if (!fecha && !/\?\s*$/.test(texto)) {
      const q = R.f();
      if (r.ato === 'entrega' && q < 0.5) texto += ' ' + R.tpl(R.pick(GANCHO.aviso, 'g_av'), vars);
      else if (r.pedir && q < 0.8 && !r.pedir.aceito) texto += ' ' + R.tpl(R.pick(GANCHO.pedido, 'g_ped'), vars);
      else if (q < 0.4 && r.ato !== 'despede') texto += ' ' + R.tpl(R.pick(GANCHO.pergunta, 'gp2'), vars);
      else if (q < 0.55) texto += ' ' + R.tpl(R.pick(GANCHO.convite, 'g_cv'), vars);
    }
    // marca de traço
    if (R.chance(tagChance) && n.tr.length && r.ato !== 'despede') {
      const t1 = R.pick(n.tr, 'tagtr'); if (TAG[t1]) texto += ' ' + R.pick(TAG[t1], 'tag_' + t1);
    }
    // memória
    const mem = ctx.lembrar ? lembrar(R, n, ctx.uid, P.t, ctx.jog) : null;
    if (mem && r.ato !== 'despede' && r.ato !== 'saudar') texto = mem.texto + ' ' + texto;
    else if (mem && r.ato === 'saudar') texto += ' ' + mem.texto;
    // voz
    texto = aplicarVoz(R, n, texto, { sr: ctx.sr, mundo: ctx.mundoKey });
    r.texto = texto;
    return r;
  }

  /** Fala de fechamento: o NPC entrega algo concreto, recusa de vez ou parte. */
  const FECHO = {
    pista: ['Já falei demais. Levem isto: {s}. Agora me deixem, que tenho o que fazer.', 'Última coisa, e não repito: {s}. Boa sorte, vão precisar.', 'Chega de conversa. {s_c}. É tudo que tenho para vocês.'],
    item: ['Tome, {jog}. {item_c}. Já cansei de guardar isso.', 'Isto aqui vai lhe servir mais do que a mim: {item}. Fique com ele.', 'Aceite {item} como pagamento pela conversa, e vamos considerar o assunto encerrado.'],
    missao: ['Se querem me ajudar de verdade, eis o que eu preciso: {quer_inf}. Não vão se arrepender.', 'Faço um trato: resolvam isto para mim, {quer_inf}, e eu abro todas as portas que tenho.'],
    aliado: ['Pensei bem. Vou com vocês: minha vida aqui está parada demais.', 'Se vocês me aceitam, estou dentro. Já cansei de só ouvir histórias.'],
    recusa: ['Chega, {jog}. Não tenho mais nada a dizer, e se insistir chamo a guarda.', 'Esta conversa acabou. Passar bem.', 'Não vou dizer mais uma palavra. Tenha um bom dia, e fique longe de mim.'],
    parte: ['Preciso ir. Ainda tenho {quer} para resolver.', 'Desculpem, mas o dever chama. Nos vemos por aí.', 'Já falei o que podia. Agora o tempo é curto, e eu preciso ir.'],
    hostil: ['Já chega! Guardas! GUARDAS!', 'Você passou dos limites, {jog}!', 'Ora, quer briga? Vai ter briga!'],
  };
  function fecho(R, W, P, n, tipo, dados, ctx) {
    const vars = { jog: ctx.jog, s: dados && dados.s ? dados.s : '', s_c: dados && dados.s ? N.cap(dados.s) : '', item: dados && dados.item ? dados.item : '', item_c: dados && dados.item ? N.cap(dados.item) : '', quer: n.quer, quer_inf: inf(n.quer) };
    let t = R.tpl(R.pick(FECHO[tipo] || FECHO.parte, 'fecho_' + tipo), vars);
    return aplicarVoz(R, n, t, { sr: ctx.sr, mundo: ctx.mundoKey });
  }

  // ---------- Apartes entre NPCs e companheiros ----------
  const APARTE = {
    concorda: ['{o} concorda com a cabeça: Isso eu confirmo, {jog}.', 'É verdade. Eu mesmo vi.', 'Ele tem razão. Escutem.'],
    discorda: ['Não acredite em tudo, {jog}. Já vi {o} contar história melhor.', 'Isso não é bem assim, e você sabe.', 'Besteira. Vão por mim: a coisa é bem mais complicada.'],
    zomba: ['Haha, essa história eu conheço, termina sempre do mesmo jeito.', 'Lá vem {o} com mais um discurso.', 'Ninguém liga para isso, mas continue.'],
    avisa: ['Baixem a voz. Tem gente ouvindo.', 'Cuidado com o que dizem, aqui as paredes têm ouvidos.', 'Não é bom falar disso em campo aberto.'],
    curioso: ['E por que querem saber, afinal?', 'Interessante. Vocês trabalham para quem?', 'Hum. Isso vale ouro para quem souber usar.'],
  };
  function aparte(R, n2, nomeFalando, jog, ctx) {
    const tipo = n2.tr.includes('sarcastico') || n2.tr.includes('rabugento') ? R.pick(['zomba', 'discorda'], 'apt1') : n2.tr.includes('paranoico') || n2.tr.includes('medroso') ? 'avisa' : n2.tr.includes('curioso') || n2.tr.includes('esperto') ? 'curioso' : R.pick(['concorda', 'discorda', 'curioso'], 'apt2');
    let t = R.pick(APARTE[tipo], 'apt_' + tipo).replace(/\{o\}/g, nomeFalando).replace(/\{jog\}/g, jog);
    return aplicarVoz(R, n2, t, ctx || {});
  }

  MP.npc = { TRACOS, criarNpc, ref, gesto, novoHumor, esfriarHumor, lembrar, anotar, reagir, fecho, aparte, aplicarVoz, cabeca, primeiroNome, calor, arto, HUMOR_PESO, generoDoPapel };
})(typeof window !== 'undefined' ? window : globalThis);
