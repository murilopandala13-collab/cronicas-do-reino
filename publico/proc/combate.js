/* Arquivo 5/7: combate narrado (inimigos com táticas, fases de chefe, defesas, saque, companheiros). */
(function (G) {
  'use strict';
  const MP = (G.MestreProc = G.MestreProc || {});
  const N = MP.nucleo, MU = MP.mundos;

  const EPITETOS = [['Magro', 'Magra'], ['Caolho', 'Caolha'], ['Ruivo', 'Ruiva'], ['Veloz', 'Veloz'], ['Grande', 'Grande'], ['Sorrateiro', 'Sorrateira'], ['Rabugento', 'Rabugenta'], ['Zarolho', 'Zarolha'], ['Teimoso', 'Teimosa'], ['Manco', 'Manca'], ['Barulhento', 'Barulhenta'], ['Desconfiado', 'Desconfiada']];
  const ATK_PERICIA = {
    'Armas pesadas': ['desce a arma com todo o peso do corpo', 'gira o corpo e solta um golpe largo', 'investe com um golpe pesado'],
    'Armas leves': ['finta para um lado e golpeia pelo outro', 'avança com um golpe rápido e certeiro', 'dança em volta e acerta onde dá'],
    'Pontaria': ['firma a mira e dispara', 'prende a respiração e solta o tiro', 'acompanha o movimento e atira'],
    'Briga': ['parte para o corpo a corpo', 'cola no adversário e distribui golpes', 'encurta a distância e acerta de perto'],
    'Magia ofensiva': ['canaliza a energia e a lança', 'estala os dedos e solta uma descarga', 'recita a palavra certa e faz o ar queimar'],
  };
  const ACERTO = {
    cs: ['O golpe acerta em cheio, melhor do que {n} esperava, e {alvo} cambaleia para trás.', 'Um acerto perfeito. {alvo} é sacudid{ao} de ponta a ponta.', 'Não podia ter sido mais limpo: {alvo} é lançad{ao} para trás, atordoad{ao}.'],
    alto: ['O golpe pega de raspão, e {alvo} resmunga, mais irritad{ao} que ferid{ao}.', 'O ataque encontra {alvo} de lado, abrindo um arranhão feio.', '{alvo} recua um passo, sentindo o golpe, mas ainda firme.'],
    meio: ['O acerto abre um ferimento visível, e {alvo} perde o ritmo.', '{alvo} grunhe de dor e perde terreno, respirando fundo.', 'A pancada arranca um gemido de {alvo}, que começa a dar sinais de cansaço.'],
    baixo: ['{alvo} já está nas últimas, cambaleando, e mal consegue erguer a guarda.', 'O golpe deixa {alvo} tonto, quase caindo.', '{alvo} olha em volta, com a vontade de lutar quase toda perdida.'],
    cai: ['{alvo} tomba de vez, derrotad{ao}.', 'Um último golpe, e {alvo} desaba, fora de combate.', '{alvo} cede, cai de joelhos e não levanta mais.'],
  };
  const ERRO = {
    f: ['O golpe encontra só o ar: {alvo} desvia por um fio.', '{alvo} lê o movimento e gira para o lado, sem um arranhão.', 'O ataque bate numa guarda firme, e a mão de {n} formiga.', 'Falta pouco, mas o pouco decide: {alvo} escapa.'],
    cf: ['O golpe sai desastroso: {n} se desequilibra e deixa a guarda aberta.', '{n} tropeça no próprio movimento, e {alvo} aproveita a brecha.', 'Tudo dá errado de uma vez: o ataque desvia, e {n} fica exposto.'],
  };
  const TATICA = {
    bruto: { fala: ['{ini} rosna e levanta a arma de novo.', '{ini} bufa, vermelh{ao}, e parte para cima de {alvo}.', '{ini} ruge e avança com passos pesados em direção a {alvo}.'], teste: ['Defesa', 'Atletismo'], nota: 9, dano: '1d6' },
    bando: { fala: ['Os inimigos se espalham em arco, e {alvo} fica no meio, sem saída.', 'Um deles circula por trás de {alvo}, enquanto os outros prendem as atenções.', 'O bando se fecha em volta de {alvo}, cada um por um lado.'], teste: ['Defesa', 'Acrobacia'], nota: 9, dano: '1d4' },
    astuto: { fala: ['{ini} faz uma finta e ataca de onde ninguém esperava, mirando {alvo}.', '{ini} sorri de canto e muda de lado, rápido, atrás de {alvo}.', '{ini} joga areia e avança sobre {alvo} no meio da confusão.'], teste: ['Percepção', 'Acrobacia'], nota: 9, dano: '1d4' },
    arqueiro: { fala: ['{ini} se afasta, mira e dispara contra {alvo}.', 'De longe, {ini} solta um disparo certeiro na direção de {alvo}.', '{ini} recua para ganhar distância e atira em {alvo}.'], teste: ['Acrobacia', 'Defesa'], nota: 9, dano: '1d4' },
    covarde: { fala: ['{ini} se joga sobre {alvo} num ataque desesperado e barulhento.', '{ini} avança com mais barulho que força, tentando afugentar {alvo}.', '{ini} faz um ataque rápido em {alvo} e recua logo em seguida.'], teste: ['Defesa', 'Acrobacia'], nota: 7, dano: '1d4' },
    espirito: { fala: ['{ini} atravessa o ar e estende dedos de névoa na direção de {alvo}.', 'Um frio súbito sobe pelas pernas de {alvo}: {ini} está bem ali, sem rosto.', '{ini} sussurra o nome de {alvo} de um jeito que arrepia até os ossos.'], teste: ['Resistência', 'Intuição'], nota: 10, dano: '1d4' },
    chefe: { fala: ['{ini} avança sem pressa e escolhe {alvo} como alvo, com um olhar de quem já decidiu.', '{ini} ergue o braço, e todo o salão parece prender a respiração antes de o golpe cair sobre {alvo}.', '{ini} varre a arena com o olhar e investe contra {alvo} com força de verdade.'], teste: ['Defesa', 'Resistência'], nota: 12, dano: '1d6' },
  };
  const FUGA = ['{ini} percebe que a coisa virou, solta um grito e sai em disparada pela primeira abertura.', 'Com a vida por um fio, {ini} larga tudo o que tinha nas mãos e foge para dentro das sombras.', '{ini} recua, tropeça, levanta e some correndo, sem olhar para trás.'];
  const FASE2 = ['{ini} cambaleia, mas em vez de cair, solta uma risada rouca. Algo muda: o ar pesa, e os olhos dele brilham com uma luz que antes não havia.', 'O golpe parecia decisivo, mas {ini} se ergue de novo, mais furioso que antes. A segunda parte da luta começa agora.', '{ini} arranca um pedaço do próprio disfarce e revela o que realmente é. O chão treme, e tudo fica bem mais sério.'];
  const FASE2_FALA = ['Vocês só me deram motivo para parar de brincar.', 'Agora a luta de verdade começa!', 'Acharam que seria fácil? Eu mal comecei!'];
  const ESPIRITO_LUZ = ['A luz acesa queima o espectro, e {ini} se encolhe, sibilando, a forma desfazendo nas bordas.', '{ini} recua da claridade como um bicho ferido, e o frio perde a força.'];
  const VITORIA = ['O último inimigo cai, e o silêncio que vem depois é mais alto que a luta inteira. Ofegantes, todos se olham: ainda estão de pé.', 'Acabou. A poeira baixa, e o campo é deles. Alguém ri de nervoso; outro apenas se apoia nos joelhos, tentando lembrar como se respira.', 'O combate termina sem aviso, como uma tempestade que simplesmente decide ir embora. O que sobra é o cheiro de terra revirada e a certeza de que poderia ter sido pior.'];
  const SAQUE = ['Entre os restos, {n} encontra {item}.', 'Vasculhando o que ficou, {n} acha {item}.', 'Caído perto dali, um detalhe chama a atenção de {n}: {item}.'];
  const DEFESA = {
    cs: ['{n} se esquiva com tanta graça que o golpe acerta um poste, e {ini} fica sem entender.', 'Um movimento perfeito: {n} não só desvia, como devolve um empurrão que desequilibra {ini}.'],
    s: ['{n} sente o vento do golpe passar rente e dá um passo para trás, intacto.', 'No último instante, {n} bloqueia, e o impacto morre no braço firme.', '{n} gira o corpo e deixa o ataque passar, ofegante, mas inteiro.'],
    f: ['O golpe de {ini} chega, e {n} sente o impacto antes de entender de onde veio.', '{n} reage tarde, e a pancada pega de lado, arrancando o ar dos pulmões.', 'Não dá tempo: o ataque de {ini} acerta {n} de raspão, mas dói pra valer.'],
    cf: ['{n} tropeça justo na hora errada, e o golpe de {ini} acerta em cheio.', 'O erro é feio: {n} se joga para o lado errado e recebe o ataque de frente.'],
  };
  const ALIADO_OPINA = ['{a} grita do outro lado: Eu seguro este aqui, vão em frente!', '{a} resmunga, ajeitando a arma: Isso está mais feio do que parecia.', '{a} lembra, entre dois golpes: O passo importante é {passo}. Não esqueçam!', '{a} avisa: Cuidado com {ini}, ele está esperando uma brecha.', '{a} ri, sem fôlego: Já vi pior. Não muito, mas já vi.'];

  // ---------- Inimigos ----------
  function nivelMedio(E) { const c = E.chars || []; return c.length ? Math.max(1, Math.round(c.reduce((s, x) => s + (x.nivel || 1), 0) / c.length)) : 1; }
  function criarInimigo(R, W, P, E, modelo, usados, eNivel) {
    const g = modelo.g || 'm', nomes = new Set([...(E.mesa.inimigos || []).map((x) => N.norm(x.nome)), ...usados.map(N.norm)]);
    let nome = modelo.n;
    if (nomes.has(N.norm(nome))) { for (let i = 0; i < 12; i++) { const e = R.pick(EPITETOS, 'epit'); const c = `${modelo.n} ${g === 'f' ? e[1] : e[0]}`; if (!nomes.has(N.norm(c))) { nome = c; break; } } }
    if (nomes.has(N.norm(nome))) nome = `${modelo.n} ${R.int(2, 9)}`;
    const esc = 1 + 0.08 * (eNivel - 1);
    const vl = modelo.vida, tipo = modelo.tipo;
    const vida = N.clamp(Math.round(R.int(vl[0], vl[1]) * esc), 4, tipo === 'chefe' ? 60 : 30);
    const nota = N.clamp(R.int(modelo.nota[0], modelo.nota[1]) + Math.floor((eNivel - 1) / 3), 4, 19);
    return { nome, tipo, vida, nota, g, tatica: modelo.tatica, esp: modelo.esp, base: modelo.n, prov: modelo.prov, atq: modelo.atq };
  }
  /** Cria um grupo de inimigos para uma emboscada ou ameaça. */
  function criarGrupo(R, W, P, E, opts) {
    opts = opts || {};
    const eN = nivelMedio(E), usados = [];
    const nj = Math.max(1, (E.chars || []).length);
    let lista = [];
    if (opts.chefe) {
      const v = P.arc && P.arc.vilao;
      const base = (v && v.modeloChefe) || R.pick(W.inimigos.filter((m) => m.vida[1] >= 12), 'chefe_m') || W.inimigos[0];
      const nome = v ? v.nome : 'Chefe';
      const vida = N.clamp(Math.round((20 + nj * 3 + (eN - 1) * 3) * (opts.fraco ? 0.75 : 1)), 14, 55);
      const boss = { nome, tipo: 'chefe', vida, nota: N.clamp(13 + Math.floor((eN - 1) / 3), 13, 16), g: v && /^(Rainha|Senhora|Madame|Baronesa|Condessa|Duquesa|Capitã|Doutora|Dona|Mulher|Presidente|A )/i.test(v.nome) ? 'f' : 'm', tatica: 'chefe', esp: v && v.esp ? v.esp : base.esp, base: nome, prov: [v ? v.bordao : 'Vocês chegaram longe demais.'], atq: base.atq, boss: true, fase: 1 };
      lista.push(boss);
      const ajudante = criarInimigo(R, W, P, E, R.pick(W.inimigos.filter((m) => m.vida[1] <= 14), 'aj_m') || W.inimigos[0], [nome], eN);
      lista.push(ajudante);
    } else {
      const n = N.clamp(opts.n || (nj >= 3 ? R.int(2, 3) : R.int(1, 2)), 1, 4);
      const modelo = opts.modelo || R.pick(W.inimigos.filter((m) => m.vida[1] <= 16), 'ini_m') || W.inimigos[0];
      for (let i = 0; i < n; i++) { const m = i === 0 || modelo.tatica === 'bando' ? modelo : (R.chance(0.5) ? modelo : R.pick(W.inimigos, 'ini_m2')); const e = criarInimigo(R, W, P, E, m, usados, eN); usados.push(e.nome); lista.push(e); }
    }
    return lista;
  }
  const artigoIni = (e) => (e.g === 'f' ? 'a' : 'o');
  const refIni = (e) => (e.boss || e.proprio ? e.nome : `${artigoIni(e)} ${e.nome}`);
  const refIniCap = (e) => N.cap(refIni(e));
  const concord = (s, e) => s.replace(/\{ao\}/g, '').replace(/ad\{ao\}/g, 'ad' + (e.g === 'f' ? 'a' : 'o')).replace(/(irritad|ferid|vermelh|sacudid|lançad|atordoad|derrotad)\{ao\}/g, (m, p) => p + (e.g === 'f' ? 'a' : 'o'));
  function fillIni(R, s, e, vars) {
    s = s.replace(/(\w)\{ao\}/g, (m, p) => p + (e.g === 'f' ? 'a' : 'o'));
    return R.tpl(s, Object.assign({ alvo: refIni(e), ini: refIni(e), Ini: refIniCap(e) }, vars));
  }

  /** Início do combate: texto e falas das provocações. */
  function entrada(R, W, P, E, grupo, ctx) {
    const nomes = grupo.map(refIni);
    const lista = nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1] : nomes[0];
    const abre = R.pick([`Sem aviso, ${lista} surge${grupo.length > 1 ? 'm' : ''} de ${ctx.poi ? MP.nucleo.prep('de', ctx.poi).replace(/^de /, 'trás ') : 'trás de uma sombra'}.`, `O silêncio dura pouco: ${lista} ${grupo.length > 1 ? 'bloqueiam' : 'bloqueia'} o caminho, e ninguém ali parece disposto a conversar.`, `Uma sombra se mexe, e de repente ${lista} ${grupo.length > 1 ? 'estão' : 'está'} ali, ${grupo.length > 1 ? 'prontos' : 'pronto'} para a briga.`, `${N.cap(lista)} ${grupo.length > 1 ? 'aparecem' : 'aparece'} sem um som, e o ar muda de cheiro: dá para sentir a briga chegando.`], 'ent_c');
    const chefe = grupo.find((e) => e.boss);
    const principal = chefe || grupo[0];
    const prov = R.pick(principal.prov || ['Hoje vocês não passam.'], 'prov_' + principal.base);
    return { texto: abre, fala: { npc: principal.nome, especie: principal.esp || 'humano', texto: prov.replace(/^"|"$/g, '') } };
  }

  /** Como o ataque do jogador foi. */
  const COMB_AMB = ['O barulho da luta ecoa e atrai olhares curiosos de longe.', 'Alguém tropeça no caos, e por um instante a formação se desfaz.', 'O chão está escorregadio, e cada passo exige atenção.', 'O cheiro de suor e de medo preenche o ar.', 'Um estalo seco ecoa quando algo se parte por perto.', 'A tensão é tanta que ninguém ousa respirar fundo.', 'O fôlego de todos já pesa, e a luta pede decisões rápidas.', 'Por um segundo, o tempo parece desacelerar.', 'A poeira levantada embaça a vista e esconde os movimentos.', 'Cada golpe parece mais pesado que o anterior.'];
  function narrarAtaque(R, W, P, E, a) {
    // a: {n, pericia, grau, ini, dano, fracao, morto, acaoPassado}
    const ini = a.ini; if (!ini) return '';
    const per = a.pericia in ATK_PERICIA ? a.pericia : 'Armas pesadas';
    const abre = a.acaoPassado && R.chance(0.7) ? `${a.n} ${a.acaoPassado}.` : `${a.n} ${R.pick(ATK_PERICIA[per], 'atk_' + per)}.`;
    let r;
    if (a.grau === 'cf') r = R.pick(ERRO.cf, 'err_cf');
    else if (a.grau === 'f') r = R.pick(ERRO.f, 'err_f');
    else if (a.morto) r = R.pick(ACERTO.cai, 'ac_cai');
    else if (a.grau === 'cs') r = R.pick(ACERTO.cs, 'ac_cs');
    else r = R.pick(a.fracao > 0.66 ? ACERTO.alto : a.fracao > 0.33 ? ACERTO.meio : ACERTO.baixo, 'ac_' + (a.fracao > 0.66 ? 'a' : a.fracao > 0.33 ? 'm' : 'b'));
    r = r.replace(/\{n\}/g, a.n);
    return N.limpar(abre + ' ' + fillIni(R, r, ini, { n: a.n }));
  }

  /** O que os inimigos fazem na sua vez. Devolve texto, fala, teste e saídas. */
  function reacao(R, W, P, E, vivos, alvoChar, ctx) {
    const out = { texto: '', falas: [], teste: null, saem: [], novos: [], clima: 'combate', condicoes: [] };
    if (!vivos.length) return out;
    const nj = (E.chars || []).length;
    // 1) covarde com pouca vida foge
    const fugir = vivos.find((e) => e.tatica === 'covarde' && e.vida / e.vidaMax <= 0.4 && vivos.length >= 1);
    if (fugir && !fugir.boss) {
      out.texto = fillIni(R, R.pick(FUGA, 'fuga'), fugir, {}); out.saem.push(fugir.nome);
      out.falas.push({ npc: fugir.nome, especie: fugir.esp || 'humano', texto: R.pick(['Eu não ganho o bastante para isso!', 'Isso não estava no contrato!', 'Me deixem em paz, eu desisto!'], 'fuga_f') });
      return out;
    }
    // 2) fase 2 do chefe
    const chefe = vivos.find((e) => e.boss);
    if (chefe && chefe.vida / chefe.vidaMax <= 0.5 && !(P.ini[chefe.nome] && P.ini[chefe.nome].fase2)) {
      P.ini[chefe.nome] = Object.assign(P.ini[chefe.nome] || {}, { fase2: 1 });
      out.texto = fillIni(R, R.pick(FASE2, 'fase2'), chefe, {});
      out.falas.push({ npc: chefe.nome, especie: chefe.esp || 'humano', texto: R.pick(FASE2_FALA, 'fase2_f') });
      if (vivos.length < 4) { const aj = criarInimigo(R, W, P, E, R.pick(W.inimigos.filter((m) => m.vida[1] <= 12), 'aj2') || W.inimigos[0], vivos.map((e) => e.nome), nivelMedio(E)); out.novos.push(aj); out.texto += ' ' + N.limpar(`${N.cap(refIni(aj))} também entra na luta, chamad${aj.g === 'f' ? 'a' : 'o'} pelo barulho.`); }
      out.clima = 'boss'; out.fase2 = true;
    }
    // 3) espírito recua da luz
    const esp = vivos.find((e) => e.tatica === 'espirito');
    if (esp && ctx.luz && !out.texto) { out.texto = fillIni(R, R.pick(ESPIRITO_LUZ, 'esp_luz'), esp, {}); out.danoLuz = esp.nome; }
    // 4) ataque a alguém que ainda não foi atacado
    const ator = out.fase2 ? chefe : R.pick(vivos, 'ini_ator');
    const tatica = TATICA[ator.boss ? 'chefe' : ator.tatica] || TATICA.bruto;
    const alvo = alvoChar;
    if (alvo && !ctx.semTeste && !out.danoLuz) {
      const nome = alvo.nome;
      let t = fillIni(R, R.pick(tatica.fala, 'tat_' + (ator.boss ? 'chefe' : ator.tatica)), ator, { alvo: nome });
      t = t.replace(/\{ini\}/g, refIni(ator)).replace(/\{alvo\}/g, nome);
      { const extra = []; if (ator.atq && ator.atq.length && R.chance(0.7)) extra.push(fillIni(R, '{Ini} ' + R.pick(ator.atq, 'atqv_' + ator.base) + '.', ator, {})); if (R.chance(0.5)) extra.push(R.pick(COMB_AMB, 'comb_amb')); if (extra.length) t = t + ' ' + extra.join(' '); }
      out.texto = out.texto ? out.texto + ' ' + t : t;
      const bando = vivos.length > 1 ? Math.min(2, vivos.length - 1) : 0;
      const nota = N.clamp((ator.boss ? ator.nota - 2 : ator.nota - 1) + (ator.tatica === 'bando' ? bando : 0), 6, 14);
      out.teste = { uid: alvo.uid, pericia: R.pick(tatica.teste, 'tt_' + ator.tatica), dificuldade: nota >= 13 ? 'extrema' : nota >= 8 ? 'complexa' : 'media', nota, motivo: `escapar do ataque ${ator.boss ? 'de ' + ator.nome : artigoIni(ator) === 'a' ? 'da ' + ator.nome : 'do ' + ator.nome}`, alvo: null, dano_se_falhar: ator.boss ? (out.fase2 ? '2d6' : '1d6') : tatica.dano };
      if (ator.tatica === 'espirito' && R.chance(0.5)) out.condicoes.push({ uid: alvo.uid, condicao: 'assustado' });
      P.atq[alvo.uid] = P.t;
    } else if (!out.texto) {
      out.texto = fillIni(R, R.pick(tatica.fala, 'tat2_' + ator.tatica), ator, { alvo: (alvoChar && alvoChar.nome) || 'o grupo' }).replace(/\{alvo\}/g, (alvoChar && alvoChar.nome) || 'o grupo');
    }
    // provocação
    if (R.chance(0.35) && !out.falas.length) { const reg = (P.ini && P.ini[ator.nome]) || ator; const usadas = reg.provUsadas = reg.provUsadas || []; const livres = (ator.prov || []).filter((x) => !usadas.includes(x)); if (livres.length) { const p = R.pick(livres, 'prov2_' + ator.base); usadas.push(p); out.falas.push({ npc: ator.nome, especie: ator.esp || 'humano', texto: p.replace(/^"|"$/g, '') }); } }
    return out;
  }
  const narrarDefesa = (R, n, ini, grau) => fillIni(R, R.pick(DEFESA[grau] || DEFESA.s, 'def_' + grau), ini, { n });

  function vitoria(R, W, P, E, nomeQuem, derrotados) {
    const itens = [];
    let t = R.pick(VITORIA, 'vit');
    const nj = (E.chars || []).length || 1;
    if (R.chance(0.7) && E.chars && E.chars.length) {
      const [item, tipo] = R.pick(W.loot, 'loot'); const quem = R.pick(E.chars, 'loot_q');
      itens.push({ uid: quem.uid, item, tipo });
      t += ' ' + R.tpl(R.pick(SAQUE, 'saque'), { n: quem.nome, item });
    }
    return { texto: t, itens };
  }
  function opiniaoAliado(R, aliado, vivos, passo) {
    const ini = vivos && vivos[0];
    return R.tpl(R.pick(ALIADO_OPINA, 'aliado_op'), { a: aliado.nome, passo: passo || 'seguir em frente', ini: ini ? refIni(ini) : 'o inimigo' });
  }

  MP.combate = { criarGrupo, criarInimigo, entrada, narrarAtaque, reacao, narrarDefesa, vitoria, opiniaoAliado, refIni, refIniCap, fillIni, TATICA, nivelMedio };
})(typeof window !== 'undefined' ? window : globalThis);
