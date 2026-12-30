import * as THREE from 'three'
import gsap from 'gsap'
import type { Ayarlar } from '../ayarlar'
import { GUNES, GOLGE_YARI, GOLGE_DERINLIK, ortak } from './isik'
import { pisiriciOlustur, dokulariUret } from './dokular'
import { odaYansimasi, odaKur, standKur, TABAK_UST } from './oda'
import { pastaKur, R, KAT2, ARABA_Z } from './pasta'
import { arabaKur, far } from './araba'
import { kremaYazi } from './yazi'
import { mumYerleri, mumlariKur, type Mum } from './mum'
import { ortamPisir } from './pisim'
import { konfetiKur } from './konfeti'

const nefes = () => new Promise<void>((r) => setTimeout(r, 0))

/** Açılışta pastanın dönüşü; krema yazı bu açıda tam karşıya bakar */
const ACILIS = -.88

export class Sahne {
  private gl: THREE.WebGLRenderer
  private sahne = new THREE.Scene()
  private kamera = new THREE.PerspectiveCamera(26, 1, .5, 40)
  private gunes = new THREE.DirectionalLight('#ffe9cd', 1)
  private pasta = new THREE.Group()
  private mum!: ReturnType<typeof mumlariKur>
  private konfeti!: ReturnType<typeof konfetiKur>
  private kutlama?: gsap.core.Tween
  private golgeSayac = 0
  private at: (() => void)[] = []
  private saat = new THREE.Timer()
  private bitti = false
  private hazir = false
  private sonKare = 0
  private sakin = true
  /** 0 gündüz aydınlığı, 1 mum ışığında loş oda */
  private los = { v: 0 }
  private aci = ACILIS
  private hiz = 0
  private surukle: { id: number; x: number; t: number; yol: number; x0: number; y0: number; tur: '' | 'cevir' | 'ufle' } | null = null
  private sonAci = 999
  private donus?: gsap.core.Tween
  private hedefAci: number | null = null
  private oran = 1
  private kare = { top: 0, n: 0, son: 0, iyi: 0, geri: 0 }
  onLos?: (v: number) => void
  onCevir?: () => void
  onKutla?: (acik: boolean) => void
  onYanan?: (yanan: number, toplam: number) => void
  private bekleyen: gsap.core.Tween[] = []
  /** Mikrofon ya da parmakla gelen anlık üfleme (0..1) */
  private nefes = { hedef: 0, v: 0, birikim: 0, mikrofon: false }

  constructor(private tuval: HTMLCanvasElement, private ayar: Ayarlar, private azHareket: boolean) {
    this.gl = new THREE.WebGLRenderer({ canvas: tuval, antialias: true, powerPreference: 'high-performance' })
    this.gl.toneMapping = THREE.ACESFilmicToneMapping
    this.gl.shadowMap.enabled = true
    this.gl.shadowMap.type = THREE.BasicShadowMap
    this.gl.shadowMap.autoUpdate = false
    this.gl.setClearColor('#0c0b0b')
    this.oran = this.enCok()
  }

