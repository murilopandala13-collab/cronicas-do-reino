import test from 'node:test';
import assert from 'node:assert/strict';
await import('../publico/proc/escolhas.js');
const E = globalThis.CREscolhas;
const WENMUND = 'Digamos 4 moedas e conversamos. Ou então, um favor: vender a chave de ferro negro antes que alguém reclame.';
const TRIO = [
  { texto: 'Aceitar ajudar Wenmund, mas pedir algo em troca.', tipo: 'fala', pericia: 'Negociação', dificuldade: 'media', nota: 6 },
  { texto: 'Recusar com educação e explicar os motivos.', tipo: 'fala', pericia: 'Persuasão', dificuldade: 'simples', nota: 2 },
  { texto: 'Deixar Wenmund e seguir para Ruínas de Brumafria', tipo: 'acao', pericia: 'Sobrevivência', dificuldade: 'media', nota: 5 },
];
const ctx = (o = {}) => ({ fala: WENMUND, npc: { nome: 'Wenmund', relacao: 0 }, narracao: 'O mercador limpa as mãos no avental e espera.', inventario: [], moedas: 10, ...o });
const textos = (l) => l.map((x) => x.texto).join(' | ');

test('Sinais: a fala do mercador rende preço, item e favor', () => {
  const s = E.sinais(WENMUND, ctx());
  assert.equal(s.preco, 4); assert.equal(s.tom, 'comercio'); assert.equal(s.favor, true);
  assert.equal(s.itens[0].nome, 'chave de ferro negro'); assert.equal(s.itens[0].art, 'a'); assert.equal(s.itens[0].verbo, 'vender'); assert.equal(s.itens[0].possui, false);
});

test('(a) Cobrança com item específico gera opções ancoradas no valor e no item', () => {
  const l = E.gerar(ctx());
  assert.ok(l.length >= 2 && l.length <= 4, `2 a 4 opções, vieram ${l.length}`);
  assert.ok(l.some((x) => /4 moedas/.test(x.texto)), textos(l));
  assert.ok(l.some((x) => /chave de ferro negro/.test(x.texto)), textos(l));
  for (const x of l) { assert.ok(x.porque, 'cada opção diz por que usa a perícia'); assert.ok(x.nota >= 1 && x.nota <= 19); }
  const sair = l.find((x) => x.rompe); assert.ok(sair && sair.risco, 'ir embora tem consequência escrita');
});

test('(b) Ter ou não ter o item muda as opções', () => {
  const sem = E.gerar(ctx()), com = E.gerar(ctx({ inventario: ['Chave de ferro negro'] }));
  assert.ok(com.some((x) => /^Oferecer a chave de ferro negro/.test(x.texto)), textos(com));
  assert.ok(!sem.some((x) => /^Oferecer a chave/.test(x.texto)), textos(sem));
  assert.notDeepEqual(sem.map((x) => x.texto), com.map((x) => x.texto));
});

test('(b) Sem moedas suficientes, some a opção de pagar', () => {
  const l = E.gerar(ctx({ moedas: 1 }));
  assert.ok(!l.some((x) => /^Pagar as 4 moedas/.test(x.texto)), textos(l));
  assert.ok(l.some((x) => /só tem 1 moeda/.test(x.texto)), textos(l));
});

test('(c) Reserva sem IA não devolve o trio genérico antigo', () => {
  const r = E.fechar(TRIO, ctx(), { local: true });
  assert.equal(r.rejeitadas.length, 3);
  assert.ok(r.opcoes.length >= 2 && r.opcoes.length <= 4);
  for (const o of r.opcoes) for (const t of TRIO) assert.notEqual(o.texto, t.texto);
  assert.ok(!/pedir algo em troca|Recusar com educação|seguir para Ruínas/.test(textos(r.opcoes)), textos(r.opcoes));
  assert.ok(/4 moedas/.test(textos(r.opcoes)) && /chave de ferro negro/.test(textos(r.opcoes)));
});

test('(d) Opção sem ligação com a cena é recusada', () => {
  const v = E.validar([{ texto: 'Subir no telhado do moinho e procurar ninhos', pericia: 'Acrobacia' }, { texto: 'Pagar as 4 moedas e ouvir', pericia: 'Negociação' }], ctx());
  assert.deepEqual(v.ok.map((x) => x.texto), ['Pagar as 4 moedas e ouvir']);
  assert.equal(v.rejeitadas[0].motivo, 'sem ligação com a cena');
});

