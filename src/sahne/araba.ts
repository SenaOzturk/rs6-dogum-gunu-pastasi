import * as THREE from 'three'
import { Yapi } from './yapi'
import { kalipla, kaynas } from './kalip'
import { zenginlestir } from './isik'
import type { Ayarlar } from '../ayarlar'

/* Ölçüler metre: x ileri, y yukarı, z yana. Gövde uzaklık alanından kalıplanır,
   cam, far, ızgara ve panel çizgileri piksel düzeyinde boyanır. */
const ONAKS = 1.4645, ARKAKS = -1.4645, ON = 2.385, ARKA = -2.61
export const far = { value: 0 }

/** Noktalardan geçen yumuşak eğri */
function egri(n: [number, number][]) {
  const m = n.map((p, i) => {
    const a = n[Math.max(0, i - 1)], b = n[Math.min(n.length - 1, i + 1)]
    const s0 = i ? (p[1] - a[1]) / (p[0] - a[0]) : NaN, s1 = i < n.length - 1 ? (b[1] - p[1]) / (b[0] - p[0]) : NaN
    if (isNaN(s0)) return s1
    if (isNaN(s1)) return s0
    return s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1)
  })
  return (x: number) => {
    if (x <= n[0][0]) return n[0][1]
    for (let i = 1; i < n.length; i++) if (x <= n[i][0]) {
      const h = n[i][0] - n[i - 1][0], t = (x - n[i - 1][0]) / h, t2 = t * t, t3 = t2 * t
      return (2 * t3 - 3 * t2 + 1) * n[i - 1][1] + (t3 - 2 * t2 + t) * h * m[i - 1] + (3 * t2 - 2 * t3) * n[i][1] + (t3 - t2) * h * m[i]
    }
    return n[n.length - 1][1]
  }
}
const kaputY = egri([[-2.7, 1.0], [-2.0, 1.015], [-1, 1.005], [.4, .985], [1.0, .965], [1.5, .915], [2.0, .845], [2.25, .775], [2.4, .70]])
const tavanY = egri([[-2.6, 1.20], [-2.3, 1.315], [-1.9, 1.385], [-1.2, 1.44], [-.4, 1.46], [.1, 1.435], [.5, 1.36], [1, 1.2]])
const plan = egri([[-2.61, .85], [-1.9, .905], [-1, .912], [1, .912], [1.9, .895], [2.385, .85]])
const yanP = egri([[.1, -.05], [.2, .0], [.27, -.004], [.36, -.034], [.5, -.030], [.66, -.004], [.775, .008], [.82, -.012], [1.0, -.078], [1.1, -.14]])
const onP = egri([[.12, .09], [.24, .0], [.6, .0], [.70, .025], [.78, .10], [.9, .34]])
const arkaP = egri([[.12, .14], [.3, .03], [.45, 0], [.66, 0], [.74, .045], [.80, .035], [.95, .07], [1.05, .14]])
const kabinG = egri([[.85, .87], [1.0, .838], [1.2, .752], [1.38, .645], [1.46, .58]])
const ys = THREE.MathUtils.smoothstep
const kesis = (a: number, b: number, k: number) => -kaynas(-a, -b, k)

