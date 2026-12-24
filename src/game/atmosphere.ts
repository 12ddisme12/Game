import * as THREE from 'three';
import type { ProceduralTexturePack } from './textures.ts';
import { buildConcaveRoofGeometry } from './models.ts';

export interface SkySystem {
  mesh: THREE.Mesh;
  update: (time: number, zenith: THREE.Color, horizon: THREE.Color, sunColor: THREE.Color, sunPos: THREE.Vector3, nightFactor: number) => void;
  dispose: () => void;
}

export function createWuxiaSkyDome(landscape: THREE.Texture): SkySystem {
  const geo = new THREE.SphereGeometry(210, 36, 24);
  const uniforms = {
    uTime: { value: 0 },
    uPeaks: { value: landscape },
    uZenith: { value: new THREE.Color('#091324') },
    uHorizon: { value: new THREE.Color('#273d5c') },
    uSunColor: { value: new THREE.Color('#fff1cc') },
    uSunDir: { value: new THREE.Vector3(-0.35, 0.36, -0.86).normalize() },
    uNightFactor: { value: 1.0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D uPeaks;
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uNightFactor;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.04;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 0.999);

        // Multi-stop ink-wash sky gradient
        float horizonCurve = pow(1.0 - h, 2.35);
        vec3 col = mix(uZenith, uHorizon, horizonCurve);

        // Subtle warm-cool lower mist glow
        float bd = (h - 0.06) * 7.5;
        float band = exp(-(bd * bd));
        col += uSunColor * band * 0.14;

        // Luminous moon / sun disc + controlled halo (no white-out)
        float cosTheta = max(dot(d, normalize(uSunDir)), 0.0001);
        float halo = pow(cosTheta, 14.0) * 0.16 + pow(cosTheta, 64.0) * 0.24;
        float disc = smoothstep(0.9972, 0.9988, cosTheta);
        col += uSunColor * halo;
        col = mix(col, uSunColor * 1.08, disc);

        // Layered drifting dimensional clouds (soft sunlit tops, cool shaded undersides)
        if (d.y > 0.01) {
          vec2 cuv = d.xz / (d.y + 0.16);
          float c1 = fbm(cuv * 1.45 + vec2(uTime * 0.012, uTime * 0.004));
          float c2 = fbm(cuv * 2.9 - vec2(uTime * 0.008, -uTime * 0.006));
          float cloud = smoothstep(0.45, 0.78, c1 * 0.72 + c2 * 0.28);
          cloud *= smoothstep(0.02, 0.22, d.y);
          vec3 dayCloud = mix(vec3(0.68, 0.76, 0.86), vec3(0.92, 0.90, 0.86), c1 * 0.7 + pow(cosTheta, 2.5) * 0.28);
          vec3 nightCloud = mix(uHorizon * 1.05, uSunColor * 0.78, pow(cosTheta, 3.0) * 0.55);
          vec3 cloudCol = mix(dayCloud, nightCloud, uNightFactor);
          col = mix(col, cloudCol, cloud * mix(0.62, 0.42, uNightFactor));
        }

        // Mirrored panorama joins seamlessly around the valley at every heading.
        float longitude = atan(d.x, -d.z) / 3.14159265;
        float u = 1.0 - abs(mod(longitude * 2.0 + 0.46, 2.0) - 1.0);
        float v = 0.13 + d.y * 1.65;
        vec3 peaks = texture2D(uPeaks, vec2(u, clamp(v, 0., 1.))).rgb;
        peaks *= mix(vec3(1.0, 0.97, 0.92), vec3(0.055, 0.105, 0.22), uNightFactor);
        col = mix(col, peaks, (1.0 - smoothstep(0.82, 1., v)) * smoothstep(-0.1, 0.1, v));
        // Twinkling starfield at night
        if (uNightFactor > 0.05 && d.y > 0.08) {
          vec2 suv = floor(d.xz / (d.y + 0.35) * 145.0);
          float st = hash(suv);
          if (st > 0.992) {
            float twinkle = 0.55 + 0.45 * sin(uTime * 2.6 + st * 900.0);
            float fade = smoothstep(0.08, 0.42, d.y);
            col += vec3(0.88, 0.93, 1.0) * twinkle * fade * uNightFactor * 0.95;
          }
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;

  return {
    mesh,
    update: (time, zenith, horizon, sunColor, sunPos, nightFactor) => {
      uniforms.uTime.value = time;
      uniforms.uZenith.value.lerp(zenith, 0.04);
      uniforms.uHorizon.value.lerp(horizon, 0.04);
      uniforms.uSunColor.value.lerp(sunColor, 0.04);
      uniforms.uSunDir.value.copy(sunPos).normalize();
      uniforms.uNightFactor.value = THREE.MathUtils.lerp(uniforms.uNightFactor.value, nightFactor, 0.04);
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

function ridgeNoise(x: number, z: number, seed: number): number {
  const s = Math.sin(x * 0.14 + seed) * Math.cos(z * 0.13 - seed * 0.7);
  const s2 = Math.sin(x * 0.29 - z * 0.24 + seed * 1.9) * 0.5;
  const s3 = Math.abs(Math.cos(x * 0.09 + z * 0.11 + seed * 0.4));
  return s * 0.45 + s2 * 0.35 + (1 - s3) * 0.55;
}

export function createKarstMountainRange(): THREE.Group {
  const group = new THREE.Group();

  const buildRing = (count: number, minDist: number, maxDist: number, minH: number, maxH: number, seedOff: number, snowLevel: number) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (seedOff * 0.17);
      const t = (Math.sin(i * 4.7 + seedOff) * 0.5 + 0.5);
      const dist = THREE.MathUtils.lerp(minDist, maxDist, t);
      const h = THREE.MathUtils.lerp(minH, maxH, (Math.cos(i * 3.1 + seedOff) * 0.5 + 0.5));
      const baseR = h * (0.48 + ((i * 7) % 5) * 0.07);

      // Sculpted organic karst peak from high-segment cone displaced with ridge noise
      const geo = new THREE.ConeGeometry(baseR, h, 14, 7, true);
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const colors = new Float32Array(pos.count * 3);
      const baseCol = new THREE.Color('#3e5f61');
      const midCol = new THREE.Color('#668899');
      const crestCol = new THREE.Color('#e6eff5');
      const tmpC = new THREE.Color();

      for (let v = 0; v < pos.count; v++) {
        let vx = pos.getX(v);
        const vy = pos.getY(v);
        let vz = pos.getZ(v);
        const ny = (vy + h * 0.5) / h; // 0 at base, 1 at peak
        const n = ridgeNoise(vx + i * 5.3, vz - i * 3.7, seedOff + i * 1.1);
        const scale = 1.0 + n * 0.42 * (1 - ny * 0.35);
        vx *= scale;
        vz *= scale;
        // Slight jagged lean characteristic of Chinese shan-shui peaks
        vx += Math.sin(ny * 2.2 + i) * h * 0.06;
        pos.setXYZ(v, vx, vy, vz);

        if (ny < snowLevel) {
          tmpC.copy(baseCol).lerp(midCol, THREE.MathUtils.smoothstep(ny, 0.08, snowLevel));
        } else {
          tmpC.copy(midCol).lerp(crestCol, THREE.MathUtils.smoothstep(ny, snowLevel, 0.96));
        }
        colors[v * 3] = tmpC.r;
        colors[v * 3 + 1] = tmpC.g;
        colors[v * 3 + 2] = tmpC.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.computeVertexNormals();

      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.95,
        metalness: 0.04,
      });
      const peak = new THREE.Mesh(geo, mat);
      peak.position.set(Math.cos(a) * dist, h * 0.44 - 2.0, Math.sin(a) * dist);
      peak.rotation.y = i * 1.37;
      group.add(peak);
    }
  };

  // Inner craggy ridge + grand distant alpine backdrop
  buildRing(22, 98, 114, 9, 17, 1.3, 0.62);
  buildRing(24, 128, 152, 15, 24, 4.9, 0.56);

  return group;
}

export interface CloudSeaSystem {
  group: THREE.Group;
  update: (time: number, color: THREE.Color) => void;
  dispose: () => void;
}

export function createCloudSea(): CloudSeaSystem {
  const group = new THREE.Group();
  const uniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color('#9cb4cf') },
  };
  const geo = new THREE.RingGeometry(74, 156, 64, 4);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vPos;
      void main() {
        vUv = uv;
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vPos;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float fbm(vec2 p) {
        return noise(p) * 0.55 + noise(p * 2.1 + 3.1) * 0.3 + noise(p * 4.3 - 1.7) * 0.15;
      }

      void main() {
        float dist = length(vPos.xy);
        float ringMask = smoothstep(76.0, 96.0, dist) * (1.0 - smoothstep(134.0, 156.0, dist));
        float angle = atan(vPos.y, vPos.x);
        float n = fbm(vec2(cos(angle) * 2.8 + uTime * 0.02, sin(angle) * 2.8 - uTime * 0.015) + dist * 0.02);
        float alpha = smoothstep(0.36, 0.80, n) * ringMask * 0.24;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  const layer1 = new THREE.Mesh(geo, mat);
  layer1.rotation.x = -Math.PI / 2;
  layer1.position.y = 7.5;
  const layer2 = new THREE.Mesh(geo, mat);
  layer2.rotation.x = -Math.PI / 2;
  layer2.rotation.z = 1.4;
  layer2.position.y = 14.0;
  layer2.scale.setScalar(1.08);
  group.add(layer1, layer2);

  return {
    group,
    update: (time, color) => {
      uniforms.uTime.value = time;
      uniforms.uColor.value.lerp(color, 0.04);
      layer1.rotation.z = time * 0.008;
      layer2.rotation.z = 1.4 - time * 0.005;
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

export interface JadePondSystem {
  group: THREE.Group;
  update: (time: number) => void;
}

export function createJadePondWater(radius: number): JadePondSystem {
  const group = new THREE.Group();
  const uniforms = {
    uTime: { value: 0 },
  };
  const geo = new THREE.CircleGeometry(radius, 48);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vec2 c = vUv - 0.5;
        float r = length(c) * 2.0;
        float wave = sin(r * 22.0 - uTime * 1.9) * 0.5 + 0.5;
        float ripple = sin(vWorldPos.x * 2.8 + uTime * 1.2) * cos(vWorldPos.z * 2.6 - uTime * 1.0);
        vec3 deep = vec3(0.05, 0.16, 0.21);
        vec3 shallow = vec3(0.11, 0.34, 0.38);
        vec3 sheen = vec3(0.68, 0.88, 0.94);

        vec3 col = mix(deep, shallow, smoothstep(0.1, 0.95, r));
        col += sheen * (pow(max(ripple, 0.0001), 4.0) * 0.22 + wave * 0.05);

        // Soft shoreline foam rim
        col = mix(col, vec3(0.75, 0.86, 0.9), smoothstep(0.92, 1.0, r) * 0.45);
        gl_FragColor = vec4(col, 0.93);
      }
    `,
  });
  const water = new THREE.Mesh(geo, mat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.055;
  group.add(water);

  // Sculpted stone pond coping ring
  const rimMat = new THREE.MeshStandardMaterial({ color: '#6b7582', roughness: 0.92, metalness: 0.04 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.34, 8, 40), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.08;
  group.add(rim);

  // Lotus pads & glowing pink blossoms floating gently
  const padMat = new THREE.MeshStandardMaterial({ color: '#2b5e43', roughness: 0.72, metalness: 0.05 });
  const petalMat = new THREE.MeshStandardMaterial({
    color: '#f7a6bf',
    emissive: '#f26d95',
    emissiveIntensity: 0.35,
    roughness: 0.55,
  });
  const pads: THREE.Group[] = [];
  for (let i = 0; i < 11; i++) {
    const a = i * 2.3999;
    const rad = 1.2 + (i % 4) * 0.98;
    const pg = new THREE.Group();
    const pad = new THREE.Mesh(new THREE.CircleGeometry(0.42 + (i % 3) * 0.12, 14, 0.25, Math.PI * 1.85), padMat);
    pad.rotation.x = -Math.PI / 2;
    pg.add(pad);
    if (i % 2 === 0) {
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        const pet = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 6), petalMat);
        pet.position.set(Math.cos(pa) * 0.11, 0.11, Math.sin(pa) * 0.11);
        pet.rotation.z = Math.cos(pa) * -0.55;
        pet.rotation.x = Math.sin(pa) * 0.55;
        pg.add(pet);
      }
    }
    pg.position.set(Math.cos(a) * rad, 0.09, Math.sin(a) * rad);
    group.add(pg);
    pads.push(pg);
  }

  return {
    group,
    update: (time) => {
      uniforms.uTime.value = time;
      for (let i = 0; i < pads.length; i++) {
        pads[i].position.y = 0.09 + Math.sin(time * 1.6 + i * 0.8) * 0.025;
        pads[i].rotation.y = Math.sin(time * 0.4 + i) * 0.08;
      }
    },
  };
}

export interface BannerFlag {
  group: THREE.Group;
  update: (time: number) => void;
}

export function createWavingBanner(colorHex: string, trimHex: string, tex: ProceduralTexturePack): BannerFlag {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({
    map: tex.darkWood,
    bumpMap: tex.woodBump,
    bumpScale: 0.03,
    roughness: 0.65,
    metalness: 0.12,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: trimHex,
    roughness: 0.28,
    metalness: 0.86,
  });

  // Stone base plinth
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.42, 0.42, 8),
    new THREE.MeshStandardMaterial({ map: tex.stoneCourtyard, bumpMap: tex.stoneBump, bumpScale: 0.04, roughness: 0.88 }),
  );
  base.position.y = 0.21;
  base.castShadow = true;
  group.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 6.2, 8), poleMat);
  pole.position.y = 3.2;
  pole.castShadow = true;
  group.add(pole);

  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 1.35, 8), goldMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0.6, 5.75, 0);
  group.add(crossbar);

  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), goldMat);
  finial.position.y = 6.38;
  group.add(finial);

  const flagGeo = new THREE.PlaneGeometry(1.15, 2.75, 6, 12);
  const flagMat = new THREE.MeshPhysicalMaterial({
    map: tex.silkPattern,
    color: colorHex,
    roughness: 0.62,
    metalness: 0.08,
    sheen: 0.72,
    sheenRoughness: 0.45,
    side: THREE.DoubleSide,
  });
  const flag = new THREE.Mesh(flagGeo, flagMat);
  flag.position.set(0.62, 4.32, 0);
  flag.castShadow = true;
  group.add(flag);

  const basePositions = new Float32Array((flagGeo.attributes.position as THREE.BufferAttribute).array);
  const phase = Math.random() * Math.PI * 2;

  return {
    group,
    update: (time) => {
      const pos = flagGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const bx = basePositions[i * 3];
        const by = basePositions[i * 3 + 1];
        const drop = (1.375 - by) / 2.75; // 0 at top bar, 1 at bottom tip
        const wave = Math.sin(time * 2.8 - drop * 4.5 + bx * 1.4 + phase) * 0.24 * drop;
        const flutter = Math.cos(time * 4.1 + drop * 3.0 + phase) * 0.06 * drop;
        pos.setZ(i, wave + flutter);
      }
      pos.needsUpdate = true;
      flagGeo.computeVertexNormals();
    },
  };
}

/** Iconic 3-bay crimson-and-gold imperial archway gate (Tam Quan) inspired by classic sunlit wuxia cities */
export function createImperialArchway(tex: ProceduralTexturePack): THREE.Group {
  const g = new THREE.Group();

  const redMat = new THREE.MeshStandardMaterial({
    color: '#8f251e',
    roughness: 0.48,
    metalness: 0.1,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    map: tex.goldBrushed,
    roughness: 0.25,
    metalness: 0.88,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    map: tex.stoneCourtyard,
    bumpMap: tex.stoneBump,
    bumpScale: 0.05,
    color: '#d8dee4',
    roughness: 0.72,
    metalness: 0.06,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: tex.roofTiles,
    bumpMap: tex.roofBump,
    bumpScale: 0.09,
    color: '#2d526e',
    roughness: 0.48,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });
  const lanternGlow = new THREE.MeshStandardMaterial({
    color: '#ffcf6e',
    emissive: '#ff8a2a',
    emissiveIntensity: 1.15,
    roughness: 0.4,
  });

  const carving = new THREE.MeshStandardMaterial({
    map: tex.ornaments, bumpMap: tex.ornaments, bumpScale: 0.028,
    roughness: 0.52, metalness: 0.18,
  });
  function panel(width: number, height: number, depth: number, x: number, y: number, z: number) {
    const geometry = new THREE.BoxGeometry(width, height, depth);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, 0.505 + uv.getX(i) * 0.49, 0.005 + uv.getY(i) * 0.49);
    }
    const piece = new THREE.Mesh(geometry, carving);
    piece.position.set(x, y, z);
    piece.castShadow = true;
    g.add(piece);
    return piece;
  }

  // 4 grand crimson pillars on carved white marble plinths
  const pillarXs = [-6.4, -2.55, 2.55, 6.4];
  for (let i = 0; i < pillarXs.length; i++) {
    const px = pillarXs[i];
    const tall = i === 1 || i === 2;
    const ph = tall ? 6.8 : 5.1;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.78, 1.15), marbleMat);
    plinth.position.set(px, 0.39, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    g.add(plinth);

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.42, 12), goldMat);
    drum.position.set(px, 0.92, 0);
    g.add(drum);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, ph, 14), redMat);
    col.position.set(px, 0.78 + ph * 0.5, 0);
    col.castShadow = true;
    g.add(col);
    for (const y of [1.19, 1.34, ph - 0.73, ph - 0.27]) {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.342, 0.343, 0.065, 24), goldMat);
      collar.position.set(px, y, 0);
      g.add(collar);
    }
    for (let tier = 0; tier < 3; tier++) {
      panel(0.74 + tier * 0.34, 0.18, 0.78 + tier * 0.25, px, ph - 0.14 + tier * 0.21, 0);
    }
    panel(0.31, ph - 2.27, 0.067, px, ph * 0.5 + 0.35, 0.302);
  }

  // Carved marble side balustrades & guardian stone plinth lions
  for (const sx of [-4.48, 4.48]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.1, 0.45), marbleMat);
    wall.position.set(sx, 0.55, 0);
    wall.castShadow = true;
    g.add(wall);
    for (let n = -1; n <= 1; n++) panel(1.02, 0.74, 0.5, sx + n*1.07, 0.6, 0);
    panel(3.53, 0.135, 0.65, sx, 1.14, 0);
  }
  for (const lx of [-3.4, 3.4]) {
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 1.15), marbleMat);
    ped.position.set(lx, 0.325, 1.65);
    ped.castShadow = true;
    g.add(ped);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), marbleMat);
    body.scale.set(0.85, 1.15, 1.1);
    body.position.set(lx, 0.95, 1.65);
    body.castShadow = true;
    g.add(body);
    const mane = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), goldMat);
    mane.position.set(lx, 1.38, 1.85);
    g.add(mane);
  }

  // Crossbeams + gilded imperial plaque (main center bay)
  const mainBeam = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.78, 0.62), redMat);
  mainBeam.position.set(0, 6.25, 0);
  mainBeam.castShadow = true;
  g.add(mainBeam);
  panel(6.21, 0.65, 0.66, 0, 6.25, 0);
  panel(5.3, 0.14, 0.45, 0, 5.66, 0);
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.92, 0.76), goldMat);
  plaque.position.set(0, 6.32, 0);
  g.add(plaque);
  const innerPlaque = new THREE.Mesh(
    new THREE.BoxGeometry(3.05, 0.72, 0.8),
    new THREE.MeshStandardMaterial({
      map: tex.archPlaque,
      roughness: 0.36,
      metalness: 0.3,
    }),
  );
  innerPlaque.position.set(0, 6.32, 0);
  g.add(innerPlaque);

  // Side crossbeams
  for (const sx of [-4.48, 4.48]) {
    const sb = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.56, 0.48), redMat);
    sb.position.set(sx, 4.95, 0);
    g.add(sb);
    for (let i = -1; i <= 1; i++) panel(1.25, 0.53, 0.53, sx + i*1.26, 4.95, 0);
    panel(3.9, 0.18, 0.4, sx, 4.15, 0);
    for (const sign of [-1,1]) {
      const bracket = panel(1.2, 0.22, 0.37, sx + sign*1.26, 3.72, 0);
      bracket.rotation.z = -sign * 0.68;
    }
  }

  // Helper for true concave curved swept glazed gate roof tier
  const makeGateRoof = (w: number, d: number, y: number, xOffset = 0) => {
    const rg = new THREE.Group();
    const hip = new THREE.Mesh(buildConcaveRoofGeometry(w, d, 1.55), roofMat);
    hip.castShadow = true;
    rg.add(hip);
    for (const sign of [-1, 1]) {
      const edge = Array.from({length: 25}, (_, i) => {
        const t = i / 12 - 1;
        return new THREE.Vector3(t*w/2, 0.71*Math.abs(t)**1.6, sign*d/2);
      });
      const line = new THREE.CatmullRomCurve3(edge);
      rg.add(new THREE.Mesh(new THREE.TubeGeometry(line, 36, 0.055, 8, false), goldMat));
    }
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, 0.24, 0.28), goldMat);
    ridge.position.y = 1.56;
    rg.add(ridge);
    for (const end of [-1, 1]) {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.58, 6), goldMat);
      tip.position.set(end * w * 0.23, 1.76, 0);
      tip.rotation.z = end * -0.45;
      rg.add(tip);
    }
    for (const cx of [-1, 1]) {
      for (const cz of [-1, 1]) {
        const corner = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.48, 6), goldMat);
        corner.position.set(cx * w * 0.5, 0.72, cz * d * 0.5);
        corner.rotation.z = cx * -0.42;
        corner.rotation.x = cz * 0.42;
        rg.add(corner);
      }
    }
    rg.position.set(xOffset, y, 0);
    g.add(rg);
  };

  makeGateRoof(8.2, 3.2, 6.75, 0);
  makeGateRoof(5.3, 2.45, 5.1, -4.5);
  makeGateRoof(5.3, 2.45, 5.1, 4.5);

  // Hanging red silk palace lanterns under central archway
  for (const lx of [-1.75, 1.75]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.7, 6), goldMat);
    cord.position.set(lx, 5.55, 0.38);
    g.add(cord);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), lanternGlow);
    bulb.scale.set(1, 1.22, 1);
    bulb.position.set(lx, 5.08, 0.38);
    g.add(bulb);
  }

  return g;
}
