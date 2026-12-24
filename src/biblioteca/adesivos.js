import { uri, tom, sorteio } from './svg.js'

const VINHO = '#7b2d3b', ROSA = '#c98b8b', ROSE = '#e3b5ae', CREME = '#f6ead6', MARROM = '#7a5540'
const SALVIA = '#8a9a7b', MOSTARDA = '#d1a955', AZUL = '#8fa3b0', TINTA = '#4c302d'

const traco = (d, cor = TINTA, l = 2.4, extra = '') => `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${l}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`
const forma = (d, cor, extra = '') => `<path d="${d}" fill="${cor}" ${extra}/>`
const gira = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, (360 / n) * i)).join('')
const CORACAO = 'M60 104C26 78 10 58 12 38 14 18 42 10 60 34 78 10 106 18 108 38 110 58 94 78 60 104Z'

/** Traço tremido + manchas de aquarela. */
function quadro(w, h, miolo, { tremor = 3.5, semente = 4 } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 3}" height="${h * 3}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><defs>
<filter id="t" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="${semente}"/><feDisplacementMap in="SourceGraphic" scale="${tremor}" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="a" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="3" seed="${semente + 3}" result="n"/><feColorMatrix in="n" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 1 0 0 0 -.42" result="m"/><feComposite in="m" in2="SourceAlpha" operator="in" result="luz"/><feMerge result="s"><feMergeNode in="SourceGraphic"/><feMergeNode in="luz"/></feMerge><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="${semente + 7}" result="d"/><feDisplacementMap in="s" in2="d" scale="${tremor * 1.3}" xChannelSelector="R" yChannelSelector="G"/></filter></defs>${miolo}</svg>`
}
const aq = (x) => `<g filter="url(#a)">${x}</g>`
const lapis = (x) => `<g filter="url(#t)">${x}</g>`

const folha = (x, y, ang, t, cor) => `<g transform="translate(${x} ${y}) rotate(${ang}) scale(${t})">${forma('M0 0C8 -10 24 -12 34 0 24 12 8 10 0 0Z', cor)}</g>`
const veio = (x, y, ang, t, cor) => `<g transform="translate(${x} ${y}) rotate(${ang}) scale(${t})">${traco('M2 0H28', cor, 1.2)}</g>`

function selo(c, desenho) {
  let d = 'M8 8'
  for (let i = 0; i < 9; i++) d += 'q5 7 10.4 0'
  d += 'V8'
  for (let i = 0; i < 11; i++) d += 'q-7 5.1 0 10.4'
  for (let i = 0; i < 9; i++) d += 'q-5 -7 -10.4 0'
  for (let i = 0; i < 11; i++) d += 'q7 -5.1 0 -10.4'
  return forma(d + 'Z', '#fffaf0') + `<rect x="17" y="17" width="76" height="96" fill="${tom(c, .62)}"/><rect x="17" y="17" width="76" height="96" fill="none" stroke="${c}" stroke-width="1.6"/>` + desenho
}
const carimbo = (cx, cy) => `<g opacity=".55">${traco(`M${cx - 24} ${cy}a24 24 0 1 0 48 0a24 24 0 1 0 -48 0M${cx - 18} ${cy}a18 18 0 1 0 36 0a18 18 0 1 0 -36 0`, TINTA, 1.3)}${[-7, 0, 7].map((y) => traco(`M${cx + 24} ${cy + y}q8 -5 16 0t16 0t16 0`, TINTA, 1.3)).join('')}</g>`

