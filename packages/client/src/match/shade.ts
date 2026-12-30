/** The stadium in its own light: the shadow of stands, roofs and masts, and how little of the floodlights gets into the stands.
 * The players' shadow follows the players, picture by picture. This one covers the whole ground, but it is only drawn again when the sun has moved. */
import { type BufferGeometry, DirectionalLight, Group, type Material, Mesh, MeshBasicMaterial, ShaderChunk, Vector3 } from 'three';

// A place gets the main light (the first one) only if the stadium lets it through: the second shadow. Pictures with one shadow stay as they are.
const LIGHTS = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );', FROM = ShaderChunk.lights_fragment_begin.indexOf('getDirectionalLightInfo( directionalLight'), AT = ShaderChunk.lights_fragment_begin.indexOf(LIGHTS, FROM);
if (FROM < 0 || AT < 0) throw new Error('three.js has changed its lights: see shade.ts');
if (!ShaderChunk.lights_fragment_begin.includes('directionalShadowMap[ 1 ]')) ShaderChunk.lights_fragment_begin = `${ShaderChunk.lights_fragment_begin.slice(0, AT)}
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX == 0 ) && ( NUM_DIR_LIGHT_SHADOWS > 1 )
		directLight.color *= receiveShadow ? getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowIntensity, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ) : 1.0;
		#endif
		${ShaderChunk.lights_fragment_begin.slice(AT)}`;

/** only this shadow sees them, no camera does */
const OWN = 3, V = new Vector3();
/** half of the ground with its biggest stands, in metres */
const WIDE = 92, DEEP = 74, HIGH = 34;
export class Shade {
  readonly group = new Group();
  #light = new DirectionalLight('#000', 1); #from = new Vector3();
  constructor(casts: readonly BufferGeometry[], size: number) {
    const s = this.#light, m = new MeshBasicMaterial(); s.castShadow = true; s.shadow.autoUpdate = false; s.shadow.mapSize.set(size, size); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.12; s.shadow.radius = 1.6; s.shadow.camera.layers.set(OWN);
    this.group.add(s, s.target); for (const g of casts) { const c = new Mesh(g, m); c.layers.set(OWN); c.castShadow = true; c.frustumCulled = false; this.group.add(c); }
  }
  /** `from`: where the light is. `strong`: how dark its shadow is, 0 to 1 */
  aim(from: Vector3, strong: number): void {
    const s = this.#light; s.shadow.intensity = strong; if (strong <= 0 || this.#from.distanceToSquared(from) < 4e-7) return;
    this.#from.copy(from); s.position.copy(from).multiplyScalar(200);
    // as close around the ground as it goes, so that the edges are sharp
    const k = s.shadow.camera; k.position.copy(s.position); k.lookAt(0, 0, 0); k.updateMatrixWorld();
    let l = 1e9, r = -1e9, b = 1e9, t = -1e9, n = 1e9, f = -1e9;
    for (const x of [-WIDE, WIDE]) for (const y of [0, HIGH]) for (const z of [-DEEP, DEEP]) { V.set(x, y, z).applyMatrix4(k.matrixWorldInverse); l = Math.min(l, V.x); r = Math.max(r, V.x); b = Math.min(b, V.y); t = Math.max(t, V.y); n = Math.min(n, -V.z); f = Math.max(f, -V.z); }
    Object.assign(k, { left: l, right: r, bottom: b, top: t, near: Math.max(1, n - 5), far: f + 5 }); k.updateProjectionMatrix(); s.shadow.needsUpdate = true;
  }
  size(v: number): void { const s = this.#light.shadow; if (s.mapSize.x === v) return; s.mapSize.set(v, v); s.map?.dispose(); s.map = null; s.needsUpdate = true; }
  end(): void { this.#light.dispose(); }
}

/** how far it is evening, for everything that stands outside the floodlights */
export const dusk = { value: 0 };
/** The floodlights are aimed at the pitch. The first rows get some of it, the last ones hardly any. */
export const SPILL = `uniform float dusk; float spill(vec3 p) { float out_ = max(abs(p.x) - 59.0, abs(p.z) - 41.0); return mix(1.0, mix(1.6, 0.46, smoothstep(-2.0, 24.0, out_)), dusk); }`;
/** `low`: a seat is darker further down, because little light gets between the rows */
export function spilled<M extends Material>(m: M, low = false): M {
  m.onBeforeCompile = (s) => {
    s.uniforms.dusk = dusk;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SPILL} varying float vSpill;`).replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 stands_ = vec4(position, 1.0);
      #ifdef USE_INSTANCING
      stands_ = instanceMatrix * stands_;
      #endif
      vSpill = spill((modelMatrix * stands_).xyz)${low ? ' * mix(0.4, 1.0, smoothstep(0.3, 0.78, position.y))' : ''};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSpill;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vSpill;');
  };
  m.customProgramCacheKey = () => `spill/${low}`; return m;
}
