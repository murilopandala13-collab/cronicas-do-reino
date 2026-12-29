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
  (inventario || []).forEach((it, i) => { const n = nomeItem(it); if (!n) return; const rr = raridade(it), ch = n + '|' + rr, g = mapa.get(ch) || { nome: n, qtd: 0, indices: [], cat: categoria(it), raridade: rr }; g.qtd += 1; g.indices.push(i); mapa.set(ch, g); });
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
  let valor = Math.round((6 + Math.floor(nv / 5)) * RARIDADES[raridade(it)].mult), rolouDado = false;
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
  const base = Math.round((5 + Math.floor(limitarNivel(c.nivel || 1) / 4) + Math.max(0, mod)) * RARIDADES[raridade(it)].mult);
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

// ---------- Raridade e arte dos itens (atualização 22) ----------
const RARIDADES = {
  comum: { id: 'comum', nome: 'Comum', mult: 1, bonus: 0, cor: '#9aa0a6' },
  incomum: { id: 'incomum', nome: 'Incomum', mult: 1.25, bonus: 1, cor: '#3fae5a' },
  raro: { id: 'raro', nome: 'Raro', mult: 1.5, bonus: 2, cor: '#3b82f6' },
  epico: { id: 'epico', nome: 'Épico', mult: 2, bonus: 3, cor: '#9b5de5' },
  lendario: { id: 'lendario', nome: 'Lendário', mult: 2.5, bonus: 4, cor: '#f0a20b' },
};
const ORDEM_RARIDADE = ['comum', 'incomum', 'raro', 'epico', 'lendario'];
const RX_RARIDADE = [[/lend[aá]ri[oa]/i, 'lendario'], [/[eé]pic[oa]/i, 'epico'], [/(^|[^a-zà-ú])rar[oa]([^a-zà-ú]|$)/i, 'raro'], [/incomum/i, 'incomum']];
/** Raridade do item: campo "raridade" ou a palavra no nome ("Espada longa (rara)"). */
function raridade(item) {
  if (item && typeof item === 'object' && RARIDADES[item.raridade]) return item.raridade;
  const n = nomeItem(item);
  for (const [re, id] of RX_RARIDADE) if (re.test(n)) return id;
  return 'comum';
}
/** O que o item faz, já com a raridade aplicada. Comum mantém os valores de sempre. */
function efeitoItem(item) {
  const cat = categoria(item), r = RARIDADES[raridade(item)];
  const e = { cat, raridade: r.id, nomeRaridade: r.nome, cor: r.cor, mult: r.mult, dano: 0, teste: 0, reducao: 0, potencia: r.mult };
  if (cat === 'arma') { e.dano = Math.round(2 * r.mult); e.teste = 1 + Math.floor(r.bonus / 2); }
  else if (cat === 'armadura') { e.reducao = Math.round(1 * r.mult); e.teste = 1 + Math.floor(r.bonus / 2); }
  else if (cat === 'amuleto') { e.teste = 1 + Math.floor(r.bonus / 2); }
  e.descricao = cat === 'arma' ? `+${e.teste} em ataques e +${e.dano} de dano` : cat === 'armadura' ? `reduz em ${e.reducao} todo dano recebido e +${e.teste} em Defesa` : cat === 'amuleto' ? `+${e.teste} em testes sociais, arcanos e de saber` : cat === 'consumivel' ? `efeito ×${r.mult}` : cat === 'invocacao' ? `potência ×${r.mult}` : '';
  return e;
}
/** Raridade de um achado: d100 (1 a 100) e o nível. Mesmo dado e nível dão sempre a mesma raridade. */
function sortearRaridade(d100, nivel) {
  const d = clamp(int(d100, 1), 1, 100), nv = limitarNivel(nivel);
  const lend = nv >= 30 ? 2 : nv >= 15 ? 1 : 0, epi = lend + (nv >= 20 ? 5 : nv >= 8 ? 3 : 1), raro = epi + (nv >= 10 ? 12 : 7), inc = raro + 22;
  return d > 100 - lend ? 'lendario' : d > 100 - epi ? 'epico' : d > 100 - raro ? 'raro' : d > 100 - inc ? 'incomum' : 'comum';
}
const comRaridade = (item, id) => ({ ...(typeof item === 'object' && item ? item : { nome: nomeItem(item) }), raridade: RARIDADES[id] ? id : 'comum' });
// Desenho de cada tipo de item (32×32, traço). A moldura leva a cor da raridade.
const ARTE = {
  espada: '<path d="M22 4l6 0 0 6L13 25l-6-6z"/><path d="M6 20l6 6M4 28l5-5"/>',
  machado: '<path d="M9 27L23 7"/><path d="M17 6c5-2 9 1 10 6-4 0-7-1-9-3z"/><path d="M17 6c-1 3 0 6 2 8"/>',
  maca: '<path d="M7 27l12-14"/><circle cx="21.5" cy="10.5" r="5.5"/><path d="M21.5 3v2.5M28 10.5h-2.5M27 6l-2 1.7M16 6l2 1.7"/>',
  adaga: '<path d="M24 5l3 0 0 3L14 21l-3-3z"/><path d="M9 17l6 6M6 26l5-5"/>',
  arco: '<path d="M8 4c12 2 18 12 16 24"/><path d="M8 4l16 24"/><path d="M5 27l14-14M19 13l-1 5M19 13l-5 1"/>',
  besta: '<path d="M5 12c7-6 15-6 22 0"/><path d="M16 8v20M5 12l11 4 11-4"/><path d="M13 26h6"/>',
  lanca: '<path d="M5 27L22 10"/><path d="M27 5l-2 8-6-6z"/>',
  cajado: '<path d="M10 28L20 9"/><circle cx="22" cy="7" r="3.5"/><path d="M14 20l3 1"/>',
  punho: '<path d="M8 14c0-3 4-3 4 0V9c0-3 4-3 4 0v-1c0-3 4-3 4 0v2c0-3 4-3 4 0v9c0 6-4 9-9 9s-7-4-7-9z"/>',
  pistola: '<path d="M4 10h20v6H13l-2 4H7l1-4H4z"/><path d="M24 12h4M13 16c0 3 3 3 4 0"/>',
  escudo: '<path d="M16 4l11 4v8c0 7-5 10.500-11 12.500C10 26.500 5 23 5 16V8z"/><path d="M16 9v15M9.500 13h13"/>',
  armadura: '<path d="M11 5l5 3 5-3 6 4-3 6v12H8V15L5 9z"/><path d="M12 15h8M12 20h8"/>',
  manto: '<path d="M12 5c2 2 6 2 8 0l6 22H6z"/><path d="M16 7v20"/>',
  amuleto: '<path d="M9 4l7 9 7-9"/><circle cx="16" cy="20" r="7"/><circle cx="16" cy="20" r="2.500"/>',
  pocao: '<path d="M12 4h8M13 4v7l-6 11a4 4 0 0 0 3.500 6h11a4 4 0 0 0 3.500-6l-6-11V4"/><path d="M9.500 19h13"/>',
  frasco: '<path d="M13 4h6v6l5 6v9a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3v-9l5-6z"/><path d="M8 19h16M14 23l1 2M19 22l-1 3"/>',
  pergaminho: '<path d="M8 6h15a3 3 0 0 1 3 3v2h-5"/><path d="M8 6a3 3 0 0 0-3 3v14a3 3 0 0 0 3 3h13V9"/><path d="M10 13h7M10 17h7M10 21h5"/>',
  varinha: '<path d="M6 26L20 12"/><path d="M24 4l1.200 3.800L29 9l-3.800 1.200L24 14l-1.200-3.800L19 9l3.800-1.200z"/>',
  livro: '<path d="M5 7h9a2 2 0 0 1 2 2v17a2 2 0 0 0-2-2H5zM27 7h-9a2 2 0 0 0-2 2v17a2 2 0 0 1 2-2h9z"/>',
  corda: '<path d="M10 6c8-2 14 4 12 10s-12 4-10-2 8-2 6 4-6 8-10 10"/>',
  ferramenta: '<path d="M20 5a6 6 0 0 0-5 9L5 24l3 3 10-10a6 6 0 0 0 9-5l-4 2-3-3z"/>',
  instrumento: '<path d="M21 5l6 6-3 3-2-2-6 6a6 6 0 1 1-4-4l6-6-2-2z"/><circle cx="11.500" cy="20.500" r="1.500"/>',
  tocha: '<path d="M13 15h6l-2 13h-2z"/><path d="M16 3c4 4 5 7 3 10h-6c-2-3-1-5 1-7 0 2 1 3 2 3 0-2 0-4 0-6z"/>',
  generico: '<path d="M5 11l11-6 11 6v10l-11 6-11-6z"/><path d="M5 11l11 6 11-6M16 17v10"/>',
};
const RX_ARTE = [[/espada|sabre|katana|florete|taco/i, 'espada'], [/machado|alabarda|foice/i, 'machado'], [/ma[cç]a\b|martelo|clava|cassetete/i, 'maca'], [/adaga|punhal|faca/i, 'adaga'], [/\barco\b|rifle|zarabatana/i, 'arco'], [/besta/i, 'besta'], [/pistola/i, 'pistola'], [/lan[cç]a|tridente/i, 'lanca'], [/cajado|bast[aã]o/i, 'cajado'], [/soqueira|manopla/i, 'punho'], [/escudo/i, 'escudo'], [/manto|capa\b|quimono/i, 'manto'], [/gib[aã]o|armadura|cota|colete|capacete|elmo|coura[cç]a|jaqueta|traje/i, 'armadura'], [/amuleto|anel|colar|talism|pingente|medalh|rel[ií]quia/i, 'amuleto'], [/mana|ess[eê]ncia|energ[eé]tico|c[eé]lula|elixir/i, 'frasco'], [/po[cç][aã]o|t[oô]nico|ervas?|bandage|curativo|ung[uü]ento|rem[eé]dio|socorros|injetor/i, 'pocao'], [/pergaminho|selo|carta|credencial|cart[aã]o|mapa/i, 'pergaminho'], [/varinha|foco|orbe|totem|runa|apito|sineta|sinalizador|drone|holograma/i, 'varinha'], [/livro|grim[oó]rio|tomo|caderno|tablet/i, 'livro'], [/corda|cabo/i, 'corda'], [/ferramenta|gazua|decodificador|armadilha|mina/i, 'ferramenta'], [/ala[uú]de|viol[aã]o|flauta|sintetizador|tambor/i, 'instrumento'], [/tocha|lanterna/i, 'tocha']];
const tipoArte = (item) => { const n = nomeItem(item); return (RX_ARTE.find(([re]) => re.test(n)) || [])[1] || 'generico'; };
/** SVG do item, com a moldura na cor da raridade. */
function arteItem(item, tam = 32) {
  const r = RARIDADES[raridade(item)], t = tipoArte(item), brilho = r.id === 'lendario' || r.id === 'epico';
  return `<svg class="arte-item rar-${r.id}" data-arte="${t}" viewBox="0 0 32 32" width="${tam}" height="${tam}" aria-hidden="true"><rect x="1" y="1" width="30" height="30" rx="7" fill="${r.cor}" fill-opacity="${brilho ? 0.26 : 0.14}" stroke="${r.cor}" stroke-width="${r.id === 'comum' ? 1.2 : 2}"/><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" transform="translate(3.2 3.2) scale(.8)">${ARTE[t].replace(/(\d)\.500/g, '$1.5').replace(/\.(\d)00/g, '.$1')}</g></svg>`;
}

