import { PortraitPass } from './portrait.ts';
import { createLoiGiaRig } from './loiGia.js';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  createCloudSea,
  createImperialArchway,
  createJadePondWater,
  createKarstMountainRange,
  createWavingBanner,
  createWuxiaSkyDome,
  type BannerFlag,
  type CloudSeaSystem,
  type JadePondSystem,
  type SkySystem,
} from './atmosphere.ts';
import { loadCustomHeroGlb, type CustomGlbRig } from './modelLoader.ts';
import {
  MASTERS,
  MONSTER_SPAWNS,
  REALMS,
  REGIONS,
  TEMPLE_INTERACTABLES,
  findRegionAt,
  getClan,
  type ClanInfo,
  type LanternRecord,
  type MasterNpc,
  type MonsterSpawnDef,
  type OnlinePlayerSnapshot,
  type OutfitStyle,
  type PlayerPose,
  type RegionInfo,
  type SkillDef,
  type TempleInteractable,
  type TimeOfDay,
  type WeaponType,
} from '../shared/lore.ts';

export interface HeroAppearance {
  weapon: WeaponType;
  outfitStyle: OutfitStyle;
  isFemale: boolean;
  hasHat?: boolean;
}
import { createProceduralTextures, type ProceduralTexturePack } from './textures.ts';
import {
  createBambooClump,
  createBellPavilion,
  createDangThienCac,
  createGoldenCoffin,
  createHanThuyTemple,
  createIncenseCauldron,
  createLanternProp,
  createLotusLanternMesh,
  createMartialArtistRig,
  createOuterHeavenShrine,
  createPeachTree,
  createPineTree,
  createSwordStele,
  createTheLuongGate,
  createTrainingDummy,
  createTuyetLacTavern,
  createVoSongSwordTomb,
  createWestTower,
  type CharacterRig,
} from './models.ts';

export interface ProjectedLabel {
  id: string;
  name: string;
  subtitle?: string;
  chatText?: string;
  kind: 'master' | 'player' | 'monster' | 'boss';
  x: number;
  y: number;
  hpRatio?: number;
  level?: number;
  isTargeted?: boolean;
}

export interface FloatTextEvent {
  id: string;
  text: string;
  x: number;
  y: number;
  tone: 'dmg' | 'crit' | 'player-hit' | 'heal' | 'xp' | 'loot';
}

export interface EnemyTargetSnapshot {
  id: string;
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  isBoss: boolean;
}

export interface MiniMapDot {
  id: string;
  x: number;
  z: number;
  kind: 'player' | 'remote' | 'master' | 'monster' | 'boss' | 'temple';
  label?: string;
}

export interface MiniMapSnapshot {
  px: number;
  pz: number;
  pyaw: number;
  dots: MiniMapDot[];
}

export interface WorldCallbacks {
  onMoveSync: (x: number, z: number, yaw: number, pose: PlayerPose) => void;
  onRegionChange: (region: RegionInfo) => void;
  onNearbyChange: (item: { kind: 'master'; master: MasterNpc } | { kind: 'temple'; temple: TempleInteractable } | null) => void;
  onLabelsUpdate: (labels: ProjectedLabel[]) => void;
  onTargetUpdate: (target: EnemyTargetSnapshot | null) => void;
  onFloatTexts: (events: FloatTextEvent[]) => void;
  onMiniMapUpdate: (map: MiniMapSnapshot) => void;
  onMonsterKilled: (def: MonsterSpawnDef) => void;
  onPlayerDamaged: (dmg: number, attackerName: string) => void;
  onContextLost: (lost: boolean) => void;
}

interface RemotePlayerEntry {
  rig: CharacterRig;
  data: OnlinePlayerSnapshot;
  tx: number;
  tz: number;
  tyaw: number;
}

interface EnemyRuntime {
  def: MonsterSpawnDef;
  rig: CharacterRig;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  alive: boolean;
  respawnAt: number;
  attackCooldown: number;
  hitFlashUntil: number;
  homeAngle: number;
}

interface VfxItem {
  obj: THREE.Object3D;
  kind: 'ring' | 'projectile' | 'sword' | 'slash' | 'pillar';
  age: number;
  life: number;
  sx: number;
  sy: number;
  sz: number;
  tx: number;
  ty: number;
  tz: number;
  maxScale: number;
}

const _tmpVec = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _targetBg = new THREE.Color('#121d30');
const _targetFog = new THREE.Color('#121d30');
const _zenithCol = new THREE.Color('#091426');
const _horizonCol = new THREE.Color('#273d5c');
const _sunCol = new THREE.Color('#fff0cf');
const _cloudCol = new THREE.Color('#9cb4cf');
const _sunDir = new THREE.Vector3(-0.36, 0.34, -0.87);
const _skyMixRef = new THREE.Color('#2d4766');
const _cloudMixRef = new THREE.Color('#d2e2f2');

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function isBlockedArea(x: number, z: number): boolean {
  // Small lotus pond in Thành Thê Lương outskirts
  if (Math.hypot(x - 16, z + 54) < 5.6) return true;
  // Hàn Thủy Tự small hall
  if (Math.hypot(x + 16, z + 56) < 4.8) return true;
  // Tuyết Lạc Tavern body
  if (Math.hypot(x + 10.5, z + 5.5) < 4.2) return true;
  // Đăng Thiên Các base
  if (Math.hypot(x - 51.0, z + 15.0) < 4.6) return true;
  // Vô Song sword dais center
  if (Math.hypot(x + 52.0, z + 16.0) < 2.8) return true;
  return false;
}

function createPlayerRig(
  clan: ClanInfo,
  options: Parameters<typeof createMartialArtistRig>[0],
  textures: Parameters<typeof createMartialArtistRig>[1],
): CharacterRig {
  if (clan.id === 'loi-gia' && options.outfitStyle === 'warrior') {
    return createLoiGiaRig(options, textures);
  }
  return createMartialArtistRig(options, textures);
}

export class KiemHanhWorld {
  private container: HTMLElement;
  private callbacks: WorldCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTexturePack;
  private isSoftwareGl: boolean;

  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private fog: THREE.FogExp2;

  private bellPivot: THREE.Group;
  private bellSwingVel = 0;
  private bellSwingAngle = 0;
  private addIncenseStickFn: () => void;

  private localRig: CharacterRig | null = null;
  private customGlbRig: CustomGlbRig | null = null;
  private lastClan: ClanInfo | null = null;
  private lastAppearance: HeroAppearance | null = null;
  private localX = 0;
  private localZ = 8;
  private localYaw = Math.PI;
  private localPose: PlayerPose = 'idle';
  private lastSyncedPose: PlayerPose = 'idle';
  private localRealmIndex = 0;
  private localPoseUntil = 0;
  private dashUntil = 0;
  private dashDir = { x: 0, z: -1 };
  private clickTarget: { x: number; z: number } | null = null;
  private destinationMarker: THREE.Mesh;
  private targetReticle: THREE.Mesh;
  private bossHalos: THREE.Mesh[] = [];

  private targetEnemyId: string | null = null;
  private autoCombat = false;
  private autoAttackTimer = 0;
  private playerAttackPower = 38;
  private playerCritPct = 10;

  private remotePlayers = new Map<string, RemotePlayerEntry>();
  private masterRigs: Array<{ profile: MasterNpc; rig: CharacterRig }> = [];
  private enemies: EnemyRuntime[] = [];
  private vfxList: VfxItem[] = [];
  private lanternEntries = new Map<string, { group: THREE.Group; data: LanternRecord; baseY: number }>();
  private lanternGroup = new THREE.Group();
  private skySystem: SkySystem;
  private cloudSea: CloudSeaSystem;
  private pondSystem: JadePondSystem | null = null;
  private banners: BannerFlag[] = [];
  private composer: EffectComposer | null = null;
  private portraitPass: PortraitPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private petalPoints: THREE.Points;
  private fireflyPoints: THREE.Points;
  private snowPoints: THREE.Points;

  private keys = new Set<string>();
  private orbitYaw = 0;
  private orbitPitch = 0.24;
  private orbitDist = 5.8;
  private isDragging = false;
  private dragMoved = false;
  private pointerDownPos = { x: 0, y: 0 };
  private lastPointer = { x: 0, y: 0 };
  private entered = false;
  private interactionBlocked = false;

  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private groundMesh: THREE.Mesh;

  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private lastSyncSent = 0;
  private lastLabelUpdate = 0;
  private lastMiniMapUpdate = 0;
  private lastNearbyKey = '';
  private lastRegionId = '';
  private timeMode: TimeOfDay = 'dawn';

