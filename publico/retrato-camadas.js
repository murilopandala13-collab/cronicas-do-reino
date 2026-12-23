/*!
 * Crônicas do Reino - camadas extras do retrato (roupas, barbas, acessórios, maquiagem, marcas e traços de raça).
 * Desenho próprio do projeto, feito para ficar por cima do rosto no estilo Lorelei (quadro de 100x100, rosto em 3/4).
 * Global: CRCamadas. Script clássico, sem dependências.
 */
(function (G) {
'use strict';
const hex = (c, p) => (/^#[0-9a-f]{6}$/i.test(c) ? c : p);
/** Mistura duas cores (t = 0 devolve a, t = 1 devolve b). */
const mix = (a, b, t) => { const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16); const f = (s) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t).toString(16).padStart(2, '0'); return '#' + f(16) + f(8) + f(0); };
const esc = (c, t = 0.3) => mix(c, '#000000', t), cla = (c, t = 0.3) => mix(c, '#ffffff', t);
const OL = 'stroke="#000" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"';
const FINO = 'stroke="#000" stroke-width=".9" stroke-linejoin="round" stroke-linecap="round"';
const TRACO = (cor, l = 1.2) => `fill="none" stroke="${cor}" stroke-width="${l}" stroke-linecap="round" stroke-linejoin="round"`;

/* Posição real do rosto (medida no navegador): olhos em x≈47,5 e 66 (y≈47), nariz x 58-64, boca x 51-65 (y≈60-66), orelha x 24-33.
 * Os desenhos abaixo foram feitos num rosto mais largo; estes ajudantes levam cada peça para o lugar certo. */
const FX = (s, dy = 0.5) => (s ? `<g transform="translate(17 ${dy}) scale(.82 1)">${s}</g>` : '');
const JW = (s) => `<g transform="translate(6.5 0) scale(.95 1)">${s}</g>`;
const OR = (s) => `<g transform="translate(5 -3)">${s}</g>`;
const BG = () => BIGODE;

/* ---------------- roupas (ombros, de y=84 para baixo) ---------------- */
const TORSO = 'M11 101Q14 87 37 84Q49 93 63 84Q86 87 89 101Z';
const GOLA = 'M37 84Q49 93 63 84';
const ROUPAS = {
  tunica: (c) => `<path d="${TORSO}" fill="${c}" ${OL}/><path d="${GOLA}" ${TRACO(esc(c, .45), 2)}/><path d="M49.5 91.5V101M46 95l7 2M46 99l7 2" ${TRACO(esc(c, .5), 1)}/>`,
  armadura: (c) => { const m = mix(c, '#aab4c0', .55), e = esc(m, .35); return `<path d="${TORSO}" fill="${m}" ${OL}/><path d="M36 84Q49 96 64 84L66 89Q49 101 34 89Z" fill="${e}" ${FINO}/><path d="M9 101Q8 86 24 84Q35 86 35 96Q28 92 20 95Q13 97 12 101Z" fill="${cla(m, .25)}" ${OL}/><path d="M91 101Q92 86 76 84Q65 86 65 96Q72 92 80 95Q87 97 88 101Z" fill="${cla(m, .25)}" ${OL}/><circle cx="20" cy="90" r="1.2" fill="${e}"/><circle cx="80" cy="90" r="1.2" fill="${e}"/><circle cx="50" cy="96.5" r="1.3" fill="${cla(m, .5)}" ${FINO}/>`; },
  manto: (c) => `<path d="${TORSO}" fill="${c}" ${OL}/><path d="M36 84Q40 94 49.5 99Q41 100 30 97Q29 88 36 84Z" fill="${cla(c, .18)}" ${OL}/><path d="M64 84Q60 94 49.5 99Q58 100 70 97Q71 88 64 84Z" fill="${cla(c, .18)}" ${OL}/>`,
  couro: (c) => { const k = mix(c, '#6b4a2e', .55); return `<path d="${TORSO}" fill="${k}" ${OL}/><path d="${GOLA}" ${TRACO(esc(k, .45), 2)}/><path d="M24 86L62 101H52L20 88Z" fill="${esc(k, .4)}" ${FINO}/><rect x="38" y="91.5" width="5" height="4.5" rx="1" transform="rotate(22 40 94)" fill="#d9b85a" ${FINO}/><path d="M16 93l3 8M84 93l-3 8" ${TRACO(esc(k, .5), .9)}/>`; },
  jaqueta: (c) => `<path d="${TORSO}" fill="${c}" ${OL}/><path d="M40 86Q49 93 60 86L57 101H43Z" fill="#ece6da" ${FINO}/><path d="M37 84L44 101H33L30 87Z" fill="${cla(c, .2)}" ${OL}/><path d="M63 84L56 101H67L70 87Z" fill="${cla(c, .2)}" ${OL}/><path d="M22 92v9M78 92v9" ${TRACO(esc(c, .4), 1)}/>`,
  moletom: (c) => `<path d="M30 87Q32 76 49.5 78Q68 76 70 87Q60 92 49.5 92Q40 92 30 87Z" fill="${esc(c, .25)}" ${OL}/><path d="${TORSO}" fill="${c}" ${OL}/><path d="${GOLA}" ${TRACO(esc(c, .45), 2.4)}/><path d="M45 91v7M54 91v7" ${TRACO('#ece6da', 1.1)}/><circle cx="45" cy="98.5" r=".9" fill="#ece6da"/><circle cx="54" cy="98.5" r=".9" fill="#ece6da"/>`,
  social: (c) => `<path d="${TORSO}" fill="${c}" ${OL}/><path d="M39 85Q49 93 61 85L56 101H44Z" fill="#f3efe6" ${FINO}/><path d="M37 84L49.5 92L44 96Z" fill="#fff" ${FINO}/><path d="M63 84L49.5 92L56 96Z" fill="#fff" ${FINO}/><path d="M48 92.5h3.4l1.6 8.5h-6.6Z" fill="${esc(c, .5)}" ${FINO}/>`,
  traje: (c) => { const b = cla(c, .55); return `<path d="${TORSO}" fill="${esc(c, .15)}" ${OL}/><path d="M35 84Q49 97 65 84L66 88Q49 101 34 88Z" fill="${c}" ${FINO}/><path d="M18 92h14M68 92h14M49.5 95v6" ${TRACO(b, 1.4)}/><circle cx="49.5" cy="94.5" r="1.8" fill="${b}" ${FINO}/>`; },
  robe: (c) => `<path d="${TORSO}" fill="${c}" ${OL}/><path d="M36 84Q43 95 49.5 101H44Q36 94 33 86Z" fill="#d9b85a" ${FINO}/><path d="M64 84Q57 95 50.5 101H56Q64 94 67 86Z" fill="#d9b85a" ${FINO}/><circle cx="22" cy="95" r="2.6" ${TRACO(cla(c, .5), .9)}/><path d="M20.4 95h3.2M22 93.4v3.2" ${TRACO(cla(c, .5), .8)}/>`,
  vestido: (c, pele) => `<path d="${TORSO}" fill="${pele}" ${OL}/><path d="M11 101Q13 92 24 88Q36 99 49.5 98Q63 99 76 88Q87 92 89 101Z" fill="${c}" ${OL}/><path d="M24 88Q36 99 49.5 98Q63 99 76 88" ${TRACO(cla(c, .45), 1.4)}/>`,
  colete: (c) => `<path d="${TORSO}" fill="#ece6da" ${OL}/><path d="${GOLA}" ${TRACO('#b9b0a0', 1.6)}/><path d="M27 86Q36 92 46 101H13Q15 89 27 86Z" fill="${c}" ${OL}/><path d="M73 86Q64 92 54 101H87Q85 89 73 86Z" fill="${c}" ${OL}/><circle cx="43.5" cy="97" r=".9" fill="#d9b85a"/><circle cx="56.5" cy="97" r=".9" fill="#d9b85a"/>`,
  quimono: (c) => `<path d="${TORSO}" fill="${c}" ${OL}/><path d="M37 84L56 101H48L33 87Z" fill="${cla(c, .5)}" ${OL}/><path d="M63 84L44 101H52L67 87Z" fill="${cla(c, .35)}" ${OL}/>`,
  capa: (c) => `<path d="${TORSO}" fill="${esc(c, .35)}" ${OL}/><path d="M8 101Q9 86 30 84Q44 90 44 101Z" fill="${c}" ${OL}/><path d="M92 101Q91 86 70 84Q56 90 56 101Z" fill="${c}" ${OL}/><path d="M43 93h14" ${TRACO('#d9b85a', 1.6)}/><circle cx="43" cy="93" r="2.2" fill="#d9b85a" ${FINO}/><circle cx="57" cy="93" r="2.2" fill="#d9b85a" ${FINO}/>`,
  regata: (c, pele) => `<path d="${TORSO}" fill="${pele}" ${OL}/><path d="M28 101Q28 92 34 86Q41 97 49.5 97Q58 97 66 86Q72 92 72 101Z" fill="${c}" ${OL}/>`,
  uniforme: (c) => `<path d="${TORSO}" fill="${c}" ${OL}/><path d="M36 84Q49 95 64 84L65 88Q49 99 35 88Z" fill="${esc(c, .4)}" ${FINO}/><path d="M13 90L29 86L30 90L14 94Z" fill="#d9b85a" ${FINO}/><path d="M87 90L71 86L70 90L86 94Z" fill="#d9b85a" ${FINO}/><circle cx="49.5" cy="96" r="1" fill="#d9b85a"/><circle cx="49.5" cy="99.6" r="1" fill="#d9b85a"/>`,
};

/* ---------------- barbas e bigodes próprios (os dois do Lorelei continuam existindo) ---------------- */
const BIGODE = 'M41 61.2Q46 57.6 50.6 60.2Q55.4 57.6 61 61.2Q55.5 63.4 50.6 61.8Q46 63.4 41 61.2Z';
const BARBAS = {
  bigode: (c) => FX(`<path d="${BIGODE}" fill="${c}" ${FINO}/>`, -2.7),
  bigodao: (c) => FX(`<path d="M37.5 60.5Q44 56.4 50.6 60.2Q57.2 56.4 64.5 60.5Q66.6 58.6 65 56Q69 59.5 65.4 63Q58 65.2 50.6 61.9Q43.5 65.2 36.6 63Q33 59.5 37 56Q35.4 58.6 37.5 60.5Z" fill="${c}" ${FINO}/>`, -2.7),
  cavanhaque: (c) => FX(`<path d="${BIGODE}" fill="${c}" ${FINO}/><path d="M44.5 70.5Q50.6 68.4 57 70.5Q58 78 51.5 81.5Q45.4 79 44.5 70.5Z" fill="${c}" ${FINO}/>`, -2.7),
  mosca: (c) => FX(`<path d="M48.2 70.8Q50.6 69.8 53 70.8L50.8 75.6Z" fill="${c}" ${FINO}/>`, -2.7),
  costeletas: (c) => JW(`<path d="M27.4 49Q30 58 33.6 67Q28.6 64.5 26.4 57Z" fill="${c}" ${FINO}/><path d="M68.8 50Q68.4 58 65.4 66Q69.6 62 70 55Z" fill="${c}" ${FINO}/>`),
  porfazer: (c) => JW(`<path d="M28.6 59Q32 77 50.6 81Q65 78.6 68.4 60Q62 70.6 50.6 71.6Q38 70.6 28.6 59Z" fill="${c}" opacity=".32"/>`) + FX(`<path d="${BIGODE}" fill="${c}" opacity=".32"/>`, -2.7),
  ferradura: (c) => FX(`<path d="M41 61.2Q46 57.6 50.6 60.2Q55.4 57.6 61 61.2Q62.6 68 60.4 75L57.6 74.4Q59 68 58 63.4Q54 62.6 50.6 61.8Q47 62.6 44 63.4Q43 68 44.6 74.4L41.8 75Q39.4 68 41 61.2Z" fill="${c}" ${FINO}/>`, -2.7),
  longa: (c) => JW(`<path d="M28 57.5Q29 80 50.6 98Q69 82 69 58Q63 69.4 50.6 69.4Q38 69.4 28 57.5Z" fill="${c}" ${OL}/><path d="M42 78Q46 88 50.6 93M59 78Q55 88 50.6 93" ${TRACO(esc(c, .35), .8)}/>`) + FX(`<path d="${BIGODE}" fill="${c}" ${FINO}/>`, -2.7),
  trancada: (c) => JW(`<path d="M28 57.5Q30 76 44 84L42 97L50.6 100L59 97L57.6 84Q69 76 69 58Q63 69.4 50.6 69.4Q38 69.4 28 57.5Z" fill="${c}" ${OL}/><path d="M43.4 86h14.4M43 91h15.4" ${TRACO('#d9b85a', 1.7)}/>`) + FX(`<path d="${BIGODE}" fill="${c}" ${FINO}/>`, -2.7),
};

/* ---------------- acessórios de cabeça ---------------- */
const CABECA_FUNDO = {
  capuz: (c) => `<path d="M12 62Q8 10 48 3Q88 10 84 62Q86 84 72 96H24Q10 84 12 62Z" fill="${esc(c, .2)}" ${OL}/><path d="M20 60Q18 20 48 12Q78 20 76 60Q78 78 68 90H28Q18 78 20 60Z" fill="${esc(c, .55)}"/>`,
};
const CABECA = {
  coroa: (c) => `<path d="M29 25L27 9L37 17L44 6L51 17L59 7L64 18L73 10L70 25Q50 19.5 29 25Z" fill="${c}" ${OL}/><path d="M29.5 24.6Q50 19.4 69.6 24.6" ${TRACO(esc(c, .35), 1.2)}/><circle cx="44" cy="15.5" r="1.7" fill="#c2325a" ${FINO}/><circle cx="59" cy="16" r="1.7" fill="#3a7bd5" ${FINO}/>`,
  tiara: (c) => `<path d="M28.5 31Q48 21.5 69.5 29.5" ${TRACO('#000', 2.6)}/><path d="M28.5 31Q48 21.5 69.5 29.5" ${TRACO(c, 1.5)}/><path d="M49.5 20.5L52.6 24.6L49.5 28.4L46.4 24.6Z" fill="#6fd3e8" ${FINO}/>`,
  faixa: (c) => `<path d="M27.4 30.5Q48 22 70.4 29.2L70.6 33.6Q48 26.4 27.8 35Z" fill="${c}" ${OL}/>`,
  bandana: (c) => `<path d="M27 30Q48 16 71 28.4L70.6 33.6Q48 24 27.6 35Z" fill="${c}" ${OL}/><path d="M27.4 32L17 30L21 37ZM27.6 33.4L18 41L25 41Z" fill="${c}" ${OL}/><circle cx="40" cy="25.4" r=".9" fill="${cla(c, .6)}"/><circle cx="52" cy="23.4" r=".9" fill="${cla(c, .6)}"/><circle cx="63" cy="25.6" r=".9" fill="${cla(c, .6)}"/>`,
  mago: (c) => `<path d="M30 24Q38 8 60 1Q58 12 68 23Q48 15 30 24Z" fill="${c}" ${OL}/><path d="M12 28Q48 13 86 27Q48 34 12 28Z" fill="${esc(c, .18)}" ${OL}/><path d="M31.4 22.6Q48 16 66.8 21.6" ${TRACO('#d9b85a', 2)}/><path d="M46 8.4l1.2 2.6 2.8.3-2.1 1.9.6 2.8-2.5-1.4-2.5 1.4.6-2.8-2.1-1.9 2.8-.3Z" fill="#f4d35e"/>`,
  aventureiro: (c) => { const k = mix(c, '#7a5a3a', .6); return `<path d="M31 23Q32 7 48 6Q66 7 68 22Q48 16.5 31 23Z" fill="${k}" ${OL}/><path d="M8 28Q48 14 90 27Q48 35 8 28Z" fill="${esc(k, .2)}" ${OL}/><path d="M31.6 21Q48 15 67.4 20" ${TRACO(esc(k, .55), 2)}/>`; },
  elmo: (c) => { const m = mix(c, '#aab4c0', .6); return `<path d="M24.6 42Q21 7 48 5Q75 7 72.4 42L68 41Q68.6 28 48 27Q29.4 28 29.4 42Z" fill="${m}" ${OL}/><path d="M46.4 5.4Q49 16 48.6 27M24.4 30Q48 22 72.6 30" ${TRACO(esc(m, .35), 1.1)}/><path d="M52 26.6h3.6l.6 17.6h-3.4Z" fill="${m}" ${OL}/>`; },
  laco: (c) => `<path d="M33 17L22 10L23 24Z" fill="${c}" ${OL}/><path d="M33 17L44 10L43 24Z" fill="${c}" ${OL}/><circle cx="33" cy="17" r="2.6" fill="${esc(c, .25)}" ${FINO}/>`,
  pena: (c) => `<path d="M25 42Q10 26 19 5Q31 20 29 41Z" fill="${c}" ${OL}/><path d="M26.6 41Q20 24 19.6 8" ${TRACO(esc(c, .45), .9)}/>`,
  flores: (c) => [[30, 28], [38, 23.4], [47, 21], [56.4, 21.6], [65, 25.4]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3.4" fill="${i % 2 ? cla(c, .45) : c}" ${FINO}/><circle cx="${x}" cy="${y}" r="1.2" fill="#f4d35e"/>`).join('') + `<path d="M26 31q3-5 6-1M68 27q3-3 3 2" ${TRACO('#3f8a4a', 1.6)}/>`,
  chifres: () => `<path d="M34 23Q23 15 26 2Q36 9 41 20Z" fill="#e9dcc0" ${OL}/><path d="M60 22Q71 13 68 1Q58 9 54 20Z" fill="#e9dcc0" ${OL}/><path d="M28.6 9q3 1 4.6 3.6M66 8q-3 1.4-4.4 4" ${TRACO('#a8987a', .9)}/>`,
  halo: (c) => `<ellipse cx="48" cy="7" rx="17" ry="3.8" ${TRACO('#000', 3)}/><ellipse cx="48" cy="7" rx="17" ry="3.8" ${TRACO(c, 1.8)}/>`,
};

/* ---------------- acessórios de rosto ---------------- */
const FACE = {
  tapaolho: () => `<path d="M27 41Q50 33 73.4 39.6" ${TRACO('#000', 1.7)}/>` + FX(`<path d="M30 43Q37 39.4 44.6 42.6Q45.4 51 38 53.6Q30.4 52 30 43Z" fill="#1c1a1a" ${FINO}/>`),
  mascara: (c) => FX(`<path fill-rule="evenodd" d="M27.6 42Q37 36.6 48 41.6Q57 38.6 68 41Q70 50 60.6 52.4Q53.6 52.6 49.8 47.4Q44.6 53.6 36 53.6Q27.6 51.4 27.6 42ZM32.4 46.6Q37 42.4 42 46.6Q37 50 32.4 46.6ZM56 46.6Q60.2 42.8 64.4 46.6Q60.2 49.8 56 46.6Z" fill="${esc(c, .45)}" ${FINO}/>`),
  monoculo: (c) => FX(`<circle cx="60.2" cy="46.6" r="6.6" fill="#cfe8ff" fill-opacity=".25" stroke="#000" stroke-width="2.3"/><circle cx="60.2" cy="46.6" r="6.6" ${TRACO(c, 1.2)}/><path d="M66 50Q70 60 67 72" ${TRACO(c, .8)}/>`),
  argola: (c) => FX(`<path d="M53.4 56.6a2.2 2.2 0 1 0 3.6 1.6" ${TRACO('#000', 1.8)}/><path d="M53.4 56.6a2.2 2.2 0 1 0 3.6 1.6" ${TRACO(c, 1)}/>`),
  curativo: () => FX(`<g transform="translate(-13 7)"><path d="M48.4 48.4L58 50L57.4 53.8L47.8 52.2Z" fill="#f0dcc0" ${FINO}/><path d="M51.6 49.4l-.5 3M54.6 49.9l-.5 3" ${TRACO('#c9ad86', .7)}/></g>`),
  palha: () => FX(`<path d="M56 65L74 71" ${TRACO('#000', 1.9)}/><path d="M56 65L74 71" ${TRACO('#e2c66a', 1)}/>`),
};

/* ---------------- pescoço ---------------- */
const PESCOCO = {
  colar: (c) => `<path d="M38 85.4Q49.5 95.4 62 85.4" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray=".1 3"/><circle cx="49.8" cy="92.4" r="2" fill="${c}" ${FINO}/>`,
  amuleto: (c) => `<path d="M39 85Q49.5 96 61 85" ${TRACO('#3a2a1c', .9)}/><path d="M49.8 91.4L52.6 95L49.8 99L47 95Z" fill="${c}" ${FINO}/>`,
  cachecol: (c) => `<path d="M33 81Q49.5 91 66 81L67 89Q49.5 99 32 89Z" fill="${c}" ${OL}/><path d="M57 92L62 101H54L52 94Z" fill="${esc(c, .2)}" ${OL}/><path d="M38 86.4l1 5M46 89l.4 5M54 89l-.4 5M61 86.6l-1 5" ${TRACO(esc(c, .4), .8)}/>`,
  gargantilha: () => `<path d="M39.4 80.4Q49 84.4 58.6 80.4L58.8 83.4Q49 87.4 39.2 83.4Z" fill="#1c1a1a" ${FINO}/><circle cx="49" cy="84.6" r="1.2" fill="#d9b85a"/>`,
};

/* ---------------- maquiagem e marcas ---------------- */
const MAQ = {
  sombra: (c) => `<ellipse cx="37" cy="44.8" rx="6" ry="2.5" fill="${c}" opacity=".55"/><ellipse cx="60.2" cy="45" rx="4.8" ry="2.3" fill="${c}" opacity=".55"/>`,
  delineado: () => `<path d="M32 48L28 44.6M64.8 47.8L68 45" ${TRACO('#000', 1.3)}/>`,
  blush: (c) => `<ellipse cx="33.4" cy="56" rx="5" ry="3" fill="${c}" opacity=".34"/><ellipse cx="63" cy="56" rx="3.8" ry="2.8" fill="${c}" opacity=".34"/>`,
  guerra: (c) => `<path d="M29 52.4l9.4 2M29.4 56l9 2M58.6 54.4l7.6-1.6M58.8 58l7.2-1.6" ${TRACO(c, 1.8)}/>`,
  faixaolhos: (c) => `<path d="M27.6 45.4Q48 41.6 69.6 44.8L69.4 51Q48 48 28 52Z" fill="${c}" opacity=".5"/>`,
};
const MARCAS = {
  cicatrizolho: (p) => `<path d="M34.4 37.4L40.2 55.6" ${TRACO(esc(p, .42), 1.3)}/><path d="M35.6 41.2l2.6-.8M37.4 50.4l2.6-.8" ${TRACO(esc(p, .42), .8)}/>`,
  cicatrizbochecha: (p) => `<path d="M58 54.6L66.4 59.6" ${TRACO(esc(p, .42), 1.3)}/><path d="M60.6 55l-1.2 2.4M63.6 56.8l-1.2 2.4" ${TRACO(esc(p, .42), .8)}/>`,
  cicatrizboca: (p) => `<path d="M56.6 59.6L59.4 69" ${TRACO(esc(p, .42), 1.3)}/>`,
  cicatriztesta: (p) => `<path d="M42 27.6l5 2.4-3 2 5 2.4" ${TRACO(esc(p, .42), 1.2)}/>`,
  pinta: () => `<circle cx="59.4" cy="61.4" r=".95" fill="#2a1a12"/>`,
  tatuagem: () => `<path d="M27.6 46.6q3.4 3 2 7.4q3.4-2.4 5.6.4M29 57.4q2.4 1.6 1.4 4.6" ${TRACO('#2f4a6b', 1.3)}/>`,
  olheiras: (p) => `<ellipse cx="37" cy="51.4" rx="5.4" ry="1.7" fill="${esc(p, .5)}" opacity=".4"/><ellipse cx="60.2" cy="51.4" rx="4.4" ry="1.6" fill="${esc(p, .5)}" opacity=".4"/>`,
  runas: () => `<path d="M44.6 26l2 3.4-2 3.4M49.4 25.4v7M49.4 28.8l2.8-2.6M54.6 26l-2 3.4h4" ${TRACO('#6fd3e8', 1)}/>`,
};

/* ---------------- traços de raça ---------------- */
const ORELHA_FERA = {
  ponta: (c) => `<path d="M26.4 27L26 3L43 17Z" fill="${c}" ${OL}/><path d="M29.4 21L29.4 10L37 17Z" fill="${cla(c, .5)}"/><path d="M56 17L70 2L72.6 25Z" fill="${c}" ${OL}/><path d="M61.4 17L68 8.6L69 19.6Z" fill="${cla(c, .5)}"/>`,
  redonda: (c) => `<circle cx="30" cy="14" r="7.6" fill="${c}" ${OL}/><circle cx="30" cy="14.6" r="3.6" fill="${cla(c, .45)}"/><circle cx="66" cy="13" r="7.6" fill="${c}" ${OL}/><circle cx="66" cy="13.6" r="3.6" fill="${cla(c, .45)}"/>`,
  longa: (c) => `<path d="M30 22Q22 2 31 1.4Q40 3 39.4 20Z" fill="${c}" ${OL}/><path d="M32 18Q28 7 31.6 5.4Q36 8 36.4 18Z" fill="${cla(c, .5)}"/><path d="M56.6 20Q57 2 65.4 1.4Q73 3 66.4 22Z" fill="${c}" ${OL}/><path d="M60 18Q60.6 7 64.6 5.4Q68 8 64 19Z" fill="${cla(c, .5)}"/>`,
  galhada: () => `<path d="M34 22Q28 12 22 4M30 14l-8 1M27 9l-1-7M62 21Q68 11 75 3M66.6 13l8 1M70 8l1-7" ${TRACO('#000', 3.6)}/><path d="M34 22Q28 12 22 4M30 14l-8 1M27 9l-1-7M62 21Q68 11 75 3M66.6 13l8 1M70 8l1-7" ${TRACO('#e9dcc0', 2)}/>`,
  tufo: (c) => `<path d="M27 26L23 8L37 19Z" fill="${c}" ${OL}/><path d="M60 19L74 6L71.6 25Z" fill="${c}" ${OL}/>`,
  dragao: (c) => `<path d="M34 23Q25 14 28 2Q37 10 41 20Z" fill="#e9dcc0" ${OL}/><path d="M60 22Q70 13 67.6 1Q58 9 54 20Z" fill="#e9dcc0" ${OL}/><path d="M26 49L12 43L18 52L11 55L20 59Z" fill="${c}" ${OL}/>`,
};
ORELHA_FERA.nenhuma = () => '';
const TIPO_ORELHA = { corvo: 'tufo', ave: 'tufo', cavalo: 'ponta', sapo: 'nenhuma', raposa: 'ponta', lobo: 'ponta', gato: 'ponta', tigre: 'ponta', urso: 'redonda', texugo: 'redonda', rato: 'redonda', coelho: 'longa', cervo: 'galhada', coruja: 'tufo', dragao: 'dragao' };
const BIGODES_FERA = `<path d="M62 60l10-2.4M62 62.4l10 .6M40 61l-9-1.6M40 63.4l-9 1.4" ${TRACO('#000', .7)}/>`;
const RACA_FRENTE = {
  elfo: (p) => OR(`<path d="M26.4 48.4Q14 41 7 29Q10.6 47 17.6 60Q23 64.4 27 60Z" fill="${p}" ${OL}/><path d="M24 51Q17 46.4 12.6 39.6" ${TRACO(esc(p, .35), .9)}/>`),
  meioorc: (p) => `<path d="M35 50Q25 46 16.5 39Q19 52 26.5 62Q31 65.5 35.5 61Z" fill="${p}" ${OL}/><path d="M31.5 53Q25.5 50 21.5 45.5" ${TRACO(esc(p, .4), .9)}/><path d="M52.2 66.2L53.6 60.6L55.2 66.2ZM60.8 66.2L62.2 61L63.7 66.2Z" fill="#fffbe9" ${FINO}/>`,
  pequenino: (p) => OR(`<path d="M25.6 49.4Q19 45.4 16.6 40.6Q18 50.4 20 56.6Z" fill="${p}" ${OL}/>`),
  anao: () => '',
  humano: () => '',
  fera: (p, esp, cab) => { const t = TIPO_ORELHA[esp] || 'ponta'; return ORELHA_FERA[t](t === 'galhada' ? '' : cab) + FX(`<ellipse cx="55.4" cy="56.8" rx="2.2" ry="1.5" fill="#1b120c"/>` + (['gato', 'tigre', 'rato', 'raposa', 'coelho', 'lobo'].includes(esp) ? BIGODES_FERA : '') + (esp === 'tigre' ? `<path d="M28.6 52l5 1.4M28.8 56l5 1M66.6 53l-4.4 1.2M66.4 56.8l-4.4 1" ${TRACO('#2a1a12', 1.2)}/>` : '')); },
};
/** Transformação do rosto por raça (anões mais largos e baixos; pequeninos com a cabeça menor). */
const ESCALA = { anao: 'translate(48 93) scale(1.1 .93) translate(-48 -93)', pequenino: 'translate(48 93) scale(.9) translate(-48 -93)', meioorc: 'translate(48 93) scale(1.05 1.02) translate(-48 -93)' };

const ROTULOS = {
  cabelo: { lisoLongo: 'Liso longo', lisoFranja: 'Liso com franja', lisoMedio: 'Liso médio', lisoPreso: 'Liso preso' },
  roupa: { tunica: 'Túnica', armadura: 'Armadura', manto: 'Manto', couro: 'Couro', jaqueta: 'Jaqueta', moletom: 'Moletom', social: 'Social', traje: 'Traje futurista', robe: 'Robe arcano', vestido: 'Vestido', colete: 'Colete', quimono: 'Quimono', capa: 'Capa', regata: 'Regata', uniforme: 'Uniforme' },
  barba: { nenhuma: 'Sem', variant01: 'Curta', variant02: 'Cheia', bigode: 'Bigode', bigodao: 'Bigodão', cavanhaque: 'Cavanhaque', mosca: 'Mosca', costeletas: 'Costeletas', porfazer: 'Por fazer', ferradura: 'Ferradura', longa: 'Longa', trancada: 'Trançada' },
  cabeca: { nenhum: 'Sem', coroa: 'Coroa', tiara: 'Tiara', faixa: 'Faixa', bandana: 'Bandana', mago: 'Chapéu de mago', aventureiro: 'Chapéu', elmo: 'Elmo', capuz: 'Capuz', laco: 'Laço', pena: 'Pena', flores: 'Coroa de flores', chifres: 'Chifres', halo: 'Auréola' },
  face: { nenhum: 'Sem', tapaolho: 'Tapa-olho', mascara: 'Máscara', monoculo: 'Monóculo', argola: 'Argola no nariz', curativo: 'Curativo', palha: 'Palha na boca' },
  pescoco: { nenhum: 'Sem', colar: 'Colar', amuleto: 'Amuleto', cachecol: 'Cachecol', gargantilha: 'Gargantilha' },
  maq: { batom: 'Batom', sombra: 'Sombra', delineado: 'Delineado', blush: 'Blush', guerra: 'Pintura de guerra', faixaolhos: 'Faixa nos olhos' },
  marcas: { sardas: 'Sardas', cicatrizolho: 'Cicatriz no olho', cicatrizbochecha: 'Cicatriz na bochecha', cicatrizboca: 'Cicatriz na boca', cicatriztesta: 'Cicatriz na testa', pinta: 'Pinta', tatuagem: 'Tatuagem', olheiras: 'Olheiras', runas: 'Runas na testa' },
};

/**
 * Monta as camadas. o = { roupa, barba, cabeca, face, pescoco, maq:[], marcas:[] };
 * cores = { pele, cabelo, roupa, acess, maq }. Devolve { fundo, frente, escala }:
 * "fundo" vai antes do rosto, "frente" depois, e "escala" é o transform do rosto (ou '').
 */
// ===== Atualização 21: cabelos lisos desenhados aqui (o estilo Lorelei tem poucos). Sem contorno, como os cabelos originais. =====
const escuro = (h, k = 0.7) => { const n = parseInt(h.slice(1), 16); const f = (x) => Math.round(x * k).toString(16).padStart(2, '0'); return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255); };
const fios = (d, c) => `<path d="${d}" stroke="${escuro(c)}" stroke-width=".6" stroke-linecap="round" fill="none" opacity=".6"/>`;
const CABELO_EXTRA = {
  lisoLongo: {
    tras: (c) => `<path d="M21 44Q20 13 50 12.5Q80 13 80 44L83 97H17Z" fill="${escuro(c, 0.86)}"/>`,
    frente: (c) => `<path d="M26.5 50Q22 16 51 15.5Q77 16 77.5 46L74.5 46Q74 34 66 27Q54 29 44 38Q38 44 36.5 54L35.5 84H25.5Q27.5 66 26.5 50Z" fill="${c}"/><path d="M74 40Q77.5 58 76.5 84H71.5Q74 62 72.5 44Z" fill="${c}"/>` + fios('M66 27Q52 22 40 30M30 50Q29 66 30 82M33 46Q32 64 33 82M75 50Q76 66 74.5 82', c),
  },
  lisoFranja: {
    tras: (c) => `<path d="M21 44Q20 13 50 12.5Q80 13 80 44L83 97H17Z" fill="${escuro(c, 0.86)}"/>`,
    frente: (c) => `<path d="M26.5 50Q22 16 51 15.5Q77 16 77.5 46L74.5 46L74 38.5Q58 41.5 38 39L36.5 54L35.5 84H25.5Q27.5 66 26.5 50Z" fill="${c}"/><path d="M74 40Q77.5 58 76.5 84H71.5Q74 62 72.5 44Z" fill="${c}"/>` + fios('M44 29V39.4M52 28.5V40M60 29V40.2M67.5 30.5V39.6M30 50Q29 66 30 82M75 50Q76 66 74.5 82', c),
  },
  lisoMedio: {
    tras: (c) => `<path d="M22 44Q20 13 50 12.5Q80 13 79.5 44L81.5 77Q66 81.5 50 81.5Q33 81.5 18.5 77Z" fill="${escuro(c, 0.86)}"/>`,
    frente: (c) => `<path d="M27 48Q23 16 51 15.5Q77 16 77.5 46L79 76.5H72.5Q75 58 73 42Q72 33 67.5 27.5Q56 27 46 34Q39 39 37 48L36.5 77.5H24Q28 62 27 48Z" fill="${c}"/>` + fios('M67.5 27.5Q54 22 41 29M30 48Q29 62 29 76M33.5 46Q33 62 33 76M76 48Q77 62 76 75', c),
  },
  lisoPreso: {
    tras: (c) => `<path d="M24 44Q22 14 50 13Q78 14 78 42L76 58Q50 64 24 58Z" fill="${escuro(c, 0.86)}"/>`,
    frente: (c) => `<path d="M28 47Q23 16 51 15.5Q77 16 77 42L74.5 42Q73 33 66.5 27Q54 28 45 35Q39 40 36.5 48L31 47.5Z" fill="${c}"/>` + fios('M66.5 27Q52 21 38 30M72 31Q60 22 44 25', c),
    sobre: (c, ac) => `<path d="M27.5 62Q21.5 67 21.5 79Q21.5 90 25.5 99H34.5Q31 88 31.5 78Q32 68 30.5 62Z" fill="${c}"/><rect x="24.6" y="60.6" width="7.4" height="3.2" rx="1.6" fill="${ac}"/>` + fios('M26 68Q24.5 80 28 97M29 68Q28 82 31.5 97', c),
  },
};
function camadas(o, cores, raca, especie) {
  const pele = hex(cores.pele, '#d9a67a'), cab = hex(cores.cabelo, '#3b2416'), roupa = hex(cores.roupa, '#8b2e2a'), ac = hex(cores.acess, '#e0b040'), mq = hex(cores.maq, '#c2325a');
  const lista = (v) => (Array.isArray(v) ? v : []);
  let fundo = '', frente = '', cabelo = '';
  const cx = CABELO_EXTRA[o.cabelo]; if (cx) { fundo += cx.tras(cab); cabelo = cx.frente(cab); }
  if (CABECA_FUNDO[o.cabeca]) fundo += CABECA_FUNDO[o.cabeca](roupa);
  for (const k of lista(o.marcas)) if (MARCAS[k]) frente += FX(MARCAS[k](pele));
  for (const k of lista(o.maq)) if (MAQ[k]) frente += FX(MAQ[k](mq));
  if (RACA_FRENTE[raca]) frente += RACA_FRENTE[raca](pele, especie, cab);
  // A roupa sobe e alarga para sempre cobrir a base do pescoço, em qualquer formato de rosto.
  frente += `<g transform="translate(50 101) scale(1.14 1.3) translate(-50 -101)">${(ROUPAS[o.roupa] || ROUPAS.tunica)(roupa, pele)}${PESCOCO[o.pescoco] ? PESCOCO[o.pescoco](ac) : ""}</g>`;
  // Por cima da roupa e dos adereços de pescoço: barba, depois acessórios de rosto e de cabeça.
  let topo = (cx?.sobre ? cx.sobre(cab, ac) : '') + (BARBAS[o.barba] ? BARBAS[o.barba](cab) : '');
  if (FACE[o.face]) topo += FACE[o.face](ac);
  if (CABECA[o.cabeca]) topo += CABECA[o.cabeca](o.cabeca === 'faixa' || o.cabeca === 'bandana' || o.cabeca === 'laco' || o.cabeca === 'pena' || o.cabeca === 'flores' || o.cabeca === 'mago' || o.cabeca === 'aventureiro' ? hex(cores.acess, '#b3412f') : ac);
  return { fundo, cabelo, frente, topo, escala: ESCALA[raca] || '' };
}

G.CRCamadas = {
  camadas, ROTULOS,
  LISTAS: { cabeloExtra: Object.keys(CABELO_EXTRA), roupa: Object.keys(ROUPAS), barbaExtra: Object.keys(BARBAS), cabeca: ['nenhum', ...Object.keys(CABECA), 'capuz'], face: ['nenhum', ...Object.keys(FACE)], pescoco: ['nenhum', ...Object.keys(PESCOCO)], maq: ['batom', ...Object.keys(MAQ)], marcas: ['sardas', ...Object.keys(MARCAS)] },
};
})(typeof window !== 'undefined' ? window : globalThis);
