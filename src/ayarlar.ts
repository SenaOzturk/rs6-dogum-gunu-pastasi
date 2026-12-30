/**
 * Kişiye özel her şey bu dosyada.
 * Alperen 31.12.1998 doğumlu; 31 Aralık 2026'da 28 yaşına giriyor. Mesaj örnektir.
 */
export const ayarlar = {
  isim: 'Alperen',
  yas: 28,
  tarih: '31 Aralık 2026',
  mesaj: 'İyi ki doğdun! Yolun açık, deposu dolu, virajları keyifli bir yaş olsun.',

  araba: {
    boya: '#565a5d',
    kaliper: '#b3121c',
    /** Boş bırakılırsa plakaya isim ve yaş yazılır. */
    plaka: '',
  },
  pasta: {
    tat: 'Bitter çikolata ve kakaolu bisküvi',
    kaplamaRengi: '#29221f',
    ganajRengi: '#0a090a',
    /** Pastanın önüne kremayla yazılan ismin rengi */
    yaziRengi: '#f2dfbf',
    /** Üstteki ince halkanın ve gümüş incilerin rengi */
    halkaRengi: '#c89a55',
    kekRengi: '#1f1512',
  },
  mum: {
    /** 10 yaş ve altında dizilen ince mumların renkleri. */
    renkler: ['#cda262', '#3b2a20'],
    /** 11 yaş ve üstünde kullanılan rakam mumların rengi. */
    rakamRengi: '#cda262',
  },
}
export type Ayarlar = typeof ayarlar
