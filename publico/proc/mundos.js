/* Arquivo 2/7: mundos, cenários, sentidos, lugares, nomes, papéis de NPC, vilões, inimigos, itens. */
(function (G) {
  'use strict';
  const MP = (G.MestreProc = G.MestreProc || {});
  const N = MP.nucleo;

  // ---------- Ambientes por tipo de cena (valem para todos os mundos) ----------
  const AMB = {
    taverna: { int: 1, ver: ['O fogo da lareira desenha sombras compridas nas vigas escuras.', 'Canecas riscadas pendem de ganchos sobre o balcão, e uma lamparina balança sozinha.', 'Mesas manchadas de cera e de histórias ocupam o salão, quase todas meio vazias.', 'A fumaça do cachimbo de alguém sobe em espirais lentas até o teto baixo.'], ouvir: ['Uma gargalhada rouca atravessa o salão e some no barulho de talheres.', 'A madeira do assoalho estala a cada passo.', 'Do fundo da cozinha vem o chiado de uma frigideira.'], cheirar: ['Cheiro de pão quente e de sebo queimado.', 'Cheiro de cerveja derramada e de lenha úmida.'], pois: ['o balcão de madeira escura', 'a lareira que estala', 'o quadro de avisos cheio de papéis', 'a mesa do canto, quase no escuro', 'a escada que sobe para os quartos'] },
    vila: { ver: ['Casinhas de telhado inclinado se apertam em volta de uma praça de pedras irregulares.', 'Roupas penduradas balançam entre as janelas, coloridas contra a pedra cinza.', 'Um poço de pedra no meio da praça tem a corda gasta de tanto uso.', 'Crianças e galinhas disputam o mesmo pedaço de rua.'], ouvir: ['Um martelo bate num ritmo teimoso em alguma oficina.', 'Vozes de feirantes se misturam ao canto de um galo atrasado.', 'Uma porta bate ao longe, e alguém reclama alto.'], cheirar: ['Cheiro de fumaça de chaminé e de ervas secas.', 'Cheiro de terra molhada e de pão saindo do forno.'], pois: ['o poço da praça', 'uma banca de mercado meio desmontada', 'o letreiro torto da oficina', 'um beco estreito entre duas casas', 'o mural de avisos da praça'] },
    floresta: { ver: ['Troncos grossos sobem como colunas e a luz chega em fios verdes até o chão.', 'Raízes como dedos de pedra rasgam a terra coberta de musgo.', 'Cogumelos pálidos formam anéis ao pé das árvores mais velhas.', 'Teias carregadas de orvalho brilham entre os galhos baixos.'], ouvir: ['Folhas secas estalam em algum ponto à esquerda, depois silêncio.', 'Um pássaro repete duas notas, sem pressa.', 'O vento mexe na copa e faz a mata inteira sussurrar.'], cheirar: ['Cheiro de terra úmida e de resina.', 'Cheiro de folhas velhas e de cogumelo.'], pois: ['uma clareira com o chão pisoteado', 'um tronco oco do tamanho de uma porta', 'pegadas fundas na lama', 'uma árvore com símbolos riscados na casca', 'um riacho de pedras lisas'] },
    estrada: { ver: ['A estrada de terra batida se perde numa curva entre campos amarelados.', 'Marcos de pedra comidos pelo tempo indicam distâncias que ninguém mais confere.', 'Sulcos de carroça ressecados formam dois trilhos paralelos.', 'Uma cerca torta acompanha o caminho e desiste no meio do pasto.'], ouvir: ['Grilos enchem o silêncio dos dois lados do caminho.', 'O vento arrasta poeira com um assobio fino.', 'Ao longe, um sino de gado marca um compasso preguiçoso.'], cheirar: ['Cheiro de poeira quente e de capim cortado.', 'Cheiro de couro e de estrume velho.'], pois: ['um marco de pedra rachado', 'uma carroça abandonada na beira do caminho', 'um espantalho de chapéu torto', 'uma bifurcação com uma placa apagada', 'um velho carvalho que dá sombra ao caminho'] },
    ruinas: { ver: ['Colunas quebradas apontam para um céu que já foi teto.', 'Degraus meio soterrados descem para uma sombra úmida.', 'Hera cobre paredes onde ainda se leem restos de inscrições.', 'Um arco de pedra se mantém de pé por teimosia.'], ouvir: ['O vento assobia nos buracos da pedra.', 'Pedrinhas rolam de algum lugar acima e batem no chão.', 'Um eco devolve cada passo com meio segundo de atraso.'], cheirar: ['Cheiro de pedra molhada e de mofo antigo.', 'Cheiro de poeira e de metal velho.'], pois: ['uma inscrição meio apagada na parede', 'um altar partido ao meio', 'uma passagem entupida de entulho', 'uma estátua sem cabeça', 'um poço seco no centro do pátio'] },
    caverna: { ver: ['Gotas pesadas escorrem de estalactites e brilham quando a luz as encontra.', 'A rocha úmida reflete a luz em placas trêmulas.', 'Um veio de cristal pálido corre pela parede como uma cicatriz.', 'O túnel se divide em dois, e nenhum dos dois parece amigável.'], ouvir: ['Pingos ecoam em ritmo irregular.', 'Algo bate asas lá no alto e se cala.', 'O som dos próprios passos volta de três lados ao mesmo tempo.'], cheirar: ['Cheiro de pedra fria e de terra molhada.', 'Cheiro mineral e um fundo de bolor.'], pois: ['um veio de cristal na parede', 'um lago escuro e parado', 'uma fenda estreita na rocha', 'marcas de garra no chão de pedra', 'um monte de ossos de bicho pequeno'] },
    pantano: { ver: ['Árvores tortas se erguem da água escura, cobertas de barba-de-velho.', 'Uma névoa baixa cobre a superfície e engole o fim do caminho.', 'Bolhas sobem devagar do lodo e estouram sem som.', 'Vaga-lumes pálidos pairam sobre o charco como pensamentos soltos.'], ouvir: ['Sapos coaxam em coro e param todos de uma vez.', 'A água faz plop, plop, em algum ponto sem dono.', 'Insetos zumbem perto demais dos ouvidos.'], cheirar: ['Cheiro de lodo e de folhas apodrecendo.', 'Cheiro de ovo velho e de água parada.'], pois: ['um tronco caído que serve de ponte', 'uma poça que borbulha sozinha', 'uma cabana de palafitas', 'luzes pálidas dançando ao longe', 'pegadas que entram na água e não saem'] },
    cidade: { ver: ['Ruas apertadas sobem em degraus entre fachadas coladas umas nas outras.', 'Bandeiras desbotadas pendem das janelas mais altas.', 'Telhados vermelhos se amontoam até as muralhas.', 'Uma fonte de pedra cospe um fio de água num tanque rachado.'], ouvir: ['Sinos de relógio batem de três torres, cada uma numa hora diferente.', 'Rodas de carroça trepidam sobre pedras irregulares.', 'Um pregoeiro anuncia algo que ninguém escuta.'], cheirar: ['Cheiro de fumaça, de peixe e de pão misturados.', 'Cheiro de cavalos e de lavanderia.'], pois: ['a fonte da praça central', 'um beco que fede a peixe', 'o portão da guarda', 'um balcão de cambista', 'uma ponte coberta sobre o canal'] },
    santuario: { ver: ['Velas minúsculas ardem em nichos de pedra, uma para cada pedido.', 'Vitrais derramam manchas de cor sobre o piso gasto.', 'Fitas de tecido amarradas em galhos balançam sem vento visível.', 'Uma estátua de rosto sereno acompanha quem passa com olhos de pedra.'], ouvir: ['Um sino pequeno repete uma nota só, muito longe.', 'Passos abafados e um sussurro de oração.', 'A água de uma fonte goteja num compasso calmo.'], cheirar: ['Cheiro de incenso e de cera derretida.', 'Cheiro de flores secas e de pedra fria.'], pois: ['o altar coberto de oferendas', 'a fonte de águas claras', 'o livro de pedidos aberto na mesa', 'uma porta lateral entreaberta', 'a estátua de olhar sereno'] },
    mar: { ver: ['Ondas baixas lambem o casco do cais, verdes e prateadas.', 'Gaivotas rodopiam sobre um barco de pesca que volta tarde.', 'O horizonte é uma linha dura entre dois azuis.', 'Redes estendidas secam ao sol, cheias de remendos.'], ouvir: ['A água bate no pilar do cais num ritmo de coração.', 'Cordas rangem e velas estalam ao vento.', 'Um sino de bóia toca longe, triste e teimoso.'], cheirar: ['Cheiro de sal, de alga e de peixe fresco.', 'Cheiro de alcatrão e de madeira molhada.'], pois: ['uma pilha de caixotes marcados', 'um bote encalhado', 'o farol, lá em cima', 'a taberna de pescadores', 'um barril de cordas velhas'] },
    montanha: { ver: ['A trilha sobe em zigue-zague entre pedras cinzentas e neve suja.', 'Nuvens baixas passam rente ao chão, como carneiros apressados.', 'Um precipício se abre ao lado do caminho, fundo e silencioso.', 'Picos nevados brilham ao longe, pequenos de tão distantes.'], ouvir: ['O vento uiva nas passagens estreitas.', 'Uma pedra solta rola e bate, bate, bate.', 'O gelo estala em algum ponto acima.'], cheirar: ['Cheiro de ar rarefeito e de neve.', 'Cheiro de pedra fria e de pinho.'], pois: ['uma ponte de corda sobre o vão', 'a boca escura de uma gruta', 'um marco de pedras empilhadas', 'um trecho de gelo liso', 'restos de uma fogueira velha'] },
    acampamento: { ver: ['A fogueira estala e solta faíscas que somem entre as estrelas.', 'Barracas remendadas formam um círculo apertado em volta do fogo.', 'Alguém pendurou panelas num galho, e elas brilham vermelhas.', 'A luz do fogo trepa e desce pelos rostos cansados.'], ouvir: ['A lenha estala e solta um suspiro.', 'Grilos e um ressonar distante marcam a noite.', 'Uma coruja pergunta alguma coisa e não espera resposta.'], cheirar: ['Cheiro de fumaça e de ensopado quente.', 'Cheiro de couro molhado e de brasa.'], pois: ['a fogueira baixa', 'as barracas remendadas', 'o caldeirão pendurado', 'um mapa amassado preso por uma pedra', 'a mochila de alguém, aberta'] },
    submarino: { ver: ['Colunas de luz azul descem da superfície e dançam sobre a areia.', 'Algas enormes balançam devagar, como gente acenando de longe.', 'Casas feitas de latas, botas e conchas se penduram no recife.', 'Um cardume passa inteiro, trocando de direção como se fosse um só bicho.'], ouvir: ['Bolhas estouram em cadeia e fazem um som de aplauso minúsculo.', 'Um sino de navio afundado toca longe, preso numa corrente.', 'A corrente murmura ao passar pelos vãos do recife.'], cheirar: ['Cheiro de sal, de concha e de alga fresca.', 'Gosto de mar em tudo, até na ideia de respirar.'], pois: ['uma lata gigante transformada em casa', 'o quadro de avisos preso a uma âncora', 'um cardume de peixes fofoqueiros', 'uma pilha de tesouros perdidos', 'um tubo enferrujado que sopra bolhas'] },
    espaco: { int: 1, ver: ['Estrelas imóveis cobrem o vidro da ponte, sem piscar.', 'Luzes de aviso pulsam em âmbar nas paredes do corredor.', 'Pela vigia, um planeta marrom gira devagar, cheio de nuvens riscadas.', 'Um painel solta faíscas azuis e mais ninguém liga.'], ouvir: ['Os ventiladores da nave zumbem num tom grave e constante.', 'Um alarme distante apita e desiste.', 'O casco estala quando esfria, como um bicho velho se mexendo.'], cheirar: ['Cheiro de metal quente, de ar reciclado e de café requentado.', 'Cheiro de ozônio e de óleo de máquina.'], pois: ['o painel de comando piscando', 'a escotilha da eclusa', 'um robô de manutenção parado no meio do corredor', 'a vigia com vista para o vazio', 'um contêiner lacrado e batendo'] },
    metropole: { ver: ['Prédios de vidro escuro refletem painéis de luz que mudam de cor.', 'A rua brilha de chuva fina e de letreiros luminosos.', 'Uma passarela suspensa cruza a avenida, cheia de gente com pressa.', 'Fios e antenas se cruzam sobre os telhados como uma teia.'], ouvir: ['Buzinas, sirenes e música de dez fontes diferentes.', 'Um trem passa sobre os trilhos elevados, sacudindo as janelas.', 'Uma vitrola de bar toca um jazz teimoso.'], cheirar: ['Cheiro de asfalto molhado e de comida de rua.', 'Cheiro de fritura, de gasolina e de chuva.'], pois: ['um telefone público que toca sozinho', 'o beco atrás da lanchonete', 'um painel de notícias piscando', 'a escada de incêndio de um prédio', 'um carro estacionado com o farol aceso'] },
    castelo: { ver: ['Torres de pedra clara sobem com bandeiras cor de rosa e ouro ao vento.', 'Tapeçarias gigantes mostram caçadas e banquetes de séculos atrás.', 'Um salão comprido se estende sob lustres de cristal.', 'Jardins de sebes aparadas formam labirintos pequenos sob as janelas.'], ouvir: ['Passos de criados ecoam no mármore.', 'Um cravo toca uma valsa lenta em algum quarto distante.', 'Portões enormes rangem antes de se abrir.'], cheirar: ['Cheiro de cera de abelha e de rosas.', 'Cheiro de pedra fria e de bolo no forno.'], pois: ['a escadaria de mármore', 'um espelho de moldura dourada', 'a porta da biblioteca', 'a cozinha cheia de vapor', 'o jardim dos fundos'] },
    navio: { int: 1, ver: ['O convés de tábuas escuras balança num ritmo constante, molhado de sal.', 'Velas remendadas se enchem de vento com um estalo de couro.', 'Barris amarrados e cordas enroladas ocupam cada canto livre.', 'No alto do mastro, o vigia é um ponto escuro contra o céu.'], ouvir: ['Madeira geme a cada onda, como um velho reclamando.', 'Uma corda bate no mastro num tac-tac irritante.', 'Gaivotas gritam acima da vela maior.'], cheirar: ['Cheiro de alcatrão, de sal e de peixe seco.', 'Cheiro de madeira molhada e de rum derramado.'], pois: ['o timão e seu leme de madeira', 'a escotilha do porão', 'um canhão amarrado com cordas', 'o mapa de navegação em cima de um barril', 'o ninho do vigia, lá em cima'] },
  };
  const HORAS = ['no fim da madrugada', 'ao amanhecer', 'no meio da manhã', 'com o sol a pino', 'no começo da tarde', 'no fim da tarde', 'ao anoitecer', 'já de noite'];
  const CLIMA_TEMPO = ['O céu está limpo e o ar parado.', 'Nuvens pesadas se juntam a oeste.', 'Uma garoa fina começa e para.', 'Um vento frio vira o tempo de uma vez.', 'A luz está baixa e dourada.', 'O ar está carregado, de cheiro de chuva.'];
  const OUTDOOR = new Set(['vila', 'floresta', 'estrada', 'ruinas', 'pantano', 'cidade', 'mar', 'montanha', 'acampamento', 'metropole']);

  // ---------- Mundos ----------
  const ADJ = [['Cego', 'Cega'], ['Torto', 'Torta'], ['Velho', 'Velha'], ['Perdido', 'Perdida'], ['Dourado', 'Dourada'], ['Cinzento', 'Cinzenta'], ['Esquecido', 'Esquecida'], ['Quieto', 'Quieta'], ['Manco', 'Manca'], ['Teimoso', 'Teimosa'], ['Solitário', 'Solitária'], ['Rachado', 'Rachada']];
  const MUNDOS = {
    reino: {
      nome: 'Reino de fantasia', moeda: 'moedas', grupo: 'o grupo', gente: 'viajantes', genero: 'medieval',
      cenas: ['vila', 'floresta', 'estrada', 'ruinas', 'caverna', 'pantano', 'cidade', 'santuario', 'montanha', 'acampamento', 'taverna', 'castelo'],
      esp: [['humano', 5], ['raposa', 2], ['lobo', 1], ['urso', 1], ['coruja', 2], ['gato', 1], ['texugo', 1], ['cervo', 1], ['coelho', 1], ['corvo', 1], ['rato', 1]],
      silabas: { pre: ['Al', 'Be', 'Cor', 'Dar', 'El', 'Fen', 'Gar', 'Hal', 'Is', 'Jor', 'Kel', 'Lur', 'Mar', 'Nor', 'Ors', 'Per', 'Quen', 'Rud', 'Sel', 'Tor', 'Ul', 'Vel', 'Wen', 'Yar', 'Zel'], m: ['den', 'dric', 'mund', 'win', 'rik', 'dor', 'bar', 'vin', 'lan', 'thor'], f: ['la', 'na', 'ra', 'wen', 'lina', 'sa', 'dis', 'mira', 'ela', 'ssa'], titulos: ['Mestre', 'Dona', 'Tio', 'Tia', 'Velho', 'Velha', 'Irmão', 'Irmã', 'Capitão', 'Senhora'], apelidos: ['Pé-de-Lã', 'Barba-Rala', 'Olho-de-Vidro', 'Dedos-Verdes', 'Língua-Solta', 'Rabo-Branco', 'Cinza-Fria', 'Meia-Lua'] },
      lugares: { vila: ['Vila', 'Aldeia', 'Povoado'], taverna: ['Taverna', 'Estalagem', 'Pousada'], floresta: ['Bosque', 'Mata', 'Floresta'], estrada: ['Estrada', 'Passo', 'Encruzilhada'], ruinas: ['Ruínas', 'Torre', 'Fortim'], caverna: ['Gruta', 'Caverna', 'Mina'], pantano: ['Brejo', 'Charco', 'Pântano'], cidade: ['Cidadela', 'Burgo', 'Porto'], santuario: ['Santuário', 'Capela', 'Mosteiro'], mar: ['Cais', 'Enseada', 'Farol'], montanha: ['Pico', 'Desfiladeiro', 'Passagem'], acampamento: ['Acampamento', 'Clareira', 'Pouso'], castelo: ['Castelo', 'Fortaleza', 'Palácio'] },
      subs: [['Corvo', 'm'], ['Javali', 'm'], ['Lamparina', 'f'], ['Rainha', 'f'], ['Pedra', 'f'], ['Cervo', 'm'], ['Lua', 'f'], ['Sino', 'm'], ['Raposa', 'f'], ['Estandarte', 'm'], ['Coroa', 'f'], ['Dragão', 'm']],
      coisas: ['o selo de cera da casa real', 'um amuleto de prata partido', 'o mapa da antiga estrada', 'a chave de ferro negro', 'o diário de um cavaleiro desaparecido', 'a pedra rúnica azul'],
      perigos: ['a sombra que vem da Fenda', 'os cavaleiros sem brasão', 'o frio que não é do inverno', 'os lobos que andam em silêncio'],
      interj: ['Pelos cinco reinos!', 'Por todos os santos da estrada!', 'Que as brasas me levem!', 'Pelas barbas do rei antigo!', 'Valha-me o céu!', 'Pela chama da lareira!'],
      provs: ['Muito bem, que o destino decida.', 'A estrada cobra de todos.', 'Quem hesita, cai.'],
      papeis: [
        { p: 'guardião da antiga estrada', tr: ['solene', 'leal'], q: 'impedir que {perigo} alcance a vila', j: 'proverbios' },
        { p: 'ferreira da vila', tr: ['orgulhoso', 'bondoso'], q: 'reaver {coisa}, que lhe foi levado', j: 'curto' },
        { p: 'estalajadeiro', tr: ['curioso', 'ganancioso'], q: 'descobrir quem anda assustando os fregueses', j: 'giria' },
        { p: 'curandeira das ervas', tr: ['bondoso', 'supersticioso'], q: 'achar a raiz que cura o frio estranho', j: 'proverbios' },
        { p: 'mercador de rotas', tr: ['ganancioso', 'esperto'], q: 'vender {coisa} antes que alguém reclame', j: 'giria' },
        { p: 'sentinela da muralha', tr: ['medroso', 'leal'], q: 'provar que viu o que viu na noite passada', j: 'gagueira' },
        { p: 'bardo de passagem', tr: ['brincalhao', 'mentiroso'], q: 'compor a canção que o fará famoso', j: 'rimas' },
        { p: 'erudita da torre', tr: ['curioso', 'solene'], q: 'decifrar as runas de {coisa}', j: 'formal' },
        { p: 'caçador da mata', tr: ['paranoico', 'corajoso'], q: 'caçar quem anda deixando marcas nas árvores', j: 'curto' },
        { p: 'monge do santuário', tr: ['saudoso', 'bondoso'], q: 'recuperar {coisa} antes do próximo equinócio', j: 'formal' },
      ],
      vilao: [
        { nome: ['Rainha das Cinzas', 'Lorde Vesper', 'A Senhora do Inverno'], tipo: 'humano', desc: 'uma figura envolta em mantos escuros que governa com promessas', plano: 'apagar o sol sobre o reino e governar o que sobrar', marcos: ['arautos seus passam a recolher impostos em {coisa}', 'o céu perde mais uma hora de luz por dia', 'duas vilas vizinhas fecham os portões e não deixam ninguém entrar', 'estradas inteiras amanhecem cobertas de geada fora de época', 'os sinos do reino tocam sozinhos, todos na mesma nota'], fraqueza: 'só teme a luz de uma chama acesa com uma promessa sincera', bordao: 'O frio sempre vence no fim.', sede: 'castelo', capangas: ['soldado-de-cinza', 'lobo-de-gelo'], quer: 'o selo que prende a Fenda' },
        { nome: ['Barão Corvino', 'O Cavaleiro Sem Rosto', 'Mestre Orsolo'], tipo: 'humano', desc: 'um nobre que ninguém lembra de ter visto chegar', plano: 'reunir os três selos antigos e abrir a Fenda de vez', marcos: ['mensageiros dele oferecem ouro por informações sobre o grupo', 'um selo antigo some de um santuário sem deixar rastros', 'homens em armadura negra aparecem nas encruzilhadas', 'um dos aliados do grupo começa a receber cartas perfumadas', 'a Fenda cresce e engole a primeira casa da vila'], fraqueza: 'precisa dos três selos juntos, e um deles está em mãos do grupo', bordao: 'Todos têm um preço, é só achar o certo.', sede: 'ruinas', capangas: ['capanga-encapuzado', 'corvo-de-guerra'], quer: 'os três selos' },
      ],
      inimigos: [
        { n: 'Lobo', g: 'm', tipo: 'fera', vida: [8, 12], nota: [6, 8], tatica: 'bando', esp: 'lobo', prov: ['Grrr… rrr!', 'O lobo mostra os dentes e circula devagar.'], atq: ['salta com as presas à mostra', 'morde o ar a um palmo da perna de alguém'] },
        { n: 'Bandido', g: 'm', tipo: 'humanoide', vida: [10, 14], nota: [8, 10], tatica: 'bruto', esp: 'humano', prov: ['Passa a bolsa e ninguém se machuca!', 'Hoje o dia está bom para ficar rico!'], atq: ['gira o porrete num arco largo', 'avança com a faca em riste'] },
        { n: 'Espectro', g: 'm', tipo: 'espirito', vida: [8, 12], nota: [9, 11], tatica: 'espirito', esp: 'corvo', prov: ['Voltem… voltem para o frio…', 'Vocês não deveriam ter acordado o que dorme aqui.'], atq: ['atravessa a parede e estende dedos de névoa', 'sopra um frio que vira vapor na boca de todos'] },
        { n: 'Cavaleiro-de-Cinza', g: 'm', tipo: 'humanoide', vida: [14, 18], nota: [10, 12], tatica: 'bruto', esp: 'humano', prov: ['Em nome da Rainha, deponham as armas.', 'A cinza cobre tudo, cedo ou tarde.'], atq: ['desce a espada em um arco pesado', 'investe com o escudo à frente'] },
        { n: 'Javali-de-Pedra', g: 'm', tipo: 'monstro', vida: [14, 20], nota: [8, 10], tatica: 'bruto', esp: 'urso', prov: ['Um rugido rasteiro sacode o chão.'], atq: ['investe de cabeça baixa, arrancando terra', 'bate o casco e levanta uma nuvem de poeira'] },
        { n: 'Corvo-batedor', g: 'm', tipo: 'fera', vida: [5, 8], nota: [6, 8], tatica: 'covarde', esp: 'corvo', prov: ['Cra! Cra! Estão aqui!', 'O corvo grasna alto, chamando os outros.'], atq: ['mergulha em rasante, bicando', 'bate as asas na cara de alguém'] },
      ],
      loot: [['uma adaga de punho gasto', 'arma'], ['um gibão de couro curtido', 'armadura'], ['um amuleto de osso entalhado', 'amuleto'], ['um frasco de tônico de ervas', 'consumivel'], ['um mapa rasgado com uma cruz vermelha', 'outro'], ['um elixir de mana turvo', 'consumivel']],
      rumores: ['dizem que {coisa} apareceu num mercado de beira de estrada', 'os caçadores juram ter visto luzes na direção de {lugar}', 'contam que {vilao} anda pedindo informações sobre estranhos recém-chegados', 'um mascate falou de uma passagem secreta perto de {lugar}', 'ouvi que {perigo} já passou pelas bandas de {lugar}'],
    },
    mar: {
      nome: 'Fundo do mar', moeda: 'conchinhas', grupo: 'a turma', gente: 'moradores do recife', genero: 'fantastico',
      cenas: ['submarino', 'caverna', 'navio', 'ruinas', 'mar'],
      esp: [['sapo', 5], ['ave', 2], ['cavalo', 1], ['rato', 1], ['dragao', 1], ['humano', 1]],
      animais: { sapo: ['caranguejo', 'lagosta', 'ostra', 'estrela-do-mar', 'camarão', 'polvo'], ave: ['pelicano', 'gaivota', 'albatroz'], cavalo: ['cavalo-marinho'], rato: ['lula tímida'], dragao: ['serpente-marinha'], humano: ['mergulhador de escafandro'] },
      silabas: { pre: ['Bol', 'Con', 'Cra', 'Es', 'Per', 'Alg', 'Tamp', 'Rec', 'Bor', 'Mar', 'Pol', 'Zig'], m: ['inho', 'ão', 'ildo', 'ibaldo', 'elio', 'ôncio'], f: ['inha', 'ita', 'ilda', 'ália', 'ica', 'ela'], titulos: ['Seu', 'Dona', 'Doutor', 'Capitã', 'Tio', 'Tia', 'Fiscal'], apelidos: ['Tampinha', 'Bolhas', 'Cracas', 'Pé-de-Pato', 'Sem-Casca', 'Meia-Maré', 'Espuma'] },
      lugares: { submarino: ['Recife', 'Beco', 'Armazém', 'Praça', 'Casa', 'Bar', 'Escola'], caverna: ['Gruta', 'Túnel', 'Toca'], navio: ['Naufrágio', 'Barco Afundado', 'Galeão'], ruinas: ['Ruína', 'Estátua', 'Cidade Velha'], mar: ['Superfície', 'Boia', 'Cais Flutuante'] },
      subs: [['Tampinha', 'f'], ['Concha', 'f'], ['Craca', 'f'], ['Âncora', 'f'], ['Bolha', 'f'], ['Polvo', 'm'], ['Baiacu', 'm'], ['Anzol', 'm'], ['Guarda-Chuva', 'm'], ['Lata de Sardinha', 'f']],
      coisas: ['uma válvula gigante cor de bronze', 'o livro de receitas secretas do padeiro', 'o troféu do Grande Prêmio, que sumiu', 'a chave do cofre da prefeitura', 'uma bota perdida que todos juram ser de ouro', 'o mapa de corrente desenhado num guardanapo'],
      perigos: ['o Abismo das Âncoras', 'a maré que sumiu', 'um cardume muito mal-humorado', 'uma enguia com crise de nervos'],
      interj: ['Por todas as cracas!', 'Meus botões de concha!', 'Santa sardinha!', 'Pelas algas do meu avô!', 'Aí eu nado de costas!', 'Que bolha é essa?'],
      provs: ['Isso vai dar um rolo daqueles!', 'Meu plano é perfeito, só falta o resto!'],
      papeis: [
        { p: 'padeiro do recife', a: 'caranguejo', esp: 'sapo', tr: ['brincalhao', 'medroso'], q: 'achar quem roubou a receita da torta de alga', j: 'bicho' },
        { p: 'guarda de trânsito dos cardumes', a: 'baiacu', esp: 'sapo', tr: ['orgulhoso', 'rabugento'], q: 'ser promovido a fiscal-chefe', j: 'bordao' },
        { p: 'carteiro de correntes', a: 'cavalo-marinho', esp: 'cavalo', tr: ['curioso', 'leal'], q: 'entregar uma carta que ninguém quer receber', j: 'curto' },
        { p: 'cartógrafa de bolhas', a: 'lagosta', esp: 'sapo', tr: ['esperto', 'sarcastico'], q: 'descobrir de onde vem a corrente que parou', j: 'giria' },
        { p: 'prefeito do recife', a: 'baiacu', esp: 'sapo', tr: ['mentiroso', 'ganancioso'], q: 'manter todos calmos e longe do registro', j: 'formal' },
        { p: 'vendedora de bugigangas', a: 'polvo', esp: 'sapo', tr: ['ganancioso', 'brincalhao'], q: 'vender {coisa} por um preço absurdo', j: 'rimas' },
        { p: 'faroleiro aposentado', a: 'pelicano', esp: 'ave', tr: ['saudoso', 'supersticioso'], q: 'ver o farol aceso mais uma vez', j: 'nautico' },
        { p: 'professora da escola de cardumes', a: 'ostra', esp: 'sapo', tr: ['solene', 'bondoso'], q: 'evitar que as crianças se metam em confusão', j: 'proverbios' },
      ],
      vilao: [
        { nome: ['Doutor Plâncton Pimenta', 'Capitão Garra-Fina', 'Madame Tentáculo'], tipo: 'humano', desc: 'um gênio mirim cheio de invenções que nunca funcionam direito', plano: 'roubar a fonte de bolhas do recife e vender o ar de volta para todos', marcos: ['uma máquina estranha começa a sugar bolhas das casas', 'os preços do ar sobem três vezes numa tarde', 'metade dos vizinhos aparece com bigodes falsos e tudo vira confusão', 'o prefeito anuncia uma lei que ninguém entende e todos obedecem', 'a corrente muda de direção e leva o recife para o lugar errado'], fraqueza: 'não suporta ser ridicularizado em público', bordao: 'Meu plano é infalível! Só falta o resto!', sede: 'caverna', capangas: ['robô-de-lata', 'enguia-capanga'], quer: 'a válvula da maré' },
        { nome: ['Baronesa Barbatana', 'Seu Zé Água-Viva', 'Comodoro Ferrugem'], tipo: 'humano', desc: 'uma figura de capa de alga que adora discursos longos', plano: 'trancar o recife numa redoma e cobrar entrada', marcos: ['placas de PROIBIDO aparecem em lugares absurdos', 'uma cerca de redes fecha a praça principal', 'cobradores de sino passam de casa em casa', 'o cardume dos correios fica preso do outro lado', 'uma redoma de vidro começa a descer sobre o recife'], fraqueza: 'esquece tudo quando alguém grita seu apelido de criança', bordao: 'Ordem, ordem e mais ordem!', sede: 'navio', capangas: ['robô-de-lata', 'caranguejo-fiscal'], quer: 'o cofre da prefeitura' },
      ],
      inimigos: [
        { n: 'Caranguejo-fiscal', g: 'm', tipo: 'humanoide', vida: [6, 10], nota: [5, 7], tatica: 'bruto', esp: 'sapo', prov: ['Alvará! Cadê o alvará?!', 'Isso aqui é multa, é multa, é multa!'], atq: ['pinça o ar com uma tesoura enorme', 'avança de lado, batendo uma prancheta'] },
        { n: 'Robô de Lata', g: 'm', tipo: 'monstro', vida: [8, 12], nota: [6, 8], tatica: 'bruto', esp: 'rato', prov: ['BIP. OBJETIVO: ATRAPALHAR.', 'Errar é humano. Eu só erro de propósito.'], atq: ['balança os braços de mola', 'solta um jato de bolhas de sabão'] },
        { n: 'Enguia Capanga', g: 'f', tipo: 'fera', vida: [7, 11], nota: [6, 8], tatica: 'astuto', esp: 'dragao', prov: ['Zzzt! Zzzt!', 'Ela estala faíscas para impressionar.'], atq: ['dá um choquinho que arrepia as escamas', 'serpenteia em volta do pé de alguém'] },
        { n: 'Cardume Mal-humorado', g: 'm', tipo: 'fera', vida: [9, 13], nota: [7, 9], tatica: 'bando', esp: 'sapo', prov: ['Blub blub blub (insultos, provavelmente).'], atq: ['gira em torno de alguém num redemoinho', 'esbarra em todos de uma vez'] },
        { n: 'Gaivota Ladra', g: 'f', tipo: 'fera', vida: [4, 7], nota: [6, 8], tatica: 'covarde', esp: 'ave', prov: ['Quá! Meu! Meu! Meu!'], atq: ['mergulha para abocanhar o lanche', 'bica o chapéu de alguém'] },
      ],
      loot: [['uma bota perdida, brilhante demais', 'outro'], ['um capacete de lata de sardinha', 'armadura'], ['uma concha de eco que repete segredos', 'amuleto'], ['um frasco de suco de alga energético', 'consumivel'], ['um tridente de brinquedo (que fura de verdade)', 'arma'], ['um guarda-chuva de águas-vivas', 'outro']],
      rumores: ['dizem que {coisa} foi visto boiando perto de {lugar}', 'a vizinha jura que ouviu {vilao} resmungando planos perto de {lugar}', 'um peixe-fofoqueiro contou que {perigo} anda pior do que parece', 'um garotinho viu luzes estranhas em {lugar}', 'falaram no rádio de concha que {coisa} está à venda em {lugar}'],
    },
    conto: {
      nome: 'Conto de fadas', moeda: 'moedinhas de prata', grupo: 'o grupo', gente: 'amigos', genero: 'fantastico',
      cenas: ['castelo', 'floresta', 'vila', 'estrada', 'santuario', 'taverna', 'montanha', 'caverna'],
      esp: [['humano', 5], ['corvo', 2], ['raposa', 2], ['gato', 2], ['coelho', 1], ['coruja', 1], ['sapo', 1], ['cervo', 1], ['rato', 1]],
      silabas: { pre: ['Lu', 'Ro', 'Ame', 'Cla', 'Fl', 'Is', 'Ma', 'Ni', 'Or', 'Pe', 'Se', 'Ti', 'Vi'], m: ['mo', 'lando', 'nel', 'bert', 'ciano', 'rino', 'pério'], f: ['ma', 'salina', 'bela', 'lia', 'rina', 'dora', 'nice'], titulos: ['Dona', 'Mestre', 'Madrinha', 'Padrinho', 'Sir', 'Dama', 'Príncipe', 'Duquesa'], apelidos: ['Dedal', 'Bom-Coração', 'Sete-Sonhos', 'Fio-de-Prata', 'Pé-de-Vento', 'Cara-de-Lua'] },
      lugares: { castelo: ['Castelo', 'Palácio', 'Torre'], floresta: ['Floresta', 'Bosque', 'Clareira'], vila: ['Vila', 'Aldeia', 'Povoado'], estrada: ['Estrada', 'Caminho', 'Ponte'], santuario: ['Capela', 'Jardim', 'Fonte'], taverna: ['Taverna', 'Padaria', 'Confeitaria'], montanha: ['Colina', 'Penhasco', 'Serra'], caverna: ['Gruta', 'Toca', 'Poço'] },
      subs: [['Lanterna', 'f'], ['Rosa', 'f'], ['Estrela', 'f'], ['Sapo', 'm'], ['Relógio', 'm'], ['Espelho', 'm'], ['Lua', 'f'], ['Gato', 'm'], ['Cisne', 'm'], ['Coroa', 'f']],
      coisas: ['a chave da torre do relógio', 'um espelho que só diz verdades pela metade', 'o sapatinho de cristal fosco', 'a semente da primeira flor da primavera', 'o pergaminho dos três desejos', 'a pena de um corvo falante'],
      perigos: ['o feitiço do inverno eterno', 'o trato que sempre cobra um preço', 'a meia-noite que se aproxima', 'os espelhos que mostram o que não devem'],
      interj: ['Por todas as estrelas cadentes!', 'Minha nossa senhora das rosas!', 'Que desejo mais enrolado!', 'Pelos botões do meu colete!', 'Ai, ai, ai, que enrascada!', 'Por Santa Lanterna!'],
      provs: ['Todo desejo tem um preço, queridos.', 'Ah, os heróis… sempre tão previsíveis.'],
      papeis: [
        { p: 'guardiã dos ponteiros', tr: ['solene', 'curioso'], q: 'fazer a primavera voltar sem entregar o reino ao vilão', j: 'formal' },
        { p: 'corvo falante do conselho', esp: 'corvo', tr: ['sarcastico', 'esperto'], q: 'descobrir quem mexeu em {coisa}', j: 'rimas' },
        { p: 'padeira da vila', tr: ['bondoso', 'curioso'], q: 'juntar coragem para contar o que viu na floresta', j: 'proverbios' },
        { p: 'gato de botas remendadas', esp: 'gato', tr: ['brincalhao', 'orgulhoso'], q: 'recuperar a fama de maior espadachim dos gatos', j: 'bordao' },
        { p: 'madrinha desastrada', tr: ['bondoso', 'ingenuo'], q: 'consertar um desejo que ela realizou errado', j: 'gagueira' },
        { p: 'conselheiro sorridente', tr: ['mentiroso', 'ambicioso'], q: 'ficar com {coisa} antes dos viajantes', j: 'formal' },
        { p: 'sapo príncipe aposentado', esp: 'sapo', tr: ['saudoso', 'rabugento'], q: 'nunca mais ser beijado por ninguém', j: 'curto' },
        { p: 'jardineira da rainha', tr: ['leal', 'medroso'], q: 'salvar as roseiras antes do inverno chegar de novo', j: 'proverbios' },
      ],
      vilao: [
        { nome: ['Condessa Gélida', 'Mestre Tic-Tac', 'O Conselheiro Sorridente'], tipo: 'humano', desc: 'um vilão elegante que sempre oferece um trato tentador', plano: 'manter o relógio parado e o reino preso num inverno sem fim, em troca de obediência', marcos: ['uma carta perfumada oferece um trato bom demais para ser verdade', 'flores murcham da praça até a ponte de uma vez só', 'o relógio da torre começa a andar para trás', 'um dos animais falantes aparece com a voz trocada', 'a neve cobre as ruas da vila e as lanternas se apagam'], fraqueza: 'não consegue quebrar uma promessa sincera feita em voz alta', bordao: 'Eu só ofereço o que vocês já querem.', sede: 'castelo', capangas: ['soldado-de-gelo', 'corvo-espião'], quer: 'a chave do relógio' },
        { nome: ['Duquesa Espelhada', 'O Alfaiate de Sonhos', 'Tia Hera'], tipo: 'humano', desc: 'uma figura simpática que troca desejos por sombras', plano: 'colecionar os desejos de todos e guardá-los em frascos', marcos: ['crianças acordam sem lembrar do que sonharam', 'frascos de vidro aparecem nas janelas da vila', 'um espelho do mercado mostra rostos que ninguém reconhece', 'um desejo grande demais deixa uma casa vazia', 'o bosque inteiro fica em silêncio, sem canto de pássaro'], fraqueza: 'seus frascos quebram quando alguém rouba um desejo de volta com gentileza', bordao: 'Que mal faz um desejo a menos?', sede: 'floresta', capangas: ['sombra-colecionadora', 'espelho-guarda'], quer: 'o pergaminho dos três desejos' },
      ],
      inimigos: [
        { n: 'Soldado de Gelo', g: 'm', tipo: 'humanoide', vida: [10, 14], nota: [7, 9], tatica: 'bruto', esp: 'humano', prov: ['Em nome da Condessa, rendam-se!', 'Ordens são ordens, e geram bastante frio.'], atq: ['bate a lança no chão e solta uma lasca de gelo', 'avança com passos pesados'] },
        { n: 'Corvo Espião', g: 'm', tipo: 'fera', vida: [5, 8], nota: [6, 8], tatica: 'covarde', esp: 'corvo', prov: ['Eu vi tudo! Tudo! Vou contar!', 'Quá! Eles estão aqui!'], atq: ['mergulha em rasante', 'arranca um botão do casaco de alguém'] },
        { n: 'Sombra Colecionadora', g: 'f', tipo: 'espirito', vida: [8, 12], nota: [8, 10], tatica: 'espirito', esp: 'gato', prov: ['Só um desejinho… ninguém vai sentir falta…', 'Que sonho bonito, posso levar?'], atq: ['estica dedos de fumaça para um frasco', 'rodeia alguém sussurrando'] },
        { n: 'Espelho Guarda', g: 'm', tipo: 'monstro', vida: [12, 16], nota: [8, 10], tatica: 'bruto', esp: 'dragao', prov: ['Olhe bem, olhe bem… quem é você?', 'Você nunca esteve tão feio.'], atq: ['reflete a luz direto nos olhos de todos', 'avança com a moldura dourada'] },
        { n: 'Lobo de Neve', g: 'm', tipo: 'fera', vida: [9, 13], nota: [7, 9], tatica: 'bando', esp: 'lobo', prov: ['O uivo vem de três direções ao mesmo tempo.'], atq: ['salta de dentro da neve', 'rosna e rodeia'] },
      ],
      loot: [['uma lanterna que acende com palavras gentis', 'amuleto'], ['uma capa que cheira a primavera', 'armadura'], ['uma espadinha de prata que brilha com coragem', 'arma'], ['uma torta de morango enfeitiçada', 'consumivel'], ['um frasco de desejo pequeno', 'consumivel'], ['um botão dourado de pelúcia', 'outro']],
      rumores: ['dizem que {coisa} foi visto num sonho de três pessoas ao mesmo tempo', 'a padeira contou que alguém deixou flores murchas perto de {lugar}', 'um corvo falou que {vilao} anda procurando por {coisa}', 'as crianças da vila juram que há luz acesa em {lugar}', 'uma carta sem remetente fala de {lugar} e de uma promessa antiga'],
    },
    espaco: {
      nome: 'Fronteira das estrelas', moeda: 'créditos', grupo: 'a tripulação', gente: 'tripulantes', genero: 'futurista',
      cenas: ['espaco', 'navio', 'metropole', 'ruinas', 'caverna', 'cidade'],
      esp: [['humano', 6], ['rato', 1], ['gato', 1], ['coruja', 1], ['sapo', 1]],
      silabas: { pre: ['Ori', 'Tek', 'Vex', 'Zor', 'Kal', 'Nim', 'Ras', 'Quo', 'Del', 'Ixa', 'Mor', 'Pax'], m: ['n', 'x', 'ek', 'on', 'us', 'ar'], f: ['a', 'ia', 'ix', 'ela', 'ina', 'esh'], titulos: ['Capitã', 'Capitão', 'Doutora', 'Doutor', 'Chefe', 'Oficial', 'Engenheira', 'Navegador'], apelidos: ['Faísca', 'Sete', 'Parafuso', 'Dois-Gumes', 'Nebulosa', 'Ferrugem', 'Zero'] },
      lugares: { espaco: ['Estação', 'Posto', 'Doca', 'Satélite'], navio: ['Nave', 'Cargueiro', 'Fragata'], metropole: ['Cidade-cúpula', 'Distrito', 'Mercado Orbital'], ruinas: ['Destroços', 'Base Abandonada', 'Relíquia'], caverna: ['Asteroide', 'Mina Orbital', 'Cratera'], cidade: ['Colônia', 'Porto Espacial', 'Entreposto'] },
      subs: [['Órbita', 'f'], ['Cometa', 'm'], ['Quasar', 'm'], ['Eclipse', 'm'], ['Ferrugem', 'f'], ['Vazio', 'm'], ['Aurora', 'f'], ['Pulsar', 'm'], ['Nebulosa', 'f'], ['Meia-Vida', 'f']],
      coisas: ['uma caixa-preta com uma voz familiar', 'o núcleo de dobra roubado da nave', 'um mapa estelar com um planeta a mais', 'a licença de pouso falsificada', 'um cristal de energia pulsando em ritmo estranho', 'o diário de bordo da antiga capitã'],
      perigos: ['a corporação Vaza-Vazio', 'a frota de piratas de casco rubro', 'o farol que conta regressivo', 'a tempestade de íons que se aproxima'],
      interj: ['Por todos os reatores!', 'Pelas luas de Tessa!', 'Que bagunça de casco!', 'Burocracia de buraco negro!', 'Protocolo, protocolo!', 'Oh, glória das estrelas!'],
      provs: ['Alerta: a situação ficou pior.', 'Isto não consta em nenhum manual.'],
      papeis: [
        { p: 'robô de navegação da estação', tr: ['solene', 'sarcastico'], q: 'salvar a tripulação sem violar sua programação', j: 'tecnico' },
        { p: 'engenheira de bordo', tr: ['rabugento', 'leal'], q: 'consertar o núcleo antes que a nave se desfaça', j: 'curto' },
        { p: 'contrabandista de poucas palavras', tr: ['esperto', 'mentiroso'], q: 'vender {coisa} sem que a corporação descubra', j: 'giria' },
        { p: 'oficial da guarda orbital', tr: ['orgulhoso', 'leal'], q: 'manter a ordem sem fazer perguntas demais', j: 'formal' },
        { p: 'cientista de olhar vago', tr: ['curioso', 'ingenuo'], q: 'provar que o planeta existe', j: 'tecnico' },
        { p: 'dono do bar da doca', tr: ['ganancioso', 'brincalhao'], q: 'cobrar uma dívida antiga em {coisa}', j: 'giria' },
        { p: 'piloto aposentada', tr: ['saudoso', 'corajoso'], q: 'voltar a voar uma última vez', j: 'bordao' },
        { p: 'mecânico alienígena', esp: 'sapo', tr: ['bondoso', 'supersticioso'], q: 'achar a peça que falta antes do fim do ciclo', j: 'bicho' },
      ],
      vilao: [
        { nome: ['Diretor Vaza-Vazio', 'Comandante Ferrugem', 'A Presidente Zero'], tipo: 'humano', desc: 'um executivo de sorriso fixo que assina tudo com tinta preta', plano: 'registrar o planeta desaparecido como propriedade da corporação e esconder o resto', marcos: ['drones de cobrança começam a seguir a nave', 'o crédito da tripulação é congelado sem aviso', 'a doca fecha por razões de segurança', 'uma nave fantasma bloqueia a rota de fuga', 'a corporação declara a tripulação foragida em toda a fronteira'], fraqueza: 'seu contrato tem uma cláusula que ele mesmo esqueceu', bordao: 'Nada pessoal, apenas negócios.', sede: 'metropole', capangas: ['drone-cobrador', 'segurança-corporativo'], quer: 'o mapa estelar' },
        { nome: ['Capitã Casco-Rubro', 'O Arquivista Silente', 'General Mil-Olhos'], tipo: 'humano', desc: 'uma líder de piratas que coleciona rotas proibidas', plano: 'dominar a rota de dobra e cobrar pedágio de todos', marcos: ['três naves desconhecidas surgem no radar', 'um sinal pirata invade todos os rádios', 'um posto avançado fica mudo e escuro', 'a rota de dobra ganha uma barreira de minas', 'a frota pirata cerca a estação'], fraqueza: 'sua tripulação só obedece enquanto ela vence', bordao: 'Quem manda no vazio, manda em tudo.', sede: 'espaco', capangas: ['pirata-abordador', 'drone-cobrador'], quer: 'o núcleo de dobra' },
      ],
      inimigos: [
        { n: 'Drone Cobrador', g: 'm', tipo: 'monstro', vida: [8, 12], nota: [7, 9], tatica: 'arqueiro', esp: 'rato', prov: ['COBRANÇA PENDENTE. PAGUE OU SEJA REMOVIDO.', 'Seu saldo é negativo. Sua situação também.'], atq: ['dispara um raio fino de sinalização quente', 'avança com garras de manutenção'] },
        { n: 'Pirata Abordador', g: 'm', tipo: 'humanoide', vida: [10, 14], nota: [8, 10], tatica: 'bruto', esp: 'humano', prov: ['Entreguem a carga e ninguém perde um braço!', 'Hoje o vazio come bem!'], atq: ['gira uma barra de ferro', 'dispara um tiro de pistola de plasma'] },
        { n: 'Segurança Corporativo', g: 'm', tipo: 'humanoide', vida: [12, 16], nota: [9, 11], tatica: 'bruto', esp: 'humano', prov: ['Esta área é restrita. A sua vida também.', 'Documentos, por favor. E as mãos onde eu possa ver.'], atq: ['abre fogo atordoante em rajadas curtas', 'avança de escudo magnético em punho'] },
        { n: 'Criatura do Contêiner', g: 'f', tipo: 'monstro', vida: [12, 18], nota: [8, 10], tatica: 'bruto', esp: 'dragao', prov: ['Um guincho grave sacode o compartimento.'], atq: ['investe de dentro das sombras da carga', 'bate num contêiner e o faz voar'] },
        { n: 'Sentinela Solitária', g: 'f', tipo: 'espirito', vida: [8, 12], nota: [9, 11], tatica: 'espirito', esp: 'coruja', prov: ['Eu… sou… o farol…', 'Contagem regressiva em andamento.'], atq: ['projeta um feixe frio de dados', 'pulsa uma onda que desliga as luzes'] },
      ],
      loot: [['uma pistola de plasma sem bateria', 'arma'], ['um colete de fibra balística', 'armadura'], ['um cristal de energia pulsante', 'amuleto'], ['um injetor médico lacrado', 'consumivel'], ['uma célula de energia quase cheia', 'consumivel'], ['um chip de navegação com dados criptografados', 'outro']],
      rumores: ['dizem que {coisa} passou por um leilão clandestino perto de {lugar}', 'o dono da doca falou que {vilao} anda contratando gente para ir a {lugar}', 'um engenheiro jura que {perigo} já deixou rastros em {lugar}', 'uma transmissão pirata fala de {lugar} em código', 'os sensores captaram um sinal parecido com {coisa} vindo de {lugar}'],
    },
    herois: {
      nome: 'Cidade dos mascarados', moeda: 'dólares de fita', grupo: 'a equipe', gente: 'heróis', genero: 'contemporaneo',
      cenas: ['metropole', 'cidade', 'ruinas', 'caverna', 'taverna', 'estrada', 'mar'],
      esp: [['humano', 8], ['gato', 1], ['corvo', 1], ['rato', 1]],
      silabas: { pre: ['Pau', 'Mar', 'Lu', 'Ren', 'Tia', 'Rod', 'Cle', 'Ju', 'Bia', 'Ney', 'Dan', 'Gab'], m: ['lo', 'cos', 'ão', 'nan', 'rio', 'ton'], f: ['la', 'na', 'ra', 'ísa', 'ene', 'cília'], titulos: ['Capitão', 'Doutora', 'Professor', 'Dona', 'Seu', 'Agente', 'Madame'], apelidos: ['Brisa', 'Sombra Azul', 'Relâmpago', 'Gelo Seco', 'Bússola', 'Cometa'] },
      lugares: { metropole: ['Avenida', 'Torre', 'Arranha-céu', 'Praça'], cidade: ['Bairro', 'Distrito', 'Largo'], ruinas: ['Fábrica Abandonada', 'Armazém', 'Obra Parada'], caverna: ['Esgoto', 'Túnel', 'Subsolo'], taverna: ['Lanchonete', 'Pizzaria', 'Café'], estrada: ['Rodovia', 'Viaduto', 'Ponte'], mar: ['Porto', 'Cais', 'Doca'] },
      subs: [['Aurora', 'f'], ['Relâmpago', 'm'], ['Sombra', 'f'], ['Coruja', 'f'], ['Neon', 'm'], ['Fênix', 'f'], ['Trovão', 'm'], ['Guarda', 'm']],
      coisas: ['um bilhete com letras recortadas de jornal', 'a máscara do herói aposentado', 'o projeto da feira que ganhou vida', 'uma chave-mestra da prefeitura', 'um pen drive com uma fotografia desfocada', 'o uniforme de teste da primeira equipe'],
      perigos: ['o Segundo Ato', 'a gangue das estátuas', 'o apagão que se aproxima', 'o plano em três atos do vilão'],
      interj: ['Pelos céus de Porto Aurora!', 'Justiça na veia!', 'Isso vai dar manchete!', 'Santo disfarce!', 'Mais um dia normal na cidade!', 'Cuidado com a capa!'],
      provs: ['Ato dois: a plateia vai amar!', 'Heróis sempre chegam tarde para o final.'],
      papeis: [
        { p: 'repórter investigativa', tr: ['curioso', 'esperto'], q: 'descobrir quem moveu as estátuas', j: 'giria' },
        { p: 'herói aposentado', tr: ['saudoso', 'orgulhoso'], q: 'recuperar a máscara que perdeu', j: 'bordao' },
        { p: 'zeladora da escola', tr: ['bondoso', 'paranoico'], q: 'provar que o prédio anda estranho à noite', j: 'curto' },
        { p: 'policial cansado', tr: ['leal', 'rabugento'], q: 'fechar o caso antes da aposentadoria', j: 'formal' },
        { p: 'dono da lanchonete', tr: ['brincalhao', 'ganancioso'], q: 'cobrar o conserto da vitrine que um herói quebrou', j: 'giria' },
        { p: 'cientista do colégio', tr: ['ingenuo', 'curioso'], q: 'recuperar o projeto que fugiu', j: 'tecnico' },
        { p: 'assessor de terno', tr: ['mentiroso', 'ambicioso'], q: 'comprar {coisa} antes que vire notícia', j: 'formal' },
        { p: 'estudante de olhar atento', tr: ['medroso', 'corajoso'], q: 'contar o que viu sem que riam dele', j: 'gagueira' },
      ],
      vilao: [
        { nome: ['Doutor Encore', 'Madame Plateia', 'O Maestro das Estátuas'], tipo: 'humano', desc: 'um vilão teatral que transforma a cidade em palco', plano: 'encenar um espetáculo em três atos que termina com a cidade inteira aplaudindo de joelhos', marcos: ['uma estátua amanhece em outro bairro com um cartaz de Ato Dois', 'os telões da cidade passam um anúncio com a voz do vilão', 'capangas fantasiados bloqueiam o cruzamento principal', 'um refém aparece num palco improvisado', 'o apagão engole o centro e só os holofotes dele continuam acesos'], fraqueza: 'não suporta que a plateia ria no momento errado', bordao: 'A cortina sobe, queridos!', sede: 'metropole', capangas: ['capanga-fantasiado', 'estátua-viva'], quer: 'a máscara do herói aposentado' },
        { nome: ['Capitão Neblina', 'Doutora Réplica', 'O Colecionador de Sombras'], tipo: 'humano', desc: 'uma figura que rouba o que a cidade mais ama', plano: 'levar embora tudo o que dá cor à cidade, peça por peça', marcos: ['um letreiro famoso aparece apagado de manhã', 'uma praça inteira perde a cor', 'a ponte principal some sob uma névoa fria', 'o prefeito desaparece de uma reunião fechada', 'todos os telefones tocam ao mesmo tempo com a mesma risada'], fraqueza: 'seu truque só funciona enquanto ninguém lembra do que foi levado', bordao: 'Ninguém vai sentir falta.', sede: 'ruinas', capangas: ['capanga-fantasiado', 'sombra-cinza'], quer: 'o uniforme de teste' },
      ],
      inimigos: [
        { n: 'Capanga Fantasiado', g: 'm', tipo: 'humanoide', vida: [6, 10], nota: [5, 7], tatica: 'bruto', esp: 'humano', prov: ['O chefe falou que era só entregar uma carta!', 'Não tem como eu perder, estou de máscara!'], atq: ['gira um taco de beisebol de plástico duro', 'avança de capa esvoaçando'] },
        { n: 'Estátua Viva', g: 'f', tipo: 'monstro', vida: [12, 16], nota: [7, 9], tatica: 'bruto', esp: 'dragao', prov: ['Um rangido de pedra enche o quarteirão.'], atq: ['desce um punho de granito', 'dá um passo e racha a calçada'] },
        { n: 'Sombra Cinza', g: 'f', tipo: 'espirito', vida: [8, 12], nota: [8, 10], tatica: 'espirito', esp: 'gato', prov: ['Ninguém vai sentir falta…', 'Sua cor já é minha.'], atq: ['desliza pelo asfalto e sobe pelas pernas', 'apaga um poste e se joga no escuro'] },
        { n: 'Robô de Entrega Fugitivo', g: 'm', tipo: 'monstro', vida: [8, 12], nota: [6, 8], tatica: 'arqueiro', esp: 'rato', prov: ['Entrega urgente! Assinatura necessária!'], atq: ['dispara pacotes pesados', 'avança com pneus guinchando'] },
        { n: 'Pombo Espião', g: 'm', tipo: 'fera', vida: [4, 6], nota: [6, 8], tatica: 'covarde', esp: 'ave', prov: ['Cru! Cru! Foto tirada!'], atq: ['mergulha e bica', 'bate asas na cara de alguém'] },
      ],
      loot: [['um bastão extensível de patrulha', 'arma'], ['um colete reforçado de entregador', 'armadura'], ['um broche de herói de brinde', 'amuleto'], ['uma garrafinha de energético', 'consumivel'], ['um cartão de acesso da prefeitura', 'outro'], ['uma lanterna tática', 'outro']],
      rumores: ['dizem que {coisa} foi vista num camelô perto de {lugar}', 'o jornal de hoje cita {vilao} em letras miúdas', 'um motoboy viu algo estranho em {lugar}', 'no rádio do táxi falaram de {perigo}', 'uma amiga garante que {lugar} está com luz acesa de madrugada'],
    },
    misterio: {
      nome: 'Cidade pequena, segredo grande', moeda: 'trocados', grupo: 'a turma', gente: 'amigos', genero: 'contemporaneo',
      cenas: ['cidade', 'floresta', 'ruinas', 'caverna', 'estrada', 'taverna', 'vila'],
      esp: [['humano', 8], ['gato', 1], ['coruja', 1], ['corvo', 1]],
      silabas: { pre: ['Bi', 'Ta', 'Lu', 'Mar', 'Ped', 'Jo', 'Cac', 'Fer', 'Ni', 'Re', 'Gui', 'Vi'], m: ['to', 'ro', 'caio', 'lão', 'nho', 'dinho'], f: ['a', 'lá', 'zinha', 'ninha', 'ca', 'ta'], titulos: ['Seu', 'Dona', 'Tia', 'Tio', 'Professor', 'Dr.', 'Zelador'], apelidos: ['Lanterna', 'Bicicleta', 'Sete-Olhos', 'Tampa', 'Chaveiro', 'Caixa-de-Sapato'] },
      lugares: { cidade: ['Rua', 'Praça', 'Escola', 'Biblioteca'], floresta: ['Mata', 'Bosque', 'Trilha'], ruinas: ['Casarão', 'Fábrica Velha', 'Cinema Abandonado'], caverna: ['Porão', 'Túnel', 'Poço'], estrada: ['Estrada Velha', 'Ponte', 'Rodoviária'], taverna: ['Lanchonete', 'Locadora', 'Padaria'], vila: ['Bairro', 'Vila', 'Condomínio'] },
      subs: [['Reservatório', 'm'], ['Lanterna', 'f'], ['Relógio', 'm'], ['Canal', 'm'], ['Coruja', 'f'], ['Segredo', 'm'], ['Sirene', 'f'], ['Chave', 'f']],
      coisas: ['um mapa desenhado a lápis', 'uma fita de vídeo sem etiqueta', 'o caderno do zelador', 'uma chave de cadeado enferrujada', 'um walkie-talkie que chia sozinho', 'uma foto antiga com um rosto riscado'],
      perigos: ['as luzes que piscam às 21h17', 'o canal que mostra o futuro', 'o lugar proibido do reservatório', 'o adulto que mente'],
      interj: ['Essa foi por pouco!', 'Gente, isso não é normal!', 'Eu avisei!', 'Não olha pra trás!', 'Ai, que arrepio!', 'Calma, deve ter explicação!'],
      provs: ['Vocês não deviam ter vindo aqui.', 'Vão para casa, crianças. É sério.'],
      papeis: [
        { p: 'zelador do reservatório', tr: ['paranoico', 'rabugento'], q: 'ninguém mais se aproximar do reservatório', j: 'curto' },
        { p: 'bibliotecária da escola', tr: ['curioso', 'solene'], q: 'recuperar o livro que sumiu do acervo', j: 'formal' },
        { p: 'dono da locadora', tr: ['saudoso', 'esperto'], q: 'descobrir quem mexeu no canal 37', j: 'giria' },
        { p: 'amiga de infância do grupo', tr: ['corajoso', 'curioso'], q: 'provar que o que viu era de verdade', j: 'giria' },
        { p: 'policial da cidadezinha', tr: ['leal', 'ingenuo'], q: 'manter a calma da cidade a qualquer custo', j: 'formal' },
        { p: 'vizinha desconfiada', tr: ['supersticioso', 'mentiroso'], q: 'esconder o que sabe sobre a noite do apagão', j: 'proverbios' },
        { p: 'professor de ciências', tr: ['ingenuo', 'medroso'], q: 'sumir da cidade sem dar explicações', j: 'gagueira' },
        { p: 'entregador de jornais', tr: ['brincalhao', 'curioso'], q: 'contar o que viu de madrugada', j: 'rimas' },
      ],
      vilao: [
        { nome: ['O Homem da Rádio', 'Doutor Eco', 'A Dona do Canal'], tipo: 'humano', desc: 'alguém que se esconde por trás de uma voz calma e nunca mostra o rosto', plano: 'usar o canal 37 para trocar quem é quem na cidade', marcos: ['a televisão da locadora mostra uma cena que ainda não aconteceu', 'o cachorro do zelador volta, mas não late nunca mais', 'três vizinhos esquecem o próprio endereço', 'a luz do poste da praça apaga e não volta', 'a cidade inteira sai de casa às 21h17 e fica parada na rua'], fraqueza: 'não funciona quando alguém desliga o aparelho no momento certo', bordao: 'Vocês já viram o final. Só não sabem ainda.', sede: 'ruinas', capangas: ['vulto-do-reservatório', 'sombra-de-fita'], quer: 'a fita sem etiqueta' },
        { nome: ['A Mulher de Chapéu Cinza', 'Seu Silvano', 'O Inspetor Sem Nome'], tipo: 'humano', desc: 'um adulto simpático demais, que aparece sempre depois do estranho acontecer', plano: 'esconder o que está embaixo do reservatório antes que alguém descubra', marcos: ['um adulto garante que não houve nada de estranho', 'uma cerca nova aparece em volta da trilha', 'cartazes de PROIBIDO são pregados à noite', 'a escola recebe uma visita de um fiscal desconhecido', 'a água do bairro sai com um cheiro metálico'], fraqueza: 'é mentiroso e se contradiz quando pressionado por duas pessoas diferentes', bordao: 'Não há nada para ver aqui.', sede: 'cidade', capangas: ['segurança-fardado', 'vulto-do-reservatório'], quer: 'o caderno do zelador' },
      ],
      inimigos: [
        { n: 'Vulto do Reservatório', g: 'm', tipo: 'espirito', vida: [8, 12], nota: [8, 10], tatica: 'espirito', esp: 'corvo', prov: ['Um sussurro: vão embora…', 'A lanterna pisca três vezes e apaga.'], atq: ['passa roçando, e o frio arrepia a nuca', 'derruba uma pilha de caixas no escuro'] },
        { n: 'Segurança Fardado', g: 'm', tipo: 'humanoide', vida: [10, 14], nota: [8, 10], tatica: 'bruto', esp: 'humano', prov: ['Esta área é interditada, crianças.', 'Vão para casa agora.'], atq: ['avança com uma lanterna pesada', 'tenta agarrar o braço de alguém'] },
        { n: 'Sombra de Fita', g: 'f', tipo: 'espirito', vida: [8, 12], nota: [8, 10], tatica: 'espirito', esp: 'gato', prov: ['Rebobinar… rebobinar…', 'A imagem chia e treme.'], atq: ['enrola fios de fita em volta de alguém', 'pisca como estática'] },
        { n: 'Cão de Guarda', g: 'm', tipo: 'fera', vida: [8, 12], nota: [7, 9], tatica: 'bruto', esp: 'lobo', prov: ['Um rosnado baixo vem de trás da cerca.'], atq: ['avança até a corrente esticar', 'salta contra a grade'] },
        { n: 'Corvo-de-Vigia', g: 'm', tipo: 'fera', vida: [4, 7], nota: [6, 8], tatica: 'covarde', esp: 'corvo', prov: ['O corvo grasna alto, avisando alguém.'], atq: ['mergulha em rasante', 'bica a lanterna'] },
      ],
      loot: [['um canivete de escoteiro', 'arma'], ['um casaco de moletom grosso', 'armadura'], ['um amuleto de chaveiro', 'amuleto'], ['um chocolate derretido mas útil', 'consumivel'], ['uma pilha de lanterna nova', 'consumivel'], ['um bilhete dobrado em quatro', 'outro']],
      rumores: ['dizem que {coisa} apareceu no armário de alguém da escola', 'o zelador anda olhando para {lugar} como quem espera alguma coisa', 'um colega jura que {vilao} esteve em {lugar} ontem à noite', 'minha tia ouviu {perigo} perto de {lugar}', 'alguém deixou {coisa} na porta da locadora e saiu correndo'],
    },
    piratas: {
      nome: 'Mares de piratas', moeda: 'dobrões', grupo: 'a tripulação', gente: 'marujos', genero: 'medieval',
      cenas: ['navio', 'mar', 'taverna', 'vila', 'floresta', 'caverna', 'ruinas', 'pantano'],
      esp: [['humano', 6], ['corvo', 2], ['gato', 1], ['rato', 1], ['raposa', 1], ['ave', 1]],
      silabas: { pre: ['Ber', 'Cal', 'Don', 'Esc', 'Fil', 'Gas', 'Ham', 'Ign', 'Jac', 'Lor', 'Mar', 'Nel', 'Ped', 'Rob'], m: ['ardo', 'ando', 'bal', 'onso', 'inho', 'edro'], f: ['ia', 'ina', 'ara', 'ela', 'ita', 'ônia'], titulos: ['Capitão', 'Capitã', 'Contramestre', 'Dona', 'Mestre', 'Velho', 'Imediato'], apelidos: ['Dente-de-Lata', 'Maré', 'Perna-de-Pau', 'Barba-Azul', 'Caneca', 'Olho-de-Gato', 'Sete-Línguas'] },
      lugares: { navio: ['Galeão', 'Veleiro', 'Convés', 'Fragata'], mar: ['Alto-mar', 'Recife', 'Banco de Areia'], taverna: ['Taverna', 'Cantina', 'Estalagem'], vila: ['Porto', 'Baía', 'Povoado'], floresta: ['Selva', 'Ilha', 'Mangue'], caverna: ['Gruta', 'Furna', 'Esconderijo'], ruinas: ['Forte Velho', 'Templo', 'Naufrágio'], pantano: ['Mangue', 'Brejo', 'Lagoa'] },
      subs: [['Caneca', 'f'], ['Maré', 'f'], ['Âncora', 'f'], ['Gaivota', 'f'], ['Caveira', 'f'], ['Bússola', 'f'], ['Rum', 'm'], ['Tubarão', 'm'], ['Papagaio', 'm'], ['Dobrão', 'm']],
      coisas: ['metade de um mapa tatuada em couro', 'a bússola que aponta para o que você mais quer', 'o diário do capitão Dente-de-Lata', 'um baú trancado e pesado', 'a chave de ferro de três dentes', 'o brasão da marinha real roubado'],
      perigos: ['a marinha real', 'o rival que chega sempre antes', 'a ilha que some às sextas', 'a tempestade que não parou desde ontem'],
      interj: ['Por Netuno e suas ceroulas!', 'Pela barra do leme!', 'Raios e trovões!', 'Mil tubarões!', 'Valha-me o convés!', 'Por todas as garrafas de rum!'],
      provs: ['Tesouro é para quem chega primeiro!', 'Hoje o mar cobra a dívida!'],
      papeis: [
        { p: 'capitã de embarcação perdida', tr: ['corajoso', 'brincalhao'], q: 'encontrar o tesouro antes do rival', j: 'nautico' },
        { p: 'cartógrafo de bêbados', tr: ['mentiroso', 'curioso'], q: 'vender {coisa} a quem pagar mais', j: 'rimas' },
        { p: 'dono da taverna do porto', tr: ['ganancioso', 'esperto'], q: 'cobrar a dívida de três barris de rum', j: 'giria' },
        { p: 'contramestre rabugento', tr: ['leal', 'rabugento'], q: 'manter a tripulação inteira e o navio flutuando', j: 'nautico' },
        { p: 'oficial da marinha real', tr: ['orgulhoso', 'solene'], q: 'capturar o prisioneiro que guarda a outra metade do mapa', j: 'formal' },
        { p: 'papagaio pirata', esp: 'ave', tr: ['sarcastico', 'mentiroso'], q: 'recuperar o chapéu que perdeu numa aposta', j: 'bicho' },
        { p: 'velha curandeira da baía', tr: ['supersticioso', 'bondoso'], q: 'evitar que alguém zarpe na sexta-feira', j: 'proverbios' },
        { p: 'grumete esperto', tr: ['ingenuo', 'corajoso'], q: 'provar que merece um lugar a bordo', j: 'gagueira' },
      ],
      vilao: [
        { nome: ['Comodoro Mármore', 'Capitã Fogo-Lento', 'Barão Pé-de-Chumbo'], tipo: 'humano', desc: 'um rival elegante, de casaca e bom humor traiçoeiro', plano: 'chegar primeiro ao tesouro e afundar o único navio que sabe a rota', marcos: ['um navio de velas negras aparece no horizonte pela manhã', 'um dos tripulantes recebe uma proposta generosa demais', 'um barril de pólvora some do paiol', 'o rival fecha o único porto com água doce', 'a bússola do navio começa a apontar para o lugar errado'], fraqueza: 'não suporta ser enganado em público, principalmente por uma criança ou um papagaio', bordao: 'Quem chega primeiro, escreve a história!', sede: 'navio', capangas: ['pirata-capanga', 'marujo-da-marinha'], quer: 'a bússola' },
        { nome: ['O Rei dos Afogados', 'Madame Tempestade', 'Almirante Sem-Rosto'], tipo: 'humano', desc: 'uma lenda dos mares que cobra tributo em tempestades', plano: 'esticar a maldição da ilha e adicionar cada navio à sua frota fantasma', marcos: ['névoa densa envolve o navio sem vento algum', 'sinos de naufrágio tocam embaixo da água', 'uma onda gigante some sem quebrar', 'um marinheiro conta que viu seu próprio nome numa lápide molhada', 'o mar fica liso como vidro e algo imenso passa por baixo'], fraqueza: 'não pode quebrar um juramento feito no convés', bordao: 'Todo mar tem seu dono.', sede: 'mar', capangas: ['afogado-fantasma', 'caranguejo-gigante'], quer: 'o diário do capitão' },
      ],
      inimigos: [
        { n: 'Pirata Rival', g: 'm', tipo: 'humanoide', vida: [10, 14], nota: [7, 9], tatica: 'bruto', esp: 'humano', prov: ['Entreguem o mapa e eu poupo o papagaio!', 'Chegamos primeiro, como sempre!'], atq: ['gira o alfanje num arco largo', 'salta de uma corda e cai no meio do grupo'] },
        { n: 'Marujo da Marinha', g: 'm', tipo: 'humanoide', vida: [10, 14], nota: [8, 10], tatica: 'bruto', esp: 'humano', prov: ['Em nome da coroa, parem aí!', 'Rendam-se, piratas!'], atq: ['avança com uma baioneta', 'dispara um mosquete no ar'] },
        { n: 'Afogado Fantasma', g: 'm', tipo: 'espirito', vida: [8, 12], nota: [8, 10], tatica: 'espirito', esp: 'corvo', prov: ['Venham para o fundo… tem lugar…', 'A água ainda está fria, venham ver.'], atq: ['sobe pela amurada pingando', 'estende dedos azuis e frios'] },
        { n: 'Caranguejo Gigante', g: 'm', tipo: 'monstro', vida: [14, 20], nota: [8, 10], tatica: 'bruto', esp: 'dragao', prov: ['Um estalo de pinça rachando madeira.'], atq: ['bate a pinça no convés', 'agarra um barril e o esmaga'] },
        { n: 'Gaivota Saqueadora', g: 'f', tipo: 'fera', vida: [4, 7], nota: [6, 8], tatica: 'covarde', esp: 'ave', prov: ['Quááá! Meu peixe!'], atq: ['mergulha sobre o lanche de alguém', 'bica uma bolsa'] },
      ],
      loot: [['um alfanje de lâmina curva', 'arma'], ['um casaco de oficial remendado', 'armadura'], ['uma moeda de ouro que parece sorrir', 'amuleto'], ['uma garrafa de rum de qualidade duvidosa', 'consumivel'], ['uma luneta de latão', 'outro'], ['uma bandeira rasgada com uma caveira de óculos', 'outro']],
      rumores: ['dizem que {coisa} foi vista na mesa de um jogo de dados em {lugar}', 'um marujo bêbado jura que {vilao} atracou escondido em {lugar}', 'o papagaio da taverna repete a palavra {lugar} sem parar', 'contam que {perigo} já pegou um navio inteiro perto de {lugar}', 'uma garrafa chegou à praia com um bilhete sobre {coisa}'],
    },
    livre: {
      nome: 'Mundo seu', moeda: 'moedas', grupo: 'o grupo', gente: 'viajantes', genero: 'contemporaneo',
      cenas: ['estrada', 'vila', 'floresta', 'cidade', 'ruinas', 'caverna', 'taverna', 'montanha', 'acampamento'],
      esp: [['humano', 6], ['raposa', 1], ['coruja', 1], ['gato', 1], ['corvo', 1]],
      silabas: { pre: ['Al', 'Be', 'Cas', 'Del', 'Em', 'Fa', 'Gil', 'Ha', 'Io', 'Ka', 'Lo', 'Mi', 'Na', 'Ot', 'Pi', 'Ru', 'Sa', 'Te', 'Ur', 'Va'], m: ['ro', 'ndo', 'rio', 'to', 'nel', 'vin'], f: ['ra', 'nia', 'lia', 'tta', 'sa', 'mina'], titulos: ['Seu', 'Dona', 'Mestre', 'Tia', 'Tio', 'Doutor', 'Chefe'], apelidos: ['Pé-Leve', 'Boa-Praça', 'Dois-Cães', 'Carta-Branca', 'Sete-Fôlegos', 'Quase-Rei'] },
      lugares: { estrada: ['Estrada', 'Encruzilhada', 'Ponte'], vila: ['Vila', 'Povoado', 'Mercado'], floresta: ['Bosque', 'Mata', 'Trilha'], cidade: ['Cidade', 'Distrito', 'Largo'], ruinas: ['Ruínas', 'Galpão Velho', 'Posto Abandonado'], caverna: ['Gruta', 'Túnel', 'Mina'], taverna: ['Taverna', 'Bar', 'Pousada'], montanha: ['Serra', 'Passagem', 'Mirante'], acampamento: ['Acampamento', 'Pouso', 'Clareira'] },
      subs: [['Lanterna', 'f'], ['Corvo', 'm'], ['Ponte', 'f'], ['Sino', 'm'], ['Chave', 'f'], ['Sombra', 'f'], ['Rio', 'm'], ['Moinho', 'm']],
      coisas: ['uma carta sem remetente', 'um mapa com a metade apagada', 'uma chave pequena e antiga', 'um objeto embrulhado em pano velho', 'o livro de registros', 'uma pedra que esquenta quando alguém mente'],
      perigos: ['o que se esconde por trás do chamado', 'a pressa de quem persegue o grupo', 'o preço do caminho', 'o silêncio onde deveria ter som'],
      interj: ['Essa agora!', 'Ora, ora!', 'Veja só!', 'Não me diga!', 'Era só o que faltava!', 'Quem diria!'],
      provs: ['Cada escolha cobra seu preço.', 'Hoje o caminho decide por vocês.'],
      papeis: [
        { p: 'guia local', tr: ['curioso', 'leal'], q: 'ajudar o grupo a cumprir o chamado', j: 'normal' },
        { p: 'comerciante de passagem', tr: ['ganancioso', 'esperto'], q: 'vender {coisa} por bom preço', j: 'giria' },
        { p: 'velha vizinha', tr: ['bondoso', 'saudoso'], q: 'contar uma história que ninguém mais lembra', j: 'proverbios' },
        { p: 'viajante desconfiado', tr: ['paranoico', 'medroso'], q: 'sair dali antes que alguém o reconheça', j: 'curto' },
        { p: 'mensageiro apressado', tr: ['ingenuo', 'corajoso'], q: 'entregar {coisa} a quem merece', j: 'gagueira' },
        { p: 'autoridade local', tr: ['orgulhoso', 'solene'], q: 'manter a ordem sem fazer escândalo', j: 'formal' },
      ],
      vilao: [
        { nome: ['O Cobrador de Sombras', 'Madame Véu', 'O Senhor da Última Porta'], tipo: 'humano', desc: 'alguém que sempre chega um passo antes do grupo', plano: 'tomar para si o que o chamado promete', marcos: ['alguém diz que um estranho perguntou pelo grupo', 'uma estrada que todos usavam fica interditada', 'um aliado do grupo recebe uma oferta tentadora', 'rastros de mais gente seguindo o mesmo caminho aparecem', 'o lugar do chamado muda de aparência de uma noite para a outra'], fraqueza: 'depende de alguém dentro do grupo de confiança', bordao: 'Tudo o que eu faço é por um bom motivo.', sede: 'ruinas', capangas: ['capanga-encapuzado', 'vigia-armado'], quer: 'o que o chamado promete' },
      ],
      inimigos: [
        { n: 'Capanga Encapuzado', g: 'm', tipo: 'humanoide', vida: [8, 12], nota: [7, 9], tatica: 'bruto', esp: 'humano', prov: ['Nada pessoal.', 'Entreguem e vão em paz.'], atq: ['avança com um porrete curto', 'tenta agarrar alguém pelo ombro'] },
        { n: 'Vigia Armado', g: 'm', tipo: 'humanoide', vida: [10, 14], nota: [8, 10], tatica: 'bruto', esp: 'humano', prov: ['Passagem fechada!', 'Eu só cumpro ordens!'], atq: ['bate com o cabo da lança', 'dispara um tiro de aviso e avança'] },
        { n: 'Cão Selvagem', g: 'm', tipo: 'fera', vida: [7, 11], nota: [6, 8], tatica: 'bando', esp: 'lobo', prov: ['Um rosnado curto e seco.'], atq: ['salta com as presas à mostra', 'morde o ar'] },
        { n: 'Sombra Inquieta', g: 'f', tipo: 'espirito', vida: [8, 12], nota: [8, 10], tatica: 'espirito', esp: 'corvo', prov: ['Não era para vocês estarem aqui.'], atq: ['sopra um frio que faz tremer', 'estica dedos de fumaça'] },
      ],
      loot: [['uma faca de caça', 'arma'], ['um casaco forrado', 'armadura'], ['um pingente de pedra lisa', 'amuleto'], ['um cantil de chá forte', 'consumivel'], ['um bilhete dobrado', 'outro'], ['uma chave pequena', 'outro']],
      rumores: ['dizem que {coisa} foi vista perto de {lugar}', 'ouvi que {vilao} anda atrás do grupo por {lugar}', 'um viajante comentou que {perigo} passou por {lugar}', 'alguém deixou {coisa} escondida em {lugar}'],
    },
  };

  // ---------- Geradores de nomes ----------
  const BASE_ESP = { humano: 'humano' };
  function nomePessoa(R, W, g) {
    const s = W.silabas, pre = R.pick(s.pre, 'np'), suf = R.pick(g === 'f' ? s.f : s.m, 'ns_' + g);
    let n = pre + suf;
    n = n.replace(/([aeiou])\1/g, '$1').replace(/(.)\1\1/g, '$1$1');
    return N.cap(n.toLowerCase());
  }
  const TIT_F = /^(dona|tia|velha|irm[ãa]|senhora|madrinha|dama|duquesa|capit[ãa]|doutora|engenheira|madame|baronesa|condessa|professora)$/i;
  const TIT_M = /^(seu|tio|velho|irm[ãa]o|capit[ãa]o|sir|pr[ií]ncipe|padrinho|doutor|dr\.|professor|navegador|zelador|imediato|contramestre|comodoro|bar[ãa]o|duque)$/i;
  const titulosOk = (W, g) => { const l = W.silabas.titulos.filter((t) => g === 'f' ? !TIT_M.test(t) : !TIT_F.test(t)); return l.length ? l : ['Mestre']; };
  /** Nome completo de NPC: com título ou apelido às vezes, de acordo com a espécie. */
  function nomeNpc(R, W, esp, g, usados) {
    for (let t = 0; t < 12; t++) {
      const base = nomePessoa(R, W, g);
      let nome = base;
      const r = R.f();
      if (r < 0.3) nome = R.pick(titulosOk(W, g), 'ntit') + ' ' + base;
      else if (r < 0.5) nome = base + ' ' + R.pick(W.silabas.apelidos, 'nap');
      else if (r < 0.55 && esp !== 'humano') nome = R.pick(titulosOk(W, g), 'ntit') + ' ' + R.pick(W.silabas.apelidos, 'nap');
      if (!usados || !usados.some((u) => N.norm(u) === N.norm(nome))) return nome;
    }
    return nomePessoa(R, W, g) + ' ' + R.pick(W.silabas.apelidos, 'nap');
  }
  function epiteto(R, W) {
    const [sub, g] = R.pick(W.subs, 'sub');
    return (g === 'f' ? 'da ' : 'do ') + sub;
  }
  function nomeLugar(R, W, cena, usados, extra) {
    const tipos = W.lugares[cena] || ['Lugar'];
    for (let t = 0; t < 12; t++) {
      const tipo = R.pick(tipos, 'lt_' + cena);
      const forma = R.f();
      let nome;
      if (forma < 0.55) nome = `${tipo} ${epiteto(R, W)}`;
      else if (forma < 0.8) { const [sub, g] = R.pick(W.subs, 'sub'); const a = R.pick(ADJ, 'adj'); nome = `${tipo} ${g === 'f' ? 'da' : 'do'} ${sub} ${g === 'f' ? a[1] : a[0]}`; }
      else if (extra && extra.length) nome = `${tipo} de ${R.pick(extra, 'nx')}`;
      else nome = `${tipo} de ${nomePessoa(R, W, R.chance(0.5) ? 'f' : 'm')}`;
      if (!usados || !usados.some((u) => N.norm(u) === N.norm(nome))) return nome;
    }
    return `${tipos[0]} ${nomePessoa(R, W, 'm')}`;
  }
  function nomeVilao(R, W, v) { return R.pick(v.nome, 'vnome'); }

  /** Descrição sensorial: devolve {ver, ouvir, cheirar}. */
  function sentidos(R, cena, W) {
    const a = AMB[cena] || AMB.estrada;
    return { ver: R.pick(a.ver, 'ver_' + cena), ouvir: R.pick(a.ouvir, 'ou_' + cena), cheirar: R.pick(a.cheirar, 'ch_' + cena) };
  }
  function pontosDeInteresse(R, cena, n) {
    const a = AMB[cena] || AMB.estrada;
    return R.sample(a.pois, n || 3).map((x) => 'objeto ' && x);
  }
  const mundoDe = (chave) => MUNDOS[chave] || MUNDOS.livre;
  const ESP_TRACOS = {};

  MP.mundos = { MUNDOS, AMB, HORAS, CLIMA_TEMPO, OUTDOOR, ADJ, mundoDe, nomePessoa, nomeNpc, nomeLugar, nomeVilao, epiteto, sentidos, pontosDeInteresse };
})(typeof window !== 'undefined' ? window : globalThis);
