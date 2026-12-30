/** Tekrarlanabilir rastgele sayı ve 3B gürültü. */
export function rastgele(tohum: number) {
  let a = tohum >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const P = new Uint8Array(512)
const V = new Float32Array(256)
{
  const r = rastgele(7)
  const s = Array.from({ length: 256 }, (_, i) => i)
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [s[i], s[j]] = [s[j], s[i]] }
  for (let i = 0; i < 512; i++) P[i] = s[i & 255]
  for (let i = 0; i < 256; i++) V[i] = r() * 2 - 1
}
const f = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
/** -1..1 arası yumuşak değer gürültüsü */
export function gurultu(x: number, y: number, z: number) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z)
  const u = f(x - X), v = f(y - Y), w = f(z - Z)
  const h = (i: number, j: number, k: number) => V[P[P[P[(X + i) & 255] + ((Y + j) & 255)] + ((Z + k) & 255)]]
  const l = (a: number, b: number, t: number) => a + (b - a) * t
  return l(l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v),
    l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v), w)
}