  async kur() {
    const t0 = performance.now()
    const pis = pisiriciOlustur(this.gl)
    const dokular = dokulariUret(pis.pisir)
    this.at.push(pis.at)
    await nefes()
    const oda = odaYansimasi(this.gl)
    this.sahne.environment = oda.texture
    this.at.push(() => oda.dispose())
    const o = odaKur(dokular)
    this.sahne.add(o.grup)
    const stand = standKur()
    if (this.bitti) return
    this.sahne.add(stand.sabit)
    this.pasta.add(stand.donen)
    await nefes()
    const plan = mumYerleri(this.ayar.yas)
    const yazi = await kremaYazi(this.ayar.isim, R, TABAK_UST + .355, -ACILIS)
    if (this.bitti) return
    const p = pastaKur(this.ayar, dokular, plan.yerler.flatMap((y) => y.yer), yazi, -ACILIS)
    this.pasta.add(p.grup)
    await nefes()
    const S = .385
    const araba = arabaKur(this.ayar, new THREE.Matrix4().compose(new THREE.Vector3(.043, KAT2 + .004, ARABA_Z), new THREE.Quaternion(), new THREE.Vector3(S, S, S)))
    this.pasta.add(araba.grup)
    this.sahne.add(p.masaKir)
    await nefes()
    this.mum = mumlariKur(this.ayar, plan, dokular)
    this.pasta.add(this.mum.grup)
    this.mum.uEsinti.value = this.azHareket ? .25 : 1
    this.sahne.add(this.pasta)
    this.konfeti = konfetiKur(this.azHareket)
    this.sahne.add(this.konfeti.m)
    this.at.push(() => this.konfeti.birak())
    await nefes()
    if (this.bitti) return
    ortamPisir(this.gl, [
      ...p.pisecek, ...araba.pisecek,
      { geo: stand.tabakGeo, renk: new THREE.Color('#d8cfc0') },
      { geo: stand.ayakGeo, renk: new THREE.Color('#77797b') },
      ...this.mum.mumlar.map((m) => ({ geo: m.geo, renk: new THREE.Color(plan.rakam ? this.ayar.mum.rakamRengi : this.ayar.mum.renkler[0]) })),
      { geo: o.masaGeo, renk: new THREE.Color('#151312'), engel: false },
      { geo: p.masaKirGeo, renk: new THREE.Color(this.ayar.pasta.kekRengi), engel: false },
    ])

    // Mum ışığını kesen katlar ve tabak
    ortak.uDisk.value[0].set(KAT2, R, .10)
    ortak.uDisk.value[1].set(TABAK_UST, 1.68, .16)
    ortak.uDisk.value[2].set(-9, 0, .1)

    const g = this.gunes
    g.position.copy(GUNES).multiplyScalar(7); g.position.y += 1.2
    g.target.position.set(0, 1.2, 0)
    g.castShadow = true
    g.shadow.mapSize.set(1536, 1536)
    g.shadow.bias = -.0006; g.shadow.normalBias = .012
    const k = g.shadow.camera
    k.left = k.bottom = -GOLGE_YARI; k.right = k.top = GOLGE_YARI; k.near = .5; k.far = .5 + GOLGE_DERINLIK
    this.sahne.add(g, g.target)

    this.boyut()
    const ro = new ResizeObserver(() => this.boyut())
    ro.observe(this.tuval.parentElement!)
    this.at.push(() => ro.disconnect())
    this.dinle()
    this.isikAyarla()
    this.hazir = true
    if (import.meta.env.DEV) (window as unknown as { __gsap: typeof gsap }).__gsap = gsap
    if (import.meta.env.DEV) console.info('kurulum ms', Math.round(performance.now() - t0))
    this.gl.setAnimationLoop(() => this.ciz())
  }

  // ---------- Mumlar ----------
  yak(i: number) {
    const m = this.mum?.mumlar[i]
    if (!m || m.yanik) return
    m.yanik = true
    this.kutlama?.kill(); this.konfeti.topla(); this.onKutla?.(false)
    gsap.killTweensOf([m.yan, m.kor, m.esen, m.duman])
    m.esen.v = 0; gsap.to(m.duman, { value: 0, duration: .3 })
    gsap.to(m.kor, { value: 1, duration: .25 })
    gsap.timeline().to(m.yan, { value: .45, duration: .22, ease: 'power2.out' }).to(m.yan, { value: 1.12, duration: .35, ease: 'power2.out' }).to(m.yan, { value: 1, duration: .5, ease: 'sine.inOut' })
    this.losHedef()
  }
  hepsiniYak() {
    this.beklemeyiBirak()
    const n = this.mum?.mumlar.length ?? 0
    for (let i = 0; i < n; i++) this.bekleyen.push(gsap.delayedCall(this.azHareket ? 0 : i * .28, () => { if (!this.bitti) this.yak(i) }))
  }
  private beklemeyiBirak() { this.bekleyen.forEach((b) => b.kill()); this.bekleyen = [] }

