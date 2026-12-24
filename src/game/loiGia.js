import * as T from 'three';
const pi = Math.PI,
  { sin, cos } = Math;
const gold = 0xc78947,
  ink = 0x191828,
  hair = 0x171221,
  red = 0x94132a,
  skin = 0xffcfb1,
  cream = 0xffe6cc,
  steel = 0xb9c5d9;
const mats = new Map();
function material(c) {
  if (c.isMaterial) return c;
  if (!mats.has(c))
    mats.set(
      c,
      new T.MeshStandardMaterial({
        color: c,
        side: T.DoubleSide,
        metalness: c === gold || c === steel ? 0.45 : 0.05,
        roughness: 0.48,
      }),
    );
  return mats.get(c);
}
function place(parent, obj, x = 0, y = 0, z = 0) {
  parent.add(obj);
  obj.position.set(x, y, z);
  return obj;
}
function group(parent, ...xyz) {
  return place(parent, new T.Group(), ...xyz);
}
function mesh(parent, geometry, c, ...xyz) {
  return place(parent, new T.Mesh(geometry, material(c)), ...xyz);
}
const sphere = new T.SphereGeometry(1, 18, 14);
function oval(p, c, x, y, z, w, h, d) {
  const o = mesh(p, sphere, c, x, y, z);
  o.scale.set(w, h, d);
  return o;
}
function taper(p, c, x, y, z, top, bottom, h, depth = 1) {
  const o = mesh(p, new T.CylinderGeometry(top, bottom, h, 16), c, x, y, z);
  o.scale.z = depth;
  return o;
}
function curve(p, c, r, ...points) {
  const path = new T.CatmullRomCurve3(points.map((a) => new T.Vector3(...a)));
  return mesh(p, new T.TubeGeometry(path, 10, r, 5, false), c);
}
function jewel(p, c, x, y, z, size) {
  return mesh(p, new T.OctahedronGeometry(size), c, x, y, z);
}
function blade(p, f) {
  const grip = f ? 1.55 : 0.43;
  taper(p, 0x591324, 0, f ? 0.1 : 0.08, 0, 0.028, 0.028, grip);
  for (let i = -3; i < 5; i++)
    taper(p, gold, 0, i * 0.042, 0, 0.03, 0.03, 0.009);
  const b = group(p, 0, f ? 0.85 : 0.26, 0);
  oval(b, gold, 0, 0, 0, f ? 0.08 : 0.19, 0.043, 0.05);
  const shape = new T.Shape();
  shape.moveTo(-0.044, 0);
  if (f) {
    shape.lineTo(-0.092, 0.13);
    shape.lineTo(0, 0.51);
    shape.lineTo(0.092, 0.13);
  } else {
    shape.lineTo(-0.074, 0.76);
    shape.lineTo(-0.19, 1.08);
    shape.lineTo(0.087, 0.88);
  }
  shape.lineTo(0.05, 0);
  shape.closePath();
  mesh(
    b,
    new T.ExtrudeGeometry(shape, {
      depth: 0.025,
      bevelSize: 0.009,
      bevelThickness: 0.01,
      bevelSegments: 2,
    }),
    steel,
    0,
    0,
    -0.012,
  );
  curve(
    b,
    f ? gold : 0xdc421a,
    0.013,
    [0, 0, 0.03],
    [0, f ? 0.17 : 0.69, 0.03],
    [f ? 0 : -0.122, f ? 0.38 : 0.985, 0.03],
  );
  if (f) {
    taper(p, gold, 0, -0.69, 0, 0.034, 0.01, 0.13);
    for (let i = 0; i < 4; i++)
      curve(
        b,
        red,
        0.024,
        [0, 0, 0],
        [-0.12, 0.08, i * 0.012],
        [-0.28, 0.14 + i * 0.03, -0.04],
        [-0.46, 0.28 + i * 0.03, 0],
      );
  }
}

