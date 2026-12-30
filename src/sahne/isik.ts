import * as THREE from 'three'

export const EN_COK_MUM = 10

/** Güneş yönü (ışığa doğru). Gölge, pencere deseni ve oda yansıması aynı yönü kullanır. */
export const GUNES = new THREE.Vector3(-0.74, 0.66, 0.5).normalize()
const sagEksen = new THREE.Vector3(0, 1, 0).cross(GUNES).normalize()
const ustEksen = GUNES.clone().cross(sagEksen).normalize()

export const GOLGE_YARI = 3.6
export const GOLGE_DERINLIK = 14

/** Bütün malzemelerin paylaştığı ışık değişkenleri. */
export const ortak = {
  uMum: { value: Array.from({ length: EN_COK_MUM }, () => new THREE.Vector4(0, 0, 0, 0)) },
  uMumRenk: { value: new THREE.Color(1.0, 0.47, 0.17) },
  /** Mum yanarken duvardan geri dönen sıcak dolgu */
  uDolgu: { value: new THREE.Color(0, 0, 0) },
  /** Mum ışığını kesen yatay diskler: (yükseklik, yarıçap, yumuşaklık) */
  uDisk: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
  uSag: { value: sagEksen },
  uUst: { value: ustEksen },
}

const GLSL = /* glsl */ `
varying vec3 vDunya;
uniform vec4 uMum[${EN_COK_MUM}];
uniform vec3 uMumRenk;
uniform vec3 uDolgu;
uniform vec3 uDisk[3];
uniform vec3 uSag;
uniform vec3 uUst;

// Pencereden düşen ışık: iki kanat, üç sıra cam, yumuşak kenar
float pencere(vec3 p){
  vec2 q = vec2(dot(p, uSag), dot(p, uUst)) - vec2(0.10, 0.75);
  float s = .17;
  vec2 h = vec2(2.55, 3.3);
  float m = smoothstep(h.x + s, h.x - s, abs(q.x)) * smoothstep(h.y + s, h.y - s, abs(q.y));
  float orta = 1. - .82 * smoothstep(.20, .0, abs(q.x - 1.45));
  float yatay = 1. - .78 * smoothstep(.19, .0, abs(q.y - 1.72));
  yatay *= 1. - .78 * smoothstep(.19, .0, abs(q.y + 1.95));
  return m * orta * yatay;
}

float mumAcik(vec3 p, vec3 L){
  float a = 1.;
  for(int i=0;i<3;i++){
    float dy = uDisk[i].x - p.y;
    if(dy > .012 && L.y > dy){
      vec2 q = p.xz + L.xz * (dy / L.y);
      a *= smoothstep(uDisk[i].y - uDisk[i].z, uDisk[i].y + uDisk[i].z, length(q));
    }
  }
  return a;
}
`

const GOLGE = /* glsl */ `
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
#undef getShadow
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056,.00583715)))); }
vec2 vogel(int i, float n, float phi){
  float r = sqrt((float(i)+.5)/n); float t = float(i)*2.39996323 + phi;
  return vec2(cos(t), sin(t))*r;
}
// Yüzey uzaklaştıkça yumuşayan pencere gölgesi
float getShadow(sampler2D map, vec2 sz, float guc, float bias, float rad, vec4 c){
  vec3 p = c.xyz / c.w; p.z += bias;
  if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.) return 1.;
  float phi = ign(gl_FragCoord.xy) * 6.2831853;
  const float ACIKLIK = .115;
  float top = 0., n = 0.;
  for(int i=0;i<6;i++){
    float d = textureLod(map, p.xy + vogel(i, 6., phi) * .034, 0.).r;
    if(d < p.z - .0012){ top += d; n += 1.; }
  }
  if(n < .5) return 1.;
  float yar = clamp((p.z - top/n) * ${GOLGE_DERINLIK.toFixed(1)} * ACIKLIK / ${(GOLGE_YARI * 2).toFixed(1)}, .0011, .045);
  float s = 0.;
  for(int i=0;i<12;i++){
    float d = textureLod(map, p.xy + vogel(i, 12., phi) * yar, 0.).r;
    s += step(p.z - yar*.09, d);
  }
  return s / 12.;
}
#endif
`

export interface Ek {
  /** Pişirilmiş ortam ışığı (aGI özniteliği) kullanılsın mı */
  gi?: boolean
  /** Işığın malzeme içinde yayılması */
  yayilma?: THREE.Color
  /** Köşe gölgesi ekleyen ek kod */
  tepeOn?: string
  tepe?: string
  parcaOn?: string
  /** diffuseColor / roughnessFactor üstünde oynama */
  renk?: string
  /** Kaplama gibi malzeme değerleri üstünde oynama */
  kaplama?: string
  /** totalEmissiveRadiance üstünde oynama */
  isima?: string
  degisken?: Record<string, THREE.IUniform>
  ad: string
}

