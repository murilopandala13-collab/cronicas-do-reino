import test from 'node:test';
import assert from 'node:assert/strict';
import '../publico/proc/cenario-vivo.js';
const C = globalThis.CRCenario;

test('cenário: cada tela tem o seu contexto', () => {
  assert.equal(C.contextoDe({ jogo: true, lobby: true, aba: 'mesas' }), 'mesa');
  assert.equal(C.contextoDe({ criar: true }), 'armario');
  assert.equal(C.contextoDe({ lobby: true, aba: 'mesas' }), 'aventura');
  assert.equal(C.contextoDe({ lobby: true, aba: 'novo' }), 'aventura');
  assert.equal(C.contextoDe({ lobby: true, aba: 'perfil' }), 'base');
  assert.equal(C.contextoDe({}), 'base');
});

test('cenário: reduzido e estático custam menos que ligado', () => {
  const l = C.limites('ligado', 1366), r = C.limites('reduzido', 1366), e = C.limites('estatico', 1366);
  assert.equal(l.fps, 30); assert.equal(r.fps, 10); assert.equal(e.fps, 0);
  assert.ok(r.estrelas < l.estrelas && r.borboletas < l.borboletas && r.aventureiros <= l.aventureiros);
  assert.ok(r.escala <= l.escala);
});

test('cenário: tela pequena recebe metade das figuras', () => {
  const g = C.limites('ligado', 1366), p = C.limites('ligado', 390);
  assert.ok(p.estrelas <= g.estrelas / 2 + 1 && p.borboletas <= g.borboletas / 2 + 1 && p.particulas <= g.particulas / 2 + 1);
  assert.ok(p.aventureiros >= 1);
});

test('cenário: quem pede menos movimento começa no estático, e a escolha feita no jogo vale', () => {
  assert.equal(C.modoValido(null, true), 'estatico');
  assert.equal(C.modoValido(null, false), 'ligado');
  assert.equal(C.modoValido('reduzido', true), 'reduzido');
  assert.equal(C.modoValido('qualquer', false), 'ligado');
});

test('cenário: bioma desconhecido cai num fundo que existe', () => {
  for (const c of ['taverna', 'vila', 'submarino', 'espaco', 'castelo', '', undefined, 'coisa nova']) assert.ok(C.BIOMAS[C.biomaDe(c)]);
  assert.equal(C.biomaDe('submarino'), 'submarino');
});
