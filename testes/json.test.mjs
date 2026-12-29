import test from 'node:test';
import assert from 'node:assert/strict';
import { lerJSONTolerante as L } from '../json-tolerante.mjs';

test('JSON correto passa como está, mesmo com texto em volta', () => {
  assert.deepEqual(L('aqui: {"narracao":"Oi, {mundo}","n":[1,2]} fim'), { narracao: 'Oi, {mundo}', n: [1, 2] });
  assert.deepEqual(L('```json\n{"a":1}\n```'), { a: 1 });
});
test('Conserta vírgula sobrando, chave sem aspas, comentário e quebra de linha crua', () => {
  assert.deepEqual(L('{"a":1,"b":[1,2,],}'), { a: 1, b: [1, 2] });
  assert.deepEqual(L('{narracao: "x", "ok": true, falas: [{npc: "Ana", texto: "oi"},],}'), { narracao: 'x', ok: true, falas: [{ npc: 'Ana', texto: 'oi' }] });
  assert.deepEqual(L('{"a":"linha 1\nlinha 2", // nota\n "b":2}'), { a: 'linha 1\nlinha 2', b: 2 });
  assert.equal(L('{"t":"vírgula, dois: pontos e } chave dentro do texto",}').t, 'vírgula, dois: pontos e } chave dentro do texto');
});
test('Resposta cortada no fim ainda entrega a narração', () => {
  const r = L('{"narracao":"A porta range.","falas":[{"npc":"Ysolde","texto":"Entre."}],"sugestoes":[{"texto":"Entrar","pericia":"Furt');
  assert.equal(r.narracao, 'A porta range.'); assert.equal(r.falas[0].texto, 'Entre.');
  assert.equal(L('{"narracao":"Fim.","resumo":').narracao, 'Fim.');
  assert.equal(L('{"narracao":"Fim.","objetivo":{"principal":"x","atual"').narracao, 'Fim.');
});
test('Sem JSON nenhum continua sendo erro', () => {
  assert.throws(() => L('desculpe, não consegui'));
  assert.throws(() => L(''));
});
