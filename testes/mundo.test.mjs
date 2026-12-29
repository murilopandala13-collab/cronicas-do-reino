import test from 'node:test';
import assert from 'node:assert/strict';
await import('../publico/proc/mundo.js');
const M = globalThis.CRMundo;

function campanha() {
  const st = M.novo({ premissa: 'Uma vila à beira da guerra', mundo: 'medieval' });
  M.registrar(st, { nome: 'João', papel: 'mentor', faccao: 'Guarda', ligados: ['Marta'] });
  M.registrar(st, { nome: 'Marta', papel: 'aliado', ligados: ['João'] });
  M.registrar(st, { nome: 'Barão Odrik', papel: 'antagonista' });
  return st;
}
const ids = (st) => M.finais(st).map((f) => f.id);

test('João morto no Ato I: registro completo e irreversível', () => {
  const st = campanha();
  assert.equal(st.ato, 1);
  const r = M.matar(st, 'João', { causa: 'golpe de espada de Aria', turno: 2, testemunhas: ['Marta', 'o taverneiro'], autor: 'Aria' });
  const j = st.entidades.joao;
  assert.equal(j.status, 'DEAD');
  assert.equal(j.cause_of_death, 'golpe de espada de Aria');
  assert.equal(j.turn_of_death, 2);
  assert.deepEqual(j.witnesses, ['Marta', 'o taverneiro']);
  assert.equal(st.flags.npc_joao_alive, false);
  assert.equal(r.ja, false);
  assert.ok(r.consequencias.some((c) => /Marta/.test(c)), 'a herdeira reage');
  assert.equal(st.flags.faccao_guarda_hostil, true);
  const copia = JSON.stringify(j);
  const r2 = M.matar(st, 'Mestre João', { causa: 'outra coisa', turno: 9 });
  assert.equal(r2.ja, true);
  assert.equal(JSON.stringify(st.entidades.joao), copia);
});

test('João não pode ser revivido por nenhuma entrada', () => {
  let st = campanha();
  M.matar(st, 'João', { causa: 'veneno', turno: 3, autor: 'Aria' });
  const reg = M.registrar(st, { nome: 'Mestre João', papel: 'mentor' });
  assert.equal(reg.recusado, true);
  const fl = M.aplicarFlags(st, { npc_joao_alive: true, ponte_queimada: true });
  assert.deepEqual(fl.recusadas, ['npc_joao_alive']);
  assert.equal(st.flags.ponte_queimada, true);
  st = M.migrar(JSON.parse(JSON.stringify(st)));
  assert.equal(st.entidades.joao.status, 'DEAD');
  assert.equal(st.flags.npc_joao_alive, false);
  // estado adulterado: flag de vivo com ficha DEAD, e ficha VIVO com flag de morto
  const a = JSON.parse(JSON.stringify(st)); a.flags.npc_joao_alive = true;
  assert.equal(M.migrar(a).flags.npc_joao_alive, false);
  const b = JSON.parse(JSON.stringify(st)); b.entidades.joao.status = 'VIVO';
  assert.equal(M.migrar(b).entidades.joao.status, 'DEAD');
  assert.equal(M.vivo(st, 'João'), false);
  assert.equal(M.morto(st, 'joão'), true);
  assert.equal(typeof M.reviver, 'undefined');
});

test('João não reaparece vivo no texto do Mestre', () => {
  const st = campanha();
  M.matar(st, 'João', { causa: 'golpe de espada', turno: 2, autor: 'Aria', testemunhas: ['Marta'] });
  const texto = 'A taverna está em silêncio. João sorri e se aproxima da mesa. — Sentem-se, forasteiros — diz João. O corpo de João ainda está estendido junto ao balcão. Joana limpa as canecas sem olhar para ninguém. Joãozinho corre para a rua.';
  const r = M.filtrar(st, texto);
  assert.ok(!/João sorri/.test(r.texto));
  assert.ok(!/diz João/.test(r.texto));
  assert.ok(/O corpo de João ainda está estendido/.test(r.texto));
  assert.ok(/Joana limpa as canecas/.test(r.texto));
  assert.ok(/Joãozinho corre/.test(r.texto));
  assert.equal(r.cortes.filter((c) => c.motivo === 'morto em cena').length, 2);
  const so = M.filtrar(st, 'João: Não toquem nisso.');
  assert.ok(so.texto.length > 0 && !/Não toquem/.test(so.texto));
});

function ateOFim(st) {
  M.avancar(st, { turno: st.turno + 1 });
  for (let i = 0; i < 4; i++) { M.evento(st, { tipo: 'marco', texto: 'marco ' + i, turno: 8 + i }); M.avancar(st, { turno: 8 + i }); }
  M.avancar(st, { turno: 14 });
  return M.avaliarFinal(st);
}