// Taper each lock along a curved spine, with a fine point at the end.
function lock(parent, color, width, ...points) {
  const path = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)));
  const geometry = new T.TubeGeometry(path, 14, width, 6, false);
  const vertices = geometry.attributes.position;
  const vertex = new T.Vector3();
  for (let i = 0; i <= 14; i++) {
    const t = i / 14,
      center = path.getPointAt(t);
    const scale = Math.max(
      0.018,
      Math.pow(1 - t, 0.54) * (1 + 0.37 * sin(t * pi)),
    );
    for (let j = 0; j <= 6; j++) {
      const k = i * 7 + j;
      vertex
        .fromBufferAttribute(vertices, k)
        .sub(center)
        .multiplyScalar(scale)
        .add(center);
      vertices.setXYZ(k, vertex.x, vertex.y, vertex.z);
    }
  }
  geometry.computeVertexNormals();
  return mesh(parent, geometry, color);
}
// Atlas quadrants: phoenix silk, dragon silk, scale armour, painted timber.
function decorate(node, quadrant) {
  const uv = node.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (quadrant % 2) * 0.5 + 0.005 + uv.getX(i) * 0.49,
      (quadrant < 2 ? 0.5 : 0) + 0.005 + uv.getY(i) * 0.49);
  }
  node.userData.ornament = quadrant;
  return node;
}

