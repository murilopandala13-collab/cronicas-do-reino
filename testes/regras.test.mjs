import test from 'node:test';
import assert from 'node:assert/strict';
await import('../publico/proc/regras.js');
const R = globalThis.CRRegras;
const ficha = (o = {}) => ({ nivel: 1, atrib: {}, pontosAtr: 0, vida: 10, vidaMax: 20, mana: 10, manaMax: 14, raca: 'humano', inventario: [], equip: {}, ...o });

test('Teto de atributo em 30', () => {
  assert.equal(R.ATRIB_MAX, 30);
  assert.equal(R.limitarAtrib(47), 30); assert.equal(R.limitarAtrib(-3), 0);
  const c = ficha({ nivel: 75, pontosAtr: 5, atrib: { forca: 29 } });
  const a = R.aplicarPontoAtrib(c, 'forca'); assert.equal(a.ok, true); assert.equal(a.atrib.forca, 30); assert.equal(a.pontosAtr, 4);
  const b = R.aplicarPontoAtrib({ ...c, atrib: a.atrib, pontosAtr: a.pontosAtr }, 'forca'); assert.equal(b.ok, false);
  assert.equal(R.aplicarPontoAtrib(ficha({ pontosAtr: 0 }), 'forca').ok, false);
  assert.equal(R.aplicarPontoAtrib(ficha({ pontosAtr: 1 }), 'voar').ok, false);
  assert.equal(R.aplicarRaca({ forca: 30 }, 'meioorc').forca, 30, 'raça não passa do teto');
  assert.equal(R.fichaValida(ficha({ atrib: { forca: 31 } })).ok, false);
  assert.equal(R.fichaValida(ficha({ atrib: { forca: 30 } })).ok, true);
  assert.equal(R.bonusAtrib(2), 0); assert.equal(R.bonusAtrib(6), 4); assert.equal(R.bonusAtrib(30), 12); assert.equal(R.bonusAtrib(99), 12);
});

test('Nível máximo 75', () => {
  assert.equal(R.NIVEL_MAX, 75);
  assert.equal(R.subirNivel(ficha({ nivel: 74 }), 120).nivel, 75);
  assert.equal(R.subirNivel(ficha({ nivel: 75 }), 76).subiu, 0);
  assert.equal(R.fichaValida(ficha({ nivel: 76 })).ok, false);
  assert.equal(R.fichaValida(ficha({ nivel: 75, pontosAtr: 25 })).ok, true);
});

test('+1 ponto de atributo a cada 3 níveis (25 no total)', () => {
  assert.equal(R.pontosAtribAte(1), 0); assert.equal(R.pontosAtribAte(2), 0); assert.equal(R.pontosAtribAte(3), 1); assert.equal(R.pontosAtribAte(6), 2); assert.equal(R.pontosAtribAte(75), 25);
  let c = ficha(), total = 0;
  for (let n = 2; n <= 75; n++) { const r = R.subirNivel(c, n); assert.equal(r.ganhos, n % 3 === 0 ? 1 : 0, 'nível ' + n); total += r.ganhos; c = { ...c, nivel: r.nivel, pontosAtr: r.pontosAtr }; }
  assert.equal(total, 25); assert.equal(c.pontosAtr, 25);
  assert.equal(R.subirNivel(ficha({ nivel: 2 }), 9).ganhos, 3, 'pulo de vários níveis');
  assert.equal(R.fichaValida(ficha({ nivel: 5, pontosAtr: 2 })).ok, false, 'pontos pendentes além do que o nível permite');
  assert.equal(R.aplicarPontoAtrib(ficha({ nivel: 3, pontosAtr: 1 }), 'vigor').vidaExtra, 2);
});

test('Equipar não rola dado nem gasta PM', () => {
  const c = ficha({ inventario: ['Espada longa', 'Cota de malha', 'Tônico de ervas'] });
  const r = R.equipItem(c, 0);
  assert.equal(r.ok, true); assert.equal(r.rolouDado, false); assert.equal(r.pmGasto, 0); assert.equal(r.equip.arma, 'Espada longa');
  const t = R.equipItem({ ...c, equip: r.equip }, 0); assert.equal(t.tirando, true); assert.equal(t.equip.arma, null);
  assert.equal(R.equipItem(c, 2).ok, false);
  const fera = R.equipItem(ficha({ raca: 'fera', inventario: ['Cota de malha', 'Gibão de couro'] }), 0);
  assert.equal(fera.ok, false); assert.equal(fera.rolouDado, false);
  assert.equal(R.equipItem(ficha({ raca: 'fera', inventario: ['Cota de malha', 'Gibão de couro'] }), 1).ok, true);
});

