/** Başka bir sayfanın içinde açılınca ya da güvenli olmayan adreste mikrofon kullanılamaz. */
export const mikrofonVar = () => {
  try { return window.self === window.top && !!navigator.mediaDevices?.getUserMedia } catch { return false }
}

/** Mikrofondan yalnızca üfleme şiddetini ölçer. Ses kaydedilmez, saklanmaz, gönderilmez. */
export async function nefesDinle(olcum: (siddet: number) => void): Promise<() => void> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('mikrofon yok')
  const ses = new AudioContext()
  let akis: MediaStream
  try {
    void ses.resume()
    akis = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
  } catch (e) { void ses.close(); throw e }
  const an = ses.createAnalyser()
  an.fftSize = 2048; an.smoothingTimeConstant = .4
  ses.createMediaStreamSource(akis).connect(an)
  const dalga = new Float32Array(an.fftSize), tayf = new Float32Array(an.frequencyBinCount)
  const hz = ses.sampleRate / an.fftSize
  let zemin = .01, sure = 0, son = performance.now(), kare = 0
  const olc = () => {
    kare = requestAnimationFrame(olc)
    const s = performance.now(), dt = Math.min(.1, (s - son) / 1000); son = s
    an.getFloatTimeDomainData(dalga); an.getFloatFrequencyData(tayf)
    let k = 0
    for (const d of dalga) k += d * d
    const rms = Math.sqrt(k / dalga.length)
    let alt = 0, top = 1e-12
    for (let i = 1; i * hz < 6000; i++) { const g = 10 ** (tayf[i] / 10); top += g; if (i * hz < 500) alt += g }
    // Üfleme: ortamdan belirgin yüksek, kalın sesler ağırlıkta ve kesintisiz
    const uflu = rms > Math.max(.035, zemin * 3) && alt / top > .35
    if (!uflu) zemin += (Math.min(rms, .05) - zemin) * Math.min(1, dt * 1.5)
    sure = uflu ? sure + dt : Math.max(0, sure - dt * 3)
    olcum(sure > .12 ? Math.min(1, .35 + (rms - .035) * 5) : 0)
  }
  olc()
  return () => { cancelAnimationFrame(kare); akis.getTracks().forEach((t) => t.stop()); void ses.close(); olcum(0) }
}