test('Validador: repetição e item que o grupo não tem', () => {
  const v = E.validar([
    { texto: 'Pagar as 4 moedas a Wenmund e ouvir', pericia: 'Negociação' },
    { texto: 'Pagar a Wenmund as 4 moedas e ouvir', pericia: 'Persuasão' },
    { texto: 'Entregar a chave de ferro negro a Wenmund', pericia: 'Negociação' },
    { texto: 'Sacar minha espada e exigir a chave', pericia: 'Intimidação' },
  ], ctx());
  assert.deepEqual(v.ok.map((x) => x.texto), ['Pagar as 4 moedas a Wenmund e ouvir']);
  assert.deepEqual(v.rejeitadas.map((x) => x.motivo), ['repete outra opção', 'item que o grupo não tem', 'item que o grupo não tem']);
  const tem = E.validar([{ texto: 'Entregar a chave de ferro negro a Wenmund', pericia: 'Negociação' }], ctx({ inventario: [{ nome: 'Chave de ferro negro' }] }));
  assert.equal(tem.ok.length, 1);
});

test('Sair para um lugar só passa quando o lugar está na cena', () => {
  const fora = E.validar([TRIO[2]], ctx());
  assert.equal(fora.ok.length, 0);
  const dentro = E.validar([TRIO[2]], ctx({ fala: 'A chave abre o portão das Ruínas de Brumafria. São 4 moedas.' }));
  assert.equal(dentro.ok.length, 1);
});

test('Resposta boa da IA é mantida; só é completada quando sobra pouco', () => {
  const ia = [{ texto: 'Pagar as 4 moedas e ouvir Wenmund', pericia: 'Negociação' }, { texto: 'Perguntar de quem era a chave de ferro negro', pericia: 'Intuição' }, { texto: 'Dizer que ninguém vende chave roubada sem motivo', pericia: 'Intimidação' }];
  assert.deepEqual(E.fechar(ia, ctx()).opcoes.map((x) => x.texto), ia.map((x) => x.texto));
  const pobre = E.fechar(TRIO, ctx());
  assert.ok(pobre.opcoes.length >= 2 && pobre.geradas >= 2);
});

test('Ameaça e investigação: opções saem da fala, com 2 a 4 itens', () => {
  const am = E.gerar(ctx({ fala: 'Largue isso agora, ou chamo os guardas e você apodrece na cela!', npc: { nome: 'Capitã Ilda', relacao: -1 } }));
  assert.ok(am.length >= 2 && am.length <= 4);
  assert.ok(am.some((x) => x.pericia === 'Intimidação') && am.some((x) => x.rompe && /guarda/.test(x.risco)), textos(am));
  assert.ok(am.some((x) => /chamo os guardas/.test(x.texto)), textos(am));
  const inv = E.gerar(ctx({ fala: 'Vi alguém cavar atrás do moinho ontem à noite. Sumiu antes do galo cantar.', npc: { nome: 'Tobias' }, moedas: 0 }));
  assert.ok(inv.some((x) => x.pericia === 'Investigação' && /cavar atrás do moinho|Sumiu antes/.test(x.texto)), textos(inv));
  assert.ok(!inv.some((x) => /moedas? na mesa/.test(x.texto)), 'sem moedas não oferece pagar');
});

test('Nota acompanha a relação com o NPC, e a faixa segue a nota', () => {
  const hostil = E.notaDe('media', { npc: { relacao: -2 } }), amigo = E.notaDe('media', { npc: { relacao: 2 } });
  assert.ok(hostil.nota > amigo.nota);
  assert.equal(E.notaDe('simples', { npc: { relacao: -3 } }).dificuldade, 'media');
});

test('Sem fala e em combate o módulo não inventa nada', () => {
  assert.deepEqual(E.gerar({ fala: '' }), []);
  const c = E.fechar(TRIO, ctx({ emCombate: true }));
  assert.equal(c.opcoes.length, 3); assert.equal(c.geradas, 0);
});
