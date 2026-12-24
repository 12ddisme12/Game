import {faceExpression, sash, shoulderPlates} from './loiGiaDetail.js';
import * as T from 'three';
import {joint, rigSurfaces, strands} from './loiGiaMotion.js';
const pi = Math.PI,
  { sin, cos } = Math;
const gold = 0xc78947,
  ink = 0x191828,
  hair = 0x171423,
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
  oval(b, gold, 0, 0, 0, f ? 0.08 : 0.15, 0.032, 0.05);
  for (const s of [-1,1]) {
    const tip = s*(f ? .087 : .191);
    lock(b,gold,.023,[0,-.016,.019],[tip*.58,.014,.027],[tip,.097,.011]);
    lock(b,ink,.014,[0,-.016,.041],[tip*.58,.014,.045],[tip*.91,.081,.029]);
    curve(b, gold, .004,[s*.026,.025,.029],[s*.048,.123,.03],[0,.237,.03]);
  }
  jewel(b,gold,0,.024,.047,.049);
  oval(b,red,0,.025,.081,.014,.023,.012);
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

// Clan-specific details sit on the same animated joints as the original warrior.
const designs = {
  'tieu-thi': { sash: 0x9f6232, lining: 0x365991, stone: 0x42bda9, jaw: -.032, eyes: 1.84, length: .9 },
  'duong-mon': { sash: 0x73ac99, lining: 0x164e50, stone: 0x8ae7cc, jaw: .034, eyes: 1.92, length: .72 },
  'on-gia': { sash: 0xb193cf, lining: 0x724988, stone: 0x6ef2b6, jaw: .065, eyes: 1.97, length: 1.09 },
  'am-ha': { sash: 0x6e1721, lining: 0x16131e, stone: 0xdd2034, jaw: -.048, eyes: 1.88, length: .84 },
  'tuyet-nguyet': { sash: 0x68c2c9, lining: 0x96c9de, stone: 0x40cbd3, jaw: .025, eyes: 2, length: 1.18 },
};

function headdress(head, f, look) {
  const {style, stone, sash, robe} = look;
  if (style === 'assassin') {
    // A fitted veil tapers from the nose down around the jaw.
    const veil = new T.SphereGeometry(1,40,18,-pi,2*pi,1.72,1.39);
    const pos = veil.attributes.position;
    for (let i=0; i<pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      pos.setXYZ(i,.288*x, .338*y-.026+.019*z, .35*z+.018);
    }
    veil.computeVertexNormals();
    mesh(head,veil,robe);
    curve(head,sash,.008,[-.24,-.071,.184],[0,-.058,.37],[.24,-.071,.184]);
    if (look.hasHat) {
      const hat = group(head,0,.31,-.04);
      hat.rotation.x = .075;
      taper(hat,robe,0,.089,0,.074,.78,.31);
      mesh(hat,new T.TorusGeometry(.778,.016,6,56),sash,0,-.066,0).rotation.x=pi/2;
      for (let i=0; i<12; i++) {
        const a=i*pi/6;
        curve(hat,0x463941,.007,[0,.25,0],[.38*cos(a),.114,.38*sin(a)],[.775*cos(a),-.06,.775*sin(a)]);
      }
      for (const s of [-1,1]) {
        curve(hat, sash,.012,[s*.63,-.02,0],[s*.55,-.51,.02],[s*.59,-.97,-.18]);
      }
    }
    return;
  }
  const crown = group(head,0,.357,.066);
  if (style === 'imperial') {
    taper(crown,robe,0,.067,0,.146,.183,.19,.88);
    for (const h of [-.012,.146]) taper(crown,gold,0,h,0,.185,.185,.024,.91);
    for (let i=-3; i<=3; i++) {
      const h=.127-.023*Math.abs(i);
      const spike=oval(crown,gold,i*.043,.126,.128,.023,h,.023);
      spike.rotation.z=-i*.17;
    }
    jewel(crown,stone,0,.075,.176,.063);
  } else if (style === 'scholar') {
    taper(crown,robe,0,.063,0,.098,.145,.175);
    taper(crown,gold,0,.12,0,.13,.128,.016);
    taper(crown,stone,0,.076,0,.012,.012,.81).rotation.z=pi/2;
    for (const s of [-1,1]) {
      lock(crown,sash,.031,[0,.06,.078],[s*.22,.093,.027],[s*.39,.17,-.035]);
    }
  } else if (style === 'celestial') {
    const moon = mesh(crown,new T.TorusGeometry(.132,.019,8,48,pi*1.46),gold,0,.072,.085);
    moon.rotation.z=pi*.77;
    jewel(crown,stone,0,.03,.102,.062);
    for (const s of [-1,1]) {
      for(let i=0;i<3;i++) {
        lock(crown,i===1?sash:cream,.025,[s*.05,0,.11],[s*.16,.018+i*.04,.081],
          [s*(.32-i*.045),.044+i*.065,.038]);
      }
    }
  } else {
    for (const s of [-1,1]) {
      lock(crown,gold,.03,[s*.025,0,.098],[s*.16,.08,.076],[s*.185,.209,.02]);
      for (let i=0; i<4; i++) {
        oval(crown, i%2 ? stone : sash, s*(.05+.027*i),.014+i*.024,.115,.024,.04,.017);
      }
    }
  }
  if (f) {
    for (const s of [-1,1]) {
      curve(head,gold,.005,[s*.252,.178,.191],[s*.319,.108,.14],[s*.335,-.238,.118]);
      jewel(head,stone,s*.335,-.255,.118,.037);
    }
  }
}

