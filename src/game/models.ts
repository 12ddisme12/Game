import * as THREE from 'three';
import type { ProceduralTexturePack } from './textures.ts';
import type { OutfitStyle, PlayerPose, WeaponType } from '../shared/lore.ts';

export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  head: THREE.Group;
  auraRing: THREE.Mesh;
  weaponGroup: THREE.Group;
  setPose: (pose: PlayerPose, t: number, speed: number) => void;
  setRealmColor: (hex: string, visible: boolean) => void;
}

/** Builds a curved tapered wuxia diamond-section sword blade using ExtrudeGeometry */
function createSwordBladeGeo(length: number, width: number, thickness: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(width * 0.52, length * 0.06);
  s.lineTo(width * 0.42, length * 0.78);
  s.lineTo(0, length);
  s.lineTo(-width * 0.42, length * 0.78);
  s.lineTo(-width * 0.52, length * 0.06);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.65,
    bevelSize: width * 0.08,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -thickness * 0.5);
  return geo;
}

/** Builds a curved silk hanging robe panel with swallowtail hem */
function createRobePanelGeo(topW: number, botW: number, height: number, curveZ: number): THREE.BufferGeometry {
  const segX = 4;
  const segY = 8;
  const geo = new THREE.PlaneGeometry(1, height, segX, segY);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i); // -0.5 .. 0.5
    const y = pos.getY(i); // -h/2 .. h/2
    const v = THREE.MathUtils.clamp(0.5 - y / height, 0, 1); // 0 top .. 1 bottom
    const w = THREE.MathUtils.lerp(topW, botW, Math.pow(Math.max(0, v), 0.85));
    const flare = v * v * curveZ;
    const swallow = (Math.abs(u) * 2) * v * 0.08;
    const pleat = Math.sin(u * Math.PI * 3.0) * 0.025 * v;
    pos.setX(i, u * w);
    pos.setY(i, y - swallow);
    pos.setZ(i, flare + pleat);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createMartialArtistRig(
  options: {
    robeColor: string;
    trimColor: string;
    weapon: WeaponType;
    outfitStyle?: OutfitStyle;
    isMonk?: boolean;
    hasHat?: boolean;
    isFemale?: boolean;
    isHero?: boolean;
    isBoss?: boolean;
    role?: 'master' | 'enemy';
  },
  tex: ProceduralTexturePack,
): CharacterRig {
  const root = new THREE.Group();
  const fem = Boolean(options.isFemale);
  const boss = Boolean(options.isBoss);
  const hero = Boolean(options.isHero);
  const style: OutfitStyle = options.outfitStyle ?? (options.isMonk ? 'monk' : 'imperial');
  const isMonk = style === 'monk' || Boolean(options.isMonk);
  const showHat = Boolean(options.hasHat);

  // Soft contact shadow grounded at y=0.02
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.75),
    new THREE.MeshBasicMaterial({
      map: tex.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  // Dual-layer Bagua rune cultivation aura ring (bottom-grounded)
  const auraMat = new THREE.MeshBasicMaterial({
    map: tex.auraRune,
    color: new THREE.Color('#f0c869'),
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraRing = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 2.35), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.05;
  root.add(auraRing);

  const innerRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#f0c869'),
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const innerRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.7, 36), innerRingMat);
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.06;
  root.add(innerRing);

  const body = new THREE.Group();
  root.add(body);

  // Luxurious PBR materials with rich silk sheen, brushed gold, jade, and specular steel
  const baseRobeCol = new THREE.Color(options.robeColor);
  const accentCol = new THREE.Color(options.trimColor);
  const robeMat = new THREE.MeshPhysicalMaterial({
    map: tex.silkPattern,
    color: baseRobeCol,
    roughness: 0.48,
    metalness: 0.1,
    sheen: 1.0,
    sheenRoughness: 0.34,
    sheenColor: accentCol.clone().lerp(new THREE.Color('#ffffff'), 0.5),
    side: THREE.DoubleSide,
  });
  const innerRobeMat = new THREE.MeshPhysicalMaterial({
    map: tex.silkPattern,
    color: fem ? '#faf6f0' : '#ece7dc',
    roughness: 0.56,
    metalness: 0.04,
    sheen: 0.85,
    sheenColor: new THREE.Color('#fff7e8'),
    side: THREE.DoubleSide,
  });
  const ribbonMat = new THREE.MeshPhysicalMaterial({
    color: accentCol.clone().lerp(baseRobeCol, 0.35).lerp(new THREE.Color('#ffffff'), 0.25),
    emissive: accentCol.clone().multiplyScalar(0.18),
    roughness: 0.38,
    metalness: 0.14,
    sheen: 1.0,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });
  const trimMat = new THREE.MeshPhysicalMaterial({
    map: tex.goldBrushed,
    color: accentCol.clone().lerp(new THREE.Color('#ffd87a'), 0.35),
    roughness: 0.2,
    metalness: 0.88,
    clearcoat: 0.7,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: '#f0d6be',
    roughness: 0.54,
    metalness: 0.02,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex.faceMap,
    roughness: 0.52,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: boss ? '#26141a' : style === 'celestial' ? '#d9e1f2' : '#12151f',
    roughness: 0.38,
    metalness: 0.18,
    clearcoat: 0.45,
    clearcoatRoughness: 0.35,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: '#1e1b22',
    roughness: 0.42,
    metalness: 0.24,
  });
  const jadeMat = new THREE.MeshPhysicalMaterial({
    color: boss ? '#d93848' : '#3ed4b2',
    roughness: 0.15,
    metalness: 0.08,
    clearcoat: 1.0,
    emissive: boss ? '#7a121c' : '#145c4c',
    emissiveIntensity: 0.42,
  });

  // Sculpted boots / calves / armored greaves (differentiated by outfit style)
  const bootPts = [
    new THREE.Vector2(0.06, 0.0),
    new THREE.Vector2(0.075, 0.08),
    new THREE.Vector2(0.065, 0.18),
    new THREE.Vector2(style === 'warrior' ? 0.095 : 0.082, 0.36),
    new THREE.Vector2(style === 'warrior' ? 0.088 : 0.072, 0.48),
  ];
  const legGeo = new THREE.LatheGeometry(bootPts, 12);
  const thighGeo = new THREE.CylinderGeometry(0.092, 0.08, 0.48, 12);
  const pantsMat = new THREE.MeshStandardMaterial({
    color: style === 'monk' ? '#5e4b3a' : baseRobeCol.clone().multiplyScalar(0.55),
    roughness: 0.72,
    metalness: 0.08,
  });
  const hips: THREE.Group[] = [];
  for (const sx of [-0.115, 0.115]) {
    const hip = new THREE.Group();
    hip.position.set(sx, 0.9, 0);
    hips.push(hip);
    body.add(hip);
    const leg = new THREE.Mesh(legGeo, style === 'warrior' ? trimMat : bootMat);
    leg.position.set(0, -0.9, 0.01);
    leg.castShadow = true;
    hip.add(leg);
    if (style === 'warrior' || style === 'assassin' || style === 'monk') {
      const thigh = new THREE.Mesh(thighGeo, pantsMat);
      thigh.position.set(0, -0.22, 0);
      thigh.castShadow = true;
      hip.add(thigh);
    }
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), bootMat);
    toe.scale.set(0.95, 0.62, 1.55);
    toe.position.set(0, -0.855, 0.085);
    hip.add(toe);
    if (style === 'warrior' || style === 'imperial') {
      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(style === 'warrior' ? 0.07 : 0.055, 8, 8), trimMat);
      kneeCap.scale.set(1.0, 1.15, 0.6);
      kneeCap.position.set(0, -0.48, 0.07);
      hip.add(kneeCap);
    }
  }

  // DISTINCT LOWER GARMENT SILHOUETTES
  const underPts =
    style === 'warrior'
      ? [
          // Short armored battle skirt / hip base only — legs fully visible!
          new THREE.Vector2(0.28, 0.64),
          new THREE.Vector2(0.24, 0.78),
          new THREE.Vector2(fem ? 0.18 : 0.2, 0.98),
        ]
      : style === 'assassin'
        ? [
            // Sleek mid-thigh split stealth coat
            new THREE.Vector2(0.28, 0.34),
            new THREE.Vector2(0.24, 0.56),
            new THREE.Vector2(fem ? 0.17 : 0.19, 0.98),
          ]
        : style === 'celestial'
          ? [
              // Wide blooming lotus-petal maxi skirt
              new THREE.Vector2(0.49, 0.08),
              new THREE.Vector2(0.42, 0.28),
              new THREE.Vector2(0.28, 0.64),
              new THREE.Vector2(0.17, 0.98),
            ]
          : style === 'monk'
            ? [
                // Relaxed straight wrapped monk lower robe
                new THREE.Vector2(0.32, 0.14),
                new THREE.Vector2(0.28, 0.42),
                new THREE.Vector2(0.23, 0.74),
                new THREE.Vector2(0.2, 0.98),
              ]
            : [
                // Imperial / Scholar / Alchemist full hanfu pleated underskirt
                new THREE.Vector2(fem ? 0.42 : 0.37, 0.09),
                new THREE.Vector2(fem ? 0.36 : 0.31, 0.32),
                new THREE.Vector2(fem ? 0.25 : 0.24, 0.68),
                new THREE.Vector2(fem ? 0.17 : 0.195, 0.98),
              ];
  const underSkirt = new THREE.Mesh(new THREE.LatheGeometry(underPts, 24), style === 'warrior' ? robeMat : innerRobeMat);
  underSkirt.castShadow = true;
  underSkirt.receiveShadow = true;
  body.add(underSkirt);

  // Split panels vary strongly by outfit archetype
  let frontPanelL: THREE.Mesh;
  let frontPanelR: THREE.Mesh;

  if (style === 'warrior') {
    // Layered metallic lamellar hip tassets (giáp hông) — unmistakably martial armor!
    const tassetGeo = new THREE.BoxGeometry(0.19, 0.38, 0.042);
    frontPanelL = new THREE.Mesh(tassetGeo, trimMat);
    frontPanelL.position.set(-0.14, 0.76, 0.17);
    frontPanelL.rotation.set(-0.18, -0.25, 0.14);
    frontPanelL.castShadow = true;
    body.add(frontPanelL);
    frontPanelR = new THREE.Mesh(tassetGeo, trimMat);
    frontPanelR.position.set(0.14, 0.76, 0.17);
    frontPanelR.rotation.set(-0.18, 0.25, -0.14);
    frontPanelR.castShadow = true;
    body.add(frontPanelR);
    for (const dir of [-1, 1]) {
      const sideTasset = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.26), robeMat);
      sideTasset.position.set(dir * 0.23, 0.76, 0);
      sideTasset.rotation.z = dir * -0.18;
      body.add(sideTasset);
      const tRim = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.08, 0.27), trimMat);
      tRim.position.set(dir * 0.25, 0.62, 0);
      body.add(tRim);
    }
  } else if (style === 'celestial') {
    // Double-tiered flaring lotus petal silk skirt
    const petalTierPts = [
      new THREE.Vector2(0.54, 0.36),
      new THREE.Vector2(0.36, 0.62),
      new THREE.Vector2(0.2, 0.96),
    ];
    const outerTier = new THREE.Mesh(new THREE.LatheGeometry(petalTierPts, 10), robeMat);
    outerTier.castShadow = true;
    body.add(outerTier);
    const petalRim = new THREE.Mesh(new THREE.TorusGeometry(0.535, 0.015, 8, 28), trimMat);
    petalRim.rotation.x = Math.PI / 2;
    petalRim.position.y = 0.36;
    body.add(petalRim);

    const fpGeo = createRobePanelGeo(0.2, 0.38, 0.88, 0.22);
    frontPanelL = new THREE.Mesh(fpGeo, ribbonMat);
    frontPanelL.position.set(-0.12, 0.56, 0.24);
    frontPanelL.rotation.set(0, -0.25, 0.1);
    body.add(frontPanelL);
    frontPanelR = new THREE.Mesh(fpGeo, ribbonMat);
    frontPanelR.position.set(0.12, 0.56, 0.24);
    frontPanelR.rotation.set(0, 0.25, -0.1);
    body.add(frontPanelR);
  } else if (style === 'assassin') {
    // Sharp tapered stealth coat flaps (mid-thigh)
    const flapGeo = createRobePanelGeo(0.16, 0.24, 0.62, 0.08);
    frontPanelL = new THREE.Mesh(flapGeo, robeMat);
    frontPanelL.position.set(-0.11, 0.66, 0.18);
    frontPanelL.rotation.set(0, -0.15, 0.05);
    body.add(frontPanelL);
    frontPanelR = new THREE.Mesh(flapGeo, robeMat);
    frontPanelR.position.set(0.11, 0.66, 0.18);
    frontPanelR.rotation.set(0, 0.15, -0.05);
    body.add(frontPanelR);
    // Red assassin hip trim straps
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.52, 0.025), trimMat);
    strap.position.set(0.19, 0.72, 0.12);
    strap.rotation.z = -0.12;
    body.add(strap);
  } else if (style === 'monk') {
    // Simple draped kasaya wrap panels (no ornate flared armor)
    const fpGeo = createRobePanelGeo(0.24, 0.28, 0.76, 0.06);
    frontPanelL = new THREE.Mesh(fpGeo, robeMat);
    frontPanelL.position.set(-0.08, 0.58, 0.2);
    frontPanelL.rotation.y = -0.12;
    body.add(frontPanelL);
    frontPanelR = new THREE.Mesh(fpGeo, innerRobeMat);
    frontPanelR.position.set(0.1, 0.58, 0.19);
    frontPanelR.rotation.y = 0.14;
    body.add(frontPanelR);
  } else {
    // Imperial / Scholar / Alchemist 4-panel flowing hanfu coat
    const frontPanelGeo = createRobePanelGeo(style === 'imperial' ? 0.25 : 0.22, style === 'scholar' ? 0.42 : 0.36, 0.86, 0.13);
    frontPanelL = new THREE.Mesh(frontPanelGeo, robeMat);
    frontPanelL.position.set(-0.11, 0.56, 0.21);
    frontPanelL.rotation.set(0, -0.22, 0.06);
    frontPanelL.castShadow = true;
    body.add(frontPanelL);
    frontPanelR = new THREE.Mesh(frontPanelGeo, robeMat);
    frontPanelR.position.set(0.11, 0.56, 0.21);
    frontPanelR.rotation.set(0, 0.22, -0.06);
    frontPanelR.castShadow = true;
    body.add(frontPanelR);

    const sidePanelGeo = createRobePanelGeo(0.26, style === 'alchemist' ? 0.52 : 0.44, 0.88, 0.16);
    const sidePanelL = new THREE.Mesh(sidePanelGeo, robeMat);
    sidePanelL.position.set(-0.23, 0.56, 0);
    sidePanelL.rotation.set(0, -Math.PI * 0.5, 0.08);
    sidePanelL.castShadow = true;
    body.add(sidePanelL);
    const sidePanelR = new THREE.Mesh(sidePanelGeo, robeMat);
    sidePanelR.position.set(0.23, 0.56, 0);
    sidePanelR.rotation.set(0, Math.PI * 0.5, -0.08);
    sidePanelR.castShadow = true;
    body.add(sidePanelR);
  }

  // Golden embroidered hem ring for long-skirt outfits only
  if (style !== 'warrior' && style !== 'assassin' && style !== 'monk') {
    const hemR = style === 'celestial' ? 0.48 : fem ? 0.41 : 0.365;
    const hemRing = new THREE.Mesh(new THREE.TorusGeometry(hemR, 0.016, 8, 28), trimMat);
    hemRing.rotation.x = Math.PI / 2;
    hemRing.position.y = 0.1;
    body.add(hemRing);
  }

  // Sculpted hourglass/V-taper upper torso (LatheGeometry)
  const torsoPts = fem
    ? [
        new THREE.Vector2(0.17, 0.96),
        new THREE.Vector2(0.155, 1.08),
        new THREE.Vector2(0.205, 1.24),
        new THREE.Vector2(0.225, 1.38),
        new THREE.Vector2(0.195, 1.52),
        new THREE.Vector2(0.095, 1.58),
      ]
    : [
        new THREE.Vector2(0.195, 0.96),
        new THREE.Vector2(0.185, 1.08),
        new THREE.Vector2(style === 'warrior' ? 0.255 : 0.235, 1.25),
        new THREE.Vector2(style === 'warrior' ? 0.295 : 0.268, 1.42),
        new THREE.Vector2(0.235, 1.54),
        new THREE.Vector2(0.105, 1.6),
      ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 20), robeMat);
  torso.scale.set(1.06, 1, 0.84);
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // DISTINCT CHEST / UPPER SILHOUETTE DETAILS
  if (style === 'warrior') {
    // Sculpted bronze/gold cuirass chest armor plate + glowing heart-mirror boss
    const cuirass = new THREE.Mesh(
      new THREE.CylinderGeometry(fem ? 0.215 : 0.26, fem ? 0.17 : 0.21, 0.36, 12, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
      trimMat,
    );
    cuirass.position.set(0, 1.3, 0.04);
    cuirass.castShadow = true;
    body.add(cuirass);
    const chestMirror = new THREE.Mesh(new THREE.CircleGeometry(0.095, 16), jadeMat);
    chestMirror.position.set(0, 1.34, fem ? 0.25 : 0.29);
    body.add(chestMirror);
  } else if (style === 'monk') {
    // Diagonal saffron-gold kasaya wrap (Cà sa) across left shoulder to right hip + big 18-bead rosary
    const kasaya = new THREE.Mesh(
      new THREE.TorusGeometry(0.235, 0.068, 8, 22),
      new THREE.MeshStandardMaterial({ color: '#c87e28', roughness: 0.65, metalness: 0.08 }),
    );
    kasaya.position.set(0, 1.27, 0.01);
    kasaya.rotation.set(0.32, 0.2, 0.72);
    body.add(kasaya);
    const rosary = new THREE.Group();
    const beadGeo = new THREE.SphereGeometry(0.036, 8, 8);
    const beadMat = new THREE.MeshStandardMaterial({ color: '#5d3418', roughness: 0.35, metalness: 0.22 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const b = new THREE.Mesh(beadGeo, beadMat);
      b.position.set(Math.cos(a) * 0.175, Math.sin(a) * 0.21, 0.06 + Math.sin(a) * -0.05);
      rosary.add(b);
    }
    rosary.position.set(0, 1.34, 0.09);
    rosary.rotation.x = -0.35;
    body.add(rosary);
  } else if (style === 'celestial') {
    // Delicate gossamer cloud-collar shawl (Vân Kiên) draped over shoulders
    const shawl = new THREE.Mesh(
      new THREE.TorusGeometry(0.235, 0.052, 8, 12),
      ribbonMat,
    );
    shawl.rotation.x = Math.PI / 2 - 0.15;
    shawl.scale.set(1.22, 0.9, 0.55);
    shawl.position.set(0, 1.49, 0.02);
    body.add(shawl);
  } else if (style === 'assassin') {
    // High dark standing stealth collar + cross-chest throwing-blade strap
    const highCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.17, 0.18, 14, 1, true),
      robeMat,
    );
    highCollar.position.set(0, 1.56, 0.0);
    body.add(highCollar);
    const bandolier = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.56, 0.028), trimMat);
    bandolier.position.set(0, 1.28, 0.2);
    bandolier.rotation.z = -0.62;
    body.add(bandolier);
  } else if (style === 'alchemist') {
    // Layered mystic shoulder mantle + glowing medicine bead necklace
    const mantle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.36, 0.28, 14, 1, true),
      new THREE.MeshPhysicalMaterial({ color: baseRobeCol.clone().multiplyScalar(0.8), roughness: 0.55, sheen: 1, side: THREE.DoubleSide }),
    );
    mantle.position.set(0, 1.44, 0);
    body.add(mantle);
    const collarRim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.024, 8, 18), trimMat);
    collarRim.rotation.x = Math.PI / 2;
    collarRim.position.set(0, 1.57, 0);
    body.add(collarRim);
  } else {
    // Imperial / Scholar crossed-collar (Giao Lĩnh) lapels
    const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.36, 0.03), innerRobeMat);
    lapelL.position.set(-0.075, 1.42, 0.175);
    lapelL.rotation.set(-0.18, 0.22, -0.46);
    body.add(lapelL);
    const lapelR = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.36, 0.03), innerRobeMat);
    lapelR.position.set(0.075, 1.42, 0.182);
    lapelR.rotation.set(-0.18, -0.22, 0.46);
    body.add(lapelR);
    const lapelGold = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.37, 0.036), trimMat);
    lapelGold.position.set(-0.055, 1.41, 0.192);
    lapelGold.rotation.set(-0.18, 0.22, -0.46);
    body.add(lapelGold);
    const lapelGoldR = lapelGold.clone();
    lapelGoldR.position.x = 0.055;
    lapelGoldR.rotation.set(-0.18, -0.22, 0.46);
    body.add(lapelGoldR);
  }

  // Ornate sculpted waist belt + outfit-specific hip prop (fan / poison gourd / jade disc)
  const beltPts = [
    new THREE.Vector2(fem ? 0.188 : 0.21, 0.89),
    new THREE.Vector2(fem ? 0.174 : 0.198, 0.99),
    new THREE.Vector2(fem ? 0.186 : 0.208, 1.07),
  ];
  const belt = new THREE.Mesh(
    new THREE.LatheGeometry(beltPts, 20),
    style === 'monk' ? new THREE.MeshStandardMaterial({ color: '#c8a96b', roughness: 0.8 }) : trimMat,
  );
  belt.scale.set(1.06, 1, 0.86);
  belt.castShadow = true;
  body.add(belt);

  if (style !== 'monk') {
    const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), jadeMat);
    buckle.scale.set(1.15, 0.85, 0.5);
    buckle.position.set(0, 0.99, fem ? 0.175 : 0.195);
    body.add(buckle);
  }

  if (style === 'alchemist') {
    // Signature glowing jade poison/medicine gourd (Hồ Lô) on hip
    const gourd = new THREE.Group();
    const gBot = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), jadeMat);
    const gTop = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), jadeMat);
    gTop.position.y = 0.12;
    const gBand = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.012, 6, 12), trimMat);
    gBand.rotation.x = Math.PI / 2;
    gBand.position.y = 0.072;
    gourd.add(gBot, gTop, gBand);
    gourd.position.set(-0.22, 0.85, 0.15);
    body.add(gourd);
  } else if (style === 'scholar') {
    // Signature jade scroll tube / folding fan tucked into waist belt
    const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.42, 10), trimMat);
    scroll.position.set(-0.21, 0.9, 0.14);
    scroll.rotation.set(0.35, 0, -0.58);
    body.add(scroll);
  } else if (style !== 'warrior' && style !== 'monk') {
    const jadeDisc = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.018, 8, 18), jadeMat);
    jadeDisc.position.set(-0.145, 0.84, 0.19);
    body.add(jadeDisc);
    const tasselCord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.022, 0.2, 8), new THREE.MeshStandardMaterial({ color: '#d12e2e', roughness: 0.6 }));
    tasselCord.position.set(-0.145, 0.71, 0.19);
    body.add(tasselCord);
  }

  if (style !== 'warrior' && style !== 'assassin' && style !== 'monk') {
    const frontSash = new THREE.Mesh(createRobePanelGeo(0.09, 0.14, 0.68, 0.11), style === 'celestial' ? ribbonMat : trimMat);
    frontSash.position.set(0, 0.62, 0.23);
    body.add(frontSash);
  }

  // DISTINCT SHOULDER PAULDRONS
  if (style === 'imperial' || style === 'warrior' || boss) {
    for (const dir of [-1, 1]) {
      const pScale = boss ? 1.48 : style === 'warrior' ? 1.24 : fem ? 0.84 : 1.12;
      const pauldron = new THREE.Mesh(
        new THREE.SphereGeometry(0.155 * pScale, 14, 10, 0, Math.PI * 1.4, 0, Math.PI * 0.62),
        trimMat,
      );
      pauldron.position.set(dir * (fem ? 0.24 : 0.295), 1.48, 0);
      pauldron.rotation.z = dir * -0.45;
      pauldron.rotation.y = dir * 0.3;
      pauldron.castShadow = true;
      body.add(pauldron);

      if (boss || style === 'warrior') {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(boss ? 0.06 : 0.04, boss ? 0.42 : 0.24, 6), trimMat);
        horn.position.set(dir * (boss ? 0.39 : 0.36), boss ? 1.66 : 1.58, -0.02);
        horn.rotation.z = dir * -0.72;
        body.add(horn);
      }
    }
  } else if (style === 'assassin') {
    // Asymmetric single shadow shoulder guard on left side only!
    const pauldron = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI * 1.3, 0, Math.PI * 0.58),
      trimMat,
    );
    pauldron.position.set(-0.27, 1.48, 0);
    pauldron.rotation.z = 0.42;
    body.add(pauldron);
  }

  // Dynamic billowing hero cloak (varies strongly by style; hidden on monk)
  const capeGeo = new THREE.PlaneGeometry(style === 'warrior' ? 0.68 : 0.92, style === 'warrior' ? 1.02 : 1.42, 8, 12);
  const capeBase = new Float32Array((capeGeo.attributes.position as THREE.BufferAttribute).array);
  const capeHalfH = style === 'warrior' ? 0.51 : 0.71;
  const capeFullH = style === 'warrior' ? 1.02 : 1.42;
  for (let i = 0; i < capeBase.length; i += 3) {
    const bx = capeBase[i];
    const by = capeBase[i + 1];
    const drop = THREE.MathUtils.clamp((capeHalfH - by) / capeFullH, 0, 1);
    const widthScale = THREE.MathUtils.lerp(0.62, style === 'assassin' ? 1.32 : 1.24, drop);
    capeBase[i] = bx * widthScale;
    // Deep dramatic twin-tail split on assassin cloak
    if (style === 'assassin' && drop > 0.35) {
      capeBase[i + 1] = by + (1 - Math.abs(bx) / 0.46) * (drop - 0.35) * 0.85;
    } else if (drop > 0.6) {
      capeBase[i + 1] = by + (1 - Math.abs(bx) / 0.46) * (drop - 0.6) * 0.38;
    }
  }
  capeGeo.attributes.position.array.set(capeBase);
  capeGeo.computeVertexNormals();
  const capeMat = new THREE.MeshPhysicalMaterial({
    map: tex.silkPattern,
    color: boss ? '#2c0d14' : style === 'warrior' ? accentCol.clone().lerp(new THREE.Color('#8c1b1b'), 0.45) : baseRobeCol.clone().lerp(accentCol, 0.28),
    roughness: 0.45,
    metalness: 0.14,
    sheen: 1.0,
    sheenRoughness: 0.32,
    sheenColor: accentCol,
    side: THREE.DoubleSide,
  });
  const cape = new THREE.Mesh(capeGeo, capeMat);
  cape.position.set(0, style === 'warrior' ? 1.04 : 0.85, -0.2);
  cape.visible = style !== 'monk';
  cape.castShadow = true;
  body.add(cape);

  // Twin graceful floating celestial silk ribbons (prominent on celestial/imperial/scholar/hero)
  const ribbonCurves: THREE.Mesh[] = [];
  if (style === 'celestial' || style === 'imperial' || style === 'alchemist' || (hero && style !== 'warrior' && style !== 'assassin' && style !== 'monk')) {
    for (const dir of [-1, 1]) {
      const span = style === 'celestial' ? 1.25 : 1.0;
      const rCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(dir * 0.18, 1.48, 0.08),
        new THREE.Vector3(dir * 0.52 * span, 1.66, -0.18),
        new THREE.Vector3(dir * 0.68 * span, 1.18, -0.45),
        new THREE.Vector3(dir * 0.46 * span, 0.56, -0.62),
        new THREE.Vector3(dir * 0.62 * span, 0.14, -0.88),
      ]);
      const rMesh = new THREE.Mesh(new THREE.TubeGeometry(rCurve, 18, style === 'celestial' ? 0.044 : 0.036, 5, false), ribbonMat);
      rMesh.scale.set(1.3, 1, 0.35);
      body.add(rMesh);
      ribbonCurves.push(rMesh);
    }
  }

  // Orbiting spirit artifacts matching weapon type (Phi Kiếm / Lệnh Bài / Phật Châu Hộ Thân)
  const spiritSwords: THREE.Group[] = [];
  if (hero || boss) {
    const miniGeo = createSwordBladeGeo(0.76, 0.068, 0.016);
    const qiBladeMat = new THREE.MeshBasicMaterial({
      color: boss ? '#ff5544' : accentCol.clone().lerp(new THREE.Color('#fff1bd'), 0.4),
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const count = boss ? 4 : options.weapon === 'beads' ? 6 : 2;
    for (let i = 0; i < count; i++) {
      const sg = new THREE.Group();
      if (options.weapon === 'sword') {
        const sb = new THREE.Mesh(miniGeo, qiBladeMat);
        sb.position.y = -0.35;
        const g = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.04), trimMat);
        g.position.y = -0.32;
        sg.add(sb, g);
      } else if (options.weapon === 'beads') {
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), qiBladeMat);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 6, 14), trimMat);
        sg.add(orb, ring);
      } else {
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), qiBladeMat);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.016, 6, 16), trimMat);
        ring.rotation.x = Math.PI / 2;
        sg.add(gem, ring);
      }
      body.add(sg);
      spiritSwords.push(sg);
    }
  }

  // Arms — wide draped sleeves for Scholar/Celestial/Imperial/Alchemist, fitted armored bracers for Warrior/Assassin/Monk
  const hasWideSleeve = style === 'scholar' || style === 'celestial' || style === 'imperial' || style === 'alchemist';
  const buildArm = (dir: number) => {
    const arm = new THREE.Group();
    arm.position.set(dir * (fem ? 0.24 : 0.29), 1.44, 0);
    const upperGeo = new THREE.CylinderGeometry(0.062, style === 'warrior' ? 0.072 : 0.088, 0.32, 12);
    const upper = new THREE.Mesh(upperGeo, robeMat);
    upper.position.set(dir * 0.04, -0.14, 0);
    upper.rotation.z = dir * 0.16;
    upper.castShadow = true;
    arm.add(upper);

    if (hasWideSleeve) {
      const drapeGeo = createRobePanelGeo(0.14, style === 'scholar' ? 0.34 : 0.26, style === 'scholar' ? 0.56 : 0.46, 0.08);
      const drape = new THREE.Mesh(drapeGeo, robeMat);
      drape.position.set(dir * 0.11, -0.36, 0.02);
      drape.rotation.z = dir * 0.24;
      drape.rotation.y = dir * 0.3;
      arm.add(drape);
    }

    const bracer = new THREE.Mesh(
      new THREE.CylinderGeometry(style === 'warrior' ? 0.064 : 0.056, style === 'warrior' ? 0.074 : 0.064, style === 'warrior' ? 0.28 : 0.2, 10),
      style === 'monk' ? pantsMat : trimMat,
    );
    bracer.position.set(dir * 0.1, -0.38, 0.04);
    bracer.rotation.z = dir * 0.18;
    arm.add(bracer);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), skinMat);
    hand.scale.set(0.85, 1.25, 0.72);
    hand.position.set(dir * 0.125, -0.52, 0.05);
    arm.add(hand);
    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  body.add(leftArm, rightArm);

  // Detailed legendary weapon + glowing Sword Qi aura + back scabbard
  const weaponGroup = new THREE.Group();
  const steelMat = new THREE.MeshPhysicalMaterial({
    color: '#eef6ff',
    metalness: 0.96,
    roughness: 0.12,
    clearcoat: 1.0,
  });
  const qiGlowMat = new THREE.MeshBasicMaterial({
    color: accentCol,
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: tex.darkWood,
    bumpMap: tex.woodBump,
    bumpScale: 0.02,
    roughness: 0.56,
    metalness: 0.12,
  });

  if (options.weapon === 'sword') {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.3, 10), woodMat);
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.044, 0), jadeMat);
    pommel.position.y = -0.17;
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.028, 0.24, 8), new THREE.MeshStandardMaterial({ color: '#d4332a', roughness: 0.6 }));
    tassel.position.y = -0.32;
    // Winged dragon crossguard
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.052, 0.075), trimMat);
    guard.position.y = 0.15;
    for (const gd of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 5), trimMat);
      wing.position.set(gd * 0.16, 0.18, 0);
      wing.rotation.z = gd * -0.95;
      guard.add(wing);
    }
    const blade = new THREE.Mesh(createSwordBladeGeo(1.48, 0.088, 0.02), steelMat);
    blade.position.y = 0.16;
    blade.castShadow = true;
    const qiBlade = new THREE.Mesh(createSwordBladeGeo(1.58, 0.145, 0.038), qiGlowMat);
    qiBlade.position.y = 0.15;
    weaponGroup.add(hilt, pommel, tassel, guard, blade, qiBlade);
    weaponGroup.position.set(0.12, -0.48, 0.09);
    weaponGroup.rotation.x = Math.PI * 0.42;
    rightArm.add(weaponGroup);

    // Ornate lacquered scabbard worn diagonally across hero back
    const scabbard = new THREE.Group();
    const sheath = new THREE.Mesh(new THREE.BoxGeometry(0.085, 1.38, 0.042), new THREE.MeshStandardMaterial({ color: '#1b1d28', roughness: 0.35, metalness: 0.35 }));
    const sTop = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.16, 0.052), trimMat);
    sTop.position.y = 0.62;
    const sBot = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.18, 0.048), trimMat);
    sBot.position.y = -0.62;
    scabbard.add(sheath, sTop, sBot);
    scabbard.position.set(-0.04, 1.18, -0.25);
    scabbard.rotation.z = 0.62;
    body.add(scabbard);
  } else if (options.weapon === 'spear') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 2.52, 10), woodMat);
    shaft.position.y = 0.5;
    const collarRing = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.14, 10), trimMat);
    collarRing.position.y = 1.66;
    const tip = new THREE.Mesh(createSwordBladeGeo(0.56, 0.15, 0.026), steelMat);
    tip.position.y = 1.72;
    const qiTip = new THREE.Mesh(createSwordBladeGeo(0.68, 0.22, 0.045), qiGlowMat);
    qiTip.position.y = 1.7;
    const tassel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.015, 0.3, 8),
      new THREE.MeshStandardMaterial({ color: '#e0352b', emissive: '#6e1410', emissiveIntensity: 0.3, roughness: 0.6 }),
    );
    tassel.position.y = 1.52;
    weaponGroup.add(shaft, collarRing, tip, qiTip, tassel);
    weaponGroup.position.set(0.12, -0.34, 0.04);
    weaponGroup.rotation.x = 0.22;
    rightArm.add(weaponGroup);
  } else if (options.weapon === 'staff') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 2.08, 10), trimMat);
    pole.position.y = 0.26;
    const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), jadeMat);
    cap.position.y = 1.32;
    const dharma = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 20), trimMat);
    dharma.position.y = 1.32;
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), qiGlowMat);
    halo.position.y = 1.32;
    weaponGroup.add(pole, cap, dharma, halo);
    weaponGroup.position.set(0.12, -0.22, 0.1);
    weaponGroup.rotation.x = 0.18;
    rightArm.add(weaponGroup);
  } else {
    // Glowing prayer-bead bracelet held in right hand + chest rosary
    const beads = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.028, 10, 18),
      new THREE.MeshStandardMaterial({ color: '#784a28', roughness: 0.4, metalness: 0.24 }),
    );
    beads.rotation.x = Math.PI / 2 - 0.5;
    beads.position.set(0, 1.48, 0.09);
    body.add(beads);

    const handRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 16), trimMat);
    const handAura = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), qiGlowMat);
    weaponGroup.add(handRing, handAura);
    weaponGroup.position.set(0.12, -0.52, 0.09);
    rightArm.add(weaponGroup);
  }

  // Sculpted neck + tapered oval jaw head (LatheGeometry — no bowling ball sphere!)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.08, 0.14, 12), skinMat);
  neck.position.set(0, 1.56, 0);
  body.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 1.76, 0);
  const headPts = [
    new THREE.Vector2(0.01, -0.175),
    new THREE.Vector2(0.075, -0.155),
    new THREE.Vector2(0.135, -0.09),
    new THREE.Vector2(0.168, 0.0),
    new THREE.Vector2(0.178, 0.09),
    new THREE.Vector2(0.155, 0.17),
    new THREE.Vector2(0.08, 0.21),
    new THREE.Vector2(0.005, 0.22),
  ];
  const skull = new THREE.Mesh(new THREE.LatheGeometry(headPts, 20), skinMat);
  skull.scale.set(0.95, 1.0, 1.02);
  skull.castShadow = true;
  head.add(skull);

  // Curved face plate mapped cleanly to 512×512 painted wuxia phoenix-eyes texture
  const faceGeo = new THREE.SphereGeometry(0.176, 18, 14, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.28, Math.PI * 0.48);
  const faceOverlay = new THREE.Mesh(faceGeo, faceMat);
  faceOverlay.scale.set(0.94, 0.98, 1.03);
  faceOverlay.position.y = 0.005;
  head.add(faceOverlay);

  // Sculpted stealth face-mask scarf for Assassin outfit
  if (style === 'assassin') {
    const mask = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.142, 0.12, 16, 1, false, -Math.PI * 0.55, Math.PI * 1.1),
      new THREE.MeshStandardMaterial({ color: '#14171f', roughness: 0.78 }),
    );
    mask.position.set(0, -0.065, 0.032);
    head.add(mask);
  }

  let hairRibbon: THREE.Group | null = null;
  if (!isMonk) {
    // Rich layered hair cap + swept forehead bangs + twin cheek-framing side locks
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.192, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
    );
    hairCap.scale.set(0.98, 1.02, 1.06);
    hairCap.position.y = 0.025;
    head.add(hairCap);

    // Swept side temple bangs & long face-framing locks
    for (const dir of [-1, 1]) {
      const sideLock = new THREE.CatmullRomCurve3([
        new THREE.Vector3(dir * 0.13, 0.12, 0.11),
        new THREE.Vector3(dir * 0.165, -0.02, 0.11),
        new THREE.Vector3(dir * 0.155, -0.19, 0.06),
        new THREE.Vector3(dir * 0.18, -0.34, 0.02),
      ]);
      const lockMesh = new THREE.Mesh(new THREE.TubeGeometry(sideLock, 10, fem ? 0.032 : 0.026, 6, false), hairMat);
      lockMesh.scale.set(0.85, 1, 0.6);
      head.add(lockMesh);
    }

    // DISTINCT HEADPIECE / CROWN PER OUTFIT STYLE
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), hairMat);
    bun.position.set(0, 0.24, -0.04);
    head.add(bun);

    if (style === 'imperial') {
      // Tall golden dragon coronet crown (Mũ Miện Hoàng Thất)
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.098, 0.145, 12), trimMat);
      crown.position.set(0, 0.25, -0.04);
      head.add(crown);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.028, 0.16), trimMat);
      board.position.set(0, 0.33, -0.04);
      head.add(board);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), jadeMat);
      gem.position.set(0, 0.26, 0.075);
      head.add(gem);
    } else if (style === 'scholar') {
      // Flat-winged scholarly official cap (Mão Văn Nhân)
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.11, 0.15, 10), robeMat);
      cap.position.set(0, 0.25, -0.04);
      head.add(cap);
      const wings = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 0.07), trimMat);
      wings.position.set(0, 0.25, -0.08);
      head.add(wings);
    } else if (style === 'celestial') {
      // Crescent-moon jade hairpin diadem (Nguyệt Quang Trâm)
      const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 8, 18, Math.PI * 1.2), trimMat);
      crescent.position.set(0, 0.25, 0.01);
      crescent.rotation.set(-0.2, 0, Math.PI * 0.9);
      head.add(crescent);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), jadeMat);
      gem.position.set(0, 0.28, 0.065);
      head.add(gem);
    } else if (style === 'alchemist') {
      // Twin curved mystical horn-pins & jade charm crown
      const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.075, 10), trimMat);
      baseRing.position.set(0, 0.23, -0.04);
      head.add(baseRing);
      for (const dir of [-1, 1]) {
        const antler = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.22, 6), trimMat);
        antler.position.set(dir * 0.095, 0.34, -0.04);
        antler.rotation.z = dir * -0.48;
        head.add(antler);
      }
    } else {
      // Warrior / Assassin sleek tied martial crown + hairpin
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.095, 0.078, 12), trimMat);
      crown.position.set(0, 0.23, -0.04);
      head.add(crown);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.38, 6), trimMat);
      pin.rotation.z = Math.PI / 2;
      pin.position.set(0, 0.24, -0.04);
      head.add(pin);
    }

    // Multi-layered cascading flowing ponytail mane (3 curved tapered locks)
    hairRibbon = new THREE.Group();
    hairRibbon.position.set(0, 0.06, -0.15);
    const tailLen = style === 'celestial' || fem ? -0.82 : style === 'warrior' ? -0.56 : -0.64;
    for (const [ox, len, rad] of [
      [0, tailLen, 0.095],
      [-0.08, tailLen * 0.84, 0.055],
      [0.08, tailLen * 0.84, 0.055],
    ]) {
      const hCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(ox, 0.02, 0),
        new THREE.Vector3(ox * 1.4, len * 0.38, -0.14),
        new THREE.Vector3(ox * 1.8, len * 0.78, -0.26),
        new THREE.Vector3(ox * 1.6, len, -0.36),
      ]);
      const hMesh = new THREE.Mesh(new THREE.TubeGeometry(hCurve, 12, rad, 7, false), hairMat);
      hMesh.scale.set(1.25, 1.0, 0.42);
      hairRibbon.add(hMesh);
    }
    head.add(hairRibbon);
  }

  if (showHat) {
    const hatMat = new THREE.MeshStandardMaterial({ color: style === 'assassin' ? '#262426' : '#c4ab7c', roughness: 0.85, metalness: 0.06 });
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.25, 24), hatMat);
    hat.position.y = 0.23;
    hat.castShadow = true;
    head.add(hat);
    const hatRim = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.015, 6, 24), trimMat);
    hatRim.rotation.x = Math.PI / 2;
    hatRim.position.y = 0.11;
    head.add(hatRim);
  }
  // Use the silhouette as well as colour to distinguish encounters at a distance.
  if (options.role === 'enemy') {
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.16, 0.094, 16, 1, true, -1.3, 2.6),
      trimMat,
    );
    visor.position.set(0, -0.025, 0.029);
    head.add(visor);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.045), qiGlowMat);
      eye.scale.set(1, 0.28, 0.4);
      eye.position.set(side * 0.072, -0.012, 0.19);
      eye.rotation.z = side * 0.24;
      head.add(eye);
      if (boss) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.52, 6), trimMat);
        horn.position.set(side * 0.225, 0.255, 0);
        horn.rotation.z = -side * 0.54;
        head.add(horn);
      }
    }
  } else if (options.role === 'master') {
    const moon = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.014, 6, 40), trimMat);
    moon.position.set(0, 1.8, -0.32);
    body.add(moon);
    const seal = new THREE.Mesh(new THREE.OctahedronGeometry(0.074), jadeMat);
    seal.position.y = 0.38;
    moon.add(seal);
  }
  if (fem && !isMonk) {
    for (const side of [-1, 1]) {
      const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.033), jadeMat);
      drop.scale.y = 2.3;
      drop.position.set(side * 0.194, -0.125, 0.07);
      head.add(drop);
    }
  }
  body.add(head);

  // Sash and weapon ornaments share the clan's silk and jade palette.
  const sash = new THREE.Group();
  sash.position.set(-0.21, 1.04, 0.145);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.012, 0.21, 6), ribbonMat);
  cord.position.y = -0.105;
  const pendant = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.018, 6, 14), jadeMat);
  pendant.position.y = -0.225;
  sash.add(cord, pendant);
  body.add(sash);
  if (options.weapon !== 'beads') {
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.055), jadeMat);
    crest.position.set(0, options.weapon === 'staff' ? 1.51 : options.weapon === 'spear' ? 1.65 : 0.15, 0.052);
    crest.scale.y = 1.65;
    weaponGroup.add(crest);
  }

  let baseAuraOpacity = 0;

  const setPose = (pose: PlayerPose, t: number, speed: number) => {
    body.position.y = 0;
    body.rotation.x = 0;
    const walking = pose === 'walk' && speed > 0.15;
    const stride = walking ? Math.sin(t * 9.5) : 0;
    const swing = pose === 'sword' ? Math.sin(t * 11) : 0;
    const reach = style === 'warrior' || style === 'assassin' ? 0.44 : 0.28;
    hips[0].rotation.x = stride * reach;
    hips[1].rotation.x = -stride * reach;
    body.rotation.y = stride * 0.1 + swing * 0.42;
    head.rotation.y = -body.rotation.y * 0.55 + (pose === 'idle' ? Math.sin(t * 0.85) * 0.09 : 0);
    head.rotation.x = pose === 'bow' ? 0.26 : pose === 'cast' ? -0.14 : 0;
    sash.rotation.x = -0.18 - Math.abs(stride) * 0.35;
    sash.rotation.z = Math.sin(t * 2.7) * 0.12 + swing * 0.55 + stride * 0.3;
    weaponGroup.rotation.z = swing * 0.48 + (pose === 'cast' ? 0.3 : 0);
    leftArm.rotation.x = 0;
    leftArm.rotation.z = 0;
    rightArm.rotation.x = 0;
    rightArm.rotation.z = 0;
    underSkirt.scale.set(1, 1, 1);
    auraMat.opacity = baseAuraOpacity;
    innerRingMat.opacity = baseAuraOpacity * 0.72;
    qiGlowMat.opacity = 0.3;

    // Billowing swallowtail cape animation
    const billowBoost = pose === 'cast' ? 0.5 : pose === 'sword' ? 0.38 : Math.min(0.46, speed * 0.065);
    if (cape.visible) {
      const cPos = capeGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < cPos.count; i++) {
        const bx = capeBase[i * 3];
        const by = capeBase[i * 3 + 1];
        const drop = THREE.MathUtils.clamp((capeHalfH - by) / capeFullH, 0, 1);
        const wave = Math.sin(t * (2.6 + billowBoost * 5.2) - drop * 4.0 + bx * 2.4) * (0.09 + billowBoost * 0.3) * drop;
        cPos.setZ(i, -drop * (0.14 + billowBoost * 1.05) + wave);
      }
      cPos.needsUpdate = true;
    }

    // Floating celestial silk ribbons gently trailing in wind
    ribbonCurves.forEach((rm, idx) => {
      const sign = idx === 0 ? -1 : 1;
      rm.rotation.x = billowBoost * 0.42 + Math.sin(t * 2.4 + idx) * 0.08;
      rm.rotation.y = sign * (0.08 + Math.sin(t * 1.8 + idx) * 0.12);
    });

    // Orbiting mini spirit swords behind hero / Boss
    spiritSwords.forEach((sg, idx) => {
      const total = spiritSwords.length;
      const phase = t * (pose === 'cast' ? 3.2 : 1.15) + (idx / total) * Math.PI * 2;
      const rx = boss ? 1.18 : 0.72;
      const spreadAngle = ((idx / Math.max(total - 1, 1)) - 0.5) * 1.3;
      if (total === 2) {
        const s = idx === 0 ? -1 : 1;
        sg.position.set(s * 0.68, 1.56 + Math.sin(t * 2.2 + idx * 1.8) * 0.14, -0.34);
        sg.rotation.set(0.24, 0, s * -0.45 + Math.sin(t * 1.8 + idx) * 0.08);
      } else {
        sg.position.set(Math.sin(phase) * rx, 1.55 + Math.cos(phase * 1.5) * 0.25, -0.35 + Math.cos(phase) * 0.25);
        sg.rotation.set(0.25, phase * 0.2, spreadAngle);
      }
    });

    if (hairRibbon) {
      hairRibbon.rotation.x = 0.1 + billowBoost * 0.65 + Math.sin(t * 3.0) * 0.06;
    }

    // Subtle swing on split lower robe panels when striding
    const strideSwing = pose === 'walk' && speed > 0.15 ? Math.sin(t * 9.5) * 0.22 : Math.sin(t * 1.9) * 0.03;
    frontPanelL.rotation.x = Math.max(-0.18, strideSwing);
    frontPanelR.rotation.x = Math.max(-0.18, -strideSwing);

    if (pose === 'walk' && speed > 0.15) {
      const bob = Math.abs(Math.sin(t * 9.5)) * 0.06;
      body.position.y = bob;
      body.rotation.x = 0.08;
      leftArm.rotation.x = Math.sin(t * 9.5) * 0.42;
      rightArm.rotation.x = -Math.sin(t * 9.5) * 0.34;
      auraRing.rotation.z = t * 0.58;
    } else if (pose === 'meditate') {
      body.position.y = -0.32 + Math.sin(t * 1.8) * 0.04;
      underSkirt.scale.set(1.22, 0.72, 1.22);
      leftArm.rotation.x = -0.55;
      leftArm.rotation.z = -0.45;
      rightArm.rotation.x = -0.55;
      rightArm.rotation.z = 0.45;
      auraRing.rotation.z = t * 0.75;
      auraMat.opacity = 0.65 + Math.sin(t * 2.4) * 0.2;
      innerRingMat.opacity = 0.52;
    } else if (pose === 'bow') {
      body.rotation.x = 0.32 + Math.sin(t * 2.2) * 0.08;
      leftArm.rotation.x = -1.15;
      leftArm.rotation.z = -0.55;
      rightArm.rotation.x = -1.15;
      rightArm.rotation.z = 0.55;
    } else if (pose === 'sword') {
      body.position.y = Math.abs(Math.sin(t * 7.5)) * 0.08;
      rightArm.rotation.x = -1.25 + Math.sin(t * 11.0) * 1.0;
      rightArm.rotation.z = Math.cos(t * 6.5) * 0.72;
      leftArm.rotation.x = -0.5 + Math.cos(t * 8.0) * 0.45;
      auraRing.rotation.z = -t * 2.2;
      auraMat.opacity = 0.72;
      innerRingMat.opacity = 0.62;
      qiGlowMat.opacity = 0.85;
    } else if (pose === 'cast') {
      body.position.y = 0.22 + Math.sin(t * 6.0) * 0.07;
      body.rotation.x = -0.08;
      rightArm.rotation.x = -1.85;
      rightArm.rotation.z = 0.38;
      leftArm.rotation.x = -1.68;
      leftArm.rotation.z = -0.38;
      auraRing.rotation.z = t * 3.8;
      auraMat.opacity = 0.92;
      innerRingMat.opacity = 0.84;
      qiGlowMat.opacity = 1.0;
    } else {
      body.position.y = Math.sin(t * 2.0) * 0.022;
      leftArm.rotation.z = Math.sin(t * 1.6) * 0.04;
      rightArm.rotation.z = -Math.sin(t * 1.6) * 0.04;
      auraRing.rotation.z = t * 0.42;
    }
  };

  const setRealmColor = (hex: string, visible: boolean) => {
    auraMat.color.set(hex);
    innerRingMat.color.set(hex);
    qiGlowMat.color.set(hex);
    baseAuraOpacity = visible ? 0.38 : 0;
    auraMat.opacity = baseAuraOpacity;
    innerRingMat.opacity = baseAuraOpacity * 0.72;
  };

  return { root, body, leftArm, rightArm, head, auraRing, weaponGroup, setPose, setRealmColor };
}