  constructor(container: HTMLElement, callbacks: WorldCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#4a7eb5');
    this.fog = new THREE.FogExp2('#7aa3c7', 0.021);
    this.scene.fog = this.fog;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.34;
    pmrem.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(48, w / Math.max(h, 1), 0.25, 420);
    this.camera.position.set(8, 5.2, 13);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Atmospheric GLSL sky dome with radiant sun, clouds & stars at night
    this.skySystem = createWuxiaSkyDome(this.textures.landscape);
    this.scene.add(this.skySystem.mesh);

    // Sea of clouds wrapping distant karst valley base
    this.cloudSea = createCloudSea();
    this.scene.add(this.cloudSea.group);

    this.hemiLight = new THREE.HemisphereLight('#88b8e8', '#524436', 0.62);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#ffebd0', 1.48);
    this.keyLight.position.set(42, 46, 36);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(2048, 2048);
      this.keyLight.shadow.camera.left = -24;
      this.keyLight.shadow.camera.right = 24;
      this.keyLight.shadow.camera.top = 24;
      this.keyLight.shadow.camera.bottom = -24;
      this.keyLight.shadow.camera.near = 2;
      this.keyLight.shadow.camera.far = 210;
      this.keyLight.shadow.bias = -0.0004;
      this.keyLight.shadow.normalBias = 0.012;
    }
    this.scene.add(this.keyLight, this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight('#a4cfff', 1.04);
    this.rimLight.position.set(-46, 22, -42);
    this.scene.add(this.rimLight);

    const { ground, bellPivot, addStick } = this.buildWorldGeometry();
    this.groundMesh = ground;
    this.bellPivot = bellPivot;
    this.addIncenseStickFn = addStick;

    this.destinationMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.65, 24),
      new THREE.MeshBasicMaterial({
        color: '#f2c86b',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.destinationMarker.rotation.x = -Math.PI / 2;
    this.destinationMarker.position.y = 0.08;
    this.scene.add(this.destinationMarker);

    // Vivid ground target reticle ring underneath selected monster/Boss
    this.targetReticle = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({
        map: this.textures.auraRune,
        color: '#ff5c4a',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.targetReticle.rotation.x = -Math.PI / 2;
    this.targetReticle.position.y = 0.07;
    this.scene.add(this.targetReticle);

    this.scene.add(this.lanternGroup);
    this.snowPoints = this.buildSnowParticles();
    this.petalPoints = this.buildPeachPetals();
    this.fireflyPoints = this.buildSpiritFireflies();

    this.buildMasters();
    this.buildEnemies();

    if (this.renderer.extensions.has('EXT_color_buffer_float')) {
      this.composer = new EffectComposer(this.renderer);
      for (const target of [this.composer.readBuffer, this.composer.writeBuffer]) {
        target.depthTexture = new THREE.DepthTexture(target.width, target.height);
      }
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.portraitPass = new PortraitPass(this.camera);
      this.composer.addPass(this.portraitPass);
      if (!this.isSoftwareGl) {
        this.bloomPass = new UnrealBloomPass(
          new THREE.Vector2(w / 2, h / 2), 0.22, 0.36, 1.02,
        );
        this.composer.addPass(this.bloomPass);
      }
      this.composer.addPass(new OutputPass());
      if (!this.isSoftwareGl) this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.clock.start();
    this.tick();
  }

  private buildWorldGeometry() {
    const tex = this.textures;

    // Vast 240x240 sculpted 7-biome terrain (flat inside walkable valley, rolling foothills beyond)
    const groundGeo = new THREE.PlaneGeometry(240, 240, 72, 72);
    const gPos = groundGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < gPos.count; i++) {
      const lx = gPos.getX(i);
      const ly = gPos.getY(i);
      const dist = Math.hypot(lx, ly);
      if (dist > 78) {
        const edge = Math.min(1, (dist - 78) / 42);
        const h = edge * edge * 14.5 * (0.6 + 0.4 * Math.sin(lx * 0.09) * Math.cos(ly * 0.08));
        gPos.setZ(i, h);
      }
    }
    groundGeo.computeVertexNormals();

    const ground = new THREE.Mesh(
      groundGeo,
      new THREE.MeshStandardMaterial({
        map: tex.worldTerrainMap,
        bumpMap: tex.stoneBump,
        bumpScale: 0.025,
        roughness: 0.92,
        metalness: 0.02,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const addPlaza = (x: number, z: number, r: number, color: string) => {
      const m = new THREE.Mesh(
        new THREE.CircleGeometry(r, 40),
        new THREE.MeshStandardMaterial({
          map: tex.stoneCourtyard,
          bumpMap: tex.stoneBump,
          bumpScale: 0.06,
          color,
          roughness: 0.86,
          metalness: 0.05,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.03, z);
      m.receiveShadow = true;
      this.scene.add(m);

      // Decorative carved outer stone curb ring
      const curb = new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.16, 6, 48),
        new THREE.MeshStandardMaterial({ color: '#8f98a6', roughness: 0.82, metalness: 0.12 }),
      );
      curb.rotation.x = Math.PI / 2;
      curb.position.set(x, 0.06, z);
      this.scene.add(curb);
    };

    const addRoad = (x1: number, z1: number, x2: number, z2: number, w = 3.2) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const road = new THREE.Mesh(
        new THREE.PlaneGeometry(w, len),
        new THREE.MeshStandardMaterial({
          map: tex.stoneCourtyard,
          color: '#8f96a0',
          roughness: 0.92,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
      );
      road.rotation.x = -Math.PI / 2;
      road.rotation.z = -Math.atan2(dx, dz);
      road.position.set((x1 + x2) * 0.5, 0.025, (z1 + z2) * 0.5);
      road.receiveShadow = true;
      this.scene.add(road);
    };

    // Connecting roads across all 7 regions
    addRoad(0, 0, 46, -12, 3.2);
    addRoad(0, 0, -48, -14, 3.2);
    addRoad(0, 0, 0, -54, 3.4);
    addRoad(0, -54, 44, -58, 3.0);
    addRoad(46, -12, 44, -58, 2.8);
    addRoad(0, 0, 42, 44, 3.0);
    addRoad(0, 0, -46, 44, 3.0);

    // 1. Tuyết Lạc Sơn Trang (0, 0) — rich carved blue-slate marble plaza + grand archway
    addPlaza(0, 0, 18.5, '#7c8590');
    const medallion = new THREE.Mesh(
      new THREE.CircleGeometry(9.2, 48),
      new THREE.MeshStandardMaterial({
        map: tex.courtyardMedallion,
        bumpMap: tex.stoneBump,
        bumpScale: 0.042,
        roughness: 0.72,
        metalness: 0.14,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    medallion.rotation.x = -Math.PI / 2;
    medallion.position.set(0, 0.045, 0);
    medallion.receiveShadow = true;
    this.scene.add(medallion);
    const mainArch = createImperialArchway(tex);
    mainArch.position.set(0, 0, -14.5);
    this.scene.add(mainArch);
    const spawnPeachL = createPeachTree(tex);
    spawnPeachL.position.set(-9.2, 0, -11.5);
    spawnPeachL.scale.setScalar(1.22);
    this.scene.add(spawnPeachL);
    const spawnPeachR = createPeachTree(tex);
    spawnPeachR.position.set(9.2, 0, -11.5);
    spawnPeachR.scale.setScalar(1.22);
    this.scene.add(spawnPeachR);

    // Frame the approach with flowering boughs and warm palace lanterns.
    const lampSilk = new THREE.MeshStandardMaterial({
      map: tex.silkPattern, color: '#f22522', emissive: '#ff4208', emissiveIntensity: 0.45, roughness: 0.66,
    });
    const bronze = new THREE.MeshStandardMaterial({color:'#cd9145',metalness:0.65,roughness:0.32});
    const timber = new THREE.MeshStandardMaterial({map:tex.darkWood,color:'#642e24'});
    const glow = new THREE.SpriteMaterial({
      map:tex.softGlow,color:'#ff982e',blending:THREE.AdditiveBlending,
      transparent:true,opacity:0.36,depthWrite:false,
    });
    const lamp = new THREE.Group();
    const silk = new THREE.Mesh(new THREE.SphereGeometry(0.285, 24, 16), lampSilk);
    silk.scale.y = 1.29;
    lamp.add(silk);
    const rib = new THREE.TorusGeometry(.286,.0045,5,32);
    for (let i=0; i<6; i++) {
      const hoop = new THREE.Mesh(rib,bronze);
      hoop.rotation.y = i*Math.PI/6;
      hoop.scale.y = 1.29;
      lamp.add(hoop);
    }
    const footShadow = new THREE.Mesh(new THREE.PlaneGeometry(1,1),
      new THREE.MeshBasicMaterial({map:tex.contactShadow,transparent:true,depthWrite:false,opacity:.76}));
    footShadow.rotation.x = -Math.PI/2;
    footShadow.position.y = .052;
    footShadow.scale.set(2.1,1.45,1);
    for (const y of [-0.335, -0.27, 0.27, 0.335]) {
      const radius = Math.abs(y) > 0.3 ? 0.16 : 0.2;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,0.043,20),bronze);
      band.position.y = y;
      lamp.add(band);
    }
    const fringe = new THREE.Mesh(new THREE.CylinderGeometry(0.034,0.069,0.33,12),lampSilk);
    fringe.position.y = -0.52;
    const halo = new THREE.Sprite(glow);
    halo.scale.setScalar(2.25);
    lamp.add(fringe, halo);
    for (const sign of [-1, 1]) {
      for (const z of [-9, -3, 2]) {
        const stand = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.067,0.1,3.18,12),timber);
        pole.position.y = 1.59;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(1.04,0.1,0.11),timber);
        bar.position.set(-sign*0.29,3,0);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18,0.32,0.52,8),bronze);
        base.position.y = 0.26;
        const light = lamp.clone();
        light.position.set(-sign*0.63,2.61,0);
        stand.add(pole,bar,base,light,footShadow.clone());
        stand.position.set(sign*(z === 2 ? 3.42 : 4.15),0,z);
        this.scene.add(stand);
      }
      const canopy = spawnPeachL.clone();
      canopy.position.set(sign * 5.85,0,1.2);
      canopy.scale.set(1.55,1.08,1.26);
      canopy.rotation.y = sign * 0.4;
      this.scene.add(canopy);
      const shade = footShadow.clone();
      shade.position.set(sign*5.85,.051,1.2);
      shade.scale.set(7.6,5.1,1);
      this.scene.add(shade);
      const grove = spawnPeachR.clone();
      grove.position.set(sign * 5.28,0,-20);
      grove.scale.setScalar(1.55);
      this.scene.add(grove);
    }

    // Fallen petals gather underneath the two trees and thin out on the path.
    const petals = new THREE.InstancedMesh(new THREE.PlaneGeometry(),
      new THREE.MeshBasicMaterial({map:tex.petalSprite,transparent:true,depthWrite:false}),560);
    const leaf = new THREE.Object3D();
    for (let i=0; i<petals.count; i++) {
      const a = i * 2.39996;
      const r = 5.1 * (i / petals.count) ** 1.4;
      leaf.position.set((i%2 ? 5.85 : -5.85)+Math.sin(a)*r,.055,1.2+Math.cos(a)*r);
      leaf.rotation.set(-Math.PI/2,0,a*3.4);
      leaf.scale.setScalar(.062 + .032 * Math.cos(i*4.37));
      leaf.updateMatrix();
      petals.setMatrixAt(i,leaf.matrix);
    }
    this.scene.add(petals);
    const eastArch = createImperialArchway(tex);
    eastArch.position.set(32, 0, -9);
    eastArch.rotation.y = Math.PI * 0.42;
    eastArch.scale.setScalar(0.82);
    this.scene.add(eastArch);

    const tavern = createTuyetLacTavern(tex);
    tavern.position.set(-10.5, 0, -5.5);
    tavern.rotation.y = 0.55;
    this.scene.add(tavern);
    const coffin = createGoldenCoffin(tex);
    coffin.position.set(-3.2, 0, -3.0);
    coffin.rotation.y = 0.25;
    this.scene.add(coffin);
    const tlLight = new THREE.PointLight('#ffac5c', 10, 26, 1.6);
    tlLight.position.set(-6, 5, -2);
    this.scene.add(tlLight);
    const { group: dummy1 } = createTrainingDummy(tex);
    dummy1.position.set(6.5, 0, -4.5);
    this.scene.add(dummy1);

    // 2. Tuyết Nguyệt Thành (46, -12)
    addPlaza(46, -12, 20, '#8a94a0');
    const pagoda = createDangThienCac(tex);
    pagoda.position.set(51.0, 0, -15.0);
    this.scene.add(pagoda);
    const tnLight = new THREE.PointLight('#ffd28e', 11, 26, 1.6);
    tnLight.position.set(46, 7, -12);
    this.scene.add(tnLight);
    for (const [px, pz] of [
      [38, -20],
      [42, -23],
      [56, -4],
      [41, -1],
      [58, -22],
    ]) {
      const p = createPeachTree(tex);
      p.position.set(px, 0, pz);
      this.scene.add(p);
    }

    // 3. Vô Song Thành (-48, -14)
    addPlaza(-48, -14, 20, '#6e7680');
    const swordTomb = createVoSongSwordTomb(tex);
    swordTomb.position.set(-52, 0, -16);
    this.scene.add(swordTomb);
    const vsStele = createSwordStele(tex);
    vsStele.position.set(-41, 0, -19);
    this.scene.add(vsStele);
    const vsLight = new THREE.PointLight('#ffd97a', 10, 26, 1.6);
    vsLight.position.set(-52, 8, -16);
    this.scene.add(vsLight);

    // 4. Thành Thê Lương — Cương thổ Tiêu thị (0, -54) + Small serene Hàn Thủy Tự & Pond
    addPlaza(0, -54, 21, '#7a7280');
    const gate = createTheLuongGate(tex);
    gate.position.set(0, 0, -64);
    this.scene.add(gate);
    const tlRoyalLight = new THREE.PointLight('#f5bc69', 11, 28, 1.6);
    tlRoyalLight.position.set(0, 7, -58);
    this.scene.add(tlRoyalLight);

    // Small Hàn Thủy Tự side corner (-16, -56)
    const temple = createHanThuyTemple(tex);
    temple.position.set(-16, 0, -56);
    temple.scale.setScalar(0.56);
    this.scene.add(temple);
    const { group: cauldron, addStick } = createIncenseCauldron(tex);
    cauldron.position.set(-16, 0, -48);
    cauldron.scale.setScalar(0.75);
    this.scene.add(cauldron);
    const { group: bellPav, bellPivot } = createBellPavilion(tex);
    bellPav.position.set(-11, 0, -51);
    bellPav.scale.setScalar(0.66);
    this.scene.add(bellPav);

    // Animated GLSL Jade Lotus Pond (16, -54)
    this.pondSystem = createJadePondWater(5.8);
    this.pondSystem.group.position.set(16, 0, -54);
    this.scene.add(this.pondSystem.group);

    // 5. Thiên Ngoại Thiên (44, -58)
    addPlaza(44, -58, 19, '#5c5270');
    const shrine = createOuterHeavenShrine(tex);
    shrine.position.set(47, 0, -61);
    this.scene.add(shrine);
    const tntLight = new THREE.PointLight('#b47aff', 12, 26, 1.6);
    tntLight.position.set(47, 6, -61);
    this.scene.add(tntLight);

    // 6. Nam Quyết (42, 44) — Bamboo grove & jade floor
    addPlaza(42, 44, 20, '#567262');
    for (const [bx, bz] of [
      [34, 34],
      [36, 52],
      [50, 32],
      [54, 52],
      [31, 44],
      [56, 39],
    ]) {
      const b = createBambooClump(tex);
      b.position.set(bx, 0, bz);
      this.scene.add(b);
    }
    const nqLight = new THREE.PointLight('#7ce8c2', 10, 26, 1.6);
    nqLight.position.set(42, 6, 44);
    this.scene.add(nqLight);

    // 7. Tây Vực (-46, 44) — Warm desert ancient tower
    addPlaza(-46, 44, 21, '#94724e');
    const tower = createWestTower(tex);
    tower.position.set(-51, 0, 48);
    this.scene.add(tower);
    const tvLight = new THREE.PointLight('#ff9f4d', 11, 26, 1.6);
    tvLight.position.set(-51, 7, 48);
    this.scene.add(tvLight);

    // Scatter framing pine trees along borders
    const pines: Array<[number, number]> = [
      [-18, 18], [18, 22], [-22, -2], [22, 6],
      [-26, -34], [26, -34], [-68, -28], [-64, 6],
      [68, -28], [66, 8], [26, -74], [-24, -76],
      [68, 56], [20, 62], [-24, 62], [-68, 24],
    ];
    for (const [x, z] of pines) {
      const tree = createPineTree(tex, true);
      tree.position.set(x, 0, z);
      tree.scale.setScalar(1.0 + ((Math.abs(x + z) % 3) * 0.15));
      this.scene.add(tree);
    }

    // Guiding lanterns along main crossroads
    for (const [lx, lz, c] of [
      [-6, 12, '#ffab5c'], [6, 12, '#ffab5c'],
      [24, -6, '#ffd480'], [-24, -8, '#e8d8b0'],
      [0, -28, '#f5c069'], [22, 22, '#7ce8c2'], [-22, 22, '#ff9c5c'],
    ] as Array<[number, number, string]>) {
      const lp = createLanternProp(c, true);
      lp.position.set(lx, 0, lz);
      this.scene.add(lp);
    }

    // Heroic waving silk clan banners flanking all 7 regions
    const bannerSpots: Array<[number, number, number, string, string]> = [
      [-6.5, 9.5, 0.25, '#8f241f', '#e5b85c'],   // Tuyết Lạc / Tiêu thị
      [6.5, 9.5, -0.25, '#8f241f', '#e5b85c'],
      [39.5, -6, 0.6, '#1f4d66', '#9cd8f0'],     // Tuyết Nguyệt Thành
      [52.5, -6, -0.4, '#8a3a58', '#f5c6d6'],
      [-41.5, -9, 0.3, '#2d3440', '#d8e0eb'],    // Vô Song Thành
      [-55, -8, -0.3, '#2d3440', '#d8e0eb'],
      [-5.5, -45, 0.0, '#6e1e26', '#f2c45a'],    // Thành Thê Lương (Bắc Ly)
      [5.5, -45, 0.0, '#6e1e26', '#f2c45a'],
      [39, -51, 0.5, '#3b1e5c', '#c7a2ff'],      // Thiên Ngoại Thiên
      [50, -51, -0.5, '#3b1e5c', '#c7a2ff'],
      [35, 39, 0.4, '#1c5442', '#7de0ba'],       // Nam Quyết
      [48, 39, -0.4, '#1c5442', '#7de0ba'],
      [-39, 39, 0.3, '#963b1f', '#f5c26b'],      // Tây Vực
      [-52, 39, -0.3, '#963b1f', '#f5c26b'],
    ];
    for (const [bx, bz, rot, cHex, tHex] of bannerSpots) {
      const b = createWavingBanner(cHex, tHex, tex);
      b.group.position.set(bx, 0, bz);
      b.group.rotation.y = rot;
      this.scene.add(b.group);
      this.banners.push(b);
    }

    // Lush InstancedMesh world dressing (zero extra draw calls!)
    this.buildInstancedForestAndRocks(tex);

    // Sculpted layered Shan-Shui karst mountain range (replaces low-poly cones)
    const karst = createKarstMountainRange();
    this.scene.add(karst);

    return { ground, bellPivot, addStick };
  }

  private buildInstancedForestAndRocks(tex: ProceduralTexturePack) {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    // Seeded pseudo-random helper
    let seed = 2026;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const isClearOfPlazas = (x: number, z: number, pad = 21) => {
      for (const r of REGIONS) {
        if (Math.hypot(x - r.centerX, z - r.centerZ) < pad) return false;
      }
      if (Math.hypot(x - 16, z + 54) < 8) return false;
      if (Math.hypot(x + 16, z + 56) < 8) return false;
      return true;
    };

    // 1. Instanced alpine pine / cypress grove around outer valley
    const pinePts: Array<{ x: number; z: number; s: number; rot: number; tint: string }> = [];
    for (let i = 0; i < 400 && pinePts.length < 135; i++) {
      const a = rand() * Math.PI * 2;
      const dist = 24 + rand() * 58;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      if (!isClearOfPlazas(x, z, 20.5)) continue;
      const nearDesert = Math.hypot(x + 46, z - 44) < 30;
      if (nearDesert) continue;
      const nearNamQuyet = Math.hypot(x - 42, z - 44) < 30;
      pinePts.push({
        x,
        z,
        s: 0.78 + rand() * 0.68,
        rot: rand() * Math.PI * 2,
        tint: nearNamQuyet ? '#295744' : rand() > 0.45 ? '#263d47' : '#1f333a',
      });
    }

    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 3.2, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ map: tex.darkWood, roughness: 0.9 });
    const foliageGeo = new THREE.ConeGeometry(1.75, 4.4, 7);
    const foliageMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, metalness: 0.03 });
    const capGeo = new THREE.ConeGeometry(1.15, 2.9, 7);

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pinePts.length);
    const fol1 = new THREE.InstancedMesh(foliageGeo, foliageMat, pinePts.length);
    const fol2 = new THREE.InstancedMesh(capGeo, foliageMat, pinePts.length);
    trunks.castShadow = true;
    fol1.castShadow = true;
    fol1.receiveShadow = true;

    pinePts.forEach((p, i) => {
      dummy.position.set(p.x, 1.55 * p.s, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.setScalar(p.s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x, 3.4 * p.s, p.z);
      dummy.scale.set(p.s, p.s * 1.05, p.s);
      dummy.updateMatrix();
      fol1.setMatrixAt(i, dummy.matrix);
      fol1.setColorAt(i, color.set(p.tint));

      dummy.position.set(p.x, 5.2 * p.s, p.z);
      dummy.scale.setScalar(p.s * 0.92);
      dummy.updateMatrix();
      fol2.setMatrixAt(i, dummy.matrix);
      fol2.setColorAt(i, color.set(p.tint).lerp(new THREE.Color('#c8dae8'), 0.22));
    });
    trunks.computeBoundingSphere();
    fol1.computeBoundingSphere();
    fol2.computeBoundingSphere();
    this.scene.add(trunks, fol1, fol2);

    // 2. Instanced jagged karst boulders & outcrops
    const rockGeo = new THREE.DodecahedronGeometry(1.0, 1);
    const rockMat = new THREE.MeshStandardMaterial({
      map: tex.stoneCourtyard,
      bumpMap: tex.stoneBump,
      bumpScale: 0.08,
      color: '#ffffff',
      roughness: 0.94,
    });
    const rockPts: Array<{ x: number; z: number; sx: number; sy: number; sz: number; tint: string }> = [];
    for (let i = 0; i < 320 && rockPts.length < 95; i++) {
      const a = rand() * Math.PI * 2;
      const dist = 16 + rand() * 68;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      if (!isClearOfPlazas(x, z, 18.5)) continue;
      const nearDesert = Math.hypot(x + 46, z - 44) < 30;
      const nearOuter = Math.hypot(x - 44, z + 58) < 28;
      rockPts.push({
        x,
        z,
        sx: 0.8 + rand() * 2.1,
        sy: 0.55 + rand() * 1.45,
        sz: 0.8 + rand() * 1.9,
        tint: nearDesert ? '#a17a52' : nearOuter ? '#4d4163' : rand() > 0.5 ? '#5d6b7c' : '#4a5664',
      });
    }
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockPts.length);
    rocks.castShadow = true;
    rocks.receiveShadow = true;
    rockPts.forEach((r, i) => {
      dummy.position.set(r.x, r.sy * 0.35, r.z);
      dummy.rotation.set(rand() * 0.3, rand() * Math.PI, rand() * 0.3);
      dummy.scale.set(r.sx, r.sy, r.sz);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
      rocks.setColorAt(i, color.set(r.tint));
    });
    rocks.computeBoundingSphere();
    this.scene.add(rocks);

    // 3. Instanced lush emerald bamboo forest around Nam Quyết (42, 44)
    const stalkGeo = new THREE.CylinderGeometry(0.08, 0.11, 7.6, 6);
    const stalkMat = new THREE.MeshStandardMaterial({ color: '#3b8259', roughness: 0.65 });
    const bambooCount = 72;
    const bamboo = new THREE.InstancedMesh(stalkGeo, stalkMat, bambooCount);
    bamboo.castShadow = true;
    for (let i = 0; i < bambooCount; i++) {
      const a = rand() * Math.PI * 2;
      const d = 15 + rand() * 18;
      const h = 0.78 + rand() * 0.52;
      dummy.position.set(42 + Math.cos(a) * d, 3.6 * h, 44 + Math.sin(a) * d);
      dummy.rotation.set((rand() - 0.5) * 0.12, rand() * Math.PI, (rand() - 0.5) * 0.12);
      dummy.scale.set(1, h, 1);
      dummy.updateMatrix();
      bamboo.setMatrixAt(i, dummy.matrix);
      bamboo.setColorAt(i, color.set(rand() > 0.5 ? '#357852' : '#4a9668'));
    }
    bamboo.computeBoundingSphere();
    this.scene.add(bamboo);
  }

  private buildMasters() {
    for (const m of MASTERS) {
      const rig = createMartialArtistRig(
        {
          robeColor: m.robeColor,
          trimColor: m.trimColor,
          weapon: m.weapon,
          outfitStyle: m.outfitStyle,
          isMonk: Boolean(m.isMonk),
          isFemale: Boolean(m.isFemale),
          hasHat: Boolean(m.hasHat),
          isHero: true,
        },
        this.textures,
      );
      rig.setRealmColor('#5ee8d2', true);
      rig.root.position.set(m.x, 0, m.z);
      rig.root.rotation.y = m.yaw;
      this.scene.add(rig.root);
      this.masterRigs.push({ profile: m, rig });
    }
  }

  private buildEnemies() {
    for (const def of MONSTER_SPAWNS) {
      const rig = createMartialArtistRig(
        {
          robeColor: def.robeColor,
          trimColor: def.trimColor,
          weapon: def.weapon,
          outfitStyle: def.outfitStyle ?? (def.isBoss ? 'imperial' : 'warrior'),
          hasHat: Boolean(def.hasHat),
          isBoss: Boolean(def.isBoss),
        },
        this.textures,
      );
      if (def.isBoss) {
        rig.root.scale.setScalar(1.36);
        rig.setRealmColor('#ff4d42', true);
        // Dramatic floating crimson-gold Boss back halo ring
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(0.92, 0.055, 8, 32),
          new THREE.MeshBasicMaterial({
            color: '#ffb84d',
            transparent: true,
            opacity: 0.78,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        halo.position.set(0, 1.48, -0.45);
        rig.root.add(halo);
        this.bossHalos.push(halo);
      } else {
        rig.setRealmColor('#c4493b', true);
      }
      rig.root.position.set(def.x, 0, def.z);
      this.scene.add(rig.root);
      this.enemies.push({
        def,
        rig,
        x: def.x,
        z: def.z,
        yaw: Math.random() * Math.PI * 2,
        hp: def.maxHp,
        alive: true,
        respawnAt: 0,
        attackCooldown: 0.8 + Math.random() * 1.0,
        hitFlashUntil: 0,
        homeAngle: Math.random() * Math.PI * 2,
      });
    }
  }

  private buildSnowParticles(): THREE.Points {
    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 165;
      positions[i * 3 + 1] = Math.random() * 26;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 165;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#e8f0fa',
      map: this.textures.softGlow,
      size: 0.22,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    this.scene.add(pts);
    return pts;
  }

  private buildPeachPetals(): THREE.Points {
    const count = 230;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      if (i >= 110) {
        positions[i * 3] = (Math.random() - 0.5) * 16;
        positions[i * 3 + 1] = Math.random() * 9;
        positions[i * 3 + 2] = 8 - Math.random() * 21;
        continue;
      }
      positions[i * 3] = 46 + (Math.random() - 0.5) * 44;
      positions[i * 3 + 1] = 1 + Math.random() * 14;
      positions[i * 3 + 2] = -12 + (Math.random() - 0.5) * 44;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: this.textures.petalSprite,
      size: 0.16,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    this.scene.add(pts);
    return pts;
  }

  private buildSpiritFireflies(): THREE.Points {
    const count = 90;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const zone = i % 3;
      if (zone === 0) {
        // Nam Quyết emerald spirit wisps
        positions[i * 3] = 42 + (Math.random() - 0.5) * 34;
        positions[i * 3 + 2] = 44 + (Math.random() - 0.5) * 34;
        c.set('#7cf5ce');
      } else if (zone === 1) {
        // Thiên Ngoại Thiên mystic violet orbs
        positions[i * 3] = 44 + (Math.random() - 0.5) * 32;
        positions[i * 3 + 2] = -58 + (Math.random() - 0.5) * 32;
        c.set('#c48aff');
      } else {
        // Lotus pond & Tuyết Lạc warm fireflies
        positions[i * 3] = (i % 2 === 0 ? 16 : 0) + (Math.random() - 0.5) * 18;
        positions[i * 3 + 2] = (i % 2 === 0 ? -54 : 0) + (Math.random() - 0.5) * 18;
        c.set('#ffd27a');
      }
      positions[i * 3 + 1] = 0.8 + Math.random() * 4.5;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      map: this.textures.softGlow,
      size: 0.26,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    this.scene.add(pts);
    return pts;
  }

  public setInteractionBlocked(blocked: boolean) {
    this.interactionBlocked = blocked;
    if (blocked) {
      this.keys.clear();
      this.isDragging = false;
    }
  }

  public setCombatStats(atk: number, critPct: number) {
    this.playerAttackPower = atk;
    this.playerCritPct = critPct;
  }

  public setAutoCombat(enabled: boolean) {
    this.autoCombat = enabled;
  }

  public setTimeOfDay(mode: TimeOfDay) {
    this.timeMode = mode;
    if (mode === 'dawn') {
      // Rich sunlit wuxia daylight — deep contrast, crisp shadows, zero glare
      this.keyLight.color.set('#ffebd0');
      this.keyLight.intensity = 1.48;
      this.hemiLight.color.set('#88b8e8');
      this.hemiLight.groundColor.set('#524436');
      this.hemiLight.intensity = 0.62;
      this.rimLight.color.set('#86b8f0');
      this.rimLight.intensity = 1.04;
      this.scene.environmentIntensity = 0.34;
      this.renderer.toneMappingExposure = 0.96;
      this.fog.density = 0.018;
    } else if (mode === 'dusk') {
      this.keyLight.color.set('#ffbe7a');
      this.keyLight.intensity = 1.45;
      this.hemiLight.color.set('#f0b68c');
      this.hemiLight.groundColor.set('#463228');
      this.hemiLight.intensity = 0.6;
      this.rimLight.color.set('#ffa366');
      this.rimLight.intensity = 0.55;
      this.scene.environmentIntensity = 0.38;
      this.renderer.toneMappingExposure = 0.98;
      this.fog.density = 0.021;
    } else {
      this.keyLight.color.set('#bfd4f2');
      this.keyLight.intensity = 1.25;
      this.hemiLight.color.set('#5c82b0');
      this.hemiLight.groundColor.set('#1e2230');
      this.hemiLight.intensity = 0.55;
      this.rimLight.color.set('#ffbe78');
      this.rimLight.intensity = 0.6;
      this.scene.environmentIntensity = 0.32;
      this.renderer.toneMappingExposure = 1.0;
      this.fog.density = 0.024;
    }
  }

  private snapCameraToPlayer() {
    const camX = this.localX + Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
    const camY = 2.0 + Math.sin(this.orbitPitch) * this.orbitDist;
    const camZ = this.localZ + Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
    this.camera.position.set(camX, Math.max(2.2, camY), camZ);
    this.camera.lookAt(this.localX, this.orbitDist < 4 ? 1.1 + this.orbitDist * 0.1 : 1.5, this.localZ);
  }

  // The character selector shares the gameplay camera, lighting, materials and rig.
  public previewCharacter(clan: ClanInfo, realmIndex: number, appearance: HeroAppearance,
    frame: DOMRect, angle: number, close: boolean) {
    if (this.entered || !frame.width || !frame.height) return;
    this.localRealmIndex = realmIndex;
    this.buildLocalRig(clan, appearance);
    if (!this.localRig) return;
    const { spawnX, spawnZ } = REGIONS[0];
    const rig = this.localRig;
    rig.root.position.set(spawnX, 0, spawnZ);
    rig.root.rotation.y = angle;
    rig.setPose('idle', this.elapsed, 0);
    const bounds = this.container.getBoundingClientRect();
    const head = rig.head.getWorldPosition(new THREE.Vector3());
    const focus = close ? head.y - 0.09 : 1.07;
    const height = close ? 0.91 : 2.68;
    const width = close ? 1.02 : 3.15;
    const scale = Math.min(frame.width / width, frame.height / height);
    const distance = close ? 2.3 : 5.3;
    if (this.portraitPass) this.portraitPass.uniforms.focus.value = distance;
    this.camera.zoom = 2 * distance * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * scale / bounds.height;
    this.camera.position.set(spawnX, focus + (close ? 0.02 : 0.15), spawnZ + distance);
    this.camera.lookAt(spawnX, focus, spawnZ);
    this.camera.setViewOffset(bounds.width, bounds.height,
      (bounds.width - frame.width) / 2 - (frame.left - bounds.left),
      (bounds.height - frame.height) / 2 - (frame.top - bounds.top),
      bounds.width, bounds.height);
  }

  public enterWorld(clan: ClanInfo, realmIndex: number, appearance?: HeroAppearance) {
    this.localRealmIndex = realmIndex;
    this.buildLocalRig(clan, appearance);
    const start = REGIONS[0];
    this.localX = start.spawnX;
    this.localZ = start.spawnZ;
    this.localYaw = start.spawnYaw;
    this.orbitYaw = 0;
    this.orbitPitch = 0.12;
    this.orbitDist = 4.95;
    this.camera.zoom = 1;
    this.camera.clearViewOffset();
    const activeRig = this.customGlbRig ?? this.localRig;
    if (activeRig) {
      activeRig.root.position.set(this.localX, 0, this.localZ);
      activeRig.root.rotation.y = this.localYaw;
    }
    this.entered = true;
    this.snapCameraToPlayer();
    this.callbacks.onRegionChange(start);
  }

  public updateLocalAppearance(clan: ClanInfo, realmIndex: number, appearance?: HeroAppearance) {
    this.localRealmIndex = realmIndex;
    this.buildLocalRig(clan, appearance);
    const activeRig = this.customGlbRig ?? this.localRig;
    if (activeRig) {
      activeRig.root.position.set(this.localX, 0, this.localZ);
      activeRig.root.rotation.y = this.localYaw;
    }
  }

  private buildLocalRig(clan: ClanInfo, appearance?: HeroAppearance) {
    const resolved: HeroAppearance = appearance ?? {
      weapon: clan.weapon,
      outfitStyle: clan.outfitStyle,
      isFemale: clan.defaultGender === 'female',
      hasHat: clan.hasHat,
    };
    const last = this.lastAppearance;
    if (this.localRig && this.lastClan?.id === clan.id && last &&
        last.isFemale === resolved.isFemale && last.weapon === resolved.weapon &&
        last.outfitStyle === resolved.outfitStyle && last.hasHat === resolved.hasHat) {
      this.setLocalRealm(this.localRealmIndex);
      return;
    }
    this.lastClan = clan;
    this.lastAppearance = resolved;
    if (this.localRig) {
      this.scene.remove(this.localRig.root);
      // Dispose mesh buffers on wardrobe swaps. The world owns the texture maps.
      const materials = new Set<THREE.Material>();
      const geometries = new Set<THREE.BufferGeometry>();
      this.localRig.root.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        geometries.add(node.geometry);
        for (const mat of [node.material].flat()) materials.add(mat);
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
    }
    if (this.customGlbRig) {
      this.customGlbRig.root.visible = true;
      const realm = REALMS[this.localRealmIndex] ?? REALMS[0];
      this.customGlbRig.setRealmColor(realm.auraColor, true);
      return;
    }
    this.localRig = createPlayerRig(clan,
      {
        robeColor: clan.robeColor,
        trimColor: clan.trimColor,
        weapon: resolved.weapon,
        outfitStyle: resolved.outfitStyle,
        isFemale: resolved.isFemale,
        hasHat: resolved.hasHat ?? (resolved.outfitStyle === 'assassin'),
        isMonk: resolved.outfitStyle === 'monk',
        isHero: true,
      },
      this.textures,
    );
    const realm = REALMS[this.localRealmIndex] ?? REALMS[0];
    this.localRig.setRealmColor(realm.auraColor, true);
    this.scene.add(this.localRig.root);
  }

  public async importCustomHeroModel(file: File): Promise<boolean> {
    try {
      const nextRig = await loadCustomHeroGlb(file, this.textures.auraRune);
      if (this.customGlbRig) {
        this.scene.remove(this.customGlbRig.root);
        this.customGlbRig.dispose();
      }
      if (this.localRig) {
        this.scene.remove(this.localRig.root);
        this.localRig = null;
      }
      this.customGlbRig = nextRig;
      const realm = REALMS[this.localRealmIndex] ?? REALMS[0];
      nextRig.setRealmColor(realm.auraColor, true);
      nextRig.root.position.set(this.localX, 0, this.localZ);
      nextRig.root.rotation.y = this.localYaw;
      this.scene.add(nextRig.root);
      return true;
    } catch {
      return false;
    }
  }

  public resetHeroModel() {
    if (this.customGlbRig) {
      this.scene.remove(this.customGlbRig.root);
      this.customGlbRig.dispose();
      this.customGlbRig = null;
    }
    if (this.lastClan) {
      this.buildLocalRig(this.lastClan, this.lastAppearance ?? undefined);
      if (this.localRig) {
        this.localRig.root.position.set(this.localX, 0, this.localZ);
        this.localRig.root.rotation.y = this.localYaw;
      }
    }
  }

  public setLocalRealm(realmIndex: number) {
    this.localRealmIndex = realmIndex;
    const realm = REALMS[realmIndex] ?? REALMS[0];
    if (this.customGlbRig) {
      this.customGlbRig.setRealmColor(realm.auraColor, true);
    } else if (this.localRig) {
      this.localRig.setRealmColor(realm.auraColor, true);
    }
  }

  public teleportToRegion(regionId: string) {
    const reg = REGIONS.find((r) => r.id === regionId);
    if (!reg) return;
    this.localX = reg.spawnX;
    this.localZ = reg.spawnZ;
    this.localYaw = reg.spawnYaw;
    this.orbitYaw = 0;
    this.clickTarget = null;
    this.targetEnemyId = null;
    this.localPose = 'idle';
    this.lastSyncedPose = 'idle';
    this.callbacks.onTargetUpdate(null);
    const activeRig = this.customGlbRig ?? this.localRig;
    if (activeRig) {
      activeRig.root.position.set(this.localX, 0, this.localZ);
      activeRig.root.rotation.y = this.localYaw;
    }
    this.snapCameraToPlayer();
    this.callbacks.onRegionChange(reg);
    this.callbacks.onMoveSync(this.localX, this.localZ, this.localYaw, 'idle');
  }

  public autoNavigateTo(x: number, z: number) {
    this.clickTarget = { x: THREE.MathUtils.clamp(x, -82, 82), z: THREE.MathUtils.clamp(z, -82, 82) };
    this.destinationMarker.position.set(this.clickTarget.x, 0.08, this.clickTarget.z);
    (this.destinationMarker.material as THREE.MeshBasicMaterial).opacity = 0.9;
  }

  public dodge() {
    if (!this.entered) return;
    const fx = Math.sin(this.localYaw);
    const fz = Math.cos(this.localYaw);
    this.dashDir = { x: fx, z: fz };
    this.dashUntil = this.elapsed + 0.24;
    this.spawnRingVfx(this.localX, this.localZ, '#8bd0f2', 3.4, 0.35);
    this.localPose = 'sword';
    this.localPoseUntil = this.elapsed + 0.35;
  }

  private findClosestAliveEnemy(maxRange = 28): EnemyRuntime | null {
    if (this.targetEnemyId) {
      const cur = this.enemies.find((e) => e.def.id === this.targetEnemyId && e.alive);
      if (cur && Math.hypot(cur.x - this.localX, cur.z - this.localZ) <= maxRange) {
        return cur;
      }
    }
    let best: EnemyRuntime | null = null;
    let bestDist = maxRange;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - this.localX, e.z - this.localZ);
      if (d < bestDist) {
        best = e;
        bestDist = d;
      }
    }
    return best;
  }

  public performAttack() {
    if (!this.entered) return;
    const target = this.findClosestAliveEnemy(7.5);
    this.localPose = 'sword';
    this.localPoseUntil = this.elapsed + 0.42;
    this.callbacks.onMoveSync(this.localX, this.localZ, this.localYaw, 'sword');

    if (target) {
      this.targetEnemyId = target.def.id;
      this.localYaw = Math.atan2(target.x - this.localX, target.z - this.localZ);
      this.applyDamageToEnemy(target, 1.0, '#f2c86b');
      this.spawnRingVfx(target.x, target.z, '#ffda75', 2.6, 0.28);
      this.spawnSlashArcVfx(this.localX, this.localZ, this.localYaw, '#ffe394', 2.5, 0.24);
    } else {
      const sx = this.localX + Math.sin(this.localYaw) * 2.2;
      const sz = this.localZ + Math.cos(this.localYaw) * 2.2;
      this.spawnRingVfx(sx, sz, '#e8f3ff', 2.2, 0.24);
      this.spawnSlashArcVfx(this.localX, this.localZ, this.localYaw, '#e8f3ff', 2.1, 0.22);
    }
  }

  public castSkill(skill: SkillDef, levelBonus = 1.0) {
    if (!this.entered) return;
    const target = this.findClosestAliveEnemy(skill.range + 4);
    this.localPose = 'cast';
    this.localPoseUntil = this.elapsed + 0.55;
    this.callbacks.onMoveSync(this.localX, this.localZ, this.localYaw, 'cast');

    let hitX = this.localX + Math.sin(this.localYaw) * 4.5;
    let hitZ = this.localZ + Math.cos(this.localYaw) * 4.5;

    if (target) {
      this.targetEnemyId = target.def.id;
      this.localYaw = Math.atan2(target.x - this.localX, target.z - this.localZ);
      hitX = target.x;
      hitZ = target.z;
    }

    // Spawn authentic 3D VFX per skill effect type
    if (skill.effect === 'flying-sword') {
      for (const offset of [-0.9, 0, 0.9]) {
        const sw = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.14, 1.9),
          new THREE.MeshBasicMaterial({ color: skill.color }),
        );
        sw.position.set(this.localX + offset, 2.0 + Math.abs(offset) * 0.4, this.localZ);
        sw.lookAt(hitX, 1.3, hitZ);
        this.scene.add(sw);
        this.vfxList.push({
          obj: sw,
          kind: 'sword',
          age: 0,
          life: 0.34,
          sx: sw.position.x,
          sy: sw.position.y,
          sz: sw.position.z,
          tx: hitX,
          ty: 1.3,
          tz: hitZ,
          maxScale: 1,
        });
      }
    } else if (skill.effect === 'fire' || skill.effect === 'dart' || skill.effect === 'poison') {
      const proj = new THREE.Mesh(
        new THREE.SphereGeometry(skill.effect === 'dart' ? 0.22 : 0.42, 10, 10),
        new THREE.MeshBasicMaterial({ color: skill.color }),
      );
      proj.position.set(this.localX, 1.4, this.localZ);
      this.scene.add(proj);
      this.vfxList.push({
        obj: proj,
        kind: 'projectile',
        age: 0,
        life: 0.28,
        sx: this.localX,
        sy: 1.4,
        sz: this.localZ,
        tx: hitX,
        ty: 1.3,
        tz: hitZ,
        maxScale: 1,
      });
    } else {
      this.spawnRingVfx(this.localX, this.localZ, skill.color, skill.aoeRadius * 0.72, 0.4);
    }

    this.spawnRingVfx(hitX, hitZ, skill.color, skill.aoeRadius * 1.12, 0.5);
    this.spawnSlashArcVfx(this.localX, this.localZ, this.localYaw, skill.color, skill.aoeRadius * 0.85, 0.34);
    this.spawnQiPillarVfx(hitX, hitZ, skill.color, Math.max(1.2, skill.aoeRadius * 0.48), 0.52);

    // Apply AoE damage to all alive enemies within radius
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (Math.hypot(e.x - hitX, e.z - hitZ) <= skill.aoeRadius + 0.8) {
        this.applyDamageToEnemy(e, skill.damageMult * levelBonus, skill.color);
      }
    }
  }

  private spawnRingVfx(x: number, z: number, color: string, maxScale: number, life: number) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.78, 28),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.35, z);
    this.scene.add(ring);
    this.vfxList.push({
      obj: ring,
      kind: 'ring',
      age: 0,
      life,
      sx: x,
      sy: 0.35,
      sz: z,
      tx: x,
      ty: 0.35,
      tz: z,
      maxScale,
    });
  }

  private spawnSlashArcVfx(x: number, z: number, yaw: number, color: string, scale: number, life: number) {
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.11, 6, 20, Math.PI * 0.9),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    arc.position.set(x + Math.sin(yaw) * 1.1, 1.35, z + Math.cos(yaw) * 1.1);
    arc.rotation.set(Math.PI * 0.45, yaw - Math.PI * 0.45, (Math.random() - 0.5) * 0.55);
    this.scene.add(arc);
    this.vfxList.push({
      obj: arc,
      kind: 'slash',
      age: 0,
      life,
      sx: arc.position.x,
      sy: 1.35,
      sz: arc.position.z,
      tx: arc.position.x,
      ty: 1.35,
      tz: arc.position.z,
      maxScale: scale,
    });
  }

  private spawnQiPillarVfx(x: number, z: number, color: string, radius: number, life: number) {
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.42, radius * 0.72, 6.2, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    pillar.position.set(x, 3.0, z);
    this.scene.add(pillar);
    this.vfxList.push({
      obj: pillar,
      kind: 'pillar',
      age: 0,
      life,
      sx: x,
      sy: 3.0,
      sz: z,
      tx: x,
      ty: 3.0,
      tz: z,
      maxScale: radius,
    });
  }

  private applyDamageToEnemy(enemy: EnemyRuntime, mult: number, _color: string) {
    const isCrit = Math.random() * 100 < this.playerCritPct;
    const raw = this.playerAttackPower * mult * (0.9 + Math.random() * 0.22);
    const dmg = Math.max(8, Math.round(isCrit ? raw * 1.65 : raw));
    enemy.hp = Math.max(0, enemy.hp - dmg);
    enemy.hitFlashUntil = this.elapsed + 0.14;

    this.emitFloatText(
      enemy.x,
      enemy.def.isBoss ? 3.2 : 2.5,
      enemy.z,
      isCrit ? `Chí mạng -${dmg}!` : `-${dmg}`,
      isCrit ? 'crit' : 'dmg',
    );

    if (enemy.hp <= 0) {
      enemy.alive = false;
      enemy.respawnAt = this.elapsed + enemy.def.respawnSec;
      enemy.rig.root.visible = false;
      if (this.targetEnemyId === enemy.def.id) {
        this.targetEnemyId = null;
        this.callbacks.onTargetUpdate(null);
      }
      this.emitFloatText(enemy.x, 2.2, enemy.z, `+${enemy.def.xpReward} Tu Vi`, 'xp');
      this.callbacks.onMonsterKilled(enemy.def);
    } else if (this.targetEnemyId === enemy.def.id) {
      this.callbacks.onTargetUpdate({
        id: enemy.def.id,
        name: enemy.def.name,
        level: enemy.def.level,
        hp: enemy.hp,
        maxHp: enemy.def.maxHp,
        isBoss: Boolean(enemy.def.isBoss),
      });
    }
  }

  private emitFloatText(wx: number, wy: number, wz: number, text: string, tone: FloatTextEvent['tone']) {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    _projVec.set(wx, wy, wz);
    _projVec.project(this.camera);
    if (_projVec.z < -1 || _projVec.z > 1) return;
    const sx = (_projVec.x * 0.5 + 0.5) * w + (Math.random() - 0.5) * 26;
    const sy = (-_projVec.y * 0.5 + 0.5) * h;
    this.callbacks.onFloatTexts([
      { id: `ft-${Date.now()}-${Math.random()}`, text, x: sx, y: sy, tone },
    ]);
  }

  public triggerPose(pose: PlayerPose, durationSec = 0) {
    this.localPose = pose;
    this.lastSyncedPose = pose;
    this.localPoseUntil = durationSec > 0 ? this.elapsed + durationSec : 0;
    this.callbacks.onMoveSync(this.localX, this.localZ, this.localYaw, pose);
  }

  public ringBell() {
    this.bellSwingVel = 3.2;
  }

  public addIncenseStick() {
    this.addIncenseStickFn();
  }

  public syncLanterns(list: LanternRecord[]) {
    const keepIds = new Set(list.map((l) => l.id));
    for (const [id, entry] of this.lanternEntries.entries()) {
      if (!keepIds.has(id)) {
        this.lanternGroup.remove(entry.group);
        this.lanternEntries.delete(id);
      }
    }
    for (const l of list) this.addLantern(l);
  }

  public addLantern(l: LanternRecord) {
    if (this.lanternEntries.has(l.id)) return;
    if (this.lanternEntries.size >= 30) {
      const oldestKey = this.lanternEntries.keys().next().value;
      if (oldestKey !== undefined) {
        const oldest = this.lanternEntries.get(oldestKey);
        if (oldest) this.lanternGroup.remove(oldest.group);
        this.lanternEntries.delete(oldestKey);
      }
    }
    const mesh = createLotusLanternMesh(l.color);
    const r = Math.min(4.6, Math.max(1.2, l.radius * 0.6));
    mesh.position.set(16 + Math.cos(l.angle) * r, 0.1, -54 + Math.sin(l.angle) * r);
    this.lanternGroup.add(mesh);
    this.lanternEntries.set(l.id, { group: mesh, data: l, baseY: 0.1 });
  }

  public upsertRemotePlayer(p: OnlinePlayerSnapshot) {
    const clan = getClan(p.clan);
    const rWeapon = p.weapon ?? clan.weapon;
    const rStyle = p.outfitStyle ?? clan.outfitStyle;
    const rFemale = p.isFemale ?? (clan.defaultGender === 'female');
    const existing = this.remotePlayers.get(p.id);
    if (existing) {
      const needsRebuild =
        existing.data.clan !== p.clan ||
        existing.data.weapon !== p.weapon ||
        existing.data.outfitStyle !== p.outfitStyle ||
        existing.data.isFemale !== p.isFemale;
      if (needsRebuild) {
        this.scene.remove(existing.rig.root);
        const rig = createPlayerRig(clan,
          {
            robeColor: clan.robeColor,
            trimColor: clan.trimColor,
            weapon: rWeapon,
            outfitStyle: rStyle,
            isFemale: rFemale,
            hasHat: rStyle === 'assassin',
            isMonk: rStyle === 'monk',
          },
          this.textures,
        );
        rig.root.position.set(p.x, 0, p.z);
        rig.root.rotation.y = p.yaw;
        rig.setRealmColor((REALMS[p.realmIndex] ?? REALMS[0]).auraColor, true);
        this.scene.add(rig.root);
        existing.rig = rig;
      }
      existing.data = p;
      existing.tx = p.x;
      existing.tz = p.z;
      existing.tyaw = p.yaw;
      return;
    }
    const rig = createPlayerRig(clan,
      {
        robeColor: clan.robeColor,
        trimColor: clan.trimColor,
        weapon: rWeapon,
        outfitStyle: rStyle,
        isFemale: rFemale,
        hasHat: rStyle === 'assassin',
        isMonk: rStyle === 'monk',
      },
      this.textures,
    );
    rig.root.position.set(p.x, 0, p.z);
    rig.root.rotation.y = p.yaw;
    rig.setRealmColor((REALMS[p.realmIndex] ?? REALMS[0]).auraColor, true);
    this.scene.add(rig.root);
    this.remotePlayers.set(p.id, { rig, data: p, tx: p.x, tz: p.z, tyaw: p.yaw });
  }

  public moveRemotePlayer(id: string, x: number, z: number, yaw: number, pose: PlayerPose, realmIndex: number) {
    const entry = this.remotePlayers.get(id);
    if (!entry) return;
    entry.tx = x;
    entry.tz = z;
    entry.tyaw = yaw;
    entry.data.pose = pose;
    entry.data.realmIndex = realmIndex;
    entry.rig.setRealmColor((REALMS[realmIndex] ?? REALMS[0]).auraColor, true);
  }

  public setRemoteChat(id: string, text: string, at: number) {
    const entry = this.remotePlayers.get(id);
    if (!entry) return;
    entry.data.chatText = text;
    entry.data.chatAt = at;
  }

  public removeRemotePlayer(id: string) {
    const entry = this.remotePlayers.get(id);
    if (!entry) return;
    this.scene.remove(entry.rig.root);
    this.remotePlayers.delete(id);
  }

  public getPlayerPosition(): { x: number; z: number } {
    return { x: this.localX, z: this.localZ };
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('wheel', this.handleWheel, { passive: true });
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(h, 1);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w / 2, h / 2);
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.interactionBlocked) return;
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return;
    this.keys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.interactionBlocked || e.button !== 0) return;
    this.isDragging = true;
    this.dragMoved = false;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.lastPointer = { x: e.clientX, y: e.clientY };
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.isDragging || this.interactionBlocked) return;
    const dx = e.clientX - this.lastPointer.x;
    const dy = e.clientY - this.lastPointer.y;
    this.lastPointer = { x: e.clientX, y: e.clientY };
    if (Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y) > 5) {
      this.dragMoved = true;
    }
    this.orbitYaw -= dx * 0.0065;
    this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.005, -0.19, 1.02);
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (!this.isDragging) return;
    this.isDragging = false;
    if (!this.dragMoved && this.entered && !this.interactionBlocked) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hits = this.raycaster.intersectObject(this.groundMesh, false);
      if (hits.length > 0) {
        const pt = hits[0].point;
        // Check if clicking near an enemy first
        let clickedEnemy: EnemyRuntime | null = null;
        for (const en of this.enemies) {
          if (!en.alive) continue;
          if (Math.hypot(en.x - pt.x, en.z - pt.z) < (en.def.isBoss ? 2.6 : 1.9)) {
            clickedEnemy = en;
            break;
          }
        }
        if (clickedEnemy) {
          this.targetEnemyId = clickedEnemy.def.id;
          this.callbacks.onTargetUpdate({
            id: clickedEnemy.def.id,
            name: clickedEnemy.def.name,
            level: clickedEnemy.def.level,
            hp: clickedEnemy.hp,
            maxHp: clickedEnemy.def.maxHp,
            isBoss: Boolean(clickedEnemy.def.isBoss),
          });
          this.clickTarget = { x: clickedEnemy.x, z: clickedEnemy.z };
        } else {
          const tx = THREE.MathUtils.clamp(pt.x, -82, 82);
          const tz = THREE.MathUtils.clamp(pt.z, -82, 82);
          if (!isBlockedArea(tx, tz)) {
            this.clickTarget = { x: tx, z: tz };
            this.destinationMarker.position.set(tx, 0.08, tz);
            (this.destinationMarker.material as THREE.MeshBasicMaterial).opacity = 0.85;
          }
        }
      }
    }
  };

  private handleWheel = (e: WheelEvent) => {
    if (!this.entered || this.interactionBlocked) return;
    this.orbitDist = THREE.MathUtils.clamp(this.orbitDist + e.deltaY * 0.009, 2.65, 26.0);
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private handleContextRestored = () => {
    this.callbacks.onContextLost(false);
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const rawDelta = this.clock.getDelta();
    const dt = Math.min(rawDelta, 0.05);
    this.elapsed += dt;

    // Atmospheric sky dome, sea of clouds, jade lotus pond, waving clan banners
    const activeReg = findRegionAt(this.localX, this.localZ);
    const isDawn = this.timeMode === 'dawn';
    const isDusk = this.timeMode === 'dusk';
    _zenithCol.set(isDawn ? '#1d539e' : isDusk ? '#3c2a4d' : '#091426');
    _horizonCol.set(isDawn ? '#7fb0dc' : isDusk ? '#cc7c56' : activeReg.fogColor).lerp(_skyMixRef, isDawn || isDusk ? 0.04 : 0.35);
    _sunCol.set(isDawn ? '#ffe9be' : isDusk ? '#ffc27a' : '#e6e0cc');
    if (isDawn) _sunDir.set(0.32, 0.38, -0.86);
    else if (isDusk) _sunDir.set(-0.62, 0.16, -0.75);
    else _sunDir.set(-0.36, 0.34, -0.87);
    this.skySystem.update(this.elapsed, _zenithCol, _horizonCol, _sunCol, _sunDir, isDawn ? 0.0 : isDusk ? 0.25 : 1.0);
    _cloudCol.copy(_horizonCol).lerp(_cloudMixRef, isDawn ? 0.42 : 0.28);
    this.cloudSea.update(this.elapsed, _cloudCol);
    this.pondSystem?.update(this.elapsed);
    for (const b of this.banners) b.update(this.elapsed);

    // Snowfall with gentle horizontal drift
    const snowPos = this.snowPoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < snowPos.count; i++) {
      let y = snowPos.getY(i) - dt * (1.2 + (i % 4) * 0.25);
      let x = snowPos.getX(i) + Math.sin(this.elapsed * 0.6 + i) * dt * 0.45;
      if (y < 0) y = 25;
      if (x > 82) x = -82;
      snowPos.setX(i, x);
      snowPos.setY(i, y);
    }
    snowPos.needsUpdate = true;

    // Swirling pink peach blossoms in Tuyết Nguyệt Thành
    const petPos = this.petalPoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < petPos.count; i++) {
      let y = petPos.getY(i) - dt * (0.7 + (i % 3) * 0.22);
      const x = petPos.getX(i) + Math.sin(this.elapsed * 1.1 + i * 0.7) * dt * 1.1;
      const z = petPos.getZ(i) + Math.cos(this.elapsed * 0.9 + i * 0.5) * dt * 0.6;
      if (y < 0.2) y = 14;
      petPos.setXYZ(i, x > 68 ? 24 : x, y, i < 110 && z > 10 ? -34 : z);
    }
    petPos.needsUpdate = true;

    // Floating spirit fireflies
    const fPos = this.fireflyPoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < fPos.count; i++) {
      const y = fPos.getY(i) + Math.sin(this.elapsed * 1.8 + i) * dt * 0.45;
      fPos.setY(i, THREE.MathUtils.clamp(y, 0.6, 5.5));
    }
    fPos.needsUpdate = true;

    // Bell swing
    if (Math.abs(this.bellSwingAngle) > 0.001 || Math.abs(this.bellSwingVel) > 0.001) {
      this.bellSwingVel += -12.0 * this.bellSwingAngle * dt;
      this.bellSwingVel *= Math.exp(-0.9 * dt);
      this.bellSwingAngle += this.bellSwingVel * dt;
      this.bellPivot.rotation.z = this.bellSwingAngle;
    }

    // Floating lanterns on small pond (16, -54)
    for (const entry of this.lanternEntries.values()) {
      entry.data.angle += entry.data.speed * dt;
      const r = Math.min(4.6, Math.max(1.2, entry.data.radius * 0.6));
      entry.group.position.set(
        16 + Math.cos(entry.data.angle) * r,
        entry.baseY + Math.sin(this.elapsed * 1.8 + r) * 0.04,
        -54 + Math.sin(entry.data.angle) * r,
      );
    }

    // Masters gentle idle
    for (const m of this.masterRigs) {
      m.rig.setPose('idle', this.elapsed + m.profile.x * 0.1, 0);
    }

    // Marker fade
    const markerMat = this.destinationMarker.material as THREE.MeshBasicMaterial;
    if (markerMat.opacity > 0.01) {
      markerMat.opacity = Math.max(0, markerMat.opacity - dt * 0.65);
    }

    // Rotate Boss gilded back halos
    for (let i = 0; i < this.bossHalos.length; i++) {
      this.bossHalos[i].rotation.z = this.elapsed * 0.9 + i;
    }

    // Update ground target reticle ring
    const tMat = this.targetReticle.material as THREE.MeshBasicMaterial;
    const tEnemy = this.targetEnemyId ? this.enemies.find((en) => en.def.id === this.targetEnemyId && en.alive) : null;
    if (tEnemy) {
      this.targetReticle.position.set(tEnemy.x, 0.08, tEnemy.z);
      this.targetReticle.rotation.z = this.elapsed * 1.4;
      const sc = tEnemy.def.isBoss ? 1.55 : 0.95;
      this.targetReticle.scale.setScalar(sc);
      tMat.opacity = 0.85;
    } else {
      tMat.opacity = 0;
    }

    // Active VFX updates
    for (let i = this.vfxList.length - 1; i >= 0; i--) {
      const v = this.vfxList[i];
      v.age += dt;
      const t = Math.min(1, v.age / v.life);
      if (v.kind === 'ring') {
        const s = 0.6 + t * v.maxScale;
        v.obj.scale.setScalar(s);
        ((v.obj as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.9;
      } else if (v.kind === 'slash') {
        v.obj.scale.setScalar(0.7 + t * v.maxScale * 0.55);
        v.obj.rotation.y += dt * 7.5;
        ((v.obj as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.95;
      } else if (v.kind === 'pillar') {
        v.obj.scale.set(1 + t * 0.45, 0.6 + t * 0.8, 1 + t * 0.45);
        ((v.obj as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.65;
      } else {
        v.obj.position.set(
          THREE.MathUtils.lerp(v.sx, v.tx, t),
          THREE.MathUtils.lerp(v.sy, v.ty, t),
          THREE.MathUtils.lerp(v.sz, v.tz, t),
        );
      }
      if (v.age >= v.life) {
        this.scene.remove(v.obj);
        this.vfxList.splice(i, 1);
      }
    }

    if (this.entered && (this.localRig || this.customGlbRig)) {
      this.updateLocalPlayer(dt);
      this.updateEnemies(dt);
      this.updateChaseCamera(dt);
    } else if (this.localRig) {
      this.localRig.setPose('idle', this.elapsed, 0);
    } else {
      // Heroic sweeping vista framing the crimson-gold imperial archway, peach trees & misty peaks
      const sway = Math.sin(this.elapsed * 0.12) * 8.5;
      _tmpVec.set(sway, 6.4, 15.5);
      this.camera.position.lerp(_tmpVec, 0.03);
      this.camera.lookAt(0, 4.2, -16);
    }

    // Remote players lerp
    for (const entry of this.remotePlayers.values()) {
      entry.rig.root.visible = this.entered;
      const prevX = entry.rig.root.position.x;
      const prevZ = entry.rig.root.position.z;
      const nx = THREE.MathUtils.damp(prevX, entry.tx, 7.5, dt);
      const nz = THREE.MathUtils.damp(prevZ, entry.tz, 7.5, dt);
      entry.rig.root.position.set(nx, 0, nz);
      entry.rig.root.rotation.y = entry.tyaw;
      const spd = Math.hypot(nx - prevX, nz - prevZ) / Math.max(dt, 0.001);
      entry.rig.setPose(entry.data.pose, this.elapsed, spd);
    }

    if (this.entered && this.elapsed - this.lastLabelUpdate > 0.075) {
      this.lastLabelUpdate = this.elapsed;
      this.emitLabels();
    }

    if (this.entered && this.elapsed - this.lastMiniMapUpdate > 0.14) {
      this.lastMiniMapUpdate = this.elapsed;
      this.emitMiniMap();
    }

    // Follow the player with a tighter shadow frustum, snapped to texel increments.
    const cell = 48 / this.keyLight.shadow.mapSize.x;
    const lightX = Math.round(this.localX / cell) * cell;
    const lightZ = Math.round(this.localZ / cell) * cell;
    this.keyLight.target.position.set(lightX, 0, lightZ);
    this.keyLight.position.set(lightX + 48, 39, lightZ + 30);
    if (this.composer && this.portraitPass) {
      const selecting = !this.entered && !!this.localRig;
      const uniforms = this.portraitPass.uniforms;
      uniforms.portrait.value = selecting;
      if (!selecting) uniforms.focus.value = this.orbitDist;
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  };

  private updateLocalPlayer(dt: number) {
    if (!this.localRig && !this.customGlbRig) return;

    let moveX = 0;
    let moveZ = 0;

    if (this.elapsed < this.dashUntil) {
      const nx = THREE.MathUtils.clamp(this.localX + this.dashDir.x * 22 * dt, -82, 82);
      const nz = THREE.MathUtils.clamp(this.localZ + this.dashDir.z * 22 * dt, -82, 82);
      if (!isBlockedArea(nx, nz)) {
        this.localX = nx;
        this.localZ = nz;
      }
    } else if (!this.interactionBlocked) {
      this.camera.getWorldDirection(_forward);
      _forward.y = 0;
      if (_forward.lengthSq() > 0.0001) _forward.normalize();
      _right.crossVectors(_forward, THREE.Object3D.DEFAULT_UP).normalize();

      let keyInput = false;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
        moveX += _forward.x; moveZ += _forward.z; keyInput = true;
      }
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
        moveX -= _forward.x; moveZ -= _forward.z; keyInput = true;
      }
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) {
        moveX -= _right.x; moveZ -= _right.z; keyInput = true;
      }
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) {
        moveX += _right.x; moveZ += _right.z; keyInput = true;
      }

      if (keyInput) {
        this.clickTarget = null;
      } else if (this.autoCombat && !this.clickTarget) {
        const nearest = this.findClosestAliveEnemy(36);
        if (nearest) {
          const dist = Math.hypot(nearest.x - this.localX, nearest.z - this.localZ);
          if (dist > 3.6) {
            moveX = (nearest.x - this.localX) / dist;
            moveZ = (nearest.z - this.localZ) / dist;
          } else if (this.autoAttackTimer <= 0) {
            this.autoAttackTimer = 0.72;
            this.performAttack();
          }
        }
      } else if (this.clickTarget) {
        const dx = this.clickTarget.x - this.localX;
        const dz = this.clickTarget.z - this.localZ;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.8) this.clickTarget = null;
        else { moveX = dx / dist; moveZ = dz / dist; }
      }
    }

    if (this.autoAttackTimer > 0) this.autoAttackTimer -= dt;

    let speed = 0;
    if (Math.hypot(moveX, moveZ) > 0.01) {
      _moveDir.set(moveX, 0, moveZ).normalize();
      const dashKey = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const moveSpeed = dashKey ? 12.2 : 7.8;
      const nx = THREE.MathUtils.clamp(this.localX + _moveDir.x * moveSpeed * dt, -82, 82);
      const nz = THREE.MathUtils.clamp(this.localZ + _moveDir.z * moveSpeed * dt, -82, 82);
      if (!isBlockedArea(nx, nz)) {
        this.localX = nx; this.localZ = nz;
      } else if (!isBlockedArea(nx, this.localZ)) {
        this.localX = nx;
      } else if (!isBlockedArea(this.localX, nz)) {
        this.localZ = nz;
      }
      this.localYaw = Math.atan2(_moveDir.x, _moveDir.z);
      speed = moveSpeed;
      if (this.localPose !== 'walk' && this.elapsed >= this.localPoseUntil) {
        this.localPose = 'walk';
      }
    } else if (this.localPose === 'walk') {
      this.localPose = 'idle';
    } else if (this.localPoseUntil > 0 && this.elapsed >= this.localPoseUntil) {
      this.localPose = 'idle';
      this.localPoseUntil = 0;
    }

    if (this.customGlbRig) {
      this.customGlbRig.root.position.set(this.localX, 0, this.localZ);
      this.customGlbRig.root.rotation.y = this.localYaw;
      this.customGlbRig.setPose(this.localPose, dt, speed);
    } else if (this.localRig) {
      this.localRig.root.position.set(this.localX, 0, this.localZ);
      this.localRig.root.rotation.y = this.localYaw;
      this.localRig.setPose(this.localPose, this.elapsed, speed);
    }

    const poseChanged = this.localPose !== this.lastSyncedPose;
    if (poseChanged || (speed > 0.1 && this.elapsed - this.lastSyncSent > 0.12)) {
      this.lastSyncSent = this.elapsed;
      this.lastSyncedPose = this.localPose;
      this.callbacks.onMoveSync(this.localX, this.localZ, this.localYaw, this.localPose);
    }

    // Region mood update
    const reg = findRegionAt(this.localX, this.localZ);
    if (reg.id !== this.lastRegionId) {
      this.lastRegionId = reg.id;
      this.callbacks.onRegionChange(reg);
    }
    _targetBg.set(this.timeMode === 'dawn' ? '#4a7eb5' : this.timeMode === 'dusk' ? '#7a4b4f' : reg.skyColor);
    _targetFog.set(this.timeMode === 'dawn' ? '#7aa3c7' : this.timeMode === 'dusk' ? '#a66b56' : reg.fogColor);
    (this.scene.background as THREE.Color).lerp(_targetBg, dt * 1.6);
    this.fog.color.lerp(_targetFog, dt * 1.6);

    // Nearby Master or Temple interactable
    let nearby: { kind: 'master'; master: MasterNpc } | { kind: 'temple'; temple: TempleInteractable } | null = null;
    let bestD = 5.2;
    for (const m of MASTERS) {
      const d = Math.hypot(m.x - this.localX, m.z - this.localZ);
      if (d < bestD) { bestD = d; nearby = { kind: 'master', master: m }; }
    }
    for (const t of TEMPLE_INTERACTABLES) {
      const d = Math.hypot(t.x - this.localX, t.z - this.localZ);
      if (d < bestD) { bestD = d; nearby = { kind: 'temple', temple: t }; }
    }
    const nKey = nearby ? (nearby.kind === 'master' ? `m-${nearby.master.id}` : `t-${nearby.temple.id}`) : '';
    if (nKey !== this.lastNearbyKey) {
      this.lastNearbyKey = nKey;
      this.callbacks.onNearbyChange(nearby);
    }
  }

  private updateEnemies(dt: number) {
    for (const e of this.enemies) {
      if (!e.alive) {
        if (this.elapsed >= e.respawnAt) {
          e.alive = true;
          e.hp = e.def.maxHp;
          e.x = e.def.x;
          e.z = e.def.z;
          e.rig.root.position.set(e.x, 0, e.z);
          e.rig.root.visible = true;
        }
        continue;
      }

      const dToPlayer = Math.hypot(this.localX - e.x, this.localZ - e.z);
      const dToHome = Math.hypot(e.x - e.def.x, e.z - e.def.z);
      let spd = 0;

      if (dToPlayer < 12.5 && dToHome < 20) {
        if (dToPlayer > (e.def.isBoss ? 2.8 : 2.2)) {
          const mx = (this.localX - e.x) / dToPlayer;
          const mz = (this.localZ - e.z) / dToPlayer;
          const moveSpd = e.def.isBoss ? 3.5 : 3.2;
          e.x += mx * moveSpd * dt;
          e.z += mz * moveSpd * dt;
          e.yaw = Math.atan2(mx, mz);
          spd = moveSpd;
        } else {
          e.yaw = Math.atan2(this.localX - e.x, this.localZ - e.z);
          e.attackCooldown -= dt;
          if (e.attackCooldown <= 0) {
            e.attackCooldown = e.def.isBoss ? 1.55 : 1.75;
            e.rig.setPose('sword', this.elapsed, 0);
            this.emitFloatText(this.localX, 2.3, this.localZ, `-${e.def.atk}`, 'player-hit');
            this.callbacks.onPlayerDamaged(e.def.atk, e.def.name);
          }
        }
      } else if (dToHome > 1.2) {
        const mx = (e.def.x - e.x) / dToHome;
        const mz = (e.def.z - e.z) / dToHome;
        e.x += mx * 3.0 * dt;
        e.z += mz * 3.0 * dt;
        e.yaw = Math.atan2(mx, mz);
        spd = 3.0;
        e.hp = Math.min(e.def.maxHp, e.hp + e.def.maxHp * 0.1 * dt);
      }

      e.rig.root.position.set(e.x, this.elapsed < e.hitFlashUntil ? 0.12 : 0, e.z);
      e.rig.root.rotation.y = e.yaw;
      e.rig.setPose(spd > 0.2 ? 'walk' : 'idle', this.elapsed, spd);
    }
  }

  private updateChaseCamera(dt: number) {
    const camX = this.localX + Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
    const camY = 1.9 + Math.sin(this.orbitPitch) * this.orbitDist;
    const camZ = this.localZ + Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, camX, 7.2, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, Math.max(1.12, camY), 7.2, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, camZ, 7.2, dt);
    this.camera.lookAt(this.localX, this.orbitDist < 4 ? 1.1 + this.orbitDist * 0.1 : 1.5, this.localZ);
  }

  private emitLabels() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const labels: ProjectedLabel[] = [];

    const proj = (
      id: string,
      wx: number,
      wy: number,
      wz: number,
      name: string,
      kind: ProjectedLabel['kind'],
      extra?: Partial<ProjectedLabel>,
    ) => {
      if (Math.hypot(wx - this.localX, wz - this.localZ) > 36) return;
      _projVec.set(wx, wy, wz);
      _projVec.project(this.camera);
      if (_projVec.z < -1 || _projVec.z > 1) return;
      const sx = (_projVec.x * 0.5 + 0.5) * w;
      const sy = (-_projVec.y * 0.5 + 0.5) * h;
      if (sx < -60 || sx > w + 60 || sy < -60 || sy > h + 60) return;
      labels.push({ id, name, kind, x: sx, y: sy, ...extra });
    };

    for (const m of this.masterRigs) {
      proj(m.profile.id, m.profile.x, 2.75, m.profile.z, m.profile.name, 'master', {
        subtitle: 'Sư phụ',
      });
    }
    for (const e of this.enemies) {
      if (!e.alive) continue;
      proj(e.def.id, e.x, e.def.isBoss ? 3.55 : 2.6, e.z, e.def.name, e.def.isBoss ? 'boss' : 'monster', {
        hpRatio: e.hp / e.def.maxHp,
        level: e.def.level,
        isTargeted: e.def.id === this.targetEnemyId,
      });
    }
    const now = Date.now();
    for (const r of this.remotePlayers.values()) {
      const chatActive = r.data.chatText && r.data.chatAt && now - r.data.chatAt < 6500 ? r.data.chatText : undefined;
      proj(r.data.id, r.rig.root.position.x, 2.65, r.rig.root.position.z, r.data.name, 'player', {
        chatText: chatActive,
      });
    }

    this.callbacks.onLabelsUpdate(labels);
  }

  private emitMiniMap() {
    const dots: MiniMapDot[] = [];
    for (const m of MASTERS) {
      dots.push({ id: m.id, x: m.x, z: m.z, kind: 'master', label: m.name });
    }
    for (const e of this.enemies) {
      if (!e.alive) continue;
      dots.push({ id: e.def.id, x: e.x, z: e.z, kind: e.def.isBoss ? 'boss' : 'monster' });
    }
    for (const r of this.remotePlayers.values()) {
      dots.push({ id: r.data.id, x: r.rig.root.position.x, z: r.rig.root.position.z, kind: 'remote' });
    }
    for (const t of TEMPLE_INTERACTABLES) {
      dots.push({ id: t.id, x: t.x, z: t.z, kind: 'temple' });
    }
    this.callbacks.onMiniMapUpdate({
      px: this.localX,
      pz: this.localZ,
      pyaw: this.localYaw,
      dots,
    });
  }

  public dispose() {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.customGlbRig?.dispose();
    this.customGlbRig = null;
    this.skySystem.dispose();
    this.cloudSea.dispose();
    this.composer?.passes.forEach(pass => pass.dispose());
    this.composer?.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) this.container.removeChild(dom);
  }
}

declare module './world.ts' {}