  /** Alev önce yatar, küçülür, sonra kopar; fitilde kor ve duman kalır */
  private sondur(m: Mum) {
    if (!m.yanik) return
    m.yanik = false
    gsap.killTweensOf([m.yan, m.kor, m.esen, m.duman])
    const h = this.azHareket ? .5 : 1
    gsap.timeline()
      .to(m.esen, { v: 1, duration: .24 * h, ease: 'power2.out' })
      .to(m.yan, { value: .42, duration: .26 * h, ease: 'power1.in' }, .10 * h)
      .to(m.yan, { value: 0, duration: .13 * h, ease: 'power2.in' })
      .call(() => { m.dumanT.value = 0; m.duman.value = 1 })
      .to(m.esen, { v: 0, duration: .5 })
    gsap.to(m.kor, { value: 0, duration: 2.6, delay: .45, ease: 'power1.in' })
    gsap.to(m.duman, { value: 0, duration: 2.8, delay: 1.9, ease: 'sine.inOut' })
    // Son mum da sönünce, duman yükselirken kutlama başlar
    if (!this.mumlar.some((k) => k.yanik)) {
      this.kutlama?.kill()
      this.kutlama = gsap.delayedCall(1.3, () => { this.konfeti.yagdir(this.aci); this.onKutla?.(true) })
    }
    this.losHedef()
  }
  /** Yanan mumlar, ekranda soldan sağa */
  private sirali() {
    const w = new THREE.Vector3()
    return this.mumlar.filter((m) => m.yanik).map((m) => ({ m, x: w.copy(m.fitil).applyMatrix4(this.pasta.matrixWorld).x })).sort((a, b) => a.x - b.x).map((k) => k.m)
  }
  hepsiniUfle() {
    const s = this.sirali()
    if (!s.length) return
    this.beklemeyiBirak()
    const ara = Math.min(.34, 1.6 / Math.max(1, s.length))
    s.forEach((m, i) => {
      // Sırası gelmeyenler de esintiyi duyar
      gsap.to(m.esen, { v: .42, duration: .3, ease: 'sine.out' })
      this.bekleyen.push(gsap.delayedCall(.22 + i * ara, () => this.sondur(m)))
    })
  }
  mikrofonNefesi(v: number) { this.nefes.hedef = v; this.nefes.mikrofon = v > 0 }
  private nefesIlerle(dt: number) {
    const n = this.nefes
    n.v += (n.hedef - n.v) * Math.min(1, dt * (n.hedef > n.v ? 9 : 5))
    if (n.v < .002) n.v = 0
    if (!n.mikrofon) { n.birikim = 0; return }
    // Yeterince güçlü üflendikçe sıradaki mum söner; hafif nefes yalnızca eğer
    if (n.v > .38) n.birikim += dt * n.v
    if (n.birikim > .20) { n.birikim = 0; const m = this.sirali()[0]; if (m) { this.beklemeyiBirak(); this.sondur(m) } }
  }
  get mumlar(): Mum[] { return this.mum?.mumlar ?? [] }
  private losHedef() {
    this.onYanan?.(this.mumlar.filter((m) => m.yanik).length, this.mumlar.length)
    const hepsi = this.mumlar, y = hepsi.filter((m) => m.yanik).length / Math.max(1, hepsi.length)
    gsap.to(this.los, { v: y, duration: this.azHareket ? .6 : 2.4, ease: 'sine.inOut', overwrite: true, onUpdate: () => this.isikAyarla() })
  }
  private isikAyarla() {
    const v = this.los.v, l = (a: number, b: number) => a + (b - a) * v
    this.gunes.intensity = l(3.9, .26)
    this.gunes.color.set('#ffd29a').lerp(new THREE.Color('#ffe0bd'), v * .7)
    this.sahne.environmentIntensity = l(.95, .125)
    this.gl.toneMappingExposure = l(1.0, 1.36)
    ortak.uDolgu.value.setRGB(.200, .112, .054).multiplyScalar(v)
    // Oda karardıkça farlar devreye girer
    far.value = THREE.MathUtils.smoothstep(v, .35, 1)
    this.onLos?.(v)
  }