/** True concave curved swept Chinese/wuxia pagoda roof geometry with flying upturned corner eaves */
export function buildConcaveRoofGeometry(width: number, depth: number, height: number): THREE.BufferGeometry {
  const seg = 10;
  const geo = new THREE.PlaneGeometry(width, depth, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const hw = width * 0.5;
  const hd = depth * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const nx = THREE.MathUtils.clamp(Math.abs(x) / Math.max(hw, 0.01), 0, 1);
    const nz = THREE.MathUtils.clamp(Math.abs(z) / Math.max(hd, 0.01), 0, 1);
    const d = Math.max(nx, nz); // 0 center .. 1 edge
    // Concave sweeping slope downward from ridge (clamped >= 0 to prevent float32 NaN)
    const slope = Math.pow(Math.max(0, 1 - d), 1.55) * height;
    // Dramatic upturned corner flare (phi diêm)
    const cornerFlare = Math.pow(Math.max(0, nx * nz), 1.6) * height * 0.46;
    pos.setY(i, slope + cornerFlare);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeCurvedRoof(
  width: number,
  depth: number,
  height: number,
  tex: ProceduralTexturePack,
  ridgeGold = true,
): THREE.Group {
  const g = new THREE.Group();
  const roofMat = new THREE.MeshStandardMaterial({
    map: tex.roofTiles,
    bumpMap: tex.roofBump,
    bumpScale: 0.09,
    color: '#2e4f68',
    roughness: 0.5,
    metalness: 0.22,
    side: THREE.DoubleSide,
  });
  const fasciaMat = new THREE.MeshStandardMaterial({
    color: '#7e241d',
    roughness: 0.55,
    metalness: 0.12,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    map: tex.goldBrushed,
    roughness: 0.24,
    metalness: 0.88,
  });

  const mainRoof = new THREE.Mesh(buildConcaveRoofGeometry(width, depth, height), roofMat);
  mainRoof.castShadow = true;
  mainRoof.receiveShadow = true;
  g.add(mainRoof);

  // Dark vermilion timber fascia skirt beneath eaves
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(width * 0.8, 0.24, depth * 0.8), fasciaMat);
  skirt.position.y = 0.08;
  g.add(skirt);

  // Sweeping golden corner edge finials (phi diêm dragon tips)
  const cornerOffsets = [
    [-width * 0.5, -depth * 0.5],
    [width * 0.5, -depth * 0.5],
    [-width * 0.5, depth * 0.5],
    [width * 0.5, depth * 0.5],
  ];
  for (const [cx, cz] of cornerOffsets) {
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.58, 6), goldMat);
    tip.position.set(cx, height * 0.48, cz);
    tip.rotation.z = cx > 0 ? -0.42 : 0.42;
    tip.rotation.x = cz > 0 ? 0.42 : -0.42;
    g.add(tip);
    if (ridgeGold) {
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.105, 0.21, 8), goldMat);
      bell.position.set(cx, height * 0.48 - 0.31, cz);
      const knot = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.34, 6), fasciaMat);
      knot.position.y = -0.24;
      bell.add(knot);
      g.add(bell);
    }
  }

  // Ornate main ridge beam + twin upturned chiwen dragon finials
  if (ridgeGold) {
    const ridgeLen = Math.max(width, depth) * 0.36;
    const isX = width >= depth;
    const ridge = new THREE.Mesh(
      new THREE.BoxGeometry(isX ? ridgeLen : 0.26, 0.26, isX ? 0.26 : ridgeLen),
      goldMat,
    );
    ridge.position.y = height + 0.04;
    g.add(ridge);
    for (const end of [-1, 1]) {
      const chiwen = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.56, 6), goldMat);
      chiwen.position.set(
        isX ? end * ridgeLen * 0.52 : 0,
        height + 0.26,
        isX ? 0 : end * ridgeLen * 0.52,
      );
      if (isX) chiwen.rotation.z = end * -0.42;
      else chiwen.rotation.x = end * 0.42;
      g.add(chiwen);
    }
  }

  return g;
}