function asa(c, lado) {
  const s = `<g transform="translate(60 0) scale(${lado} 1)">`
  return [
    s + forma('M2 46C14 14 44 4 54 16 62 28 46 52 4 56Z', c) + forma('M3 58C26 56 46 64 42 82 36 98 12 90 2 64Z', tom(c, -.12)) + '</g>',
    s + traco('M2 46C14 14 44 4 54 16 62 28 46 52 4 56M3 58C26 56 46 64 42 82 36 98 12 90 2 64M6 48C20 32 34 22 46 20M8 53C24 46 38 38 48 32M6 62C18 68 28 76 32 84', tom(c, -.55), 1.6)
      + [[48, 14], [53, 22], [50, 32], [38, 84], [40, 74]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.7" fill="#fffaf0"/>`).join('') + '</g>',
  ]
}
const petalaRosa = (c) => [
  aq(forma('M60 14C86 10 104 30 100 54 98 78 78 92 58 90 34 90 18 72 20 50 20 28 38 14 60 14Z', c) + folha(52, 92, 120, 1.2, SALVIA) + folha(66, 92, 50, 1.2, SALVIA)),
  lapis(traco('M60 50C54 46 58 38 66 42 76 48 68 62 56 60 42 56 44 34 62 30 84 28 90 54 76 68 58 82 32 72 32 50M44 24C26 34 20 60 38 78M84 26C104 42 100 74 76 84M60 90V116M50 92L34 108M68 92L84 106', tom(c, -.5), 2)),
]

const GRUPOS = {
  Corações: [
    ['coracao-aquarela', 'Coração aquarela', 120, 116, VINHO, (c) => aq(forma(CORACAO, tom(c, .12)))],
    ['coracao-tracado', 'Coração a lápis', 120, 116, ROSA, (c) => lapis(traco(CORACAO, c, 4) + traco('M58 100C30 80 16 58 18 40 20 22 44 18 60 40 74 16 102 22 103 42 104 60 88 80 62 101', c, 2, 'opacity=".7"'))],
    ['coracao-rabiscado', 'Coração rabiscado', 120, 116, '#b0525c', (c) => `<defs><clipPath id="k"><path d="${CORACAO}"/></clipPath></defs>` + lapis(`<g clip-path="url(#k)">${traco(Array.from({ length: 15 }, (_, i) => `${i ? 'L' : 'M'}${i % 2 ? 122 : -4} ${4 + i * 8}`).join(''), c, 4)}</g>` + traco(CORACAO, c, 3.4))],
    ['coracao-costurado', 'Coração de pano', 120, 116, ROSE, (c) => aq(forma(CORACAO, c)) + lapis(traco('M60 94C32 72 20 56 21 41 23 27 44 22 60 46 76 22 97 27 99 41 100 56 88 72 60 94Z', VINHO, 2.4, 'stroke-dasharray="7 5"'))],
    ['coracoes-trio', 'Três corações', 150, 96, ROSA, (c) => aq(`<g transform="translate(0 20) scale(.5) rotate(-12)">${forma(CORACAO, c)}</g><g transform="translate(46 2) scale(.62)">${forma(CORACAO, VINHO)}</g><g transform="translate(106 22) scale(.4) rotate(14)">${forma(CORACAO, tom(c, .3))}</g>`)],
    ['coracao-flecha', 'Coração com flecha', 160, 116, '#a84452', (c) => `<g transform="translate(20 0)">${aq(forma(CORACAO, c))}</g>` + lapis(traco('M4 88L52 66M102 44L152 22M152 22L138 22M152 22L144 34M4 88L6 76M4 88L16 92M14 84L15 73M14 84L25 88', MARROM, 3))],
  ],
  Flores: [
    ['margarida', 'Margarida', 120, 120, '#fffaf0', (c) => aq(gira(13, (i, a) => `<ellipse cx="60" cy="27" rx="9" ry="23" fill="${i % 2 ? c : tom(c, -.07)}" transform="rotate(${a} 60 60)"/>`)) + lapis(gira(13, (i, a) => `<g transform="rotate(${a} 60 60)">${traco('M52 44C48 24 54 6 60 5 66 6 72 24 68 44', '#a58d73', 1.4)}</g>`)) + aq(`<circle cx="60" cy="60" r="15" fill="${MOSTARDA}"/>`)],
    ['rosa', 'Rosa', 120, 120, ROSA, (c) => petalaRosa(c).join('')],
    ['tulipa', 'Tulipa', 90, 150, '#b0525c', (c) => aq(folha(44, 132, -62, 1.7, SALVIA) + folha(44, 134, -118, 1.5, tom(SALVIA, -.12)) + forma('M22 22C30 26 36 18 45 10 54 18 60 26 68 22 74 48 66 68 45 70 24 68 16 48 22 22Z', c)) + lapis(traco('M45 70C46 96 43 118 44 142M45 10C32 28 32 52 45 70M45 10C58 28 58 52 45 70M22 22C16 48 24 68 45 70 66 68 74 48 68 22', tom(c, -.45), 1.8))],
    ['lavanda', 'Raminho de lavanda', 80, 160, '#9a86a8', (c) => lapis(traco('M40 156C42 110 36 70 40 14', SALVIA, 2.6)) + aq(Array.from({ length: 11 }, (_, i) => { const y = 14 + i * 7.5, k = 5 + Math.min(i, 5); return `<ellipse cx="${40 - k}" cy="${y}" rx="6" ry="4" fill="${c}" transform="rotate(35 ${40 - k} ${y})"/><ellipse cx="${40 + k}" cy="${y + 3}" rx="6" ry="4" fill="${tom(c, .2)}" transform="rotate(-35 ${40 + k} ${y + 3})"/>` }).join('') + folha(41, 122, -55, .9, SALVIA) + folha(40, 132, -125, .9, SALVIA))],
    ['ramo', 'Ramo de folhas', 170, 80, SALVIA, (c) => lapis(traco('M8 60C50 62 110 48 162 18', tom(c, -.35), 2.2)) + aq([[28, 61, -60], [44, 60, 30], [58, 58, -62], [76, 55, 24], [90, 51, -66], [108, 45, 18], [120, 39, -72], [138, 31, 8], [150, 25, -40]].map(([x, y, a], i) => folha(x, y, a, .8 - i * .03, i % 2 ? c : tom(c, .2))).join(''))],
    ['flor-prensada', 'Flor prensada', 110, 160, '#d9a5a0', (c) => lapis(traco('M55 62C58 96 50 124 54 154', MARROM, 2)) + aq(gira(5, (i, a) => `<g transform="rotate(${a} 55 40)">${forma('M55 40C40 30 40 8 55 6 70 8 70 30 55 40Z', i % 2 ? c : tom(c, .22), 'opacity=".88"')}</g>`) + `<circle cx="55" cy="40" r="6" fill="${MARROM}"/>` + folha(54, 108, -40, 1, '#9a8f62') + folha(53, 122, -140, 1, '#8c8055')) + lapis(gira(5, (i, a) => `<g transform="rotate(${a} 55 40)">${traco('M55 36V14', tom(c, -.35), 1)}</g>`))],
    ['florzinhas', 'Florzinhas', 150, 90, ROSE, (c) => aq([[28, 32, 1, c], [74, 50, 1.25, ROSA], [120, 28, .95, CREME], [106, 70, .7, c], [40, 74, .6, ROSA]].map(([x, y, s, k]) => `<g transform="translate(${x} ${y}) scale(${s})">${gira(5, (i, a) => `<circle cx="0" cy="-10" r="8" fill="${k}" transform="rotate(${a})"/>`)}<circle r="4.5" fill="${MOSTARDA}"/></g>`).join(''))],
    ['buque', 'Buquê', 130, 170, ROSA, (c) => aq(forma('M30 78L65 164 100 78C78 92 52 92 30 78Z', '#d9bd97') + [[34, 50, .9], [96, 50, .9], [65, 28, 1], [48, 76, .8], [82, 76, .8], [65, 56, 1.1]].map(([x, y, s], i) => folha(x, y, i * 63 - 160, 1, SALVIA) + `<g transform="translate(${x} ${y}) scale(${s})">${gira(6, (j, a) => `<circle cx="0" cy="-11" r="9" fill="${i % 2 ? c : i % 3 ? CREME : VINHO}" transform="rotate(${a})"/>`)}<circle r="5" fill="${MOSTARDA}"/></g>`).join('')) + lapis(traco('M30 78L65 164 100 78M46 100C58 108 74 108 86 98M52 114C60 120 70 120 80 112', MARROM, 1.8))],
  ],
  Estrelas: [
    ['estrela', 'Estrela', 120, 116, MOSTARDA, (c) => aq(forma('M60 8L74 43 112 45 82 69 92 106 60 85 28 106 38 69 8 45 46 43Z', c))],
    ['estrela-lapis', 'Estrela a lápis', 120, 116, TINTA, (c) => lapis(traco('M24 106L60 8 94 104 10 44 112 42 24 106', c, 3))],
    ['brilhos', 'Brilhos', 130, 120, MOSTARDA, (c) => aq([[46, 52, 1.5], [98, 30, .8], [96, 88, 1], [22, 98, .55]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})">${forma('M0 -28C3 -8 8 -3 26 0 8 3 3 8 0 28 -3 8 -8 3 -26 0 -8 -3 -3 -8 0 -28Z', c)}</g>`).join(''))],
    ['estrela-cadente', 'Estrela cadente', 170, 90, MOSTARDA, (c) => aq(`<g transform="translate(108 20) scale(.5) rotate(10)">${forma('M60 8L74 43 112 45 82 69 92 106 60 85 28 106 38 69 8 45 46 43Z', c)}</g>`) + lapis(traco('M106 40C74 40 40 50 8 72M108 54C84 56 60 64 38 78M112 66C98 70 86 74 74 82', c, 2.6))],
    ['lua', 'Lua', 110, 120, '#d8bd8a', (c) => aq(forma('M70 8C30 12 10 40 16 70 22 100 54 116 88 102 58 96 42 72 46 46 48 28 56 16 70 8Z', c)) + lapis(traco('M84 34v14M77 41h14M98 62v8M94 66h8', c, 2.2))],
  ],
  Laços: [
    ['laco', 'Laço', 150, 116, ROSA, (c) => aq(forma('M70 44C46 12 12 8 10 30 8 56 34 72 70 56Z', c) + forma('M80 44C104 12 138 8 140 30 142 56 116 72 80 56Z', c) + forma('M68 56C56 78 40 92 28 110L48 104 54 114C66 94 74 78 78 58Z', tom(c, -.1)) + forma('M82 56C92 78 108 92 122 110L102 104 96 114C84 94 76 78 72 58Z', tom(c, -.1)) + forma('M66 40C70 34 82 34 85 40 88 50 86 60 82 62 74 64 68 62 66 58 63 52 64 46 66 40Z', tom(c, -.2))) + lapis(traco('M68 46C54 34 38 28 26 30M68 54C54 54 40 54 30 48M83 46C96 34 112 28 124 30M83 54C96 54 110 54 120 48', tom(c, -.4), 1.6))],
    ['laco-fino', 'Laço de fita fina', 140, 130, VINHO, (c) => lapis(traco('M70 50C40 6 6 22 16 44 24 62 54 58 70 50 86 58 116 62 124 44 134 22 100 6 70 50M70 50C62 78 48 92 34 122M70 50C78 78 92 92 104 120', c, 4.4))],
    ['laco-xadrez', 'Laço xadrez', 150, 100, '#a84452', (c) => `<defs><pattern id="x" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="${tom(c, .7)}"/><rect width="6" height="12" fill="${c}" opacity=".5"/><rect width="12" height="6" fill="${c}" opacity=".5"/></pattern></defs>` + lapis(forma('M66 42C46 12 14 10 10 26 6 56 14 84 34 84 48 82 60 66 66 58ZM84 42C104 12 136 10 140 26 144 56 136 84 116 84 102 82 90 66 84 58Z', 'url(#x)') + forma('M62 38H88V62H62Z', c) + traco('M66 42C46 12 14 10 10 26 6 56 14 84 34 84 48 82 60 66 66 58M84 42C104 12 136 10 140 26 144 56 136 84 116 84 102 82 90 66 84 58', tom(c, -.4), 1.8))],
  ],
  Borboletas: [
    ['borboleta', 'Borboleta', 120, 104, ROSA, (c) => { const [a, b] = asa(c, 1), [d, e] = asa(c, -1); return aq(a + d) + lapis(b + e + traco('M60 38V84M60 38C56 24 50 18 44 14M60 38C64 24 70 18 76 14', TINTA, 3)) }],
    ['borboleta-azul', 'Borboleta azul', 120, 104, AZUL, (c) => { const [a, b] = asa(c, 1), [d, e] = asa(c, -1); return aq(a + d) + lapis(b + e + traco('M60 38V84M60 38C56 24 50 18 44 14M60 38C64 24 70 18 76 14', TINTA, 3)) }],
    ['borboleta-lapis', 'Borboleta a lápis', 130, 110, TINTA, (c) => lapis(traco('M66 40C74 12 106 4 116 18 122 34 98 54 68 54M68 56C94 56 104 72 98 84 88 98 70 80 67 60M62 40C50 14 24 10 18 24 14 40 36 54 62 54M62 56C44 58 34 72 40 82 50 92 60 78 63 60M65 36V80M65 36C63 26 58 20 52 18M65 36C68 26 72 20 78 18', c, 2.4) + traco('M4 104C20 90 30 104 22 108 12 108 24 92 46 96', c, 1.6, 'stroke-dasharray="4 5"'))],
  ],
  Envelopes: [
    ['envelope', 'Envelope com coração', 160, 116, '#e9d3b4', (c) => aq(forma('M8 14H152V106H8Z', c) + forma('M8 14L80 70 152 14Z', tom(c, -.1))) + lapis(traco('M8 14H152V106H8ZM8 14L80 70 152 14M8 106L62 57M152 106L98 57', MARROM, 1.9)) + `<g transform="translate(62 44) scale(.3)">${aq(forma(CORACAO, VINHO))}</g>`],
    ['envelope-aberto', 'Envelope com carta', 160, 150, ROSE, (c) => aq(forma('M8 62L80 8 152 62V142H8Z', tom(c, -.14)) + '<path d="M26 26H134V110H26Z" fill="#fffaf0"/>' + forma('M8 62L64 104 8 142ZM152 62L96 104 152 142Z', tom(c, .08)) + forma('M8 142L68 98Q80 90 92 98L152 142Z', c)) + lapis(traco('M40 44H120M40 56H116M40 68H104M66 80H98', '#a58d73', 1.6) + traco('M8 62V142H152V62M8 142L68 98Q80 90 92 98L152 142M8 62L66 100M152 62L94 100M26 74V26H134V74', tom(c, -.5), 1.8))],
    ['envelope-kraft', 'Envelope kraft', 160, 108, '#c9a57c', (c) => aq(forma('M6 8H154V100H6Z', c) + forma('M6 8H154L92 58Q80 66 68 58Z', tom(c, .14))) + lapis(traco('M6 8H154V100H6ZM6 8L68 58Q80 66 92 58L154 8', tom(c, -.5), 1.8)) + aq(`<circle cx="80" cy="58" r="15" fill="${VINHO}"/>`) + lapis(traco('M80 66C72 60 70 54 74 52 77 50 80 53 80 55 80 53 83 50 86 52 90 54 88 60 80 66Z', tom(VINHO, .45), 1.6))],
  ],
  Selos: [
    ['selo-coracao', 'Selo de coração', 110, 130, ROSA, (c) => selo(c, `<g transform="translate(27 32) scale(.47)">${aq(forma(CORACAO, VINHO))}</g><text x="55" y="104" font-family="Georgia,serif" font-size="11" fill="${TINTA}" text-anchor="middle" letter-spacing="2">AMOR</text>`)],
    ['selo-flor', 'Selo de flor', 110, 130, SALVIA, (c) => selo(c, `<g transform="translate(23 24) scale(.54)">${petalaRosa(ROSA).join('')}</g><text x="28" y="107" font-family="Georgia,serif" font-size="11" fill="${TINTA}">14</text>`)],
    ['selo-carimbado', 'Selo carimbado', 160, 130, AZUL, (c) => selo(c, `<g transform="translate(25 34) scale(.5)">${asa(MOSTARDA, 1).join('')}${asa(MOSTARDA, -1).join('')}${traco('M60 38V84', TINTA, 3)}</g>`) + lapis(carimbo(88, 92))],
    ['lacre', 'Lacre de cera', 110, 110, VINHO, (c) => lapis(forma('M56 6C74 4 84 14 94 24 108 34 106 52 102 66 100 84 86 96 70 100 54 108 36 102 24 90 8 80 4 62 8 46 10 26 24 14 38 10 44 6 50 6 56 6Z', c) + `<circle cx="55" cy="54" r="33" fill="${tom(c, -.16)}"/><circle cx="55" cy="54" r="30" fill="${tom(c, .06)}"/>`) + `<g transform="translate(34 34) scale(.35)">${lapis(traco(CORACAO, tom(c, .5), 7))}</g>`],
  ],
  Rabiscos: [
    ['sublinhado', 'Sublinhado', 180, 30, '#b0525c', (c) => lapis(traco('M6 14C50 6 110 8 174 10 120 14 70 18 30 24', c, 3.4))],
    ['seta', 'Seta', 150, 84, TINTA, (c) => lapis(traco('M8 20C30 70 70 74 84 52 92 36 72 28 68 46 64 72 104 74 138 50M138 50L118 48M138 50L128 68', c, 2.8))],
    ['circulo', 'Círculo de caneta', 160, 100, '#b0525c', (c) => lapis(traco('M88 8C40 4 6 24 8 52 10 84 60 96 100 90 140 84 158 60 148 38 138 14 90 4 46 16', c, 2.8))],
    ['espiral', 'Molinhas', 180, 40, TINTA, (c) => lapis(traco('M6 26' + 'c8 -26 26 -26 20 -4c-4 12 -14 8 -8 -4'.repeat(8) + 'c8 -10 14 -4 16 2', c, 2))],
    ['xoxo', 'XOXO', 150, 56, VINHO, (c) => lapis(traco('M8 12L34 46M34 10L8 48M58 10C40 14 40 46 58 46 76 44 76 10 56 11M86 12L110 46M110 10L86 48M130 10C114 14 114 46 130 46 146 44 146 10 128 11', c, 3.6))],
    ['parenteses', 'Tracinhos de destaque', 90, 80, MOSTARDA, (c) => lapis(traco('M45 34V8M26 40L10 18M64 40L80 18M18 58L4 54M72 58L86 54', c, 4))],
    ['ondinha', 'Ondinha', 190, 26, SALVIA, (c) => lapis(traco('M6 14' + 'q11 -16 22 0t22 0'.repeat(4), c, 3))],
  ],
  Desenhos: [
    ['cafe', 'Xícara', 130, 120, ROSE, (c) => aq(forma('M20 46H96C96 80 84 100 58 100 32 100 20 80 20 46Z', c) + '<ellipse cx="58" cy="47" rx="37" ry="7" fill="#7a5540"/>') + lapis(traco('M20 46C20 80 32 100 58 100 84 100 96 80 96 46M20 46C20 36 96 36 96 46 96 56 20 56 20 46M96 54C122 48 120 84 88 82M12 110H106M42 30C36 22 48 18 42 8M60 28C54 20 66 16 60 6M78 30C72 22 84 18 78 8', TINTA, 2.2))],
    ['camera', 'Câmera', 140, 110, ROSA, (c) => aq(forma('M10 32H44L52 16H90L98 32H130V98H10Z', c) + `<circle cx="70" cy="64" r="26" fill="${CREME}"/><circle cx="70" cy="64" r="16" fill="${MARROM}"/>`) + lapis(traco('M10 32H44L52 16H90L98 32H130V98H10ZM44 64a26 26 0 1 0 52 0a26 26 0 1 0 -52 0M54 64a16 16 0 1 0 32 0a16 16 0 1 0 -32 0M112 42h8M20 24h12', TINTA, 2.2))],
    ['cerejas', 'Cerejas', 110, 120, '#a02c3c', (c) => aq(`<circle cx="32" cy="88" r="21" fill="${c}"/><circle cx="78" cy="94" r="21" fill="${tom(c, .12)}"/>` + folha(60, 16, 12, 1.2, SALVIA)) + lapis(traco('M34 68C38 44 48 26 62 14M78 74C78 50 72 30 62 14', MARROM, 2.8))],
    ['cha-ursinho', 'Ursinho', 120, 120, '#a97c58', (c) => aq(`<circle cx="28" cy="32" r="17" fill="${c}"/><circle cx="92" cy="32" r="17" fill="${c}"/><circle cx="60" cy="64" r="44" fill="${c}"/><ellipse cx="60" cy="80" rx="19" ry="15" fill="${tom(c, .5)}"/><circle cx="28" cy="33" r="8" fill="${tom(c, .5)}"/><circle cx="92" cy="33" r="8" fill="${tom(c, .5)}"/><circle cx="32" cy="78" r="7" fill="${ROSE}"/><circle cx="88" cy="78" r="7" fill="${ROSE}"/>`) + lapis(`<circle cx="43" cy="58" r="4" fill="${TINTA}"/><circle cx="77" cy="58" r="4" fill="${TINTA}"/><ellipse cx="60" cy="73" rx="6" ry="4.4" fill="${TINTA}"/>` + traco('M60 77V83M60 83C56 89 50 88 48 84M60 83C64 89 70 88 72 84', TINTA, 2.2))],
    ['musica', 'Notas musicais', 120, 110, TINTA, (c) => lapis(`<ellipse cx="26" cy="84" rx="14" ry="10" fill="${c}" transform="rotate(-20 26 84)"/><ellipse cx="78" cy="76" rx="14" ry="10" fill="${c}" transform="rotate(-20 78 76)"/>` + traco('M39 80V26L91 14V72M39 38L91 26', c, 4) + traco('M104 40c6 -6 12 0 6 8l-6 6l-6 -6c-6 -8 2 -14 6 -8', ROSA, 2.4))],
    ['vela', 'Bolo de aniversário', 130, 130, ROSE, (c) => aq(forma('M18 66H112V116H18Z', CREME) + forma('M18 66H112V80C104 92 98 78 88 84 78 94 72 80 62 84 52 94 46 80 36 84 26 92 22 82 18 82Z', c) + forma('M60 36H70V66H60Z', AZUL) + forma('M65 12C74 22 72 32 65 32 58 32 56 22 65 12Z', MOSTARDA)) + lapis(traco('M18 66H112V116H18ZM60 66V36H70V66M65 36V30M8 118H122M18 82C22 82 26 92 36 84 46 80 52 94 62 84 72 80 78 94 88 84 98 78 104 92 112 80', TINTA, 2))],
    ['cadeado', 'Chave e coração', 150, 80, MOSTARDA, (c) => lapis(traco('M52 40H138M118 40V58M130 40V54', c, 6)) + `<g transform="translate(-2 -4) scale(.52 .74)">${lapis(traco(CORACAO, c, 10))}</g>`],
    ['nuvem', 'Nuvem', 150, 90, AZUL, (c) => aq(forma('M34 76C8 76 6 46 30 44 30 20 62 12 74 32 92 18 116 30 112 48 140 46 142 76 116 76Z', tom(c, .5))) + lapis(traco('M34 76C8 76 6 46 30 44 30 20 62 12 74 32 92 18 116 30 112 48 140 46 142 76 116 76Z', c, 2.2))],
  ],
}

// ───────── Fitas: redesenhadas no tamanho certo, para esticar sem deformar ─────────
const FITAS = [
  ['fita-lisa', 'Fita creme', '#dcc59c', () => ''],
  ['fita-rosa', 'Fita rosa', ROSA, () => ''],
  ['fita-listras', 'Fita listrada', ROSE, (c, w, h) => traco(Array.from({ length: Math.ceil((w + h) / 14) }, (_, i) => `M${i * 14 - h} ${h}L${i * 14} 0`).join(''), tom(c, -.28), 4, 'opacity=".6"')],
  ['fita-poa', 'Fita de bolinhas', VINHO, (c, w, h) => { let s = ''; for (let i = 0, x = 8; x < w; x += 12, i++) for (let y = i % 2 ? 6 : 12; y < h; y += 12) s += `<circle cx="${x}" cy="${y}" r="2.3" fill="#fff6e6" opacity=".85"/>`; return s }],
  ['fita-xadrez', 'Fita xadrez', '#a84452', (c, w, h) => { let s = ''; for (let x = 0; x < w; x += 14) s += `<rect x="${x}" width="7" height="${h}" fill="#fff6e6" opacity=".38"/>`; for (let y = 0; y < h; y += 14) s += `<rect y="${y}" width="${w}" height="7" fill="#fff6e6" opacity=".38"/>`; return s }],
  ['fita-coracoes', 'Fita de corações', CREME, (c, w, h) => { let s = ''; for (let x = 10, i = 0; x < w - 8; x += 20, i++) s += `<g transform="translate(${x - 6} ${h / 2 - 7}) rotate(${i % 2 ? 12 : -12} 6 6) scale(.12)">${forma(CORACAO, '#a84452')}</g>`; return s }],
  ['fita-flores', 'Fita florida', SALVIA, (c, w, h) => { let s = ''; for (let x = 12, i = 0; x < w - 6; x += 19, i++) s += `<g transform="translate(${x} ${h / 2 + (i % 2 ? 4 : -4)}) scale(.5)">${gira(5, (_, a) => `<circle cy="-7" r="5.4" fill="${CREME}" transform="rotate(${a})"/>`)}<circle r="3.6" fill="${MOSTARDA}"/></g>`; return s }],
  ['fita-kraft', 'Fita kraft', '#b98f63', (c, w, h) => traco(`M0 5H${w}M0 ${h - 5}H${w}`, '#fff6e6', 1.2, 'stroke-dasharray="6 5" opacity=".8"')],
]
function desenharFita(c, w, h, miolo) {
  const r = sorteio(Math.round(w * 7 + h)); const n = Math.max(4, Math.round(h / 5)); const passo = h / n
  let d = 'M0 0'
  d += `H${w}`
  for (let i = 1; i <= n; i++) d += `L${(w - (i % 2 ? 4 + r() * 2 : 0)).toFixed(1)} ${(i * passo).toFixed(1)}`
  d += 'H0'
  for (let i = n - 1; i >= 1; i--) d += `L${(i % 2 ? 4 + r() * 2 : 0).toFixed(1)} ${(i * passo).toFixed(1)}`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><defs><clipPath id="c"><path d="${d}Z"/></clipPath><linearGradient id="g" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".28"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".09"/></linearGradient></defs><g clip-path="url(#c)" opacity=".84"><rect width="${w}" height="${h}" fill="${c}"/>${miolo}<rect width="${w}" height="${h}" fill="url(#g)"/></g></svg>`
}

export const ADESIVOS = new Map()
for (const [grupo, itens] of Object.entries(GRUPOS)) {
  itens.forEach(([id, nome, w, h, cor, fn], i) => ADESIVOS.set(id, { id, nome, grupo, w, h, cor, tipo: ['Rabiscos', 'Desenhos'].includes(grupo) ? 'decoracao' : 'adesivo', svg: (c) => quadro(w, h, fn(c), { semente: i * 5 + 2 }) }))
}
for (const [id, nome, cor, fn] of FITAS) ADESIVOS.set(id, { id, nome, grupo: 'Fitas adesivas', w: 150, h: 34, cor, tipo: 'decoracao', estica: true, svg: (c, w, h) => desenharFita(c, w, h, fn(c, w, h)) })

export const GRUPOS_ADESIVOS = [...new Set([...ADESIVOS.values()].map((a) => a.grupo))]
export const CORES_ADESIVO = [VINHO, '#a84452', ROSA, ROSE, CREME, MOSTARDA, MARROM, SALVIA, AZUL, '#9a86a8', TINTA]

const prontos = new Map()
export function urlAdesivo(id, cor, w, h) {
  const a = ADESIVOS.get(id)
  if (!a) return ''
  const c = /^#[0-9a-f]{6}$/i.test(cor || '') ? cor : a.cor
  const W = a.estica ? Math.round(w || a.w) : a.w, H = a.estica ? Math.round(h || a.h) : a.h
  const chave = `${id}|${c}|${W}|${H}`
  if (!prontos.has(chave)) prontos.set(chave, uri(a.svg(c, W, H)))
  return prontos.get(chave)
}
