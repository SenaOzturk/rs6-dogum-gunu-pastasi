import * as THREE from 'three'
import gsap from 'gsap'
import { rastgele } from './gurultu'
import { zenginlestir } from './isik'
import { KAT2, R, ARABA_Z } from './pasta'
import { TABAK_UST } from './oda'

const ADET = 240
const RENKLER = ['#e9e6e0', '#b3121c', '#8c8f92', '#d8d2c6', '#c9372f', '#4a4d50']
interface Parca {
  p: THREE.Vector3; q: THREE.Quaternion; eksen: THREE.Vector3; don: number; hiz: number
  faz: number; sal: number; en: number; boy: number; gecikme: number
  /** 0 havada; konunca 0'dan 1'e yatar */
  yat: number; kondu: boolean; pastada: boolean; duz: THREE.Quaternion
}
const Y = new THREE.Vector3(0, 1, 0)

/** Konfetinin üstüne konacağı yükseklik */
function zemin(x: number, z: number, aci: number) {
  const r = Math.hypot(x, z)
  if (r < R) {
    // Pasta dönmüş olabilir: arabanın kapladığı yer pasta eksenine göre aranır
    const px = x * Math.cos(aci) - z * Math.sin(aci), pz = Math.abs(x * Math.sin(aci) + z * Math.cos(aci) - ARABA_Z)
    if (r < 1.2 && Math.abs(px) < .95 && pz < .36) return KAT2 + (px < .25 && px > -.82 ? (pz < .22 ? .572 : .47) : .37)
    return KAT2 + (r > R - .17 ? .042 : .014)
  }
  if (r < 1.52) return TABAK_UST + .10
  if (r < 1.62) return TABAK_UST + .010
  return .008
}

export function konfetiKur(azHareket: boolean) {
  // Hafif kıvrık kâğıt
  const g = new THREE.PlaneGeometry(1, 1, 4, 1)
  g.rotateX(-Math.PI / 2)
  { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setY(i, p.getX(i) ** 2 * .45); g.computeVertexNormals() }
  const mat = zenginlestir(new THREE.MeshStandardMaterial({ roughness: .78, side: THREE.DoubleSide }), {
    ad: 'konfeti', yayilma: new THREE.Color(.25, .22, .2),
  })
  const m = new THREE.InstancedMesh(g, mat, ADET)
  m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.visible = false
  let tohum = 1, parcalar: Parca[] = [], havada = 0
  const olcek = { v: 0 }
  const renk = new THREE.Color()
  for (let i = 0; i < ADET; i++) m.setColorAt(i, renk.set(RENKLER[i % RENKLER.length]).offsetHSL(0, 0, ((i * 7) % 5 - 2) * .012))

  const kon = (k: Parca, aci: number) => {
    const r = Math.hypot(k.p.x, k.p.z)
    k.kondu = true; havada--
    k.pastada = r < 1.62
    k.duz.setFromAxisAngle(Y, k.faz * 3)
    // Meyvelerin üstünde eğri durur
    if (k.p.y > KAT2 + .05 && r < R) k.duz.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(k.faz * 5) * .2, 0, Math.cos(k.faz * 7) * .2)))
    if (k.pastada) { k.p.applyAxisAngle(Y, -aci); const t = new THREE.Quaternion().setFromAxisAngle(Y, -aci); k.q.premultiply(t); k.duz.premultiply(t) }
  }
  const yagdir = (aci: number) => {
    const r = rastgele(++tohum * 31)
    gsap.killTweensOf(olcek)
    olcek.v = azHareket ? 0 : 1
    if (azHareket) gsap.to(olcek, { v: 1, duration: .6 })
    havada = ADET
    parcalar = Array.from({ length: ADET }, () => {
      const kare = r() < .35, en = .056 + r() * .030
      return {
        p: new THREE.Vector3((r() - .5) * 5.2, 5.0 + r() * 1.2, -2.3 + r() * 5.2),
        q: new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)),
        eksen: new THREE.Vector3(r() - .5, (r() - .5) * .5, r() - .5).normalize(),
        don: (2.5 + r() * 5) * (r() < .5 ? -1 : 1), hiz: .95 + r() * .65, faz: r() * 10, sal: .25 + r() * .45,
        en: kare ? en : en * 1.45, boy: kare ? en : en * .62, gecikme: r() * r() * 3.2,
        yat: 0, kondu: false, pastada: false, duz: new THREE.Quaternion(),
      }
    })
    if (azHareket) for (const k of parcalar) { k.p.y = zemin(k.p.x, k.p.z, aci); kon(k, aci); k.yat = 1 }
    m.visible = true
  }
  const topla = () => {
    if (!m.visible) return
    gsap.to(olcek, { v: 0, duration: .6, ease: 'power2.in', overwrite: true, onComplete: () => { m.visible = false; parcalar = [] } })
  }
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), d = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), don = new THREE.Quaternion()
  /** Gölgenin yenilenmesi gerekiyorsa true döner */
  const guncelle = (dt: number, aci: number) => {
    if (!m.visible) return false
    don.setFromAxisAngle(Y, aci)
    let oynadi = olcek.v < 1
    parcalar.forEach((k, i) => {
      if (!k.kondu) {
        oynadi = true
        if (k.gecikme > 0) { k.gecikme -= dt; M.makeScale(0, 0, 0); m.setMatrixAt(i, M); return }
        k.faz += dt * 2.6
        const yan = Math.sin(k.faz)
        k.p.x += yan * k.sal * dt; k.p.z += Math.cos(k.faz * .8) * k.sal * .6 * dt
        // Yatayken yavaş, yan dönünce hızlı düşer
        k.p.y -= k.hiz * (.72 + .5 * Math.abs(yan)) * dt
        k.q.premultiply(d.setFromAxisAngle(k.eksen, k.don * dt))
        k.p.z = Math.max(k.p.z, -2.62)
        let r = Math.hypot(k.p.x, k.p.z)
        // Pastanın yanına sürtünen parça dışarı kayar
        const sinir = k.p.y > TABAK_UST + .1 ? (k.p.y < KAT2 - .02 ? R + .04 : 0) : k.p.y > .1 && k.p.y < TABAK_UST - .04 && r > 1.3 ? 1.72 : 0
        if (r < sinir) { const f = sinir / Math.max(r, .01); k.p.x *= f; k.p.z *= f; r = sinir }
        const y = zemin(k.p.x, k.p.z, aci)
        if (k.p.y <= y && k.p.y > y - .25) { k.p.y = y; kon(k, aci) }
      } else if (k.yat < 1) { oynadi = true; k.yat = Math.min(1, k.yat + dt * 5); k.q.slerp(k.duz, k.yat) }
      v.copy(k.p); q.copy(k.q)
      if (k.pastada) { v.applyQuaternion(don); q.premultiply(don) }
      M.compose(v, q, s.set(k.en, k.en, k.boy).multiplyScalar(Math.max(olcek.v, .0001)))
      m.setMatrixAt(i, M)
    })
    m.instanceMatrix.needsUpdate = true
    return oynadi
  }
  return { m, yagdir, topla, guncelle, durum: () => ({ gorunur: m.visible, havada, pastada: parcalar.filter((k) => k.pastada).length }), birak: () => { gsap.killTweensOf(olcek); m.dispose() } }
}