test('Desvio de final: João morto no Ato I leva a um final alternativo completo', () => {
  const morto = campanha(), vivo = campanha();
  assert.ok(ids(morto).includes('paz_negociada'));
  const r = M.matar(morto, 'João', { causa: 'golpe de espada de Aria', turno: 2, testemunhas: ['Marta'], autor: 'Aria' });
  assert.ok(r.finaisRemovidos.includes('paz_negociada'));
  assert.ok(r.finaisRemovidos.includes('triunfo'));
  assert.ok(!ids(morto).includes('paz_negociada'));
  assert.ok(ids(morto).includes('vinganca') && ids(morto).includes('justica'));
  assert.equal(M.avancar(morto, { turno: 3 }).ato, 2, 'a morte é o incidente que abre o Ato II');
  const fMorto = ateOFim(morto);
  M.evento(vivo, { tipo: 'segredo', texto: 'o plano do barão', turno: 3 });
  const fVivo = ateOFim(vivo);
  assert.equal(morto.ato, 3); assert.equal(vivo.ato, 3);
  assert.equal(fMorto.id, 'vinganca');
  assert.equal(fVivo.id, 'paz_negociada');
  assert.notEqual(fMorto.id, fVivo.id);
  assert.match(fMorto.epilogo, /João/);
  assert.match(fMorto.epilogo, /golpe de espada de Aria/);
  assert.match(fMorto.epilogo, /Marta/);
  assert.ok(fMorto.epilogo.split(/[.!?]\s/).length >= 3);
  assert.equal(morto.final.id, 'vinganca');
  assert.equal(fMorto.projetado, false);
});

test('Desvio de final: João morto no Ato II', () => {
  const st = campanha();
  M.evento(st, { tipo: 'segredo', texto: 'o plano do barão', turno: 4 });
  assert.equal(M.avancar(st, { turno: 5 }).ato, 2);
  const antes = M.avaliarFinal(st);
  assert.equal(antes.projetado, true);
  M.evento(st, { tipo: 'marco', texto: 'a ponte', turno: 9 }); M.evento(st, { tipo: 'marco', texto: 'o selo', turno: 11 });
  M.matar(st, 'João', { causa: 'empurrado da muralha', turno: 12, autor: 'Borin' });
  assert.equal(st.entidades.joao.act_of_death, 2);
  assert.equal(M.avancar(st, { turno: 13 }).ato, 3, 'mentor morto com dois marcos fecha o Ato II');
  const fim = M.avaliarFinal(st);
  assert.equal(fim.id, 'vinganca');
  assert.notEqual(fim.id, antes.id);
  assert.match(fim.epilogo, /empurrado da muralha/);
  assert.ok(!M.finais(st).some((f) => f.id === 'paz_negociada'));
  assert.ok(!/João (diz|sorri)/.test(M.filtrar(st, 'João diz que está tudo bem. A muralha range ao vento.').texto));
});

test('Outros finais por condição lógica', () => {
  const a = campanha();
  M.matar(a, 'Barão Odrik', { causa: 'duelo', turno: 20, autor: 'Aria' });
  assert.equal(M.avaliarFinal(a).id, 'triunfo');
  const b = campanha(); M.evento(b, { tipo: 'traicao', alvo: 'Marta', texto: 'entregaram Marta', turno: 5 });
  assert.equal(M.avaliarFinal(b).id, 'colapso_alianca');
  assert.match(M.avaliarFinal(b).epilogo, /Marta/);
  const c = campanha(); for (const n of ['Um guarda', 'Outro guarda', 'O ferreiro']) M.matar(c, n, { causa: 'briga', turno: 4, autor: 'Aria' });
  assert.equal(M.avaliarFinal(c).id, 'tirano');
});

test('Filtro de anacronismo e de fala de assistente', () => {
  const st = M.novo({ mundo: 'medieval' });
  const r = M.filtrar(st, 'Claro! Beleza, forasteiro. Ok, a caravela chega amanhã, cara. A tipografia fica na praça, tá ligado? Bora ver. Como posso ajudar você hoje?');
  assert.ok(!/\bOk\b|Beleza|, cara|tá ligado|Bora|Claro!|Como posso ajudar/i.test(r.texto), r.texto);
  assert.match(r.texto, /caravela/); assert.match(r.texto, /tipografia/);
  assert.ok(r.cortes.some((c) => c.motivo === 'anacronismo'));
  const m = M.novo({ mundo: 'contemporaneo' });
  const r2 = M.filtrar(m, 'Beleza, cara, me liga no celular. Como posso ajudar?');
  assert.match(r2.texto, /Beleza, cara, me liga no celular/);
  assert.ok(!/Como posso ajudar/.test(r2.texto));
});

