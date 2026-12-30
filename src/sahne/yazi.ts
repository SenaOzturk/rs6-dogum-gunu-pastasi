import * as THREE from 'three'
import { Yapi } from './yapi'
import { gurultu } from './gurultu'

/** Tam karesel uzaklık dönüşümü (Felzenszwalb), tek satır */
function satir(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array) {
  let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k])
    while (s <= z[k]) { k--; s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]) }
    k++; v[k] = q; z[k] = s; z[k + 1] = 1e20
  }
  k = 0
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]] }
}
function uzaklik(ic: (i: number) => boolean, w: number, h: number) {
  const g = new Float64Array(w * h), n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1)
  for (let i = 0; i < w * h; i++) g[i] = ic(i) ? 0 : 1e9
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; satir(f, h, d, v, z); for (let y = 0; y < h; y++) g[y * w + x] = d[y] }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; satir(f, w, d, v, z); for (let x = 0; x < w; x++) g[y * w + x] = Math.sqrt(d[x]) }
  return g
}

/** İsmi, pastanın yan yüzüne sıkılmış kabarık krema olarak kurar. */
export async function kremaYazi(isim: string, R: number, yOrta: number, aci: number) {
  const bas = [...isim][0] ?? '', kalan = isim.slice(bas.length)
  await Promise.all([document.fonts.load('100px Lobster', bas), document.fonts.load('100px Pacifico', isim)]).catch(() => {})
  const PX = 170, KEN = 12, EN = 1.56, BOY = .53
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true })!
  // Baş harf ayrı bir yazıdan ve daha iri: büyük harf olduğu ilk bakışta belli olur
  const ciz = (s: number, sx: number, sy: number) => {
    x.font = `${142 * s}px Lobster, cursive`; x.fillText(bas, sx, sy)
    const w = x.measureText(bas).width
    x.font = `${100 * s}px Pacifico, cursive`; x.fillText(kalan, sx + w - 3 * s, sy)
  }
  x.font = '142px Lobster, cursive'
  // Harflerin gerçek sınırı çizilen piksellerden bulunur; süslü kuyruklar ölçüye girmez, kesilir
  c.width = Math.ceil(x.measureText(isim).width) + 300; c.height = 400
  ciz(1, 150, 220)
  const on = x.getImageData(0, 0, c.width, 400).data
  let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0
  for (let q = 0; q < c.width; q++) for (let s = 0; s < 400; s++) if (on[(s * c.width + q) * 4 + 3] > 40) { x0 = Math.min(x0, q); x1 = Math.max(x1, q + 1); y0 = Math.min(y0, s); y1 = Math.max(y1, s + 1) }
  const sol = 150 - x0, en = x1 - x0, ust = 220 - y0, boy = y1 - y0
  const olc = Math.min(EN / en, BOY / boy) * PX
  const w = c.width = Math.ceil(en * olc) + KEN * 2, h = c.height = Math.ceil(boy * olc) + KEN * 2
  x.fillStyle = '#fff'; ciz(olc, KEN + sol * olc, KEN + ust * olc)
  const a = x.getImageData(0, 0, w, h).data, dolu = (i: number) => a[i * 4 + 3] > 127
  const dis = uzaklik(dolu, w, h), ic = uzaklik((i) => !dolu(i), w, h)
  let H = new Float64Array(w * h)
  const RM = .040, INCE = .0095
  for (let i = 0; i < w * h; i++) {
    const D = (dolu(i) ? (ic[i] - .5) / PX : -(dis[i] - .5) / PX) - INCE, k = Math.min(D, RM)
    H[i] = D > 0 ? .85 * Math.sqrt(k * (2 * RM - k)) : Math.max(-.045, D * 2.2)
  }
  // Sırttaki keskin çizgi krema gibi yumuşar
  for (let t = 0; t < 1; t++) {
    const N = H.slice()
    for (let y = 1; y < h - 1; y++) for (let q = 1; q < w - 1; q++) { const i = y * w + q; N[i] = (H[i] * 4 + (H[i - 1] + H[i + 1] + H[i - w] + H[i + w]) * 2 + H[i - w - 1] + H[i - w + 1] + H[i + w - 1] + H[i + w + 1]) / 16 }
    H = N
  }
  const y = new Yapi(), no = new Int32Array(w * h).fill(-1)
  const tepe = (i: number) => {
    if (no[i] >= 0) return no[i]
    const q = i % w, s = (i - q) / w, u = (q - w / 2) / PX, v = (h / 2 - s) / PX, t = aci + u / R
    const du = (H[i + 1] - H[i - 1]) * PX / 2, dv = (H[i - w] - H[i + w]) * PX / 2, S = Math.sin(t), K = Math.cos(t), r = R + .012 + H[i] + gurultu(u * 14, v * 14, 4) * .003
    y.p.push(S * r, yOrta + v, K * r)
    const n = new THREE.Vector3(S - du * K, -dv, K + du * S).normalize()
    y.n.push(n.x, n.y, n.z); y.u.push(u * 2, v * 2); y.c.push(1, 1, 1)
    return (no[i] = y.adet - 1)
  }
  for (let s = 1; s < h - 2; s++) for (let q = 1; q < w - 2; q++) {
    const i = s * w + q
    if (Math.max(H[i], H[i + 1], H[i + w], H[i + w + 1]) < -.03) continue
    const A = tepe(i), B = tepe(i + 1), C = tepe(i + w), D = tepe(i + w + 1)
    y.i.push(A, C, B, B, C, D)
  }
  return y
}
