/* Crônicas do Reino - Motor procedural de história viva
   Arquivo 1/7: núcleo (aleatório com semente, anti-repetição, limpeza de texto, artigos, verbos). */
(function (G) {
  'use strict';
  const MP = (G.MestreProc = G.MestreProc || {});

  const HAB = ['Persuasão', 'Negociação', 'Intimidação', 'Enganação', 'Intuição', 'Briga', 'Armas leves', 'Armas pesadas', 'Pontaria', 'Defesa', 'Atletismo', 'Acrobacia', 'Resistência', 'Furtividade', 'Prestidigitação', 'Arrombamento', 'Percepção', 'Investigação', 'Conhecimento', 'Medicina', 'Sobrevivência', 'Lidar com animais', 'Tecnologia', 'Magia ofensiva', 'Cura mágica', 'Ilusão'];
  const ARCANAS = ['Magia ofensiva', 'Cura mágica', 'Ilusão'];
  const CENAS = ['taverna', 'vila', 'floresta', 'estrada', 'ruinas', 'caverna', 'pantano', 'cidade', 'santuario', 'mar', 'montanha', 'acampamento', 'submarino', 'espaco', 'metropole', 'castelo', 'navio'];
  const ESPECIES = ['humano', 'raposa', 'lobo', 'urso', 'coruja', 'gato', 'texugo', 'cervo', 'coelho', 'rato', 'corvo', 'dragao', 'ave', 'sapo', 'cavalo'];
  const CLIMAS = ['aventura', 'exploracao', 'tensao', 'desconfianca', 'tristeza', 'escolha', 'misterio', 'combate', 'vitoria', 'calmo', 'taverna', 'romance', 'terror', 'comedia', 'epico', 'viagem', 'furtivo', 'boss'];

  function hash(s) { s = String(s); let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function mulberry(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const norm = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const cap = (s) => { s = String(s || ''); const i = s.search(/[A-Za-zÀ-ÿ]/); return i < 0 ? s : s.slice(0, i) + s[i].toUpperCase() + s.slice(i + 1); };
  const clamp = (n, a, b) => Math.max(a, Math.min(b, Math.trunc(Number(n) || 0)));
  const txt = (s, n) => String(s == null ? '' : s).trim().slice(0, n);
  const uniq = (a) => [...new Set(a)];

  /** Limpa o texto: pontuação dupla, espaços, maiúsculas, palavras repetidas. */
  function limpar(s) {
    s = String(s == null ? '' : s);
    s = s.replace(/\.{3,}/g, '…').replace(/…{2,}/g, '…').replace(/[ \t]+/g, ' ');
    s = s.replace(/\s+([,.;:!?…])/g, '$1');
    s = s.replace(/([,;:])\s*([,;:])+/g, '$1');
    s = s.replace(/([!?…])\.+/g, '$1').replace(/\.([!?])/g, '$1').replace(/,\s*\./g, '.').replace(/\.\s*,/g, '.').replace(/;\s*\./g, '.');
    s = s.replace(/\.{2,}/g, '.').replace(/!{2,}/g, '!').replace(/\?{2,}/g, '?');
    s = s.replace(/([.!?…])\s*(?=[“"][A-Za-zÀ-ÿ])/g, '$1 ');
    s = s.replace(/\b(de|do|da|em|no|na|que|com|e|para|por|se|um|uma|dos|das) \1\b/gi, '$1');
    s = s.replace(/(?<![A-Za-zÀ-ÿ])(em|de|por|a) (o|a|os|as)(?= [a-zà-ÿ])/g, (m, p, a) => ({ em: { o: 'no', a: 'na', os: 'nos', as: 'nas' }, de: { o: 'do', a: 'da', os: 'dos', as: 'das' }, por: { o: 'pelo', a: 'pela', os: 'pelos', as: 'pelas' }, a: { o: 'ao', a: 'à', os: 'aos', as: 'às' } })[p][a]);
    s = s.replace(/(^|[.!?…]["”]?\s+|\n\n)([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase());
    s = s.replace(/(^|\n)\s*([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase());
    s = s.replace(/([“"])\s+/g, '$1').replace(/\s+([”"])/g, '$1');
    s = s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
    return s.trim();
  }

  /** Concordância com o gênero do personagem. */
  function genero(c) {
    if (!c) return 'n';
    const i = norm((c.identidade || '') + ' ' + (c.pronomes || ''));
    if (/fem|\bela\b/.test(i) && !/nao.?bin/.test(i)) return 'f';
    if (/mascul|\bele\b/.test(i) && !/nao.?bin/.test(i)) return 'm';
    return 'n';
  }
  /** adj('cansad', g) -> cansado/cansada/cansade */
  const adj = (raiz, g) => raiz + (g === 'f' ? 'a' : g === 'n' ? 'e' : 'o');

  /** Artigos e contrações. */
  const ART = { o: ['o', 'm', 's'], a: ['a', 'f', 's'], os: ['o', 'm', 'p'], as: ['a', 'f', 'p'], um: ['um', 'm', 's'], uma: ['um', 'f', 's'], uns: ['um', 'm', 'p'], umas: ['um', 'f', 'p'] };
  function parseNP(t) {
    t = String(t || '').trim();
    const m = /^(o|a|os|as|um|uma|uns|umas)\s+(.+)$/i.exec(t);
    if (!m) return { art: '', n: t, g: 'm', pl: false, def: false };
    const a = m[1].toLowerCase(), i = ART[a];
    return { art: a, n: m[2], g: i[1], pl: i[2] === 'p', def: i[0] !== 'um' };
  }
  const CONTR = {
    de: { o: 'do', a: 'da', os: 'dos', as: 'das', um: 'de um', uma: 'de uma', uns: 'de uns', umas: 'de umas' },
    em: { o: 'no', a: 'na', os: 'nos', as: 'nas', um: 'num', uma: 'numa', uns: 'nuns', umas: 'numas' },
    a: { o: 'ao', a: 'à', os: 'aos', as: 'às', um: 'a um', uma: 'a uma', uns: 'a uns', umas: 'a umas' },
    por: { o: 'pelo', a: 'pela', os: 'pelos', as: 'pelas', um: 'por um', uma: 'por uma', uns: 'por uns', umas: 'por umas' },
    para: { o: 'para o', a: 'para a', os: 'para os', as: 'para as', um: 'para um', uma: 'para uma', uns: 'para uns', umas: 'para umas' },
    com: { o: 'com o', a: 'com a', os: 'com os', as: 'com as', um: 'com um', uma: 'com uma', uns: 'com uns', umas: 'com umas' },
    sem: { o: 'sem o', a: 'sem a', os: 'sem os', as: 'sem as', um: 'sem um', uma: 'sem uma', uns: 'sem uns', umas: 'sem umas' },
    contra: { o: 'contra o', a: 'contra a', os: 'contra os', as: 'contra as', um: 'contra um', uma: 'contra uma', uns: 'contra uns', umas: 'contra umas' },
    sobre: { o: 'sobre o', a: 'sobre a', os: 'sobre os', as: 'sobre as', um: 'sobre um', uma: 'sobre uma', uns: 'sobre uns', umas: 'sobre umas' },
  };
  function prep(p, np) {
    const x = parseNP(np);
    if (!x.art) return p + ' ' + x.n;
    const tab = CONTR[p]; if (!tab) return p + ' ' + np;
    return tab[x.art] + ' ' + x.n;
  }
  /** Variáveis de objeto para os modelos: {obj} {obj_de} {obj_em} {obj_a} {obj_com} {Obj} e plural {pl}. */
  function varsObj(np) {
    np = String(np || '').trim() || 'a situação';
    const x = parseNP(np);
    return { obj: np, obj_de: prep('de', np), obj_em: prep('em', np), obj_a: prep('a', np), obj_com: prep('com', np), obj_por: prep('por', np), obj_contra: prep('contra', np), obj_sobre: prep('sobre', np), Obj: cap(np), pl: x.pl, objn: x.n, objg: x.g };
  }

  /** Verbos: formas de 1ª pessoa, infinitivo e imperativo -> pretérito/presente de 3ª pessoa. */
  const IRREG = {
    ir: ['vou', 'vai', 'foi', 'indo'], ver: ['vejo', 'vê', 'viu', 'vendo'], dar: ['dou', 'dá', 'deu', 'dando'], pôr: ['ponho', 'põe', 'pôs', 'pondo'], por: ['ponho', 'põe', 'pôs', 'pondo'], ter: ['tenho', 'tem', 'teve', 'tendo'],
    fazer: ['faço', 'faz', 'fez', 'fazendo'], dizer: ['digo', 'diz', 'disse', 'dizendo'], trazer: ['trago', 'traz', 'trouxe', 'trazendo'], saber: ['sei', 'sabe', 'soube', 'sabendo'], querer: ['quero', 'quer', 'quis', 'querendo'],
    pedir: ['peço', 'pede', 'pediu', 'pedindo'], seguir: ['sigo', 'segue', 'seguiu', 'seguindo'], fugir: ['fujo', 'foge', 'fugiu', 'fugindo'], subir: ['subo', 'sobe', 'subiu', 'subindo'], dormir: ['durmo', 'dorme', 'dormiu', 'dormindo'],
    ouvir: ['ouço', 'ouve', 'ouviu', 'ouvindo'], sair: ['saio', 'sai', 'saiu', 'saindo'], cair: ['caio', 'cai', 'caiu', 'caindo'], construir: ['construo', 'constrói', 'construiu', 'construindo'], destruir: ['destruo', 'destrói', 'destruiu', 'destruindo'],
    ler: ['leio', 'lê', 'leu', 'lendo'], rir: ['rio', 'ri', 'riu', 'rindo'], vir: ['venho', 'vem', 'veio', 'vindo'], poder: ['posso', 'pode', 'pôde', 'podendo'], sentar: ['sento', 'senta', 'sentou', 'sentando'], medir: ['meço', 'mede', 'mediu', 'medindo'],
    conseguir: ['consigo', 'consegue', 'conseguiu', 'conseguindo'], repetir: ['repito', 'repete', 'repetiu', 'repetindo'], vestir: ['visto', 'veste', 'vestiu', 'vestindo'], preferir: ['prefiro', 'prefere', 'preferiu', 'preferindo'], cobrir: ['cubro', 'cobre', 'cobriu', 'cobrindo'], descobrir: ['descubro', 'descobre', 'descobriu', 'descobrindo'],
    atrair: ['atraio', 'atrai', 'atraiu', 'atraindo'], distrair: ['distraio', 'distrai', 'distraiu', 'distraindo'], 'esconder-se': ['me escondo', 'se esconde', 'se escondeu', 'se escondendo'], 'ficar': ['fico', 'fica', 'ficou', 'ficando'], 'proteger': ['protejo', 'protege', 'protegeu', 'protegendo'], 'acender': ['acendo', 'acende', 'acendeu', 'acendendo'], 'fingir': ['finjo', 'finge', 'fingiu', 'fingindo'], 'tossir': ['toso', 'tosse', 'tossiu', 'tossindo'],
  };
  const REGULARES = ('abrir bater procurar examinar olhar pegar empurrar puxar chutar jogar lançar atirar correr pular saltar escalar nadar mergulhar gritar chamar falar perguntar responder tentar usar acionar ativar girar tocar sentir cheirar provar beber comer levantar derrubar quebrar rasgar cortar amarrar prender soltar libertar arrombar forçar trancar fechar esconder observar vigiar espiar escutar investigar vasculhar revistar analisar estudar decifrar ler escrever desenhar mostrar entregar oferecer pagar comprar vender trocar roubar surrupiar enganar convencer persuadir ameaçar intimidar elogiar cumprimentar agradecer abraçar empurrar carregar arrastar erguer apoiar apontar mirar disparar acertar golpear atacar defender bloquear esquivar curar tratar enfaixar rezar cantar dançar assobiar imitar acalmar domar alimentar acariciar chamar convocar invocar conjurar iluminar apagar acender queimar incendiar inundar consertar montar desmontar construir instalar ligar desligar plantar colher cavar enterrar desenterrar remover erguer atravessar contornar cercar seguir rastrear perseguir interceptar emboscar acampar descansar dormir aguardar esperar pensar lembrar imaginar prometer jurar aceitar recusar propor sugerir explicar contar relatar confessar acusar interrogar questionar cobrar exigir implorar suplicar agarrar segurar apertar soprar cutucar sacudir balançar empunhar desembainhar embainhar vestir calçar abaixar levar trazer buscar procurar encontrar achar deixar largar guardar pendurar iluminar ajudar socorrer salvar resgatar proteger distrair provocar desafiar zombar rir brincar fingir disfarçar imitar medir contar somar misturar preparar cozinhar assar servir brindar temperar lamber morder soltar embarcar zarpar navegar remar velejar pilotar decolar aterrissar acoplar escanear hackear').split(/\s+/);
  const VERBOS = {}; // forma -> {inf,p3,pret,ger}
  (function montar() {
    const reg = (inf) => {
      if (IRREG[inf]) return IRREG[inf];
      const stem = inf.slice(0, -2), fim = inf.slice(-2);
      if (/(car)$/.test(inf)) { /* c -> qu só no subjuntivo; presente 1sg normal */ }
      let p1 = stem + 'o', p3, pret, ger;
      if (inf.endsWith('gar') || inf.endsWith('çar') || inf.endsWith('car')) { p1 = stem + 'o'; }
      if (fim === 'ar') { p3 = stem + 'a'; pret = stem + 'ou'; ger = stem + 'ando'; }
      else if (fim === 'er') { p3 = stem + 'e'; pret = stem + 'eu'; ger = stem + 'endo'; }
      else { p3 = stem + 'e'; pret = stem + 'iu'; ger = stem + 'indo'; }
      if (fim === 'er' && stem.endsWith('g')) p1 = stem.slice(0, -1) + 'jo';
      return [p1, p3, pret, ger];
    };
    for (const inf of uniq([...REGULARES, ...Object.keys(IRREG)])) {
      const [p1, p3, pret, ger] = reg(inf);
      const o = { inf, p1, p3, pret, ger };
      for (const f of [inf, p1]) VERBOS[norm(f)] = o;
      // imperativo ≈ 3ª pessoa do presente
      if (!VERBOS[norm(p3)]) VERBOS[norm(p3)] = o;
    }
    for (const k of ['sou', 'e', 'o', 'a', 'de', 'em', 'se', 'me', 'te', 'ao', 'ou', 'um', 'sem', 'com', 'por', 'pro', 'pra', 'tem', 'faz', 'vai', 'que', 'ate', 'nao', 'mais']) delete VERBOS[k];
  })();
  const verboDe = (palavra) => VERBOS[norm(palavra)] || null;

  /** Converte um trecho em 1ª pessoa para a 3ª pessoa do passado: "pego a corda e amarro" -> "pegou a corda e amarrou". */
  function passado3(trecho) {
    const toks = String(trecho || '').split(/(\s+)/);
    const sub = { me: 'se', meu: 'seu', minha: 'sua', meus: 'seus', minhas: 'suas', comigo: 'consigo', mim: 'si', eu: '', nos: 'se', nosso: 'seu', nossa: 'sua', nossos: 'seus', nossas: 'suas', vamos: '' };
    let convertidos = 0;
    const out = [];
    for (let i = 0; i < toks.length; i++) {
      const w = toks[i];
      if (/^\s+$/.test(w) || !w) { out.push(w); continue; }
      const limpo = w.replace(/[.,;!?"“”]/g, ''), pos = w.slice(limpo.length);
      const n = norm(limpo);
      if (n in sub) { out.push(sub[n] + pos); continue; }
      const v = VERBOS[n];
      if (v && (n === norm(v.p1) || n === norm(v.inf))) { out.push(v.pret + pos); convertidos++; continue; }
      out.push(w);
    }
    return { texto: out.join('').replace(/\s{2,}/g, ' ').trim(), convertidos };
  }

  /** Cria o contexto de aleatoriedade com semente e memória anti-repetição (proc.h). */
  function criarR(semente, proc) {
    const rnd = mulberry(hash(String(semente)));
    proc.h = proc.h || {}; proc.fr = proc.fr || [];
    const R = {
      proc, rnd,
      f: () => rnd(),
      int: (a, b) => a + Math.floor(rnd() * (b - a + 1)),
      chance: (p) => rnd() < p,
      /** Escolhe sem repetir as últimas escolhas da mesma chave. */
      pick(arr, chave) {
        if (!arr || !arr.length) return '';
        if (arr.length === 1) return arr[0];
        const k = chave || '_';
        const mem = (proc.h[k] = proc.h[k] || []);
        const ids = arr.map((x) => (hash(typeof x === 'string' ? x : JSON.stringify(x)) & 0xffff));
        const livres = []; for (let i = 0; i < arr.length; i++) if (!mem.includes(ids[i])) livres.push(i);
        const i = livres.length ? livres[Math.floor(rnd() * livres.length)] : Math.floor(rnd() * arr.length);
        mem.push(ids[i]); const lim = Math.min(10, Math.max(1, arr.length - 1)); while (mem.length > lim) mem.shift();
        const keys = Object.keys(proc.h); if (keys.length > 170) delete proc.h[keys[0]];
        return arr[i];
      },
      sample(arr, n) { const c = arr.slice(), o = []; while (c.length && o.length < n) o.push(c.splice(Math.floor(rnd() * c.length), 1)[0]); return o; },
      peso(pares) { let t = 0; for (const [, w] of pares) t += w; let x = rnd() * t; for (const [v, w] of pares) { x -= w; if (x <= 0) return v; } return pares[pares.length - 1][0]; },
      /** Preenche (a|b|c) e {var}; {v:singular|plural} concorda com vars.pl. */
      tpl(s, vars) {
        vars = vars || {};
        s = String(s);
        s = s.replace(/\{v:([^|}]*)\|([^}]*)\}/g, (m, a, b) => (vars.pl ? b : a));
        s = s.replace(/\(([^()]*\|[^()]*)\)/g, (m, g) => { const o = g.split('|'); return o[Math.floor(rnd() * o.length)]; });
        s = s.replace(/\{(\w+)\}/g, (m, k) => { const v = vars[k]; if (v == null) { (R.faltas = R.faltas || []).push(k); return ''; } return typeof v === 'function' ? v() : String(v); });
        return s;
      },
      /** Gera até n vezes e fica com a variante cujas frases não apareceram há pouco. */
      unico(gerar, n) {
        let melhor = '', pior = 1e9;
        for (let i = 0; i < (n || 6); i++) {
          const t = String(gerar() || ''); const frs = t.split(/(?<=[.!?…])\s+/).filter((x) => x.length > 14).map((x) => hash(norm(x)) & 0xfffff);
          const rep = frs.filter((h) => proc.fr.includes(h)).length;
          if (rep < pior) { pior = rep; melhor = t; }
          if (!rep) break;
        }
        for (const x of melhor.split(/(?<=[.!?…])\s+/)) if (x.length > 14) proc.fr.push(hash(norm(x)) & 0xfffff);
        while (proc.fr.length > 220) proc.fr.shift();
        return melhor;
      },
    };
    return R;
  }

  /** Diz se o conjunto de textos ecoa palavras do jogador (para medição) */
  const palavras = (s) => norm(s).split(/[^a-z0-9]+/).filter(Boolean);
  const STOP = new Set('a o as os um uma uns umas de do da dos das em no na nos nas por pelo pela para pra com sem sobre sob ate e ou mas que se eu me meu minha meus minhas voce vc seu sua seus suas ele ela eles elas nos te lhe lhes este esta esse essa isso isto aquilo aquele aquela aqui ali la ja nao sim muito mais menos tambem so quando onde como qual quem porque ao aos as pois entao ai vai vou foi ser estar esta estou tem tenho ter ha quero queria posso pode vamos fazer faco logo tipo coisa'.split(' '));

  MP.nucleo = { HAB, ARCANAS, CENAS, ESPECIES, CLIMAS, hash, mulberry, norm, cap, clamp, txt, uniq, limpar, genero, adj, parseNP, prep, varsObj, VERBOS, verboDe, passado3, criarR, palavras, STOP };
})(typeof window !== 'undefined' ? window : globalThis);