  // ---------- Çevirme ----------
  /** Düğme ve klavye için: derece cinsinden yumuşak dönüş */
  cevir(derece: number) {
    this.hiz = 0
    this.donus?.kill()
    const h = { a: this.aci }
    this.hedefAci = (this.hedefAci ?? this.aci) + THREE.MathUtils.degToRad(derece)
    this.donus = gsap.to(h, { a: this.hedefAci, duration: this.azHareket ? .01 : .9, ease: 'power2.out', onUpdate: () => { this.aci = h.a }, onComplete: () => { this.hedefAci = null } })
    this.onCevir?.()
  }
  private dinle() {
    const t = this.tuval
    const bas = (e: PointerEvent) => {
      if (this.surukle) return
      this.donus?.kill(); this.hedefAci = null
      t.setPointerCapture(e.pointerId)
      this.surukle = { id: e.pointerId, x: e.clientX, t: e.timeStamp, yol: 0, x0: e.clientX, y0: e.clientY, tur: '' }
      this.hiz = 0
    }
    const git = (e: PointerEvent) => {
      const s = this.surukle
      if (!s || s.id !== e.pointerId) return
      const gx = e.clientX - s.x0, gy = s.y0 - e.clientY
      if (!s.tur) {
        if (Math.hypot(gx, gy) < 8) return
        // Yukarı kaydırmak üfler, yana kaydırmak çevirir
        s.tur = gy > Math.abs(gx) * 1.2 && this.mumlar.some((m) => m.yanik) ? 'ufle' : 'cevir'
        s.x = e.clientX; s.t = e.timeStamp
      }
      if (s.tur === 'ufle') { this.nefes.hedef = THREE.MathUtils.clamp(gy / 200, 0, .8); return }
      const dx = e.clientX - s.x, dt = Math.max(1, e.timeStamp - s.t) / 1000
      const d = dx * (Math.PI * 1.15) / Math.min(t.clientWidth, 620)
      this.aci += d
      this.hiz = this.hiz * .6 + (d / dt) * .4
      s.x = e.clientX; s.t = e.timeStamp; s.yol += Math.abs(dx)
    }
    const birak = (e: PointerEvent) => {
      const s = this.surukle
      if (!s || s.id !== e.pointerId) return
      this.surukle = null
      if (s.tur === 'ufle') { this.nefes.hedef = 0; if (e.type === 'pointerup' && s.y0 - e.clientY > 70) this.hepsiniUfle(); return }
      if (e.timeStamp - s.t > 90) this.hiz = 0
      this.hiz = THREE.MathUtils.clamp(this.hiz, -7, 7)
      if (this.azHareket) this.hiz = 0
      if (s.yol > 12) this.onCevir?.()
    }
    t.addEventListener('pointerdown', bas); t.addEventListener('pointermove', git)
    t.addEventListener('pointerup', birak); t.addEventListener('pointercancel', birak)
    this.at.push(() => { t.removeEventListener('pointerdown', bas); t.removeEventListener('pointermove', git); t.removeEventListener('pointerup', birak); t.removeEventListener('pointercancel', birak) })
  }