export function createLanternProp(color = '#f5a95e', pole = false): THREE.Group {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: '#241a16', roughness: 0.7, metalness: 0.2 });
  const glowMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 1.65,
    roughness: 0.4,
  });

  if (pole) {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.8, 8), darkMat);
    stand.position.y = 1.4;
    stand.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.08), darkMat);
    arm.position.set(0.36, 2.75, 0);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), glowMat);
    lantern.scale.set(1, 1.25, 1);
    lantern.position.set(0.75, 2.4, 0);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.06, 10), darkMat);
    cap.position.set(0.75, 2.7, 0);
    g.add(stand, arm, lantern, cap);
  } else {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.42, 6), darkMat);
    cord.position.y = -0.2;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), glowMat);
    body.scale.set(1, 1.22, 1);
    body.position.y = -0.62;
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.06, 10), darkMat);
    topCap.position.y = -0.34;
    const botCap = topCap.clone();
    botCap.position.y = -0.9;
    const tassel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.015, 0.25, 6),
      new THREE.MeshStandardMaterial({ color: '#b83227', roughness: 0.7 }),
    );
    tassel.position.y = -1.04;
    g.add(cord, body, topCap, botCap, tassel);
  }
  return g;
}

export function createTuyetLacTavern(tex: ProceduralTexturePack): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stoneCourtyard, bumpMap: tex.stoneBump, bumpScale: 0.05, roughness: 0.88, metalness: 0.06 });
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.darkWood, roughness: 0.72, metalness: 0.08 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: '#5b241d', roughness: 0.56, metalness: 0.12 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: '#ffcb74',
    emissive: '#f59c38',
    emissiveIntensity: 1.35,
    roughness: 0.45,
  });

  // Stone foundation deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.6, 7.6), stoneMat);
  deck.position.y = 0.3;
  deck.receiveShadow = true;
  deck.castShadow = true;
  g.add(deck);

  // Main wooden cabin walls
  const walls = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.8, 5.4), woodMat);
  walls.position.set(0, 2.5, -0.3);
  walls.castShadow = true;
  walls.receiveShadow = true;
  g.add(walls);

  // Warm illuminated lattice windows on front
  for (const wx of [-2.4, 2.4]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.5, 0.12), windowMat);
    win.position.set(wx, 2.5, 2.42);
    g.add(win);
  }
  // Open warm doorway
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.35, 0.14), windowMat);
  door.position.set(0, 1.78, 2.42);
  g.add(door);

  // Front porch pillars
  for (const px of [-4.4, -1.6, 1.6, 4.4]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 3.6, 10), pillarMat);
    pillar.position.set(px, 2.4, 3.2);
    pillar.castShadow = true;
    g.add(pillar);
  }

  // Hanging red paper lanterns
  for (const lx of [-3.4, 0, 3.4]) {
    const l = createLanternProp('#ff7f47', false);
    l.position.set(lx, 4.15, 3.25);
    g.add(l);
  }

  // Signboard over entrance
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.62, 0.16),
    new THREE.MeshStandardMaterial({ color: '#1e1612', roughness: 0.48, metalness: 0.3 }),
  );
  sign.position.set(0, 3.62, 2.65);
  const signRim = new THREE.Mesh(
    new THREE.BoxGeometry(2.92, 0.72, 0.1),
    new THREE.MeshStandardMaterial({ map: tex.goldBrushed, metalness: 0.8, roughness: 0.28 }),
  );
  signRim.position.set(0, 3.62, 2.6);
  g.add(sign, signRim);

  // Double-tiered curved snowy roof
  const lowerRoof = makeCurvedRoof(11.6, 8.8, 2.2, tex, false);
  lowerRoof.position.y = 4.05;
  g.add(lowerRoof);

  const upperRoom = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.1, 3.8), woodMat);
  upperRoom.position.set(0, 5.7, -0.3);
  upperRoom.castShadow = true;
  g.add(upperRoom);

  const upperWin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 0.12), windowMat);
  upperWin.position.set(0, 5.75, 1.62);
  g.add(upperWin);

  const upperRoof = makeCurvedRoof(8.0, 5.8, 2.2, tex, true);
  upperRoof.position.y = 6.55;
  g.add(upperRoof);

  // Exterior tea/wine table & glowing brazier
  const table = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 1.1), woodMat);
  table.position.set(2.1, 0.75, 5.4);
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.72, 0.7), woodMat);
  leg.position.set(2.1, 0.36, 5.4);
  const jug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.17, 0.36, 10),
    new THREE.MeshStandardMaterial({ color: '#c4b89c', roughness: 0.35, metalness: 0.1 }),
  );
  jug.position.set(2.1, 0.99, 5.4);
  g.add(table, leg, jug);

  return g;
}

