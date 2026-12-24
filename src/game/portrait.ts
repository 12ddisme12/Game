import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// Read the scene depth before bloom. Near samples never bleed across the silhouette.
export class PortraitPass extends ShaderPass {
  constructor(camera: THREE.PerspectiveCamera) {
    super({
      uniforms: {
        tDiffuse: {value: null},
        sceneDepth: {value: null},
        clipPlanes: {value: new THREE.Vector2(camera.near, camera.far)},
        viewport: {value: new THREE.Vector2()},
        focus: {value: 5},
        portrait: {value: false},
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        uniform sampler2D tDiffuse, sceneDepth;
        uniform vec2 viewport, clipPlanes;
        uniform float focus;
        uniform bool portrait;
        varying vec2 vUv;

        float distanceAt(vec2 uv) {
          float z = texture2D(sceneDepth, uv).x;
          return clipPlanes.x * clipPlanes.y / mix(clipPlanes.y, clipPlanes.x, z);
        }
        void main() {
          float distance = distanceAt(vUv);
          float behind = distance - focus;
          float blur = portrait ? smoothstep(0.65,5.5,behind) : smoothstep(8.,42.,behind);
          vec3 color = texture2D(tDiffuse, vUv).rgb;
          vec2 pixel = 1.0 / viewport;

          if (blur > 0.025) {
            float radius = blur * viewport.y * (portrait ? 0.010 : 0.0017);
            vec2 seed = vec2(1.,0.);
            float count = 1.;
            for (int i=0; i<20; ++i) {
              if (!portrait && i >= 5) break;
              float r = sqrt((float(i)+0.5) / (portrait ? 20.0 : 5.0));
              seed = mat2(-0.7374,0.6755,-0.6755,-0.7374) * seed;
              vec2 uv = vUv + seed * pixel * radius * r;
              float weight = smoothstep(0.48, 1.3, distanceAt(uv)-focus);
              color += texture2D(tDiffuse,uv).rgb * weight;
              count += weight;
            }
            color /= count;
          } else {
            // Reconstruct fine highlights on thin hair, embroidery and roof edges.
            vec3 edges = texture2D(tDiffuse,vUv+pixel*vec2(0.6,0.6)).rgb
                       + texture2D(tDiffuse,vUv+pixel*vec2(-0.6,0.6)).rgb
                       + texture2D(tDiffuse,vUv+pixel*vec2(0.6,-0.6)).rgb
                       + texture2D(tDiffuse,vUv-pixel*0.6).rgb;
            color = mix(color,edges*0.25,0.43);
          }
          float luma = dot(color,vec3(.2126,.7152,.0722));
          vec3 cool = vec3(0.019,0.037,0.068);
          if (portrait) {
            vec3 backdrop = mix(color,vec3(luma),0.26) * vec3(.41,.51,.65) + cool * .36;
            color = mix(color,backdrop,blur);
          }
          vec2 delta = vUv - vec2(.5);
          float vignette = smoothstep(.07,.53,dot(delta,delta));
          color *= (1.0-0.37*vignette) * vec3(1.04,1.0,0.985);
          color += cool * (0.13 + 0.17*blur);
          gl_FragColor = vec4(color,1.);
        }`,
    });
  }

  override render(renderer: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget,
    read: THREE.WebGLRenderTarget, dt: number, maskActive: boolean) {
    this.uniforms.sceneDepth.value = read.depthTexture;
    this.uniforms.viewport.value.set(read.width, read.height);
    super.render(renderer, write, read, dt, maskActive);
  }
}