function kabinParca(x: number, y: number, z: number) {
  const yan = z - (kabinG(y) - (x > .2 ? .06 * ((x - .2) / .8) ** 2 : 0) - (x < -1 ? .09 * ((-x - 1) / 1.4) ** 2 : 0))
  const on = (x - 1.06) * .482 + (y - .955) * .876 + .07 * (z / .7) ** 2
  const arka = (x + 2.47) * -.788 + (y - .98) * .616 + .06 * (z / .7) ** 2
  const ust = y - tavanY(x) + .05 * (z / .6) ** 2
  return { yan: yan * .9, on, arka, ust }
}
function govde(x: number, y: number, zz: number) {
  const z = Math.abs(zz)
  const kab = Math.max(1 - ys(Math.abs(x - ONAKS), .36, .70), 1 - ys(Math.abs(x - ARKAKS), .38, .78))
  const W = plan(x) + yanP(y) + kab * .058 * (1 - ys(y, .775, .85)) * ys(y, .18, .3)
  const c = z / .93
  let d = kesis(z - W, (y - kaputY(x) + .055 * c * c - .010 * Math.exp(-(((z - .56) / .05) ** 2)) * ys(x, 1, 1.3) * (1 - ys(x, 2, 2.3))) * .97, .09)
  d = kesis(d, (x - ON + .40 * c ** 3.2 + onP(y)) * .88, .07)
  d = kesis(d, (ARKA + .24 * c ** 3.6 + arkaP(y) - x) * .92, .07)
  d = kesis(d, .155 - y, .03)
  if (y > .8) {
    const k = kabinParca(x, y, z)
    let m = kesis(k.yan, k.ust, .10)
    m = kesis(m, k.on, .05); m = kesis(m, k.arka, .05); m = Math.max(m, .85 - y)
    d = kaynas(d, m, .035)
    // Tavan rüzgârlığı
    const qx = Math.abs(x + 2.23) - .13, qy = Math.abs(y - 1.322 - (x + 2.23) * .20) - .010, qz = z - .55
    d = kaynas(d, Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - .010, .07)
  }
  if (y < .85) for (const a of [ONAKS, ARKAKS]) d = kesis(d, -Math.max(Math.hypot(x - a, y - .368) - .398, .56 - z), .014)
  return d
}
/** Cam sınırına uzaklık: artı değer camın içi */
function camAlani(x: number, y: number, zz: number) {
  if (y < .93) return -.2
  const z = Math.abs(zz), k = kabinParca(x, y, z)
  // Üç cam ayrı ayrı sürekli alanlardır; en büyüğü alınınca kenarlar kırılmaz
  const on = Math.min(kabinG(y) - .062 - z - .05 * Math.max(0, x - .2), y - .985, tavanY(.2) - .035 - y, k.on + .05)
  const arka = Math.min(kabinG(y) - .15 - z, y - 1.005, 1.285 - y, k.arka + .05)
  const yan = Math.min(tavanY(x) - .088 - y, y - 1.012 - ys(-x, 1.4, 2.2) * .03, -((x - 1.06) * .482 + (y - .955) * .876) - .06, (x + 2.17) * .8 - (y - 1.02) * .6, k.yan + .07)
  return Math.max(on, arka, yan)
}

