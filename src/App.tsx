import { useEffect, useRef, useState } from 'react'
import { ayarlar } from './ayarlar'
import { Sahne } from './sahne/Sahne'
import { nefesDinle, mikrofonVar } from './nefes'

// Yalnızca geliştirirken: ?yas=7 ile başka yaşları denemek için
const q = new URLSearchParams(import.meta.env.DEV ? location.search : '')
const ayar = { ...ayarlar, yas: Number(q.get('yas')) || ayarlar.yas, isim: q.get('isim') || ayarlar.isim }

function Ok({ yon, tikla }: { yon: 'sol' | 'sag'; tikla: () => void }) {
  return (
    <button className={`ok ${yon}`} onClick={tikla} aria-label={yon === 'sol' ? 'Pastayı sola çevir' : 'Pastayı sağa çevir'}>
      <svg viewBox="0 0 64 44" width="64" height="44" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path className="iz" d="M7 10C13 25 30 33 53 29" /><path className="akan" pathLength={100} d="M7 10C13 25 30 33 53 29" /><path d="M43.500 20.500L54 29L45.500 39.500" />
      </svg>
    </button>
  )
}

export default function App() {
  const tuval = useRef<HTMLCanvasElement>(null)
  const kok = useRef<HTMLDivElement>(null)
  const sahne = useRef<Sahne | null>(null)
  const [durum, setDurum] = useState<'yukleniyor' | 'hazir' | 'hata'>('yukleniyor')
  const [cevrildi, setCevrildi] = useState(false)
  const [mumlar, setMumlar] = useState({ yanan: 0, toplam: 0 })
  const [yandi, setYandi] = useState(false)
  const [kutla, setKutla] = useState(false)
  const [mik, setMik] = useState<'kapali' | 'izin' | 'acik' | 'hata'>('kapali')
  const mikKapat = useRef<(() => void) | null>(null)
  const istek = useRef(0)
  const sonuk = yandi && mumlar.yanan === 0

  const mikDurdur = () => { istek.current++; mikKapat.current?.(); mikKapat.current = null; setMik('kapali') }
  const mikAc = async () => {
    const no = ++istek.current
    setMik('izin')
    try {
      const kapat = await nefesDinle((v) => sahne.current?.mikrofonNefesi(v))
      if (no !== istek.current) { kapat(); return }
      mikKapat.current = kapat
      setMik('acik')
    } catch { if (no === istek.current) setMik('hata') }
  }
  // Mumlar sönünce ya da sayfadan çıkınca mikrofon kapanır
  useEffect(() => { if (sonuk) mikDurdur() }, [sonuk])
  useEffect(() => {
    const g = () => { if (document.hidden) mikDurdur() }
    document.addEventListener('visibilitychange', g)
    return () => { document.removeEventListener('visibilitychange', g); mikDurdur() }
  }, [])

  const ipucu = durum === 'hata' ? 'Bu tarayıcı 3D sahneyi açamadı; başka bir tarayıcıyla dene.'
    : sonuk ? 'Mumlar söndü; istersen yeniden yak.'
    : mik === 'izin' ? 'Üfleyebilmek için mikrofona izin ver.'
    : mik === 'acik' ? 'Şimdi telefona doğru üfle.'
    : mik === 'hata' ? 'Mikrofon açılamadı; Üfle düğmesine bas ya da parmağını yukarı kaydır.'
    : cevrildi ? 'Mumları üflemek için parmağını yukarı kaydır.' : 'Pastayı çevirmek için parmağını yana kaydır.'

  useEffect(() => {
    let s: Sahne | null = null
    try {
      s = new Sahne(tuval.current!, ayar, matchMedia('(prefers-reduced-motion: reduce)').matches)
    } catch (e) { console.error(e); setDurum('hata'); return }
    sahne.current = s
    s.onLos = (v) => kok.current?.style.setProperty('--los', v.toFixed(3))
    s.onCevir = () => setCevrildi(true)
    s.onKutla = setKutla
    s.onYanan = (yanan, toplam) => { setMumlar({ yanan, toplam }); if (yanan) setYandi(true) }
    if (import.meta.env.DEV) (window as unknown as { __sahne: Sahne }).__sahne = s
    s.kur().then(() => { setDurum('hazir'); if (q.get('mum') !== '0') setTimeout(() => s!.hepsiniYak(), 900) })
      .catch((e) => { console.error(e); setDurum('hata') })
    const tus = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') { s!.cevir(-30); e.preventDefault() }
      if (e.key === 'ArrowRight') { s!.cevir(30); e.preventDefault() }
    }
    addEventListener('keydown', tus)
    return () => { removeEventListener('keydown', tus); s!.yokEt() }
  }, [])

  return (
    <div className="kok" ref={kok}>
      <canvas ref={tuval} role="img" aria-label={`${ayar.isim} için üstünde gri bir RS 6 Avant olan, pist temalı doğum günü pastası. ${ayar.yas > 10 ? `Üzerinde ${ayar.yas} rakamı biçiminde mumlar var.` : `Üzerinde ${ayar.yas} mum var.`} ${mumlar.yanan ? 'Mumlar yanıyor.' : 'Mumlar sönük.'}`} />
      <div className="kenar" aria-hidden />
      <header>
        <div className={`ust ${kutla ? 'gizli' : ''}`} aria-hidden={kutla}>
          <h1>{ayar.isim}, {ayar.yas} yaşında</h1>
          <p>{ayar.tarih}</p>
        </div>
        <div className={`mesaj ${kutla ? '' : 'gizli'} ${ayar.mesaj.length > 90 ? 'uzun' : ''}`} role="status">{kutla ? ayar.mesaj : ''}</div>
      </header>
      <footer>
        <div className="oklar">
          <Ok yon="sol" tikla={() => sahne.current?.cevir(-45)} />
          <Ok yon="sag" tikla={() => sahne.current?.cevir(45)} />
        </div>
        <p className="ipucu" role="status">
          {ipucu}
        </p>
        <div className="dugmeler">
          {sonuk ? <button onClick={() => sahne.current?.hepsiniYak()}>Yeniden yak</button> : <>
            <button disabled={!mumlar.yanan} onClick={() => { mikDurdur(); sahne.current?.hepsiniUfle() }}>Üfle</button>
            {!mikrofonVar() ? null : mik === 'acik' || mik === 'izin'
              ? <button className="ikinci" onClick={mikDurdur}>Mikrofonu kapat</button>
              : <button className="ikinci" disabled={!mumlar.yanan} onClick={mikAc}>Üfleyerek söndür</button>}
          </>}
        </div>
      </footer>
      <div className={`perde ${durum !== 'yukleniyor' ? 'acik' : ''}`} aria-hidden={durum !== 'yukleniyor'}>Pasta hazırlanıyor</div>
    </div>
  )
}