function headDesign(head, f) {
  head.scale.set(f ? 0.526 : 0.55, 0.61, 0.59);
  const face = oval(head, skin, 0, 0, 0, 0.279, 0.326, 0.276);
  face.name = 'Face';
  face.geometry = new T.SphereGeometry(1, 96, 72);
  const {position: pos, uv} = face.geometry.attributes;
  const bell = (distance, radius) => Math.exp(-((distance / radius) ** 2));
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const jaw = Math.max(0, -y);
    pos.setX(i, x * (1 - (f ? 0.39 : 0.26) * jaw ** 1.45));
    const front = T.MathUtils.smoothstep(z, 0, 0.65);
    const bridge = 0.135 * bell(x, 0.115) * bell(y + 0.21, 0.29);
    const tip = 0.137 * bell(x, 0.141) * bell(y + 0.35, 0.084);
    const socket = 0.056 * bell(Math.abs(x) - 0.41, 0.19) * bell(y + 0.075, 0.11);
    const lips = 0.032 * bell(x, 0.23) * bell(y + 0.56, 0.056);
    const chin = 0.19 * bell(y + 0.77, 0.32) * bell(x, 0.6);
    pos.setZ(i, z + front * (bridge + tip + chin + lips - socket));
    const azimuth = Math.atan2(x, z);
    const u = T.MathUtils.clamp(0.5 + azimuth / 1.82, 0.006, 0.994);
    const v = T.MathUtils.clamp(0.753 + 1.055 * y, 0.02, 0.98);
    uv.setXY(i, (Number(f) + u) / 2, v);
  }
  face.geometry.computeVertexNormals();
  oval(head, hair, 0, 0.09, -0.075, 0.306, 0.326, 0.3);
  oval(head, hair, 0, 0.32, -0.19, 0.15, 0.15, 0.15);
  taper(head, gold, 0, 0.396, -0.19, 0.11, 0.117, 0.055);
  const tail = group(head, 0, 0.4, -0.2);
  for (let i = -2; i <= 2; i++) {
    lock(
      tail,
      i === 1 ? 0x36283a : hair,
      0.069,
      [0, 0, 0],
      [i * 0.036, 0.048, -0.18],
      [i * 0.05, -0.17, -0.33],
      [i * 0.046 + 0.06, -0.73, -0.61],
      [i * 0.035 + 0.21, -1.28 - i * 0.082, -0.72],
    );
  }
  curve(
    tail,
    red,
    0.025,
    [0, 0, 0],
    [0.17, 0.025, -0.14],
    [0.29, -0.29, -0.33],
    [0.39, -0.88, -0.67],
  );
  for (let i = -4; i <= 4; i++) {
    lock(
      tail,
      i % 2 ? 0x21192b : 0x30243a,
      0.039,
      [0, 0, 0],
      [i * 0.031, 0.066, -0.16],
      [i * 0.038, -0.23, -0.42],
      [i * 0.039, -0.63, -0.52],
      [i * 0.041 - 0.13, -1.04 + i * 0.05, -0.63],
    );
  }
  for (const s of [-1, 1]) {
    lock(
      head,
      hair,
      0.084,
      [0.22 * s, 0.15, -0.15],
      [0.234 * s, -0.13, -0.205],
      [0.18 * s, -0.41, -0.29],
      [0.256 * s, -0.78, -0.38],
    );
    if (f) {
      lock(
        head,
        gold,
        0.039,
        [0, 0.344, -0.125],
        [s * 0.16, 0.394, -0.15],
        [s * 0.295, 0.481, -0.157],
      );
      lock(
        head,
        gold,
        0.027,
        [0, 0.355, -0.115],
        [s * 0.12, 0.35, -0.141],
        [s * 0.263, 0.374, -0.16],
      );
    }
    oval(head, skin, 0.263 * s, -0.047, 0, 0.044, 0.074, 0.04);
    if (f) {
      curve(
        head,
        gold,
        0.008,
        [s * 0.29, -0.07, 0],
        [s * 0.3, -0.16, 0],
        [s * 0.3, -0.235, 0],
      );
      jewel(head, red, s * 0.3, -0.24, 0, 0.032);
      jewel(head, gold, s * 0.175, 0.307, -0.127, 0.055);
    }
    // Fine tapered strands along the hairline and the temple.
    for (let strand = 0; strand < 11; strand++) {
      const shift = strand * 0.005;
      lock(head, strand % 3 ? 0x181421 : 0x3a2930, 0.007,
        [s * 0.025, 0.333, 0.088],
        [s * (0.1 + shift), 0.258, 0.211 - shift],
        [s * (0.222 + shift), 0.085, 0.167 - shift],
        [s * (0.249 + shift), -0.16 - 0.019 * strand, 0.128 - shift],
        [s * (0.198 + shift), -0.34 - 0.023 * strand, 0.155 - shift]);
    }
    for (let i = 0; i < 4; i++) {
      lock(
        head,
        i === 2 ? 0x302236 : hair,
        0.048,
        [s * 0.032, 0.33, -0.09],
        [s * (0.06 + i * 0.031), 0.266, 0.15],
        [s * (0.184 + i * 0.026), 0.135, 0.167 - i * 0.053],
        [s * (0.248 + i * 0.015), -0.19, 0.116 - i * 0.055],
      );
    }
    lock(
      head,
      hair,
      0.027,
      [s * 0.213, 0.18, 0.14],
      [s * 0.251, -0.01, 0.118],
      [s * 0.247, -0.235, 0.123],
      [s * 0.28, f ? -0.54 : -0.34, 0.17],
    );
  }
  lock(
    head,
    hair,
    0.029,
    [-0.05, 0.29, 0.15],
    [-0.144, 0.21, 0.227],
    [-0.2, 0.04, 0.186],
    [-0.224, -0.083, 0.18],
  );

  lock(
    head,
    hair,
    0.021,
    [0.03, 0.323, 0.094],
    [0.154, 0.2, 0.193],
    [0.207, 0.054, 0.19],
    [0.212, -0.061, 0.176],
  );
  for (let i = 0; i < 3; i++)
    lock(
      head,
      0x332737,
      0.012,
      [-0.023, 0.32, 0.083],
      [-0.11 - i * 0.022, 0.254, 0.165],
      [-0.197 - i * 0.017, 0.119, 0.16],
      [-0.236, -0.016, 0.148],
    );
  return tail;
}
function skirt(body, f) {
  const panels = [];
  for (let i = -3; i <= 3; i++) {
    const panel = group(body, 0, 0.025, 0);
    panel.rotation.y = i * 0.83 + pi;
    const geo = new T.PlaneGeometry(1, 1, 12, 14),
      pos = geo.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const t = 0.5 - pos.getY(j),
        u = pos.getX(j);
      pos.setXYZ(
        j,
        u * (0.235 + t * 0.27),
        -t * (0.93 - 0.065 * Math.abs(i) + 0.09 * u),
        0.18 + t * 0.29 + 0.025 * sin(u * 8) - u * u * 0.14,
      );
    }
    geo.computeVertexNormals();
    const cloth = mesh(
      panel,
      geo,
      f ? (Math.abs(i) === 3 ? cream : red) : i < 1 ? 0x861428 : ink,
    );
    if (!f || Math.abs(i) < 3) decorate(cloth, f || i === 0 ? 0 : 1);
    const pt = (i) => [pos.getX(i), pos.getY(i), pos.getZ(i) + 0.004];
    curve(panel, gold, 0.008, pt(0), pt(91), pt(182), pt(188), pt(194));
    curve(panel, gold, 0.005, pt(169), pt(175), pt(181));
    curve(
      panel,
      gold,
      0.006,
      pt(171),
      pt(145),
      pt(133),
      pt(148),
      pt(160),
      pt(158),
    );
    curve(panel, 0xc78f54, 0.005, pt(178), pt(164), pt(139), pt(124), pt(109));
    jewel(panel, gold, ...pt(149), 0.022);
    panels.push(panel);
  }
  return panels;
}
export function warrior(f, kind = f ? 'spear' : 'sword') {
  const root = new T.Group(),
    body = group(root, 0, 1.09, 0),
    chest = group(body);
  root.name = f ? 'LoiGia_Thuong' : 'LoiGia_Dao';
  const coat = f ? red : 0x272437;
  const shoulder = f ? 0.239 : 0.29;
  const tunic = new T.LatheGeometry([
    new T.Vector2(f ? 0.145 : 0.179, 0.05),
    new T.Vector2(f ? 0.166 : 0.191, 0.24),
    new T.Vector2(shoulder * 0.92, 0.45),
    new T.Vector2(shoulder, 0.55),
    new T.Vector2(shoulder * 0.73, 0.603),
    new T.Vector2(0.085, 0.65),
  ], 36, -pi);
  const robe = mesh(chest, tunic, coat);
  robe.scale.z = 0.68;
  decorate(robe, f ? 0 : 1);
  taper(chest, skin, 0, 0.655, 0, 0.064, 0.079, 0.18);
  for (const s of [-1, 1]) {
    curve(
      chest,
      f ? cream : 0x424053,
      0.039,
      [s * 0.106, 0.638, 0.065],
      [s * 0.071, 0.515, 0.165],
      [-s * 0.124, 0.28, 0.124],
      [-s * 0.157, 0.145, 0.096],
    );
    curve(
      chest,
      gold,
      0.011,
      [s * 0.131, 0.633, 0.089],
      [s * 0.102, 0.504, 0.194],
      [-s * 0.099, 0.272, 0.169],
      [-s * 0.145, 0.138, 0.14],
    );
  }
  taper(chest, ink, 0, 0.078, 0, 0.222, 0.236, 0.154, 0.79);
  for (const y of [0.017, 0.138])
    taper(chest, gold, 0, y, 0, 0.235, 0.235, 0.014, 0.8);
  jewel(chest, gold, 0, 0.08, 0.188, 0.078);
  jewel(chest, red, 0, 0.08, 0.241, 0.033);
  const head = group(chest, 0, 0.868, 0),
    tail = headDesign(head, f);
  const limbs = [];
  for (const s of [-1, 1]) {
    const arm = group(chest, s * (f ? 0.236 : 0.294), 0.546, 0);
    const elbow = group(arm, 0, -0.371, 0),
      hand = group(elbow, 0, -0.353, 0);
    taper(arm, coat, 0, -0.177, 0, 0.095, 0.108, 0.366);
    // Overlapping curved pauldrons follow the arm instead of the torso.
    for (let plate = 0; plate < 3; plate++) {
      const width = 0.126 + plate * 0.01;
      const shell = new T.SphereGeometry(width, 28, 10, -pi, 2*pi, 0.045, 1.4);
      const guard = decorate(mesh(arm, shell, steel, 0, -0.027 - plate * 0.058, 0), 2);
      guard.scale.set(1, 0.81, 1.06);
      guard.rotation.z = s * -0.24;
      const edging = mesh(arm, new T.TorusGeometry(width * 0.995, 0.005, 6, 32), gold, 0, guard.position.y + 0.015, 0);
      edging.rotation.set(pi/2, -0.24*s, 0);
      edging.scale.y = 1.06;
    }
    jewel(arm, gold, 0, -0.108, 0.154, 0.036);
    jewel(arm, red, 0, -0.108, 0.173, 0.024);
    decorate(taper(elbow, ink, 0, -0.142, 0, 0.089, 0.052, 0.336), 2);
    for (const y of [-0.03, -0.103, -0.28])
      taper(elbow, gold, 0, y, 0, 0.094 + y * 0.13, 0.094 + y * 0.13, 0.021);
    oval(hand, skin, 0, 0, 0, 0.049, 0.066, 0.048);
    curve(
      elbow,
      gold,
      0.009,
      [-0.073, -0.043, 0.075],
      [0, -0.19, 0.088],
      [0.073, -0.043, 0.075],
    );
    for (let finger = 0; finger < 4; finger++)
      oval(
        hand,
        skin,
        -s * 0.018,
        0.033 - finger * 0.021,
        0.034,
        0.038,
        0.014,
        0.024,
      );
    oval(hand, skin, -s * 0.041, 0.027, 0.014, 0.019, 0.038, 0.027).rotation.z =
      -s * 0.38;
    const leg = group(body, s * 0.127, -0.015, 0),
      knee = group(leg, 0, -0.511, 0);
    taper(leg, ink, 0, -0.252, 0, 0.132, 0.099, 0.514);
    taper(knee, 0x282030, 0, -0.218, 0, 0.11, 0.072, 0.447);
    for (const y of [-0.064, -0.36])
      taper(knee, gold, 0, y, 0, 0.115 + y * 0.09, 0.115 + y * 0.09, 0.022);
    curve(
      knee,
      gold,
      0.01,
      [-0.09, -0.071, 0.067],
      [0, -0.21, 0.094],
      [0.09, -0.071, 0.067],
    );
    oval(knee, ink, 0, -0.446, 0.054, 0.093, 0.083, 0.17);
    limbs.push({ s, arm, elbow, hand, leg, knee });
  }
  const weapon = group(limbs[f ? 1 : 0].hand);
  if (kind === 'staff') {
    taper(weapon, 0x541c18, 0, 0, 0, 0.027, 0.028, 1.68);
    for (const y of [-0.82, 0.82])
      taper(weapon, gold, 0, y, 0, 0.038, 0.038, 0.11);
  } else if (kind === 'beads') {
    for (let i = 0; i < 14; i++)
      oval(
        weapon,
        i % 3 ? 0x723628 : gold,
        0.107 * cos((i * pi) / 7),
        0.107 * sin((i * pi) / 7) - 0.1,
        0,
        0.024,
        0.024,
        0.024,
      );
  } else blade(weapon, kind === 'spear');
  for (const side of [-1, 1]) {
    const edge = side * 0.083;
    curve(
      chest,
      ink,
      0.033,
      [edge, 0.644, -0.07],
      [edge, 0.657, 0.06],
      [side * 0.072, 0.573, 0.13],
      [0, 0.477, 0.18],
    );
  }
  const cape = group(chest, 0.13, 0.599, -0.134);
  if (!f) {
    const cloth = new T.PlaneGeometry(0.52, 1.36, 16, 24);
    const vertices = cloth.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const u = vertices.getX(i),
        t = 0.5 - vertices.getY(i) / 1.36;
      vertices.setXYZ(
        i,
        u * (0.82 + t) + t * 0.18,
        -t * 1.36 + u * 0.31,
        -t * 0.53 - 0.048 * sin(31 * u + t * 3),
      );
    }
    cloth.computeVertexNormals();
    decorate(mesh(cape, cloth, 0x74162a), 0);
    const sample = (i) => [
      vertices.getX(i),
      vertices.getY(i),
      vertices.getZ(i) - 0.004,
    ];
    for (const row of [23, 24])
      curve(
        cape,
        gold,
        0.007,
        ...Array.from({ length: 17 }, (_, i) => sample(row * 17 + i)),
      );
    for (let i = 0; i < 3; i++)
      oval(
        chest,
        0x751324,
        0.214,
        0.578 - i * 0.025,
        -0.013,
        0.173,
        0.059,
        0.169,
      ).rotation.z = -0.37;
  }
  for (const s of [-1, 1]) {
    curve(
      chest,
      0x966338,
      0.009,
      [0.18 * s, 0.414, 0.09],
      [0.135 * s, 0.286, 0.135],
      [0.163 * s, 0.205, 0.106],
      [0.186 * s, 0.178, 0.054],
    );
    jewel(chest, gold, 0.144 * s, 0.207, 0.113, 0.024);
  }
  curve(
    body,
    gold,
    0.007,
    [0.19, 0.081, 0.114],
    [0.239, -0.045, 0.168],
    [0.243, -0.19, 0.216],
  );
  jewel(body, 0x65b5ac, 0.243, -0.19, 0.216, 0.035);
  lock(
    body,
    red,
    0.03,
    [0.243, -0.216, 0.216],
    [0.26, -0.311, 0.248],
    [0.28, -0.455, 0.285],
  );
  const panels = skirt(body, f);
  return {
    kind,
    cape,
    root,
    body,
    chest,
    head,
    tail,
    limbs,
    weapon,
    panels,
    f,
  };
}

