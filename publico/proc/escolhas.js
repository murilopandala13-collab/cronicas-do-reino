// Crônicas do Reino — escolhas do turno ancoradas na cena (atualização 24.1).
// Módulo puro: sem DOM, sem rede, sem sorteio. Lê a última fala do NPC e o estado real do grupo,
// monta de 2 a 4 opções e confere qualquer lista (da IA ou do motor local) antes de ela ir para a tela.
// Serve no navegador (window.CREscolhas) e no Node (testes).
(function (G) {
'use strict';
const MIN = 2, MAX = 4;
const clamp = (v, a, b) => Math.min(b, Math.max(a, Math.round(Number(v) || 0)));
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const PARADAS = new Set(('a o as os um uma uns umas de da do das dos em no na nos nas por para pra com sem sob sobre que e ou mas se nao sim eu tu ele ela nos voce voces me te lhe seu sua seus suas meu minha meus minhas este esta esse essa isso isto aquele aquela aquilo ja so mais menos muito pouco bem mal como quando onde quem qual quanto entao antes depois agora hoje aqui ali la tambem ainda ate pelo pela pelos pelas ao aos tem ter ser estar foi vai vou era sao algo alguem alguma algum nada tudo todo toda cada outro outra dele dela disso nisso desse dessa num numa pode quer dizer fazer coisa vez').split(' '));
/** Radicais das palavras de conteúdo (5 letras bastam para casar "moedas"/"moeda", "vender"/"venda"). */
function radicais(t) { const out = new Set(); for (const p of norm(t).split(/[^a-z0-9]+/)) { if (/^\d+$/.test(p)) out.add(p); else if (p.length >= 4 && !PARADAS.has(p)) out.add(p.slice(0, 5)); } return out; }
const TITULOS = /^(?:capit[ãa]o?|mestre|mestra|don[ao]|dom|senhora?|sir|lady|lorde?|velh[ao]|ti[ao]|irm[ãa]o?|padre|madre|frei|sargento|tenente|doutora?|rei|rainha|pr[íi]ncipe|princesa|bar[ãa]o|baronesa|conde|condessa|o|a)$/i;
const primeiroNome = (n) => { const p = String(n || '').trim().split(/\s+/).filter(Boolean); return (p.length > 1 && TITULOS.test(p[0]) ? p[1] : p[0]) || 'ele'; };
const nomeItem = (i) => (typeof i === 'string' ? i : (i && (i.nome || i.item)) || '');
const FAIXA = [['simples', 3], ['media', 7], ['complexa', 12], ['extrema', 19]];
const BASE = { simples: 3, media: 6, complexa: 10, extrema: 14 };
const difDaNota = (n) => FAIXA.find((f) => n <= f[1])[0];

// Moldes antigos que não dizem nada sobre a cena. "Deixar X e seguir para Y" só passa quando Y está na fala ou na narração.
const PROIBIDAS = [
  /^aceitar ajudar .{1,40}, mas pedir algo em troca/i,
  /^recusar com educa[çc][ãa]o/i,
  /^encerrar a conversa e voltar ao que importa/i,
  /o que voc[êe] promete em troca\??["”]?$/i,
  /^fazer uma escolha concreta/i,
];
const SAIDA_NEUTRA = /^(?:deixar|largar) .{1,40} e (?:seguir|ir|partir) para (.+?)[.!]?$/i;

const NUM = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, doze: 12, quinze: 15, vinte: 20, trinta: 30, cinquenta: 50, cem: 100 };
const NAO_ITEM = new Set(('favor coisa verdade gente vez informacao conversa preco hora dia noite caminho vila cidade estrada moeda moedas prata ouro tempo resposta pergunta palavra historia ajuda nome lugar jeito problema assunto negocio troca resto metade parte gente pessoa homem mulher senhor senhora guarda guardas rei rainha vida morte medo sorte').split(' '));
const VERBO_ITEM = '(vender|entregar|trazer|traga|tragam|devolver|buscar|achar|encontrar|roubar|pegar|levar|guardar|esconder|comprar|consertar|destruir|queimar|quero|queria|querem|preciso d[aeo]|precisa d[aeo]|me d[êe]|me deem|pel[ao]|por)';
const RX_ITEM = new RegExp('\\b' + VERBO_ITEM + '\\s+(a|o|as|os|uma?|ess[ae]|aquel[ae]|sua|seu|minha|meu|tua|teu)\\s+([a-zà-ÿ-]+(?:\\s+d[aeo]s?\\s+[a-zà-ÿ-]+)?(?:\\s+[a-zà-ÿ-]+)?)', 'gi');
const FIM_ITEM = new Set(('antes depois que para pra e ou se quando logo agora hoje tambem ainda sem com por ate mas porque pois ja nao como onde aqui ali la entao').split(' '));
const artigoDe = (art, nome) => { const a = norm(art); if (/^(as)$/.test(a)) return 'as'; if (/^(os)$/.test(a)) return 'os'; if (/^(a|uma|essa|aquela|sua|minha|tua)$/.test(a)) return 'a'; if (a) return 'o'; return /(a|ave|ade|cao|gem|ã)$/.test(norm(nome).split(' ')[0]) ? 'a' : 'o'; };
function possui(inv, nome) { const k = norm(nome); if (!k) return false; return inv.some((i) => { const n = norm(i); return n && (n === k || n.includes(k) || k.includes(n)); }); }
/** Trecho curto da fala para citar na opção, cortado em fronteira de palavra. */
function citar(frase, max) { const s = String(frase || '').replace(/["“”]/g, '').replace(/\s+/g, ' ').trim().replace(/[.!?…]+$/, ''); if (s.length <= max) return s; const c = s.slice(0, max); return c.slice(0, Math.max(12, c.lastIndexOf(' '))).replace(/[,;:]$/, '') + '…'; }

/** Sinais concretos da última fala: preço, itens citados (e se o grupo os tem), favor, ameaça, pista, pergunta. */
function sinais(fala, ctx) {
  ctx = ctx || {}; const t = String(fala || '').replace(/\s+/g, ' ').trim(); const tn = norm(t);
  const inv = (ctx.inventario || []).map(nomeItem).filter(Boolean);
  let preco = null;
  const mp = tn.match(/\b(\d{1,4}|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|doze|quinze|vinte|trinta|cinquenta|cem)\s+(?:moedas?|pratas?|cobres?|creditos?|pecas? de (?:ouro|prata|cobre))\b/);
  if (mp) preco = NUM[mp[1]] || Number(mp[1]) || null;
  if (!preco && Number(ctx.precoOferta) > 0) preco = Number(ctx.precoOferta);
  const itens = []; const visto = new Set();
  const poe = (nome, art, verbo) => { const k = norm(nome); if (!k || visto.has(k)) return; visto.add(k); itens.push({ nome, art: artigoDe(art, nome), verbo: verbo || null, possui: possui(inv, nome) }); };
  for (const i of inv) if (norm(i).length >= 4 && tn.includes(norm(i))) poe(i.toLowerCase(), '', null);
  RX_ITEM.lastIndex = 0; let m;
  while ((m = RX_ITEM.exec(t))) {
    const pal = m[3].split(/\s+/); while (pal.length > 1 && FIM_ITEM.has(norm(pal[pal.length - 1]))) pal.pop();
    if (pal.length > 1 && /^d[aeo]s?$/i.test(pal[pal.length - 1])) pal.pop();
    const cabeca = norm(pal[0]); if (cabeca.length < 4 || NAO_ITEM.has(cabeca) || PARADAS.has(cabeca) || /^\d/.test(cabeca)) continue;
    const verbo = /^(vender|entregar|trazer|devolver|buscar|achar|encontrar|roubar|pegar|levar|guardar|esconder|comprar|consertar|destruir|queimar)$/i.test(m[1]) ? m[1].toLowerCase() : null;
    poe(pal.join(' ').toLowerCase(), m[2], verbo);
  }
  const favor = /\bfavor\b|\bajud|preciso que|precisamos que|\bservico\b|\btarefa\b|\bem troca\b|fa[cç]a isso|\bpe[cç]o\b/.test(tn);
  const ameaca = /\bsenao\b|se arrepend|\bmato\b|\bmatar\b|\bcorto\b|\bquebro\b|chamo (?:a|os) guardas?|chamar (?:a|os) guardas?|ultim[ao] (?:aviso|chance)|\bsuma\b|sumam|fora daqui|nao volte|pagar caro|\bamea[cç]|\blamina\b|vai sangrar/.test(tn);
  const pista = /\bsegredo|\brastro|\bpista\b|\bvi (?:algo|alguem)|\bouvi\b|\bdizem\b|\bboato|\bsumiu|desaparec|\bescond|\bmentiu|\bestranh|\bvulto|\bpegadas?\b|\bmarcas?\b|ninguem sabe/.test(tn);
  const pergunta = /\?\s*["”]?$/.test(t) || /\?/.test(t.slice(-60));
  const frases = t.split(/(?<=[.!?…])\s+/).filter(Boolean);
  const chave = (rx) => frases.find((f) => rx.test(norm(f)));
  const foco = ameaca ? chave(/senao|arrepend|mato|matar|guardas?|ultim|suma|fora daqui|nao volte|caro|amea|lamina|sangrar/) : pista ? chave(/segredo|rastro|pista|\bvi\b|ouvi|dizem|boato|sumiu|desaparec|escond|mentiu|estranh|vulto|pegada|marca|ninguem/) : pergunta ? [...frases].reverse().find((f) => /\?/.test(f)) : frases[frases.length - 1];
  const tom = !t ? 'nada' : ameaca ? 'ameaca' : preco ? 'comercio' : favor ? 'pedido' : pista ? 'investigacao' : pergunta ? 'pergunta' : 'conversa';
  return { texto: t, preco, itens, favor, ameaca, pista, pergunta, guarda: /guardas?\b/.test(tn), tom, citacao: citar(foco || t, 46) };
}

/** Nota pelo contexto: dificuldade da abordagem + relação com o NPC + ajuste da situação. A faixa exibida segue a nota. */
function notaDe(dif, ctx, ajuste) {
  const rel = Number((ctx.npc && ctx.npc.relacao) || 0);
  const n = clamp((BASE[dif] || 6) + (rel <= -2 ? 2 : rel === -1 ? 1 : rel >= 2 ? -2 : rel === 1 ? -1 : 0) + (ajuste || 0), 1, 19);
  return { nota: n, dificuldade: difDaNota(n) };
}
function op(ctx, texto, pericia, dif, porque, extra) { const e = extra || {}; const aj = e.ajuste || 0; delete e.ajuste; return Object.assign({ texto, tipo: 'acao', pericia, porque }, notaDe(dif, ctx, aj), e); }
const moedasTxt = (n) => `${n} ${n === 1 ? 'moeda' : 'moedas'}`;

/** Opções tiradas da fala e do estado do grupo. Devolve [] quando não há fala para ancorar. */
function gerar(ctx) {
  ctx = ctx || {}; const s = sinais(ctx.fala, ctx); if (s.tom === 'nada') return [];
  const n = primeiroNome(ctx.npc && ctx.npc.nome); const moedas = Math.max(0, Number(ctx.moedas) || 0);
  const it = s.itens[0] || null; const nomeIt = it && `${it.art} ${it.nome}`; const ferido = ctx.ferido ? 1 : 0;
  const o = [];
  if (s.tom === 'ameaca') {
    o.push(op(ctx, `Acalmar ${n} antes que cumpra o que disse: “${s.citacao}”`, 'Persuasão', 'complexa', 'baixar a tensão com palavras'));
    o.push(op(ctx, `Sustentar o olhar de ${n} e avisar que ameaça tem troco.`, 'Intimidação', 'complexa', 'responder à ameaça com outra', { ajuste: ferido, risco: 'Se falhar, a conversa vira briga.' }));
    o.push(op(ctx, `Observar se ${n} blefa ou se vai mesmo fazer o que promete.`, 'Intuição', 'media', 'medir se a ameaça é real'));
    o.push(op(ctx, `Recuar devagar, sem dar as costas a ${n}.`, 'Percepção', 'simples', 'sair de olho nas mãos dele', { rompe: true, risco: s.guarda ? `${n} avisa a guarda e não conversa mais com você.` : `${n} fica de sobreaviso e não conversa mais com você.` }));
  } else if (s.tom === 'comercio') {
    const p = s.preco;
    if (moedas >= p) o.push(op(ctx, `Pagar as ${moedasTxt(p)} a ${n} e cobrar a conversa prometida.`, 'Negociação', 'simples', 'fechar o preço que ele pediu'));
    else o.push(op(ctx, `Admitir a ${n} que só tem ${moedasTxt(moedas)} e propor pagar o resto depois.`, 'Persuasão', 'media', `faltam ${moedasTxt(p - moedas)} para o preço`, { ajuste: 1 }));
    if (it && it.possui) o.push(op(ctx, `Oferecer ${nomeIt} a ${n} no lugar das moedas.`, 'Negociação', 'media', 'trocar o que você carrega pelo preço'));
    else if (it && s.favor && it.verbo) o.push(op(ctx, `Topar o favor de ${it.verbo} ${nomeIt}, mas exigir ver a peça primeiro.`, 'Investigação', 'media', 'avaliar o que ele quer passar adiante'));
    else if (it) o.push(op(ctx, `Perguntar a ${n} de quem é ${nomeIt} e quem viria reclamar.`, 'Intuição', 'media', 'notar o que ele esconde na oferta'));
    if (p >= 2 && moedas >= 1) o.push(op(ctx, `Pechinchar com ${n}: ${moedasTxt(Math.max(1, Math.floor(p / 2)))} agora, o resto se a conversa valer.`, 'Negociação', 'complexa', 'discutir o preço', { ajuste: -1 }));
    else o.push(op(ctx, `Peitar ${n}: ${moedasTxt(p)} por uma conversa é abuso, e ele vai falar de graça.`, 'Intimidação', 'complexa', 'forçar a mão do vendedor', { ajuste: ferido, risco: 'Se falhar, a relação com ele piora.' }));
    if (it && it.possui && o.length < MAX) o.push(op(ctx, `Esconder ${nomeIt} e negar a ${n} que está com você.`, 'Prestidigitação', 'complexa', 'sumir com o item antes que ele veja'));
    o.push(op(ctx, `Recusar o preço e dar as costas a ${n}.`, 'Intuição', 'simples', 'saber a hora de largar um mau negócio', { rompe: true, risco: `${n} retira a oferta e guarda a desfeita.` }));
  } else if (s.tom === 'pedido') {
    o.push(op(ctx, it && it.verbo ? `Aceitar o pedido de ${n} (${it.verbo} ${nomeIt}) e combinar a paga antes.` : `Aceitar o que ${n} pede, mas combinar a paga antes: “${s.citacao}”`, 'Negociação', 'media', 'pôr preço no favor'));
    if (it && it.possui) o.push(op(ctx, `Mostrar ${nomeIt} a ${n} e ver como ele reage.`, 'Intuição', 'media', 'ler o interesse dele no item'));
    else if (it) o.push(op(ctx, `Perguntar a ${n} onde está ${nomeIt} e por que ele mesmo não vai atrás.`, 'Investigação', 'media', 'achar o furo no pedido'));
    else o.push(op(ctx, `Perguntar a ${n} por que não resolve isso sozinho.`, 'Intuição', 'simples', 'entender o que ele ganha com o pedido'));
    o.push(op(ctx, `Dizer não ao pedido de ${n}, sem rodeios.`, 'Persuasão', 'simples', 'recusar sem virar inimigo', { rompe: true, risco: `${n} não pede duas vezes: essa porta se fecha.` }));
  } else if (s.tom === 'investigacao') {
    o.push(op(ctx, `Pressionar ${n} por detalhes: “${s.citacao}”. Onde, quando, quem viu?`, 'Investigação', 'media', 'tirar fatos de um relato vago'));
    o.push(op(ctx, `Notar se ${n} viu isso mesmo ou só repete o que ouviu.`, 'Intuição', 'media', 'separar testemunho de boato'));
    if (it) o.push(op(ctx, it.possui ? `Mostrar ${nomeIt} a ${n} e perguntar se reconhece.` : `Perguntar a ${n} onde ${nomeIt} apareceu pela última vez.`, 'Investigação', 'media', 'seguir o item citado'));
    else if (moedas >= 1) o.push(op(ctx, `Pôr ${moedasTxt(Math.min(moedas, 2))} na mesa para ${n} contar o resto.`, 'Negociação', 'simples', 'pagar pela parte que falta'));
    o.push(op(ctx, `Agradecer a ${n} e ir conferir com os próprios olhos o que ele contou.`, 'Percepção', 'media', 'checar a pista no lugar', { risco: 'A conversa acaba aqui; o que ele não disse fica para depois.' }));
  } else if (s.tom === 'pergunta') {
    o.push(op(ctx, `Responder a verdade à pergunta de ${n}: “${s.citacao}”`, 'Persuasão', 'simples', 'ganhar confiança com franqueza'));
    o.push(op(ctx, `Desconversar e devolver a pergunta a ${n}.`, 'Enganação', 'media', 'esconder o jogo', { risco: 'Se ele perceber, passa a desconfiar.' }));
    o.push(op(ctx, `Medir por que ${n} quer saber isso antes de responder.`, 'Intuição', 'media', 'ler a intenção por trás da pergunta'));
  } else {
    o.push(op(ctx, `Pedir que ${n} explique melhor: “${s.citacao}”`, 'Persuasão', 'simples', 'puxar o fio do que ele acabou de dizer'));
    o.push(op(ctx, `Notar o que ${n} deixou de dizer ao falar disso.`, 'Intuição', 'media', 'ouvir o que ficou de fora'));
  }
  const perm = typeof ctx.permitida === 'function' ? ctx.permitida : () => true;
  return validar(o.filter((x) => perm(x.pericia) && x.texto.length <= 140), ctx).ok.slice(0, MAX);
}

const ENTREGA = '(?:entreg|ofere[cç]|mostr|empenh|troc|sac|empunh|us)[a-zà-ÿ]*';
/** Confere uma lista: tira molde genérico, repetição, item que o grupo não tem e texto solto da cena. */
function validar(opcoes, ctx, opts) {
  ctx = ctx || {}; opts = opts || {};
  const s = sinais(ctx.fala, ctx); const inv = (ctx.inventario || []).map(nomeItem).filter(Boolean);
  const nomeNpc = radicais(ctx.npc && ctx.npc.nome);
  const cena = radicais([ctx.fala, ctx.narracao, ctx.acao, ctx.objetivo].filter(Boolean).join(' '));
  const dita = radicais([ctx.fala, ctx.narracao].filter(Boolean).join(' ')); // o que foi dito agora: só isso justifica "deixar X e seguir para Y"
  const semNome = (set) => new Set([...set].filter((x) => !nomeNpc.has(x)));
  const ok = [], rejeitadas = [];
  for (const o of Array.isArray(opcoes) ? opcoes : []) {
    const texto = String((o && o.texto) || '').trim(); if (!texto) continue;
    const tn = norm(texto); const rad = semNome(radicais(texto));
    const fora = (motivo) => rejeitadas.push({ texto, motivo });
    if (PROIBIDAS.some((rx) => rx.test(texto))) { fora('molde genérico'); continue; }
    const sn = texto.match(SAIDA_NEUTRA);
    if (sn && ![...radicais(sn[1])].some((x) => dita.has(x))) { fora('saída sem relação com a fala'); continue; }
    const naoTem = s.itens.find((i) => !i.possui && new RegExp(`(?:${ENTREGA}\\s+(?:a|o|as|os|minha|meu|nossa|nosso)\\s+|\\b(?:minha|meu|nossa|nosso)\\s+)${norm(i.nome).replace(/[^a-z0-9 ]/g, '')}`).test(tn));
    const meu = tn.match(/\b(?:minha|meu|nossa|nosso)\s+([a-z-]{4,}(?:\s+d[aeo]s?\s+[a-z-]+)?)/);
    const posse = meu && /^(?:espada|adaga|arco|machado|lanca|escudo|chave|amuleto|anel|pocao|mapa|tocha|corda|cajado|martelo|faca|livro|pergaminho|elmo|capa|bolsa|frasco|moeda)/.test(meu[1]) && !possui(inv, meu[1]) && !possui(inv, meu[1].split(' ')[0]);
    if (naoTem || posse) { fora('item que o grupo não tem'); continue; }
    if (cena.size) {
      const liga = [...rad].some((x) => cena.has(x)) || (s.preco && new RegExp(`\\b${s.preco}\\b`).test(tn));
      const citaNpc = [...radicais(texto)].some((x) => nomeNpc.has(x));
      if (!liga && (opts.estrito || !citaNpc)) { fora('sem ligação com a cena'); continue; }
    }
    const dup = ok.find((p) => { const a = semNome(radicais(p.texto)); const inter = [...rad].filter((x) => a.has(x)).length; const uni = new Set([...rad, ...a]).size; return norm(p.texto) === tn || (uni > 0 && inter / uni >= 0.6); });
    if (dup) { fora('repete outra opção'); continue; }
    ok.push(o);
  }
  return { ok, rejeitadas };
}

/** Lista final do turno: confere o que veio, completa com opções ancoradas na fala e entrega de 2 a 4.
 *  opts.local: o motor por regras põe as opções da fala na frente; a IA só é completada quando sobram menos de 2. */
function fechar(opcoes, ctx, opts) {
  ctx = ctx || {}; opts = opts || {};
  const base = Array.isArray(opcoes) ? opcoes : [];
  if (ctx.emCombate) return { opcoes: base.slice(0, MAX), rejeitadas: [], geradas: 0 };
  const v = validar(base, ctx, { estrito: Boolean(opts.local) });
  const ger = gerar(ctx); let lista; let geradas = 0;
  const junta = (a, b) => { const r = validar(a.concat(b), ctx).ok; return r; };
  if (opts.local && ger.length >= MIN) { lista = ger.slice(0, MAX); geradas = lista.length; if (lista.length < 3) lista = junta(lista, v.ok).slice(0, 3); }
  else if (v.ok.length >= MIN) lista = v.ok.slice(0, MAX);
  else { lista = junta(v.ok, ger).slice(0, MAX); geradas = lista.length - v.ok.length; }
  if (lista.length < MIN) lista = junta(lista, base.filter((o) => o && o.texto && !PROIBIDAS.some((rx) => rx.test(o.texto)))).slice(0, MAX);
  return { opcoes: lista, rejeitadas: v.rejeitadas, geradas };
}

G.CREscolhas = { MIN, MAX, PROIBIDAS, sinais, gerar, validar, fechar, notaDe, nomeItem };
})(typeof window !== 'undefined' ? window : globalThis);
