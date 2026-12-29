// v30: os modelos mais rápidos às vezes devolvem JSON com defeito pequeno (vírgula sobrando, chave sem aspas,
// quebra de linha crua dentro do texto, resposta cortada no fim). Em vez de jogar a resposta fora, consertamos.

/** Uma passada pelo texto: normaliza o que dá e devolve também os pontos onde é seguro cortar. */
function varrer(t) {
  let out = '', emTexto = false, escape = false; const pilha = [], cortes = [];
  const tiraVirgula = () => { const m = /,\s*$/.exec(out); if (m) out = out.slice(0, m.index); };
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (emTexto) {
      if (escape) { out += c; escape = false; continue; }
      if (c === '\\') { out += c; escape = true; continue; }
      if (c === '"') { emTexto = false; out += c; continue; }
      if (c === '\n') { out += '\\n'; continue; }
      if (c === '\r') continue;
      if (c === '\t') { out += '\\t'; continue; }
      out += c; continue;
    }
    if (c === '"') { emTexto = true; out += c; continue; }
    if (c === '{' || c === '[') { pilha.push(c); out += c; continue; }
    if (c === '}' || c === ']') { tiraVirgula(); pilha.pop(); out += c; if (!pilha.length) break; continue; }
    if (c === ',') { cortes.push({ pos: out.length, pilha: pilha.slice() }); out += c; continue; }
    if (c === '/' && t[i + 1] === '/') { while (i < t.length && t[i] !== '\n') i++; continue; }   // comentário de linha
    if (/[A-Za-z_]/.test(c)) {   // chave sem aspas (ou true/false/null)
      let j = i; while (j < t.length && /[\w-]/.test(t[j])) j++;
      const palavra = t.slice(i, j); let k = j; while (k < t.length && /\s/.test(t[k])) k++;
      out += t[k] === ':' && !['true', 'false', 'null'].includes(palavra) ? '"' + palavra + '"' : palavra; i = j - 1; continue;
    }
    out += c;
  }
  return { out, emTexto, pilha, cortes };
}
const fechar = (pilha) => pilha.slice().reverse().map((c) => (c === '{' ? '}' : ']')).join('');

/** Devolve o objeto, consertando defeitos comuns. Lança erro se não houver JSON aproveitável. */
export function lerJSONTolerante(texto) {
  const t = String(texto || '').replace(/```(?:json)?/gi, '');
  const a = t.indexOf('{'); if (a < 0) throw new Error('sem JSON');
  const bruto = t.slice(a), b = bruto.lastIndexOf('}');
  if (b > 0) { try { return JSON.parse(bruto.slice(0, b + 1)); } catch {} }
  const v = varrer(bruto);
  const tentativas = [];
  if (!v.pilha.length) tentativas.push(v.out);
  else {   // resposta cortada: fecha o que ficou aberto; se não der, volta até a última vírgula segura
    tentativas.push((v.emTexto ? v.out + '"' : v.out).replace(/[,:]\s*$/, (m) => (m.trim() === ':' ? ':null' : '')) + fechar(v.pilha));
    for (const c of v.cortes.slice(-6).reverse()) tentativas.push(v.out.slice(0, c.pos) + fechar(c.pilha));
  }
  for (const x of tentativas) { try { const o = JSON.parse(x); if (o && typeof o === 'object') return o; } catch {} }
  throw new Error('JSON sem conserto');
}