export function animateWarrior(
  hero,
  time,
  pace,
  speed,
  jump,
  hit,
  phase,
  pose = 'idle',
) {
  const { f, body, chest, head, tail, panels, limbs, weapon, cape, kind } =
    hero;
  const side = f ? 1 : -1;
  const breath = sin(3 * time);
  const seated = pose === 'meditate';
  const bow = pose === 'bow';
  const wind = sin(2 * pi * phase) * hit;
  body.position.y =
    1.09 +
    0.01 * breath +
    0.042 * speed * Math.cos(2 * pace) -
    0.1 * hit -
    (seated ? 0.66 : 0);
  chest.rotation.set(
    (bow ? 0.72 : 0) + 0.19 * speed + 0.12 * hit,
    side * 1.13 * wind + 0.12 * sin(pace) * speed,
    0.047 * speed * cos(pace),
  );
  head.rotation.set(
    -0.13 * speed + 0.07 * breath,
    0.07 * sin(1.6 * time) - chest.rotation.y * 0.57,
    0,
  );
  tail.rotation.set(
    -0.13 * sin(time * 3) - speed * 0.78 - jump * 0.55,
    0.16 * sin(time * 3) - wind * 0.8,
    0,
  );
  cape.rotation.set(
    0.085 * sin(time * 3) + 0.38 * speed + 0.35 * jump,
    0.16 * sin(time * 2) - wind * 0.4,
    0.07,
  );
  for (const [i, panel] of panels.entries()) {
    const step = sin(pace) * (i < 3 ? -1 : 1);
    panel.rotation.x =
      -(seated ? 1.18 : 0.044) -
      0.048 * sin(time * 3 + i) -
      0.34 * jump -
      speed * (0.22 + 0.32 * Math.max(0, step));
  }
  for (const { s, arm, leg, knee, elbow } of limbs) {
    const stride = sin(pace) * s * speed;
    const lift = Math.max(0, cos(pace) * s) * speed;
    leg.rotation.set(
      seated
        ? -1.41
        : -0.63 * stride -
            0.32 * lift -
            jump * (s === side ? 1.1 : -0.41) -
            hit * 0.31 * s * side,
      seated ? s * 0.88 : 0,
      s * (0.13 + 0.24 * hit),
    );
    knee.rotation.x = seated ? 1.98 : 0.044 + lift * 1.14 + jump * 0.82;
    arm.rotation.set(
      0.63 * stride - (s === side ? hit * 1.24 : hit * 0.41) - jump * 0.46,
      0,
      s * (0.237 + 0.96 * jump + 0.37 * hit),
    );
    elbow.rotation.x =
      bow || seated ? -1.31 : -0.235 - 0.63 * speed - 0.32 * hit;
  }
  const hand = limbs[f ? 1 : 0].hand;
  // Keep the blade in the local character frame regardless of world heading.
  weapon.quaternion
    .copy(hand.getWorldQuaternion(new T.Quaternion()))
    .invert()
    .multiply(hero.root.getWorldQuaternion(new T.Quaternion()));
  const long = kind === 'spear' || kind === 'staff';
  const rest = long ? -0.96 * side : -2.23 * side;
  const sweep = side * hit * (phase * 2 * pi - 2.25);
  const angle =
    rest + side * (long ? -0.29 : 0.96) * hit + 0.11 * speed * cos(pace);
  const target = new T.Euler(-0.21 + hit * 0.78, sweep, angle, 'YXZ');
  weapon.quaternion.multiply(new T.Quaternion().setFromEuler(target));
  weapon.visible = !seated && !bow;
}

