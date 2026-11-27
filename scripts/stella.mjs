/**
 * A marca da LZdev em vetor: uma stella octangula (dois tetraedros
 * entrelaçados), com as coordenadas medidas pixel a pixel no logo original
 * (scripts/images/logo-lzdev.png, 480×480). Serve só para a animação de
 * desenho; depois dela entra a própria imagem original.
 *
 * Construção, como no logo:
 *   tetraedro de pé       triângulo externo A·LL·LR + o triângulo invertido
 *                         que liga os pontos médios dos lados dele
 *   tetraedro invertido   UL·UR·B, com as três arestas que vão dos vértices
 *                         ao centro C (o "Y")
 *   arestas escondidas    o logo não desenha o que fica atrás das faces da
 *                         frente: a horizontal de cima some dentro do
 *                         triângulo de pé, e os lados UL→B / UR→B somem entre
 *                         as "asas" e a base.
 */
export const SIZE = 480
export const STROKE = 14

const A = [239.5, 16.5]
const LL = [28, 352]
const LR = [451, 352]
const UL = [27, 124.5]
const UR = [452, 124.5]
const B = [239.5, 463]
const C = [239.5, 242]

const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]

/** Interseção das retas p1p2 e p3p4. */
function cross(p1, p2, p3, p4) {
  const [x1, y1] = p1, [x2, y2] = p2, [x3, y3] = p3, [x4, y4] = p4
  const d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
  const a = x1 * y2 - y1 * x2, b = x3 * y4 - y3 * x4
  return [(a * (x3 - x4) - (x1 - x2) * b) / d, (a * (y3 - y4) - (y1 - y2) * b) / d]
}

const Ml = mid(A, LL), Mr = mid(A, LR), Mb = mid(LL, LR)

/**
 * Traços na ordem em que são desenhados. `stage` agrupa o que entra junto:
 * 0 tetraedro de pé · 1 partes visíveis do invertido · 2 triângulo interno · 3 o "Y".
 */
export const strokes = [
  { stage: 0, closed: true, pts: [A, LL, LR] },
  { stage: 1, pts: [cross(UL, B, A, LL), UL, cross(UL, UR, A, LL)] },
  { stage: 1, pts: [cross(UR, B, A, LR), UR, cross(UL, UR, A, LR)] },
  { stage: 1, pts: [cross(UL, B, LL, LR), B, cross(UR, B, LL, LR)] },
  { stage: 2, closed: true, pts: [Ml, Mr, Mb] },
  { stage: 3, pts: [UL, C] },
  { stage: 3, pts: [UR, C] },
  { stage: 3, pts: [C, B] },
]

export const toPath = (s) =>
  'M' + s.pts.map(([x, y]) => `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`).join('L') + (s.closed ? 'Z' : '')
