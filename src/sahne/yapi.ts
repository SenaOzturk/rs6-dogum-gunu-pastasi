import * as THREE from 'three'

/** Birçok parçayı tek bir geometride toplayan küçük yardımcı. */
export class Yapi {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; i: number[] = []
  get adet() { return this.p.length / 3 }

  /** (a,b) ızgarasından yüzey; normaller sonlu farkla hesaplanır. */
  yuzey(na: number, nb: number, f: (a: number, b: number, o: THREE.Vector3) => void,
    uv: (a: number, b: number) => [number, number], ters = false, renk?: (a: number, b: number) => THREE.Color) {
    const bas = this.adet
    const o = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), q = new THREE.Vector3()
    const e = 1e-3
    for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) {
      const a = i / na, b = j / nb
      f(a, b, o)
      // Kutup noktalarında yön belirsizdir; türev hemen yanından alınır
      const c = Math.min(.985, Math.max(.015, b)), d = b === 0 || b === 1 ? c : b
      f(a + e, d, x); f(a - e, d, q); x.sub(q)
      f(a, Math.min(1, d + e), y); f(a, Math.max(0, d - e), q); y.sub(q)
      x.cross(y)
      if (ters) x.negate()
      if (x.lengthSq() < 1e-16) x.set(0, 1, 0)
      x.normalize()
      this.p.push(o.x, o.y, o.z); this.n.push(x.x, x.y, x.z)
      this.u.push(...uv(a, b))
      const r = renk?.(a, b)
      this.c.push(r?.r ?? 1, r?.g ?? 1, r?.b ?? 1)
    }
    const w = na + 1
    for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) {
      const k = bas + j * w + i
      if (ters) this.i.push(k, k + w, k + 1, k + 1, k + w, k + w + 1)
      else this.i.push(k, k + 1, k + w, k + 1, k + w + 1, k + w)
    }
  }

  /** Bir eğri boyunca kesit süpürür; uçları yuvarlak kapatır. */
  supur(egri: THREE.Vector3[], yar: (t: number, fi: number) => number, seg: number, cevre: number,
    sec: { duz?: boolean; kesit?: (fi: number) => [number, number]; kapali?: boolean; uc?: number; renk?: THREE.Color } = {}) {
    const c = new THREE.CatmullRomCurve3(egri, sec.kapali ?? false, 'centripetal')
    const boy = c.getLength()
    const uc = sec.kapali ? 0 : (sec.uc ?? 5)
    const halka: { m: THREE.Vector3; N: THREE.Vector3; B: THREE.Vector3; T: THREE.Vector3; t: number; k: number }[] = []
    let N = new THREE.Vector3(), eskiT: THREE.Vector3 | null = null
    const kare = (t: number) => {
      const T = c.getTangentAt(t).normalize()
      if (sec.duz) { const B = new THREE.Vector3(0, 0, 1); return { T, B, N: new THREE.Vector3().crossVectors(B, T).normalize() } }
      if (!eskiT) { N.set(Math.abs(T.y) > .9 ? 1 : 0, Math.abs(T.y) > .9 ? 0 : 1, 0); N.addScaledVector(T, -N.dot(T)).normalize() }
      else { N = N.clone().addScaledVector(T, -N.dot(T)).normalize() }
      eskiT = T
      return { T, N: N.clone(), B: new THREE.Vector3().crossVectors(T, N).normalize() }
    }
    const it = kare(0), r0 = yar(0, 0), r1 = yar(1, 0)
    const bas = c.getPointAt(0), son = c.getPointAt(1)
    for (let i = uc; i > 0; i--) { const a = (i / uc) * Math.PI / 2; halka.push({ ...it, m: bas.clone().addScaledVector(it.T, -Math.sin(a) * r0), t: 0, k: Math.max(Math.cos(a), .001) }) }
    for (let i = 0; i <= seg; i++) { const k = i === 0 ? it : kare(i / seg); halka.push({ ...k, m: c.getPointAt(i / seg), t: i / seg, k: 1 }) }
    const s = halka[halka.length - 1]
    for (let i = 1; i <= uc; i++) { const a = (i / uc) * Math.PI / 2; halka.push({ ...s, m: son.clone().addScaledVector(s.T, Math.sin(a) * r1), t: 1, k: Math.max(Math.cos(a), .001) }) }
    const nb = halka.length - 1
    const nokta = (a: number, j: number, o: THREE.Vector3) => {
      const h = halka[j], fi = a * Math.PI * 2
      const [kx, ky] = sec.kesit ? sec.kesit(fi) : [Math.cos(fi), Math.sin(fi)]
      const r = yar(h.t, fi) * h.k
      return o.copy(h.m).addScaledVector(h.N, kx * r).addScaledVector(h.B, ky * r)
    }
    const b0 = this.adet
    const o = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), q = new THREE.Vector3()
    for (let j = 0; j <= nb; j++) for (let i = 0; i <= cevre; i++) {
      const a = i / cevre
      nokta(a, j, o)
      if (j === 0 && uc) x.copy(halka[0].T).negate()
      else if (j === nb && uc) x.copy(halka[nb].T)
      else {
        nokta(a + .002, j, x); nokta(a - .002, j, q); x.sub(q)
        const j1 = sec.kapali && j === nb ? 1 : Math.min(nb, j + 1), j0 = sec.kapali && j === 0 ? nb - 1 : Math.max(0, j - 1)
        nokta(a, j1, y); nokta(a, j0, q); y.sub(q)
        x.cross(y).normalize()
      }
      this.p.push(o.x, o.y, o.z); this.n.push(x.x, x.y, x.z)
      this.u.push(a, halka[j].t * boy * 2)
      this.c.push(sec.renk?.r ?? 1, sec.renk?.g ?? 1, sec.renk?.b ?? 1)
    }
    const w = cevre + 1
    for (let j = 0; j < nb; j++) for (let i = 0; i < cevre; i++) {
      const k = b0 + j * w + i
      this.i.push(k, k + 1, k + w, k + 1, k + w + 1, k + w)
    }
  }

  /** Hazır bir parçayı dönüştürerek ekler. */
  ekle(y: Yapi, m: THREE.Matrix4, renk?: THREE.Color) {
    const bas = this.adet, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m)
    for (let k = 0; k < y.p.length; k += 3) {
      v.set(y.p[k], y.p[k + 1], y.p[k + 2]).applyMatrix4(m); this.p.push(v.x, v.y, v.z)
      v.set(y.n[k], y.n[k + 1], y.n[k + 2]).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z)
      this.c.push(y.c[k] * (renk?.r ?? 1), y.c[k + 1] * (renk?.g ?? 1), y.c[k + 2] * (renk?.b ?? 1))
    }
    for (const a of y.u) this.u.push(a)
    for (const a of y.i) this.i.push(a + bas)
  }

  geometri() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3))
    g.setIndex(this.i)
    return g
  }
}

/** Döndürülmüş profil (stand, tabak) */
export function torna(profil: [number, number][], seg: number, y = new Yapi()) {
  const c = new THREE.CatmullRomCurve3(profil.map(([r, h]) => new THREE.Vector3(r, h, 0)), false, 'centripetal', .4)
  const q = new THREE.Vector3()
  y.yuzey(seg, profil.length * 7, (a, b, o) => {
    c.getPoint(b, q); const t = a * Math.PI * 2
    o.set(Math.sin(t) * Math.max(q.x, 0), q.y, Math.cos(t) * Math.max(q.x, 0))
  }, (a, b) => [a * 6, b * 2])
  return y
}
