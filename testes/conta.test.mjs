import test from 'node:test';
import assert from 'node:assert/strict';
import '../publico/proc/conta.js';
const C = globalThis.CRConta;
const ids = (p) => C.tags(p).map((t) => t.id);

test('conta nova tem só a tag Aventureiro, e ela é a ativa', () => {
  const p = C.novo();
  assert.deepEqual(ids(p), ['aventureiro']);
  assert.equal(C.tagAtiva(p).nome, 'Aventureiro');
});
test('Explorador de Campanhas: 3 campanhas diferentes, sem contar a mesma duas vezes', () => {
  let p = C.novo(), r;
  for (const m of ['a', 'a', 'b']) { r = C.registrar(p, { tipo: 'sentou', mesa: m, t: 5 }); p = r.perfil; }
  assert.ok(!ids(p).includes('explorador'));
  r = C.registrar(p, { tipo: 'sentou', mesa: 'c', t: 6 });
  assert.deepEqual(r.novas.map((t) => t.id), ['explorador']);
  assert.equal(C.registrar(r.perfil, { tipo: 'sentou', mesa: 'c', t: 7 }).mudou, false);
});
test('concluir uma campanha gera "Herói da Campanha [nome real]" e não repete', () => {
  const r = C.registrar(C.novo(), { tipo: 'concluiu', mesa: 'm1', nome: 'A Coroa de Brumafria', criador: false, t: 9 });
  assert.ok(r.novas.some((t) => t.nome === 'Herói da Campanha A Coroa de Brumafria'));
  assert.ok(ids(r.perfil).includes('explorador'));
  assert.ok(!ids(r.perfil).includes('mestre'));
  assert.equal(C.registrar(r.perfil, { tipo: 'concluiu', mesa: 'm1', nome: 'Outro nome', t: 10 }).mudou, false);
});
test('Mestre da História só para quem abriu a mesa e a levou ao fim', () => {
  let p = C.registrar(C.novo(), { tipo: 'criou', mesa: 'm2', t: 1 }).perfil;
  assert.ok(ids(p).includes('anfitriao'));
  assert.ok(!ids(p).includes('mestre'));
  p = C.registrar(p, { tipo: 'concluiu', mesa: 'm2', nome: 'Mares', criador: true, t: 2 }).perfil;
  assert.ok(ids(p).includes('mestre'));
});
test('tag ativa: só dá para escolher o que foi desbloqueado, e sobrevive a salvar e ler', () => {
  let p = C.registrar(C.novo(), { tipo: 'concluiu', mesa: 'm1', nome: 'Vale', t: 3 }).perfil;
  p = C.escolher(p, 'mestre');
  assert.equal(C.tagAtiva(p).id, 'aventureiro');
  p = C.escolher(p, 'heroi:m1');
  const lido = C.migrar(JSON.parse(JSON.stringify(p)));
  assert.equal(C.tagAtiva(lido).nome, 'Herói da Campanha Vale');
  assert.equal(C.tagAtiva({ tag: 'heroi:apagada' }).id, 'aventureiro');
});
test('entrada estranha não quebra nem injeta marcação', () => {
  const r = C.registrar({ concluiu: 'x', sentou: null }, { tipo: 'concluiu', mesa: 'm<1>', nome: '<b>x</b>', t: 1 });
  assert.equal(r.mudou, false);
  const ok = C.registrar(null, { tipo: 'concluiu', mesa: 'm1', nome: '<b>Reino</b>', t: 1 });
  assert.ok(!/[<>]/.test(C.tags(ok.perfil).map((t) => t.nome).join('')));
  assert.equal(C.bloqueadas(C.novo()).length, 3);
});
test('DIVINO: só com a marca do servidor; sem ela não dá para escolher', () => {
  let p = C.escolher(C.novo(), 'divino');
  assert.equal(C.tagAtiva(p).id, 'aventureiro');
  assert.ok(!ids(p).includes('divino'));
  p = C.escolher({ ...C.novo(), divino: true }, 'divino');
  assert.equal(C.tagAtiva(p).nome, 'DIVINO');
  assert.equal(ids(p)[0], 'divino');
  // a marca precisa ser exatamente true, e some junto com ela
  assert.ok(!ids({ divino: 'true' }).includes('divino'));
  assert.equal(C.tagAtiva({ ...p, divino: false }).id, 'aventureiro');
  assert.equal(C.registrar(p, { tipo: 'sentou', mesa: 'a', t: 1 }).perfil.divino, true);
});
test('preferências da conta: guarda só pares curtos e conhecidos', () => {
  const p = C.migrar({ prefs: { 'cr-txt': 'g', 'cr-estilo': 'noite', outra: 'x', 'cr-ruim': 5, 'cr-longo': 'x'.repeat(41) }, prefsT: 9 });
  assert.deepEqual(p.prefs, { 'cr-txt': 'g', 'cr-estilo': 'noite' });
  assert.equal(p.prefsT, 9);
  assert.equal(C.migrar({}).prefs, undefined);
  assert.deepEqual(C.registrar(p, { tipo: 'sentou', mesa: 'a', t: 1 }).perfil.prefs, p.prefs);
});
test('validação de e-mail', () => {
  assert.ok(C.emailValido('ana@exemplo.com'));
  for (const x of ['ana', 'ana@', '@x.com', 'a b@x.com', 'a@x', '']) assert.equal(C.emailValido(x), false);
});
