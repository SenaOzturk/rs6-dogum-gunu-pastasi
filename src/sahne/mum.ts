import * as THREE from 'three'
import { Yapi } from './yapi'
import { rastgele } from './gurultu'
import { kalipla, kaynas } from './kalip'
import { zenginlestir, ortak, EN_COK_MUM } from './isik'
import { KAT2, type MumYeri } from './pasta'
import type { Dokular } from './dokular'
import type { Ayarlar } from '../ayarlar'

type Nk = [number, number]
interface Rakam { cizgi: { n: Nk[]; kapali?: boolean }[]; tepe: Nk }
const L = .09, Q = .47, B0 = .08, T0 = .92, C = .10
/** Köşeleri 45 derece kırılmış, öne eğik yarış numarası çizgileri (0..1 yükseklik) */
const DUZ: Rakam[] = [
  { cizgi: [{ n: [[L, B0 + C], [L, T0 - C], [L + C, T0], [Q - C, T0], [Q, T0 - C], [Q, B0 + C], [Q - C, B0], [L + C, B0]], kapali: true }], tepe: [.28, T0] },
  { cizgi: [{ n: [[.12, .76], [.28, T0]] }, { n: [[.28, T0], [.28, B0]] }], tepe: [.28, T0] },
  { cizgi: [{ n: [[L, .74], [L, T0 - C], [L + C, T0], [Q - C, T0], [Q, T0 - C], [Q, .62], [L, .24], [L, B0]] }, { n: [[.058, B0], [.48, B0]] }], tepe: [.28, T0] },
  { cizgi: [{ n: [[L, .76], [L, T0 - C], [L + C, T0], [Q - C, T0], [Q, T0 - C], [Q, .58], [Q - .08, .5], [Q, .42], [Q, B0 + C], [Q - C, B0], [L + C, B0], [L, B0 + C], [L, .24]] }, { n: [[.20, .5], [Q - .08, .5]] }], tepe: [.28, T0] },
  { cizgi: [{ n: [[.36, T0], [.36, B0]] }, { n: [[.34, T0], [.08, .34], [.08, .28]] }, { n: [[.06, .28], [.49, .28]] }], tepe: [.35, T0] },
  { cizgi: [{ n: [[.058, T0], [Q, T0]] }, { n: [[L, T0], [L, .55]] }, { n: [[.058, .55], [Q - C, .55], [Q, .45], [Q, B0 + C], [Q - C, B0], [L + C, B0], [L, B0 + C], [L, .24]] }], tepe: [.28, T0] },
  { cizgi: [{ n: [[Q, .76], [Q, T0 - C], [Q - C, T0], [L + C, T0], [L, T0 - C], [L, B0 + C], [L + C, B0], [Q - C, B0], [Q, B0 + C], [Q, .44], [Q - C, .54], [L, .54]] }], tepe: [.28, T0] },
  { cizgi: [{ n: [[.08, T0], [.502, T0]] }, { n: [[Q, T0], [Q, .74], [.24, B0]] }], tepe: [.28, T0] },
  { cizgi: [{ n: [[L, B0 + C], [L, .42], [L + .08, .5], [L, .58], [L, T0 - C], [L + C, T0], [Q - C, T0], [Q, T0 - C], [Q, .58], [Q - .08, .5], [Q, .42], [Q, B0 + C], [Q - C, B0], [L + C, B0]], kapali: true }, { n: [[L + .08, .5], [Q - .08, .5]] }], tepe: [.28, T0] },
  { cizgi: [{ n: [[L, .24], [L, B0 + C], [L + C, B0], [Q - C, B0], [Q, B0 + C], [Q, T0 - C], [Q - C, T0], [L + C, T0], [L, T0 - C], [L, .56], [L + C, .46], [Q, .46]] }], tepe: [.28, T0] },
]
const egik = ([x, y]: Nk): Nk => [x + (y - .5) * .16, y]
const RAKAM = DUZ.map((k) => ({ cizgi: k.cizgi.map((c) => ({ ...c, n: c.n.map(egik) })), tepe: egik(k.tepe) }))