function clanAccessories(chest,body,look) {
  const {style,stone,lining,sash,robe}=look;
  if (style==='alchemist') {
    const bottle = group(body,-.272,.015,.115);
    bottle.rotation.z=-.29;
    oval(bottle,stone,0,-.144,0,.089,.103,.089);
    oval(bottle,stone,0,-.022,0,.061,.064,.061);
    for (const y of [-.073,.027]) taper(bottle,gold,0,y,0,.05,.05,.02);
    taper(bottle,0x693f38,0,.06,0,.036,.026,.048);
    for (let i=0; i<15; i++) {
      const a=i*pi/14;
      oval(chest,i%3 ? stone : gold,.147*cos(a),.565-.186*sin(a),.172+.044*sin(a),.017,.018,.017);
    }
  } else if (style==='scholar') {
    const fan=group(body,-.21,-.12,.218);
    fan.rotation.z=-.38;
    for(let i=-5;i<=5;i++) {
      const rib=group(fan);
      rib.rotation.z=i*.107;
      taper(rib,i%2 ? sash : cream,0,.146,0,.018,.002,.273,.33);
      taper(rib,gold,0,.034,.006,.003,.004,.115);
    }
    jewel(fan,stone,0,.017,.016,.027);
  } else if (style==='assassin') {
    for(const y of [.535,.596,.643]) {
      const wrap=taper(chest,y===.596 ? sash : robe,0,y,0,.15,.177,.072,1.08);
      wrap.rotation.z=(y-.59)*2;
    }
    for (let i=0;i<3;i++) {
      const dart=group(body,-.215+i*.032,.109,.151);
      dart.rotation.z=.31;
      taper(dart,steel,0,-.12,0,.012,.001,.207);
      jewel(dart,stone,0,0,0,.017);
    }
  } else if (style==='celestial') {
    for(const s of [-1,1]) {
      for(let i=0;i<4;i++) {
        const petal=oval(chest,i%2 ? lining : cream,s*(.113+i*.032),.54+i*.016,.116,.038,.104,.019);
        petal.rotation.z=-s*(.39+i*.21);
      }
    }
  } else {
    for (const s of [-1,1]) {
      for(let i=0;i<3;i++) {
        curve(chest,gold,.005,[s*.201,.554-i*.04,.147],
          [s*.145,.45-i*.034,.179],[s*.077,.449-i*.047,.202]);
      }
    }
  }
}


