import * as THREE from 'three'
import { Yapi } from './yapi'
import { gurultu, rastgele } from './gurultu'
import { zenginlestir } from './isik'
import { TABAK_UST } from './oda'
import { far } from './araba'
import type { Dokular } from './dokular'
import type { Ayarlar } from '../ayarlar'

export const R = 1.40, H = .80
export const KAT2 = TABAK_UST + H
/** Yolun ve arabanın pasta üstündeki yeri */
export const ARABA_Z = .27
const TAU = Math.PI * 2
/** Farların yere ve bordüre düşen ışığı */
const HUZME = `{ float ileri_ = vYol.x - .95, yana_ = abs(abs(vYol.y - ${ARABA_Z.toFixed(2)}) - .26); float hz_ = smoothstep(-.02, .10, ileri_) * exp(-ileri_ * 2.2) * exp(-yana_ * yana_ / (.012 + .10 * max(ileri_, 0.))); totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .93, .80) * hz_ * uFar * 2.6; }`
export interface MumYeri { x: number; z: number; r: number }

export function pastaKur(a: Ayarlar, d: Dokular, mumlar: MumYeri[], yazi: Yapi, yaziAci: number) {
  const grup = new THREE.Group(), r = rastgele(42)
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
  const ekle = (y: Yapi, mat: THREE.Material) => { const geo = y.geometri(), m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; grup.add(m); return geo }
  const kapRenk = new THREE.Color(a.pasta.kaplamaRengi)

  // --- Spatulayla sürülmüş çikolatalı krema ---
  const yan = new Yapi(), k = .07
  // Spatula izi: kenarı kabarık, uzun ve birbirinin üstüne binen yatay sürüşler
  const iz = (t: number, y: number) => {
    const c = Math.cos(t), s = Math.sin(t), w = gurultu(c * 1.6, s * 1.6, y * 1.2)
    const f = y * 6.2 + w * 1.1 + gurultu(c * 2.1 + 7, s * 2.1, y * 1.5) * .5, b = f - Math.floor(f)
    const guc = .55 + .6 * gurultu(c * 2.2 + 3, s * 2.2, Math.floor(f) * 3.7)
    const kabar = Math.pow(b, 2) * THREE.MathUtils.smoothstep(1 - b, 0, .42) * 1.7
    return kabar * .007 * Math.max(.1, guc) + w * .009 + gurultu(c * 6, s * 6, y * 22) * .0016
  }
  yan.yuzey(240, 76, (p, b, o) => {
    const t = p * TAU, s = b * (H - k + k * Math.PI / 2 + .10)
    let rr = R, y = s
    if (s > H - k) { const u = Math.min((s - H + k) / k, Math.PI / 2); rr = R - k + Math.cos(u) * k; y = H - k + Math.sin(u) * k; if (s > H - k + k * Math.PI / 2) rr -= s - (H - k + k * Math.PI / 2) }
    rr += iz(t, y) * (1 - THREE.MathUtils.smoothstep(y, H - .12, H - .03))
    o.set(Math.sin(t) * rr, TABAK_UST + y, Math.cos(t) * rr)
  }, (p, b) => [p * 7, b * .55])
  const yanGeo = ekle(yan, zenginlestir(new THREE.MeshPhysicalMaterial({
    color: kapRenk, roughness: .56, normalMap: d.kremaNormal, normalScale: new THREE.Vector2(.07, .07),
  }), { ad: 'kaplama', gi: true, isima: 'totalEmissiveRadiance += diffuseColor.rgb * uDolgu * 1.5 + uDolgu * (.20*pow(max(0., dot(normal, normalize(vec3(-.66, .22, .70)))), 5.) + .10*pow(max(0., dot(normal, normalize(vec3(.80, .20, .55)))), 6.));', yayilma: new THREE.Color(.08, .07, .07) }))

  // --- Kenardan akan parlak ganaj ---
  const akis: { t: number; u: number; g: number }[] = []
  for (let t = 0; t < TAU - .07;) { const uzun = r() < .32; const on = Math.abs(t - yaziAci) < .66; akis.push({ t, u: on ? .075 + r() * .035 : uzun ? .30 + r() * .24 : .13 + r() * .13, g: .030 + r() * .014 }); t += .105 + r() * .085 }
  const YAY = .17, KIV = k * Math.PI / 2
  /** Açınımda ganaj kenarına uzaklık: eksi değer ganajın içi */
  const kenarU = (t: number, a: number) => {
    let m = a - (.075 + .016 * gurultu(Math.cos(t) * 4, Math.sin(t) * 4, 5))
    for (const w of akis) {
      let f = Math.abs(t - w.t); f = Math.min(f, TAU - f) * R
      if (f > .2) continue
      const ust = Math.max(0, a - w.u), alt = Math.hypot(f, ust) - w.g * (.80 + .34 * THREE.MathUtils.smoothstep(a, w.u - .11, w.u))
      const h = Math.max(.055 - Math.abs(m - alt), 0) / .055
      m = Math.min(m, alt) - h * h * .055 * .25
    }
    return m
  }
  const gan = new Yapi()
  gan.yuzey(640, 60, (p, b, o) => {
    const t = p * TAU, s = (1 - b) * (YAY + KIV + .60), a = s - YAY - KIV
    const ic = -kenarU(t, a), q = Math.min(1, Math.max(0, ic) / .034)
    // Kenarı yuvarlak bir sıvı kalınlığı; dışarıda kremanın içine gömülür
    const kal = ic > 0 ? .004 + .023 * Math.sqrt(1 - (1 - q) * (1 - q)) : Math.max(-.03, ic * 1.6)
    let rr: number, y: number
    if (s < YAY) { rr = R - k - (YAY - s); y = H + kal * .6 }
    else if (s < YAY + KIV) { const u = Math.PI / 2 - (s - YAY) / k; rr = R - k + Math.cos(u) * (k + kal); y = H - k + Math.sin(u) * (k + kal * .8) }
    else { rr = R + kal + .008 * (ic > 0 ? 1 : 0) * q; y = H - k - a }
    o.set(Math.sin(t) * rr, TABAK_UST + y, Math.cos(t) * rr)
  }, (p, b) => [p * 6, b])
  const ganRenk = new THREE.Color(a.pasta.ganajRengi)
  const ganajGeo = ekle(gan, zenginlestir(new THREE.MeshPhysicalMaterial({ color: ganRenk, roughness: .24, clearcoat: 1, clearcoatRoughness: .07 }), { ad: 'ganaj', gi: true, isima: 'totalEmissiveRadiance += uDolgu * (.85*pow(max(0., dot(normal, normalize(vec3(-.66, .22, .70)))), 30.) + .55*pow(max(0., dot(normal, normalize(vec3(.80, .20, .55)))), 30.));', yayilma: new THREE.Color(.04, .04, .04) }))

  // --- Bisküvi kırığından asfalt, şeker hamurundan yol çizgileri ---
  const ust = new Yapi()
  ust.yuzey(110, 34, (p, b, o) => { const t = p * TAU, rr = (1 - b) * (R - .06); o.set(Math.sin(t) * rr, KAT2 + .004 + gurultu(Math.sin(t) * rr * 16, Math.cos(t) * rr * 16, 2) * .005, Math.cos(t) * rr) }, () => [0, 0])
  const ustGeo0 = ekle(ust, zenginlestir(new THREE.MeshStandardMaterial({ map: d.asfaltRenk, normalMap: d.asfaltNormal, normalScale: new THREE.Vector2(.8, .8), roughness: .88 }), {
    ad: 'asfalt', gi: true, isima: HUZME, degisken: { uFar: far },
    tepeOn: 'varying vec2 vYol;', tepe: 'vYol = position.xz;',
    parcaOn: 'uniform float uFar; varying vec2 vYol; float ser(float d, float w){ float f = fwidth(d) + .001; return 1. - smoothstep(w - f, w + f, abs(d)); }',
    renk: `{
      vec2 p = vYol; float asin_ = diffuseColor.r;
      float yol = max(ser(p.y - ${(ARABA_Z + .47).toFixed(2)}, .016), ser(p.y - ${(ARABA_Z - .47).toFixed(2)}, .015) * ser(mod(p.x + .06, .36) - .18, .105));
      yol *= smoothstep(.015, .06, diffuseColor.r + .045) * smoothstep(1.24, 1.22, length(p));
      // Kalkışta bırakılan lastik izleri
      float iz = (ser(p.y - ${(ARABA_Z - .306).toFixed(3)}, .048) + ser(p.y - ${(ARABA_Z + .306).toFixed(3)}, .048)) * smoothstep(-.35, -.75, p.x + .02*sin(p.y*90.));
      diffuseColor.rgb *= 1. - .62*iz;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74,.71,.66), yol*.94);
      roughnessFactor = mix(roughnessFactor, .55, yol);
    }`,
  }))
  { const p = ustGeo0.getAttribute('position'), u = ustGeo0.getAttribute('uv'); for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 1.1, p.getZ(i) / 1.1) }

  // --- Yolu çevreleyen ince metalik halka ---
  const brd = new Yapi(), halkaRenk = new THREE.Color(a.pasta.halkaRengi)
  brd.yuzey(220, 20, (p, b, o) => {
    const t = p * TAU, f = b * TAU, us = (n: number) => Math.sign(n) * Math.abs(n) ** .5
    const rr = R - .150 + us(Math.cos(f)) * .013
    o.set(Math.sin(t) * rr, KAT2 + .018 + us(Math.sin(f)) * .020, Math.cos(t) * rr)
  }, (p, b) => [p * 40, b])
  const bordurGeo = ekle(brd, zenginlestir(new THREE.MeshPhysicalMaterial({ color: halkaRenk, metalness: 1, roughness: .27, side: THREE.DoubleSide }), { ad: 'bordur', gi: true, isima: HUZME.replace('* 2.6', '* .35'), degisken: { uFar: far }, tepeOn: 'varying vec2 vYol;', tepe: 'vYol = position.xz;', parcaOn: 'uniform float uFar; varying vec2 vYol;' }))

  // --- Alt kenarda siyah, arada gümüş çikolata inciler ---
  const kr = new Yapi(), inci = new Yapi(), incS = new THREE.Color(.018, .017, .018)
  inci.yuzey(18, 11, (p, q, o) => { const t = p * TAU, f = (1 - q) * Math.PI; o.set(Math.cos(t) * Math.sin(f), Math.cos(f), -Math.sin(t) * Math.sin(f)) }, (p, q) => [p, q])
  for (let t = 0; t < TAU - .03;) {
    const b = r() < .24 ? .030 + r() * .008 : .050 + r() * .014, y2 = Math.min(b / (R + .03), TAU - t)
    const tt = t + y2, rr = R + .012 + b
    kr.ekle(inci, m4.compose(new THREE.Vector3(Math.sin(tt) * rr, TABAK_UST + b * .96, Math.cos(tt) * rr), q.identity(), new THREE.Vector3(b, b, b)), b < .038 && r() < .55 ? halkaRenk : incS)
    t += y2 * 2
  }
  const kremRenk = new THREE.Color('#141314')
  const kremaGeo = ekle(kr, zenginlestir(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .34, clearcoat: .6, clearcoatRoughness: .22 }), { ad: 'inci', gi: true, isima: 'totalEmissiveRadiance += uDolgu * (.9*pow(max(0., dot(normal, normalize(vec3(-.66, .22, .70)))), 30.) + .4*pow(max(0., dot(normal, normalize(vec3(.80, .20, .55)))), 30.));' }))

  // --- Kremayla yazılmış isim ---
  const yaziRenk = new THREE.Color(a.pasta.yaziRengi)
  const yaziGeo = ekle(yazi, zenginlestir(new THREE.MeshPhysicalMaterial({ color: yaziRenk, roughness: .46, clearcoat: .15, clearcoatRoughness: .4 }), { ad: 'yazi', gi: true, isima: 'totalEmissiveRadiance += diffuseColor.rgb * uDolgu * 1.3;', yayilma: new THREE.Color(.26, .20, .14) }))

  // --- Mumların iki yanında kakaolu trüf ve kırık çikolata ---
  const truf = new Yapi(), parca = new Yapi()
  const bos = (x: number, z: number, y: number) => mumlar.every((m) => Math.hypot(m.x - x, m.z - z) > m.r + y + .015)
  for (const s of [-1, 1]) {
    for (const [aci, rr, b] of [[2.18, 1.10, .108], [2.40, 1.13, .092], [2.02, 1.13, .080], [2.27, .955, .078]] as [number, number, number][]) {
      const x = Math.sin(aci * s) * rr, z = Math.cos(aci * s) * rr, w = r() * 40
      if (!bos(x, z, b)) continue
      const g = new Yapi()
      g.yuzey(40, 24, (p, q, o) => {
        const t = p * TAU, f = (1 - q) * Math.PI; o.set(Math.cos(t) * Math.sin(f), Math.cos(f), -Math.sin(t) * Math.sin(f))
        const n = 1 + gurultu(o.x * 2 + w, o.y * 2, o.z * 2) * .10 + gurultu(o.x * 9 + w, o.y * 9, o.z * 9) * .035
        o.multiplyScalar(b * n)
      }, (p, q) => [p * 2, q])
      truf.ekle(g, m4.makeTranslation(x, KAT2 + b * .88, z))
    }
    for (const [aci, rr, en, boy, eg] of [[2.30, 1.02, .19, .30, .30], [2.12, 1.21, .15, .22, -.28], [2.50, 1.19, .13, .24, .22]] as number[][]) {
      const x = Math.sin(aci * s) * rr, z = Math.cos(aci * s) * rr
      if (!bos(x, z, .07)) continue
      // Düzensiz kırılmış ince levha
      const uc = [[-.5, -.35], [.42, -.40], [.55, .28], [.12, .62], [-.34, .44]].map(([px, py]) => new THREE.Vector2((px + (r() - .5) * .16) * en, (py + (r() - .5) * .16) * boy))
      const lev = new THREE.ExtrudeGeometry(new THREE.Shape(uc), { depth: .012, bevelEnabled: true, bevelSize: .003, bevelThickness: .003, bevelSegments: 2, steps: 1 })
      const g = new Yapi(), P = lev.getAttribute('position'), N = lev.getAttribute('normal')
      for (let i = 0; i < P.count; i++) { g.p.push(P.getX(i), P.getY(i), P.getZ(i)); g.n.push(N.getX(i), N.getY(i), N.getZ(i)); g.u.push(P.getX(i) * 4, P.getY(i) * 4); g.c.push(1, 1, 1); g.i.push(i) }
      e.set(-.22 + r() * .2, aci * s + Math.PI + (r() - .5) * .8, eg, 'YXZ')
      parca.ekle(g, m4.compose(new THREE.Vector3(x, KAT2 + boy * .30, z), q.setFromEuler(e), new THREE.Vector3(1, 1, 1)))
    }
  }
  const trufRenk = new THREE.Color('#2b211d'), parcaRenk = new THREE.Color('#120c0a')
  const ekPisecek: { geo: THREE.BufferGeometry; renk: THREE.Color }[] = []
  if (truf.adet) ekPisecek.push({ geo: ekle(truf, zenginlestir(new THREE.MeshStandardMaterial({ color: trufRenk, roughness: .95, normalMap: d.asfaltNormal, normalScale: new THREE.Vector2(.7, .7) }), { ad: 'truf', gi: true, yayilma: new THREE.Color(.14, .09, .06) })), renk: trufRenk })
  if (parca.adet) ekPisecek.push({ geo: ekle(parca, zenginlestir(new THREE.MeshPhysicalMaterial({ color: parcaRenk, roughness: .36, clearcoat: .3, clearcoatRoughness: .3 }), { ad: 'parca', gi: true })), renk: parcaRenk })

  // --- Çikolata kırıntıları ---
  const kir = new Yapi(), top = new THREE.IcosahedronGeometry(1, 1)
  const kirinti = (x: number, y: number, z: number, s: number) => {
    const g = new Yapi(), p = top.getAttribute('position'), w = r() * 50, v = new THREE.Vector3()
    for (let i = 0; i < p.count; i += 3) {
      const uc = [0, 1, 2].map((j) => { v.fromBufferAttribute(p, i + j); return v.clone().multiplyScalar(1 + gurultu(v.x * 1.7 + w, v.y * 1.7, v.z * 1.7) * .55) })
      const nn = uc[1].clone().sub(uc[0]).cross(uc[2].clone().sub(uc[0])).normalize(), b = g.adet
      uc.forEach((u) => { g.p.push(u.x, u.y, u.z); g.n.push(nn.x, nn.y, nn.z); g.u.push(u.x, u.y); g.c.push(1, 1, 1) })
      g.i.push(b, b + 1, b + 2)
    }
    q.setFromEuler(e.set(r() * 6, r() * 6, r() * 6)); const l = .7 + r() * .6
    kir.ekle(g, m4.compose(new THREE.Vector3(x, y + s * .6, z), q, new THREE.Vector3(s, s * .75, s)), new THREE.Color(l, l, l))
  }
  for (let i = 0; i < 18; i++) { const t = r() * TAU, rr = 1.53 + r() * .06; kirinti(Math.sin(t) * rr, TABAK_UST, Math.cos(t) * rr, .006 + r() * r() * .014) }
  // Bordürün dibinde birikmiş iri bisküvi parçaları
  for (let i = 0; i < 90; i++) { const t = r() * TAU, rr = R - .165 - r() * r() * .05; kirinti(Math.sin(t) * rr, KAT2, Math.cos(t) * rr, .007 + r() * r() * .015) }
  const kirMat = zenginlestir(new THREE.MeshStandardMaterial({ color: a.pasta.kekRengi, vertexColors: true, roughness: .9 }), { ad: 'kirinti', gi: true })
  const kirintiGeo = ekle(kir, kirMat)
  kir.p = []; kir.n = []; kir.u = []; kir.c = []; kir.i = []
  for (let i = 0; i < 5; i++) { const t = .35 + (r() - .5) * 1.5, rr = 1.8 + r() * .7; kirinti(Math.sin(t) * rr, 0, Math.cos(t) * rr, .007 + r() * r() * .02) }
  const masaKirGeo = kir.geometri(), masaKir = new THREE.Mesh(masaKirGeo, kirMat); masaKir.castShadow = masaKir.receiveShadow = true

  const as = new THREE.Color('#1e1e1f')
  return { grup, masaKir, masaKirGeo, pisecek: [
    { geo: yanGeo, renk: kapRenk }, { geo: ganajGeo, renk: ganRenk }, { geo: yaziGeo, renk: yaziRenk }, ...ekPisecek, { geo: ustGeo0, renk: as }, { geo: bordurGeo, renk: halkaRenk }, { geo: kremaGeo, renk: kremRenk }, { geo: kirintiGeo, renk: as },
  ] }
}