  // ---------- Çizim ----------
  private boyut() {
    const e = this.tuval.parentElement!, w = e.clientWidth, h = e.clientHeight
    if (!w || !h) return
    this.gl.setPixelRatio(this.oran)
    this.gl.setSize(w, h, false)
    const k = this.kamera
    k.aspect = w / h
    // Tabak genişliği ve mumların ucu her ekranda sığsın
    const yatay = 1.90, dikey = w > h ? 2.45 : h < 700 ? 2.45 : 2.3, tn = Math.tan(THREE.MathUtils.degToRad(k.fov / 2))
    const uz = Math.max(yatay / (tn * k.aspect), dikey / tn)
    const eg = THREE.MathUtils.degToRad(21), hedefY = w > h ? 1.42 : 1.55
    k.position.set(0, hedefY + Math.sin(eg) * uz, Math.cos(eg) * uz)
    k.lookAt(0, hedefY, 0)
    k.updateProjectionMatrix()
  }
  private ciz() {
    // Pasta dururken saniyede 30, çevrilirken ya da konfeti yağarken en çok 60 kare çizilir
    const simdi = performance.now(), sakin = !this.surukle && !this.hiz && !this.donus?.isActive() && !this.konfeti.durum().havada
    if (document.hidden || simdi - this.sonKare < (sakin ? 31 : 14)) return
    this.sonKare = simdi
    if (sakin !== this.sakin) { this.sakin = sakin; this.kare.top = this.kare.n = 0 }
    this.saat.update()
    const dt = Math.min(this.saat.getDelta(), .05), z = this.saat.getElapsed()
    if (!this.surukle && this.hiz) {
      this.aci += this.hiz * dt
      this.hiz *= Math.exp(-2.3 * dt)
      if (Math.abs(this.hiz) < .012) this.hiz = 0
    }
    if (Math.abs(this.aci - this.sonAci) > 1e-4) {
      this.pasta.rotation.y = this.aci
      this.pasta.updateMatrixWorld()
      this.sonAci = this.aci
      this.gl.shadowMap.needsUpdate = true
    }
    this.nefesIlerle(dt)
    // Konfeti gölgesi her karede değil, dört karede bir yenilenir
    if (this.konfeti.guncelle(dt, this.aci)) { if (++this.golgeSayac % 4 === 0) this.gl.shadowMap.needsUpdate = true }
    else if (this.golgeSayac) { this.golgeSayac = 0; this.gl.shadowMap.needsUpdate = true }
    this.mum.guncelle(z, this.pasta.matrixWorld, this.nefes.v)
    // Çözünürlük değişince tuval silinir; ölçüm bu yüzden çizimden önce yapılır
    this.hizOlc()
    this.gl.render(this.sahne, this.kamera)
  }
  /** Kare süresi uzarsa çözünürlüğü kademeli düşürür */
  /** Büyük ekranda piksel sayısı sınırlı kalır; bilgisayar ve telefon boşuna yorulmaz */
  private enCok() {
    const e = this.tuval.parentElement, alan = Math.max(1, (e?.clientWidth ?? 400) * (e?.clientHeight ?? 800))
    return Math.max(1, Math.min(window.devicePixelRatio || 1, 1.8, Math.sqrt(1.7e6 / alan)))
  }
  private hizOlc() {
    const s = performance.now(), k = this.kare, f = s - k.son
    k.son = s
    // Açılıştaki ve arka plandaki yavaşlık ölçüme girmesin
    if (f > 250 || f <= 0 || document.hidden || this.saat.getElapsed() < 3) return
    k.top += f; k.n++
    if (k.n < 50) return
    const ort = k.top / k.n
    k.top = k.n = 0
    const enCok = this.enCok()
    if (ort > (this.sakin ? 44 : 23)) {
      k.iyi = 0
      if (this.oran > 1) { this.oran = Math.max(1, this.oran * .82); this.boyut() }
    } else if (!this.sakin && ort < 18 && this.oran < enCok && k.geri < 3 && ++k.iyi >= 5) {
      // Geçici bir yavaşlıktan sonra netlik geri gelir; gidip gelmesin diye en çok üç kez
      k.iyi = 0; k.geri++
      this.oran = Math.min(enCok, this.oran / .82); this.boyut()
    }
  }
  get durum() { return { konfeti: this.konfeti?.durum(), oran: this.oran, aci: this.aci, hiz: this.hiz, los: this.los.v, hazir: this.hazir, cizim: this.gl.info.render, yanan: this.mumlar.filter((m) => m.yanik).length } }

  yokEt() {
    this.bitti = true
    this.gl.setAnimationLoop(null)
    gsap.killTweensOf(this.los); this.donus?.kill()
    this.beklemeyiBirak(); this.kutlama?.kill()
    this.mumlar.forEach((m) => gsap.killTweensOf([m.yan, m.kor, m.esen, m.duman]))
    this.at.forEach((f) => f())
    this.sahne.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose() } })
    this.gl.dispose()
  }
}