/** Standart malzemeye pencere deseni, mum ışığı, yumuşak gölge ve ışık yayılımı ekler. */
export function zenginlestir<T extends THREE.MeshStandardMaterial>(m: T, ek: Ek): T {
  const C = THREE.ShaderChunk
  m.customProgramCacheKey = () => ek.ad
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, ortak, ek.degisken ?? {})
    if (ek.yayilma) s.uniforms.uYay = { value: ek.yayilma }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vDunya;
        ${ek.gi ? 'attribute vec3 aGI; varying vec3 vGI;' : ''}
        ${ek.tepeOn ?? ''}`)
      .replace('#include <project_vertex>', `
        #ifdef USE_INSTANCING
          vDunya = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
        #else
          vDunya = (modelMatrix * vec4(transformed, 1.)).xyz;
        #endif
        ${ek.gi ? 'vGI = aGI;' : ''}
        ${ek.tepe ?? ''}
        #include <project_vertex>`)

    const isiklar = C.lights_fragment_begin.replaceAll(
      'getDirectionalLightInfo( directionalLight, directLight );',
      'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= pencere(vDunya);',
    )
    let fizik = C.lights_physical_pars_fragment
    if (ek.yayilma) {
      // Kremada ve meyvede ışık gölge sınırını hafifçe geçer
      fizik = 'uniform vec3 uYay;\n' + fizik.replace(
        'reflectedLight.directDiffuse += irradiance',
        `float ham_ = dot(geometryNormal, directLight.direction);
         irradiance = directLight.color * max((vec3(ham_) + uYay) / ((1. + uYay) * (1. + uYay)), 0.);
         reflectedLight.directDiffuse += irradiance`,
      )
    }
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        ${GLSL}
        ${ek.gi ? 'varying vec3 vGI;' : ''}
        ${ek.parcaOn ?? ''}`)
      .replace('#include <lights_physical_pars_fragment>', fizik)
      .replace('#include <shadowmap_pars_fragment>', `
        #define getShadow getShadowEski
        ${C.shadowmap_pars_fragment}
        ${GOLGE}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        ${ek.renk ?? ''}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        ${ek.kaplama ?? ''}`)
      .replace('#include <lights_fragment_begin>', isiklar)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${ek.isima ?? ''}`)
      .replace('#include <aomap_fragment>', `
        vec3 uz_ = vDunya - vec3(0., 2.9, 0.);
        float dol_ = 1.45 / (1. + dot(uz_, uz_) * .30);
        reflectedLight.indirectDiffuse += dol_ * uDolgu * diffuseColor.rgb * (1.-metalnessFactor) * (.72 + .28*inverseTransformDirection(normal, viewMatrix).y);
        reflectedLight.indirectSpecular *= 1. + uDolgu * 3.;
        ${ek.gi ? `
        reflectedLight.indirectDiffuse *= vGI;
        float ao_ = clamp(dot(vGI, vec3(.34)), 0., 1.);
        reflectedLight.indirectSpecular *= smoothstep(.0, .85, ao_);
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= smoothstep(.0, .85, ao_);
        #endif` : ''}
        {
          vec3 Nw = inverseTransformDirection(normal, viewMatrix);
          vec3 Vw = normalize(cameraPosition - vDunya);
          vec3 dif = vec3(0.); vec3 spe = vec3(0.);
          float a2 = max(material.roughness * material.roughness, .02); a2 *= a2;
          vec3 F0 = mix(vec3(.04), diffuseColor.rgb, metalnessFactor);
          for(int i=0;i<${EN_COK_MUM};i++){
            float g = uMum[i].w;
            if(g <= .001) continue;
            vec3 L = uMum[i].xyz - vDunya;
            float d2 = dot(L, L);
            vec3 l = L * inversesqrt(d2);
            float nl = dot(Nw, l);
            float acik = mumAcik(vDunya, L);
            float sonum = g / (.20 + d2 * 1.35);
            ${ek.yayilma
              ? 'vec3 w_ = max((vec3(nl) + uYay*.8) / (1. + uYay*.8), 0.);'
              : 'vec3 w_ = vec3(max(nl, 0.));'}
            dif += w_ * sonum * acik;
            vec3 h = normalize(l + Vw);
            float nh = max(dot(Nw, h), 0.);
            float dd = nh*nh*(a2-1.)+1.;
            spe += max(nl, 0.) * min(a2 / (3.1416*dd*dd), 60.) * .25 * sonum * acik * (F0 + (1.-F0)*pow(1.-max(dot(h,Vw),0.),5.));
          }
          ${ek.gi ? 'float kap = .12 + .88 * smoothstep(.05, .80, ao_);' : 'float kap = 1.;'}
          reflectedLight.directDiffuse += dif * kap * uMumRenk * diffuseColor.rgb * (1.-metalnessFactor) * .3183;
          reflectedLight.directSpecular += spe * kap * uMumRenk;
        }`)
  }
  return m
}
