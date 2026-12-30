/** The camera's lens in a replay: what is far behind the player is out of focus, as on television. Also the colours of a picture with 3D players in it. */
import { CustomToneMapping, DepthTexture, HalfFloatType, Mesh, OrthographicCamera, type PerspectiveCamera, PlaneGeometry, Scene, ShaderChunk, ShaderMaterial, Vector2, type WebGLRenderer, WebGLRenderTarget } from 'three';

// bright light does not turn white at once, and grass is not greener than on television
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', 'vec3 CustomToneMapping( vec3 color ) { color = mix( vec3( dot( color, vec3( .2126, .7152, .0722 ) ) ), color, .84 ); return NeutralToneMapping( color ); }');
export const TONES = CustomToneMapping;
export class Lens {
  #film = new WebGLRenderTarget(4, 4, { samples: 4, type: HalfFloatType }); #flat = new Scene(); #one = new OrthographicCamera(-1, 1, 1, -1, 0, 1); #m: ShaderMaterial;
  constructor() {
    this.#film.depthTexture = new DepthTexture(4, 4);
    this.#m = new ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: { pic: { value: this.#film.texture }, deep: { value: this.#film.depthTexture }, focus: { value: 5 }, wide: { value: 0 }, near: { value: 1 }, far: { value: 600 }, px: { value: new Vector2() } },
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 u; uniform sampler2D pic, deep; uniform float focus, wide, near, far; uniform vec2 px;
  float dist(vec2 p){ float z = texture2D(deep, p).r * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); } float blur(float d){ return wide * clamp((d - focus * 1.25) / d, 0., 1.); }
  void main(){ float d0 = dist(u), r0 = blur(d0); vec3 sum = texture2D(pic, u).rgb; float all = 1.; if (r0 > .6) for (int i = 1; i < 32; i++) { float a = float(i) * 2.39996, q = sqrt(float(i) / 32.) * r0; vec2 p = u + vec2(cos(a), sin(a)) * q * px; float r = blur(dist(p)), w = smoothstep(q - 1.5, q + .5, r); sum += min(texture2D(pic, p).rgb, vec3(4.)) * w; all += w; }
    gl_FragColor = vec4(sum / all, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
    });
    const m = new Mesh(new PlaneGeometry(2, 2), this.#m); m.frustumCulled = false; this.#flat.add(m);
  }
  /** `w` and `h`: the picture in real screen points. `focus`: metres to what is sharp. */
  shoot(gl: WebGLRenderer, scene: Scene, eye: PerspectiveCamera, w: number, h: number, focus: number): void {
    const f = this.#film, u = this.#m.uniforms;
    if (f.width !== w || f.height !== h) f.setSize(w, h);
    u.focus!.value = focus; u.near!.value = eye.near; u.far!.value = eye.far; u.wide!.value = h * 0.009 * Math.min(1, 12 / focus); (u.px!.value as Vector2).set(1 / w, 1 / h);
    gl.setRenderTarget(f); gl.render(scene, eye); gl.setRenderTarget(null); gl.render(this.#flat, this.#one);
  }
  /** as `shoot`, but only prepares what that will need */
  compile(gl: WebGLRenderer, scene: Scene, eye: PerspectiveCamera): Promise<unknown> { gl.setRenderTarget(this.#film); try { return Promise.all([gl.compileAsync(scene, eye), gl.compileAsync(this.#flat, this.#one)]); } finally { gl.setRenderTarget(null); } }
  end(): void { this.#film.depthTexture?.dispose(); this.#film.dispose(); this.#m.dispose(); (this.#flat.children[0] as Mesh).geometry.dispose(); }
}