export function createGoldenCoffin(tex: ProceduralTexturePack): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stoneCourtyard, bumpMap: tex.stoneBump, bumpScale: 0.05, roughness: 0.85, metalness: 0.05 });
  const goldMat = new THREE.MeshStandardMaterial({
    map: tex.goldBrushed,
    metalness: 0.92,
    roughness: 0.22,
    emissive: '#6e4710',
    emissiveIntensity: 0.18,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#8e281d',
    roughness: 0.65,
    metalness: 0.12,
  });

  // Stone bier platform
  const bier = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.48, 2.1), stoneMat);
  bier.position.y = 0.24;
  bier.castShadow = true;
  bier.receiveShadow = true;
  g.add(bier);

  // Two carved resting blocks
  for (const bx of [-1.0, 1.0]) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, 1.4), trimMat);
    block.position.set(bx, 0.64, 0);
    g.add(block);
  }

  // Trapezoidal gold coffin body (primary silhouette)
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.86, 1.12), goldMat);
  hull.position.y = 1.2;
  hull.castShadow = true;
  g.add(hull);

  // Beveled lid
  const lid = new THREE.Mesh(new THREE.BoxGeometry(3.06, 0.22, 1.24), goldMat);
  lid.position.y = 1.68;
  lid.castShadow = true;
  g.add(lid);

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.14, 0.68), goldMat);
  ridge.position.y = 1.84;
  g.add(ridge);

  // Ornamental crimson bands across the coffin
  for (const cx of [-0.95, 0, 0.95]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.96, 1.2), trimMat);
    band.position.set(cx, 1.22, 0);
    g.add(band);
  }

  return g;
}