function headDesign(head, f, look) {
  head.scale.set(f ? 0.478 : 0.505, 0.548, 0.555);
  const face = oval(head, skin, 0, 0, 0, 0.279, 0.326, 0.276);
  face.name = 'Face';
  face.geometry = new T.SphereGeometry(1, 96, 72);
  const {position: pos, uv} = face.geometry.attributes;
  const complexion = [];
  const tone = new T.Color();
  const bell = (distance, radius) => Math.exp(-((distance / radius) ** 2));
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const jaw = Math.max(0, -y);
    pos.setX(i, x * (1 - ((f ? 0.42 : 0.29) + (look?.jaw ?? 0)) * jaw ** 1.45));
    const front = T.MathUtils.smoothstep(z, 0, 0.65);
    const bridge = 0.13 * bell(x, 0.115) * bell(y + 0.21, 0.29);
    const tip = 0.107 * bell(x, 0.141) * bell(y + 0.35, 0.084);
    const socket = 0.056 * bell(Math.abs(x) - 0.41, 0.19) * bell(y + 0.075, 0.11);
    const lips = 0.032 * bell(x, 0.23) * bell(y + 0.56, 0.056);
    const chin = 0.171 * bell(y + 0.77, 0.32) * bell(x, 0.6);
    pos.setZ(i, z + front * (bridge + tip + chin + lips - socket));
    const azimuth = Math.atan2(x, z);
    const blush = bell(Math.abs(x) - 0.52, 0.26) * bell(y + 0.26, 0.18) * front;
    const hairShade = T.MathUtils.smoothstep(y, 0.13, 0.58);
    const warmth = blush * (f ? 0.27 : 0.16) + 0.12 * hairShade;
    tone.setRGB(1, 1 - warmth, 1 - 0.78 * warmth).multiplyScalar(1 - 0.24 * hairShade);
    complexion.push(tone.r, tone.g, tone.b);
    const eyeBand = bell(y + 0.06, 0.155);
    const u = T.MathUtils.clamp(0.5 + azimuth / (look?.eyes ?? 1.89), 0.006, 0.994);
    const v = T.MathUtils.clamp(0.747 + 1.043 * y - (y + 0.06) * 0.295 * eyeBand, 0.02, 0.98);
    uv.setXY(i, (Number(f) + u) / 2, v);
  }
  face.geometry.setAttribute('color', new T.Float32BufferAttribute(complexion, 3));
  face.geometry.computeVertexNormals();
  oval(head, hair, 0, 0.09, -0.075, 0.314, 0.332, 0.3);
  oval(head, hair, 0, 0.32, -0.19, 0.15, 0.15, 0.15);
  taper(head, gold, 0, 0.396, -0.19, 0.11, 0.117, 0.055);
  const tail = joint(head, 'Ponytail', 0, 0.4, -0.2);
  if (look) tail.scale.y = look.length;
  const guides = [];
  for (const s of [-1, 1]) {
    const reach = f ? 0.63 : 0.43;
    guides.push(
      [[[0,0.36,0.07],[s*0.15,0.265,0.217],[s*0.25,0.057,0.18],
        [s*0.272,-0.24,0.142],[s*0.224,-reach,0.215]], 36, 0.082],
      [[[0,0.343,0.126],[s*0.115,0.254,0.232],[s*0.193,0.126,0.231],
        [s*0.244,-0.063,0.165],[s*0.23,-0.27,0.175]], 24, 0.046],
      [[[s*0.06,0.335,0.117],[s*0.215,0.25,0.117],[s*0.301,0.091,0.012],
        [s*0.285,-0.21,-0.083],[s*0.335,-reach,-0.231]], 23, 0.067],
    );
    if (f && !look) {
      const blossom = group(head,s*.262,.192,.209);
      for (let i = 0; i < 5; i++) {
        const a = i*2*pi/5;
        const petal = oval(blossom, gold, .027*cos(a),.027*sin(a),0,.028,.013,.009);
        petal.rotation.z = a;
      }
      oval(blossom, red, 0,0,.017,.023,.023,.014);
      curve(head, gold, 0.004, [s*0.26,0.205,0.176],[s*0.326,0.041,0.15],[s*0.33,-0.154,0.136]);
      jewel(head, 0x61ddcd, s*0.33,-0.166,0.136,0.022);
    }
  }
  // Asymmetric bangs, with fine loose ends in front of the hairline.
  guides.push(
    [[[0.083,0.343,0.11],[0.01,0.276,0.229],[-0.131,0.176,0.258],
      [-0.195,0.041,0.221],[-0.208,-0.13,0.198]], 27, f ? 0.041 : 0.075],
    [[[0.081,0.37,0.081],[0.117,0.252,0.222],[0.141,0.179,0.245],
      [0.156,f ? 0.064 : 0.007,0.249]], 12, f ? 0.027 : 0.044],
  );
  strands(head, guides);
  if (look) {
    headdress(head,f,look);
  } else {
    // A phoenix comb for the spear bearer and a high lacquered crown for the swordsman.
    const crest = group(head, 0, 0.33, 0.095);
    for (const side of [-1,1]) {
      curve(crest, gold, .007, [0,.04,.08],[side*.11,.016,.058],
        [side*.176,-.048,.079],[side*.211,-.105,.103]);
      for (let i=0; i<4; i++) {
        const length = (f ? .135 : .084)-i*.018;
        const x = side*(.016+i*.037);
        const fin = oval(crest, gold, x, length*.43-i*.015, .039, .023, length*.65, .02);
        fin.rotation.z = -side*(.23+i*.18);
        const enamel = oval(crest, f ? red : ink, x, length*.43-i*.015, .05, .016, length*.49, .016);
        enamel.rotation.z = fin.rotation.z;
      }
      if (f) {
        curve(head, gold, .0036, [side*.245,.215,.204],[side*.139,.166,.259],
          [side*.061,.14,.286],[0,.123,.292]);
        for (let i=1; i<4; i++) {
          oval(head, cream,side*.054*i,.123+i*.016,.297-i*.012,.008,.008,.008);
        }
      }
    }
    jewel(crest, gold,0,.035,.086,.057);
    oval(crest, red,0,.035,.11,.023,.036,.018);
    if (f) {
      jewel(head,gold,0,.117,.292,.024);
      oval(head,red,0,.108,.304,.012,.02,.008);
    }
  }
  strands(tail, [-1,1].map(s => [
    [[0,0,0],[s*0.061,0.074,-0.19],[s*0.108,-0.22,-0.45],
     [s*0.128,-0.69,-0.66],[s*0.083+0.098,f ? -1.6 : -1.32,-0.79]], 62, 0.176
  ]));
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
function skirt(body, f, look) {
  const panels = [];
  const length = look?.style === 'assassin' ? .67 : 1;
  const fullness = look?.style === 'celestial' ? .31 : .252;
  for (let i = -3; i <= 3; i++) {
    const panel = joint(body, 'Hem_' + (i + 3), 0, 0.025, 0);
    panel.rotation.y = i * 0.83 + pi;
    const geo = new T.PlaneGeometry(1, 1, 12, 14),
      pos = geo.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const t = 0.5 - pos.getY(j),
        u = pos.getX(j);
      pos.setXYZ(
        j,
        u * (0.232 + t * fullness),
        -t * length * (0.93 - 0.065 * Math.abs(i) + 0.082 * u - 0.052*u*u),
        0.181 + t * 0.255 + (0.009 + t * 0.014) * sin(u * 15 + t * 1.4) - u * u * 0.12,
      );
    }
    geo.computeVertexNormals();
    const cloth = mesh(
      panel,
      geo,
      look ? (i%2 ? look.robe : look.lining) :
        f ? (Math.abs(i) === 3 ? cream : red) : i < 1 ? 0x861428 : ink,
    );
    if (!look && (Math.abs(i) < 3 || !f)) decorate(cloth, f || i === 0 ? 0 : 1);
    const pt = (i) => [pos.getX(i), pos.getY(i), pos.getZ(i) + 0.004];
    const hem = (row) => Array.from({length:13}, (_, column) => pt(row*13 + column));
    curve(panel, gold, 0.006, ...hem(14));
    curve(panel, gold, 0.003, ...hem(13));
    for (const edge of [0,12]) {
      curve(panel, gold, 0.004, ...Array.from({length:8}, (_, row) => pt(row*26 + edge)));
    }
    curve(panel, gold, 0.005, pt(158), pt(135), pt(99), pt(137), pt(166));
    jewel(panel, gold, ...pt(149), 0.018);
    panels.push(panel);
  }
  return panels;
}
export function warrior(f, kind = f ? 'spear' : 'sword', look = null) {
  const root = new T.Group(),
    body = joint(root, 'Hips', 0, 1.09, 0),
    spine = joint(body, 'Spine', 0, 0.22, 0),
    ribs = joint(spine, 'Chest', 0, 0.22, 0),
    chest = group(ribs, 0, -0.44, 0);
  root.name = f ? 'LoiGia_Thuong' : 'LoiGia_Dao';
  if (look) root.name = look.id + (f ? '_Nu' : '_Nam');
  const coat = look?.robe ?? (f ? red : 0x272437);
  const shoulder = f ? 0.215 : 0.274;
  const tunic = new T.LatheGeometry([
    new T.Vector2(f ? 0.14 : 0.173, 0.05),
    new T.Vector2(f ? 0.148 : 0.188, 0.24),
    new T.Vector2(shoulder * 0.92, 0.45),
    new T.Vector2(shoulder, 0.55),
    new T.Vector2(shoulder * 0.73, 0.603),
    new T.Vector2(0.085, 0.65),
  ], 36, -pi);
  const robe = mesh(chest, tunic, coat);
  robe.scale.z = 0.68;
  if (!look || look.style === 'imperial') decorate(robe, look ? 1 : f ? 0 : 1);
  if (look) clanAccessories(chest,body,look);
  taper(chest, skin, 0, 0.672, 0, 0.066, 0.08, 0.174);
  taper(chest, ink, 0, 0.63, 0, 0.095, 0.13, 0.084, 0.89);
  taper(chest, gold, 0, 0.672, 0, 0.096, 0.097, 0.006, 0.89);
  for (const s of [-1,1]) {
    const overlap = s === 1 ? 0.019 : 0;
    sash(chest, [
      [s*.082,.669,.078], [s*.094,.604,shoulder*.55+.012],
      [s*.087,.555,shoulder*.71+.005],
      [s*.065,.499,shoulder*.69+.008+overlap],
      [-s*.019,.395,shoulder*.62+.01+overlap],
      [-s*.083,.306,shoulder*.54+.009+overlap],
      [-s*.133,.115,.094],
    ], f ? .046 : .052, material(look?.sash ?? (f ? cream : ink)), material(gold));
    curve(chest, gold, .004,[s*.093,.65,.105],[s*.169,.545,.138],
      [s*.158,.426,.154],[s*.104,.406,.181],[0,.36,.205]);
  }
  jewel(chest, gold,0,.361,.209,.046).scale.z = .46;
  oval(chest, f ? 0x249789 : red,0,.361,.233,.016,.028,.011);
  taper(chest, ink, 0, 0.078, 0, f ? 0.181 : 0.209, f ? 0.201 : 0.221, 0.154, 0.79);
  for (const y of [0.017, 0.138])
    taper(chest, gold, 0, y, 0, f ? 0.2 : 0.224, f ? 0.2 : 0.224, 0.01, 0.8);
  for (const side of [-1,1]) {
    for (const height of [0.039,0.11]) {
      curve(chest,gold,.004,[0,.08,.188],[side*.111,height,.155],[side*.182,.082,.097]);
    }
  }
  jewel(chest, gold, 0, 0.08, 0.188, 0.078);
  jewel(chest, red, 0, 0.08, 0.251, 0.033);
  const neck = joint(ribs, 'Neck', 0, 0.202, 0);
  const head = joint(neck, 'Head', 0, 0.214, 0),
    tail = headDesign(head, f, look);
  const limbs = [];
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'Right' : 'Left';
    const clavicle = joint(ribs, side + 'Clavicle', s * 0.073, 0.106);
    const arm = joint(clavicle, side + 'UpperArm', s * (f ? 0.15 : 0.206));
    const elbow = joint(arm, side + 'Forearm', 0, -0.371, 0),
      hand = joint(elbow, side + 'Hand', 0, -0.353, 0);
    const sleeveShape = new T.LatheGeometry([
      new T.Vector2(.071,-.403),new T.Vector2(.088,-.374),
      new T.Vector2(.086,-.358),new T.Vector2(.107,-.329),
      new T.Vector2(.091,-.301),new T.Vector2(.104,-.278),
      new T.Vector2(.086,-.229),new T.Vector2(.096,-.187),
      new T.Vector2(.086,-.127),new T.Vector2(.091,-.06),
      new T.Vector2(.068,.034),
    ],28);
    sleeveShape.translate(0,.197,0);
    const sleeve = mesh(arm,sleeveShape,coat,0,-.197,0);
    if (f) sleeve.scale.set(.88,1,.88);
    for (const y of [-.15,-.166]) {
      const radius = f ? .085 : .096;
      taper(arm,gold,0,y,0,radius,radius,.007);
    }
    if (!look || look.style === 'imperial') {
      shoulderPlates(arm,s,f,material(f ? red : ink),material(gold),material(steel));
      const relief = f ? .127 : .144;
      curve(arm,gold,.007,[-s*.082,.019,relief*.65],[0,-.046,relief],
        [s*.069,.004,relief*.89],[s*.136,.054,.049]);
      jewel(arm,gold,0,-.054,relief,.036);
      oval(arm, red,0,-.055,relief+.018,.016,.024,.012);
      decorate(taper(elbow, ink, 0, -0.142, 0, 0.081, 0.046, 0.336), 2);
      for (const y of [-0.03, -0.103, -0.28])
        taper(elbow, gold, 0, y, 0, 0.086 + y * 0.12, 0.086 + y * 0.12, 0.021);
    } else {
      oval(arm,look.robe,0,-.043,0,.107,.132,.111);
      const wide = look.style === 'scholar' || look.style === 'celestial';
      const width = wide ? .151 : .071;
      taper(elbow,look.lining,0,-.125,0,.089,width,.296);
      taper(elbow,look.sash,0,-.266,0,width+.002,width+.003,.044);
      taper(elbow,gold,0,-.289,0,width+.004,width+.003,.008);
      if (look.style === 'alchemist') {
        for (let i=0;i<2;i++) {
          const layer = taper(arm,i ? look.lining : look.sash,0,-.02-i*.067,0,.086,.144,.116);
          layer.rotation.z=-s*.15;
        }
      }
    }
    oval(hand, skin, 0, 0, 0, 0.049, 0.066, 0.048);
    curve(
      elbow,
      gold,
      0.009,
      [-0.073, -0.043, 0.075],
      [0, -0.19, 0.088],
      [0.073, -0.043, 0.075],
    );
    const fingers = [];
    for (const [index, name] of ['Index','Middle','Ring','Pinky','Thumb'].entries()) {
      const thumb = index === 4;
      const base = joint(hand, side + name, s * (thumb ? -0.041 : 0.016),
        thumb ? 0.038 : 0.027 - index * 0.021, thumb ? 0.011 : 0.034);
      base.rotation.z = thumb ? s * 1.18 : 0;
      const links = [base];
      for (let segment = 0; segment < 3; segment++) {
        if (segment) links.push(joint(links[segment - 1], base.name + segment, -s * 0.022));
        oval(links[segment], skin, -s * 0.011, 0, 0, 0.017, 0.011, 0.013);
      }
      fingers.push(links);
    }
    const leg = joint(body, side + 'Thigh', s * 0.127, -0.015, 0),
      knee = joint(leg, side + 'Shin', 0, -0.511, 0);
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
    const foot = joint(knee, side + 'Foot', 0, -0.433);
    const toes = joint(foot, side + 'Toes', 0, -0.026, 0.103);
    oval(foot, ink, 0, -0.016, 0.021, 0.087, 0.086, 0.128);
    oval(toes, ink, 0, -0.013, 0.043, 0.084, 0.055, 0.101);
    curve(toes, gold, .004, [-.074,0,.08],[0,.036,.091],[.074,0,.08]);
    oval(toes, 0x241928, 0, -.05, .04, .088, .018, .112);
    limbs.push({ s, clavicle, arm, elbow, hand, fingers, leg, knee, foot, toes, sleeve });
  }
  const weapon = group(limbs[f ? 1 : 0].hand, 0, -.011, .022);
  if (kind === 'staff') {
    taper(weapon, 0x541c18, 0, 0, 0, 0.027, 0.028, 1.68);
    if (look) {
      for (const sign of [-1,1]) {
        curve(weapon,gold,.009,[0,.602,0],[sign*.047,.731,0],[0,.826,0]);
      }
      jewel(weapon,look.stone,0,.902,0,.052);
    }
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
  const cape = joint(ribs, 'Cape', 0.13, 0.159, -0.134);
  if (look ? ['imperial','assassin','celestial'].includes(look.style) : !f) {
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
    if (look) {
      mesh(cape,cloth,look.lining);
    } else decorate(mesh(cape, cloth, 0x74162a), 0);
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
    sash(chest, [[.093,.589,-.174],[.174,.604,-.034],[.19,.599,.087],
      [.178,.524,.167],[.121,.448,.193]], .035,material(red),material(gold));
    jewel(chest,gold,.12,.448,.207,.04).scale.z = .48;
    oval(chest,red,.12,.448,.229,.014,.023,.01);
  }
  for (const s of [-1, 1]) {
    curve(
      chest,
      gold,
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
  const panels = skirt(body, f, look);
  const motion = rigSurfaces(root, [body, spine, ribs], robe, limbs, panels, cape, tail);
  return {
    kind, spine, ribs, neck, motion,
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
  const { f, body, head, tail, panels, limbs, weapon, cape, kind } =
    hero;
  const side = f ? 1 : -1;
  const long = kind === 'spear' || kind === 'staff';
  // Rotate polearms upright and away from the knees as the gait widens.
  const carry = long ? T.MathUtils.smoothstep(speed, 0, 0.43) * (1 - hit) : 0;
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
  hero.motion.simulate(time, speed, jump, wind, pace, seated);
  hero.spine.rotation.set((bow ? 0.39 : 0) + speed * 0.105, side * wind * 0.46, 0.014 * breath);
  hero.ribs.rotation.set(
    (bow ? 0.36 : 0) + 0.105 * speed + 0.12 * hit,
    side * 0.67 * wind + 0.12 * sin(pace) * speed,
    0.047 * speed * cos(pace),
  );
  hero.neck.rotation.set(-0.064 * speed, -hero.spine.rotation.y * 0.5, 0.018 * breath);
  head.rotation.set(
    -0.13 * speed + 0.07 * breath,
    0.07 * sin(1.6 * time) - hero.ribs.rotation.y * 0.57,
    0,
  );
  tail.rotation.set(
    -0.13 * sin(time * 3) + speed * 0.43 + jump * 0.35,
    0.16 * sin(time * 3) - wind * 0.8,
    0,
  );
  cape.rotation.set(
    seated ? 0.78 : 0.085 * sin(time * 3) + 0.38 * speed + 0.35 * jump + 0.24 * hit,
    0.16 * sin(time * 2) - wind * 0.4,
    0.07,
  );
  for (const [i, panel] of panels.entries()) {
    const step = sin(pace) * (i < 3 ? -1 : 1);
    // In meditation each panel fans out around its own seam at the waist.
    panel.rotation.order = seated ? 'YXZ' : 'XYZ';
    // Rear panels trail the legs, front panels lift with the leading thigh.
    const rear = Math.abs(i - 3) <= 1;
    const lift = rear
      ? 0.4 * speed + 0.38 * hit + 0.29 * jump
      : -0.34 * jump - speed * (0.22 + 0.32 * Math.max(0, step));
    panel.rotation.x = seated ? -0.86 : lift - 0.044 - 0.048 * sin(time * 3 + i);
  }
  for (const { s, arm, leg, knee, elbow, clavicle, fingers, hand, foot, toes } of limbs) {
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
    foot.rotation.x = seated ? 0.37 : -0.38 * lift + 0.25 * stride + 0.44 * jump;
    toes.rotation.x = -0.27 * lift;
    clavicle.rotation.z = s * (0.024 * breath + 0.13 * hit + 0.12 * jump);
    hand.rotation.x = -0.08 + 0.09 * stride;
    const grip = s === side && !bow && !seated;
    for (const [index, links] of fingers.entries()) {
      const curl = grip ? 0.68 : 0.28 + 0.07 * breath + 0.25 * hit;
      links[0].rotation.y = s * (index === 4 ? 0.44 : 0.19);
      links[1].rotation.y = -s * curl;
      links[2].rotation.y = -s * curl * 0.73;
    }
    // Carry long shafts ahead of the skirt, with less backswing while running.
    const reach = long && grip ? .32 * (1 - hit) : 0;
    arm.rotation.set(
      (long && grip ? .25 : .63) * stride - reach + (s === side ? -0.13 : 0.075) - (s === side ? hit * 1.24 : hit * 0.41) - jump * 0.46,
      0,
      s * (0.186 + (grip ? 0.37 * carry : 0) + 0.96 * jump + 0.37 * hit),
    );
    elbow.rotation.x =
      bow || seated ? -1.31 : (s === side ? -0.38 : -0.233) - 0.57 * speed - 0.32 * hit;
  }
  if (!seated) {
    for (const {s,leg} of limbs) {
      const front = panels[s > 0 ? 0 : 6];
      // A radius allowance around each thigh keeps the advancing knee under the silk.
      const kneeLimit = leg.rotation.x + 0.19;
      front.rotation.x = Math.min(front.rotation.x, kneeLimit);
    }
  }
  const hand = limbs[f ? 1 : 0].hand;
  // Keep the blade in the local character frame regardless of world heading.
  weapon.quaternion
    .copy(hand.getWorldQuaternion(new T.Quaternion()))
    .invert()
    .multiply(hero.root.getWorldQuaternion(new T.Quaternion()));
  const rest = long ? (-0.96 + 1.34 * carry) * side : -2.23 * side;
  const sweep = side * hit * (phase * 2 * pi - 2.25);
  const angle =
    rest + side * (long ? -0.29 : 0.96) * hit + 0.11 * speed * cos(pace);
  const target = new T.Euler(T.MathUtils.lerp(long ? -0.54 + 0.21 * carry : -0.21, 0.57, hit), sweep, angle, 'YXZ');
  weapon.quaternion.multiply(new T.Quaternion().setFromEuler(target));
  weapon.visible = !seated && !bow;
}

export function createClanRig(clan, options, tex) {
  const design = designs[clan.id];
  const look = design ? {
    ...design, id:clan.id, style:clan.outfitStyle,
    robe:new T.Color(clan.robeColor).getHex(),
    trim:new T.Color(clan.trimColor).getHex(),
    hasHat: options.hasHat ?? clan.hasHat,
  } : null;
  const hero = warrior(Boolean(options.isFemale), options.weapon, look);
  const { root, body, head, limbs, weapon } = hero;
  root.scale.setScalar(0.96);
  // Each rig owns its material instances. Only texture maps come from the world.
  let express;
  const palette = new Map();
  const round = sphere.clone();
  const fabrics = new Set([ink, cream, red, 0x74162a, 0x861428, 0x272437]);
  if (look) {
    fabrics.add(look.robe);
    fabrics.add(look.sash);
    fabrics.add(look.lining);
  }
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
          material.color.setHex(0xfff3ee);
          material.map = tex.faces;
          material.vertexColors = true;
          material.roughness = 0.54;
          material.emissive.setHex(0x351913);
          express = faceExpression(material, hero.f);
          material.metalness = 0;
        } else if (detail !== undefined) {
          material.color.setHex(detail === 2 ? 0xb4acb7 : 0xe0c5c0);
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
          material.roughness = 0.32;
          material.metalness = 0.57;
          if (color === gold) {
            material.map = tex.goldBrushed;
            material.color.setHex(0xffdc94);
            material.emissive.setHex(0x543010);
          }
        } else if (color === skin) {
          material.roughness = 0.67;
          material.emissive.set(0x371815);
        }
        if (look) {
          if (color === gold) {
            material.color.setHex(look.trim);
            material.emissive.copy(material.color).multiplyScalar(.16);
          } else if (color === red || color === 0x249789 || color === 0x65b5ac) {
            material.color.setHex(look.stone);
          } else if (color === ink || color === 0x74162a) {
            material.color.setHex(look.lining);
          }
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
    express(t, pose);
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
    skeleton: hero.motion.skeleton,
    leftArm: limbs[0].arm,
    rightArm: limbs[1].arm,
    weaponGroup: weapon,
    auraRing,
    setPose,
    setRealmColor,
  };
}