const OLCEK = .92, Z = -.66, GEN = .56 * OLCEK, KA = .064 * OLCEK, KB = .050 * OLCEK

export interface MumBilgi { fitil: THREE.Vector3; yer: MumYeri[] }

/** Mumların pastadaki yerini yaşa göre belirler. */
export function mumYerleri(yas: number): { rakam: boolean; yerler: MumBilgi[]; haneler: number[] } {
  yas = Math.max(1, Math.min(999, Math.floor(yas) || 1))
  if (yas > 10) {
    const h = String(yas).split('').map(Number), ara = h.length > 2 ? .03 : .06
    const sig = h.length > 2 ? .80 : 1
    const top = h.length * GEN * sig + (h.length - 1) * ara
    const yerler = h.map((r, i) => {
      const x0 = -top / 2 + i * (GEN * sig + ara), [tx, ty] = RAKAM[r].tepe
      const yer = [.12, .5, .88].map((k) => ({ x: x0 + GEN * sig * k, z: Z, r: .055 }))
      return { fitil: new THREE.Vector3(x0 + tx * OLCEK * sig, KAT2 + .008 + ty * OLCEK * sig + KA * sig, Z), yer }
    })
    return { rakam: true, yerler, haneler: h }
  }
  const r = rastgele(5 + yas), yerler: MumBilgi[] = []
  // İnce mumlar arabanın arkasında yay gibi dizilir
  for (let i = 0; i < yas; i++) {
    const t = Math.PI + (yas === 1 ? 0 : (i / (yas - 1) - .5) * (yas < 4 ? 1.1 : 2.15)), R = i % 2 && yas > 5 ? .86 : 1.02
    const x = Math.sin(t) * R, z = Math.cos(t) * R
    yerler.push({ fitil: new THREE.Vector3(x, KAT2 + .84 + r() * .12, z), yer: [{ x, z, r: .032 }] })
  }
  return { rakam: false, yerler, haneler: [] }
}

const ALEV_TEPE = /* glsl */ `
uniform vec3 uYer; uniform vec2 uBoyut; varying vec2 vP;
void main(){
  vP = vec2(position.x*2., position.y + .5);
  vec4 c = modelMatrix * vec4(uYer, 1.);
  vec3 g = cameraPosition - c.xyz; g.y = 0.; g = normalize(g);
  vec3 sag = vec3(g.z, 0., -g.x);
  vec3 p = c.xyz + sag * position.x * uBoyut.x + vec3(0.,1.,0.) * (position.y + .5 - .17) * uBoyut.y;
  p += normalize(cameraPosition - c.xyz) * .02;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`