export function createHanThuyTemple(tex: ProceduralTexturePack): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stoneCourtyard, bumpMap: tex.stoneBump, bumpScale: 0.05, roughness: 0.86, metalness: 0.06 });
  const redMat = new THREE.MeshStandardMaterial({ color: '#7a251d', roughness: 0.54, metalness: 0.12 });
  const wallMat = new THREE.MeshStandardMaterial({ color: '#cbb99b', roughness: 0.78, metalness: 0.04 });
  const goldMat = new THREE.MeshStandardMaterial({
    map: tex.goldBrushed,
    metalness: 0.88,
    roughness: 0.24,
  });
  const sanctumMat = new THREE.MeshStandardMaterial({
    color: '#ffd98e',
    emissive: '#e59d2c',
    emissiveIntensity: 1.5,
    roughness: 0.35,
  });

  // Grand stepped stone terrace
  const base = new THREE.Mesh(new THREE.BoxGeometry(16, 0.8, 12), stoneMat);
  base.position.y = 0.4;
  base.receiveShadow = true;
  base.castShadow = true;
  g.add(base);

  const upperBase = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.5, 9.2), stoneMat);
  upperBase.position.y = 1.05;
  upperBase.receiveShadow = true;
  g.add(upperBase);

  // Front stone stairs
  for (let i = 0; i < 4; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.28, 0.65), stoneMat);
    step.position.set(0, 0.14 + i * 0.26, 7.6 - i * 0.55);
    step.receiveShadow = true;
    g.add(step);
  }

  // Main sanctuary body
  const hall = new THREE.Mesh(new THREE.BoxGeometry(11.4, 4.4, 7.6), wallMat);
  hall.position.set(0, 3.5, -0.4);
  hall.castShadow = true;
  hall.receiveShadow = true;
  g.add(hall);

  // Glowing open sanctum doorway + golden halo silhouette
  const doorway = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.0, 0.18), sanctumMat);
  doorway.position.set(0, 2.8, 3.42);
  g.add(doorway);

  const halo = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.88, 24), goldMat);
  halo.position.set(0, 3.1, 3.56);
  g.add(halo);

  // Six vermilion temple columns
  for (const cx of [-5.2, -2.4, 2.4, 5.2]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.5, 12), redMat);
    col.position.set(cx, 3.55, 3.8);
    col.castShadow = true;
    g.add(col);
  }

  // Hanging golden lanterns
  for (const lx of [-3.8, 3.8]) {
    const lantern = createLanternProp('#ffbd59', false);
    lantern.position.set(lx, 5.5, 3.9);
    g.add(lantern);
  }

  // Lower double-eave roof
  const r1 = makeCurvedRoof(15.2, 11.4, 2.5, tex, true);
  r1.position.y = 5.65;
  g.add(r1);

  // Upper clerestory & grand roof
  const clere = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.9, 4.8), redMat);
  clere.position.set(0, 7.4, -0.4);
  clere.castShadow = true;
  g.add(clere);

  const r2 = makeCurvedRoof(10.8, 7.8, 2.9, tex, true);
  r2.position.y = 8.15;
  g.add(r2);

  // Golden rooftop dharma finial
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 12), goldMat);
  finial.position.set(0, 11.3, -0.4);
  g.add(finial);

  return g;
}