// ----- v29.2: morte, desistência e volta -----
const ITEM_RESSURREICAO = 'Pena de fênix';
const semAcento = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const RX_DESISTIR = /\b(me mato\b|(vou|quero|decido|resolvo|tento) me matar\b|me suicid|comet(o|er) suicidio|^suicidio\b|(tiro|tirar|tirando|acabo com|acabar com|dou fim a|dar fim a|ponho fim a|por fim a) (a )?minha (propria )?vida|desist(o|ir|indo) (de viver|da vida|da minha vida)|quero morrer\b|me deixo morrer|me entrego a morte|aceito a morte|me jogo (no|do|ao) abismo)/;
/** O texto é um comando de desistir da vida do personagem? */
function ehDesistencia(texto) { return RX_DESISTIR.test(semAcento(texto).replace(/\s+/g, ' ').trim()); }
const RX_RESSURREICAO = /pena de fenix|ressurrei|ressuscit|sopro da vida|lagrima de fenix/;
function ehRessurreicao(item) { return RX_RESSURREICAO.test(semAcento(nomeItem(item))); }
function indiceRessurreicao(inv) { return (inv || []).findIndex(ehRessurreicao); }
const estaCaido = (c) => Boolean(c) && (c.condicoes || []).includes('caído');
/** Voltar por conta própria: custa metade do nível (arredonda para baixo, mínimo 1). */
function reviverComPerda(c) {
  if (!estaCaido(c)) return { ok: false, erro: 'Esse personagem não caiu.' };
  const antes = limitarNivel(c.nivel || 1), nivel = Math.max(1, Math.floor(antes / 2)), perdidos = antes - nivel;
  const vidaMax = Math.max(6, (c.vidaMax || 6) - 2 * perdidos), manaMax = Math.max(4, (c.manaMax || 4) - 2 * perdidos);
  return { ok: true, nivel, perdidos, vidaMax, vida: Math.ceil(vidaMax / 2), manaMax, mana: Math.min(manaMax, Math.ceil(manaMax / 2)), condicoes: (c.condicoes || []).filter((x) => x !== 'caído'), aguarda: false };
}
/** Um aliado gasta um item de ressurreição da própria bolsa para levantar o caído. Sem dado. */
function reviverPorAliado(aliado, alvo) {
  if (!estaCaido(alvo)) return { ok: false, erro: 'Esse personagem não caiu.' };
  if (estaCaido(aliado)) return { ok: false, erro: 'Você também caiu.' };
  const i = indiceRessurreicao(aliado?.inventario);
  if (i < 0) return { ok: false, erro: 'Você precisa de uma ' + ITEM_RESSURREICAO + ' na bolsa.' };
  return { ok: true, item: nomeItem(aliado.inventario[i]), inventario: aliado.inventario.filter((_, k) => k !== i), vida: Math.max(1, Math.ceil((alvo.vidaMax || 2) / 2)), condicoes: (alvo.condicoes || []).filter((x) => x !== 'caído'), aguarda: false };
}

