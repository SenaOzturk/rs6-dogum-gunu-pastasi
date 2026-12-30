import * as THREE from 'three'
import { Yapi } from './yapi'

/** Uzaklık alanından pürüzsüz tek parça yüzey çıkarır (surface nets). */
export function kalipla(alan: (x: number, y: number, z: number) => number, min: THREE.Vector3, max: THREE.Vector3, h: number, yum = .6) {
  const nx = Math.ceil((max.x - min.x) / h) + 1, ny = Math.ceil((max.y - min.y) / h) + 1, nz = Math.ceil((max.z - min.z) / h) + 1
  const D = new Float32Array(nx * ny * nz), id = (i: number, j: number, k: number) => i + nx * (j + ny * k)
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[id(i, j, k)] = alan(min.x + i * h, min.y + j * h, min.z + k * h)
  const V = new Int32Array(nx * ny * nz).fill(-1), y = new Yapi()
  const kose = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, c >> 2])
  const kenar: [number, number][] = []
  for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) kenar.push([a, a | b])
  const e = h * yum, v = new Float64Array(8), ofs = kose.map(([a, b, c]) => a + nx * (b + ny * c))
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const q = id(i, j, k)
    let ek = 0
    for (let a = 0; a < 8; a++) { v[a] = D[q + ofs[a]]; if (v[a] < 0) ek++ }
    if (ek === 0 || ek === 8) continue
    let n = 0, sx = 0, sy = 0, sz = 0
    for (const [a, b] of kenar) {
      if (v[a] < 0 === v[b] < 0) continue
      const t = v[a] / (v[a] - v[b]), A = kose[a], B = kose[b]
      sx += A[0] + (B[0] - A[0]) * t; sy += A[1] + (B[1] - A[1]) * t; sz += A[2] + (B[2] - A[2]) * t; n++
    }
    if (!n) continue
    V[id(i, j, k)] = y.adet
    const x = min.x + (i + sx / n) * h, yy = min.y + (j + sy / n) * h, z = min.z + (k + sz / n) * h
    y.p.push(x, yy, z); y.u.push(x, yy); y.c.push(1, 1, 1)
    const g = new THREE.Vector3(alan(x + e, yy, z) - alan(x - e, yy, z), alan(x, yy + e, z) - alan(x, yy - e, z), alan(x, yy, z + e) - alan(x, yy, z - e)).normalize()
    y.n.push(g.x, g.y, g.z)
  }
  const dort = (a: number, b: number, c: number, d: number, ters: boolean) => ters ? y.i.push(a, c, b, a, d, c) : y.i.push(a, b, c, a, c, d)
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const ic = D[id(i, j, k)] < 0
    if (ic !== D[id(i + 1, j, k)] < 0) dort(V[id(i, j - 1, k - 1)], V[id(i, j, k - 1)], V[id(i, j, k)], V[id(i, j - 1, k)], !ic)
    if (ic !== D[id(i, j + 1, k)] < 0) dort(V[id(i - 1, j, k - 1)], V[id(i - 1, j, k)], V[id(i, j, k)], V[id(i, j, k - 1)], !ic)
    if (ic !== D[id(i, j, k + 1)] < 0) dort(V[id(i - 1, j - 1, k)], V[id(i, j - 1, k)], V[id(i, j, k)], V[id(i - 1, j, k)], !ic)
  }
  return y
}
export const kaynas = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25 }