export function createIncenseCauldron(tex: ProceduralTexturePack): {
  group: THREE.Group;
  addStick: () => void;
} {
  const group = new THREE.Group();
  const bronzeMat = new THREE.MeshStandardMaterial({
    map: tex.bronzeMetal,
    metalness: 0.8,
    roughness: 0.34,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    map: tex.goldBrushed,
    metalness: 0.9,
    roughness: 0.25,
  });

  // Stone plinth
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.45, 1.62, 0.38, 8),
    new THREE.MeshStandardMaterial({ map: tex.stoneCourtyard, bumpMap: tex.stoneBump, bumpScale: 0.05, roughness: 0.88 }),
  );
  plinth.position.y = 0.19;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Three legs
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.72, 8), bronzeMat);
    leg.position.set(Math.cos(a) * 0.65, 0.68, Math.sin(a) * 0.65);
    leg.castShadow = true;
    group.add(leg);
  }

  // Cauldron belly
  const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.72, 0.85, 18), bronzeMat);
  belly.position.y = 1.15;
  belly.castShadow = true;
  group.add(belly);

  // Ornate gold rim
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 10, 24), goldMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.56;
  group.add(rim);

  // Ash / glowing ember bed
  const embers = new THREE.Mesh(
    new THREE.CircleGeometry(0.86, 18),
    new THREE.MeshStandardMaterial({
      color: '#3b241d',
      emissive: '#d65a1c',
      emissiveIntensity: 0.45,
      roughness: 0.95,
    }),
  );
  embers.rotation.x = -Math.PI / 2;
  embers.position.y = 1.48;
  group.add(embers);

  // Handles
  for (const dir of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 8, 14), goldMat);
    handle.position.set(dir * 1.05, 1.38, 0);
    group.add(handle);
  }

  let stickCount = 0;
  const addStick = () => {
    if (stickCount >= 18) return;
    stickCount++;
    const stick = new THREE.Group();
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.72, 6),
      new THREE.MeshStandardMaterial({ color: '#9c4c28', roughness: 0.85 }),
    );
    shaft.position.y = 0.36;
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 6, 6),
      new THREE.MeshBasicMaterial({ color: '#ff7e33' }),
    );
    tip.position.y = 0.72;
    stick.add(shaft, tip);
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 0.45;
    stick.position.set(Math.cos(a) * r, 1.44, Math.sin(a) * r);
    stick.rotation.set((Math.random() - 0.5) * 0.16, 0, (Math.random() - 0.5) * 0.16);
    group.add(stick);
  };

  // Seed 3 lit sticks right away
  addStick();
  addStick();
  addStick();

  return { group, addStick };
}

