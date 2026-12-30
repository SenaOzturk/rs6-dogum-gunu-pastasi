import * as THREE from 'three'

/** Ortam ışığını köşelere pişirir: her nokta gökyüzünün ne kadarını görüyor,
 *  kapanan yönlerden hangi renk yansıyor. Pasta katı döndüğü için bir kez yeter. */
export interface Pisecek { geo: THREE.BufferGeometry; renk: THREE.Color; engel?: boolean }

export function ortamPisir(r: THREE.WebGLRenderer, liste: Pisecek[], yon = 56, boy = 384) {
  const sahne = new THREE.Scene()
  const mats: THREE.ShaderMaterial[] = []
  liste.forEach((l, i) => {
    if (l.engel === false) return
    const m = new THREE.ShaderMaterial({
      uniforms: { k: { value: (i + 1) / 255 } }, side: THREE.DoubleSide, toneMapped: false, blending: THREE.NoBlending,
      vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `uniform float k; void main(){ float z = gl_FragCoord.z*255.; gl_FragColor = vec4(floor(z)/255., fract(z), k, 1.); }`,
    })
    mats.push(m)
    const me = new THREE.Mesh(l.geo, m); me.frustumCulled = false; sahne.add(me)
  })
  const YARI = 2.7, UZAK = 16
  const kam = new THREE.OrthographicCamera(-YARI, YARI, YARI, -YARI, .1, UZAK)
  const merkez = new THREE.Vector3(0, 1.45, 0)
  const hedef = new THREE.WebGLRenderTarget(boy, boy, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
  const px = new Uint8Array(boy * boy * 4)
  const eskiHedef = r.getRenderTarget(), eskiRenk = r.getClearColor(new THREE.Color()), eskiA = r.getClearAlpha()
  const eskiGolge = r.shadowMap.enabled
  r.shadowMap.enabled = false
  r.setClearColor(0x000000, 0)
  const gi = liste.map((l) => new Float32Array(l.geo.getAttribute('position').count * 3))
  const top = liste.map((l) => new Float32Array(l.geo.getAttribute('position').count))
  const pal = liste.map((l) => l.renk)
  const pv = new THREE.Matrix4(), d = new THREE.Vector3()
  for (let s = 0; s < yon; s++) {
    const y = .04 + .95 * ((s + .5) / yon), t = s * 2.39996323, q = Math.sqrt(1 - y * y)
    d.set(Math.cos(t) * q, y, Math.sin(t) * q)
    kam.position.copy(merkez).addScaledVector(d, 8)
    kam.up.set(0, Math.abs(d.y) > .95 ? 0 : 1, Math.abs(d.y) > .95 ? 1 : 0)
    kam.lookAt(merkez); kam.updateMatrixWorld()
    r.setRenderTarget(hedef); r.clear(); r.render(sahne, kam)
    r.readRenderTargetPixels(hedef, 0, 0, boy, boy, px)
    const e = pv.multiplyMatrices(kam.projectionMatrix, kam.matrixWorldInverse).elements
    liste.forEach((l, li) => {
      const P = l.geo.getAttribute('position').array, N = l.geo.getAttribute('normal').array, G = gi[li], W = top[li]
      for (let i = 0, k = 0; i < W.length; i++, k += 3) {
        const nd = N[k] * d.x + N[k + 1] * d.y + N[k + 2] * d.z
        if (nd <= 0) continue
        W[i] += nd
        // Kendi kendini kapatmaması için yüzeyden az uzaklaş
        const x = P[k] + N[k] * .012, yy = P[k + 1] + N[k + 1] * .012, z = P[k + 2] + N[k + 2] * .012
        const cx = e[0] * x + e[4] * yy + e[8] * z + e[12], cy = e[1] * x + e[5] * yy + e[9] * z + e[13]
        let acik = true, id = 0
        if (cx > -1 && cx < 1 && cy > -1 && cy < 1) {
          const j = (Math.floor((cy * .5 + .5) * boy) * boy + Math.floor((cx * .5 + .5) * boy)) * 4
          id = px[j + 2]
          if (id) {
            const cz = (e[2] * x + e[6] * yy + e[10] * z + e[14]) * .5 + .5
            acik = cz < (px[j] + px[j + 1] / 255) / 255 + .0009
          }
        }
        if (acik) { G[k] += nd; G[k + 1] += nd; G[k + 2] += nd }
        else { const c = pal[id - 1], b = nd * .72; G[k] += c.r * b; G[k + 1] += c.g * b; G[k + 2] += c.b * b }
      }
    })
  }
  liste.forEach((l, li) => {
    const G = gi[li], W = top[li], N = l.geo.getAttribute('normal').array
    for (let i = 0; i < W.length; i++) {
      // Aşağı bakan yüzeyler tabaktan ve masadan yansıyan ışığı alır
      const alt = Math.max(0, -N[i * 3 + 1])
      const w = W[i] + alt * yon * .5 + 1e-4
      for (let c = 0; c < 3; c++) G[i * 3 + c] = (G[i * 3 + c] + alt * yon * .5 * .42) / w
    }
    l.geo.setAttribute('aGI', new THREE.BufferAttribute(G, 3))
  })
  r.setRenderTarget(eskiHedef); r.setClearColor(eskiRenk, eskiA); r.shadowMap.enabled = eskiGolge
  hedef.dispose(); mats.forEach((m) => m.dispose())
}