test('Poção cura direto, sem dado', () => {
  const c = ficha({ inventario: ['Poção de cura', 'Elixir de mana', 'Poção instável'] });
  const r = R.useConsumable(c, 0);
  assert.equal(r.ok, true); assert.equal(r.rolouDado, false); assert.equal(r.vida, 16); assert.equal(r.ganho, 6); assert.equal(r.inventario.length, 2); assert.equal(r.pmGasto, 0);
  assert.deepEqual(R.useConsumable(c, 0), r, 'mesmo resultado sempre');
  const m = R.useConsumable(c, 1); assert.equal(m.tipo, 'mana'); assert.equal(m.mana, 14); assert.equal(m.rolouDado, false);
  const i = R.useConsumable(c, 2, { d6: 5 }); assert.equal(i.rolouDado, true); assert.equal(i.vida, 20);
  assert.equal(R.useConsumable(ficha({ inventario: ['Espada longa'] }), 0).ok, false);
});

test('Invocação exige dado, gasta PM e tem quatro resultados fixos', () => {
  const c = ficha({ inventario: ['Pergaminho de faíscas', 'Varinha de aprendiz'], atrib: { inteligencia: 4 }, mana: 10 });
  assert.equal(R.categoria('Pergaminho de faíscas'), 'invocacao');
  assert.equal(R.useInvocationItem(c, 0).ok, false, 'sem d20 não há invocação');
  const cf = R.useInvocationItem(c, 1, 1);
  assert.equal(cf.grau, 'falha crítica'); assert.equal(cf.mana, 7); assert.equal(cf.danoProprio, 2); assert.equal(cf.itemPerdido, true); assert.equal(cf.potencia, 0);
  const f = R.useInvocationItem(c, 1, 5);
  assert.equal(f.grau, 'falha'); assert.equal(f.mana, 7); assert.equal(f.potencia, 0); assert.equal(f.inventario.length, 2);
  const s = R.useInvocationItem(c, 1, 12);
  assert.equal(s.grau, 'sucesso'); assert.equal(s.rolouDado, true); assert.equal(s.pmGasto, 3); assert.equal(s.mana, 7); assert.ok(s.potencia > 0); assert.equal(s.itemPerdido, false);
  const k = R.useInvocationItem(c, 1, 20);
  assert.equal(k.grau, 'sucesso crítico'); assert.equal(k.potencia, s.potencia * 2); assert.equal(k.pmGasto, 2);
  assert.equal(R.useInvocationItem(c, 0, 15).itemPerdido, true, 'pergaminho é de uso único');
  const sem = R.useInvocationItem({ ...c, mana: 1 }, 1, 15); assert.equal(sem.ok, false); assert.match(sem.erro, /PM/);
  assert.deepEqual(R.useInvocationItem(c, 1, 12), s, 'determinístico');
});

test('Itens iniciais por classe: padrão automático e troca', () => {
  const classes = ['guerreiro', 'ladino', 'diplomata', 'erudito', 'cacador', 'mistico', 'barbaro', 'bardo', 'curandeiro', 'monge', 'inventor', 'aprendiz'];
  assert.deepEqual(Object.keys(R.KIT_CLASSE).sort(), classes.slice().sort());
  const g = R.kitDaClasse('guerreiro', 'medieval');
  assert.equal(g.padrao.arma, 'Espada longa'); assert.equal(g.padrao.protecao, 'Escudo de madeira');
  assert.equal(R.kitDaClasse('ladino', 'medieval').padrao.arma, 'Adaga'); assert.equal(R.kitDaClasse('ladino', 'medieval').padrao.util, 'Ferramentas de ladrão');
  const padrao = R.montarKit('guerreiro', 'medieval');
  assert.ok(padrao.itens.includes('Espada longa') && padrao.itens.includes('Escudo de madeira') && padrao.itens.includes('Tônico de ervas'));
  const troca = R.montarKit('guerreiro', 'medieval', { arma: 'Machado de batalha', protecao: 'Cota de malha' });
  assert.ok(troca.itens.includes('Machado de batalha') && !troca.itens.includes('Espada longa')); assert.equal(troca.equip.arma, 'Machado de batalha'); assert.equal(troca.equip.armadura, 'Cota de malha');
  assert.ok(R.montarKit('guerreiro', 'medieval', { arma: 'Canhão orbital' }).itens.includes('Espada longa'), 'escolha fora da lista volta ao padrão');
  for (const c of classes) for (const m of ['medieval', 'contemporaneo', 'fantastico', 'futurista']) { const k = R.kitDaClasse(c, m); for (const gr of k.grupos) { assert.ok(gr.opcoes.length >= 2, c + ' ' + gr.id); assert.equal(new Set(gr.opcoes).size, gr.opcoes.length); } assert.equal(R.categoria(k.padrao.arma), 'arma', c + ' ' + m + ' ' + k.padrao.arma); assert.ok(['armadura', 'amuleto'].includes(R.categoria(k.padrao.protecao)), c + ' ' + m + ' ' + k.padrao.protecao); assert.equal(R.categoria(k.fixos[0]), 'consumivel', k.fixos[0]); }
});

