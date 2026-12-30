import * as THREE from 'three'
import { Yapi, torna } from './yapi'
import { zenginlestir, GUNES } from './isik'
import type { Dokular } from './dokular'

export const TABAK_UST = 1.02
const DUVAR_Z = -2.7

/** Metal ve sırda görünen gerçek oda: pencere, duvarlar, tavan, birkaç koyu eşya. */
export function odaYansimasi(r: THREE.WebGLRenderer) {
  const s = new THREE.Scene()
  const kutu = (w: number, h: number, d: number, x: number, y: number, z: number, c: [number, number, number], ry = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side: THREE.DoubleSide }))
    m.position.set(x, y, z); m.rotation.y = ry; s.add(m); return m
  }
  kutu(12, .1, 12, 0, -1.6, 0, [.30, .25, .19])
  kutu(12, .1, 12, 0, 4.6, 0, [.62, .57, .50])
  kutu(12, 6.4, .1, 0, 1.5, -6, [.50, .45, .38])
  kutu(12, 6.4, .1, 0, 1.5, 6, [.42, .36, .29])
  kutu(.1, 6.4, 12, 6, 1.5, 0, [.34, .30, .25])
  kutu(.1, 6.4, 12, -6, 1.5, 0, [.27, .24, .20])
  // Pencere, güneşle aynı yönde
  const g = new THREE.Group()
  const yon = new THREE.Vector3(GUNES.x, 0, GUNES.z).normalize()
  g.position.copy(yon).multiplyScalar(5); g.position.y = 2.2; g.rotation.y = Math.atan2(yon.x, yon.z)
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(11, 10.2, 9.2), side: THREE.DoubleSide }))
    p.position.set((i - .5) * 1.5, (j - 1) * 1.24, 0); g.add(p)
  }
  s.add(g)
  // Karşıda hafif dolgu ve koyu dolaplar: metalin kontrastı buradan gelir
  kutu(1.3, 2.6, .1, 4.8, 1.4, 2.6, [1.5, 1.32, 1.1], -1)
  kutu(1.6, 3.6, .5, 2.4, .2, 5.2, [.03, .025, .02])
  kutu(2.2, 1.6, .5, -1.6, -.8, 5.4, [.05, .04, .03])
  kutu(.6, 3.0, 1.2, 5.4, 0, -2, [.05, .04, .03])
  const pm = new THREE.PMREMGenerator(r)
  const t = pm.fromScene(s, .012, .1, 30)
  pm.dispose()
  s.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose() } })
  return t
}

export function odaKur(d: Dokular) {
  const grup = new THREE.Group()

  // Duvar: köşede ortam ışığı azalır
  const dg = new THREE.PlaneGeometry(26, 14, 1, 60)
  dg.translate(0, 7, 0)
  {
    const p = dg.getAttribute('position'), a = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), v = .60 + .40 * (y / Math.hypot(y, .9)); a.set([v, v * .985, v * .965], i * 3) }
    dg.setAttribute('aGI', new THREE.BufferAttribute(a, 3))
    const u = dg.getAttribute('uv'); for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / 5.2, p.getY(i) / 5.2)
  }
  const duvar = new THREE.Mesh(dg, zenginlestir(new THREE.MeshStandardMaterial({
    color: '#131212', map: d.sivaRenk, normalMap: d.sivaNormal, normalScale: new THREE.Vector2(.30, .30), roughness: .94,
  }), { ad: 'duvar', gi: true }))
  duvar.position.z = DUVAR_Z; duvar.receiveShadow = true
  grup.add(duvar)

  // Masa: merkeze yakın sık köşeli taş yüzey
  const my = new Yapi()
  my.yuzey(96, 46, (a, b, o) => { const r = b < .75 ? (b / .75) * 3.2 : 3.2 + ((b - .75) / .25) ** 1.6 * 11, t = a * Math.PI * 2; o.set(Math.sin(t) * r, 0, Math.cos(t) * r) },
    () => [0, 0], true)
  const mg = my.geometri()
  { const p = mg.getAttribute('position'), u = mg.getAttribute('uv'), n = mg.getAttribute('normal'); for (let i = 0; i < p.count; i++) { u.setXY(i, p.getX(i) / 4.4 + .1, p.getZ(i) / 4.4); n.setXYZ(i, 0, 1, 0) } }
  const masa = new THREE.Mesh(mg, zenginlestir(new THREE.MeshPhysicalMaterial({
    color: '#1f1c1a', map: d.tasRenk, normalMap: d.tasNormal, normalScale: new THREE.Vector2(.5, .5),
    roughnessMap: d.tasPuruz, roughness: 1, specularIntensity: .75,
  }), { ad: 'masa', gi: true }))
  masa.receiveShadow = true
  grup.add(masa)
  return { grup, masaGeo: mg }
}

export function standKur() {
  const sabit = new THREE.Group(), donen = new THREE.Group()
  const pirinc = zenginlestir(new THREE.MeshPhysicalMaterial({ color: '#c4924a', metalness: 1, roughness: .26 }), {
    ad: 'pirinc', gi: true,
  })
  // Pirinç ayak ve tabağın altındaki halka
  const ay = torna([[0, .035], [.60, .035], [.80, .03], [.84, .0], [.84, .0], [.86, .03], [.83, .07], [.66, .10], [.42, .15], [.23, .23], [.15, .36], [.125, .50], [.13, .58], [.20, .615], [.21, .645], [.14, .68], [.16, .76], [.32, .86], [.7, .90], [1.2, .912], [1.50, .916], [1.555, .92], [1.565, .94], [1.55, .955], [1.4, .955], [0, .955]].filter((_, i) => i !== 3) as [number, number][], 128)
  const ayakGeo = ay.geometri()
  const ayak = new THREE.Mesh(ayakGeo, pirinc); ayak.castShadow = ayak.receiveShadow = true
  sabit.add(ayak)

  // Sırlı seramik tabak
  const ty = torna([[0, .96], [1.2, .96], [1.55, .972], [1.655, 1.0], [1.69, 1.035], [1.692, 1.052], [1.675, 1.062], [1.65, 1.055], [1.60, 1.032], [1.52, TABAK_UST], [1.3, TABAK_UST], [0, TABAK_UST]], 144)
  const tabakGeo = ty.geometri()
  const tabak = new THREE.Mesh(tabakGeo, zenginlestir(new THREE.MeshPhysicalMaterial({
    color: '#ead9c0', roughness: .42, clearcoat: 1, clearcoatRoughness: .09,
  }), { ad: 'tabak', gi: true }))
  tabak.castShadow = tabak.receiveShadow = true
  donen.add(tabak)

  return { sabit, donen, ayakGeo, tabakGeo }
}

