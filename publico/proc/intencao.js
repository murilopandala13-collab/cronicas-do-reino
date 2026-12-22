/* Arquivo 3/7: compreensão de intenção em PT-BR livre (sem acento, gíria, erros leves) e extração de entidades. */
(function (G) {
  'use strict';
  const MP = (G.MestreProc = G.MestreProc || {});
  const N = MP.nucleo;

  // [id, regex sobre texto normalizado (sem acento, minúsculo), peso, lado: s=fala, a=ação, b=ambos]
  const LEX = [
    ['saudar', /\b(ola|oi|oie|opa|salve|e ai|eai|bom dia|boa tarde|boa noite|saudac\w*|cumprimento\w*|cumprimentar|prazer em|muito prazer|bem[- ]?vind\w*|como vai|tudo bem com)\b/, 3, 's'],
    ['despedir', /\b(tchau|adeus|ate (logo|mais|a proxima|breve|la|amanha)|fui|vou (indo|embora)|me retiro|preciso ir|nos vemos|despedi\w*|boa viagem|ate outra hora)\b/, 3, 's'],
    ['elogiar', /\b(lind[oa]s?|bonit[oa]s?|incrivel|admiro|admirav\w*|parabens|maravilh\w*|sabi[oa]|talent\w*|impressionante|genial|excelente|magnific\w*|nobre|honrad[oa]|que (voz|belo|bela|lindo|linda)|voce e (o|a) melhor|obrigad[oa] por tudo|grande (heroi|mestre|guerreir\w+)|elogi\w*|brilhante|gentil)\b/, 2, 's'],
    ['flertar', /\b(seus olhos|seu sorriso|sorriso lindo|dancar comigo|jantar comigo|apaixon\w*|paquer\w*|namor\w*|casar comigo|beijo|charmos[oa]|conquist\w+ voce|encantad[oa] com voce|flert\w*|meu bem|minha flor)\b/, 3, 's'],
    ['ofender', /\b(idiota|burr[oa]|estupid[oa]|imbecil|cretin[oa]|feio|feia|fedid[oa]|inutil|covarde|ridicul[oa]|lixo|nojent[oa]|palhac[oa]|trouxa|otari[oa]|babaca|asno|tolo|tola|bobo|bobalhao|maldit[oa]|desgrac\w+|cala (a )?boca|some daqui|que (nojo|ridiculo)|velh[oa] (ranzinza|chat[oa])|gordo|magrelo|ignorante|inferior|verme|praga)\b/, 3, 's'],
    ['ameacar', /\b(vou (te |lhe )?(matar|machucar|quebrar|destruir|bater|acabar|queimar|derrubar|pegar)|ameac\w+|ou (voce|vc|tu) (fala|conta|entrega|abre|paga)|se (voce )?nao (falar|contar|entregar|abrir|ajudar|colaborar)|vai se arrepender|facil ou (pelo modo )?dificil|nao me teste|cuidado comigo|ultima chance|voce nao quer me ver bravo|vou fazer voce|te arrebento|te pego|vai pagar caro)\b/, 4, 's'],
    ['subornar', /\b(suborn\w+|propina|pagar|pago|pagarei|moedas?|ouro|dinheiro|preco|barganh\w+|negoci\w+|trocar|troca|ofereco|oferta|comprar|compro|vender|vendo|desconto|creditos?|dobroes?|conchinhas?|quanto (custa|quer|cobra|pede)|acordo|proposta|recompensa|pagamento|paga bem|gorjeta)\b/, 2, 's'],
    ['mentir', /\b(menti|mentindo|mentirei|minto|fing[eoi]\w*|disfarc\w+|me passo por|sou (um|uma|o|a) (enviad[oa]|mensageir[oa]|guarda|nobre|rei|rainha|principe|princesa|medic[oa]|inspetor\w*|agente|capita[oa]|sacerdot\w+|fiscal|oficial)|na verdade (eu )?sou|ninguem precisa saber|blef\w+|engan\w+|conversa fiada|e tudo mentira|invent\w+ uma)\b/, 3, 's'],
    ['prometer', /\b(prometo|prometer|juro|palavra de|dou (a )?minha palavra|garanto|voltarei|volto (aqui|para|com|depois)|trago (de volta|para voce)|farei isso|cumprirei|pode contar comigo|tem minha palavra|fica tranquil[oa], eu|eu resolvo isso para voce)\b/, 3, 's'],
    ['oferecer_ajuda', /\b(posso (te |lhe )?ajudar|deixa (comigo|eu)|eu (te |lhe )?ajudo|precisa de ajuda|em que posso|me ofereco|quer ajuda|estou aqui para ajudar|ofereco (minha )?ajuda|conte comigo|pode contar|vamos ajudar|o que posso fazer por voce|como posso ajudar)\b/, 4, 's'],
    ['pedir_ajuda', /\b(ajud(a|e|ar|em)|socorro|preciso (de|que)|poderia me|pode me|me (empresta|da|leva|mostra|ensina|acompanha)|por favor|suplic\w+|imploro|peco (a )?voce|favor)\b/, 2, 's'],
    ['perguntar', /(\?|\b(quem|qual|quais|quando|onde|como|por ?que|porque|quanto|sera que|sabe (de|algo|onde|quem|se)|conhece|ja ouviu|me (diga|diz|conta|fala|explica)|diga|conte|fale|explique|pergunto|saberia|o que (e|foi|houve|aconteceu|voce|ha|tem|significa|quer)|que (historia|lugar|coisa) e)\b)/, 2, 's'],
    ['recrutar', /\b(junte-se|junta-te|venha comigo|vem comigo|se junt\w+|recrut\w+|contrat\w+|quer (vir|se juntar|nos acompanhar)|acompanh\w+ (a gente|nos|a nos)|viaje conosco|faca parte|junte-se a nos|entre para (o |a )?(grupo|tripulacao|turma|equipe))\b/, 4, 's'],
    ['acusar', /\b(acus\w+|culpad[oa]|foi voce|voce (que|e quem|mentiu|roubou|fez)|sei que (foi|voce)|confess\w+|admit\w+|desmascar\w+|descobri que voce|mentiroso|mentirosa)\b/, 3, 's'],
    ['aceitar', /\b(aceit\w+|combinado|fechado|topo|tudo bem|certo|pode ser|claro|com certeza|vamos la|trato feito|negocio fechado|concordo|beleza|ta bom|esta bem|sim\b|ok\b|positivo)\b/, 2, 's'],
    ['recusar', /\b(recus\w+|nao quero|nao aceito|jamais|de jeito nenhum|nem pensar|negativo|nao vou|prefiro nao|nao obrigad[oa]|nunca|desisto|esquece)\b/, 2, 's'],
    ['atacar', /\b(atac\w+|golpe\w*|golpeio|bato|bater|soco|socar|chuto|chutar|espanc\w+|esfaque\w+|apunhal\w+|cort[oae]\w*|acert\w+|derrub\w+|firo|ferir|mato|matar|disparo|disparar|atiro|atirar|flecha\w*|invisto|investir|esmag\w+|pancada|combat\w+|luto|lutar|enfrent\w+|duelo|desembainho|saco (a |minha |meu |o )?(espada|adaga|faca|arco|machado)|arremess\w+)\b/, 3, 'a'],
    ['magia', /\b(feitic\w+|magia|magico|magica|encantament\w+|conjur\w+|invoc\w+|bola de fogo|raio|runa\w*|ritual|canaliz\w+|ilusao|mana\b|arcan\w+|mistic\w+|lanco um|poder\w*|transform\w+|levito|teletransp\w+)\b/, 3, 'a'],
    ['fugir', /\b(fug\w+|corro|correr|escapar|escapo|recuo|recuar|retirada|sair correndo|vamos embora|dar o fora|caio fora|saio correndo|abandon\w+|dou no pe|vazar|vazo)\b/, 3, 'a'],
    ['esconder', /\b(me escond\w+|escond[oa]-?me|escondo|escondemos|escond\w+ (atras|embaixo|debaixo|na|no|nas|nos|sob|entre)|esgueir\w+|furtiv\w+|sorrateir\w+|silenciosamente|nas sombras|de fininho|sem ser visto|camufl\w+|me agacho|em silencio|na surdina|de mansinho|disfarcad[oa])\b/, 3, 'a'],
    ['roubar', /\b(roub\w+|surrup\w+|furt\w+|afan\w+|pungu\w+|bolsos?|carteira|pilh\w+|levo sem|pego (escondid|sem (ninguem|que))|bater a carteira|tiro (discretamente|sem ninguem)|gatun\w+)\b/, 3, 'a'],
    ['incendiar', /\b(incendi\w+|queim\w+|ateio|ateia|ateando|fogo (em|na|no|ao)|pego fogo|acendo (o|a|um|uma) (palha|casa|barraca|cortina|ponte)|bota fogo)\b/, 4, 'a'],
    ['quebrar', /\b(quebr\w+|destr\w+|demol\w+|racho|rasg\w+|explod\w+|inund\w+|sabot\w+|estilhac\w+|arromb\w+ (a |o )?(parede|muro|porta)|derrubo (a |o )?(porta|parede|muro|estatua|coluna|portao))\b/, 3, 'a'],
    ['arrombar', /\b(arromb\w+|fechadura|destranc\w+|trancad[oa]|cadeado|ferrolho|grade|portao|abrir|abro|forco (a )?(porta|tranca|janela)|gazua|ganzua|janela|cofre|bau|porta|tranca|tampa|alcapao)\b/, 2, 'a'],
    ['escalar', /\b(escal\w+|sub[oi]r?|subo|pulo|pular|salt\w+|nado|nadar|mergulh\w+|atravess\w+|empurr\w+|levant\w+|carreg\w+|arrast\w+|puxo|puxar|equilibr\w+|rapel|trepo|me lanco|desco|descer|cruzo|cruzar|pendur\w+|me agarro)\b/, 2, 'a'],
    ['investigar', /\b(investig\w+|examin\w+|inspecion\w+|vasculh\w+|reviro|revist\w+|procur\w+|busco|buscar|analis\w+|pista\w*|rastro\w*|pegadas?|olho de perto|checo|verific\w+|estud\w+|decifr\w+|leio|ler\b|escrit\w+|inscric\w+|livro\w*|mapa\w*|carta\w*|diario|documento\w*|vestigio\w*|evidenc\w+|cheiro|cheirar|cheiro (o|a))\b/, 2, 'a'],
    ['observar', /\b(observ\w+|olh\w+|vigi\w+|espio|espiar|escut\w+|ouvir|ouco|presto atencao|notar|reparo|encaro|fico atent[oa]|sondo|ve(r|jo)|espreit\w+|percebo|percep\w+)\b/, 1, 'a'],
    ['usar_item', /\b(uso|usar|utiliz\w+|empunh\w+|visto|equip\w+|bebo|beber|tomo|tomar|acendo|acender|aplico|ativo|ativar|amarro|amarrar|corda|tocha|lanterna|pocao|elixir|frasco|chave|amuleto|cajado|escudo|tonico|cantil|bussola|luneta|ferramenta|cristal|celula)\b/, 2, 'a'],
    ['curar', /\b(cur[oa]|curar|trat[oa]r?|bandag\w+|medic\w+|remedio|pocao de cura|socorr\w+|primeiros socorros|ressusc\w+|reanim\w+|bencao|benzer|enfaix\w+|faixa)\b/, 3, 'a'],
    ['descansar', /\b(descans\w+|dorm\w+|acamp\w+|repous\w+|fogueira|sento|sentar|relax\w+|cochil\w+|pausa|passar a noite|montar acampamento|armar (a )?barraca|comer|jantar|almoc\w+|cafe da manha|lanche|tomar um|hora de comer|recuperar as forcas|ficar de guarda)\b/, 2, 'a'],
    ['viajar', /\b(vou (para|pra|ate|a|ao|na|no|aos|as|ate o|ate a)|ir (para|pra|ate|a|ao)|segu(ir|imos|ir) (para|pra|ate|rumo)|viaj\w+|rumo (a|ao|aos)|caminh\w+ (ate|para|pra)|partir (para|pra)|sigo (para|pra|ate)|vamos (para|pra|ate|a|ao)|embarc\w+|zarp\w+|decol\w+|navego|cavalgo|partimos|pegar a estrada|seguir viagem|seguimos)\b/, 3, 'a'],
    ['piada', /\b(piada|rir|rio|haha\w*|kkk\w*|hehe|engracad\w+|zoar|brincadeira|trocadilho|palhacada|imit\w+|faco graca|conto uma piada|fazer graca|imitacao|careta)\b/, 3, 'b'],
    ['performance', /\b(danc\w+|cant\w+|assobi\w+|toco (um|uma)? ?(flauta|violao|alaude|gaita|tambor)|musica|apresentacao|declamo|poema|verso\w*|teatro|recito|rodopio)\b/, 3, 'b'],
    ['lidar_animal', /\b(animal|animais|bicho\w*|cavalo|cao\b|cachorro|gato|passaro|corvo|lobo|urso|dragao|peixe|polvo|vaca|ovelha|galinha|cervo|raposa|domar|acarici\w+|afag\w+|assobio para|falo com (o|a) (animal|bicho))\b/, 2, 'a'],
    ['rezar', /\b(rez[oa]\w*|oro\b|oracao|ben[cç]ao|invoco os deuses|medit\w+|pedir aos? (deuses|ceu|estrelas|ancestrais|santos)|ajoelh\w+)\b/, 3, 'a'],
    ['consertar', /\b(conserto|consertar|reparo|reparar|hack\w*|invad\w+|program\w+|ligo|ligar|desligo|desligar|fio\b|fios|circuito|maquina|motor|engrenag\w+|computador|terminal|painel|alavanca|botao|radar|celular|sistema|aparelho|ferramenta|montar|desmontar|improvis\w+)\b/, 2, 'a'],
    ['proteger', /\b(proteg\w+|defend\w+|cubro|bloqueio|bloquear|me coloco na frente|aparo|esquiv\w+|escudo|resguard\w+|protejo)\b/, 3, 'a'],
    ['seguir', /\b(sigo (ele|ela|o|a|os|as)|segu(i|ir) (ele|ela|o|a)|rastre\w+|persig\w+|vou atras)\b/, 3, 'a'],
    ['esperar', /\b(espero|esperar|aguard\w+|fico (parad[oa]|quiet[oa]|calad[oa]|aqui)|nao faco nada|paro|permanec\w+|nada\b|passo a vez|deixo como esta)\b/, 2, 'a'],
    ['absurdo', /\b(voo|voar|invoco um dragao|viro (um|uma)|me transform\w+|paro o tempo|sou (o |a )?(deus|deusa|imortal|invenciv\w+|todo-poderos\w+)|dinheiro infinito|todos (me )?obedec\w+|mato todos|explodo (o|a) (reino|castelo|mundo|planeta|cidade|universo)|bomba atomica|meteoro|apago (o|a) (mundo|reino)|compro o reino|destruo o mundo|ressuscito (todos|o rei)|nasci rei|tenho (todos os )?poderes|laser nos olhos|super forca|o chao e lava|vou (comer|dominar) o mundo|me torno rei|virar (um |uma )?(dragao|deus))\b/, 4, 'a'],
  ];
  const TOPICOS = [
    ['nome', /\b(seu nome|como (voce )?se chama|quem (e )?voce|quem (e )?vc|qual (e )?(o )?seu nome|apresente-se|se apresent\w+)\b/],
    ['self', /\b(sobre voce|fale de voce|sua (vida|historia|familia|origem|rotina)|o que voce faz|o que (voce )?quer|voce (e|vem) daqui|de onde (voce )?(e|vem)|seu trabalho|seu oficio|sua profissao|seu passado)\b/],
    ['missao', /\b(missao|objetivo|tarefa|trabalho|o que (devo|devemos|preciso|precisamos|temos que) fazer|por onde comeco|proximo passo|o que fazer|precisa de (nos|mim)|o que voce precisa|como (posso|podemos) ajudar)\b/],
    ['perigo', /\b(perig\w+|ameac\w+|monstro\w*|inimig\w+|cuidado|risco\w*|vilao|vilania|culpad[oa]|quem fez|quem esta por tras|criatura\w*|medo|assusta\w*|o que (esta )?(acontecendo|ameaca))\b/],
    ['segredo', /\b(segred\w+|escond[eo]\w*|misteri\w+|oculto|verdade|nao conta|mentira|revelar|revele|omite|esconde algo|o que voce sabe)\b/],
    ['tesouro', /\b(tesouro\w*|riqueza\w*|ouro|joia\w*|valios\w+|recompensa|premio|relic\w+|artefat\w+|bau\b|fortuna|dinheiro escondido)\b/],
    ['lugar', /\b(onde (fica|esta|e|ficam)|caminho|como (chego|chegar|vou|ir|se chega)|qual o caminho|direcao|mapa|perto daqui|fica longe|trajeto|rota|atalho|que lugar|passagem)\b/],
    ['rumores', /\b(rumor\w*|boato\w*|novidade\w*|noticia\w*|ouvi dizer|dizem|contam|o que (esta )?(acontec\w+|houve|rolando)|que (ha|tem) de novo|historia\w*|lenda\w*|conto\b|fofoca\w*|andam falando)\b/],
    ['item', /\b(esse objeto|este objeto|essa coisa|esse item|este item|isto|isso aqui|o que (e )?isso|esta chave|essa chave|este mapa|esse mapa|esta carta|essa carta|o (selo|amuleto|diario|livro|pergaminho|cristal|baú))\b/],
  ];
  // Itens que todo personagem "tem" (partes do corpo e qualidades): não são invenções.
  const CORPO = new Set('mao maos braco bracos perna pernas cabeca olho olhos voz boca corpo pe pes dedo dedos forca coragem inteligencia fe esperanca labia sorte nome palavra vida mente alma coracao sombra experiencia historia amigo amigos companheiro companheiros grupo turma equipe tripulacao ajuda ideia plano vez parte'.split(' '));
  const TITULOS = /\bsou (o |a |um |uma )?(rei|rainha|principe|princesa|imperador\w*|deus|deusa|herdeir[oa]|dono|dona|chefe|capitao|capita|general|lorde|nobre|filh[oa] (do|da) \w+|governador\w*|prefeito|prefeita|presidente|mestre supremo)\b/;

  const ARTIGO_G = { o: 'o', os: 'os', um: 'um', uns: 'uns', a: 'a', as: 'as', uma: 'uma', umas: 'umas', meu: 'o', meus: 'os', seu: 'o', seus: 'os', este: 'o', esse: 'o', aquele: 'o', estes: 'os', esses: 'os', minha: 'a', minhas: 'as', sua: 'a', suas: 'as', esta: 'a', essa: 'a', aquela: 'a', estas: 'as', essas: 'as' };
  const MASC_EM_A = new Set('mapa dia problema tema planeta cometa sistema programa clima drama poema trauma idioma fantasma diploma lema estratagema teorema pijama'.split(' '));
  function artigoPorGenero(n) {
    const x = N.norm(n);
    if (MASC_EM_A.has(x)) return 'o';
    if (/(a|ao|dade|cao|gem|ude|ice|ez|eza|ncia|ie)$/.test(x) && !/(ao|ume)$/.test(x) || /(cao|sao|dade)$/.test(x)) return 'a';
    return 'o';
  }
  const NAO_SUBST = new Set('que qual quais quem como onde quando porque pra para por com sem sobre ate ainda isso isto aquilo tudo nada algo alguem ninguem aqui ali aquele aquela esse essa outro outra mesmo mesma tanto quanto coisa vez jeito modo hora parte lado jeito pouco muito meio'.split(' '));

  /** Extrai um sintagma nominal do texto: "pego a corda velha" -> "a corda". */
  function extrairNP(tl) {
    const re = /\b(o|a|os|as|um|uma|uns|umas|meu|minha|meus|minhas|seu|sua|seus|suas|este|esta|esse|essa|aquele|aquela|estes|estas|esses|essas)\s+([a-zà-ÿ][a-zà-ÿ-]{2,})(\s+(?:de|do|da|dos|das)\s+(?:(?:o|a|os|as)\s+)?[a-zà-ÿ-]{3,})?/g;
    let m;
    while ((m = re.exec(tl))) {
      const noun = m[2], nn = N.norm(noun);
      if (NAO_SUBST.has(nn) || N.verboDe(noun) && !/^(porta|mapa|corda|chave|carta|livro|sombra|luz|marca|rastro|pista)$/.test(nn)) continue;
      if (/(ando|endo|indo|ar|er|ir|ou|eu|iu)$/.test(nn) && nn.length > 5 && N.verboDe(noun)) continue;
      const art = ARTIGO_G[m[1]];
      const compl = m[3] && !/\b(de|do|da)\s+(voce|mim|nos|ti)\b/.test(m[3]) ? m[3] : '';
      return `${art} ${noun}${compl}`.trim();
    }
    return null;
  }
  function fallbackSubst(tl) {
    for (const w of tl.split(/[^a-zà-ÿ-]+/)) {
      const n = N.norm(w);
      if (w.length < 5 || N.STOP.has(n) || NAO_SUBST.has(n) || N.verboDe(w)) continue;
      if (/(ando|endo|indo|mente|ar|er|ir|ou|ei|ava|ia)$/.test(n)) continue;
      return `${artigoPorGenero(w)} ${w}`;
    }
    return null;
  }

  /** Núcleo: analisa um texto. ctx: {npcs:[{key,nome,papel}], lugares[], inimigos[], itens[], pois[], chars[], char} */
  function analisar(texto, fala, ctx) {
    ctx = ctx || {};
    const original = String(texto || '').trim();
    const limpo = original.replace(/^["“”']+|["“”']+$/g, '');
    const nt = N.norm(limpo);
    const tl = limpo.toLowerCase();
    const nrm = ' ' + nt.replace(/[^a-z0-9?! -]/g, ' ').replace(/\s+/g, ' ') + ' ';
    const out = { texto: limpo, n: nt, fala: !!fala, int: 'explorar', sec: [], topico: null, npc: null, lugar: null, inimigo: null, item: null, poi: null, obj: null, verbo: null, tom: 'neutro', invencao: null, palavras: [], eco: '' };

    // pontuação por intenção
    const sc = {};
    for (const [id, re, w, lado] of LEX) {
      const m = nrm.match(new RegExp(re.source, 'g'));
      if (!m) continue;
      let s = w * Math.min(2, m.length);
      if (lado === 's') s += fala ? 1 : -0.5; else if (lado === 'a') s += fala ? -0.8 : 0.8;
      sc[id] = (sc[id] || 0) + s;
    }
    // entidades
    for (const n of ctx.npcs || []) {
      const toks = N.norm(n.nome).split(/[^a-z0-9]+/).filter((t) => t.length >= 4 && !/^(mestre|dona|capitao|capita|senhora|senhor|doutor|doutora|velho|velha|irmao|irma|capita|chefe|oficial|agente|professor|zelador|seu)$/.test(t));
      const papel = N.norm(n.papel || '').split(/[^a-z]+/).filter((t) => t.length >= 5 && !/^(da|do|de|local|vila|antiga|estrada)$/.test(t));
      const hit = toks.some((t) => nrm.includes(' ' + t) || nrm.includes(t + ' ')) || (n.apelido && nrm.includes(N.norm(n.apelido))) || (!toks.length && nrm.includes(N.norm(n.nome)));
      const hitPapel = !hit && papel.some((t) => nrm.includes(' ' + t));
      if (hit) { out.npc = n.key; out.npcExplicito = true; break; }
      if (hitPapel && !out.npc) { out.npc = n.key; out.npcPapel = true; }
    }
    for (const nome of ctx.lugares || []) { const toks = N.norm(nome).split(/[^a-z0-9]+/).filter((t) => t.length >= 4 && !/^(vila|porto|castelo|torre|pico|gruta|bosque|mata|estrada|ruinas|taverna|estalagem|pousada|cais|nave|estacao|praca|rua|bairro)$/.test(t)); if (toks.some((t) => nrm.includes(' ' + t))) { out.lugar = nome; break; } }
    for (const nome of ctx.inimigos || []) { const toks = N.norm(nome).split(/[^a-z0-9]+/).filter((t) => t.length >= 4); if (toks.some((t) => nrm.includes(t))) { out.inimigo = nome; break; } }
    for (const nome of ctx.itens || []) { const toks = N.norm(typeof nome === 'string' ? nome : nome.nome).split(/[^a-z0-9]+/).filter((t) => t.length >= 4); if (toks.some((t) => nrm.includes(' ' + t))) { out.item = typeof nome === 'string' ? nome : nome.nome; break; } }
    for (const nome of ctx.pois || []) { const toks = N.norm(nome).split(/[^a-z0-9]+/).filter((t) => t.length >= 4 && !/^(para|com|sobre|dois|tres)$/.test(t)); if (toks.some((t) => nrm.includes(' ' + t))) { out.poi = nome; break; } }

    // tópicos de pergunta
    for (const [t, re] of TOPICOS) if (re.test(nt)) { out.topico = t; break; }
    if (out.npc && out.npcExplicito && !out.topico) out.topico = 'outro_npc';
    if (out.lugar && !out.topico && sc.perguntar) out.topico = 'lugar';
    if (out.topico && !sc.perguntar && fala && /^(nome|self|missao|perigo|segredo|tesouro|lugar|rumores)$/.test(out.topico)) sc.perguntar = 2.5;
    if (out.topico === 'missao' && sc.perguntar) sc.perguntar += 0.5;
    if (out.topico && sc.perguntar) sc.perguntar += 1;

    // viajar só vale com destino plausível; "vou para" sem destino conhecido ainda é viagem
    if (sc.pedir_ajuda && sc.perguntar && /\?/.test(nt)) sc.pedir_ajuda -= 1.5;
    if (sc.subornar && sc.perguntar && /quanto/.test(nt)) sc.subornar += 1;
    if (sc.arrombar && sc.escalar && /(escal|sub)/.test(nt)) sc.arrombar -= 1.5;
    if (sc.investigar && sc.perguntar) sc.investigar -= 1;
    if (sc.magia && !fala && /\bluta|golpe|ataq/.test(nt)) sc.magia += 0;
    if (sc.mentir && sc.subornar) sc.subornar -= 1;
    if (sc.aceitar && sc.perguntar) sc.aceitar -= 1.5;
    if (sc.recusar && sc.perguntar) sc.recusar -= 1;
    if (sc.saudar && sc.perguntar && nt.length > 40) sc.saudar -= 2;
    if (sc.flertar && sc.elogiar) sc.elogiar -= 1.5;
    if (sc.atacar && sc.ameacar) sc.atacar -= 2;
    if (sc.ofender && sc.ameacar) sc.ofender -= 1;

    const ord = Object.entries(sc).filter(([, v]) => v > 0.5).sort((a, b) => b[1] - a[1]);
    if (ord.length) { out.int = ord[0][0]; out.sec = ord.slice(1, 3).map((x) => x[0]); }
    else out.int = fala ? 'conversar' : (out.inimigo ? 'atacar' : 'explorar');
    // fala sem verbo de ação e com NPC alvo: conversa livre
    if (fala && out.int === 'explorar') out.int = 'conversar';
    // tom
    const letras = limpo.replace(/[^A-Za-zÀ-ÿ]/g, '');
    const maius = letras.replace(/[^A-ZÀ-Þ]/g, '').length;
    if (letras.length > 6 && maius / letras.length > 0.6) out.tom = 'gritado';
    else if (/!{2,}/.test(limpo)) out.tom = 'exaltado';
    else if (/\b(por favor|com licenca|desculp\w+|senhor|senhora|gentileza|se nao for incomodo|agradeco|obrigad[oa])\b/.test(nrm)) out.tom = 'educado';
    else if (sc.ofender > 1 || /\b(cala|some|vai (embora|pro)|chega)\b/.test(nrm)) out.tom = 'rude';
    else if (limpo.length < 14) out.tom = 'curto';

    // NP e verbo
    out.obj = extrairNP(tl);
    if (out.poi && (!out.obj || ctx.pois?.some((p) => N.norm(p).includes(N.norm(out.obj.replace(/^\S+\s/, '')))))) out.obj = out.obj || out.poi;
    if (!out.obj && out.inimigo) out.obj = (/^(a|o)\s/.test(out.inimigo) ? out.inimigo : (ctx.generoInimigo?.[out.inimigo] === 'f' ? 'a ' : 'o ') + out.inimigo);
    if (!out.obj) out.obj = fallbackSubst(tl);
    if (out.npc && out.obj) { const nn = N.norm(out.obj); const n = (ctx.npcs || []).find((x) => x.key === out.npc); if (n && N.norm(n.nome).split(/[^a-z]+/).some((t) => t.length >= 4 && nn.includes(t))) out.obj = null; }
    const palavras = tl.split(/[^a-zà-ÿ0-9-]+/).filter(Boolean);
    for (let i = 0; i < palavras.length; i++) { const v = N.verboDe(palavras[i]); if (v && !N.STOP.has(N.norm(palavras[i])) && !/^(sou|esta|estou)$/.test(N.norm(palavras[i]))) { out.verbo = v; out.verboPos = i; break; } }
    // frase no passado: "pegou a corda amarela"
    if (out.verbo && !fala) {
      const idx = tl.indexOf(palavras[out.verboPos]);
      let resto = tl.slice(idx);
      resto = resto.split(/[.;!?]| e então | depois | mas /)[0];
      const lim = resto.split(/\s+/).slice(0, 12).join(' ');
      const p = N.passado3(lim);
      if (p.convertidos >= 1) {
        let t = p.texto.replace(/,\s*$/, '');
        const quebra = t.search(/,| e (?!a |o |as |os |um |uma )/);
        if (quebra > 10 && !/(ou|eu|iu)\b/.test(t.slice(quebra))) t = t.slice(0, quebra);
        out.acaoPassado = t.trim();
      }
    }
    // invenções (cânone)
    const pos = /\b(?:pego|puxo|saco|uso|usando|empunho|ativo|lanco|jogo|visto|abro|acendo|bebo|tomo|invoco|chamo|ordeno a|mostro|exibo|saco|aciono|disparo|aperto|giro)\s+(?:a |o |as |os )?(minha|meu|minhas|meus)\s+([a-zà-ÿ]+(?:\s+(?:de|do|da)\s+[a-zà-ÿ]+)?)/.exec(tl);
    if (pos) {
      const termo = pos[2], base = N.norm(termo.split(/\s+/)[0]);
      const tem = (ctx.itens || []).some((i) => N.norm(typeof i === 'string' ? i : i.nome).includes(base));
      if (!tem && !CORPO.has(base) && base.length > 2) out.invencao = { tipo: 'item', termo: (/^(minha|minhas)$/.test(pos[1]) ? (/(s)$/.test(base) ? 'as ' : 'a ') : (/(s)$/.test(base) ? 'os ' : 'o ')) + termo };
    }
    const tit = TITULOS.exec(nt);
    if (tit && ctx.char) { const hist = N.norm([ctx.char.conceito, ctx.char.historia, ctx.char.arquetipo].join(' ')); if (!hist.includes(N.norm(tit[2]))) out.invencao = { tipo: 'titulo', termo: tit[2] }; }
    if (/\b(meu|minha) (pai|mae|irmao|irma|tio|tia|avo|avo|primo|prima|filho|filha) (e|era|foi) (o |a |um |uma )?(rei|rainha|vilao|dragao|deus|imperador|capitao|mestre)/.test(nt)) out.invencao = { tipo: 'parentesco', termo: 'a família' };
    if (/\b(ja sei|sei (que|tudo)|descobri|todos sabem) .*(segredo|verdade|culpad|vilao)/.test(nt) && fala === false) out.invencao = out.invencao || { tipo: 'saber', termo: 'o segredo' };
    out.palavras = palavras.filter((w) => w.length >= 4 && !N.STOP.has(N.norm(w)) && !N.verboDe(w));
    out.eco = out.obj || '';
    return out;
  }

  const INTENCOES_SOCIAIS = new Set(['saudar', 'perguntar', 'elogiar', 'flertar', 'ofender', 'ameacar', 'subornar', 'mentir', 'prometer', 'pedir_ajuda', 'oferecer_ajuda', 'despedir', 'piada', 'acusar', 'aceitar', 'recusar', 'conversar', 'recrutar', 'performance']);
  MP.intencao = { LEX, analisar, INTENCOES_SOCIAIS, extrairNP, artigoPorGenero };
})(typeof window !== 'undefined' ? window : globalThis);
