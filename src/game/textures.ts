import * as THREE from 'three';
import ornamentsUrl from '../assets/images/atlas.webp';
import facesUrl from '../assets/images/face.webp';
import landscapeUrl from '../assets/images/peaks.webp';

export interface ProceduralTexturePack {
  ornaments: THREE.Texture;
  faces: THREE.Texture;
  landscape: THREE.Texture;
  snowGround: THREE.CanvasTexture;
  worldTerrainMap: THREE.CanvasTexture;
  stoneCourtyard: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  darkWood: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  roofTiles: THREE.CanvasTexture;
  roofBump: THREE.CanvasTexture;
  goldBrushed: THREE.CanvasTexture;
  bronzeMetal: THREE.CanvasTexture;
  waterSurface: THREE.CanvasTexture;
  silkPattern: THREE.CanvasTexture;
  faceMap: THREE.CanvasTexture;
  auraRune: THREE.CanvasTexture;
  petalSprite: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;
  blossomCluster: THREE.CanvasTexture;
  pineFoliage: THREE.CanvasTexture;
  courtyardMedallion: THREE.CanvasTexture;
  archPlaque: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  const all: THREE.Texture[] = [];

  const finalize = (
    tex: THREE.CanvasTexture,
    repeatX = 1,
    repeatY = 1,
    isColor = true,
    clamp = false,
  ) => {
    tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = Math.min(maxAnisotropy || 4, 8);
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    } else {
      tex.colorSpace = THREE.NoColorSpace;
    }
    tex.needsUpdate = true;
    all.push(tex);
    return tex;
  };

  // 1. Snow-dusted earth ground (detail tile)
  const [snowC, snowCtx] = makeCanvas(256, 256);
  snowCtx.fillStyle = '#aebbc9';
  snowCtx.fillRect(0, 0, 256, 256);
  const r1 = seededRand(42);
  for (let i = 0; i < 700; i++) {
    const x = r1() * 256;
    const y = r1() * 256;
    const rad = 4 + r1() * 20;
    const light = r1() > 0.42;
    snowCtx.fillStyle = light
      ? `rgba(228, 236, 245, ${0.14 + r1() * 0.14})`
      : `rgba(112, 128, 148, ${0.10 + r1() * 0.12})`;
    snowCtx.beginPath();
    snowCtx.arc(x, y, rad, 0, Math.PI * 2);
    snowCtx.fill();
  }
  const snowGround = finalize(new THREE.CanvasTexture(snowC), 16, 16, true);

  // 2. 1024×1024 7-Biome World Terrain Splat Map covering [-120, 120] on X and Z
  const TSIZE = 1024;
  const WORLD_SPAN = 240;
  const toU = (wx: number) => ((wx + WORLD_SPAN * 0.5) / WORLD_SPAN) * TSIZE;
  const toV = (wz: number) => ((wz + WORLD_SPAN * 0.5) / WORLD_SPAN) * TSIZE;
  const [terC, terCtx] = makeCanvas(TSIZE, TSIZE);

  // Base rich emerald mountain-meadow wash
  terCtx.fillStyle = '#3f5f47';
  terCtx.fillRect(0, 0, TSIZE, TSIZE);

  const paintBiome = (wx: number, wz: number, radiusWorld: number, innerHex: string, midHex: string, alpha = 1) => {
    const cx = toU(wx);
    const cy = toV(wz);
    const pr = (radiusWorld / WORLD_SPAN) * TSIZE;
    const grad = terCtx.createRadialGradient(cx, cy, pr * 0.14, cx, cy, pr);
    grad.addColorStop(0, innerHex);
    grad.addColorStop(0.58, midHex);
    grad.addColorStop(1, 'rgba(63, 95, 71, 0)');
    terCtx.save();
    terCtx.globalAlpha = alpha;
    terCtx.fillStyle = grad;
    terCtx.beginPath();
    terCtx.arc(cx, cy, pr, 0, Math.PI * 2);
    terCtx.fill();
    terCtx.restore();
  };

  // Paint all 7 biomes cleanly in rich, non-glaring sunlit wuxia palette
  paintBiome(0, 0, 50, '#7c8a91', '#566b64', 0.96);         // Tuyết Lạc Sơn Trang — antique slate-frost courtyard
  paintBiome(46, -12, 48, '#8d9ca3', '#5c7570', 0.96);      // Tuyết Nguyệt Thành — cool jade-stone & petal drifts
  paintBiome(46, -12, 26, '#c4869e', 'rgba(196,134,158,0)', 0.58); // Fallen peach blossom carpet
  paintBiome(-48, -14, 48, '#66707a', '#485452', 0.96);     // Vô Song Thành — forged dark slate & moss
  paintBiome(0, -54, 50, '#8c8070', '#5e6456', 0.96);       // Thành Thê Lương — warm royal sandstone
  paintBiome(44, -58, 44, '#5a4d70', '#3d3c57', 0.96);      // Thiên Ngoại Thiên — twilight orchid stone
  paintBiome(42, 44, 52, '#3d6e46', '#2b5236', 0.98);       // Nam Quyết — lush emerald bamboo valley
  paintBiome(-46, 44, 50, '#a37c4d', '#7a5c3a', 0.98);      // Tây Vực — golden desert sandstone

  // Organic painted winding stone highways between regions
  const drawPath = (x1: number, z1: number, x2: number, z2: number, wPx: number, color: string) => {
    terCtx.save();
    terCtx.strokeStyle = color;
    terCtx.lineWidth = wPx;
    terCtx.lineCap = 'round';
    terCtx.globalAlpha = 0.78;
    terCtx.beginPath();
    terCtx.moveTo(toU(x1), toV(z1));
    const mx = (x1 + x2) * 0.5 + (z2 - z1) * 0.08;
    const mz = (z1 + z2) * 0.5 - (x2 - x1) * 0.08;
    terCtx.quadraticCurveTo(toU(mx), toV(mz), toU(x2), toV(z2));
    terCtx.stroke();
    terCtx.restore();
  };
  drawPath(0, 0, 46, -12, 24, '#c7bfb0');
  drawPath(0, 0, -48, -14, 24, '#b5b8ba');
  drawPath(0, 0, 0, -54, 26, '#d4c9b6');
  drawPath(0, -54, 44, -58, 22, '#b0a6b8');
  drawPath(46, -12, 44, -58, 20, '#b5b4c4');
  drawPath(0, 0, 42, 44, 22, '#b8b29b');
  drawPath(0, 0, -46, 44, 22, '#c9ab80');

  // Subtle surface grain / snow drifts / sand ripples / moss flecks
  const rt = seededRand(888);
  for (let i = 0; i < 6500; i++) {
    const px = rt() * TSIZE;
    const py = rt() * TSIZE;
    const rad = 1.5 + rt() * 6.5;
    terCtx.fillStyle =
      rt() > 0.48
        ? `rgba(240, 245, 252, ${0.02 + rt() * 0.045})`
        : `rgba(18, 24, 34, ${0.03 + rt() * 0.06})`;
    terCtx.beginPath();
    terCtx.ellipse(px, py, rad * 1.4, rad * 0.8, rt() * Math.PI, 0, Math.PI * 2);
    terCtx.fill();
  }
  const worldTerrainMap = finalize(new THREE.CanvasTexture(terC), 1, 1, true, true);

  // 3. Temple stone courtyard flagstones + paired Bump Map
  const [stoneC, stoneCtx] = makeCanvas(256, 256);
  const [stoneBC, stoneBCtx] = makeCanvas(256, 256);
  stoneCtx.fillStyle = '#4c5664';
  stoneCtx.fillRect(0, 0, 256, 256);
  stoneBCtx.fillStyle = '#202020';
  stoneBCtx.fillRect(0, 0, 256, 256);
  const r2 = seededRand(99);
  const rows = 4;
  const cols = 4;
  const cw = 256 / cols;
  const ch = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : cw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const shade = 86 + Math.floor(r2() * 34);
      const bShade = 155 + Math.floor(r2() * 65);
      stoneCtx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 11})`;
      stoneCtx.fillRect(c * cw + offset + 3, r * ch + 3, cw - 6, ch - 6);
      stoneBCtx.fillStyle = `rgb(${bShade}, ${bShade}, ${bShade})`;
      stoneBCtx.fillRect(c * cw + offset + 3, r * ch + 3, cw - 6, ch - 6);
      // subtle beveled highlight rim
      stoneCtx.strokeStyle = 'rgba(225, 232, 240, 0.14)';
      stoneCtx.lineWidth = 1.5;
      stoneCtx.strokeRect(c * cw + offset + 3.5, r * ch + 3.5, cw - 7, ch - 7);
      for (let s = 0; s < 18; s++) {
        const sx = c * cw + offset + 5 + r2() * (cw - 10);
        const sy = r * ch + 5 + r2() * (ch - 10);
        const sw = 2 + r2() * 4;
        stoneCtx.fillStyle = r2() > 0.5 ? 'rgba(228,234,240,0.09)' : 'rgba(22,28,36,0.14)';
        stoneCtx.fillRect(sx, sy, sw, sw);
        stoneBCtx.fillStyle = r2() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(30,30,30,0.16)';
        stoneBCtx.fillRect(sx, sy, sw, sw);
      }
    }
  }
  const stoneCourtyard = finalize(new THREE.CanvasTexture(stoneC), 4, 4, true);
  const stoneBump = finalize(new THREE.CanvasTexture(stoneBC), 4, 4, false);

  // 4. Dark lacquered timber grain + Bump
  const [woodC, woodCtx] = makeCanvas(256, 256);
  const [woodBC, woodBCtx] = makeCanvas(256, 256);
  woodCtx.fillStyle = '#3b2319';
  woodCtx.fillRect(0, 0, 256, 256);
  woodBCtx.fillStyle = '#808080';
  woodBCtx.fillRect(0, 0, 256, 256);
  const r3 = seededRand(77);
  for (let y = 0; y < 256; y += 2) {
    const tone = Math.floor(r3() * 24);
    woodCtx.fillStyle = `rgba(${78 + tone}, ${46 + tone * 0.5}, ${30 + tone * 0.4}, 0.52)`;
    woodCtx.fillRect(0, y, 256, 2);
    const bt = 95 + tone * 3;
    woodBCtx.fillStyle = `rgb(${bt},${bt},${bt})`;
    woodBCtx.fillRect(0, y, 256, 2);
  }
  for (let i = 0; i < 6; i++) {
    woodCtx.fillStyle = 'rgba(20, 10, 6, 0.55)';
    woodCtx.fillRect(0, i * 42 + 20, 256, 2);
    woodBCtx.fillStyle = '#252525';
    woodBCtx.fillRect(0, i * 42 + 20, 256, 2);
  }
  const darkWood = finalize(new THREE.CanvasTexture(woodC), 2, 2, true);
  const woodBump = finalize(new THREE.CanvasTexture(woodBC), 2, 2, false);

  // 5. Curved glazed roof tiles with frost highlight + Bump
  const [roofC, roofCtx] = makeCanvas(256, 256);
  const [roofBC, roofBCtx] = makeCanvas(256, 256);
  roofCtx.fillStyle = '#1b2633';
  roofCtx.fillRect(0, 0, 256, 256);
  roofBCtx.fillStyle = '#404040';
  roofBCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    const grad = roofCtx.createLinearGradient(x, 0, x + 16, 0);
    grad.addColorStop(0, '#101822');
    grad.addColorStop(0.5, '#3b4f68');
    grad.addColorStop(1, '#0e151f');
    roofCtx.fillStyle = grad;
    roofCtx.fillRect(x, 0, 16, 256);

    const bgrad = roofBCtx.createLinearGradient(x, 0, x + 16, 0);
    bgrad.addColorStop(0, '#222222');
    bgrad.addColorStop(0.5, '#e8e8e8');
    bgrad.addColorStop(1, '#222222');
    roofBCtx.fillStyle = bgrad;
    roofBCtx.fillRect(x, 0, 16, 256);
  }
  for (let y = 0; y < 256; y += 24) {
    roofCtx.fillStyle = 'rgba(225, 236, 248, 0.28)';
    roofCtx.fillRect(0, y, 256, 3);
    roofCtx.fillStyle = 'rgba(6, 10, 16, 0.45)';
    roofCtx.fillRect(0, y + 3, 256, 2);
    roofBCtx.fillStyle = '#ffffff';
    roofBCtx.fillRect(0, y, 256, 2);
    roofBCtx.fillStyle = '#101010';
    roofBCtx.fillRect(0, y + 2, 256, 3);
  }
  const roofTiles = finalize(new THREE.CanvasTexture(roofC), 3, 2, true);
  const roofBump = finalize(new THREE.CanvasTexture(roofBC), 3, 2, false);

  // 6. Brushed engraved gold
  const [goldC, goldCtx] = makeCanvas(256, 256);
  goldCtx.fillStyle = '#d4a442';
  goldCtx.fillRect(0, 0, 256, 256);
  const r4 = seededRand(123);
  for (let y = 0; y < 256; y++) {
    const alpha = 0.06 + r4() * 0.09;
    goldCtx.fillStyle = r4() > 0.5 ? `rgba(255,238,176,${alpha})` : `rgba(142,92,20,${alpha})`;
    goldCtx.fillRect(0, y, 256, 1);
  }
  goldCtx.strokeStyle = 'rgba(98, 64, 16, 0.55)';
  goldCtx.lineWidth = 4;
  goldCtx.strokeRect(12, 12, 232, 232);
  goldCtx.strokeRect(24, 24, 208, 208);
  goldCtx.strokeStyle = 'rgba(255, 240, 190, 0.25)';
  goldCtx.lineWidth = 2;
  goldCtx.strokeRect(36, 36, 184, 184);
  const goldBrushed = finalize(new THREE.CanvasTexture(goldC), 1, 1, true);

  // 7. Aged bronze patina
  const [bronzeC, bronzeCtx] = makeCanvas(256, 256);
  bronzeCtx.fillStyle = '#615139';
  bronzeCtx.fillRect(0, 0, 256, 256);
  const r5 = seededRand(321);
  for (let i = 0; i < 460; i++) {
    bronzeCtx.fillStyle = r5() > 0.35 ? 'rgba(138, 114, 72, 0.16)' : 'rgba(58, 98, 86, 0.18)';
    bronzeCtx.beginPath();
    bronzeCtx.arc(r5() * 256, r5() * 256, 4 + r5() * 14, 0, Math.PI * 2);
    bronzeCtx.fill();
  }
  const bronzeMetal = finalize(new THREE.CanvasTexture(bronzeC), 1, 1, true);

  // 8. Jade lake water surface
  const [waterC, waterCtx] = makeCanvas(256, 256);
  waterCtx.fillStyle = '#183f4a';
  waterCtx.fillRect(0, 0, 256, 256);
  const r6 = seededRand(204);
  for (let i = 0; i < 220; i++) {
    const x = r6() * 256;
    const y = r6() * 256;
    waterCtx.strokeStyle = `rgba(128, 205, 214, ${0.07 + r6() * 0.09})`;
    waterCtx.lineWidth = 1.5;
    waterCtx.beginPath();
    waterCtx.ellipse(x, y, 10 + r6() * 18, 2 + r6() * 4, 0, 0, Math.PI * 2);
    waterCtx.stroke();
  }
  const waterSurface = finalize(new THREE.CanvasTexture(waterC), 3, 3, true);

  // 9. Rich embroidered silk brocade weave with dragon-cloud scroll & gold hem border
  const [silkC, silkCtx] = makeCanvas(512, 512);
  silkCtx.fillStyle = '#ffffff';
  silkCtx.fillRect(0, 0, 512, 512);
  // diagonal sheen weave
  silkCtx.strokeStyle = 'rgba(0,0,0,0.045)';
  silkCtx.lineWidth = 1.5;
  for (let i = -512; i < 1024; i += 8) {
    silkCtx.beginPath();
    silkCtx.moveTo(i, 0);
    silkCtx.lineTo(i + 512, 512);
    silkCtx.stroke();
  }
  // woven damask vertical satin sheen bands
  for (let x = 0; x < 512; x += 64) {
    const sg = silkCtx.createLinearGradient(x, 0, x + 64, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.5, 'rgba(255,255,255,0.09)');
    sg.addColorStop(1, 'rgba(0,0,0,0.05)');
    silkCtx.fillStyle = sg;
    silkCtx.fillRect(x, 0, 64, 512);
  }
  // ornate auspicious cloud & lotus medallions
  silkCtx.strokeStyle = 'rgba(255, 232, 168, 0.36)';
  silkCtx.lineWidth = 2.6;
  for (let gy = 48; gy < 430; gy += 96) {
    for (let gx = 48; gx < 512; gx += 96) {
      const ox = (Math.floor(gy / 96) % 2) * 48;
      const cx = (gx + ox) % 512;
      silkCtx.beginPath();
      silkCtx.arc(cx, gy, 22, 0, Math.PI * 1.45);
      silkCtx.stroke();
      silkCtx.beginPath();
      silkCtx.arc(cx + 12, gy - 7, 12, Math.PI * 0.2, Math.PI * 1.6);
      silkCtx.stroke();
      silkCtx.beginPath();
      silkCtx.arc(cx - 10, gy + 8, 9, Math.PI * 0.8, Math.PI * 2.1);
      silkCtx.stroke();
    }
  }
  // soft top-to-bottom fabric shading gradient
  const hemGrad = silkCtx.createLinearGradient(0, 0, 0, 512);
  hemGrad.addColorStop(0, 'rgba(255,255,255,0.08)');
  hemGrad.addColorStop(0.68, 'rgba(0,0,0,0.06)');
  hemGrad.addColorStop(0.9, 'rgba(0,0,0,0.22)');
  hemGrad.addColorStop(1, 'rgba(0,0,0,0.34)');
  silkCtx.fillStyle = hemGrad;
  silkCtx.fillRect(0, 0, 512, 512);
  // intricate embroidered gold border trim at bottom edge
  silkCtx.fillStyle = 'rgba(235, 194, 96, 0.58)';
  silkCtx.fillRect(0, 466, 512, 7);
  silkCtx.fillRect(0, 498, 512, 6);
  silkCtx.strokeStyle = 'rgba(248, 214, 124, 0.65)';
  silkCtx.lineWidth = 3;
  for (let gx = 0; gx < 512; gx += 32) {
    silkCtx.strokeRect(gx + 6, 477, 20, 17);
    silkCtx.beginPath();
    silkCtx.moveTo(gx + 16, 477);
    silkCtx.lineTo(gx + 26, 485.5);
    silkCtx.lineTo(gx + 16, 494);
    silkCtx.lineTo(gx + 6, 485.5);
    silkCtx.closePath();
    silkCtx.stroke();
  }
  const silkPattern = finalize(new THREE.CanvasTexture(silkC), 1, 1, true);

  // 10. High-resolution painted wuxia hero face texture
  const [faceC, faceCtx] = makeCanvas(512, 512);
  faceCtx.fillStyle = '#e2be9e';
  faceCtx.fillRect(0, 0, 512, 512);
  // luminous forehead & cheekbone soft highlight
  const faceLight = faceCtx.createRadialGradient(256, 205, 18, 256, 240, 210);
  faceLight.addColorStop(0, 'rgba(255, 244, 232, 0.55)');
  faceLight.addColorStop(0.65, 'rgba(240, 205, 178, 0.08)');
  faceLight.addColorStop(1, 'rgba(196, 146, 118, 0.34)');
  faceCtx.fillStyle = faceLight;
  faceCtx.fillRect(0, 0, 512, 512);
  // delicate rosy cheek tint
  for (const bx of [162, 350]) {
    const blush = faceCtx.createRadialGradient(bx, 304, 8, bx, 304, 58);
    blush.addColorStop(0, 'rgba(226, 134, 128, 0.28)');
    blush.addColorStop(1, 'rgba(226, 134, 128, 0)');
    faceCtx.fillStyle = blush;
    faceCtx.fillRect(bx - 64, 240, 128, 128);
  }
  // sharp sword eyebrows (剑眉)
  faceCtx.strokeStyle = '#181a24';
  faceCtx.lineWidth = 7.5;
  faceCtx.lineCap = 'round';
  faceCtx.beginPath();
  faceCtx.moveTo(132, 214);
  faceCtx.quadraticCurveTo(186, 198, 226, 216);
  faceCtx.moveTo(380, 214);
  faceCtx.quadraticCurveTo(326, 198, 286, 216);
  faceCtx.stroke();
  // luminous stylized phoenix eyes with double-eyelid crease & bright glint
  const drawEye = (cx: number, dir: number) => {
    // subtle upper eyeshadow wash
    faceCtx.fillStyle = 'rgba(165, 102, 92, 0.22)';
    faceCtx.beginPath();
    faceCtx.ellipse(cx, 246, 36, 16, dir * -0.1, 0, Math.PI * 2);
    faceCtx.fill();
    // sclera
    faceCtx.fillStyle = '#fcfaf6';
    faceCtx.beginPath();
    faceCtx.ellipse(cx, 254, 28, 12.5, dir * -0.09, 0, Math.PI * 2);
    faceCtx.fill();
    // rich amber-obsidian iris gradient
    const iris = faceCtx.createLinearGradient(cx, 240, cx, 268);
    iris.addColorStop(0, '#101522');
    iris.addColorStop(0.58, '#283852');
    iris.addColorStop(1, '#58483c');
    faceCtx.fillStyle = iris;
    faceCtx.beginPath();
    faceCtx.arc(cx, 253, 11.5, 0, Math.PI * 2);
    faceCtx.fill();
    // specular eye highlights
    faceCtx.fillStyle = '#ffffff';
    faceCtx.beginPath();
    faceCtx.arc(cx - 4, 248.5, 3.8, 0, Math.PI * 2);
    faceCtx.arc(cx + 4.2, 258, 1.8, 0, Math.PI * 2);
    faceCtx.fill();
    // dramatic winged upper eyeliner
    faceCtx.strokeStyle = '#12141d';
    faceCtx.lineWidth = 5.2;
    faceCtx.beginPath();
    faceCtx.moveTo(cx - 28 * dir, 256);
    faceCtx.quadraticCurveTo(cx, 236, cx + 34 * dir, 247);
    faceCtx.stroke();
    // delicate double eyelid line
    faceCtx.strokeStyle = 'rgba(115, 76, 62, 0.45)';
    faceCtx.lineWidth = 2;
    faceCtx.beginPath();
    faceCtx.moveTo(cx - 24 * dir, 242);
    faceCtx.quadraticCurveTo(cx, 229, cx + 26 * dir, 237);
    faceCtx.stroke();
  };
  drawEye(188, -1);
  drawEye(324, 1);
  // refined nose bridge shadow + tip highlight
  faceCtx.strokeStyle = 'rgba(150, 98, 76, 0.36)';
  faceCtx.lineWidth = 3.6;
  faceCtx.beginPath();
  faceCtx.moveTo(256, 256);
  faceCtx.lineTo(251, 314);
  faceCtx.lineTo(262, 319);
  faceCtx.stroke();
  faceCtx.fillStyle = 'rgba(255,248,238,0.52)';
  faceCtx.beginPath();
  faceCtx.ellipse(256, 308, 6, 9, 0, 0, Math.PI * 2);
  faceCtx.fill();
  // sculpted calm painted lips
  const lipG = faceCtx.createLinearGradient(228, 354, 284, 372);
  lipG.addColorStop(0, '#be6a64');
  lipG.addColorStop(0.5, '#d47c78');
  lipG.addColorStop(1, '#b8625d');
  faceCtx.fillStyle = lipG;
  faceCtx.beginPath();
  faceCtx.moveTo(228, 358);
  faceCtx.quadraticCurveTo(246, 349, 256, 355);
  faceCtx.quadraticCurveTo(266, 349, 284, 358);
  faceCtx.quadraticCurveTo(256, 373, 228, 358);
  faceCtx.fill();
  faceCtx.strokeStyle = 'rgba(128, 56, 56, 0.52)';
  faceCtx.lineWidth = 2.4;
  faceCtx.beginPath();
  faceCtx.moveTo(230, 358);
  faceCtx.quadraticCurveTo(256, 363, 282, 358);
  faceCtx.stroke();
  const faceMap = finalize(new THREE.CanvasTexture(faceC), 1, 1, true, true);

  // 11. Martial arts foot formation / Bagua rune aura ring
  const [auraC, auraCtx] = makeCanvas(256, 256);
  auraCtx.clearRect(0, 0, 256, 256);
  auraCtx.save();
  auraCtx.translate(128, 128);
  const radG = auraCtx.createRadialGradient(0, 0, 68, 0, 0, 124);
  radG.addColorStop(0, 'rgba(255,255,255,0)');
  radG.addColorStop(0.5, 'rgba(255,255,255,0.65)');
  radG.addColorStop(0.75, 'rgba(255,255,255,0.12)');
  radG.addColorStop(1, 'rgba(255,255,255,0)');
  auraCtx.fillStyle = radG;
  auraCtx.beginPath();
  auraCtx.arc(0, 0, 124, 0, Math.PI * 2);
  auraCtx.fill();
  auraCtx.strokeStyle = 'rgba(255,255,255,0.92)';
  auraCtx.lineWidth = 3;
  auraCtx.beginPath();
  auraCtx.arc(0, 0, 102, 0, Math.PI * 2);
  auraCtx.stroke();
  auraCtx.lineWidth = 1.6;
  auraCtx.beginPath();
  auraCtx.arc(0, 0, 82, 0, Math.PI * 2);
  auraCtx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    auraCtx.save();
    auraCtx.rotate(a);
    auraCtx.fillStyle = 'rgba(255,255,255,0.85)';
    auraCtx.fillRect(-10, -96, 20, 3);
    if (i % 2 === 0) {
      auraCtx.fillRect(-10, -90, 8, 2.5);
      auraCtx.fillRect(2, -90, 8, 2.5);
    } else {
      auraCtx.fillRect(-10, -90, 20, 2.5);
    }
    auraCtx.fillRect(-2, -115, 4, 10);
    auraCtx.restore();
  }
  auraCtx.restore();
  const auraRune = new THREE.CanvasTexture(auraC);
  auraRune.colorSpace = THREE.SRGBColorSpace;
  all.push(auraRune);

  // 12. Soft peach petal sprite
  const [petC, petCtx] = makeCanvas(64, 64);
  petCtx.clearRect(0, 0, 64, 64);
  petCtx.save();
  petCtx.translate(32, 32);
  petCtx.rotate(0.45);
  const pg = petCtx.createRadialGradient(-4, -4, 2, 0, 0, 24);
  pg.addColorStop(0, '#fff4f7');
  pg.addColorStop(0.65, '#f6a8bf');
  pg.addColorStop(1, 'rgba(246, 150, 180, 0)');
  petCtx.fillStyle = pg;
  petCtx.beginPath();
  petCtx.ellipse(0, 0, 18, 11, 0, 0, Math.PI * 2);
  petCtx.fill();
  petCtx.restore();
  const petalSprite = new THREE.CanvasTexture(petC);
  petalSprite.colorSpace = THREE.SRGBColorSpace;
  all.push(petalSprite);

  // 13. Soft radial contact shadow
  const [shC, shCtx] = makeCanvas(128, 128);
  const shGrad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(5, 8, 16, 0.7)');
  shGrad.addColorStop(0.6, 'rgba(5, 8, 16, 0.28)');
  shGrad.addColorStop(1, 'rgba(5, 8, 16, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  all.push(contactShadow);

  // 14. Soft radial glow sprite
  const [glC, glCtx] = makeCanvas(128, 128);
  const glGrad = glCtx.createRadialGradient(64, 64, 2, 64, 64, 60);
  glGrad.addColorStop(0, 'rgba(255, 250, 235, 1)');
  glGrad.addColorStop(0.32, 'rgba(255, 240, 200, 0.48)');
  glGrad.addColorStop(1, 'rgba(255, 220, 160, 0)');
  glCtx.fillStyle = glGrad;
  glCtx.fillRect(0, 0, 128, 128);
  const softGlow = new THREE.CanvasTexture(glC);
  softGlow.colorSpace = THREE.SRGBColorSpace;
  all.push(softGlow);

  // 15. Alpha-cutout peach blossom canopy cluster (airy painted flowers)
  const [blC, blCtx] = makeCanvas(256, 256);
  blCtx.clearRect(0, 0, 256, 256);
  const rb = seededRand(515);
  // delicate dark twigs
  blCtx.strokeStyle = '#5a3a30';
  blCtx.lineWidth = 3;
  blCtx.lineCap = 'round';
  for (let t = 0; t < 5; t++) {
    const a = (t / 5) * Math.PI * 2 + rb() * 0.5;
    blCtx.beginPath();
    blCtx.moveTo(128, 134);
    blCtx.quadraticCurveTo(128 + Math.cos(a) * 44, 128 + Math.sin(a) * 44, 128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
    blCtx.stroke();
  }
  // 52 layered 5-petal peach blossoms
  for (let i = 0; i < 52; i++) {
    const ang = rb() * Math.PI * 2;
    const dist = Math.sqrt(rb()) * 94;
    const fx = 128 + Math.cos(ang) * dist;
    const fy = 128 + Math.sin(ang) * dist * 0.92;
    const size = 11 + rb() * 14;
    const tone = rb();
    const outerCol = tone > 0.6 ? '#ffe4ec' : tone > 0.25 ? '#f9a9c4' : '#eb7ea4';
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2 + rb() * 0.4;
      blCtx.fillStyle = outerCol;
      blCtx.beginPath();
      blCtx.ellipse(
        fx + Math.cos(pa) * size * 0.55,
        fy + Math.sin(pa) * size * 0.55,
        size * 0.55,
        size * 0.36,
        pa,
        0,
        Math.PI * 2,
      );
      blCtx.fill();
    }
    blCtx.fillStyle = tone > 0.5 ? '#ffe8a8' : '#d65279';
    blCtx.beginPath();
    blCtx.arc(fx, fy, size * 0.19, 0, Math.PI * 2);
    blCtx.fill();
  }
  const blossomCluster = finalize(new THREE.CanvasTexture(blC), 1, 1, true, true);

  // 16. Alpha-cutout lush pine needle spray with sunlit jade tips
  const [pnC, pnCtx] = makeCanvas(256, 256);
  pnCtx.clearRect(0, 0, 256, 256);
  const rp = seededRand(717);
  for (let i = 0; i < 160; i++) {
    const ang = rp() * Math.PI * 2;
    const dist = Math.sqrt(rp()) * 84;
    const cx = 128 + Math.cos(ang) * dist;
    const cy = 128 + Math.sin(ang) * dist;
    const shade = rp();
    pnCtx.strokeStyle = shade > 0.68 ? '#4c8266' : shade > 0.3 ? '#2c5b48' : '#1b3d30';
    pnCtx.lineWidth = 3.2;
    pnCtx.lineCap = 'round';
    for (let n = 0; n < 5; n++) {
      const na = ang + (rp() - 0.5) * 1.4;
      const len = 14 + rp() * 18;
      pnCtx.beginPath();
      pnCtx.moveTo(cx, cy);
      pnCtx.lineTo(cx + Math.cos(na) * len, cy + Math.sin(na) * len);
      pnCtx.stroke();
    }
  }
  const pineFoliage = finalize(new THREE.CanvasTexture(pnC), 1, 1, true, true);

  // 17. Imperial blue-slate & antique-gold courtyard medallion (rich regal contrast, zero glare)
  const [cmC, cmCtx] = makeCanvas(1536, 1536);
  cmCtx.scale(3, 3);
  cmCtx.fillStyle = '#5c6673';
  cmCtx.fillRect(0, 0, 512, 512);
  cmCtx.save();
  cmCtx.translate(256, 256);
  // radial stone seams
  cmCtx.strokeStyle = 'rgba(28, 34, 44, 0.55)';
  cmCtx.lineWidth = 2.4;
  for (let r = 56; r <= 248; r += 38) {
    cmCtx.beginPath();
    cmCtx.arc(0, 0, r, 0, Math.PI * 2);
    cmCtx.stroke();
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    cmCtx.beginPath();
    cmCtx.moveTo(Math.cos(a) * 56, Math.sin(a) * 56);
    cmCtx.lineTo(Math.cos(a) * 248, Math.sin(a) * 248);
    cmCtx.stroke();
  }
  // golden inlaid concentric rings
  cmCtx.strokeStyle = '#c89e48';
  cmCtx.lineWidth = 7;
  cmCtx.beginPath();
  cmCtx.arc(0, 0, 236, 0, Math.PI * 2);
  cmCtx.stroke();
  cmCtx.lineWidth = 4;
  cmCtx.beginPath();
  cmCtx.arc(0, 0, 148, 0, Math.PI * 2);
  cmCtx.stroke();
  // deep jade inlaid inner compass ring
  cmCtx.fillStyle = 'rgba(38, 92, 86, 0.45)';
  cmCtx.beginPath();
  cmCtx.arc(0, 0, 146, 0, Math.PI * 2);
  cmCtx.fill();
  // 8-point imperial lotus star
  cmCtx.fillStyle = 'rgba(208, 162, 72, 0.68)';
  for (let i = 0; i < 8; i++) {
    cmCtx.save();
    cmCtx.rotate((i / 8) * Math.PI * 2);
    cmCtx.beginPath();
    cmCtx.moveTo(0, -142);
    cmCtx.quadraticCurveTo(22, -74, 0, -24);
    cmCtx.quadraticCurveTo(-22, -74, 0, -142);
    cmCtx.fill();
    cmCtx.restore();
  }
  // center carved Taiji-gold seal
  cmCtx.fillStyle = '#c8d0d8';
  cmCtx.beginPath();
  cmCtx.arc(0, 0, 52, 0, Math.PI * 2);
  cmCtx.fill();
  cmCtx.fillStyle = '#223244';
  cmCtx.beginPath();
  cmCtx.arc(0, 0, 44, Math.PI * 0.5, Math.PI * 1.5);
  cmCtx.arc(0, -22, 22, Math.PI * 1.5, Math.PI * 0.5, true);
  cmCtx.arc(0, 22, 22, Math.PI * 1.5, Math.PI * 0.5);
  cmCtx.fill();
  cmCtx.fillStyle = '#d4a442';
  cmCtx.beginPath();
  cmCtx.arc(0, -22, 7, 0, Math.PI * 2);
  cmCtx.arc(0, 22, 7, 0, Math.PI * 2);
  cmCtx.fill();
  cmCtx.restore();
  // Tile the slate grain over the inlay to make it read as part of the plaza.
  cmCtx.globalCompositeOperation = 'overlay';
  cmCtx.globalAlpha = 0.46;
  for (let x = 0; x < 512; x += 128) {
    for (let y = 0; y < 512; y += 128) cmCtx.drawImage(stoneC, x, y, 128, 128);
  }
  const courtyardMedallion = finalize(new THREE.CanvasTexture(cmC), 1, 1, true, true);

  // 18. Imperial archway carved golden-lacquer plaque ("TUYẾT LẠC")
  const [pqC, pqCtx] = makeCanvas(512, 128);
  pqCtx.fillStyle = '#182438';
  pqCtx.fillRect(0, 0, 512, 128);
  pqCtx.strokeStyle = '#e0b14d';
  pqCtx.lineWidth = 8;
  pqCtx.strokeRect(8, 8, 496, 112);
  pqCtx.strokeStyle = 'rgba(245, 214, 134, 0.55)';
  pqCtx.lineWidth = 2;
  pqCtx.strokeRect(18, 18, 476, 92);
  pqCtx.fillStyle = '#f8d57a';
  pqCtx.font = 'bold 56px Georgia, serif';
  pqCtx.textAlign = 'center';
  pqCtx.textBaseline = 'middle';
  pqCtx.shadowColor = 'rgba(0,0,0,0.65)';
  pqCtx.shadowBlur = 8;
  pqCtx.fillText('TUYẾT LẠC', 256, 66);
  const archPlaque = finalize(new THREE.CanvasTexture(pqC), 1, 1, true, true);

  const loader = new THREE.TextureLoader();
  const loadColor = (url: string) => {
    const texture = loader.load(url);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, maxAnisotropy);
    all.push(texture);
    return texture;
  };
  return {
    faces: loadColor(facesUrl),
    ornaments: loadColor(ornamentsUrl),
    landscape: loadColor(landscapeUrl),
    snowGround,
    worldTerrainMap,
    stoneCourtyard,
    stoneBump,
    darkWood,
    woodBump,
    roofTiles,
    roofBump,
    goldBrushed,
    bronzeMetal,
    waterSurface,
    silkPattern,
    faceMap,
    auraRune,
    petalSprite,
    contactShadow,
    softGlow,
    blossomCluster,
    pineFoliage,
    courtyardMedallion,
    archPlaque,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
