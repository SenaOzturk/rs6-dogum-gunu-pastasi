import * as THREE from 'three'

const GURULTU = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uBoy;
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
// per: döşenebilir tekrar sayısı
float gn(vec2 p, vec2 per){
  vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.);
  #define H(o) h21(floor(mod(i+o+.5, per))+.37)
  return mix(mix(H(vec2(0,0)),H(vec2(1,0)),f.x), mix(H(vec2(0,1)),H(vec2(1,1)),f.x), f.y);
}
float fbm(vec2 uv, vec2 per, int n){
  float s=0., a=.5, t=0.;
  for(int i=0;i<8;i++){ if(i>=n) break; s += a*gn(uv*per + float(i)*17.0*0., per); t+=a; per*=2.; a*=.5; }
  return s/t;
}
`

export type Pisirici = (govde: string, boy: number, secenek?: { renk?: boolean; tekrar?: [number, number] }) => THREE.Texture

/** Dokuları ekran kartında bir kez çizer; dışarıdan görsel gerekmez. */
export function pisiriciOlustur(r: THREE.WebGLRenderer): { pisir: Pisirici; at: () => void } {
  const sahne = new THREE.Scene()
  const kam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const kare = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
  kare.frustumCulled = false
  sahne.add(kare)
  const hedefler: THREE.WebGLRenderTarget[] = []
  return {
    pisir(govde, boy, sec = {}) {
      const mat = new THREE.ShaderMaterial({
        uniforms: { uBoy: { value: boy } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: GURULTU + govde,
        depthTest: false, depthWrite: false, toneMapped: false,
      })
      const t = new THREE.WebGLRenderTarget(boy, boy, {
        generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
        wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false,
      })
      t.texture.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy())
      if (sec.tekrar) t.texture.repeat.set(...sec.tekrar)
      kare.material = mat
      const eski = r.getRenderTarget()
      r.setRenderTarget(t)
      r.render(sahne, kam)
      r.setRenderTarget(eski)
      mat.dispose()
      hedefler.push(t)
      return t.texture
    },
    at() { hedefler.forEach((h) => h.dispose()); kare.geometry.dispose() },
  }
}

/** yukseklik(vec2 uv) işlevinden normal haritası */
const normal = (guc: number, yuk: string) => `
${yuk}
void main(){
  float e = 1./uBoy;
  float a = yukseklik(vUv), b = yukseklik(vUv+vec2(e,0.)), c = yukseklik(vUv+vec2(0.,e));
  vec3 n = normalize(vec3((a-b)*${guc.toFixed(2)}, (a-c)*${guc.toFixed(2)}, 1.));
  gl_FragColor = vec4(n*.5+.5, 1.);
}`

export function dokulariUret(pisir: Pisirici) {
  const siva = `
    float yukseklik(vec2 u){
      float w = fbm(u, vec2(5.), 5);
      float mala = fbm(u + .08*vec2(w, fbm(u.yx, vec2(7.),3)), vec2(9., 22.), 5);
      float kum = fbm(u, vec2(190.), 2);
      float cukur = smoothstep(.74,.86, fbm(u, vec2(60.), 3));
      return w*1.5 + mala*.55 + kum*.05 - cukur*.05;
    }`
  const krema = `
    float yukseklik(vec2 u){
      float w = fbm(u, vec2(4.), 3);
      float cizgi = fbm(vec2(u.x, u.y + w*.05), vec2(3., 70.), 4);
      float ince = fbm(vec2(u.x, u.y + w*.03), vec2(6., 180.), 2);
      float hava = smoothstep(.80,.90, fbm(u, vec2(90.), 2));
      return cizgi*.8 + ince*.16 + w*.8 - hava*.12;
    }`
  const tas = `
    float damar(vec2 u){
      float b = fbm(u, vec2(3.), 5), c = fbm(u.yx, vec2(5.), 4);
      return fbm(u + vec2(b*.5, c*.42), vec2(3., 5.), 7);
    }
    float cukur(vec2 u){
      float k = fbm(u, vec2(70., 95.), 3);
      float bol = smoothstep(.42,.72, damar(u));
      return smoothstep(.72,.80, k) * bol;
    }`
  return {
    sivaNormal: pisir(normal(7, siva), 1024),
    sivaRenk: pisir(`${siva}
      void main(){
        float a = fbm(vUv, vec2(3.), 6), b = fbm(vUv, vec2(11.,8.), 5), k = fbm(vUv, vec2(210.), 2);
        float t = .86 + (a-.5)*.26 + (b-.5)*.12 + (k-.5)*.05;
        gl_FragColor = vec4(vec3(t, t*.992+.002, t*.98), 1.);
      }`, 1024),
    asfaltRenk: pisir(`
      void main(){
        float k = fbm(vUv, vec2(150.), 3), b = fbm(vUv, vec2(6.), 5), t = gn(vUv*260., vec2(260.));
        vec3 c = mix(vec3(.016,.016,.017), vec3(.062,.061,.062), smoothstep(.3,.75,k));
        c = mix(c, vec3(.17,.165,.16), smoothstep(.86,.95,t)*.7);
        gl_FragColor = vec4(c*(.75+.5*b), 1.);
      }`, 1024),
    asfaltNormal: pisir(normal(5, `float yukseklik(vec2 u){ return fbm(u, vec2(130.), 4)*1.2 + .5*gn(u*70., vec2(70.)); }`), 1024),
    kremaNormal: pisir(normal(7, krema), 1024),
    tasRenk: pisir(`${tas}
      void main(){
        float d = damar(vUv), b = fbm(vUv, vec2(5.), 6), k = fbm(vUv, vec2(240.), 2);
        vec3 c = mix(vec3(.56,.49,.41), vec3(.74,.68,.60), smoothstep(.30,.68,d));
        c = mix(c, vec3(.62,.51,.40), smoothstep(.52,.74,b)*.4);
        float damarcik = 1. - smoothstep(.0, .020, abs(fbm(vUv + .16*vec2(b, d), vec2(2.,3.), 6) - .5));
        c = mix(c, vec3(.80,.75,.68), damarcik*.5);
        c *= .90 + .20*k;
        c *= 1. - .42*cukur(vUv);
        gl_FragColor = vec4(c, 1.);
      }`, 2048),
    tasPuruz: pisir(`${tas}
      void main(){
        float b = fbm(vUv, vec2(6.), 6), k = fbm(vUv, vec2(120.), 3);
        float r = .40 + (b-.5)*.34 + (k-.5)*.18 + cukur(vUv)*.45;
        gl_FragColor = vec4(1., clamp(r,.2,1.), 0., 1.);
      }`, 1024),
    tasNormal: pisir(normal(2.2, `${tas}
      float yukseklik(vec2 u){ return -cukur(u)*1.1 + .12*fbm(u, vec2(150.), 3); }`), 2048),
    kekRenk: pisir(`
      void main(){
        float g = fbm(vUv, vec2(40.), 4);
        gl_FragColor = vec4(vec3(.72+.5*(g-.3)), 1.);
      }`, 512),
  }
}
export type Dokular = ReturnType<typeof dokulariUret>
