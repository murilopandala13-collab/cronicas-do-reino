// Crônicas do Reino — regras puras de ficha, progressão e itens (atualização 21).
// Sem DOM, sem rede, sem sorteio próprio: o dado chega por parâmetro. Serve no navegador (window.CRRegras) e no Node (testes).
(function (G) {
'use strict';
const NIVEL_MAX = 75, ATRIB_MAX = 30, ATRIB_BASE = 2, NIVEIS_POR_PONTO = 3, CD_INVOCACAO = 12;
const ATRIBUTOS = ['forca', 'agilidade', 'vigor', 'inteligencia', 'percepcao', 'carisma', 'beleza', 'sorte'];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const int = (v, p = 0) => (Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : p);
const semAc = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const nomeItem = (i) => (typeof i === 'string' ? i : (i && i.nome) || '');

// ---------- Atributos e níveis ----------
const limitarAtrib = (v) => clamp(int(v, ATRIB_BASE), 0, ATRIB_MAX);
// Bônus no dado: até 6 vale (valor − 2), como sempre foi; acima disso, +1 a cada 3 pontos. 30 dá +12.
const bonusAtrib = (v) => { const x = limitarAtrib(v); return x <= 6 ? x - ATRIB_BASE : 4 + Math.floor((x - 6) / 3); };
const atribDe = (c) => { const o = {}; for (const k of ATRIBUTOS) o[k] = limitarAtrib((c && c.atrib && c.atrib[k]) ?? ATRIB_BASE); return o; };
const limitarNivel = (n) => clamp(int(n, 1), 1, NIVEL_MAX);
const pontosAtribAte = (nivel) => Math.floor(limitarNivel(nivel) / NIVEIS_POR_PONTO);   // 75 → 25
const pontosAtribGanhos = (de, para) => Math.max(0, pontosAtribAte(para) - pontosAtribAte(de));
/** Sobe de nível (nunca passa de 75) e libera os pontos de atributo pendentes. Devolve o que mudou. */
function subirNivel(c, novoNivel) {
  const de = limitarNivel(c.nivel || 1), para = Math.max(de, limitarNivel(novoNivel));
  const ganhos = pontosAtribGanhos(de, para);
  return { nivel: para, pontosAtr: int(c.pontosAtr) + ganhos, ganhos, subiu: para - de };
}
/** Gasta 1 ponto pendente num atributo. Recusa acima de 30, sem ponto, ou atributo inválido. */
function aplicarPontoAtrib(c, k) {
  if (!ATRIBUTOS.includes(k)) return { ok: false, erro: 'Atributo inválido.' };
  const pend = int(c.pontosAtr);
  if (pend <= 0) return { ok: false, erro: 'Você não tem pontos de atributo para gastar.' };
  const at = atribDe(c);
  if (at[k] >= ATRIB_MAX) return { ok: false, erro: `Esse atributo já está no máximo (${ATRIB_MAX}).` };
  at[k] += 1;
  return { ok: true, atrib: at, pontosAtr: pend - 1, vidaExtra: k === 'vigor' ? 2 : 0, valor: at[k] };
}
/** Uma ficha só pode ser gravada se passar aqui. */
function fichaValida(c) {
  const erros = [];
  const nv = Number(c && c.nivel);
  if (!Number.isInteger(nv) || nv < 1 || nv > NIVEL_MAX) erros.push(`Nível fora de 1 a ${NIVEL_MAX}.`);
  for (const k of ATRIBUTOS) { const v = c && c.atrib ? c.atrib[k] : ATRIB_BASE; if (v === undefined) continue; if (!Number.isInteger(Number(v)) || v < 0 || v > ATRIB_MAX) erros.push(`Atributo ${k} fora de 0 a ${ATRIB_MAX}.`); }
  const pend = Number((c && c.pontosAtr) || 0);
  if (!Number.isInteger(pend) || pend < 0 || pend > pontosAtribAte(Number.isInteger(nv) ? nv : 1)) erros.push('Pontos de atributo pendentes inválidos.');
  return { ok: !erros.length, erros };
}

// ---------- Raças ----------
const RACAS = {
  humano: { id: 'humano', nome: 'Humano', origem: ['Medieval', 'Contemporâneo', 'Fantástico', 'Futurista'], fotoUrl: '/racas/humano.svg',
    vantagens: ['+1 ponto de atributo livre na criação', 'Persuasão +2 e Atletismo +2'], desvantagens: ['Nenhum dom extraordinário'],
    mods: { vida: 0, mana: 0, atrib: {}, hab: { 'Persuasão': 2, 'Atletismo': 2 }, pontoLivre: 1 } },
  elfo: { id: 'elfo', nome: 'Elfo', origem: ['Medieval', 'Fantástico'], fotoUrl: '/racas/elfo.svg',
    vantagens: ['Mana máxima +3', 'Inteligência +1', 'Percepção +3 e Furtividade +2'], desvantagens: ['Vida máxima −1', 'Vigor −1'],
    mods: { vida: -1, mana: 3, atrib: { inteligencia: 1, vigor: -1 }, hab: { 'Percepção': 3, 'Furtividade': 2 } } },
  anao: { id: 'anao', nome: 'Anão', origem: ['Medieval', 'Fantástico'], fotoUrl: '/racas/anao.svg',
    vantagens: ['Vida máxima +3', 'Vigor +1', 'Resistência +3 e Armas pesadas +2', 'Ignora 1 ponto de dano de cada golpe'], desvantagens: ['Mana máxima −1', 'Agilidade −1'],
    mods: { vida: 3, mana: -1, atrib: { vigor: 1, agilidade: -1 }, hab: { 'Resistência': 3, 'Armas pesadas': 2 }, reducaoDano: 1 } },
  meioorc: { id: 'meioorc', nome: 'Meio-orc', origem: ['Medieval', 'Fantástico'], fotoUrl: '/racas/meioorc.svg',
    vantagens: ['Vida máxima +2', 'Força +1', 'Intimidação +3 e Briga +2'], desvantagens: ['Carisma −1', 'Persuasão −2 e Negociação −2 em círculos formais'],
    mods: { vida: 2, mana: 0, atrib: { forca: 1, carisma: -1 }, hab: { 'Intimidação': 3, 'Briga': 2, 'Persuasão': -2, 'Negociação': -2 } } },
  pequenino: { id: 'pequenino', nome: 'Pequenino', origem: ['Medieval', 'Fantástico'], fotoUrl: '/racas/pequenino.svg',
    vantagens: ['Agilidade +1', 'Furtividade +3, Acrobacia +2 e Defesa +2 (esquiva)'], desvantagens: ['Vida máxima −2', 'Força −1', 'Armas pesadas −4 (alcance curto)'],
    mods: { vida: -2, mana: 0, atrib: { agilidade: 1, forca: -1 }, hab: { 'Furtividade': 3, 'Acrobacia': 2, 'Defesa': 2, 'Enganação': 1, 'Armas pesadas': -4 } } },
  fera: { id: 'fera', nome: 'Povo-fera', origem: ['Fantástico', 'Medieval'], fotoUrl: '/racas/fera.svg',
    vantagens: ['Vida máxima +1', 'Percepção +1 (atributo)', 'Sobrevivência +3, Lidar com animais +2 e Atletismo +1'], desvantagens: ['Não veste armadura pesada nem elmo fechado'],
    mods: { vida: 1, mana: 0, atrib: { percepcao: 1 }, hab: { 'Sobrevivência': 3, 'Lidar com animais': 2, 'Percepção': 1, 'Atletismo': 1 }, semArmaduraPesada: true } },
};
const ARMADURA_PESADA = /cota de malha|placas|armadura pesada|armadura completa|coura[cç]a|elmo fechado|exoesqueleto|traje blindado/i;
/** Aplica os modificadores de atributo da raça sem passar do teto. */
function aplicarRaca(atrib, raca) {
  const r = RACAS[raca] || RACAS.humano, at = atribDe({ atrib });
  for (const [k, d] of Object.entries(r.mods.atrib || {})) at[k] = limitarAtrib(at[k] + d);
  return at;
}

// ---------- Itens ----------
const RX = {
  arma: /espada|machado|\barco\b|adaga|punhal|lan[cç]a|ma[cç]a\b|cajado|faca|pistola|rifle|martelo|clava|bast[aã]o|tridente|foice|besta|chicote|katana|sabre|florete|soqueira|manopla|taco|cassetete|alabarda|zarabatana/i,
  armadura: /gib[aã]o|armadura|cota de|escudo|colete|capacete|\belmo\b|manto|coura[cç]a|brigantina|jaqueta|traje|t[uú]nica refor|avental|capa\b|quimono|bra[cç]adeira/i,
  amuleto: /amuleto|\banel\b|colar|talism[aã]|pingente|medalh|rel[ií]quia|s[ií]mbolo sagrado/i,
  cura: /po[cç][aã]o|ervas?|cura|t[oô]nico|bandage[mn]|curativo|ung[uü]ento|rem[eé]dio|primeiros socorros|injetor|ch[aá] /i,
  mana: /mana|ess[eê]ncia|energ[eé]tico|c[eé]lula de energia|incenso/i,
  invocacao: /pergaminho|\bruna|totem|\borbe\b|grim[oó]rio|varinha|\btomo\b|\bselo\b|apito|chifre de|sineta|invoca|drone|holograma|sinalizador|cristal de foco|foco de cristal|frasco de fuma[cç]a|bomba de fuma[cç]a/i,
  instavel: /inst[aá]vel|duvidos|estranh|caseir|vencid|experimental/i,
  usoUnico: /pergaminho|sinalizador|frasco|bomba|selo/i,
};
function categoria(item) {
  if (item && typeof item === 'object' && ['arma', 'armadura', 'amuleto', 'consumivel', 'invocacao', 'geral'].includes(item.cat)) return item.cat;
  const n = nomeItem(item);
  if (RX.invocacao.test(n)) return 'invocacao';
  if (RX.cura.test(n) || RX.mana.test(n) || /elixir/i.test(n)) return 'consumivel';
  if (RX.arma.test(n)) return 'arma';
  if (RX.armadura.test(n)) return 'armadura';
  if (RX.amuleto.test(n)) return 'amuleto';
  return 'geral';
}
const custoInvocacao = (item) => (item && typeof item === 'object' && Number.isFinite(item.pm) ? clamp(int(item.pm), 1, 12) : /grim[oó]rio|\btomo\b|\borbe\b|totem/i.test(nomeItem(item)) ? 4 : 3);
/** Junta itens iguais: [{ nome, qtd, indices, cat }]. */
function agrupar(inventario) {
  const mapa = new Map();
  (inventario || []).forEach((it, i) => { const n = nomeItem(it); if (!n) return; const g = mapa.get(n) || { nome: n, qtd: 0, indices: [], cat: categoria(it) }; g.qtd += 1; g.indices.push(i); mapa.set(n, g); });
  return [...mapa.values()];
}
/** Equipar ou tirar: nunca rola dado e nunca gasta PM. */
function equipItem(c, indice) {
  const it = (c.inventario || [])[indice]; if (!it) return { ok: false, erro: 'Item não encontrado.', rolouDado: false, pmGasto: 0 };
  const cat = categoria(it), nome = nomeItem(it);
  if (!['arma', 'armadura', 'amuleto'].includes(cat)) return { ok: false, erro: 'Esse item não é de equipar.', rolouDado: false, pmGasto: 0 };
  if (cat === 'armadura' && (RACAS[c.raca] || {}).mods && RACAS[c.raca].mods.semArmaduraPesada && ARMADURA_PESADA.test(nome)) return { ok: false, erro: 'O povo-fera não veste armadura pesada.', rolouDado: false, pmGasto: 0 };
  const equip = { ...(c.equip || {}) }, tirando = equip[cat] === nome;
  equip[cat] = tirando ? null : nome;
  return { ok: true, equip, slot: cat, nome, tirando, rolouDado: false, pmGasto: 0 };
}
/** Consumível comum: efeito fixo, sem dado. Só o item marcado como instável usa o dado que vier em opts.d6. */
function useConsumable(c, indice, opts = {}) {
  const inv = c.inventario || [], it = inv[indice]; if (!it) return { ok: false, erro: 'Item não encontrado.', rolouDado: false };
  if (categoria(it) !== 'consumivel') return { ok: false, erro: 'Esse item não é um consumível.', rolouDado: false };
  const nome = nomeItem(it), nv = limitarNivel(c.nivel || 1), instavel = RX.instavel.test(nome) || Boolean(it && it.instavel);
  let valor = 6 + Math.floor(nv / 5), rolouDado = false;
  if (instavel) { const d = clamp(int(opts.d6, 3), 1, 6); valor = d === 1 ? 0 : 2 + d * 2; rolouDado = true; }
  const deMana = RX.mana.test(nome) && !/po[cç][aã]o de cura|cura/i.test(nome);
  const vidaMax = int(c.vidaMax, 1), manaMax = int(c.manaMax, 0), vida0 = int(c.vida), mana0 = int(c.mana ?? manaMax);
  const vida = deMana ? vida0 : Math.min(vidaMax, vida0 + valor), mana = deMana ? Math.min(manaMax, mana0 + valor) : mana0;
  return { ok: true, nome, tipo: deMana ? 'mana' : 'vida', vida, mana, ganho: deMana ? mana - mana0 : vida - vida0, inventario: inv.filter((_, k) => k !== indice), rolouDado, instavel, pmGasto: 0 };
}
/** Item de invocação: exige o d20, gasta PM e tem quatro resultados fixos. */
function useInvocationItem(c, indice, d20, opts = {}) {
  const inv = c.inventario || [], it = inv[indice]; if (!it) return { ok: false, erro: 'Item não encontrado.' };
  if (categoria(it) !== 'invocacao') return { ok: false, erro: 'Esse item não é de invocação.' };
  const dado = int(d20, 0); if (dado < 1 || dado > 20) return { ok: false, erro: 'A invocação exige a rolagem de um d20.' };
  const nome = nomeItem(it), custo = custoInvocacao(it), manaMax = int(c.manaMax, 0), mana0 = int(c.mana ?? manaMax);
  if (mana0 < custo) return { ok: false, erro: `Faltam PM: ${nome} custa ${custo} e você tem ${mana0}.`, custo };
  const mod = bonusAtrib(atribDe(c).inteligencia) + (c.sobrenatural ? 1 : 0), total = dado + mod, cd = int(opts.cd, CD_INVOCACAO);
  const grau = dado === 1 ? 'falha crítica' : dado === 20 ? 'sucesso crítico' : total >= cd ? 'sucesso' : 'falha';
  const base = 5 + Math.floor(limitarNivel(c.nivel || 1) / 4) + Math.max(0, mod);
  const unico = RX.usoUnico.test(nome);
  const r = { ok: true, nome, grau, d20: dado, mod, total, cd, rolouDado: true, custo, pmGasto: custo, potencia: 0, danoProprio: 0, itemPerdido: false };
  if (grau === 'falha crítica') { r.danoProprio = 2; r.itemPerdido = true; }
  else if (grau === 'falha') { r.itemPerdido = false; }
  else if (grau === 'sucesso') { r.potencia = base; r.itemPerdido = unico; }
  else { r.potencia = base * 2; r.pmGasto = Math.ceil(custo / 2); r.itemPerdido = unico; }
  r.mana = Math.max(0, mana0 - r.pmGasto);
  r.vida = Math.max(0, int(c.vida) - r.danoProprio);
  r.inventario = r.itemPerdido ? inv.filter((_, k) => k !== indice) : inv.slice();
  r.sucesso = r.potencia > 0;
  return r;
}

// ---------- Itens iniciais por classe ----------
const MUNDOS = ['medieval', 'contemporaneo', 'fantastico', 'futurista'];
const mundoOk = (m) => (MUNDOS.includes(m) ? m : 'medieval');
// tipo → nome em cada mundo [medieval, contemporâneo, fantástico, futurista]
const ITEM = {
  espada: ['Espada longa', 'Taco reforçado', 'Espada longa', 'Sabre de energia'],
  machado: ['Machado de batalha', 'Machado de bombeiro', 'Machado de batalha', 'Machado de plasma'],
  maca: ['Maça de guerra', 'Cassetete', 'Martelo de guerra', 'Martelo de impacto'],
  adaga: ['Adaga', 'Faca de bolso', 'Adaga', 'Faca monomolecular'],
  curta: ['Espada curta', 'Bastão retrátil', 'Espada curta', 'Bastão de choque'],
  arco: ['Arco curto', 'Arco de caça', 'Arco curto', 'Rifle de precisão'],
  besta: ['Besta de mão', 'Pistola de pressão', 'Besta de mão', 'Pistola de plasma'],
  lanca: ['Lança', 'Bastão de caminhada', 'Lança', 'Lança de pulso'],
  cajado: ['Cajado de viagem', 'Bastão de madeira', 'Cajado entalhado', 'Bastão condutor'],
  punho: ['Soqueira de ferro', 'Soqueira', 'Manopla de couro', 'Manopla de impacto'],
  escudo: ['Escudo de madeira', 'Escudo de acrílico', 'Escudo de madeira', 'Escudo de energia'],
  malha: ['Cota de malha', 'Colete balístico', 'Cota de malha', 'Traje blindado'],
  couro: ['Gibão de couro', 'Jaqueta reforçada', 'Gibão de couro', 'Traje reforçado'],
  manto: ['Manto de viajante', 'Capa de chuva', 'Manto de viajante', 'Capa térmica'],
  amuleto: ['Amuleto de proteção', 'Medalha da sorte', 'Amuleto de proteção', 'Pingente de dados'],
  gazua: ['Ferramentas de ladrão', 'Kit de gazuas', 'Ferramentas de ladrão', 'Decodificador'],
  corda: ['Corda', 'Corda de escalada', 'Corda', 'Cabo de fibra'],
  livro: ['Livro de anotações', 'Caderno de campo', 'Livro de anotações', 'Tablet de dados'],
  instrumento: ['Alaúde', 'Violão', 'Alaúde', 'Sintetizador de bolso'],
  ferramenta: ['Ferramentas de artesão', 'Caixa de ferramentas', 'Ferramentas de artesão', 'Ferramenta multiuso'],
  medico: ['Bandagens', 'Kit de primeiros socorros', 'Bandagens', 'Injetor médico'],
  cura: ['Tônico de ervas', 'Kit de primeiros socorros', 'Poção de cura', 'Injetor médico'],
  mana: ['Elixir de mana', 'Energético', 'Frasco de essência', 'Célula de energia'],
  pergaminho: ['Pergaminho de faíscas', 'Sinalizador', 'Pergaminho de faíscas', 'Drone de bolso'],
  foco: ['Varinha de aprendiz', 'Apito de emergência', 'Foco de cristal', 'Holograma de distração'],
  selo: ['Carta de apresentação', 'Cartão de visitas', 'Carta de apresentação', 'Credencial diplomática'],
  armadilha: ['Armadilha de caça', 'Armadilha de caça', 'Armadilha de caça', 'Mina de atordoamento'],
  lanterna: ['Tocha', 'Lanterna', 'Tocha', 'Lanterna de pulso'],
};
const KIT_CLASSE = {
  guerreiro: { arma: ['espada', 'machado', 'maca'], protecao: ['escudo', 'malha', 'couro'], util: ['corda', 'lanterna', 'medico'] },
  ladino: { arma: ['adaga', 'curta', 'besta'], protecao: ['couro', 'manto'], util: ['gazua', 'corda', 'lanterna'] },
  diplomata: { arma: ['adaga', 'curta', 'cajado'], protecao: ['manto', 'amuleto'], util: ['selo', 'livro', 'instrumento'] },
  erudito: { arma: ['cajado', 'adaga'], protecao: ['manto', 'amuleto'], util: ['livro', 'pergaminho', 'lanterna'] },
  cacador: { arma: ['arco', 'lanca', 'besta'], protecao: ['couro', 'manto'], util: ['armadilha', 'corda', 'medico'] },
  mistico: { arma: ['cajado', 'adaga'], protecao: ['manto', 'amuleto'], util: ['foco', 'pergaminho', 'livro'] },
  barbaro: { arma: ['machado', 'maca', 'punho'], protecao: ['couro', 'escudo'], util: ['corda', 'medico', 'lanterna'] },
  bardo: { arma: ['curta', 'adaga', 'besta'], protecao: ['couro', 'manto'], util: ['instrumento', 'selo', 'foco'] },
  curandeiro: { arma: ['cajado', 'maca'], protecao: ['manto', 'amuleto', 'escudo'], util: ['medico', 'foco', 'livro'] },
  monge: { arma: ['punho', 'cajado', 'lanca'], protecao: ['manto', 'amuleto'], util: ['corda', 'medico', 'livro'] },
  inventor: { arma: ['besta', 'maca', 'adaga'], protecao: ['couro', 'manto'], util: ['ferramenta', 'armadilha', 'lanterna'] },
  aprendiz: { arma: ['curta', 'cajado', 'arco'], protecao: ['couro', 'manto', 'amuleto'], util: ['corda', 'livro', 'lanterna'] },
};
const ROTULO_GRUPO = { arma: 'Arma', protecao: 'Proteção', util: 'Utilidade' };
const nomeDoTipo = (tipo, mundo) => ITEM[tipo][MUNDOS.indexOf(mundoOk(mundo))];
/** Opções de itens iniciais da classe naquele mundo, com o padrão (primeiro de cada grupo). */
function kitDaClasse(arq, mundo) {
  const k = KIT_CLASSE[arq] || KIT_CLASSE.aprendiz, grupos = [], padrao = {};
  for (const g of ['arma', 'protecao', 'util']) { const opcoes = k[g].map((t) => nomeDoTipo(t, mundo)); grupos.push({ id: g, nome: ROTULO_GRUPO[g], opcoes }); padrao[g] = opcoes[0]; }
  return { grupos, padrao, fixos: [nomeDoTipo('cura', mundo), nomeDoTipo('mana', mundo)] };
}
/** Monta a mochila inicial. Escolha fora da lista da classe volta ao padrão. */
function montarKit(arq, mundo, escolha) {
  const k = kitDaClasse(arq, mundo), itens = [], usado = {};
  for (const g of k.grupos) { const e = escolha && g.opcoes.includes(escolha[g.id]) ? escolha[g.id] : k.padrao[g.id]; usado[g.id] = e; itens.push(e); }
  for (const f of k.fixos) if (!itens.includes(f)) itens.push(f);
  const equip = { arma: categoria(usado.arma) === 'arma' ? usado.arma : null, armadura: categoria(usado.protecao) === 'armadura' ? usado.protecao : null, amuleto: categoria(usado.protecao) === 'amuleto' ? usado.protecao : null };
  return { itens, escolha: usado, equip };
}

G.CRRegras = {
  NIVEL_MAX, ATRIB_MAX, ATRIB_BASE, NIVEIS_POR_PONTO, CD_INVOCACAO, ATRIBUTOS, RACAS, KIT_CLASSE, ARMADURA_PESADA,
  limitarAtrib, bonusAtrib, atribDe, limitarNivel, pontosAtribAte, pontosAtribGanhos, subirNivel, aplicarPontoAtrib, fichaValida, aplicarRaca,
  categoria, custoInvocacao, agrupar, equipItem, useConsumable, useInvocationItem, kitDaClasse, montarKit, nomeItem,
};
})(typeof window !== 'undefined' ? window : globalThis);