test('Catálogo de raças completo', () => {
  for (const id of ['humano', 'elfo', 'anao', 'meioorc', 'pequenino', 'fera']) { const r = R.RACAS[id]; assert.equal(r.id, id); assert.ok(r.nome && r.vantagens.length && r.desvantagens.length && r.fotoUrl && r.origem.length); }
  assert.ok(R.RACAS.elfo.mods.vida < 0 && R.RACAS.elfo.mods.mana > 0);
  assert.ok(R.RACAS.pequenino.mods.hab['Armas pesadas'] < 0);
  assert.equal(R.aplicarRaca({}, 'anao').vigor, 3);
});

test('Raridade: cinco níveis, multiplicadores e cores', () => {
  assert.deepEqual(R.ORDEM_RARIDADE, ['comum', 'incomum', 'raro', 'epico', 'lendario']);
  assert.equal(R.raridade('Espada longa'), 'comum');
  assert.equal(R.raridade('Espada longa (rara)'), 'raro');
  assert.equal(R.raridade('Machado épico do norte'), 'epico');
  assert.equal(R.raridade({ nome: 'Adaga', raridade: 'lendario' }), 'lendario');
  assert.equal(R.raridade('Caravela de brinquedo'), 'comum');
  const danos = R.ORDEM_RARIDADE.map((id) => R.efeitoItem({ nome: 'Espada longa', raridade: id }).dano);
  assert.deepEqual(danos, [2, 3, 3, 4, 5]);
  assert.equal(R.efeitoItem('Espada longa').teste, 1, 'comum mantém o bônus de sempre');
  assert.equal(R.efeitoItem({ nome: 'Cota de malha', raridade: 'lendario' }).reducao, 3);
  assert.equal(R.efeitoItem('Cota de malha').reducao, 1);
  const cores = R.ORDEM_RARIDADE.map((id) => R.RARIDADES[id].cor); assert.equal(new Set(cores).size, 5);
  const c = { nivel: 1, vida: 1, vidaMax: 40, mana: 10, manaMax: 14, inventario: ['Poção de cura', { nome: 'Poção de cura', raridade: 'epico' }] };
  assert.equal(R.useConsumable(c, 0).ganho, 6); assert.equal(R.useConsumable(c, 1).ganho, 12); assert.equal(R.useConsumable(c, 1).rolouDado, false);
  const inv = { nivel: 1, vida: 10, vidaMax: 20, mana: 10, manaMax: 14, atrib: {}, inventario: ['Varinha de aprendiz', { nome: 'Varinha de aprendiz', raridade: 'lendario' }] };
  assert.ok(R.useInvocationItem(inv, 1, 15).potencia > R.useInvocationItem(inv, 0, 15).potencia);
  assert.equal(R.sortearRaridade(1, 1), 'comum'); assert.equal(R.sortearRaridade(100, 1), 'epico'); assert.equal(R.sortearRaridade(100, 40), 'lendario'); assert.equal(R.sortearRaridade(75, 1), 'incomum');
  assert.equal(R.sortearRaridade(50, 20), R.sortearRaridade(50, 20));
});