const ALEV_PARCA = /* glsl */ `
precision highp float;
varying vec2 vP; uniform float uZaman, uFaz, uYan, uEsinti; uniform float uRuzgar;
float h(float n){ return fract(sin(n)*43758.5453); }
float n1(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(h(i),h(i+1.),f)*2.-1.; }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i.x+i.y*57.),h(i.x+1.+i.y*57.),f.x),mix(h(i.x+i.y*57.+57.),h(i.x+i.y*57.+58.),f.x),f.y)*2.-1.; }
void main(){
  if(uYan < .003) discard;
  float t = uZaman + uFaz*17.;
  float y = (vP.y - .14) / .74;
  float boy = uYan * (1. + uEsinti*(.055*n1(t*3.1) + .035*n1(t*8.7+4.)));
  boy *= 1. - .30*min(abs(uRuzgar), 1.);
  y /= boy;
  float x = vP.x * 1.02;
  float yk = max(y, 0.);
  // Salınım tabandan uca büyür
  x -= yk*yk*(uEsinti*(.10*n1(t*1.25+9.) + .05*n1(t*3.9)) + uRuzgar);
  x += uEsinti*.030*n2(vec2(y*3.4 - t*2.6, uFaz*9.))*smoothstep(.25,1.,y);
  x /= mix(.55, 1., uYan);
  // Gözyaşı biçimi: altı dolgun, ucu ince
  float w = .43 * pow(clamp(y + .055, 0., 1.), .50) * pow(clamp(1. - y, 0., 1.), .78) * 1.42;
  float d = abs(x) / max(w, .0005);
  float kenar = min(fwidth(d) * 1.2, .25);
  float yumusak = mix(.20, .55, smoothstep(.35, 1., y));
  float govde = smoothstep(1. + kenar, 1. - yumusak - kenar, d) * step(-.055, y) * smoothstep(1., .95, y);
  float ic = smoothstep(.86, .12, d / (1.05 - .25*y));

  vec3 beyaz = vec3(1., .965, .80), sari = vec3(1., .80, .34), turuncu = vec3(1., .47, .10), mavi = vec3(.13, .30, 1.);
  vec3 c = mix(turuncu, sari, smoothstep(.0, .55, ic));
  c = mix(c, beyaz, smoothstep(.35, .95, ic) * smoothstep(.10, .34, y) * smoothstep(1., .60, y));
  c = mix(c, turuncu, smoothstep(.58, .95, y) * .95);
  float a = govde * mix(.55, 1., ic);
  // Fitilin çevresindeki yarı saydam koyu bölge
  float koyu = smoothstep(.34, .02, y) * smoothstep(.95, .25, d);
  c = mix(c, vec3(.78, .36, .12), koyu * .75);
  a *= 1. - koyu * .55;
  // Mavi taban
  float mv = smoothstep(.27, .02, y) * smoothstep(-.055, .0, y);
  float halka = mv * smoothstep(.15, .95, d) * smoothstep(1.12, .92, d);
  c = mix(c, mavi, clamp(mv * smoothstep(.2, .9, d) * 1.1, 0., 1.));
  a = max(a * (1. - mv*.35), halka * .50);
  // Dış ısı halesi
  float hy = (y - .42) * .80;
  float hale = exp(-(x*x*3.2 + hy*hy*3.6) * 2.1) * .20 * uYan;
  hale *= smoothstep(1., .55, abs(vP.x)) * smoothstep(0., .16, vP.y) * smoothstep(1., .82, vP.y);
  vec3 cik = c * a * 1.04 + vec3(1., .48, .16) * hale * (1. - a);
  gl_FragColor = vec4(cik, a * .86);
}`
const HALE_PARCA = /* glsl */ `
precision highp float; varying vec2 vP; uniform float uYan, uPay;
void main(){ vec2 q = vec2(vP.x, vP.y*2. - 1.); float r = length(q); float g = exp(-r*r*5.5) * smoothstep(1., .5, r);
  gl_FragColor = vec4(vec3(1., .50, .20) * g * .20 * uPay * uYan, 0.); }`

const DUMAN_PARCA = /* glsl */ `
precision highp float; varying vec2 vP; uniform float uDuman, uT, uFaz;
float h(float n){ return fract(sin(n)*43758.5453); }
float n1(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(h(i),h(i+1.),f)*2.-1.; }
void main(){
  if(uDuman < .003) discard;
  float y = vP.y, bas = uT*.40;
  // Fitilden düz çıkar, yükseldikçe kıvrılıp dağılır
  float kiv = smoothstep(.02, .75, y);
  float x = vP.x - .16*y;
  float a = (n1(y*3.1 - uT*.95 + uFaz)*.34 + n1(y*7.5 - uT*1.7 + uFaz*3.)*.10)*kiv;
  float b = (n1(y*3.6 - uT*1.05 + uFaz + 5.)*.32 + n1(y*8. - uT*1.8)*.10)*kiv;
  float w = mix(.022, .15, y);
  float d = exp(-pow((x-a)/w, 2.)) + .55*exp(-pow((x-b)/(w*.7), 2.));
  d *= .75 + .25*n1(y*11. - uT*2.4);
  d *= 1. - smoothstep(bas - .22, bas, y);
  d *= mix(.85, .14, smoothstep(0., .9, y)) * (1. - smoothstep(.65, 1., y)) * smoothstep(1., .8, abs(vP.x));
  float al = clamp(d, 0., 1.) * uDuman;
  gl_FragColor = vec4(vec3(.70,.68,.66)*al, al);
}`

