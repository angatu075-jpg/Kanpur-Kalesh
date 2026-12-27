// Sky with sun, clouds and stars, plus bloom on the higher presets.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export function visuals(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const u = { night: { value: 0 }, time: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 d; void main(){ d = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww; }`,
    fragmentShader: `uniform float night, time; varying vec3 d;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.), f.x), f.y); }
      void main(){
        vec3 v = normalize(d); float y = max(v.y, 0.);
        vec3 c = mix(mix(vec3(.82,.57,.35), vec3(.11,.27,.58), pow(y,.5)), mix(vec3(.012,.02,.065), vec3(.001,.003,.012), y), night);
        float s = max(dot(v, normalize(vec3(.5,.35,.8))), 0.);
        c += mix(vec3(1.,.6,.25)*(pow(s,800.)*6. + pow(s,12.)*.35), vec3(.6,.7,1.)*pow(s,2500.)*3., night);
        vec2 p = v.xz / (y + .18) * 1.6 + time * .006;
        float k = n(p)*.55 + n(p*2.3)*.3 + n(p*5.1)*.15;
        c = mix(c, mix(vec3(1.,.82,.66), vec3(.035,.045,.09), night), smoothstep(.52,.8,k) * smoothstep(.02,.25,y));
        c += night * step(.997, h(floor(v.xz / (y+.3) * 260.))) * y;
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 2 });
  const composer = new EffectComposer(renderer, target);
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.5, 1);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());
  let fancy = true;
  const resize = () => { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); };
  addEventListener('resize', resize);
  return {
    resize,
    quality(name: string) { fancy = name === 'High' || name === 'Ultra'; resize(); },
    render(night: boolean) {
      u.night.value = night ? 1 : 0; u.time.value = performance.now() / 1000;
      bloom.strength = night ? 0.7 : 0.25; bloom.threshold = night ? 0.65 : 1.1;
      if (fancy) composer.render(); else renderer.render(scene, camera);
    },
  };
}
