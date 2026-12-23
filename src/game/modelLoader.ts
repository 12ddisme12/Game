import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { PlayerPose } from '../shared/lore.ts';

export interface CustomGlbRig {
  root: THREE.Group;
  dispose: () => void;
  setPose: (pose: PlayerPose, dt: number, speed: number) => void;
  setRealmColor: (hex: string, visible: boolean) => void;
}

/**
 * Loads a local user-supplied or hosted `.glb` / `.gltf` 3D character model,
 * normalizes its height (~2.0m), grounds it cleanly at y=0, enables shadows,
 * and binds embedded skeletal animations (idle / walk / run / attack / cast).
 */
export async function loadCustomHeroGlb(
  source: File | string,
  auraTex: THREE.Texture,
): Promise<CustomGlbRig> {
  const loader = new GLTFLoader();
  let objectUrl: string | null = null;
  const url = typeof source === 'string' ? source : (objectUrl = URL.createObjectURL(source));

  try {
    const gltf = await new Promise<GLTF>((resolve, reject) => {
      loader.load(url, resolve, undefined, reject);
    });

    const root = new THREE.Group();
    const model = gltf.scene;

    // Ground & normalize scale to classic heroic ~2.05m stature
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const height = Math.max(size.y, 0.01);
    const scale = 2.05 / height;
    model.scale.setScalar(scale);

    const scaledBox = new THREE.Box3().setFromObject(model);
    const center = scaledBox.getCenter(new THREE.Vector3());
    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y -= scaledBox.min.y;

    model.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            if ('envMapIntensity' in m) {
              (m as THREE.MeshStandardMaterial).envMapIntensity = 0.85;
            }
          }
        }
      }
    });

    root.add(model);

    // Cultivation aura ring under custom GLB model feet
    const auraMat = new THREE.MeshBasicMaterial({
      map: auraTex,
      color: new THREE.Color('#f0c869'),
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const auraRing = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), auraMat);
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.y = 0.05;
    root.add(auraRing);

    // Skeletal AnimationMixer setup with smart clip name matching
    const mixer = gltf.animations.length > 0 ? new THREE.AnimationMixer(model) : null;
    const findClip = (patterns: RegExp[]) =>
      gltf.animations.find((c) => patterns.some((rx) => rx.test(c.name))) ?? null;

    const clips: Partial<Record<PlayerPose, THREE.AnimationAction>> = {};
    if (mixer) {
      const idle = findClip([/idle/i, /stand/i, /breath/i]) ?? gltf.animations[0];
      const walk = findClip([/run/i, /walk/i, /move/i]) ?? idle;
      const attack = findClip([/attack/i, /sword/i, /slash/i, /fight/i, /hit/i]) ?? walk;
      const cast = findClip([/cast/i, /spell/i, /skill/i, /magic/i]) ?? attack;
      if (idle) clips.idle = mixer.clipAction(idle);
      if (walk) clips.walk = mixer.clipAction(walk);
      if (attack) clips.sword = mixer.clipAction(attack);
      if (cast) clips.cast = mixer.clipAction(cast);
      clips.idle?.play();
    }

    let currentAction: THREE.AnimationAction | null = clips.idle ?? null;
    let baseAuraOpacity = 0.34;

    const setPose = (pose: PlayerPose, dt: number, speed: number) => {
      auraRing.rotation.z += dt * (pose === 'cast' ? 3.5 : pose === 'sword' ? 2.1 : 0.45);
      auraMat.opacity = pose === 'cast' ? 0.85 : pose === 'sword' ? 0.62 : baseAuraOpacity;

      if (mixer) {
        const key: PlayerPose =
          pose === 'cast'
            ? 'cast'
            : pose === 'sword'
              ? 'sword'
              : speed > 0.25 || pose === 'walk'
                ? 'walk'
                : 'idle';
        const next = clips[key] ?? clips.idle ?? null;
        if (next && next !== currentAction) {
          currentAction?.fadeOut(0.18);
          next.reset().fadeIn(0.18).play();
          currentAction = next;
        }
        mixer.update(dt);
      }
    };

    const setRealmColor = (hex: string, visible: boolean) => {
      auraMat.color.set(hex);
      baseAuraOpacity = visible ? 0.36 : 0;
      auraMat.opacity = baseAuraOpacity;
    };

    const dispose = () => {
      mixer?.stopAllAction();
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mat of mats) mat?.dispose();
        }
      });
    };

    return { root, dispose, setPose, setRealmColor };
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