export function createBellPavilion(tex: ProceduralTexturePack): {
  group: THREE.Group;
  bellPivot: THREE.Group;
} {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stoneCourtyard, bumpMap: tex.stoneBump, bumpScale: 0.05, roughness: 0.88 });
  const redMat = new THREE.MeshStandardMaterial({ color: '#7b261c', roughness: 0.55, metalness: 0.1 });
  const bronzeMat = new THREE.MeshStandardMaterial({
    map: tex.bronzeMetal,
    metalness: 0.86,
    roughness: 0.28,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.5, 4.4), stoneMat);
  base.position.y = 0.25;
  base.receiveShadow = true;
  base.castShadow = true;
  group.add(base);

  for (const [px, pz] of [
    [-1.65, -1.65],
    [1.65, -1.65],
    [-1.65, 1.65],
    [1.65, 1.65],
  ]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 3.8, 10), redMat);
    pillar.position.set(px, 2.35, pz);
    pillar.castShadow = true;
    group.add(pillar);
  }

  const beam = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.24, 0.28), redMat);
  beam.position.y = 4.05;
  group.add(beam);

  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, 3.95, 0);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 8), bronzeMat);
  rope.position.y = -0.35;
  // Bell lathe shape
  const pts = [
    new THREE.Vector2(0.02, 0),
    new THREE.Vector2(0.32, -0.05),
    new THREE.Vector2(0.46, -0.45),
    new THREE.Vector2(0.56, -1.1),
    new THREE.Vector2(0.72, -1.62),
  ];
  const bellBody = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), bronzeMat);
  bellBody.position.y = -0.5;
  bellBody.castShadow = true;
  bellPivot.add(rope, bellBody);
  group.add(bellPivot);

  const roof = makeCurvedRoof(5.6, 5.6, 2.1, tex, true);
  roof.position.y = 4.25;
  group.add(roof);

  return { group, bellPivot };
}

export function createDangThienCac(tex: ProceduralTexturePack): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stoneCourtyard, bumpMap: tex.stoneBump, bumpScale: 0.05, roughness: 0.85 });
  const redMat = new THREE.MeshStandardMaterial({ color: '#7a251d', roughness: 0.52, metalness: 0.14 });
  const jadeMat = new THREE.MeshStandardMaterial({ color: '#264d4e', roughness: 0.58, metalness: 0.2 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#ffe0a3',
    emissive: '#f2a849',
    emissiveIntensity: 1.25,
    roughness: 0.4,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    map: tex.goldBrushed,
    metalness: 0.9,
    roughness: 0.24,
  });

  // Base platform
  const base = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.9, 9.6), stoneMat);
  base.position.y = 0.45;
  base.receiveShadow = true;
  base.castShadow = true;
  g.add(base);

  const tiers = [
    { w: 6.4, h: 3.1, rw: 9.2, rh: 1.9, y: 0.9 },
    { w: 5.0, h: 2.7, rw: 7.4, rh: 1.7, y: 4.5 },
    { w: 3.6, h: 2.4, rw: 5.6, rh: 1.8, y: 7.7 },
  ];

  tiers.forEach((tier, idx) => {
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(tier.w, tier.h, tier.w),
      idx === 1 ? jadeMat : redMat,
    );
    core.position.y = tier.y + tier.h * 0.5;
    core.castShadow = true;
    core.receiveShadow = true;
    g.add(core);

    // Illuminated windows on all 4 sides
    const winH = tier.h * 0.48;
    const winW = tier.w * 0.42;
    const w1 = new THREE.Mesh(new THREE.BoxGeometry(winW, winH, tier.w + 0.08), glowMat);
    w1.position.y = tier.y + tier.h * 0.52;
    const w2 = new THREE.Mesh(new THREE.BoxGeometry(tier.w + 0.08, winH, winW), glowMat);
    w2.position.y = tier.y + tier.h * 0.52;
    g.add(w1, w2);

    const roof = makeCurvedRoof(tier.rw, tier.rw, tier.rh, tex, true);
    roof.position.y = tier.y + tier.h - 0.12;
    g.add(roof);
  });

  // Tall golden spire finial
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.2, 10), goldMat);
  spire.position.y = 12.6;
  g.add(spire);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), goldMat);
  orb.position.y = 11.7;
  g.add(orb);

  return g;
}

export function createSwordStele(tex: ProceduralTexturePack): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stoneCourtyard, bumpMap: tex.stoneBump, bumpScale: 0.05, roughness: 0.86, metalness: 0.05 });
  const steelMat = new THREE.MeshStandardMaterial({
    color: '#d9f1ff',
    emissive: '#4d9fd4',
    emissiveIntensity: 0.85,
    metalness: 0.92,
    roughness: 0.16,
  });
  const goldMat = new THREE.MeshStandardMaterial({ map: tex.goldBrushed, metalness: 0.88, roughness: 0.22 });

  // Circular sword terrace altar
  const altar = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.9, 0.55, 24), stoneMat);
  altar.position.y = 0.275;
  altar.receiveShadow = true;
  altar.castShadow = true;
  g.add(altar);

  // Carved stone stele
  const stele = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.2, 0.45), stoneMat);
  stele.position.set(0, 2.0, -1.6);
  stele.castShadow = true;
  g.add(stele);

  // Legendary glowing sword planted in stone rock
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), stoneMat);
  rock.scale.set(1.2, 0.72, 1.0);
  rock.position.set(0, 0.8, 0.3);
  g.add(rock);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.4, 0.04), steelMat);
  blade.position.set(0, 2.0, 0.3);
  blade.rotation.z = 0.14;
  blade.castShadow = true;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.12), goldMat);
  guard.position.set(-0.14, 2.95, 0.3);
  guard.rotation.z = 0.14;
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.52, 8), goldMat);
  hilt.position.set(-0.18, 3.22, 0.3);
  hilt.rotation.z = 0.14;
  g.add(blade, guard, hilt);

  return g;
}

export function createArchedBridge(tex: ProceduralTexturePack): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.darkWood, roughness: 0.76, metalness: 0.06 });
  const redMat = new THREE.MeshStandardMaterial({ color: '#832920', roughness: 0.58, metalness: 0.1 });
  const goldMat = new THREE.MeshStandardMaterial({ map: tex.goldBrushed, metalness: 0.85, roughness: 0.26 });

  const span = 18.0;
  const segments = 14;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const z = (t - 0.5) * span;
    const archY = Math.sin(t * Math.PI) * 1.35 + 0.15;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.22, 1.38), woodMat);
    plank.position.set(0, archY, z);
    plank.receiveShadow = true;
    plank.castShadow = true;
    g.add(plank);

    if (i % 2 === 0) {
      for (const sx of [-1.75, 1.75]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.16), redMat);
        post.position.set(sx, archY + 0.62, z);
        post.castShadow = true;
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), goldMat);
        cap.position.set(sx, archY + 1.18, z);
        g.add(post, cap);
      }
    }
    if (i < segments) {
      const t2 = (i + 1) / segments;
      const z2 = (t2 - 0.5) * span;
      const y2 = Math.sin(t2 * Math.PI) * 1.35 + 0.15;
      for (const sx of [-1.75, 1.75]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.48), redMat);
        rail.position.set(sx, (archY + y2) * 0.5 + 0.96, (z + z2) * 0.5);
        rail.rotation.x = Math.atan2(y2 - archY, z2 - z);
        g.add(rail);
      }
    }
  }
  return g;
}

export function createLotusLanternMesh(colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const petalMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.72,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  const baseMat = new THREE.MeshStandardMaterial({ color: '#2b4f3a', roughness: 0.75 });
  const flameMat = new THREE.MeshBasicMaterial({ color: '#fff3c4' });

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.05, 10), baseMat);
  pad.position.y = 0.02;
  g.add(pad);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 4), petalMat);
    petal.position.set(Math.cos(a) * 0.2, 0.16, Math.sin(a) * 0.2);
    petal.rotation.z = -Math.cos(a) * 0.75;
    petal.rotation.x = Math.sin(a) * 0.75;
    g.add(petal);
  }

  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), flameMat);
  flame.position.y = 0.2;
  g.add(flame);

  return g;
}

export function createPineTree(tex: ProceduralTexturePack, snowy = true): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ map: tex.darkWood, bumpMap: tex.woodBump, bumpScale: 0.04, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({
    map: tex.pineFoliage,
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    roughness: 0.85,
    color: snowy ? '#a8c8b8' : '#7ea88c',
  });

  // Slightly gnarled curving pine trunk
  const tCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.14, 1.5, 0.08),
    new THREE.Vector3(-0.08, 3.2, -0.05),
    new THREE.Vector3(0.05, 5.2, 0.04),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(tCurve, 12, 0.18, 7, false), trunkMat);
  trunk.castShadow = true;
  g.add(trunk);

  // Layered radiating painted alpha-cutout pine needle sprays
  const tiers = [
    { y: 2.3, r: 2.15, n: 6 },
    { y: 3.3, r: 1.8, n: 5 },
    { y: 4.2, r: 1.4, n: 5 },
    { y: 5.0, r: 1.0, n: 4 },
  ];
  for (const tier of tiers) {
    for (let i = 0; i < tier.n; i++) {
      const a = (i / tier.n) * Math.PI * 2 + tier.y * 0.6;
      const card = new THREE.Mesh(new THREE.PlaneGeometry(tier.r * 1.45, tier.r * 1.2), leafMat);
      card.position.set(Math.cos(a) * tier.r * 0.42, tier.y, Math.sin(a) * tier.r * 0.42);
      card.rotation.x = -Math.PI * 0.42;
      card.rotation.z = a;
      card.castShadow = true;
      g.add(card);
    }
  }
  return g;
}