const BOYA = /* glsl */ `
float cz(float d, float w){ float a = fwidth(d) + .0006; return 1. - smoothstep(w, w + a, abs(d)); }
float ic(float d){ float a = fwidth(d) + .0004; return smoothstep(-a, a, d); }
// Altıgen petek: kenara uzaklık
float petek(vec2 p){ vec2 r = vec2(1., 1.7320508), h = r*.5; vec2 a = mod(p, r) - h, b = mod(p - h, r) - h; vec2 g = dot(a,a) < dot(b,b) ? a : b; g = abs(g); return .5 - max(dot(g, vec2(.5, .8660254)), g.x); }
`
const RENK = /* glsl */ `
float yan_ = abs(vYer.z), X = vYer.x, Y_ = vYer.y;
float cam = ic(vCam);
float onYuz = step(1.75, X), arkaYuz = step(X, -2.15);
vec3 siyah = vec3(.010), Nb = normalize(vNesne);
float parla = 0., farM = 0., stopM = 0., koyu = 0.;
// Cam çevresi siyah çıta ve B, C direkleri
koyu = max(koyu, ic(vCam + .020) * step(.93, Y_));
// Marşpiyel, tampon altı ve difüzör
koyu = max(koyu, ic(.235 - Y_) );
koyu = max(koyu, arkaYuz * ic(.40 - Y_ - .10*smoothstep(.55,.85,yan_)));
// --- Ön yüz ---
float izgGen = Y_ > .47 ? mix(.60, .47, (Y_-.47)/.235) : mix(.44, .60, (Y_-.225)/.245);
float izg = min(min(izgGen - yan_, .705 - Y_), Y_ - .225);
float izgM = onYuz * ic(izg) * step(2.0, X);
float cerc = onYuz * ic(izg + .020) * step(2.0, X);
float alY = min(min(yan_ - (.665 + (.50-Y_)*.12), .905 - yan_), min(.505 - Y_ + (yan_-.7)*.22, Y_ - .235));
float al = onYuz * ic(alY);
koyu = max(koyu, max(cerc, al));
vec2 pq = vec2(vYer.z, Y_) * 21.;
float pk = petek(pq);
float tel = smoothstep(.115, .075, pk);
// Farlar: ince, dışa doğru yükselen kama
float fAlt = .605 + (yan_-.56)*.10, fUst = .690 + (yan_-.56)*.13;
float fd = min(min(Y_ - fAlt, fUst - Y_), min(yan_ - .565 - (.70-Y_)*.35, X - 1.86));
farM = onYuz * ic(fd);
float led = farM * smoothstep(.016, .010, abs(Y_ - fUst + .020)) * step(.26, fract(yan_*17. + (Y_-.6)*6.));
float mercek = farM * step(Y_, fUst - .036) * smoothstep(.36, .30, abs(fract((yan_-.60)*10.5) - .5)) * step(.60, yan_) * step(yan_, .885);
// --- Arka ---
float sAlt = .800, sUst = .912 - (yan_-.5)*.02;
float sd = min(min(Y_ - sAlt - (.95-yan_)*.05, sUst - Y_), yan_ - .36);
stopM = arkaYuz * ic(sd);
float serit = arkaYuz * ic(.012 - abs(Y_ - .868)) * step(yan_, .37);
float stopLed = stopM * max(smoothstep(.013,.008,abs(Y_ - sUst + .022)), smoothstep(.36,.28,abs(fract(yan_*14.) - .5)) * step(Y_, sUst - .045));
// --- Panel aralıkları ---
float kapi = 0.;
float yanYuz = step(.60, yan_) * (1. - onYuz) * step(-2.1, X);
float kY = step(.27, Y_) * step(Y_, 1.0);
kapi = max(kapi, cz(X - .815 + (Y_-.6)*.05, .0032) * kY);
kapi = max(kapi, cz(X + .235, .0032) * step(.27, Y_));
float arkaKapi = Y_ > .72 ? X + 1.17 + (Y_-.72)*.75 : length(vec2(X + 1.4645, Y_ - .368)) - .455;
kapi = max(kapi, cz(arkaKapi, .0032) * step(.27, Y_) * step(-1.46, X) * step(X, -.8));
kapi = max(kapi, cz(Y_ - .275, .003) * step(-1.05, X) * step(X, .82));
kapi *= yanYuz;
kapi = max(kapi, cz(yan_ - .735 + (X-1.)*.045, .0032) * step(1.02, X) * step(X, 2.17) * step(.55, Nb.y));
kapi = max(kapi, cz(X - 2.17 + yan_*yan_*.16, .0035) * step(yan_, .70) * step(.5, Nb.y));
kapi = max(kapi, cz(Y_ - .715, .003) * step(.5, abs(Nb.z)) * step(1.86, X) * 0.);
kapi = max(kapi, cz(X - 1.885 + (Y_-.6)*.25, .003) * step(.5, yan_) * step(.60, Y_) * step(Y_, .78) * 0.);
kapi = max(kapi, arkaYuz * cz(Y_ - .735, .0035) * step(yan_, .80));
diffuseColor.rgb = mix(diffuseColor.rgb, siyah, koyu);
roughnessFactor = mix(roughnessFactor, .30, koyu);
diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.0015), vec3(.030), tel), max(izgM, al));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.004,.005,.006), cam);
roughnessFactor = mix(roughnessFactor, .10, cam);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.010) + vec3(.30)*led + vec3(.035)*mercek, farM);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10,.002,.004) + vec3(.30,.01,.012)*stopLed, max(stopM, serit));
diffuseColor.rgb *= 1. - .82*kapi;
float kaplamaYok = max(max(izgM, al)*.75, kapi);
`