test('Anti-repetição entre respostas e função dramática rotativa', () => {
  const st = M.novo({ mundo: 'medieval' });
  const a = 'A curandeira arregala os olhos ao ver o ferimento aberto. Ela pede água quente e panos limpos.';
  const r1 = M.filtrar(st, a); M.lembrar(st, r1.texto);
  const r2 = M.filtrar(st, 'A curandeira arregala os olhos ao ver o ferimento aberto. Lá fora, um cavalo relincha no escuro da estrada.');
  assert.ok(!/arregala os olhos/.test(r2.texto));
  assert.match(r2.texto, /cavalo relincha/);
  assert.ok(r2.cortes.some((c) => c.motivo === 'repetição'));
  const dentro = M.filtrar(M.novo(), 'O vento bate forte na janela velha. O vento bate forte na janela velha. A porta range.');
  assert.equal(dentro.texto.match(/O vento bate/g).length, 1);
  let ant = null;
  for (let i = 0; i < 20; i++) { st.turno = i; const f = M.resumo(st).funcao_dramatica_da_vez; assert.notEqual(f, ant); ant = f; }
  M.gancho(st, 'Uma carta sem remetente chega à taverna');
  assert.equal(M.ganchoUsado(st, 'uma carta sem remetente chega a taverna.'), true);
});

test('Estado continua JSON e limitado depois de 200 eventos', () => {
  const st = campanha();
  for (let i = 0; i < 200; i++) { M.evento(st, { tipo: i % 3 ? 'marco' : 'segredo', texto: 'evento ' + i, turno: i }); M.lembrar(st, `Frase número ${i} sobre a estrada longa do norte.`); M.gancho(st, 'gancho distinto numero ' + i + ' da vez'); M.resumo(st); }
  assert.ok(st.eventos.length <= 60 && st.frases.length <= 40 && st.ganchos.length <= 30 && st.funcoes.length <= 12 && st.aberturas.length <= 8);
  assert.deepEqual(JSON.parse(JSON.stringify(st)), st);
  assert.doesNotThrow(() => M.migrar(undefined)); assert.doesNotThrow(() => M.migrar({ entidades: 5, eventos: 'x' }));
});

test('NPC que já conversou não se apresenta de novo', () => {
  const a = M.reencontro('Ora, visitas. Em que posso ser útil?', 'Belan Dedos-Verdes');
  assert.equal(a.mudou, true);
  assert.ok(!/visitas|posso ser útil/i.test(a.texto) && a.texto.length > 5, a.texto);
  const b = M.reencontro('Boas, Aria. Sou Belan, monge do santuário. O que traz vocês até aqui? A ponte caiu ontem à noite, e ninguém passa.', 'Belan');
  assert.equal(b.texto, 'Boas, Aria. A ponte caiu ontem à noite, e ninguém passa.');
  const c = M.reencontro('A ponte caiu ontem. Ninguém passa sem pagar ao barqueiro.', 'Belan');
  assert.equal(c.mudou, false);
  assert.equal(M.reencontro('Quem são vocês?', 'Belan').texto, M.reencontro('Quem são vocês?', 'Belan').texto, 'determinístico');
});

test('v24: resposta da IA é recusada por formato, repetição e morto em cena, e aceita quando está boa', () => {
  const M = globalThis.CRMundo, st = M.novo({ mundo: 'medieval' });
  M.registrar(st, { nome: 'João', papel: 'aliado' }); M.registrar(st, { nome: 'Marta', papel: 'neutro' });
  const boa = { narracao: 'A chuva aperta sobre o telhado da taverna. Marta empurra a caneca na sua direção e espera a resposta.', falas: [{ npc: 'Marta', texto: 'Beba primeiro, fale depois.' }] };
  assert.deepEqual(M.avaliar(st, boa), { ok: true, motivos: [] });
  for (const ruim of [null, [], { narracao: 5 }, { narracao: 'curta' }, { narracao: boa.narracao, falas: 'x' }, { narracao: boa.narracao, efeitos: [] }]) assert.ok(M.avaliar(st, ruim).motivos.includes('formato'));
  M.lembrar(st, boa.narracao);
  assert.ok(M.avaliar(st, { narracao: boa.narracao }).motivos.includes('repetição'));
  assert.equal(M.avaliar(st, { narracao: 'O vento muda de lado e traz cheiro de fumaça. Alguém bate três vezes na porta dos fundos.' }).ok, true);
  M.matar(st, 'João', { causa: 'lâmina', turno: 2 });
  const comMorto = { narracao: 'João sorri e levanta a caneca. — Que bom ver vocês — diz João, puxando um banco.', falas: [{ npc: 'João', texto: 'Sentem-se.' }] };
  assert.ok(M.avaliar(st, comMorto).motivos.includes('morto em cena'));
  assert.equal(M.avaliar(st, { narracao: 'O banco de João continua vazio junto ao fogo. Marta desvia os olhos e limpa o balcão sem pressa.' }).ok, true);
  const antes = JSON.stringify(st); M.avaliar(st, comMorto); assert.equal(JSON.stringify(st), antes);
});
