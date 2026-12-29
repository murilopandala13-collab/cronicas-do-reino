// Crônicas do Reino — estado persistente da história (atualização 21).
// WorldState + EntityLedger + ConsequenceGraph + EndingEvaluator + filtro de saída do Mestre.
// O estado é um objeto JSON simples (vai para a mesa e sincroniza entre os jogadores). Nada aqui depende de IA.
(function (G) {
'use strict';
const MAX_EVENTOS = 60, MAX_FRASES = 40, MAX_GANCHOS = 30, MAX_ABERTURAS = 8, MAX_FUNCOES = 12;
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const TITULOS = /\b(mestre|mestra|dona|dom|senhor|senhora|sir|lady|lorde|capitao|capita|velho|velha|irmao|irma|padre|madre|doutor|doutora|dr|dra|rei|rainha|principe|princesa|comandante|sargento|tio|tia|o|a)\b/g;
function chave(nome) {
  const n = norm(nome).replace(/[^a-z0-9 ]+/g, ' ');
  const sem = n.replace(TITULOS, ' ').replace(/\s+/g, ' ').trim();
  return (sem || n.replace(/\s+/g, ' ').trim()).replace(/ /g, '_');
}
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const escolher = (lista, semente) => lista[hash(semente) % lista.length];
const cap = (arr, n) => { while (arr.length > n) arr.shift(); return arr; };
const lista = (v) => (Array.isArray(v) ? v : []);

const ARQUETIPOS = ['mentor', 'sombra', 'guardião', 'arauto', 'pícaro', 'aliado', 'camaleão'];
const OBJETIVOS = ['proteger a própria família', 'pagar uma dívida antiga', 'subir de posição a qualquer custo', 'esconder um erro do passado', 'vingar um parente', 'juntar o bastante para ir embora', 'manter a paz do lugar', 'provar o próprio valor'];
const MEDOS = ['ser desmascarado em público', 'perder o pouco que tem', 'a volta de quem traiu', 'morrer sem deixar nome', 'a fome de outro inverno', 'que descubram a quem serve de verdade', 'ficar sozinho', 'dever favor a gente perigosa'];
const ORIGENS = ['gente do campo', 'gente do mercado', 'casa nobre arruinada', 'ofício de guilda', 'soldadesca', 'clero', 'estrada e taverna', 'servidão'];
const PAPEIS_CHAVE = ['mentor', 'aliado', 'chave', 'antagonista'];
const HOSTIS = ['antagonista', 'inimigo', 'vilao', 'monstro'];
const FUNCOES = ['revelação', 'complicação', 'escolha difícil', 'respiro', 'ameaça', 'consequência', 'recompensa'];
const ATOS = {
  1: ['Ato I — Preparação', 'Mundo comum: apresente o lugar, o elenco e o que cada um quer. Espaços fechados e familiares, detalhes materiais do cotidiano; a ameaça só se insinua.'],
  2: ['Ato II — Travessia e provação', 'O caminho cobra: cada escolha passada volta como consequência. Espaços abertos e tensos, pouco abrigo, aliados testados; nenhuma cena termina igual a como começou.'],
  3: ['Ato III — Retorno e resolução', 'Feche as pontas: ninguém novo entra, as dívidas vencem e o desfecho precisa decorrer do que o grupo fez. O ambiente espelha o custo: lugares conhecidos, agora mudados.'],
};

function novo(o = {}) {
  const st = { v: 1, ato: 1, turno: 0, mundo: String(o.mundo || 'medieval'), premissa: String(o.premissa || '').slice(0, 300), entidades: {}, flags: {}, relacoes: {}, eventos: [], marcos: 0, finais: [], final: null, frases: [], aberturas: [], ganchos: [], funcoes: [] };
  st.finais = finais(st).map((f) => f.id);
  return st;
}
function migrar(st) {
  const b = novo();
  if (!st || typeof st !== 'object') return b;
  const o = { ...b, ...st };
  for (const k of ['entidades', 'flags', 'relacoes']) if (!o[k] || typeof o[k] !== 'object' || Array.isArray(o[k])) o[k] = {};
  for (const k of ['eventos', 'frases', 'aberturas', 'ganchos', 'funcoes', 'finais']) o[k] = lista(o[k]);
  o.ato = [1, 2, 3].includes(o.ato) ? o.ato : 1; o.turno = Number(o.turno) || 0; o.marcos = Number(o.marcos) || 0;
  // A morte manda: se a ficha diz DEAD, a flag acompanha, venha o estado de onde vier.
  for (const [k, e] of Object.entries(o.entidades)) { if (!e || typeof e !== 'object') { delete o.entidades[k]; continue; } if (e.status === 'DEAD' || o.flags[`npc_${k}_alive`] === false) { e.status = 'DEAD'; o.flags[`npc_${k}_alive`] = false; } else e.status = 'VIVO'; }
  cap(o.eventos, MAX_EVENTOS); cap(o.frases, MAX_FRASES); cap(o.ganchos, MAX_GANCHOS); cap(o.aberturas, MAX_ABERTURAS); cap(o.funcoes, MAX_FUNCOES);
  o.finais = finais(o).map((f) => f.id);
  return o;
}

// ---------- EntityLedger ----------
function registrar(st, d = {}) {
  const k = chave(d.nome); if (!k) return { ok: false, motivo: 'sem nome' };
  const ja = st.entidades[k];
  if (ja && ja.status === 'DEAD') return { ok: false, recusado: true, motivo: 'morto', entidade: ja };   // um morto não é recadastrado como vivo
  const e = ja || { nome: String(d.nome).trim().slice(0, 60), status: 'VIVO', papel: 'figurante', faccao: '', ligados: [] };
  if (d.papel) e.papel = norm(d.papel);
  if (d.faccao) e.faccao = String(d.faccao).slice(0, 40);
  if (d.ligados) e.ligados = [...new Set([...lista(e.ligados), ...lista(d.ligados).map(chave)])].filter((x) => x && x !== k).slice(0, 8);
  e.arquetipo = d.arquetipo || e.arquetipo || (e.papel === 'mentor' ? 'mentor' : e.papel === 'antagonista' ? 'sombra' : escolher(ARQUETIPOS, k + 'a'));
  e.origem = e.origem || escolher(ORIGENS, k + 'o');
  e.objetivo = e.objetivo || escolher(OBJETIVOS, k + 'q');
  e.medo = e.medo || escolher(MEDOS, k + 'm');
  e.paciencia = e.paciencia || 1 + (hash(k + 'p') % 5);
  st.entidades[k] = e;
  if (st.flags[`npc_${k}_alive`] !== false) st.flags[`npc_${k}_alive`] = true;
  return { ok: true, entidade: e, chave: k };
}
const achar = (st, nome) => st.entidades[chave(nome)];
const morto = (st, nome) => Boolean(achar(st, nome) && achar(st, nome).status === 'DEAD');
const vivo = (st, nome) => Boolean(achar(st, nome) && achar(st, nome).status !== 'DEAD');
const mortosDe = (st) => Object.entries(st.entidades).filter(([, e]) => e.status === 'DEAD').map(([k, e]) => ({ k, ...e }));

function evento(st, ev = {}) {
  const tipo = ['morte', 'traicao', 'alianca', 'segredo', 'promessa', 'roubo', 'destruicao', 'marco'].includes(ev.tipo) ? ev.tipo : 'marco';
  const reg = { tipo, texto: String(ev.texto || '').slice(0, 160), turno: Number(ev.turno ?? st.turno) || 0 };
  if (ev.alvo) reg.alvo = chave(ev.alvo);
  st.eventos.push(reg); cap(st.eventos, MAX_EVENTOS);
  if (tipo === 'marco') st.marcos += 1;
  if (tipo === 'traicao') { st.flags.traicao = true; if (reg.alvo) st.flags[`traiu_${reg.alvo}`] = true; }
  if (tipo === 'destruicao') { st.flags.destruicao = true; if (reg.alvo) st.flags[`destruiu_${reg.alvo}`] = true; }
  if (tipo === 'alianca' && reg.alvo) st.flags[`aliado_${reg.alvo}`] = true;
  st.finais = finais(st).map((f) => f.id);
  return reg;
}
/** Flags do mundo. Nenhuma flag devolve a vida a um morto. */
function aplicarFlags(st, obj = {}) {
  const aplicadas = [], recusadas = [];
  for (const [k, v] of Object.entries(obj || {})) {
    const m = /^npc_(.+)_alive$/.exec(k);
    if (m && v !== false && (st.flags[k] === false || (st.entidades[m[1]] && st.entidades[m[1]].status === 'DEAD'))) { recusadas.push(k); continue; }
    if (m && v === false && st.entidades[m[1]] && st.entidades[m[1]].status !== 'DEAD') { recusadas.push(k); continue; }   // matar é só por matar()
    st.flags[k] = v; aplicadas.push(k);
  }
  st.finais = finais(st).map((f) => f.id);
  return { aplicadas, recusadas };
}
function relacao(st, nome, delta) {
  const k = chave(nome); if (!k) return 0;
  st.relacoes[k] = Math.max(-3, Math.min(3, (Number(st.relacoes[k]) || 0) + (Number(delta) || 0)));
  if (st.relacoes[k] <= -3) st.flags[`faccao_${k}_hostil`] = true;
  st.finais = finais(st).map((f) => f.id);
  return st.relacoes[k];
}

// ---------- ConsequenceGraph: a morte ----------
const REACOES = [
  (v, m) => `${v} jura vingar ${m} e passa a caçar os responsáveis.`,
  (v, m) => `${v} se fecha de medo: depois de ${m}, não confia em mais ninguém do grupo.`,
  (v, m) => `${v} vê na morte de ${m} a chance de tomar o lugar que era dele.`,
  (v, m) => `${v} leva a notícia da morte de ${m} a quem pode cobrar por ela.`,
];
function matar(st, nome, d = {}) {
  const k = chave(nome); if (!k) return { ja: false, consequencias: [], flags: {}, finaisRemovidos: [], finaisNovos: [] };
  if (!st.entidades[k]) registrar(st, { nome });
  const e = st.entidades[k];
  if (e.status === 'DEAD') return { ja: true, consequencias: [], flags: {}, finaisRemovidos: [], finaisNovos: [], entidade: e };
  const antes = finais(st).map((f) => f.id);
  e.status = 'DEAD';
  e.cause_of_death = String(d.causa || 'causa desconhecida').slice(0, 120);
  e.turn_of_death = Number(d.turno ?? st.turno) || 0;
  e.witnesses = lista(d.testemunhas).map((x) => String(x).slice(0, 40)).slice(0, 8);
  e.killer = d.autor ? String(d.autor).slice(0, 40) : null;
  e.act_of_death = st.ato;
  const flags = { [`npc_${k}_alive`]: false, sangue_derramado: true };
  if (e.killer) { flags.morte_pelo_grupo = true; if (!HOSTIS.includes(e.papel)) flags.sangue_inocente = true; }
  if (e.killer && e.witnesses.length) flags.testemunhas_do_crime = true;
  if (e.killer && e.faccao) flags[`faccao_${chave(e.faccao)}_hostil`] = true;
  if (HOSTIS.includes(e.papel)) flags.antagonista_derrotado = true;
  Object.assign(st.flags, flags);
  const consequencias = [];
  // quem dependia dele vivo reage; quem o tinha por ligado também
  const ligados = new Set(lista(e.ligados));
  for (const [ok, o] of Object.entries(st.entidades)) if (ok !== k && lista(o.ligados).includes(k)) ligados.add(ok);
  for (const lk of ligados) { const o = st.entidades[lk]; if (!o || o.status === 'DEAD') continue; const fr = REACOES[hash(lk + k) % REACOES.length](o.nome, e.nome); consequencias.push(fr); o.rancor = e.killer ? k : o.rancor; if (e.killer) st.relacoes[lk] = Math.max(-3, (Number(st.relacoes[lk]) || 0) - 2); }
  if (e.killer && e.faccao) consequencias.push(`${e.faccao} passa a tratar o grupo como inimigo.`);
  if (e.witnesses.length && e.killer) consequencias.push(`Houve testemunhas (${e.witnesses.join(', ')}): a notícia corre e alguém vai cobrar justiça.`);
  if (!consequencias.length) consequencias.push(`A morte de ${e.nome} deixa um vazio que alguém vai querer ocupar.`);
  st.eventos.push({ tipo: 'morte', alvo: k, texto: `${e.nome} morreu: ${e.cause_of_death}`, turno: e.turn_of_death }); cap(st.eventos, MAX_EVENTOS);
  const depois = finais(st).map((f) => f.id); st.finais = depois;
  return { ja: false, consequencias, flags, finaisRemovidos: antes.filter((x) => !depois.includes(x)), finaisNovos: depois.filter((x) => !antes.includes(x)), entidade: e };
}

// ---------- EndingEvaluator ----------
const fatos = (st) => {
  const ms = mortosDe(st), peloGrupo = ms.filter((e) => e.killer);
  return {
    ms, peloGrupo, mortesGrupo: peloGrupo.length,
    carosMortos: peloGrupo.filter((e) => ['mentor', 'aliado', 'chave'].includes(e.papel)),
    antagonistaFora: Boolean(st.flags.antagonista_derrotado),
    hostis: Object.keys(st.flags).filter((k) => /^faccao_.+_hostil$/.test(k) && st.flags[k]).length,
    traicao: Boolean(st.flags.traicao), inocente: Boolean(st.flags.sangue_inocente), testemunhas: Boolean(st.flags.testemunhas_do_crime), sacrificio: Boolean(st.flags.sacrificio),
  };
};
// possivel: ainda dá para chegar nele; vale: as condições estão cumpridas agora. A ordem é a prioridade.
const FINAIS = [
  { id: 'tirano', titulo: 'O reinado do medo', condicao: 'O grupo matou três ou mais pessoas', possivel: (f) => f.mortesGrupo >= 3, vale: (f) => f.mortesGrupo >= 3 },
  { id: 'exilio', titulo: 'Exílio', condicao: 'Duas ou mais facções viraram inimigas do grupo', possivel: (f) => f.hostis >= 2, vale: (f) => f.hostis >= 2 },
  { id: 'vinganca', titulo: 'A caçada dos herdeiros', condicao: 'O grupo matou um mentor, aliado ou figura central', possivel: (f) => f.carosMortos.length > 0, vale: (f) => f.carosMortos.length > 0 },
  { id: 'justica', titulo: 'O julgamento', condicao: 'Um crime do grupo teve testemunhas', possivel: (f) => f.testemunhas, vale: (f) => f.testemunhas },
  { id: 'colapso_alianca', titulo: 'A aliança desfeita', condicao: 'Houve traição', possivel: (f) => f.traicao, vale: (f) => f.traicao },
  { id: 'sacrificio', titulo: 'O preço pago', condicao: 'Alguém se sacrificou pelo grupo', possivel: (f) => f.sacrificio, vale: (f) => f.sacrificio },
  { id: 'triunfo', titulo: 'Triunfo', condicao: 'O antagonista caiu e não há sangue inocente nas mãos do grupo', possivel: (f) => !f.inocente, vale: (f) => f.antagonistaFora && !f.inocente },
  { id: 'paz_negociada', titulo: 'A paz costurada', condicao: 'Conflito resolvido sem mortes do grupo nem traição, com quatro marcos', possivel: (f) => f.mortesGrupo === 0 && !f.traicao, vale: (f, st) => f.mortesGrupo === 0 && !f.traicao && st.marcos >= 4 },
  { id: 'retorno', titulo: 'O retorno', condicao: 'A jornada termina sem vitória clara', possivel: () => true, vale: () => true },
];
function finais(st) { const f = fatos(st); return FINAIS.filter((x) => x.possivel(f, st)).map(({ id, titulo, condicao }) => ({ id, titulo, condicao })); }
function epilogo(st, fim, f) {
  const partes = [];
  const abre = {
    tirano: 'O grupo venceu pelo medo, e é pelo medo que será lembrado.', exilio: 'Não sobrou porta aberta: as facções que o grupo afrontou fecharam o reino para ele.',
    vinganca: 'A história não termina com a vitória, e sim com uma caçada: os que ficaram querem sangue.', justica: 'O que foi feito à vista de todos volta em forma de tribunal.',
    colapso_alianca: 'A aliança que sustentava a jornada ruiu por dentro.', sacrificio: 'A vitória veio, mas alguém pagou por ela com tudo o que tinha.',
    triunfo: 'O grupo volta para casa com a ameaça vencida e as mãos limpas.', paz_negociada: 'Onde todos esperavam sangue, o grupo costurou um acordo.', retorno: 'O grupo volta mudado, sem vitória clara e sem derrota definitiva.',
  }[fim.id];
  partes.push(abre);
  for (const e of f.ms.slice(0, 4)) partes.push(`${e.nome} morreu no turno ${e.turn_of_death} (${e.cause_of_death})${e.killer ? `, pelas mãos de ${e.killer}` : ''}${lista(e.witnesses).length ? `, diante de ${e.witnesses.join(' e ')}` : ''}.`);
  const tr = Object.keys(st.flags).filter((k) => /^traiu_/.test(k) && st.flags[k]).map((k) => (st.entidades[k.slice(6)] || {}).nome || k.slice(6).replace(/_/g, ' '));
  if (tr.length) partes.push(`A traição a ${tr.join(' e ')} não foi esquecida.`);
  const rancor = Object.values(st.entidades).filter((e) => e.status !== 'DEAD' && e.rancor).map((e) => e.nome);
  if (rancor.length) partes.push(`${rancor.slice(0, 3).join(', ')} ${rancor.length > 1 ? 'seguem vivos e não perdoam' : 'segue vivo e não perdoa'}.`);
  const vivos = Object.values(st.entidades).filter((e) => e.status !== 'DEAD' && PAPEIS_CHAVE.includes(e.papel) && !e.rancor).map((e) => e.nome);
  if (vivos.length) partes.push(`${vivos.slice(0, 3).join(', ')} ${vivos.length > 1 ? 'sobrevivem' : 'sobrevive'} para contar o que viu.`);
  if (partes.length < 3) partes.push(`Foram ${st.marcos} marcos até aqui, e cada um deixou sua conta.`);
  if (partes.length < 3) partes.push('O que o grupo escolheu ao longo do caminho é o que decide como será lembrado.');
  return partes.slice(0, 6).join(' ');
}
function avaliarFinal(st) {
  const f = fatos(st), fim = FINAIS.find((x) => x.vale(f, st));
  const r = { id: fim.id, titulo: fim.titulo, epilogo: epilogo(st, fim, f), projetado: st.ato !== 3 };
  if (st.ato === 3) st.final = { id: r.id, titulo: r.titulo, epilogo: r.epilogo, turno: st.turno };
  return r;
}

// ---------- Máquina de atos ----------
function avancar(st, o = {}) {
  if (o.turno != null) st.turno = Math.max(st.turno, Number(o.turno) || 0);
  const antes = st.ato;
  const incidente = st.eventos.some((e) => ['morte', 'traicao', 'segredo', 'marco'].includes(e.tipo));
  if (st.ato === 1 && (incidente || st.turno >= 6)) st.ato = 2;
  else if (st.ato === 2) {
    const chaveMorta = mortosDe(st).some((e) => ['chave', 'antagonista', 'mentor'].includes(e.papel));
    if (st.marcos >= 4 || st.turno >= 30 || (chaveMorta && st.marcos >= 2)) st.ato = 3;
  }
  return { ato: st.ato, mudou: st.ato !== antes, titulo: ATOS[st.ato][0], orientacao: ATOS[st.ato][1] };
}
function proximaFuncao(st) {
  let i = hash(`${st.turno}|${st.eventos.length}|${st.funcoes.length}`) % FUNCOES.length;
  if (FUNCOES[i] === st.funcoes[st.funcoes.length - 1]) i = (i + 1) % FUNCOES.length;
  st.funcoes.push(FUNCOES[i]); cap(st.funcoes, MAX_FUNCOES);
  return FUNCOES[i];
}
function resumo(st) {
  const f = fatos(st);
  return {
    ato: st.ato, titulo_do_ato: ATOS[st.ato][0], orientacao: ATOS[st.ato][1],
    mortos: f.ms.map((e) => ({ nome: e.nome, causa: e.cause_of_death, turno: e.turn_of_death })),
    flags: Object.keys(st.flags).filter((k) => st.flags[k] === true && !/^npc_/.test(k)).slice(0, 14),
    finais_possiveis: finais(st).map((x) => x.titulo), final_provavel: FINAIS.find((x) => x.vale(f, st)).titulo,
    funcao_dramatica_da_vez: proximaFuncao(st),
    evitar: { aberturas: st.aberturas.slice(-4), ganchos: st.ganchos.slice(-8) },
  };
}

// ---------- Filtro de saída ----------
const VERBOS = 'diz|fala|responde|sorri|ri|olha|encara|aproxima|caminha|anda|corre|acena|assente|pergunta|grita|sussurra|murmura|resmunga|suspira|levanta|senta|entra|sai|chega|aponta|entrega|pega|segura|ataca|avanca|recua|cruza|franze|ergue|balanca|observa|retruca|exclama|continua|pisca|estende|abre|fecha|puxa|empurra|bebe|come|agradece|cumprimenta|ordena|pede|explica|conta|avisa|promete|ameaca|esta|parece|vem|vai|volta|surge|aparece|espera|quer|sabe|tem|coca|limpa|serve|bate|ajeita|inclina|gargalha|bufa|rosna|interrompe|completa|insiste|concorda|discorda|oferece|mostra|guarda|saca|desembainha|vira|para|respira|ve';
const RX_VIVO = new RegExp(`(^|[^a-z0-9])(${VERBOS})(m|ndo|u)?([^a-z0-9]|$)`);
const RX_MEMORIA = /(^|[^a-z0-9])(corpo|cadaver|morte|morreu|morto|morta|falecid[oa]|enterr\w*|tumulo|tumba|sepult\w*|cova|lembr\w*|memoria|recorda\w*|saudade|assassin\w*|matou|mataram|matar|jaz|jazia|finad[oa]|defunt[oa]|luto|vingar|vinganca|herdeir\w*|viuv[oa]|fantasma|espirito|era|estava|tinha|havia|foi|dizia|costumava|vivia|deixou|caiu|tombou|sangue)([^a-z0-9]|$)/;
const palavraRx = (p) => new RegExp(`(^|[^a-z0-9])${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`);
const L = '\\p{L}\\p{N}';
const rx = (src, f = 'giu') => new RegExp(src, f);
// [padrão, troca] — só em mundos não modernos.
const GIRIAS = [
  [rx(`,\\s*(?:cara|mano|v[ée]i|velho|parceiro|brother|bro|mermão)(?![${L}])`), ''],
  [rx(`(?<![${L}])(?:Cara|Mano|V[ée]i),\\s*`, 'gu'), ''],
  [rx(`(?<![${L}])tipo assim,?\\s*`), ''], [rx(`,\\s*tipo,\\s*`), ', '],
  [rx(`(?<![${L}])(?:ok|okay|blz)(?![${L}])`), 'certo'], [rx(`(?<![${L}])(?:valeu|vlw)(?![${L}])`), 'grato'],
  [rx(`(?<![${L}])(?:galera|pessoal do rolê)(?![${L}])`), 'gente'], [rx(`(?<![${L}])bora(?![${L}])`), 'vamos'],
  [rx(`(?<=^|[.!?—"“]\\s*)Beleza(?=[,!?.])`, 'gu'), 'Muito bem'], [rx(`,\\s*beleza\\?`), ', de acordo?'],
  [rx(`(?<![${L}])de boa(?![${L}])`), 'em paz'], [rx(`(?<![${L}])t[aá] ligad[oa]\\??`), 'entende?'],
  [rx(`(?<![${L}])deu ruim(?![${L}])`), 'deu errado'], [rx(`(?<![${L}])zoeira(?![${L}])`), 'troça'], [rx(`(?<![${L}])zoando(?![${L}])`), 'troçando'],
  [rx(`(?<![${L}])(?:muito|bem|é|que) (?:top|show|massa|irado|sinistro)(?![${L}])`), 'coisa de se admirar'], [rx(`(?<=^|[.!?—"“]\\s*)(?:Show|Top|Massa)!`, 'gu'), 'Ótimo!'],
  [rx(`(?<=^|[.!?—"“]\\s*)Tranquilo(?=[,!.])`, 'gu'), 'Sossegue'],
  [rx(`(?<![${L}])um (?:segundinho|minutinho)(?![${L}])`), 'um instante'],
  [rx(`(?<![${L}])celular(?:es)?(?![${L}])`), 'espelho de mão'], [rx(`(?<![${L}])(?:internet|wi-?fi)(?![${L}])`), 'boataria'], [rx(`(?<![${L}])selfie(?![${L}])`), 'retrato'],
];
// fala de assistente: cai em qualquer mundo
const ASSISTENTE = [
  rx(`(?<![${L}])(?:Em que|Como) posso (?:te |lhe |os |vos )?ajudar[^.!?\\n]*[.!?]*\\s*`), rx(`(?<![${L}])Estou aqui para (?:te |lhe )?ajudar[^.!?\\n]*[.!?]*\\s*`),
  rx(`(?<=^|[\\n—"“]\\s*)(?:Claro|Com certeza|Sem problemas?|Certamente|Ótima pergunta|Boa pergunta)[!.]\\s*`, 'gu'), rx(`(?<![${L}])Fico feliz em ajudar[^.!?\\n]*[.!?]*\\s*`), rx(`(?<![${L}])Como (?:uma )?(?:IA|inteligência artificial|modelo de linguagem)[^.!?\\n]*[.!?]*\\s*`),
];
const MODERNOS = ['contemporaneo', 'futurista'];
const frases = (t) => String(t).match(/\n+|[^.!?…\n]+(?:[.!?…]+["”»')\]]*|$)\s*/g) || [];
const chaveFrase = (s) => norm(s).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const trigramas = (k) => { const p = k.split(' '), o = new Set(); for (let i = 0; i + 2 < p.length; i++) o.add(p[i] + ' ' + p[i + 1] + ' ' + p[i + 2]); return o; };
const parecido = (a, b) => { if (a === b) return true; const pa = a.split(' ').length, pb = b.split(' ').length; if (pa < 6 || pb < 6) return false; const A = trigramas(a), B = trigramas(b); let inter = 0; for (const x of A) if (B.has(x)) inter++; const uni = A.size + B.size - inter; return uni > 0 && inter / uni >= 0.8; };
const abertura = (t) => chaveFrase(t).split(' ').slice(0, 3).join(' ');

function nomesDoMorto(e, k) {
  const nomes = new Set([chaveFrase(e.nome), k.replace(/_/g, ' ')]);
  const pcs = k.split('_').filter((x) => x.length >= 4);
  if (pcs.length) nomes.add(pcs[0]);
  return [...nomes].filter((x) => x.length >= 3);
}
function filtrar(st, texto, o = {}) {
  const original = String(texto || ''), cortes = [];
  if (!original.trim()) return { texto: original, cortes };
  const mundo = norm(o.mundo || st.mundo || 'medieval'), moderno = MODERNOS.includes(mundo);
  let t = original;
  for (const r of ASSISTENTE) t = t.replace(r, (m) => { cortes.push({ motivo: 'fala de assistente', trecho: m.trim() }); return ''; });
  if (!moderno) for (const [r, por] of GIRIAS) t = t.replace(r, (m) => { cortes.push({ motivo: 'anacronismo', trecho: m.trim() }); return por; });
  const ms = mortosDe(st).map((e) => ({ e, rxs: nomesDoMorto(e, e.k).map(palavraRx) }));
  const vistas = [], saida = [];
  let ultimoMorto = null;
  for (const fr of frases(t)) {
    if (/^\n+$/.test(fr)) { saida.push(fr); continue; }
    const k = chaveFrase(fr); if (!k) { saida.push(fr); continue; }
    // 1) morto não fala nem age
    const quem = ms.find((m) => m.rxs.some((r) => r.test(k)));
    if (quem) {
      const lembranca = RX_MEMORIA.test(k), rotulo = new RegExp(`^\\s*[—"“-]?\\s*${quem.e.nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*:`, 'i').test(fr);
      if (rotulo || (!lembranca && (RX_VIVO.test(k) || /[—"“”]/.test(fr)))) { cortes.push({ motivo: 'morto em cena', trecho: fr.trim(), nome: quem.e.nome }); ultimoMorto = quem.e; continue; }
    }
    // 2) repetição
    if (st.frases.some((x) => parecido(x, k)) || vistas.some((x) => parecido(x, k))) { if (k.split(' ').length >= 3) { cortes.push({ motivo: 'repetição', trecho: fr.trim() }); continue; } }
    vistas.push(k); saida.push(fr);
  }
  // 3) abertura repetida
  const reais = saida.filter((x) => !/^\n+$/.test(x));
  if (reais.length > 2 && st.aberturas.slice(-4).includes(abertura(reais[0])) && abertura(reais[0]).split(' ').length === 3) { const i = saida.indexOf(reais[0]); cortes.push({ motivo: 'abertura repetida', trecho: reais[0].trim() }); saida.splice(i, 1); }
  let fim = saida.join('').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/ {2,}/g, ' ').replace(/\s+([,.!?])/g, '$1').trim();
  fim = fim.replace(/(^|[.!?…]\s+|\n)([a-zà-ú])/g, (m, a, b) => a + b.toUpperCase());
  if (!fim) fim = ultimoMorto ? `O silêncio pesa onde antes havia a voz de ${ultimoMorto.nome}.` : (frases(original)[0] || original).trim();
  return { texto: fim, cortes };
}
function lembrar(st, texto) {
  const fs = frases(texto).map(chaveFrase).filter((k) => k.split(' ').length >= 3);
  if (!fs.length) return;
  st.aberturas.push(abertura(texto)); cap(st.aberturas, MAX_ABERTURAS);
  for (const k of fs) if (!st.frases.includes(k)) st.frases.push(k.slice(0, 160));
  cap(st.frases, MAX_FRASES);
}
/**
 * v24: julga a resposta do narrador ANTES de ela valer. Não altera o estado.
 * Recusa quando o formato está quebrado, quando a maior parte do texto repete o que já foi dito,
 * quando um morto domina a cena ou quando o tom saiu do mundo. Quem chama troca pela resposta do motor local.
 */
function avaliar(st, r, o = {}) {
  if (!r || typeof r !== 'object' || Array.isArray(r) || typeof r.narracao !== 'string' || r.narracao.trim().length < 12) return { ok: false, motivos: ['formato'] };
  const motivos = [];
  if (r.narracao.length > 8000 || (r.falas != null && !Array.isArray(r.falas)) || (r.sugestoes != null && !Array.isArray(r.sugestoes)) || (r.efeitos != null && (typeof r.efeitos !== 'object' || Array.isArray(r.efeitos)))) motivos.push('formato');
  const fl = filtrar(st, r.narracao, o), total = frases(r.narracao).filter((x) => chaveFrase(x)).length || 1;
  const n = (m) => fl.cortes.filter((c) => c.motivo === m).length;
  if (total >= 2 && n('repetição') / total >= 0.6) motivos.push('repetição');
  if (n('morto em cena') >= 2 && n('morto em cena') / total >= 0.5) motivos.push('morto em cena');
  const falas = Array.isArray(r.falas) ? r.falas.filter((x) => x && x.texto) : [];
  if (falas.length && falas.every((x) => morto(st, x.npc))) motivos.push('morto em cena');
  if (n('anacronismo') + n('fala de assistente') >= 3) motivos.push('fora do tom');
  return { ok: !motivos.length, motivos: [...new Set(motivos)] };
}
const ganchoUsado = (st, texto) => { const k = chaveFrase(texto); return st.ganchos.some((g) => g === k || parecido(g, k)); };
function gancho(st, texto) { const k = chaveFrase(texto).slice(0, 120); if (k && !ganchoUsado(st, texto)) { st.ganchos.push(k); cap(st.ganchos, MAX_GANCHOS); } }

// v21.1: NPC que já conversou não se apresenta nem cumprimenta de novo como estranho.
const RX_PRIMEIRA = /em que (?:posso|[\p{L}]+ pode) (?:ser [uú]til|ajudar)|o que (?:os |as |te |o |a )?tra(?:z|zem) (?:voc[eê]s? )?(?:at[eé] )?aqui|voc[eê] deve ser|n[aã]o costumo ver voc[eê]s|j[aá] ouvi falar de voc[eê]s|me chamam de|(?:^|[.!?]\s*)(?:eu )?sou [\p{Lu}][\p{L}-]+(?: [\p{Lu}][\p{L}-]+)*,|o nome [eé] |quem (?:s[aã]o voc[eê]s|[eé] voc[eê])|ora,? visitas|bem-vind[oa]s?|prazer em conhec|n[aã]o (?:os |as |te |o |a )?conhe[cç]o|nunca (?:os |as |te |o |a )?vi/iu;
const DENOVO = ['Pois não, continue.', 'Você outra vez. O que foi agora?', 'Sim? Onde tínhamos parado?', 'Diga. Estou ouvindo.', 'Ainda aqui? Fale.'];
function reencontro(texto, nome) {
  const fs = frases(texto), fica = fs.filter((f) => !RX_PRIMEIRA.test(f));
  if (fica.length === fs.length) return { texto: String(texto), mudou: false };
  const resto = fica.join('').trim();
  return { texto: resto.length > 8 ? resto : escolher(DENOVO, chave(nome) + norm(texto)), mudou: true };
}
G.CRMundo = { reencontro, novo, migrar, chave, registrar, matar, vivo, morto, aplicarFlags, relacao, evento, avancar, finais, avaliarFinal, resumo, filtrar, avaliar, lembrar, gancho, ganchoUsado, FUNCOES };
})(typeof window !== 'undefined' ? window : globalThis);