export function createLoiGiaRig(options, tex) {
  const hero = warrior(Boolean(options.isFemale), options.weapon);
  const { root, body, head, limbs, weapon } = hero;
  root.scale.setScalar(0.96);
  // Each rig owns its material instances. Only texture maps come from the world.
  const palette = new Map();
  const round = sphere.clone();
  const fabrics = new Set([ink, cream, red, 0x74162a, 0x861428, 0x272437]);
  root.traverse((node) => {
    if (node.isMesh) {
      if (node.geometry === sphere) node.geometry = round;
      const source = node.material;
      const detail = node.userData.ornament;
      const key = node.name || (detail ?? source);
      if (!palette.has(key)) {
        const color = source.color.getHex();
        const material = source.clone();
        if (node.name === 'Face') {
          material.color.setHex(0xfff5ed);
          material.map = tex.faces;
          material.roughness = 0.7;
          material.metalness = 0;
        } else if (detail !== undefined) {
          material.color.setHex(detail === 2 ? 0xe7d5ca : 0xf0dace);
          material.map = tex.ornaments;
          material.bumpMap = tex.ornaments;
          material.bumpScale = detail === 2 ? 0.015 : 0.003;
          material.roughness = detail === 2 ? 0.35 : 0.64;
          material.metalness = detail === 2 ? 0.52 : 0.08;
        } else if (fabrics.has(color)) {
          material.map = tex.silkPattern;
          material.bumpMap = tex.silkPattern;
          material.bumpScale = 0.003;
          material.roughness = 0.62;
        } else if (color === gold || color === steel) {
          material.roughness = 0.28;
          material.metalness = 0.72;
          if (color === gold) material.map = tex.goldBrushed;
        } else if (color === skin) {
          material.roughness = 0.67;
          material.emissive.set(0x371815);
        }
        palette.set(key, material);
      }
      node.material = palette.get(key);
      node.castShadow = true;
      node.receiveShadow = true;
    }
  });
  const auraMaterial = new T.MeshBasicMaterial({
    map: tex.auraRune,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const auraRing = mesh(
    root,
    new T.PlaneGeometry(2.4, 2.4),
    auraMaterial,
    0,
    0.064,
    0,
  );
  auraRing.rotation.x = -pi / 2;
  const shadow = mesh(
    root,
    new T.PlaneGeometry(1.7, 1.7),
    new T.MeshBasicMaterial({
      map: tex.contactShadow,
      transparent: true,
      depthWrite: false,
    }),
    0,
    0.057,
    0,
  );
  shadow.rotation.x = -pi / 2;
  function setRealmColor(hex, visible) {
    auraMaterial.color.set(hex);
    auraRing.visible = visible;
  }
  let lastTime = 0,
    pace = 0,
    previous = '',
    started = 0,
    speed = 0;
  function setPose(pose, t, velocity) {
    if (previous !== pose) {
      started = t;
      previous = pose;
    }
    const dt = Math.min(0.1, Math.max(0, t - lastTime));
    lastTime = t;
    const target =
      pose === 'walk' ? T.MathUtils.clamp(velocity / 12, 0.5, 1) : 0;
    speed = T.MathUtils.damp(speed, target, 14, dt);
    pace += dt * speed * 11;
    const attacking = pose === 'sword' || pose === 'cast';
    const phase = attacking
      ? Math.min(1, (t - started) / (pose === 'cast' ? 0.53 : 0.34))
      : 0;
    const power = sin(phase * pi);
    animateWarrior(
      hero,
      t,
      pace,
      speed,
      pose === 'cast' ? power * 0.29 : 0,
      power,
      phase,
      pose,
    );
    body.position.y += pose === 'cast' ? power * 0.41 : 0;
    auraRing.rotation.z = t * 0.39;
    auraMaterial.opacity = 0.35 + 0.13 * sin(t * 2) + power * 0.31;
  }
  setPose('idle', 0, 0);
  return {
    root,
    body,
    head,
    leftArm: limbs[0].arm,
    rightArm: limbs[1].arm,
    weaponGroup: weapon,
    auraRing,
    setPose,
    setRealmColor,
  };
}
