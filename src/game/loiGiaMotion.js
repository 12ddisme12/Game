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
  panels.forEach(panel => addChain(panel, panel.userData.drop, .255, 6, panel.rotation.y));
  const ribbons = torso[0].children.filter(child => child.userData.side);
  for (const ribbon of ribbons) addChain(ribbon, ribbon.userData.drop, .39, 5, ribbon.userData.side * .5);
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
  let previousSpeed = 0;
  function simulate(time, speed, jump, twist, pace, seated) {
    const dt = T.MathUtils.clamp(time - previousTime, 0, 0.1);
    previousTime = time;
    const impulse = T.MathUtils.clamp((speed - previousSpeed) / Math.max(dt, .016), -5, 5);
    previousSpeed = speed;
    // Follow the nearer thigh, keeping the hanging trim outside the moving hem.
    for (const ribbon of ribbons) {
      const front = panels[ribbon.userData.side > 0 ? 0 : 6];
      ribbon.rotation.x = front.rotation.x - .027;
    }
    const iterations = Math.max(1, Math.ceil(dt * 90));
    const h = dt / iterations;
    for (const {anchor, bones, angles, rates, side} of chains) {
      const ponytail = anchor === tail;
      const back = ponytail || anchor === cape;
      const stride = Math.sin(pace) * Math.sign(Math.sin(side));
      const flare = back ? 0 : Math.max(0, Math.cos(side) * stride) * speed;
      const length = anchor.userData.drop ?? 1;
      const flutter = Math.sin(3.7 * time + side) + .39 * Math.sin(7.3 * time + 2 * side);
      const drive = (back ? .25 : -.16 * Math.cos(side)) * (speed + jump + impulse*.082)
        - flare*.24 + flutter*.063 + Math.sin(side)*twist*.085;
      const stiffness = (ponytail ? 182 : 133) / length;
      const damping = 1.42 * Math.sqrt(stiffness);
      angles[0] = seated ? 0 : drive;
      // Damped angular springs. Substeps keep the chain stable on slow frames.
      for (let sub = 0; sub < iterations; sub++) {
        for (let i = 1; i < bones.length; i++) {
          const target = angles[i - 1] * 0.79;
          rates[i] += ((target - angles[i]) * stiffness - rates[i] * damping) * h;
          angles[i] = T.MathUtils.clamp(angles[i] + rates[i] * h, -.275, .275);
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

// Sweep convex locks along each guide. A second, narrower strand follows
// the outer edge. Vertex color resolves the highlights even at low resolution.
export function strands(parent, guides, hairColor = 0x211a2b) {
  const points = [], colors = [], triangles = [];
  const segments = 30;
  const tangent = new T.Vector3();
  const side = new T.Vector3();
  const columns = 16;
  for (const [controls, density, spread] of guides) {
    const path = new T.CatmullRomCurve3(controls.map(p => new T.Vector3(...p)));
    const base = new T.Color(hairColor);
    const axis = new T.Vector3(0, 0, parent.name === 'Ponytail' ? -1 : 1);
    // Offset the highlight and twist on the highlight layer and flyaways.
    const layers = spread < .02 ? 1 : 5;
    for (let lock = 0; lock < layers; lock++) {
      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const p = path.getPoint(t);
        path.getTangent(t, tangent);
        side.crossVectors(tangent,axis).normalize();
        const shift = [0, .56, -.63, .88, -.93][lock] + .105*Math.sin(5*t+lock);
        const width = spread * (lock > 2 ? .046 : lock ? .135 : .82) * Math.pow(1-t,.62) * (.43+Math.sin(t*2.8));
        for (let j = 0; j <= columns; j++) {
          const u = j / columns * 2 - 1;
          const v = p.clone().addScaledVector(side, u * width + shift * spread * Math.sin(t*2.83));
          v.z += axis.z * (width*.34*(1-u*u) + lock*.0032);
          const glint = Math.exp(-(((t-.3-.048*u+.025*lock)/.093)**2));
          const fiber = .98 + .24*Math.sin(j*density*.74) + .16*Math.sin(j*3.7);
          const tint = base.clone().multiplyScalar(fiber * (.79 + 1.94*glint + .18*lock));
          const n = points.length/3;
          points.push(v.x,v.y,v.z);
          colors.push(tint.r,tint.g,tint.b);
          if (i && j) triangles.push(n-columns-2,n-columns-1,n-1,n-1,n-columns-1,n);
        }
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  const material = new T.MeshStandardMaterial({
    vertexColors: true, side: T.DoubleSide, roughness: .39, metalness: .06,
  });
  parent.add(new T.Mesh(geometry, material));
}
