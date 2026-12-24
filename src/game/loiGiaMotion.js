import * as T from 'three';

export function joint(parent, name, x = 0, y = 0, z = 0) {
  const bone = new T.Bone();
  bone.name = name;
  bone.position.set(x, y, z);
  parent.add(bone);
  return bone;
}

// Gradually transfer each row to the next joint, including the embroidered edges.
function bindSurface(mesh, chain, coordinate, skeleton) {
  const geometry = mesh.geometry;
  const positions = geometry.attributes.position;
  const indices = [], weights = [];
  const ids = chain.map(bone => skeleton.bones.indexOf(bone));
  for (let i = 0; i < positions.count; i++) {
    const distance = T.MathUtils.clamp(coordinate(positions.getY(i)), 0, ids.length - 1);
    const row = Math.min(Math.floor(distance), ids.length - 2);
    const mix = distance - row;
    indices.push(ids[row], ids[row + 1], 0, 0);
    weights.push(1 - mix, mix, 0, 0);
  }
  geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
  const skinned = new T.SkinnedMesh(geometry, mesh.material);
  skinned.userData = mesh.userData;
  skinned.position.copy(mesh.position);
  skinned.quaternion.copy(mesh.quaternion);
  skinned.scale.copy(mesh.scale);
  mesh.parent.add(skinned);
  mesh.removeFromParent();
  skinned.bind(skeleton, mesh.matrixWorld);
  // The resting bound can miss a billowing cape or a weapon swing.
  skinned.frustumCulled = false;
}

export function rigSurfaces(root, torso, robe, limbs, panels, cape, tail) {
  const chains = [];
  function addChain(anchor, length, depth, count, side) {
    const step = length / count;
    const bones = [anchor];
    for (let i = 1; i < count; i++) {
      bones.push(joint(bones[i - 1], anchor.name + '_' + i, 0, -step, depth / count));
    }
    chains.push({ anchor, bones, step, side, angles: new Float32Array(count), rates: new Float32Array(count) });
  }
  panels.forEach((panel, i) => addChain(panel, 0.93 - Math.abs(i - 3) * 0.065, 0.29, 5, (i - 3) * 0.83 + Math.PI));
  if (cape.children.length) addChain(cape, 1.36, -0.53, 6, Math.PI);
  addChain(tail, 1.32, -0.72, 6, Math.PI);
  root.updateMatrixWorld(true);
  const bones = [];
  root.traverse(node => { if (node.isBone) bones.push(node); });
  const skeleton = new T.Skeleton(bones);
  // The first render allocates a GPU bone texture shared by all surfaces.
  root.addEventListener('removed', () => skeleton.dispose());
  bindSurface(robe, torso, y => y / 0.22, skeleton);
  for (const {arm, elbow, sleeve} of limbs) {
    bindSurface(sleeve, [arm, elbow], y => T.MathUtils.smoothstep(-y, 0.105, 0.235), skeleton);
  }
  for (const {anchor, bones, step} of chains) {
    for (const child of [...anchor.children]) {
      if (child.isMesh) bindSurface(child, bones, y => -(y + child.position.y) / step, skeleton);
    }
  }

  let previousTime = 0;
  function simulate(time, speed, jump, twist, pace, seated) {
    const dt = T.MathUtils.clamp(time - previousTime, 0, 0.1);
    previousTime = time;
    const iterations = Math.max(1, Math.ceil(dt * 90));
    const h = dt / iterations;
    for (const {anchor, bones, angles, rates, side} of chains) {
      const ponytail = anchor === tail;
      const back = ponytail || anchor === cape;
      const stride = Math.sin(pace) * Math.sign(Math.sin(side));
      const flare = back ? 0 : Math.max(0, Math.cos(side) * stride) * speed;
      const drive = (back ? 0.28 : -0.17 * Math.cos(side)) * (speed + jump)
        - flare * 0.25 + 0.07 * Math.sin(3.7 * time + side);
      angles[0] = seated ? 0 : drive;
      // Damped angular springs. Substeps keep the chain stable on slow frames.
      for (let sub = 0; sub < iterations; sub++) {
        for (let i = 1; i < bones.length; i++) {
          const target = angles[i - 1] * 0.79;
          rates[i] += ((target - angles[i]) * 155 - rates[i] * 17) * h;
          angles[i] += rates[i] * h;
        }
      }
      for (let i = 1; i < bones.length; i++) {
        const ripple = Math.sin(4 * time - i * 0.83 + side);
        bones[i].rotation.set(angles[i] + 0.023 * ripple,
          twist * 0.08, (ponytail ? 0.064 : 0.025) * ripple - twist * 0.1);
      }
    }
  }
  return { skeleton, simulate };
}

// One indexed ribbon batch per scalp or ponytail. Each strand tapers independently.
export function strands(parent, guides) {
  const points = [], colors = [], triangles = [];
  const segments = 21;
  const tangent = new T.Vector3();
  const axis = new T.Vector3(0, 0, 1);
  const side = new T.Vector3();
  for (const [controls, count, spread] of guides) {
    for (let i = 0; i < count; i++) {
      const offset = (i + 0.5) / count - 0.5;
      const phase = i * 2.39996;
      const path = new T.CatmullRomCurve3(controls.map(([x,y,z], k) =>
        new T.Vector3(x + offset * spread * (k ? 1 : 0.24),
          y + Math.sin(phase + k) * 0.012 + offset * k * 0.015,
          z + Math.cos(phase) * spread * 0.19)));
      const base = new T.Color([0x201928, 0x362a40, 0x181422, 0x211d2d, 0x493b4a][i % 5]);
      for (let j = 0; j <= segments; j++) {
        const t = j / segments;
        const p = path.getPoint(t);
        path.getTangent(t, tangent);
        const width = spread / count * 1.75 * Math.pow(1 - t, 0.76);
        side.crossVectors(tangent, axis).normalize().multiplyScalar(width);
        const sheen = Math.exp(-(((t - 0.32 + 0.035 * Math.cos(phase)) / 0.068) ** 2));
        const tint = base.clone().multiplyScalar(0.8 + 1.65 * sheen);
        const n = points.length / 3;
        points.push(p.x - side.x, p.y - side.y, p.z, p.x + side.x, p.y + side.y, p.z);
        colors.push(tint.r, tint.g, tint.b, tint.r, tint.g, tint.b);
        if (j) triangles.push(n-2, n-1, n, n-1, n+1, n);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  const material = new T.MeshStandardMaterial({
    vertexColors: true, side: T.DoubleSide, roughness: 0.49, metalness: 0.12,
  });
  parent.add(new T.Mesh(geometry, material));
}