/** Tekerlek ekseni z olan döner parça */
function donel(y: Yapi, prof: [number, number][], seg: number, renk: THREE.Color, m: THREE.Matrix4) {
  const g = new Yapi(), n = prof.length - 1
  g.yuzey(seg, n * 2, (a, b, o) => {
    const k = Math.min(n - 1, Math.floor(b * n)), t = b * n - k, r = prof[k][0] + (prof[k + 1][0] - prof[k][0]) * t, z = prof[k][1] + (prof[k + 1][1] - prof[k][1]) * t
    o.set(Math.cos(a * Math.PI * 2) * r, Math.sin(a * Math.PI * 2) * r, z)
  }, (a, b) => [a, b], false, () => renk)
  y.ekle(g, m)
}

export function arabaKur(a: Ayarlar, yer: THREE.Matrix4) {
  const grup = new THREE.Group(), pisecek: { geo: THREE.BufferGeometry; renk: THREE.Color }[] = []
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const boya = new THREE.Color(a.araba.boya), siyah = new THREE.Color(.012, .012, .013)
  const bitir = (y: Yapi, mat: THREE.Material, renk: THREE.Color) => {
    const t = new Yapi(); t.ekle(y, yer)
    const geo = t.geometri(), m = new THREE.Mesh(geo, mat)
    geo.setAttribute('aYer', new THREE.Float32BufferAttribute(y.p, 3))
    m.castShadow = m.receiveShadow = true
    grup.add(m); pisecek.push({ geo, renk })
    return geo
  }

  // --- Gövde ---
  const g = kalipla(govde, v(-2.70, .10, -1.05), v(2.46, 1.52, 1.05), .0215)
  const geo = bitir(g, zenginlestir(new THREE.MeshPhysicalMaterial({ color: boya, roughness: .48, clearcoat: 1, clearcoatRoughness: .035, side: THREE.DoubleSide }), {
    ad: 'araba', gi: true,
    tepeOn: 'attribute vec3 aYer; attribute float aCam; varying vec3 vYer; varying vec3 vNesne; varying float vCam;', tepe: 'vYer = aYer; vCam = aCam; vNesne = normal;',
    parcaOn: 'varying vec3 vYer; varying vec3 vNesne; varying float vCam; uniform float uFar;' + BOYA, renk: RENK,
    isima: `totalEmissiveRadiance += uFar * (vec3(1.,.96,.88)*(led*2.6 + mercek*1.0) + vec3(1.,.035,.02)*(stopLed*2.3 + serit*1.3 + stopM*.10));`,
    kaplama: 'material.clearcoat *= (1. - kaplamaYok) * (1. - .90*cam); material.specularColor *= 1. - .55*cam;',
    degisken: { uFar: far },
  }), boya)
  geo.setAttribute('aCam', new THREE.Float32BufferAttribute(Array.from({ length: g.adet }, (_, i) => camAlani(g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2])), 1))

  // --- Tekerlekler ---
  const lastik = new Yapi(), jant = new Yapi(), ayr = new Yapi()
  const kau = new THREE.Color(.016, .016, .017), koyuJ = new THREE.Color(.10, .105, .11), acik = new THREE.Color(.50, .51, .52), disk = new THREE.Color(.34, .34, .35), kal = new THREE.Color(a.araba.kaliper)
  for (const x of [ONAKS, ARKAKS]) for (const s of [1, -1]) {
    const m = new THREE.Matrix4().makeTranslation(x, .368, s * .795)
    if (s < 0) m.multiply(new THREE.Matrix4().makeRotationY(Math.PI))
    // Profil dıştan içe; z artı yönü arabanın dışı
    donel(lastik, [[.284, .128], [.296, .143], [.318, .147], [.345, .139], [.361, .118], [.366, .09], [.366, 0], [.366, -.09], [.355, -.13], [.30, -.145], [.28, -.12]].reverse() as [number, number][], 64, kau, m)
    donel(jant, [[.255, -.11], [.262, .05], [.268, .115], [.276, .134], [.286, .136], [.290, .126]].reverse() as [number, number][], 64, acik, m)
    donel(jant, [[.0, -.02], [.262, -.02]].reverse() as [number, number][], 40, siyah, m)
    donel(jant, [[.09, .022], [.205, .022], [.208, .0]].reverse() as [number, number][], 48, disk, m)
    donel(jant, [[0, .100], [.040, .098], [.052, .086], [.060, .04]].reverse() as [number, number][], 32, koyuJ, m)
    // Beş çift kollu 22 inç jant
    for (let k = 0; k < 5; k++) for (const e of [-1, 1]) {
      const t0 = (k / 5) * Math.PI * 2 + .31, u = new Yapi()
      const P = (r: number, da: number, z: number) => v(Math.cos(t0 + da * e) * r, Math.sin(t0 + da * e) * r, z)
      u.supur([P(.036, .28, .082), P(.12, .13, .090), P(.20, .165, .104), P(.272, .235, .118)], (t) => .0135 + t * .003, 14, 12, { uc: 2, kesit: (f) => [Math.sign(Math.cos(f)) * Math.abs(Math.cos(f)) ** .5, Math.sign(Math.sin(f)) * Math.abs(Math.sin(f)) ** .5], renk: k % 1 ? acik : new THREE.Color(.22, .225, .23) })
      jant.ekle(u, m)
    }
    const c = new Yapi(), yon = x > 0 ? Math.PI * .93 : .22
    c.supur(Array.from({ length: 6 }, (_, i) => { const t = yon - .42 + i * .168; return v(Math.cos(t) * .180, Math.sin(t) * .180, .045) }), () => .036, 16, 12, { uc: 3, renk: kal })
    ayr.ekle(c, m)
  }
  bitir(lastik, zenginlestir(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, side: THREE.DoubleSide }), { ad: 'lastik', gi: true }), kau)
  bitir(jant, zenginlestir(new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: .9, roughness: .26, side: THREE.DoubleSide }), { ad: 'jant', gi: true }), koyuJ)

  // --- Ayrıntılar: ayna, tavan rayı, egzoz, kapı kolu ---
  for (const s of [1, -1]) {
    ayr.supur([v(.80, 1.005, s * .82), v(.79, 1.03, s * .92)], () => .018, 4, 10, { uc: 2, renk: siyah })
    const ay = new Yapi()
    ay.yuzey(26, 14, (p, q, o) => {
      const t = p * Math.PI * 2, f = q * Math.PI, e = .62, w = (n: number) => Math.sign(n) * Math.abs(n) ** e
      o.set(.79 + w(Math.cos(t) * Math.sin(f)) * .062, 1.062 + w(Math.cos(f)) * .058, s * 1.0 + w(Math.sin(t) * Math.sin(f)) * .095)
    }, (p, q) => [p, q], false, () => siyah)
    ayr.ekle(ay, new THREE.Matrix4())
    ayr.supur([v(.12, 1.372, s * .575), v(0, 1.412, s * .578), v(-.7, 1.440, s * .578), v(-1.4, 1.412, s * .570), v(-1.95, 1.345, s * .555), v(-2.05, 1.315, s * .55)], () => .013, 40, 10, { uc: 3, renk: siyah })
    for (const x of [.0, -1.0]) ayr.supur([v(x - .10, .845, s * .893), v(x, .850, s * .907), v(x + .10, .845, s * .896)], () => .012, 10, 10, { uc: 3, renk: boya })
    // Büyük oval RS egzozları
    const eg = new Yapi(), cr = new THREE.Color(.16, .16, .165), ic = new THREE.Color(.004, .004, .004)
    const oval = (r: number, x: number, renk: THREE.Color, r2: number, x2: number) => eg.yuzey(36, 2, (p, q, o) => { const t = p * Math.PI * 2, k = r + (r2 - r) * q; o.set(x + (x2 - x) * q, .300 + Math.sin(t) * k * .62, s * .63 + Math.cos(t) * k * s) }, (p, q) => [p, q], s < 0, () => renk)
    oval(.100, -2.44, cr, .100, -2.645); oval(.100, -2.645, cr, .088, -2.650); oval(.088, -2.650, ic, .082, -2.50); oval(.082, -2.52, ic, .001, -2.52)
    ayr.ekle(eg, new THREE.Matrix4())
  }
  bitir(ayr, zenginlestir(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .32, clearcoat: 1, clearcoatRoughness: .08, side: THREE.DoubleSide }), { ad: 'ayrinti', gi: true }), siyah)

  // --- Plaka ve RS 6 yazısı ---
  const yazi = (w: number, h: number, ciz: (x: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; ciz(c.getContext('2d')!)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
  }
  const metin = (a.araba.plaka || `${a.isim.split(' ')[0]} ${a.yas}`).toLocaleUpperCase('tr')
  const pl = yazi(1040, 224, (x) => {
    x.fillStyle = '#eeece6'; x.fillRect(0, 0, 1040, 224); x.fillStyle = '#1b3f94'; x.fillRect(0, 0, 92, 224)
    x.strokeStyle = '#151515'; x.lineWidth = 10; x.strokeRect(5, 5, 1030, 214)
    x.fillStyle = '#fff'; x.font = "700 46px 'Hanken Grotesk Variable',sans-serif"; x.textAlign = 'center'; x.fillText('TR', 48, 196)
    x.fillStyle = '#141414'; let b = 168; const F = () => { x.font = `700 ${b}px 'Hanken Grotesk Variable',sans-serif` }; F()
    while (x.measureText(metin).width > 880) { b -= 6; F() }
    x.fillText(metin, 566, 112 + b * .36)
  })
  const rs = yazi(512, 160, (x) => { x.clearRect(0, 0, 512, 160); x.fillStyle = '#b3121c'; x.beginPath(); x.moveTo(40, 128); x.lineTo(78, 32); x.lineTo(150, 32); x.lineTo(112, 128); x.fill(); x.fillStyle = '#e6e6e6'; x.font = "italic 800 124px 'Hanken Grotesk Variable',sans-serif"; x.fillText('RS 6', 168, 125) })
  const pm = new THREE.MeshStandardMaterial({ map: pl, roughness: .45 }), rm = new THREE.MeshStandardMaterial({ map: rs, roughness: .35, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })
  const levha = (mat: THREE.MeshStandardMaterial, ad: string, w: number, h: number, x: number, y: number, z: number, yon: number, eg = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), zenginlestir(mat, { ad }))
    m.rotation.set(0, yon * Math.PI / 2, 0); m.rotateX(eg); m.position.set(x, y, z)
    const k = new THREE.Group(); k.matrixAutoUpdate = false; k.matrix.copy(yer); k.add(m); grup.add(k)
  }
  levha(pm, 'plaka', .52, .112, ON + .012, .375, 0, 1); levha(pm, 'plaka', .52, .112, ARKA - .010, .585, 0, -1)
  levha(rm, 'rs', .19, .06, ON + .010, .625, -.27, 1); levha(rm, 'rs', .20, .062, ARKA + .028, .775, -.52, -1)

  // Far haleleri
  const haleM = new THREE.ShaderMaterial({
    uniforms: { uFar: far, uR: { value: new THREE.Color(1, .93, .8) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `varying vec2 q; varying float gor; void main(){ q = position.xy*2.; vec4 c = modelMatrix*vec4(0.,0.,0.,1.); vec3 ileri = normalize((modelMatrix*vec4(1.,0.,0.,0.)).xyz); gor = smoothstep(.05,.7,dot(ileri, normalize(cameraPosition-c.xyz)));
      vec4 m = viewMatrix*c; m.xy += position.xy*vec2(.62,.42); m.z += .10; gl_Position = projectionMatrix*m; }`,
    fragmentShader: `varying vec2 q; varying float gor; uniform float uFar; uniform vec3 uR; void main(){ float r = length(q); float g = exp(-r*r*7.)*.42 + exp(-r*r*50.)*.5; gl_FragColor = vec4(uR*g*uFar*gor*smoothstep(1.,.6,r), 1.); }`,
  })
  for (const s of [1, -1]) { const h = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), haleM); h.position.copy(v(2.18, .65, s * .73).applyMatrix4(yer)); h.renderOrder = 7; h.frustumCulled = false; grup.add(h) }
  return { grup, pisecek }
}