test('Arte dedicada por item', () => {
  const tipos = new Set();
  for (const cl of Object.keys(R.KIT_CLASSE)) for (const m of ['medieval', 'contemporaneo', 'fantastico', 'futurista']) { const k = R.kitDaClasse(cl, m); for (const it of [...k.grupos.flatMap((g) => g.opcoes), ...k.fixos]) { const t = R.tipoArte(it); assert.notEqual(t, 'generico', it + ' sem arte'); tipos.add(t); const svg = R.arteItem(it); assert.match(svg, /^<svg class="arte-item rar-comum"/); assert.ok(!/NaN|undefined|\.500/.test(svg), it); } }
  assert.ok(tipos.size >= 18, 'tipos de arte: ' + tipos.size);
  assert.match(R.arteItem({ nome: 'Espada longa', raridade: 'lendario' }), /rar-lendario/);
  assert.match(R.arteItem({ nome: 'Espada longa', raridade: 'lendario' }), /#f0a20b/);
  assert.equal(R.tipoArte('Pedra esquisita'), 'generico');
});

test('v29.2: comando de desistir da vida é reconhecido, e frases comuns não', () => {
  for (const t of ['me mato', 'Eu tiro minha própria vida', 'desisto de viver', 'Desisto da vida.', 'cometo suicídio', 'vou me matar', 'quero morrer']) assert.equal(R.ehDesistencia(t), true, t);
  for (const t of ['mato o goblin', 'é uma missão suicida, mas vou', 'desisto da luta e fujo', 'tiro a vida do bandido', 'pergunto se ele quer morrer', 'me mato de rir? não, ataco']) assert.equal(R.ehDesistencia(t), t.startsWith('me mato'), t);
});

test('v29.2: voltar sozinho custa metade do nível', () => {
  const caido = ficha({ nivel: 9, vida: 0, vidaMax: 30, manaMax: 26, condicoes: ['ferido', 'caído'] });
  const r = R.reviverComPerda(caido);
  assert.equal(r.ok, true); assert.equal(r.nivel, 4); assert.equal(r.perdidos, 5); assert.equal(r.vidaMax, 20); assert.equal(r.vida, 10); assert.equal(r.manaMax, 16);
  assert.deepEqual(r.condicoes, ['ferido']);
  const n1 = R.reviverComPerda(ficha({ nivel: 1, vida: 0, condicoes: ['caído'] })); assert.equal(n1.nivel, 1); assert.equal(n1.perdidos, 0); assert.equal(n1.vidaMax, 20);
  assert.equal(R.reviverComPerda(ficha({ nivel: 5 })).ok, false, 'quem está de pé não revive');
});

test('v29.2: aliado só revive com item de ressurreição, e o item é gasto', () => {
  const alvo = ficha({ vida: 0, vidaMax: 21, condicoes: ['caído'] });
  assert.equal(R.reviverPorAliado(ficha({ inventario: ['Poção de cura'] }), alvo).ok, false);
  const r = R.reviverPorAliado(ficha({ inventario: ['Corda', R.ITEM_RESSURREICAO, 'Tocha'] }), alvo);
  assert.equal(r.ok, true); assert.deepEqual(r.inventario, ['Corda', 'Tocha']); assert.equal(r.vida, 11); assert.deepEqual(r.condicoes, []);
  assert.equal(R.reviverPorAliado(ficha({ inventario: [R.ITEM_RESSURREICAO], condicoes: ['caído'] }), alvo).ok, false, 'caído não revive caído');
  assert.equal(R.reviverPorAliado(ficha({ inventario: [R.ITEM_RESSURREICAO] }), ficha()).ok, false, 'alvo de pé');
  assert.equal(R.ehRessurreicao({ nome: 'Pena de Fênix', cat: 'geral' }), true); assert.equal(R.ehRessurreicao('Poção de cura'), false);
});

test('v30: voltar ao nível 1 usa a foto da criação', () => {
  const novo = ficha({ vidaMax: 22, manaMax: 14, atrib: { forca: 4 }, hab: { Briga: 8 } });
  const inicio = R.fotoInicio(novo);
  const alto = { ...novo, inicio, nivel: 40, xp: 9999, vidaMax: 100, manaMax: 92, atrib: Object.fromEntries(R.ATRIBUTOS.map((k) => [k, 30])), hab: { Briga: 40 }, pontos: 6, pontosAtr: 3, divino: true };
  const v = R.voltarAoInicio(alto);
  assert.equal(v.nivel, 1); assert.equal(v.xp, 0); assert.equal(v.vidaMax, 22); assert.equal(v.vida, 22); assert.equal(v.manaMax, 14);
  assert.deepEqual(v.atrib, { forca: 4 }); assert.deepEqual(v.hab, { Briga: 8 }); assert.equal(v.divino, false); assert.equal(v.pontosAtr, 0);
  const semFoto = R.voltarAoInicio(ficha({ nivel: 10, vidaMax: 40, manaMax: 30 }));
  assert.equal(semFoto.vidaMax, 22); assert.equal(semFoto.manaMax, 12); assert.equal(semFoto.nivel, 1);
});

test('v30: o mesmo passo reescrito conta como parado; passo novo, não', () => {
  assert.equal(R.mesmoPasso('Convencer a faroleira Ysolde a abrir o farol', 'Convencer Ysolde, a faroleira, a abrir a porta do farol'), true);
  assert.equal(R.mesmoPasso('Convencer a faroleira Ysolde a abrir o farol', 'Encontrar o agiota Krel na taverna do cais'), false);
  assert.equal(R.mesmoPasso('', ''), true);
});
