/* Arquivo 6/8: reatividade a qualquer coisa. Tabela de manejo genérico: intenção x grau x objeto do cenário. Sempre há consequência concreta. */
(function (G) {
  'use strict';
  const MP = (G.MestreProc = G.MestreProc || {});
  const N = MP.nucleo;

  const ACHADOS = ['um fio de tecido preso numa farpa, de cor que não combina com nada por ali', 'marcas de arrasto no chão, frescas demais para serem antigas', 'uma inscrição minúscula riscada na parte de baixo', 'um selo de cera quebrado ao meio', 'pegadas que entram e nunca saem', 'um cheiro doce demais para o lugar', 'uma pequena engrenagem de latão', 'um bilhete dobrado em quatro, molhado nas bordas', 'um desenho riscado a carvão, de olhos grandes', 'uma moeda de cunhagem estranha, tão nova que brilha', 'um símbolo repetido três vezes, como assinatura', 'um nó de corda que só um tipo de gente sabe dar'];
  const OBS = ['um movimento discreto a alguns passos', 'um padrão nas pegadas, sempre na mesma direção', 'dois vultos trocando palavras baixas e olhando em volta', 'uma luz que acende e apaga em intervalos regulares', 'o silêncio repentino de tudo ao redor, como se algo prendesse o fôlego', 'um brilho metálico entre as sombras', 'alguém que finge não estar olhando para o grupo', 'o jeito esquisito como os animais evitam um certo canto'];
  const DESMENTE = {
    item: ['A mão de {n} procura {obj} no lugar onde deveria estar e encontra só o vazio. Não existe {objn} ali, e todos percebem o gesto desperdiçado.', '{n} ergue o braço, pronto para usar {obj}, e fica com a mão no ar: não há {objn}, e nunca houve. Alguém ao lado pigarreia.', 'Por mais que {n} remexa nas coisas, {obj} simplesmente não existe entre o que carrega. O mundo, impassível, não finge por ninguém.'],
    titulo: ['{n} declara a grandeza como quem anuncia o clima, mas ninguém por perto jamais ouviu falar disso, e o jeito como olham diz que não vão fingir só para agradar.', 'A afirmação de {n} cai no chão como moeda falsa: há um silêncio, uma sobrancelha erguida e nada mais.'],
    parentesco: ['{n} fala de uma família grandiosa que ninguém reconhece. O mundo não confirma, e o olhar dos presentes faz sentir o tamanho do exagero.'],
    saber: ['{n} diz saber de tudo, mas ao tentar lembrar os detalhes as palavras escapam: o que não foi descoberto não vira certeza só por ser dito.'],
    poder: ['{n} tenta, mas o poder invocado não responde: o que existe no mundo é só o que o personagem realmente tem. Nada acontece, a não ser alguns olhares tortos.', 'O mundo, sem muita paciência, continua exatamente como estava, e {n} fica com a pose de quem prometeu algo que não podia cumprir.', 'Nada acontece. Nem faíscas, nem vento, nem aplausos. Só um grilo, ao longe, que parece rir.'],
  };
  const CS = ['E por um instante tudo conspira a favor: o resultado é melhor do que qualquer um planejou.', 'Foi tão limpo que até quem assistia fica em silêncio por um segundo.', 'A sorte, que quase nunca avisa, decide sorrir exatamente agora.', 'Parece até ensaiado, de tão perfeito.'];
  const CF = ['E, como se o mundo quisesse completar a lição, algo dá muito errado no pior momento.', 'Para piorar, a falha chama atenção de quem estava longe de perceber.', 'O azar, que adora plateia, escolhe justo agora para aparecer.', 'Um deslize desses não passa em branco: o preço vem rápido.'];

  const at = (g) => 'atent' + (g === 'f' ? 'a' : g === 'n' ? 'e' : 'o');

  const M = {
    investigar: { s: ['{n} examina {obj} com calma e, entre a sujeira e o tempo, acha o que escapava a todos: {achado}.', 'Com o olhar treinado, {n} repara em {obj_em} e descobre {achado}.', 'Revirando {obj}, {n} dá com {achado}, bem onde ninguém olharia.'], f: ['{n} vasculha {obj}, mas só encontra poeira e a sensação desagradável de estar perdendo tempo.', 'Por mais que {n} insista, {obj} não entrega nada, e os minutos passam.', '{n} olha {obj} de todos os ângulos e nada: ou não há o que achar, ou está muito bem escondido.'] },
    observar: { s: ['{n} fica {at} e acaba notando {obs}.', 'Parado, de olhos abertos, {n} repara em {obs}.', 'O olhar de {n} corre pelo ambiente e para em {obs}.'], f: ['{n} olha em volta, mas há gente demais, sombra demais e certeza de menos: nada de útil salta aos olhos.', 'O que {n} vê parece comum demais para significar algo, embora o pressentimento diga o contrário.'] },
    esconder: { s: ['{n} desliza para a sombra {obj_de} sem fazer um ruído, e o ambiente segue o seu curso, como se não houvesse ninguém ali.', 'Colado {obj_a}, {n} segura o fôlego, e quem passa perto não percebe coisa alguma.', 'Com cuidado, {n} se encolhe atrás {obj_de} e vira parte da paisagem.'], f: ['{n} tenta se esconder {obj_em}, mas um pé raspa no chão, e a cabeça de alguém se vira na direção do barulho.', 'O esconderijo de {n} é pior do que parecia: de lado, dá para ver exatamente onde ele está.'] },
    roubar: { s: ['Com dois dedos leves, {n} faz sumir {obj}, e o dono nem percebe o peso a menos.', 'Um esbarrão ensaiado, um pedido de desculpas, e {obj} troca de bolso sem testemunhas.', 'Distraindo os olhares, {n} faz {obj} desaparecer como se nunca tivesse existido.'], f: ['{n} estende a mão para {obj}, mas o gesto é lento demais, e um olhar desconfiado se crava na mão ainda no ar.', 'Quando os dedos de {n} tocam {obj}, alguém grita: Ladrão! Todas as cabeças se voltam.'] },
    incendiar: { s: ['Uma faísca basta: {obj} pega fogo, e a luz alaranjada joga sombras dançantes em todos os rostos. Há gritos e correria, mas o fogo está sob algum controle.', 'O fogo trepa por {obj} com um estalo faminto, e todo mundo ao redor recua, protegendo o rosto.'], f: ['{n} tenta acender {obj}, mas a chama morre numa baforada de fumaça cinzenta que arde nos olhos.', 'O fogo pega, sim, mas no lugar errado: lambe a manga de {n} antes que ele consiga apagar.'] },
    quebrar: { s: ['Com um estrondo, {obj} cede e se parte em pedaços, espalhando lascas e poeira por todos os lados.', 'Depois de um esforço, {obj} racha de cima a baixo, e o barulho ecoa muito mais do que {n} gostaria.'], f: ['{n} investe contra {obj}, mas o estrago é pequeno: só um arranhão e um estalo que atrai olhares.', '{obj} resiste, e o único que sai machucado do encontro é {n}, com a mão dolorida.'] },
    arrombar: { s: ['Depois de alguns instantes de trabalho paciente, {obj} cede com um clique satisfatório, abrindo caminho para o que havia do outro lado.', '{n} encontra o ponto certo, gira, empurra, e {obj} se abre sem um rangido.', 'Com jeito e uma boa dose de sorte, {obj} se rende: lá dentro, o ar é mais frio e cheira a coisa guardada.'], f: ['{obj} não se mexe: a tranca é melhor do que parecia, e {n} só consegue arranhar o metal.', '{n} sente o mecanismo ceder, mas no último momento algo emperra e faz um clique alto demais.'] },
    escalar: { s: ['{n} ganha impulso, firma a mão onde parecia impossível e vence {obj}, ofegante, mas inteiro.', 'Com um movimento firme, {n} atravessa o trecho difícil e chega do outro lado com a vista mudada.', 'Músculo, equilíbrio e teimosia: {n} supera {obj} e dá de cara com um novo ângulo da cena.'], f: ['{n} escorrega no meio do caminho, rodopia, se segura num galho e fica pendurado, com o coração batendo nas orelhas.', 'O esforço de {n} não basta: o obstáculo parece maior a cada tentativa, e a palma da mão arde.'] },
    usar_item: { s: ['{n} usa {obj} da maneira certa, e o efeito aparece sem demora: a situação ganha uma abertura que antes não existia.', 'Com {obj} nas mãos, {n} improvisa uma solução melhor do que o planejado.', '{obj} se mostra mais útil do que parecia, e todos ao redor notam a diferença.'], f: ['{n} tenta usar {obj}, mas a coisa não funciona como imaginado, e perde-se um tempo precioso.', '{obj} escorrega, emperra e só atrapalha; {n} guarda de volta, com a cara de quem aprendeu a lição.'] },
    magia: { s: ['O ar vibra quando {n} chama a energia, e ela vem: um clarão ou um sussurro de luz que muda o ambiente por um instante, deixando um cheiro de ozônio e de maravilha.', '{n} recita as palavras, e algo responde. Faíscas dançam entre os dedos e iluminam cada rosto de azul.'], f: ['A energia chega, mas não obedece: {n} perde o fio do feitiço, e o clarão se desfaz em fagulhas tímidas.', 'Falta uma sílaba, e a magia de {n} se dissolve em fumaça colorida, fazendo cócegas no nariz de todos.'] },
    curar: { s: ['Com mãos cuidadosas, {n} trata o machucado, e a cor volta ao rosto de quem estava ferido.', 'Bandagem, ervas e uma boa dose de paciência: {n} deixa a dor num patamar suportável.'], f: ['{n} faz o que pode, mas o ferimento é teimoso: a faixa mancha rápido, e a dor não cede.', 'A cura não pega: o jeito de {n} é bom, mas o material é pouco, e o machucado exige mais.'] },
    descansar: { s: ['Por um tempo, o grupo tem paz: o fogo estala, a respiração desacelera, e até os pensamentos parecem pesar menos.', '{n} se acomoda e recupera as forças. O mundo, por um instante, deixa de cobrar pressa.'], f: ['O descanso de {n} é interrompido a toda hora por barulhos, cãibras e pensamentos incômodos. Dorme-se pouco, e mal.', 'Apesar da boa vontade, {n} não consegue relaxar: algo no ar avisa que o sossego não vai durar.'] },
    lidar_animal: { s: ['Com voz baixa e mãos abertas, {n} conquista a confiança do bicho, que se aproxima e deixa o nariz roçar a palma.', 'O animal estuda {n} por um bom tempo, depois relaxa, como quem decide: este aqui eu aceito.'], f: ['O bicho recua, mostrando os dentes ou o branco dos olhos, e {n} entende o recado: ainda não é hora.', 'Em vez de se acalmar, o animal se agita ainda mais, e {n} precisa dar uns passos para trás.'] },
    rezar: { s: ['Num instante de silêncio, {n} sente um calor leve, como se alguém lá em cima prestasse atenção. O peito alivia e a mente clareia.', 'A prece de {n} sobe, e o ambiente parece suavizar as bordas: algo ouviu.'], f: ['{n} reza com todo o coração, mas só o eco responde, e o silêncio que fica pesa mais do que antes.', 'Nenhum sinal vem, e {n} se levanta com os joelhos doloridos e uma dúvida a mais.'] },
    consertar: { s: ['Com dedos firmes e um pouco de improviso, {n} faz {obj} voltar a funcionar, com um estalo, um zumbido e uma pequena vitória.', '{n} descobre o defeito, aperta aqui, solta ali, e {obj} funciona melhor do que antes.'], f: ['{n} desmonta {obj} e, na hora de montar, sobram duas peças que ninguém sabe de onde vieram.', 'O conserto de {n} só piora: {obj} solta uma faísca, um chiado e desiste de vez.'] },
    proteger: { s: ['{n} se coloca na frente do grupo, firme como uma porta, e o que vinha para atingir os outros bate nele primeiro, e perde força.', 'Em um movimento rápido, {n} cobre quem está mais exposto, ganhando segundos preciosos.'], f: ['{n} tenta cobrir os outros, mas o ângulo é ruim, e o impacto passa raspando por todos.', 'A defesa de {n} chega meio segundo atrasada, e todos sentem o susto na pele.'] },
    seguir: { s: ['{n} segue o rastro com paciência, sem pressa e sem perder o fio, e a trilha leva a um ponto que ninguém tinha visto.', 'A uma distância segura, {n} acompanha o alvo, notando para onde ele olha, onde para, com quem fala.'], f: ['{n} perde o rastro numa curva e fica girando no mesmo lugar, tentando recuperar a direção.', 'O alvo vira de repente, e {n} precisa se enfiar atrás da primeira coisa que encontra para não ser visto.'] },
    esperar: { s: ['Nada acontece por um bom tempo, e esse nada diz muita coisa: dá para ouvir os detalhes que a pressa escondia.', '{n} espera. O mundo, porém, não espera junto: ao redor, alguma coisa muda, devagar, mas muda.'], f: ['A espera se estica, e o que era tensão vira impaciência: alguém começa a bater o pé, e o ruído atrapalha o silêncio.', 'Esperar não resolve, e o tempo perdido cobra seu preço: algo se move longe dali, e o grupo não está lá para ver.'] },
    fugir: { s: ['{n} dispara pela abertura mais próxima, pulando o que aparece, e deixa para trás os gritos e o barulho.', 'Numa corrida de pânico e boas pernas, {n} abre distância o suficiente para respirar de novo.'], f: ['{n} corre, mas tropeça e perde o ritmo; quem vem atrás encurta a distância a cada passo.', 'A fuga de {n} encontra um beco sem saída, e é hora de dar meia-volta e pensar em outra coisa.'] },
    piada: { s: ['A piada de {n} cai tão bem que alguém ao redor engasga rindo, e o clima pesado se desfaz por um instante.', '{n} faz graça no momento exato, e até quem estava de cara fechada deixa escapar um sorriso.'], f: ['{n} conta a piada, e o que se ouve em troca é o som de um grilo, fiel e imparcial.', 'A graça de {n} sai torta; ninguém ri, e o silêncio que se segue dura exatamente um minuto a mais do que deveria.'] },
    performance: { s: ['{n} se joga na apresentação com tudo, e quem estava passando para para ver. Alguém bate palmas, depois outro, depois todos.', 'A voz de {n} enche o espaço, e por um instante todos esquecem o que vieram fazer.'], f: ['{n} tropeça no ritmo, esquece uma parte e termina no meio de uma palma tímida.', 'A apresentação de {n} sai desafinada, e algumas pessoas fingem um interesse repentino pelo próprio sapato.'] },
    viajar: { s: ['Com o rumo escolhido, o grupo se põe a caminho, e o cenário vai mudando devagar sob os pés.'], f: ['O caminho escolhido se mostra pior do que parecia, e o grupo perde tempo com desvios e lama.'] },
    explorar: { s: ['{n} se move com atenção e vai abrindo o cenário: o que parecia uma coisa só se revela várias.', 'O que {n} faz muda um pouco o clima do lugar, e a cena responde, devagar.'], f: ['O que {n} faz não dá o resultado esperado, mas ensina algo sobre o lugar: ele não é tão simples quanto parecia.', 'A tentativa de {n} sai desajeitada, mas acende um pensamento: talvez haja outro jeito.'] },
    absurdo: { s: ['{n} anuncia o feito impossível com tanta convicção que por um segundo o mundo parece considerar a ideia. Só um segundo.'], f: ['{n} tenta o impossível, e o mundo, educado, responde com um silêncio constrangedor.'] },
    atacar_vazio: { s: ['{n} parte para o ataque, mas não há ninguém à frente: o golpe corta o ar, e o susto vem de alguém atrás {obj_de}, que se assusta.'], f: ['O golpe de {n} acerta o ar, e o eco ressoa por mais tempo que a vergonha.'] },
  };
  /** Vergonhas e piadas de cena para ações absurdas (sempre uma consequência concreta). */
  const CONSEQ_ABS = ['Dois curiosos que passavam apontam para {n} e se afastam, cochichando.', 'Um cachorro vira-lata resolve seguir {n} por uns cem metros, só por curiosidade.', 'A notícia viaja rápido: em pouco tempo, ninguém por ali leva {n} a sério até o fim do dia.', 'Alguém, ao fundo, bate palmas devagar, com sarcasmo.', 'O grupo troca olhares: haverá piadas internas sobre isso por muito tempo.'];
  const CONSEQ_ESPERA = ['Enquanto o tempo passa, {mundo}.', 'E o mundo segue: {mundo}.'];

  /** Gera o parágrafo de reação à ação do jogador. */
  function manejar(R, W, P, E, A) {
    // A: {I, grau, char, g, obj, poi, ver, cena}
    const I = A.I, nome = A.char ? A.char.nome : 'o grupo', g = N.genero(A.char);
    const ok = A.grau === 'cs' || A.grau === 's';
    let int = I.int;
    if (!M[int]) int = 'explorar';
    if (int === 'atacar') int = 'atacar_vazio';
    const o = N.varsObj(A.obj || A.poi || 'a situação');
    const vars = Object.assign({ n: nome, at: at(g), achado: R.pick(ACHADOS, 'achado'), obs: R.pick(OBS, 'obs'), poi: A.poi || '' }, o);
    let t;
    const info = { prog: ok ? (A.grau === 'cs' ? 2 : 1) : 0, tens: 0, efeitos: {}, alerta: false };
    if (I.invencao) {
      const tipo = I.invencao.tipo;
      const ov = N.varsObj(I.invencao.termo);
      t = R.tpl(R.pick(DESMENTE[tipo] || DESMENTE.item, 'desm_' + tipo), Object.assign({ n: nome }, ov));
      info.prog = 0; info.desmentiu = true; info.fato = tipo === 'item' ? `${nome} não possui ${I.invencao.termo}.` : null;
      return Object.assign(info, { texto: N.limpar(t) });
    }
    if (I.int === 'absurdo' || (I.int === 'magia' && A.char && A.char.sobrenatural === false)) {
      t = R.pick(DESMENTE.poder, 'desm_poder').replace(/\{n\}/g, nome) + ' ' + R.pick(CONSEQ_ABS, 'abs_c').replace(/\{n\}/g, nome);
      info.prog = 0; info.tens = 0;
      return Object.assign(info, { texto: N.limpar(t) });
    }
    const pool = M[int][ok ? 's' : 'f'];
    t = R.tpl(R.pick(pool, `man_${int}_${ok ? 's' : 'f'}`), vars);
    const acao = I.acaoPassado && R.chance(0.75) ? N.cap(`${nome} ${I.acaoPassado}`).replace(/\s+/g, ' ') + '. ' : '';
    if (A.grau === 'cs') t += ' ' + R.pick(CS, 'man_cs');
    if (A.grau === 'cf') { t += ' ' + R.pick(CF, 'man_cf'); info.tens = 1; info.alerta = true; }
    if (!ok) info.tens += 1;
    // efeitos concretos por intenção
    const eff = info.efeitos;
    if (ok) {
      if (int === 'roubar' && A.char) eff.moedas = [{ uid: A.char.uid, qtd: R.int(2, A.grau === 'cs' ? 14 : 8) }];
      if (int === 'incendiar') info.tens += 1;
      if (int === 'curar' && A.alvoCura) eff.cura = [{ uid: A.alvoCura, dados: A.grau === 'cs' ? '1d6' : '1d4' }];
      if (int === 'descansar' && E.chars) eff.cura = E.chars.filter((c) => c.vida < c.vidaMax).slice(0, 4).map((c) => ({ uid: c.uid, dados: '1d4' }));
      if (int === 'rezar' && A.char && A.grau === 'cs') eff.mana = [{ uid: A.char.uid, qtd: 3 }];
    } else {
      if (int === 'incendiar' && A.grau === 'cf' && A.char) eff.dano = [{ uid: A.char.uid, dados: '1d4', motivo: 'queimadura' }];
      if (int === 'escalar' && A.grau === 'cf' && A.char) eff.dano = [{ uid: A.char.uid, dados: '1d4', motivo: 'queda' }];
      if (int === 'quebrar' && A.grau === 'cf' && A.char) eff.dano = [{ uid: A.char.uid, dados: '1d4', motivo: 'estilhaços' }];
      if (int === 'magia' && A.grau === 'cf' && A.char) eff.condicoes = [{ uid: A.char.uid, condicao: 'exausto' }];
    }
    info.int = int;
    info.texto = N.limpar(acao + t);
    return info;
  }
  M.__x = null;
  MP.manejo = { manejar, M, ACHADOS, OBS, CONSEQ_ABS, DESMENTE, CS, CF, at };
})(typeof window !== 'undefined' ? window : globalThis);