// ----- v30: ficha inicial (para voltar ao nível 1) e ritmo da história -----
const copia = (o) => JSON.parse(JSON.stringify(o || {}));
function fotoInicio(c) { return { vidaMax: int(c.vidaMax) || 6, manaMax: int(c.manaMax) || 4, atrib: copia(c.atrib), hab: copia(c.hab) }; }
/** Ficha de volta ao nível 1: usa a foto tirada na criação; sem foto, desconta o que os níveis deram. */
function voltarAoInicio(c) {
  const i = c.inicio || null, nv = limitarNivel(c.nivel || 1);
  const vidaMax = i ? i.vidaMax : Math.max(6, int(c.vidaMax) - 2 * (nv - 1)), manaMax = i ? i.manaMax : Math.max(4, int(c.manaMax) - 2 * (nv - 1));
  const base = c.base && c.base.atrib && Object.keys(c.base.atrib).length ? copia(c.base.atrib) : null;
  return { nivel: 1, xp: 0, vidaMax, vida: vidaMax, manaMax, mana: manaMax, atrib: i && Object.keys(i.atrib).length ? copia(i.atrib) : (c.divino && base ? base : copia(c.atrib)), hab: i && Object.keys(i.hab).length ? copia(i.hab) : copia(c.hab), pontos: 0, pontosAtr: 0, prat: {}, divino: false, especializacao: null, condicoes: [] };
}
const palavras = (t) => new Set(semAcento(t).split(/[^a-z0-9]+/).filter((w) => w.length > 3));
/** O passo do objetivo continua o mesmo, ainda que reescrito com outras palavras? */
function mesmoPasso(a, b) { const A = palavras(a), B = palavras(b); if (!A.size || !B.size) return semAcento(a).trim() === semAcento(b).trim(); let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.min(A.size, B.size) >= 0.6; }

G.CRRegras = {
  fotoInicio, voltarAoInicio, mesmoPasso,
  ITEM_RESSURREICAO, ehDesistencia, ehRessurreicao, indiceRessurreicao, estaCaido, reviverComPerda, reviverPorAliado,
  RARIDADES, ORDEM_RARIDADE, raridade, efeitoItem, sortearRaridade, comRaridade, arteItem, tipoArte,
  NIVEL_MAX, ATRIB_MAX, ATRIB_BASE, NIVEIS_POR_PONTO, CD_INVOCACAO, ATRIBUTOS, RACAS, KIT_CLASSE, ARMADURA_PESADA,
  limitarAtrib, bonusAtrib, atribDe, limitarNivel, pontosAtribAte, pontosAtribGanhos, subirNivel, aplicarPontoAtrib, fichaValida, aplicarRaca,
  categoria, custoInvocacao, agrupar, equipItem, useConsumable, useInvocationItem, kitDaClasse, montarKit, nomeItem,
};
})(typeof window !== 'undefined' ? window : globalThis);