export interface Mum {
  /** 0 dik, 1 üflemenin altında yatmış */
  esen: { v: number }
  duman: { value: number }
  dumanT: { value: number }
  /** 0 sönük, 1 yanık; GSAP bunu canlandırır */
  yan: { value: number }
  kor: { value: number }
  ruzgar: { value: number }
  yanik: boolean
  fitil: THREE.Vector3
  faz: number
  geo: THREE.BufferGeometry
  dokun: THREE.Mesh
}

export function mumlariKur(a: Ayarlar, plan: ReturnType<typeof mumYerleri>, dok: Dokular) {
  const grup = new THREE.Group(), mumlar: Mum[] = []
  const uZaman = { value: 0 }, uEsinti = { value: 1 }
  const kareGeo = new THREE.PlaneGeometry(1, 1)
  const r = rastgele(99)
  const sig = plan.haneler.length > 2 ? .80 : 1

  plan.yerler.forEach((b, i) => {
    const y = new Yapi()
    const F = b.fitil
    let kanal: ((x: number, yy: number) => number) | null = null
    const v = (x: number, yy: number, z: number) => new THREE.Vector3(x, yy, z)
    if (plan.rakam) {
      const R = RAKAM[plan.haneler[i]], x0 = F.x - R.tepe[0] * OLCEK * sig, y0 = KAT2 + .008
      // Kalıptan çıkmış tek parça: çizgiler, saplama, birikinti ve damlalar birbirine kaynaşır
      const parcalar = R.cizgi.map((c) => {
        const n = c.n.map(([px, py]) => v(x0 + px * OLCEK * sig, y0 + py * OLCEK * sig, 0))
        return c.kapali ? [...n, n[0]] : n
      })
      const seg = (x: number, yy: number, z: number, a: THREE.Vector3, bb: THREE.Vector3) => {
        const dx = bb.x - a.x, dy = bb.y - a.y, dz = bb.z - a.z, t = THREE.MathUtils.clamp(((x - a.x) * dx + (yy - a.y) * dy + (z - a.z) * dz) / (dx * dx + dy * dy + dz * dz + 1e-9), 0, 1)
        return Math.hypot(x - a.x - dx * t, yy - a.y - dy * t, z - a.z - dz * t)
      }
      // Düz kesilmiş uçlu çizgi: keskin köşe verir
      const kutu = (x: number, yy: number, a: THREE.Vector3, bb: THREE.Vector3, ek: number) => {
        const dx = bb.x - a.x, dy = bb.y - a.y, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, px = x - (a.x + bb.x) / 2, py = yy - (a.y + bb.y) / 2
        return Math.max(Math.abs(px * ux + py * uy) - l / 2 - ek + KA * sig, Math.abs(py * ux - px * uy))
      }
      const A = KA * sig, B = KB * sig, pah = .018 * sig
      const orta = v(x0 + GEN * sig * .5, KAT2 - .10, 0), ust = v(x0 + GEN * sig * .5, y0 + .10, 0)
      const damla = [[-.036, .062, 1, .0145], [.016, .128, 1, .0095], [.046, .080, 1, .0075], [.030, .10, -1, .010], [-.03, .07, -1, .013]].map(([dx, uz, yn, kk]) => ({ a: v(F.x + dx, F.y - .016, yn * B * .86), b: v(F.x + dx + (r() - .5) * .008, F.y - uz, yn * (B - .001)), k: kk * (.9 + r() * .2) }))
      const cizgiye = (x: number, yy: number, A: number) => { let q = 9; for (const p of parcalar) for (let k = 1; k < p.length; k++) q = Math.min(q, kutu(x, yy, p[k - 1], p[k], A * .414)); return q }
      kanal = (x, yy) => ortaya(x, yy)
      const ortaya = (x: number, yy: number) => { let q = 9; for (const p of parcalar) for (let k = 1; k < p.length; k++) q = Math.min(q, seg(x, yy, 0, p[k - 1], p[k])); return q }
      const alan = (x: number, yy: number, zd: number) => {
        const z = zd - Z
        const d2 = cizgiye(x, yy, A)
        // 45 derece pahlı kenar, ortada ince kanal
        const qx = d2 - A, qz = Math.abs(z) - B + .006 * (1 - THREE.MathUtils.smoothstep(ortaya(x, yy), .007, .014))
        let d = Math.max(qx, qz, (qx + qz + pah) * .7071)
        if (yy < y0 + .2) d = kaynas(d, seg(x, yy, z, orta, ust) - .014, .012)
        if (yy > F.y - .26 && Math.abs(x - F.x) < .16) {
          const ex = (x - F.x) / .060, ey = (yy - F.y + .008) / .016, ez = z / .040, L = Math.hypot(ex, ey, ez)
          d = kaynas(d, (L - 1) * .015, .022)
          for (const w of damla) { d = kaynas(d, seg(x, yy, z, w.a, w.b) - w.k, .020); d = kaynas(d, Math.hypot(x - w.b.x, yy - w.b.y, z - w.b.z) - w.k * 1.25, .010) }
          // Fitilin dibinde erimiş küçük çukur
          d = Math.max(d, -(Math.hypot((x - F.x), (yy - F.y - .020), z) - .024))
        }
        return d
      }
      y.ekle(kalipla(alan, v(x0 - .11, KAT2 - .13, Z - .08), v(x0 + GEN * sig + .11, F.y + .03, Z + .08), .0078, .75), new THREE.Matrix4())
    } else {
      const taban = KAT2 + .01, boy = F.y - taban, gen = .030, faz = r() * 6, yon = r() * 6
      const yol = (t: number) => { const k = Math.sin(t * Math.PI * 2 * 2.1 + faz) * gen * Math.min(1, t * 3) * Math.min(1, (1 - t) * 6 + .15); return v(F.x + Math.cos(yon) * k, taban + t * boy, F.z + Math.sin(yon) * k) }
      const uc = yol(1); F.x = uc.x; F.z = uc.z
      const kal = .0275
      y.supur(Array.from({ length: 34 }, (_, k) => yol(k / 33)), (t) => kal * (1 + .10 * THREE.MathUtils.smoothstep(t, .95, 1)), 96, 18, { uc: 4 })
      for (let k = 0; k < 4; k++) {
        const q = k * 1.7 + r(), uz = .05 + r() * .11, kk = .0085 + r() * .004
        y.supur(Array.from({ length: 7 }, (_, j) => { const p = yol(1 - (j / 6) * uz / boy), e = j === 0 ? .3 : 1; return p.add(v(Math.cos(q) * kal * e, j === 0 ? .010 : 0, Math.sin(q) * kal * e)) }),
          (t) => kk * (t < .5 ? 1 - t * .4 : .8 + Math.pow((t - .5) / .5, 2) * .7), 18, 10, { uc: 4 })
      }
      F.y += kal * .7
    }
    const geo = y.geometri()
    { // fitile uzaklık: içten aydınlanma buna göre söner
      const p = geo.getAttribute('position'), t = new Float32Array(p.count)
      for (let k = 0; k < p.count; k++) t[k] = Math.hypot(p.getX(k) - F.x, (p.getY(k) - F.y) * .85, p.getZ(k) - F.z)
      geo.setAttribute('aTepe', new THREE.BufferAttribute(t, 1))
      const o = new Float32Array(p.count).fill(1)
      if (kanal) for (let k = 0; k < p.count; k++) o[k] = Math.abs(p.getZ(k) - Z) > .02 ? kanal(p.getX(k), p.getY(k)) : 1
      geo.setAttribute('aKanal', new THREE.BufferAttribute(o, 1))
    }
    const yan = { value: 0 }, kor = { value: 0 }, ruzgar = { value: 0 }, titre = { value: 1 }
    const renk = new THREE.Color(plan.rakam ? a.mum.rakamRengi : a.mum.renkler[i % a.mum.renkler.length])
    const mat = zenginlestir(new THREE.MeshPhysicalMaterial({ color: renk, metalness: .88, roughness: .30, clearcoat: .25, clearcoatRoughness: .25, normalMap: dok.asfaltNormal, normalScale: new THREE.Vector2(.045, .045) }), {
      ad: 'mum', gi: true,
      tepeOn: 'attribute float aTepe; attribute float aKanal; varying float vTepe; varying float vKanal;', tepe: 'vTepe = aTepe; vKanal = aKanal;',
      parcaOn: 'varying float vTepe; varying float vKanal; uniform float uYanM; uniform float uTitre;',
      // Ortadaki ince kanal siyah; alevin dibinde metalik kaplama erir, altındaki mum görünür
      renk: `float kn_ = (1. - smoothstep(.0085, .0085 + fwidth(vKanal) * 1.3, vKanal)) * smoothstep(.10, .16, vTepe);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012), kn_); metalnessFactor *= 1. - kn_;
        float er_ = smoothstep(.16, .05, vTepe); metalnessFactor *= 1. - .65*er_; roughnessFactor = mix(roughnessFactor, .42, er_);`,
      isima: `{ float g = uYanM * uTitre;
        float yakin = exp(-vTepe*19.), genis = exp(-vTepe*7.);
        float yan_ = .65 + .35*abs(dot(normal, normalize(vViewPosition)));
        totalEmissiveRadiance += g * yan_ * (1. - kn_) * (vec3(.62,.25,.08) * genis * .55 + vec3(.95,.60,.28) * yakin * .85) + uDolgu * .55 * diffuseColor.rgb + kn_ * g * vec3(1.5,.42,.06) * (.55 + .45*exp(-vTepe*2.)); }`,
      degisken: { uYanM: yan, uTitre: titre },
    })
    const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true
    grup.add(m)

    // Fitil: kömürleşmiş, ucu kor
    const fy = new Yapi(), eg = (r() - .5) * .016, FB = .062
    fy.supur([v(F.x, F.y - .02, F.z), v(F.x, F.y + FB * .5, F.z), v(F.x + eg + .006, F.y + FB, F.z + .003)], (t) => .0066 * (1 - t * .25), 12, 8, { uc: 3 })
    const fg = fy.geometri()
    { const p = fg.getAttribute('position'), t = new Float32Array(p.count); for (let k = 0; k < p.count; k++) t[k] = (p.getY(k) - F.y) / FB; fg.setAttribute('aTepe', new THREE.BufferAttribute(t, 1)) }
    const fitil = new THREE.Mesh(fg, zenginlestir(new THREE.MeshStandardMaterial({ color: '#17110d', roughness: .95 }), {
      ad: 'fitil', tepeOn: 'attribute float aTepe; varying float vTepe;', tepe: 'vTepe = aTepe;',
      parcaOn: 'varying float vTepe; uniform float uKor;',
      renk: 'diffuseColor.rgb = mix(vec3(.62,.54,.42), diffuseColor.rgb, smoothstep(.0,.22,vTepe));',
      isima: 'totalEmissiveRadiance += uKor * (vec3(3.4,.62,.07)*smoothstep(.70,1.02,vTepe) + vec3(.35,.07,.01)*smoothstep(.25,.8,vTepe));',
      degisken: { uKor: kor },
    }))
    grup.add(fitil)

    const faz = r() * 10, uF = { uYer: { value: v(F.x + eg * .5, F.y + .030, F.z) }, uZaman, uEsinti, uFaz: { value: faz }, uYan: yan, uRuzgar: ruzgar, uPay: { value: 1 / Math.pow(plan.yerler.length, .7) * 1.4 } }
    const olc = plan.rakam ? .92 : .82
    const ortakMat = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false } as const
    const alev = new THREE.Mesh(kareGeo, new THREE.ShaderMaterial({ ...ortakMat, vertexShader: ALEV_TEPE, fragmentShader: ALEV_PARCA, uniforms: { ...uF, uBoyut: { value: new THREE.Vector2(.30 * olc, .44 * olc) } } }))
    alev.frustumCulled = false; alev.renderOrder = 5
    const hale = new THREE.Mesh(kareGeo, new THREE.ShaderMaterial({ ...ortakMat, vertexShader: ALEV_TEPE.replace('.5 - .17', '.5 - .44'), fragmentShader: HALE_PARCA, uniforms: { ...uF, uBoyut: { value: new THREE.Vector2(1.5, 1.5) } } }))
    hale.frustumCulled = false; hale.renderOrder = 4
    grup.add(hale, alev)

    const duman = { value: 0 }, dumanT = { value: 0 }
    const dm = new THREE.Mesh(kareGeo, new THREE.ShaderMaterial({ ...ortakMat, vertexShader: ALEV_TEPE.replace('.5 - .17', '.5'), fragmentShader: DUMAN_PARCA,
      uniforms: { uYer: { value: v(F.x + eg + .006, F.y + FB, F.z) }, uDuman: duman, uT: dumanT, uFaz: { value: faz }, uBoyut: { value: new THREE.Vector2(.55, 1.25) } } }))
    dm.frustumCulled = false; dm.renderOrder = 6; grup.add(dm)

    const dokun = new THREE.Mesh(new THREE.CapsuleGeometry(plan.rakam ? .24 : .10, .75, 3, 8), new THREE.MeshBasicMaterial({ visible: false }))
    dokun.position.set(plan.rakam ? (b.yer[0].x + b.yer[2].x) / 2 : F.x, F.y - .25, F.z)
    grup.add(dokun)
    mumlar.push({ yan, kor, ruzgar, esen: { v: 0 }, duman, dumanT, yanik: false, fitil: F, faz, geo, dokun });
    (mumlar[i] as Mum & { titre: { value: number } }).titre = titre
  })

  const g1 = (x: number) => { const i = Math.floor(x), f = x - i, h = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s) }; const k = f * f * (3 - 2 * f); return (h(i) * (1 - k) + h(i + 1) * k) * 2 - 1 }
  const w = new THREE.Vector3()
  /** Alevlerin titremesi ve ışığın sahneye dağılması */
  const guncelle = (zaman: number, matris: THREE.Matrix4, nefes = 0) => {
    const gecen = Math.max(0, zaman - uZaman.value)
    uZaman.value = zaman
    for (const m of mumlar) {
      const e = Math.max(m.esen.v, nefes), t = zaman + m.faz * 9
      m.ruzgar.value = e * .78 * (1 + .22 * uEsinti.value * g1(t * 9) + .10 * uEsinti.value * g1(t * 17))
      if (m.duman.value > 0) m.dumanT.value += gecen
    }
    const guc = (plan.rakam ? 3.3 : 2.7) / Math.pow(Math.max(1, mumlar.length), .55)
    for (let i = 0; i < EN_COK_MUM; i++) {
      const u = ortak.uMum.value[i], m = mumlar[i]
      if (!m || m.yan.value < .002) { u.w = 0; continue }
      const t = zaman + m.faz * 17, e = uEsinti.value
      const tt = 1 + e * (.10 * g1(t * 3.1) + .07 * g1(t * 8.7 + 4) + .05 * g1(t * 1.1))
      ;(m as Mum & { titre: { value: number } }).titre.value = tt
      w.copy(m.fitil); w.y += .13; w.applyMatrix4(matris)
      u.set(w.x + e * .010 * g1(t * 2.3), w.y + .012 * e * g1(t * 3.1), w.z + e * .010 * g1(t * 2.7 + 5), m.yan.value * guc * tt)
    }
  }
  return { grup, mumlar, guncelle, uEsinti }
}
