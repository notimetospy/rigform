import * as T from "three";
import { SMAAPass } from "three/examples/jsm/postprocessing/SMAAPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

// HDR studio panorama. Bright vertical strip lights define the edges, and
// black flags separate them from the broad overhead softbox.
function panorama() {
  const w = 1024,
    h = 512,
    pixels = new Uint16Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = x / w,
        v = y / h;
      let power = 0.09 + 0.42 * v;
      if (v > 0.7 && v < 0.87 && u > 0.11 && u < 0.87) power = 4.5;
      if (v > 0.37 && v < 0.68) {
        if (u > 0.06 && u < 0.14) power = 3;
        if (u > 0.35 && u < 0.38) power = 8;
        if (u > 0.58 && u < 0.7) power = 3.4;
        if (u > 0.81 && u < 0.84) power = 6;
        if (u > 0.92 && u < 0.98) power = 1.6;
      }
      if (
        v > 0.31 &&
        v < 0.63 &&
        Math.abs(u - 0.963 + (v - 0.47) * 0.17) < 0.018
      )
        power = 5.2;
      const i = (y * w + x) * 4;
      pixels[i] = T.DataUtils.toHalfFloat(power * (u < 0.5 ? 0.83 : 1));
      pixels[i + 1] = T.DataUtils.toHalfFloat(power);
      pixels[i + 2] = T.DataUtils.toHalfFloat(power * (u < 0.5 ? 1.25 : 1.04));
      pixels[i + 3] = T.DataUtils.toHalfFloat(1);
    }
  const env = new T.DataTexture(pixels, w, h, T.RGBAFormat, T.HalfFloatType);
  env.mapping = T.EquirectangularReflectionMapping;
  env.needsUpdate = true;
  return env;
}
export function studio(
  gl: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
) {
  gl.toneMapping = T.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.02;
  gl.outputColorSpace = T.SRGBColorSpace;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFShadowMap;
  gl.shadowMap.autoUpdate = false;
  gl.shadowMap.needsUpdate = true;
  gl.info.autoReset = false;
  const env = panorama();
  scene.environment = env;
  scene.environmentIntensity = 0.68;
  const key = new T.DirectionalLight(0xfff8f2, 2.5);
  key.position.set(1.5, 2.5, 1);
  key.castShadow = true;
  Object.assign(key.shadow.camera, {
    left: -0.45,
    right: 0.45,
    bottom: -0.45,
    top: 0.45,
    near: 2.2,
    far: 4,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0001;
  key.shadow.normalBias = 0.00065;
  key.shadow.radius = 3;
  const fill = new T.PointLight(0xe4efff, 0.018, 0.46, 2);
  fill.position.set(0.018, 0.046, 0.157);
  const rim = new T.DirectionalLight(0xbadaff, 2);
  rim.position.set(-2, 1, -1);
  scene.add(key, rim, fill);
  // Contact falloff on the footprint, transparent around its perimeter.
  const contact = new T.Mesh(
    new T.PlaneGeometry(0.85, 0.68),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 v;void main(){vec2 d=max(abs(v-.5)-vec2(.19,.14),0.);gl_FragColor=vec4(0.,0.,0.,.88*exp(-dot(d,d)*60.));}",
    }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = -0.248;
  scene.add(contact);
  const hdr = gl.extensions.has("EXT_color_buffer_float");
  const source = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  });
  const fx = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthBuffer: false,
  });
  const aa = fx.clone();
  const glow = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  const smaa = new SMAAPass(),
    output = new OutputPass();
  output.renderToScreen = true;
  const uniforms = {
    image: { value: source.texture },
    depthMap: { value: source.depthTexture },
    bloom: { value: glow.texture },
    inverseP: { value: camera.projectionMatrixInverse },
    texel: { value: new T.Vector2() },
  };
  const vertexShader =
    "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";
  const extract = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: `
 varying vec2 v;
 uniform sampler2D image;
 void main(){
  vec3 c=texture2D(image,v).rgb;
  float peak=max(c.r,max(c.g,c.b));
  gl_FragColor=vec4(c*smoothstep(.78,1.48,peak),1.);
 }`,
  });
  // Reconstruct view-space neighbours from the depth buffer. Reject samples
  // beyond 50 mm so distant silhouettes do not darken the chassis.
  const composite = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: `
 varying vec2 v;
 uniform sampler2D image,depthMap,bloom;
 uniform mat4 inverseP;
 uniform vec2 texel;
 vec3 point(vec2 uv){
  vec4 p=inverseP*vec4(uv*2.-1.,texture2D(depthMap,uv).r*2.-1.,1.);
  return p.xyz/p.w;
 }
 void main(){
  vec4 base=texture2D(image,v);
  vec3 p=point(v);
  vec3 n=normalize(cross(dFdx(p),dFdy(p)));
  float ao=0.;
  if(p.z> -10.){
   vec2 ray=vec2(1.,0.);
   for(int i=0;i<14;i++){
    float r=(float(i)+1.)/14.;
    vec3 dp=point(v+texel*ray*(1.5+23.*r*r))-p;
    float d=length(dp);
    ao+=max(0.,dot(n,dp)/max(.0001,d)-.065)*(1.-smoothstep(.001,.05,d));
    ray=mat2(-.737,.676,-.676,-.737)*ray;
   }
  }
  vec3 halo=textureLod(bloom,v,1.).rgb*.14+textureLod(bloom,v,2.).rgb*.13+textureLod(bloom,v,3.).rgb*.12+textureLod(bloom,v,4.).rgb*.1;
  gl_FragColor=vec4(base.rgb*exp(-ao*.22)+halo,max(base.a,min(1.,length(halo))));
 }`,
  });
  const quad = new FullScreenQuad(extract);
  function size(w: number, h: number) {
    if (!hdr) return;
    for (const t of [source, fx, aa, smaa]) t.setSize(w, h);
    glow.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
    uniforms.texel.value.set(1 / w, 1 / h);
  }
  function render() {
    gl.info.reset();
    gl.setRenderTarget(hdr ? source : null);
    gl.render(scene, camera);
    if (!hdr) return;
    gl.setRenderTarget(glow);
    quad.material = extract;
    quad.render(gl);
    gl.setRenderTarget(fx);
    quad.material = composite;
    quad.render(gl);
    smaa.render(gl, aa, fx, 0, false);
    output.render(gl, fx, aa, 0, false);
  }
  return {
    size,
    render,
    hdr,
    dispose() {
      scene.environment = null;
      env.dispose();
      key.shadow.dispose();
      contact.geometry.dispose();
      contact.material.dispose();
      for (const x of [
        source,
        fx,
        aa,
        glow,
        smaa,
        output,
        extract,
        composite,
        quad,
      ])
        x.dispose();
    },
  };
}