export function createPeachTree(tex: ProceduralTexturePack): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    map: tex.darkWood,
    bumpMap: tex.woodBump,
    bumpScale: 0.05,
    color: '#5a3d34',
    roughness: 0.9,
  });
  const cardMat = new THREE.MeshStandardMaterial({
    map: tex.blossomCluster,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.72,
    emissive: '#4d1f2e',
    emissiveIntensity: 0.12,
  });

  // Graceful curving wuxia peach trunk + spreading limbs
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.22, 1.0, 0.08),
    new THREE.Vector3(-0.08, 2.15, -0.1),
    new THREE.Vector3(0.18, 2.95, 0.14),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 14, 0.2, 8, false), trunkMat);
  trunk.castShadow = true;
  g.add(trunk);

  const branches = [
    [new THREE.Vector3(0.05, 1.85, 0), new THREE.Vector3(-0.9, 2.55, 0.55), new THREE.Vector3(-1.6, 3.05, 0.9)],
    [new THREE.Vector3(0.0, 2.05, -0.05), new THREE.Vector3(0.95, 2.65, -0.45), new THREE.Vector3(1.55, 3.15, -0.8)],
    [new THREE.Vector3(0.1, 2.4, 0.08), new THREE.Vector3(0.45, 3.2, 0.85), new THREE.Vector3(0.6, 3.65, 1.15)],
    [new THREE.Vector3(-0.04, 2.35, -0.06), new THREE.Vector3(-0.5, 3.1, -0.8), new THREE.Vector3(-0.7, 3.5, -1.1)],
  ];
  const crownCenters: [number, number, number, number][] = [
    [0.18, 3.65, 0.14, 2.35],
    [-1.45, 3.2, 0.85, 1.95],
    [1.45, 3.25, -0.75, 1.95],
    [0.55, 3.75, 1.1, 1.85],
    [-0.65, 3.6, -1.0, 1.85],
    [0.0, 4.25, 0.0, 1.8],
  ];

  for (const pts of branches) {
    const bMesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.085, 6, false),
      trunkMat,
    );
    bMesh.castShadow = true;
    g.add(bMesh);
  }

  // A single instanced layer of buds breaks up the flat edges of the blossom cards.
  const buds = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ roughness: 0.82 }),
    crownCenters.length * 14,
  );
  const bud = new THREE.Object3D();
  crownCenters.forEach(([x, y, z, size], index) => {
    for (let i = 0; i < 14; i++) {
      const angle = i * 2.4 + index;
      const radius = size * (0.22 + (i % 5) * 0.042);
      bud.position.set(x + Math.cos(angle) * radius, y + Math.sin(angle * 3) * 0.42, z + Math.sin(angle) * radius);
      bud.scale.set(0.13, 0.07, 0.11);
      bud.rotation.set(angle, 0, angle);
      bud.updateMatrix();
      buds.setMatrixAt(index * 14 + i, bud.matrix);
      buds.setColorAt(index * 14 + i, new THREE.Color(i % 2 ? '#ffc2ce' : '#f289ac'));
    }
  });
  g.add(buds);

  // Crossed airy painted peach blossom cluster cards around each branch tip
  for (const [cx, cy, cz, size] of crownCenters) {
    for (let k = 0; k < 3; k++) {
      const card = new THREE.Mesh(new THREE.PlaneGeometry(size, size), cardMat);
      card.position.set(cx + (k - 1) * 0.16, cy + (k % 2) * 0.14, cz);
      card.rotation.y = (k / 3) * Math.PI + cx * 0.4;
      card.rotation.x = (k - 1) * 0.36;
      card.castShadow = true;
      g.add(card);
    }
  }
  return g;
}

export function createTrainingDummy(tex: ProceduralTexturePack): {
  group: THREE.Group;
  pivot: THREE.Group;
} {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stoneCourtyard, bumpMap: tex.stoneBump, bumpScale: 0.05, roughness: 0.88 });
  const woodMat = new THREE.MeshStandardMaterial({
    map: tex.darkWood,
    color: '#8f623a',
    roughness: 0.72,
    metalness: 0.05,
  });
  const wrapMat = new THREE.MeshStandardMaterial({ color: '#c43a2b', roughness: 0.78 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#39414a', metalness: 0.78, roughness: 0.35 });

  // Stone base plinth
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.12, 0.24, 12), stoneMat);
  base.position.y = 0.12;
  base.receiveShadow = true;
  base.castShadow = true;
  group.add(base);

  // Iron collar socket
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.22, 12), ironMat);
  collar.position.y = 0.32;
  group.add(collar);

  const pivot = new THREE.Group();
  pivot.position.y = 0.34;
  group.add(pivot);

  // Wooden main trunk
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 1.95, 12), woodMat);
  post.position.y = 0.98;
  post.castShadow = true;
  post.receiveShadow = true;
  pivot.add(post);

  // Crimson rope target bands
  for (const ry of [0.82, 1.38]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.218, 0.218, 0.14, 12), wrapMat);
    band.position.y = ry;
    pivot.add(band);
  }

  // Upper & mid Wing Chun / wuxia wooden arms
  const armLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.78, 8), woodMat);
  armLeft.rotation.x = Math.PI / 2;
  armLeft.rotation.z = 0.35;
  armLeft.position.set(-0.18, 1.48, 0.36);
  armLeft.castShadow = true;
  pivot.add(armLeft);

  const armRight = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.78, 8), woodMat);
  armRight.rotation.x = Math.PI / 2;
  armRight.rotation.z = -0.35;
  armRight.position.set(0.18, 1.24, 0.36);
  armRight.castShadow = true;
  pivot.add(armRight);

  // Bent lower wooden leg peg
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.64), woodMat);
  leg.position.set(0, 0.56, 0.32);
  leg.rotation.x = 0.3;
  leg.castShadow = true;
  pivot.add(leg);

  // Rounded cap head
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), woodMat);
  cap.position.y = 2.0;
  cap.castShadow = true;
  pivot.add(cap);

  return { group, pivot };
}

export function createVoSongSwordTomb(tex: ProceduralTexturePack): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stoneCourtyard, bumpMap: tex.stoneBump, bumpScale: 0.05, roughness: 0.86 });
  const steelMat = new THREE.MeshStandardMaterial({
    color: '#d9e6f0',
    metalness: 0.9,
    roughness: 0.2,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    map: tex.goldBrushed,
    metalness: 0.88,
    roughness: 0.22,
    emissive: '#6e4610',
    emissiveIntensity: 0.22,
  });

  const dais = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.4, 0.7, 12), stoneMat);
  dais.position.y = 0.35;
  dais.receiveShadow = true;
  dais.castShadow = true;
  g.add(dais);

  // Giant central monument sword
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.55, 8.6, 0.14), goldMat);
  blade.position.y = 4.6;
  blade.castShadow = true;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.28, 0.36), goldMat);
  guard.position.y = 7.4;
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.8, 8), goldMat);
  hilt.position.y = 8.4;
  g.add(blade, guard, hilt);

  // Ring of 12 ancient planted swords (Vô Song Kiếm Hạp)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = 3.8 + (i % 2) * 0.6;
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.4 + (i % 3) * 0.4, 0.04), steelMat);
    sw.position.set(Math.cos(a) * r, 1.4, Math.sin(a) * r);
    sw.rotation.z = Math.cos(a) * 0.16;
    sw.rotation.x = Math.sin(a) * 0.16;
    g.add(sw);
  }
  return g;
}

export function createTheLuongGate(tex: ProceduralTexturePack): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stoneCourtyard, bumpMap: tex.stoneBump, bumpScale: 0.05, color: '#6b6770', roughness: 0.88 });
  const redMat = new THREE.MeshStandardMaterial({ color: '#6e201b', roughness: 0.56 });
  const goldMat = new THREE.MeshStandardMaterial({ map: tex.goldBrushed, metalness: 0.88, roughness: 0.24 });

  // Twin fortress walls flanking royal archway
  for (const dir of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 5.4, 3.2), stoneMat);
    wall.position.set(dir * 6.2, 2.7, 0);
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);

    const turret = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.4, 3.4), redMat);
    turret.position.set(dir * 7.8, 6.6, 0);
    turret.castShadow = true;
    g.add(turret);

    const tRoof = makeCurvedRoof(4.8, 4.8, 1.8, tex, true);
    tRoof.position.set(dir * 7.8, 7.75, 0);
    g.add(tRoof);
  }

  // Central bridge lintel + imperial hall top
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.8, 3.4), stoneMat);
  lintel.position.set(0, 4.8, 0);
  lintel.castShadow = true;
  g.add(lintel);

  const plaque = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 0.2), goldMat);
  plaque.position.set(0, 4.8, 1.75);
  g.add(plaque);

  const upperHall = new THREE.Mesh(new THREE.BoxGeometry(7.6, 2.6, 3.6), redMat);
  upperHall.position.set(0, 7.0, 0);
  upperHall.castShadow = true;
  g.add(upperHall);

  const mainRoof = makeCurvedRoof(10.6, 5.8, 2.4, tex, true);
  mainRoof.position.set(0, 8.2, 0);
  g.add(mainRoof);

  return g;
}

export function createOuterHeavenShrine(tex: ProceduralTexturePack): THREE.Group {
  const g = new THREE.Group();
  const darkStone = new THREE.MeshStandardMaterial({ map: tex.stoneCourtyard, bumpMap: tex.stoneBump, bumpScale: 0.05, color: '#2b2438', roughness: 0.85 });
  const violetMat = new THREE.MeshStandardMaterial({
    color: '#9b67db',
    emissive: '#6e34ba',
    emissiveIntensity: 1.15,
    roughness: 0.35,
  });
  const goldMat = new THREE.MeshStandardMaterial({ map: tex.goldBrushed, metalness: 0.85, roughness: 0.28 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 7.6, 0.8, 8), darkStone);
  base.position.y = 0.4;
  base.receiveShadow = true;
  g.add(base);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 6.2, 8), darkStone);
    col.position.set(Math.cos(a) * 4.8, 3.5, Math.sin(a) * 4.8);
    col.castShadow = true;
    g.add(col);
  }

  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.2, 10, 32), violetMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 6.6;
  g.add(ring);

  const spire = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), goldMat);
  spire.position.y = 5.4;
  g.add(spire);

  return g;
}

export function createBambooClump(tex: ProceduralTexturePack): THREE.Group {
  const g = new THREE.Group();
  const stalkMat = new THREE.MeshStandardMaterial({ color: '#3b7352', roughness: 0.72 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#4d9464', roughness: 0.78 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stoneCourtyard, bumpMap: tex.stoneBump, bumpScale: 0.05, roughness: 0.9 });

  const mound = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 0.22, 8), stoneMat);
  mound.position.y = 0.11;
  g.add(mound);

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const h = 4.5 + (i % 3) * 1.4;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, h, 6), stalkMat);
    stalk.position.set(Math.cos(a) * 0.48, h * 0.5, Math.sin(a) * 0.48);
    stalk.castShadow = true;
    g.add(stalk);

    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 0), leafMat);
    puff.scale.set(1.2, 0.55, 1.2);
    puff.position.set(Math.cos(a) * 0.55, h - 0.15, Math.sin(a) * 0.55);
    g.add(puff);
  }
  return g;
}

export function createWestTower(tex: ProceduralTexturePack): THREE.Group {
  const g = new THREE.Group();
  const sandMat = new THREE.MeshStandardMaterial({ map: tex.stoneCourtyard, bumpMap: tex.stoneBump, bumpScale: 0.05, color: '#ba8c59', roughness: 0.9 });
  const bannerMat = new THREE.MeshStandardMaterial({ color: '#a82b24', roughness: 0.75 });
  const goldMat = new THREE.MeshStandardMaterial({ map: tex.goldBrushed, metalness: 0.85, roughness: 0.3 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.4, 1.2, 8), sandMat);
  base.position.y = 0.6;
  base.receiveShadow = true;
  g.add(base);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 7.6, 8), sandMat);
  shaft.position.y = 4.8;
  shaft.castShadow = true;
  g.add(shaft);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    goldMat,
  );
  dome.position.y = 8.4;
  g.add(dome);

  const banner = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.4, 1.4), bannerMat);
  banner.position.set(0, 4.6, 3.6);
  g.add(banner);

  return g;
}


