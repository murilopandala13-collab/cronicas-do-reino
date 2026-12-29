// Crônicas do Reino — conta do jogador: tags e conquistas (v23).
// Módulo puro: sem DOM, sem relógio próprio (o tempo vem no evento). Serve no navegador e no Node.
(function (g) {
  'use strict';
  const FIXAS = [
    { id: 'aventureiro', nome: 'Aventureiro', como: 'Toda conta começa com esta.' },
    { id: 'anfitriao', nome: 'Anfitrião da Taverna', como: 'Abra uma mesa.' },
    { id: 'explorador', nome: 'Explorador de Campanhas', como: 'Participe de 3 campanhas diferentes ou conclua uma.' },
    { id: 'mestre', nome: 'Mestre da História', como: 'Leve até o fim uma campanha que você abriu.' },
  ];
  const EXPLORADOR_MIN = 3, MAX_REG = 200;
  const limpo = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const novo = () => ({ v: 1, tag: 'aventureiro', ocultarTag: false, divino: false, sentou: {}, criou: {}, concluiu: {} });
  function migrar(p) {
    const b = novo(), e = obj(p);
    const r = { ...b, tag: typeof e.tag === 'string' ? e.tag.slice(0, 80) : b.tag, ocultarTag: e.ocultarTag === true, divino: e.divino === true, sentou: { ...obj(e.sentou) }, criou: { ...obj(e.criou) }, concluiu: {} };
    // v24: preferências do jogador (som, texto, narrador) viajam com a conta. Só pares curtos de texto.
    const pf = Object.entries(obj(e.prefs)).filter(([k, v]) => /^cr-[a-z-]{2,24}$/.test(k) && typeof v === 'string' && v.length <= 40).slice(0, 24);
    if (pf.length) { r.prefs = Object.fromEntries(pf); r.prefsT = Number(e.prefsT) || 0; }
    for (const [k, v] of Object.entries(obj(e.concluiu))) r.concluiu[k] = { nome: limpo(obj(v).nome, 60) || 'sem nome', t: Number(obj(v).t) || 0, criador: obj(v).criador === true };
    return r;
  }
  const nomeHeroi = (nome) => 'Herói da Campanha ' + (limpo(nome, 60) || 'sem nome');
  /** Tags desbloqueadas, sempre derivadas do que a conta registrou. */
  function tags(p) {
    const e = migrar(p), l = [{ id: 'aventureiro', nome: FIXAS[0].nome, fixa: true }];
    // DIVINO: só o dono do site. O campo "divino" é carimbado pelo servidor a cada gravação do perfil.
    if (e.divino) l.unshift({ id: 'divino', nome: 'DIVINO', exclusiva: true });
    const nCriou = Object.keys(e.criou).length, nConc = Object.keys(e.concluiu).length;
    const nPart = new Set([...Object.keys(e.sentou), ...Object.keys(e.concluiu)]).size;
    if (nCriou >= 1) l.push({ id: 'anfitriao', nome: FIXAS[1].nome, fixa: true });
    if (nPart >= EXPLORADOR_MIN || nConc >= 1) l.push({ id: 'explorador', nome: FIXAS[2].nome });
    if (Object.values(e.concluiu).some((c) => c.criador)) l.push({ id: 'mestre', nome: FIXAS[3].nome });
    for (const [mesa, c] of Object.entries(e.concluiu).sort((a, b) => a[1].t - b[1].t)) l.push({ id: 'heroi:' + mesa, nome: nomeHeroi(c.nome), campanha: c.nome });
    return l;
  }
  const bloqueadas = (p) => { const tem = new Set(tags(p).map((t) => t.id)); return FIXAS.filter((f) => !tem.has(f.id)); };
  /** A tag que aparece ao lado do nome; cai em "Aventureiro" se a escolhida não existe mais. */
  function tagAtiva(p) { const l = tags(p), e = migrar(p); return l.find((t) => t.id === e.tag) || l.find((t) => t.id === 'aventureiro'); }
  function escolher(p, id) { const e = migrar(p); if (tags(e).some((t) => t.id === id)) e.tag = id; return e; }
  function podar(o) { const ks = Object.keys(o); if (ks.length <= MAX_REG) return o; const fica = ks.sort((a, b) => (Number(o[b]) || 0) - (Number(o[a]) || 0)).slice(0, MAX_REG); return Object.fromEntries(fica.map((k) => [k, o[k]])); }
  /** Registra um fato da conta. ev: { tipo: 'sentou' | 'criou' | 'concluiu', mesa, nome?, criador?, t }. */
  function registrar(p, ev) {
    const e = migrar(p), antes = new Set(tags(e).map((t) => t.id)), mesa = limpo(obj(ev).mesa, 60), t = Number(obj(ev).t) || 0;
    let mudou = false;
    if (mesa && /^[A-Za-z0-9_-]+$/.test(mesa)) {
      if (ev.tipo === 'sentou' && !e.sentou[mesa]) { e.sentou[mesa] = t || 1; e.sentou = podar(e.sentou); mudou = true; }
      else if (ev.tipo === 'criou' && !e.criou[mesa]) { e.criou[mesa] = t || 1; e.criou = podar(e.criou); mudou = true; }
      else if (ev.tipo === 'concluiu' && !e.concluiu[mesa]) { e.concluiu[mesa] = { nome: limpo(ev.nome, 60) || 'sem nome', t, criador: ev.criador === true }; mudou = true; }
    }
    const novas = mudou ? tags(e).filter((x) => !antes.has(x.id)) : [];
    return { perfil: e, mudou, novas };
  }
  const E_MAIL = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[A-Za-z]{2,24}$/;
  const emailValido = (s) => typeof s === 'string' && s.length <= 254 && E_MAIL.test(s.trim());
  g.CRConta = { FIXAS, EXPLORADOR_MIN, novo, migrar, tags, bloqueadas, tagAtiva, escolher, registrar, nomeHeroi, emailValido };
})(typeof window !== 'undefined' ? window : globalThis);
