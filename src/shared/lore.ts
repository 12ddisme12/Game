export type ClanId =
  | 'tieu-thi'
  | 'loi-gia'
  | 'duong-mon'
  | 'on-gia'
  | 'am-ha'
  | 'tuyet-nguyet';

export type RegionId =
  | 'tuyet-lac'
  | 'tuyet-nguyet'
  | 'vo-song'
  | 'the-luong'
  | 'thien-ngoai-thien'
  | 'nam-quyet'
  | 'tay-vuc';

export type PlayerPose = 'idle' | 'walk' | 'meditate' | 'bow' | 'sword' | 'cast';
export type TimeOfDay = 'snow-night' | 'dawn' | 'dusk';
export type EquipSlot = 'weapon' | 'armor' | 'bracer' | 'jade';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export type SkillEffectType = 'slash' | 'fire' | 'dart' | 'poison' | 'shadow' | 'spear' | 'flying-sword' | 'lotus-wave' | 'imperial-arc' | 'palm-wave';

export interface SkillDef {
  id: string;
  name: string;
  desc: string;
  mpCost: number;
  cooldownSec: number;
  damageMult: number;
  range: number;
  aoeRadius: number;
  color: string;
  effect: SkillEffectType;
  keyHint?: string;
}

export type WeaponType = 'sword' | 'spear' | 'staff' | 'beads';
export type GenderType = 'male' | 'female';
export type OutfitStyle =
  | 'imperial'
  | 'warrior'
  | 'celestial'
  | 'assassin'
  | 'scholar'
  | 'alchemist'
  | 'monk';

export interface WeaponOption {
  id: WeaponType;
  label: string;
  styleName: string;
  desc: string;
}

export const WEAPON_OPTIONS: WeaponOption[] = [
  { id: 'sword', label: 'Trường Kiếm', styleName: 'Kiếm pháp', desc: 'Linh hoạt, kiếm khí sắc bén' },
  { id: 'spear', label: 'Trường Thương', styleName: 'Thương pháp', desc: 'Xuyên phá, tầm đánh xa' },
  { id: 'staff', label: 'Côn / Trượng', styleName: 'Côn pháp', desc: 'Trầm hùng, đánh lan rộng' },
  { id: 'beads', label: 'Phật Châu', styleName: 'Chưởng / Thiền', desc: 'Nội kình sâu, khí công bá đạo' },
];

export function getWeaponInfo(w: unknown): WeaponOption {
  if (typeof w === 'string') {
    const found = WEAPON_OPTIONS.find((x) => x.id === w);
    if (found) return found;
  }
  return WEAPON_OPTIONS[0];
}

export interface OutfitOption {
  id: OutfitStyle;
  label: string;
  desc: string;
  defaultHasHat?: boolean;
}

export const OUTFIT_OPTIONS: OutfitOption[] = [
  { id: 'imperial', label: 'Hoàng Tộc', desc: 'Long bào, mũ miện vàng, giáp vai rộng' },
  { id: 'warrior', label: 'Chiến Giáp', desc: 'Giáp ngực ngắn, bó chân, vai gai đỏ' },
  { id: 'celestial', label: 'Tiên Hiệp', desc: 'Váy sen đa tầng, dải lụa bay, trâm trăng' },
  { id: 'assassin', label: 'Ám Sát', desc: 'Hắc y bó sát, khăn che mặt, áo choàng chẻ', defaultHasHat: true },
  { id: 'scholar', label: 'Nho Gia', desc: 'Trường bào tay rộng, quạt ngọc, mão cao' },
  { id: 'alchemist', label: 'Độc Sư', desc: 'Hồ lô dược hông, khoác vai hai lớp, trâm sừng' },
  { id: 'monk', label: 'Tăng Y', desc: 'Cà sa vắt chéo vai, tràng hạt lớn, đầu trọc' },
];

export function resolveOutfitStyle(raw: unknown, fallback: OutfitStyle = 'imperial'): OutfitStyle {
  if (typeof raw === 'string' && OUTFIT_OPTIONS.some((o) => o.id === raw)) {
    return raw as OutfitStyle;
  }
  return fallback;
}

export function resolveWeaponType(raw: unknown, fallback: WeaponType = 'sword'): WeaponType {
  if (typeof raw === 'string' && WEAPON_OPTIONS.some((w) => w.id === raw)) {
    return raw as WeaponType;
  }
  return fallback;
}

export function resolveGenderType(raw: unknown, fallback: GenderType = 'male'): GenderType {
  return raw === 'female' ? 'female' : raw === 'male' ? 'male' : fallback;
}

export function getOutfitInfo(style: unknown): OutfitOption {
  if (typeof style === 'string') {
    const found = OUTFIT_OPTIONS.find((o) => o.id === style);
    if (found) return found;
  }
  return OUTFIT_OPTIONS[0];
}

export function isWeaponCompatible(playerWeapon: WeaponType, masterWeapon: WeaponType): boolean {
  return playerWeapon === masterWeapon;
}

export interface ClanInfo {
  id: ClanId;
  name: string;
  shortName: string;
  familyLine: string;
  specialty: string;
  robeColor: string;
  trimColor: string;
  weapon: WeaponType;
  outfitStyle: OutfitStyle;
  defaultGender?: GenderType;
  hasHat?: boolean;
  motto: string;
  notable: string;
  homeRegion: RegionId;
  skills: SkillDef[]; // 3 clan skills (keys 1, 2, 3)
}

export const CLANS: ClanInfo[] = [
  {
    id: 'tieu-thi',
    name: 'Tiêu thị · Hoàng thất Bắc Ly',
    shortName: 'Tiêu thị',
    familyLine: 'Hoàng thất họ Tiêu',
    specialty: 'Liệt Quốc Kiếm · Vô Cực Côn',
    robeColor: '#203554',
    trimColor: '#e5b85c',
    weapon: 'staff',
    outfitStyle: 'imperial',
    motto: 'Hậu duệ Thiên Võ Đế Tiêu Nghị — giữ Thiên Trảm Kiếm, định đoạt sơn hà Bắc Ly.',
    notable: 'Tiêu Sở Hà (Tiêu Sắt) · Tiêu Nhược Phong · Tiêu Sùng',
    homeRegion: 'the-luong',
    skills: [
      {
        id: 'vo-cuc-con',
        name: 'Vô Cực Côn Pháp',
        desc: 'Quét côn lực trầm hùng đánh bật kẻ địch phía trước.',
        mpCost: 10,
        cooldownSec: 2.2,
        damageMult: 1.45,
        range: 4.5,
        aoeRadius: 3.4,
        color: '#e5b85c',
        effect: 'slash',
        keyHint: '1',
      },
      {
        id: 'dap-tuyet',
        name: 'Đạp Tuyết Vô Ngân',
        desc: 'Phóng kình khí băng tuyết xuyên mục tiêu tầm trung.',
        mpCost: 16,
        cooldownSec: 4.5,
        damageMult: 1.85,
        range: 10,
        aoeRadius: 2.8,
        color: '#8bd0f2',
        effect: 'imperial-arc',
        keyHint: '2',
      },
      {
        id: 'liet-quoc',
        name: 'Liệt Quốc Kiếm Pháp',
        desc: 'Tuyệt học khai quốc Tiêu thị, sóng kiếm vàng quét diện rộng.',
        mpCost: 26,
        cooldownSec: 8.5,
        damageMult: 2.6,
        range: 9,
        aoeRadius: 5.5,
        color: '#ffd26b',
        effect: 'imperial-arc',
        keyHint: '3',
      },
    ],
  },
  {
    id: 'loi-gia',
    name: 'Giang Nam Lôi Gia Bảo',
    shortName: 'Lôi Gia Bảo',
    familyLine: 'Họ Lôi',
    specialty: 'Hỏa Chước Thuật · Lôi pháp',
    robeColor: '#9e2a22',
    trimColor: '#e8c474',
    weapon: 'sword',
    outfitStyle: 'warrior',
    motto: 'Hồng y thiếu niên nhiệt huyết tung hoành, nhất kiếm khai thiên không lùi bước.',
    notable: 'Lôi Vô Kiệt · Lôi Oanh · Lôi Mộng Sát',
    homeRegion: 'tuyet-lac',
    skills: [
      {
        id: 'hoa-chuoc',
        name: 'Hỏa Chước Thuật',
        desc: 'Bắn hỏa cầu thiêu đốt mục tiêu tầm xa.',
        mpCost: 12,
        cooldownSec: 2.4,
        damageMult: 1.55,
        range: 11,
        aoeRadius: 2.8,
        color: '#ff6a33',
        effect: 'fire',
        keyHint: '1',
      },
      {
        id: 'sat-pho',
        name: 'Sát Phố Quyền',
        desc: 'Liên hoàn quyền hỏa cận chiến gây nổ kình lực.',
        mpCost: 18,
        cooldownSec: 5.0,
        damageMult: 1.95,
        range: 4.5,
        aoeRadius: 4.2,
        color: '#ff9640',
        effect: 'palm-wave',
        keyHint: '2',
      },
      {
        id: 'liet-hoa',
        name: 'Liệt Hỏa Oanh Lôi',
        desc: 'Nổ lôi diễm xung quanh thân, quét sạch vòng vây.',
        mpCost: 28,
        cooldownSec: 9.0,
        damageMult: 2.75,
        range: 6.5,
        aoeRadius: 6.0,
        color: '#ffbe4a',
        effect: 'fire',
        keyHint: '3',
      },
    ],
  },
  {
    id: 'duong-mon',
    name: 'Thục Trung Đường Môn',
    shortName: 'Đường Môn',
    familyLine: 'Họ Đường',
    specialty: 'Ám khí vô ảnh · Cơ quan',
    robeColor: '#2c3d44',
    trimColor: '#6da89a',
    weapon: 'sword',
    outfitStyle: 'scholar',
    motto: 'Một đóa Phật Nộ Đường Liên kinh động võ lâm, trọng nghĩa tựa núi.',
    notable: 'Đường Liên · Đường Liên Nguyệt',
    homeRegion: 'nam-quyet',
    skills: [
      {
        id: 'van-thu',
        name: 'Vạn Thụ Phi Hoa',
        desc: 'Phóng loạt ám khí hoa bay tầm xa chính xác.',
        mpCost: 10,
        cooldownSec: 2.0,
        damageMult: 1.5,
        range: 13,
        aoeRadius: 2.5,
        color: '#73d4bc',
        effect: 'dart',
        keyHint: '1',
      },
      {
        id: 'co-quan',
        name: 'Cơ Quan Bát Quái',
        desc: 'Bẫy kình phong bật tung nhóm địch quanh điểm đích.',
        mpCost: 18,
        cooldownSec: 5.5,
        damageMult: 1.9,
        range: 11,
        aoeRadius: 4.8,
        color: '#9ee8d3',
        effect: 'lotus-wave',
        keyHint: '2',
      },
      {
        id: 'phat-no',
        name: 'Phật Nộ Đường Liên',
        desc: 'Ám khí tối thượng của Đường Môn, sát thương bạo kích cực đại.',
        mpCost: 30,
        cooldownSec: 9.5,
        damageMult: 2.85,
        range: 12,
        aoeRadius: 5.8,
        color: '#52e0a8',
        effect: 'dart',
        keyHint: '3',
      },
    ],
  },
  {
    id: 'on-gia',
    name: 'Lĩnh Nam Ôn Gia',
    shortName: 'Ôn Gia',
    familyLine: 'Họ Ôn',
    specialty: 'Độc dược độc bộ thiên hạ',
    robeColor: '#413254',
    trimColor: '#8ec4a8',
    weapon: 'staff',
    outfitStyle: 'alchemist',
    motto: 'Gió Lĩnh Nam mang hương kỳ dược, thiện ác chỉ cách nhau một niệm.',
    notable: 'Ôn Lương · Ôn Hồ Tử',
    homeRegion: 'nam-quyet',
    skills: [
      {
        id: 'bach-doc',
        name: 'Bách Độc Tâm Kinh',
        desc: 'Phóng luồng độc khí thấm sâu làm suy yếu địch.',
        mpCost: 12,
        cooldownSec: 2.3,
        damageMult: 1.48,
        range: 12,
        aoeRadius: 3.0,
        color: '#7cd98e',
        effect: 'poison',
        keyHint: '1',
      },
      {
        id: 'doc-chuong',
        name: 'Mộ Lương Độc Chưởng',
        desc: 'Chưởng phong u lục đánh lan nhiều mục tiêu.',
        mpCost: 18,
        cooldownSec: 5.2,
        damageMult: 1.88,
        range: 6.5,
        aoeRadius: 4.5,
        color: '#99e378',
        effect: 'palm-wave',
        keyHint: '2',
      },
      {
        id: 'doc-vu',
        name: 'Cửu Chuyển Độc Vụ',
        desc: 'Phóng độc vụ bao phủ cả vùng, hút nhẹ khí huyết.',
        mpCost: 26,
        cooldownSec: 8.8,
        damageMult: 2.55,
        range: 9.5,
        aoeRadius: 6.2,
        color: '#63cf99',
        effect: 'poison',
        keyHint: '3',
      },
    ],
  },
  {
    id: 'am-ha',
    name: 'Ám Hà',
    shortName: 'Ám Hà',
    familyLine: 'Tô · Mộ · Tạ',
    specialty: 'Kiếm ảnh · Sát thủ gia tộc',
    robeColor: '#1f2229',
    trimColor: '#c43a2e',
    weapon: 'sword',
    outfitStyle: 'assassin',
    hasHat: true,
    motto: 'Sống giữa bóng tối của tam đại gia tộc Tô, Mộ, Tạ — cầm kiếm tìm bến bờ sáng.',
    notable: 'Tô Mộ Vũ · Tô Xương Hà · Mộ Vũ Mặc',
    homeRegion: 'tay-vuc',
    skills: [
      {
        id: 'khoi-chu',
        name: 'Khôi Chu Ảnh',
        desc: 'Đâm kiếm bóng tối cực nhanh vào mục tiêu.',
        mpCost: 10,
        cooldownSec: 1.9,
        damageMult: 1.6,
        range: 6.5,
        aoeRadius: 2.4,
        color: '#d9453a',
        effect: 'shadow',
        keyHint: '1',
      },
      {
        id: 'mien-tich',
        name: 'Miên Tịch Kiếm',
        desc: 'Thu kiếm trảm ảnh, chém rách đội hình phía trước.',
        mpCost: 18,
        cooldownSec: 4.8,
        damageMult: 2.0,
        range: 8.0,
        aoeRadius: 4.0,
        color: '#e85d52',
        effect: 'slash',
        keyHint: '2',
      },
      {
        id: 'thap-bat',
        name: 'Thập Bát Kiếm Trận',
        desc: 'Mười tám bóng kiếm vây sát địch thủ trong vùng lớn.',
        mpCost: 28,
        cooldownSec: 9.2,
        damageMult: 2.8,
        range: 9.5,
        aoeRadius: 6.0,
        color: '#ff4f42',
        effect: 'shadow',
        keyHint: '3',
      },
    ],
  },
  {
    id: 'tuyet-nguyet',
    name: 'Tuyết Nguyệt Thành',
    shortName: 'Tuyết Nguyệt',
    familyLine: 'Bách Lý · Tư Không · Lý',
    specialty: 'Kiếm tiên · Thương tiên · Tửu tiên',
    robeColor: '#dce6ec',
    trimColor: '#3f7c73',
    weapon: 'spear',
    outfitStyle: 'celestial',
    defaultGender: 'female',
    motto: 'Thiên hạ đệ nhất thành, dưới tán hoa đào lắng nghe gió kiếm ngân vang.',
    notable: 'Bách Lý Đông Quân · Lý Hàn Y · Tư Không Thiên Lạc',
    homeRegion: 'tuyet-nguyet',
    skills: [
      {
        id: 'nhat-thuong',
        name: 'Nhất Thương Kinh Hồng',
        desc: 'Phóng ngân thương xuyên phá đường thẳng.',
        mpCost: 11,
        cooldownSec: 2.1,
        damageMult: 1.55,
        range: 9.5,
        aoeRadius: 2.6,
        color: '#a3e4f5',
        effect: 'spear',
        keyHint: '1',
      },
      {
        id: 'dao-hai',
        name: 'Đảo Hải Tửu Kiếm',
        desc: 'Tửu khí cuộn sóng đánh lùi kẻ địch xung quanh.',
        mpCost: 18,
        cooldownSec: 5.0,
        damageMult: 1.9,
        range: 6.5,
        aoeRadius: 4.8,
        color: '#75d4c5',
        effect: 'lotus-wave',
        keyHint: '2',
      },
      {
        id: 'nguyet-tich',
        name: 'Nguyệt Tịch Hoa Thần',
        desc: 'Cơn lốc kiếm hoa đào phủ ngập chiến trường.',
        mpCost: 28,
        cooldownSec: 9.0,
        damageMult: 2.75,
        range: 10,
        aoeRadius: 6.5,
        color: '#f5a9c0',
        effect: 'lotus-wave',
        keyHint: '3',
      },
    ],
  },
];

export function resolveClanId(raw: unknown): ClanId {
  if (typeof raw === 'string') {
    if (CLANS.some((c) => c.id === raw)) return raw as ClanId;
    if (raw === 'tieu-gia' || raw === 'tuyet-lac') return 'tieu-thi';
    if (raw === 'bach-ly' || raw === 'han-thuy') return 'tuyet-nguyet';
  }
  return 'tieu-thi';
}

export function getClan(id: unknown): ClanInfo {
  const resolved = resolveClanId(id);
  return CLANS.find((c) => c.id === resolved) ?? CLANS[0];
}

export interface RealmInfo {
  index: number;
  name: string;
  minXp: number;
  auraColor: string;
  bonusAtk: number;
  bonusHp: number;
}

export const REALMS: RealmInfo[] = [
  { index: 0, name: 'Sơ Nhập Giang Hồ', minXp: 0, auraColor: '#8ba3b8', bonusAtk: 0, bonusHp: 0 },
  { index: 1, name: 'Kim Cang Phàm Cảnh', minXp: 150, auraColor: '#d9a84e', bonusAtk: 14, bonusHp: 120 },
  { index: 2, name: 'Tự Tại Địa Cảnh', minXp: 420, auraColor: '#5ea89b', bonusAtk: 34, bonusHp: 280 },
  { index: 3, name: 'Tiêu Dao Thiên Cảnh', minXp: 900, auraColor: '#7eb6e6', bonusAtk: 64, bonusHp: 520 },
  { index: 4, name: 'Bán Bộ Thần Du', minXp: 1650, auraColor: '#c797f2', bonusAtk: 105, bonusHp: 850 },
  { index: 5, name: 'Thần Du Huyền Cảnh', minXp: 2800, auraColor: '#f5d78e', bonusAtk: 160, bonusHp: 1300 },
];

export function getRealmForXp(xp: number): RealmInfo {
  let current = REALMS[0];
  for (const r of REALMS) {
    if (xp >= r.minXp) current = r;
  }
  return current;
}

export function getLevelForXp(xp: number): number {
  return Math.max(1, Math.floor(Math.sqrt(xp / 35)) + 1);
}

export interface RegionInfo {
  id: RegionId;
  name: string;
  shortName: string;
  subtitle: string;
  centerX: number;
  centerZ: number;
  spawnX: number;
  spawnZ: number;
  spawnYaw: number;
  radius: number;
  skyColor: string;
  fogColor: string;
  recommendedLevel: string;
}

export const REGIONS: RegionInfo[] = [
  {
    id: 'tuyet-lac',
    name: 'Tuyết Lạc Sơn Trang',
    shortName: 'Tuyết Lạc',
    subtitle: 'Tửu quán tuyết phủ · Hoàng Kim Quan Tài · Bãi thảo khấu',
    centerX: 0,
    centerZ: 0,
    spawnX: 0,
    spawnZ: 8,
    spawnYaw: Math.PI,
    radius: 26,
    skyColor: '#121d30',
    fogColor: '#121d30',
    recommendedLevel: 'Cấp 1–3',
  },
  {
    id: 'tuyet-nguyet',
    name: 'Tuyết Nguyệt Thành',
    shortName: 'Tuyết Nguyệt',
    subtitle: 'Đăng Thiên Các · Hoa đào kiếm ý · Thiên hạ đệ nhất thành',
    centerX: 46,
    centerZ: -12,
    spawnX: 38,
    spawnZ: -8,
    spawnYaw: Math.PI * 0.45,
    radius: 25,
    skyColor: '#192236',
    fogColor: '#1d273b',
    recommendedLevel: 'Cấp 2–5',
  },
  {
    id: 'vo-song',
    name: 'Vô Song Thành',
    shortName: 'Vô Song',
    subtitle: 'Kiếm Trủng cổ đại · Vô Song Kiếm Hạp · Luận kiếm',
    centerX: -48,
    centerZ: -14,
    spawnX: -39,
    spawnZ: -10,
    spawnYaw: -Math.PI * 0.45,
    radius: 25,
    skyColor: '#141c28',
    fogColor: '#1c2533',
    recommendedLevel: 'Cấp 3–6',
  },
  {
    id: 'the-luong',
    name: 'Thành Thê Lương',
    shortName: 'Thê Lương',
    subtitle: 'Cương thổ Tiêu thị · Bắc Ly Hoàng Thất · Hàn Thủy Tự & Hồ Hoa Đăng',
    centerX: 0,
    centerZ: -54,
    spawnX: 0,
    spawnZ: -44,
    spawnYaw: Math.PI,
    radius: 26,
    skyColor: '#221c2e',
    fogColor: '#292236',
    recommendedLevel: 'Cấp 4–7',
  },
  {
    id: 'thien-ngoai-thien',
    name: 'Thiên Ngoại Thiên',
    shortName: 'Thiên Ngoại Thiên',
    subtitle: 'Tuyệt đỉnh băng tuyết phương Bắc · Tổng đàn Ma Giáo',
    centerX: 44,
    centerZ: -58,
    spawnX: 36,
    spawnZ: -52,
    spawnYaw: Math.PI * 0.35,
    radius: 24,
    skyColor: '#1c152b',
    fogColor: '#271e38',
    recommendedLevel: 'Cấp 5–8',
  },
  {
    id: 'nam-quyet',
    name: 'Nam Quyết',
    shortName: 'Nam Quyết',
    subtitle: 'Rừng trúc sương ngọc · Đao khách & cao thủ phương Nam',
    centerX: 42,
    centerZ: 44,
    spawnX: 34,
    spawnZ: 38,
    spawnYaw: Math.PI * 0.25,
    radius: 25,
    skyColor: '#142929',
    fogColor: '#1c3636',
    recommendedLevel: 'Cấp 3–6',
  },
  {
    id: 'tay-vuc',
    name: 'Tây Vực',
    shortName: 'Tây Vực',
    subtitle: 'Cổ thành cát vàng · Sát thủ Ám Hà & Mạc Bắc đạo tặc',
    centerX: -46,
    centerZ: 44,
    spawnX: -36,
    spawnZ: 38,
    spawnYaw: -Math.PI * 0.25,
    radius: 25,
    skyColor: '#36261d',
    fogColor: '#423024',
    recommendedLevel: 'Cấp 4–8',
  },
];

export function findRegionAt(x: number, z: number): RegionInfo {
  let best = REGIONS[0];
  let bestDist = Infinity;
  for (const r of REGIONS) {
    const d = Math.hypot(x - r.centerX, z - r.centerZ);
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return best;
}

export interface MasterNpc {
  id: string;
  name: string;
  title: string;
  regionId: RegionId;
  x: number;
  z: number;
  yaw: number;
  weapon: WeaponType;
  outfitStyle: OutfitStyle;
  robeColor: string;
  trimColor: string;
  isMonk?: boolean;
  isFemale?: boolean;
  hasHat?: boolean;
  passiveBonus: string;
  passiveAtk: number;
  passiveHp: number;
  lines: string[];
  taughtSkill: SkillDef;
}

export const MASTERS: MasterNpc[] = [
  {
    id: 'tieu-sat',
    name: 'Tiêu Sắt',
    title: 'Tiêu thị · Vĩnh An Vương · Chủ Tuyết Lạc',
    regionId: 'tuyet-lac',
    x: -6.5,
    z: 2.5,
    yaw: 0.7,
    weapon: 'staff',
    outfitStyle: 'imperial',
    robeColor: '#1f324d',
    trimColor: '#e5b85c',
    passiveBonus: '+18 Công kích · +120 HP',
    passiveAtk: 18,
    passiveHp: 120,
    lines: [
      'Thiên hạ tranh nhau cái ngai vàng Thiên Khải, còn ta chỉ muốn ngồi ở Tuyết Lạc tính sổ từng bình rượu.',
      'Hoàng thất Tiêu thị lưu truyền Thiên Trảm Kiếm Ý. Nếu ngươi đủ thành tâm bái sư, ta sẽ truyền lại cho ngươi.',
    ],
    taughtSkill: {
      id: 'thien-tram-kiem-y',
      name: 'Thiên Trảm Kiếm Ý',
      desc: 'Tuyệt học hoàng thất Tiêu thị truyền lại — chém ra kiếm quang vàng xé tan hàng ngũ địch.',
      mpCost: 22,
      cooldownSec: 7.5,
      damageMult: 3.1,
      range: 12,
      aoeRadius: 5.8,
      color: '#ffd670',
      effect: 'imperial-arc',
      keyHint: '4',
    },
  },
  {
    id: 'loi-vo-kiet',
    name: 'Lôi Vô Kiệt',
    title: 'Lôi Gia Bảo · Hồng Y Thiếu Niên',
    regionId: 'tuyet-lac',
    x: 6.2,
    z: 3.8,
    yaw: -0.9,
    weapon: 'sword',
    outfitStyle: 'warrior',
    robeColor: '#a82921',
    trimColor: '#e8c474',
    passiveBonus: '+22 Công kích · +90 HP',
    passiveAtk: 22,
    passiveHp: 90,
    lines: [
      'Đằng kia có lũ sơn tặc đang rình Hoàng Kim Quan Tài! Rút kiếm ra chiến đấu với ta nào!',
      'Bái ta làm huynh đệ sư môn, ta truyền cho ngươi Hỏa Chước Sát Phố chính tông nhà họ Lôi!',
    ],
    taughtSkill: {
      id: 'liet-diem-tram',
      name: 'Tâm Kiếm Hỏa Diễm',
      desc: 'Lôi Vô Kiệt truyền dạy — bộc phát lửa hồng quanh thân thiêu rụi toàn bộ quái xung quanh.',
      mpCost: 20,
      cooldownSec: 7.0,
      damageMult: 3.0,
      range: 8.5,
      aoeRadius: 6.0,
      color: '#ff6f3c',
      effect: 'fire',
      keyHint: '4',
    },
  },
  {
    id: 'ly-han-y',
    name: 'Lý Hàn Y',
    title: 'Tuyết Nguyệt Kiếm Tiên · Nhị Thành Chủ',
    regionId: 'tuyet-nguyet',
    x: 42.5,
    z: -10.5,
    yaw: -1.1,
    weapon: 'sword',
    outfitStyle: 'celestial',
    robeColor: '#e4ecf0',
    trimColor: '#4c7991',
    isFemale: true,
    passiveBonus: '+26 Công kích · +110 HP',
    passiveAtk: 26,
    passiveHp: 110,
    lines: [
      'Kiếm ở Tuyết Nguyệt Thành lạnh như băng, nhưng hoa đào lại rơi tựa mưa hồng.',
      'Muốn học Nguyệt Tịch Hoa Thần? Quỳ xuống dâng chén trà bái sư, ta sẽ truyền kiếm pháp cho ngươi.',
    ],
    taughtSkill: {
      id: 'su-mon-nguyet-tich',
      name: 'Thiết Mã Băng Hà',
      desc: 'Lý Hàn Y truyền dạy — triệu hồi mưa kiếm băng tuyết hoa đào tấn công diện rộng.',
      mpCost: 24,
      cooldownSec: 7.8,
      damageMult: 3.3,
      range: 12,
      aoeRadius: 6.8,
      color: '#a8e3ff',
      effect: 'lotus-wave',
      keyHint: '4',
    },
  },
  {
    id: 'tu-khong-thien-lac',
    name: 'Tư Không Thiên Lạc',
    title: 'Tuyết Nguyệt Thành · Đại Tiểu Thư',
    regionId: 'tuyet-nguyet',
    x: 49.0,
    z: -4.2,
    yaw: -1.8,
    weapon: 'spear',
    outfitStyle: 'warrior',
    robeColor: '#1f5e5b',
    trimColor: '#d9a84e',
    isFemale: true,
    passiveBonus: '+20 Công kích · +160 HP',
    passiveAtk: 20,
    passiveHp: 160,
    lines: [
      'Cầm chắc ngân thương, không được lùi nửa bước trước cường địch!',
      'Ta sẽ truyền lại tuyệt học thương pháp của phụ thân Tư Không Trường Phong.',
    ],
    taughtSkill: {
      id: 'su-mon-kinh-hong',
      name: 'Kinh Hồng Phá Quân',
      desc: 'Thương ý Tuyết Nguyệt — đâm xuyên tuyến địch gây sát thương bạo kích cực mạnh.',
      mpCost: 21,
      cooldownSec: 6.8,
      damageMult: 3.15,
      range: 13,
      aoeRadius: 4.5,
      color: '#63e3d2',
      effect: 'spear',
      keyHint: '4',
    },
  },
  {
    id: 'vo-song',
    name: 'Vô Song',
    title: 'Vô Song Thành · Thành Chủ Thiếu Niên',
    regionId: 'vo-song',
    x: -44.5,
    z: -12.0,
    yaw: 0.9,
    weapon: 'sword',
    outfitStyle: 'imperial',
    robeColor: '#d9ccb2',
    trimColor: '#c98a36',
    passiveBonus: '+28 Công kích · +100 HP',
    passiveAtk: 28,
    passiveHp: 100,
    lines: [
      'Sau lưng ta là Vô Song Kiếm Hạp mười ba thanh danh kiếm. Đừng tưởng ta nhỏ tuổi mà dễ xem thường!',
      'Bái sư Vô Song Thành, ta truyền cho ngươi cách ngự phi kiếm Đại Minh Chu Tước!',
    ],
    taughtSkill: {
      id: 'dai-minh-chu-tuoc',
      name: 'Đại Minh Chu Tước Kiếm',
      desc: 'Vô Song truyền lại — phóng ba thanh phi kiếm vàng rực xuyên nát mọi kẻ địch!',
      mpCost: 25,
      cooldownSec: 8.0,
      damageMult: 3.45,
      range: 15,
      aoeRadius: 5.5,
      color: '#ffb84d',
      effect: 'flying-sword',
      keyHint: '4',
    },
  },
  {
    id: 'vo-tam',
    name: 'Vô Tâm',
    title: 'Thiên Ngoại Thiên · Thiếu Chủ Diệp An Thế',
    regionId: 'thien-ngoai-thien',
    x: 42.0,
    z: -54.5,
    yaw: -0.6,
    weapon: 'beads',
    outfitStyle: 'monk',
    robeColor: '#c9a966',
    trimColor: '#f5f0e6',
    isMonk: true,
    passiveBonus: '+24 Công kích · +140 HP',
    passiveAtk: 24,
    passiveHp: 140,
    lines: [
      'Ma hay Phật đều do một niệm. Ở Thiên Ngoại Thiên gió lạnh thấu xương, nhưng nội công La Sát Đường lại vô cùng bá đạo.',
      'Nếu muốn học Tâm Ma Dẫn để trấn áp quần hùng, ta có thể truyền thụ cho ngươi.',
    ],
    taughtSkill: {
      id: 'tam-ma-dan',
      name: 'Tâm Ma Dẫn',
      desc: 'Vô Tâm truyền dạy — bộc phát kình lực tím vàng khuấy đảo tâm trí và sát thương diện rộng.',
      mpCost: 24,
      cooldownSec: 8.2,
      damageMult: 3.25,
      range: 11,
      aoeRadius: 6.8,
      color: '#c48eff',
      effect: 'lotus-wave',
      keyHint: '4',
    },
  },
  {
    id: 'ta-tuyen',
    name: 'Tạ Tuyên',
    title: 'Nho Kiếm Tiên · Nam Quyết',
    regionId: 'nam-quyet',
    x: 39.5,
    z: 41.5,
    yaw: -2.0,
    weapon: 'sword',
    outfitStyle: 'scholar',
    robeColor: '#31594f',
    trimColor: '#e5d4a1',
    passiveBonus: '+22 Công kích · +130 HP',
    passiveAtk: 22,
    passiveHp: 130,
    lines: [
      'Vạn quyển thi thư hóa thành kiếm ý. Kẻ đọc sách ở Nam Quyết khi rút kiếm cũng chẳng kém ai.',
      'Nhận ta làm sư phụ, ta truyền cho ngươi Vạn Quyển Kiếm Kinh.',
    ],
    taughtSkill: {
      id: 'van-quyen-kiem',
      name: 'Vạn Quyển Kiếm Kinh',
      desc: 'Tạ Tuyên truyền dạy — kiếm khí thanh ngọc tụ lại rồi bùng nổ cực chuẩn xác.',
      mpCost: 20,
      cooldownSec: 7.0,
      damageMult: 3.05,
      range: 13,
      aoeRadius: 5.2,
      color: '#7ef0c2',
      effect: 'slash',
      keyHint: '4',
    },
  },
  {
    id: 'to-mo-vu',
    name: 'Tô Mộ Vũ',
    title: 'Ám Hà · Tô Gia · Khôi Chu Ảnh',
    regionId: 'tay-vuc',
    x: -41.5,
    z: 40.5,
    yaw: 0.75,
    weapon: 'sword',
    outfitStyle: 'assassin',
    hasHat: true,
    robeColor: '#1f2229',
    trimColor: '#c43a2e',
    passiveBonus: '+30 Công kích · +80 HP',
    passiveAtk: 30,
    passiveHp: 80,
    lines: [
      'Trong cát gió Tây Vực, chậm nửa hơi thở là mất mạng.',
      'Theo ta học Thập Bát Kiếm Trận của Tô gia Ám Hà — một kiếm xuất ra, không chừa đường lui.',
    ],
    taughtSkill: {
      id: 'su-mon-thap-bat',
      name: 'Thập Bát Kiếm Ảnh',
      desc: 'Tô Mộ Vũ truyền dạy — phóng chùm kiếm ảnh đỏ đen càn quét đối thủ trong chớp mắt.',
      mpCost: 23,
      cooldownSec: 7.2,
      damageMult: 3.35,
      range: 12,
      aoeRadius: 5.6,
      color: '#ff4f42',
      effect: 'shadow',
      keyHint: '4',
    },
  },
];

export function getMaster(id: string | null | undefined): MasterNpc | null {
  if (!id) return null;
  return MASTERS.find((m) => m.id === id) ?? null;
}

export interface MonsterSpawnDef {
  id: string;
  name: string;
  regionId: RegionId;
  x: number;
  z: number;
  maxHp: number;
  atk: number;
  xpReward: number;
  silverReward: number;
  level: number;
  isBoss?: boolean;
  robeColor: string;
  trimColor: string;
  weapon: 'sword' | 'staff' | 'spear';
  outfitStyle?: OutfitStyle;
  hasHat?: boolean;
  respawnSec: number;
}

export const MONSTER_SPAWNS: MonsterSpawnDef[] = [
  // Tuyết Lạc Sơn Trang (Beginner)
  { id: 'm-tl-1', name: 'Sơn Tặc Tuyết Lạc', regionId: 'tuyet-lac', x: -11, z: 14, maxHp: 110, atk: 10, xpReward: 38, silverReward: 18, level: 1, robeColor: '#4e3f35', trimColor: '#8c694a', weapon: 'sword', outfitStyle: 'warrior', respawnSec: 8 },
  { id: 'm-tl-2', name: 'Đao Khách Hắc Phong', regionId: 'tuyet-lac', x: 11, z: 13, maxHp: 125, atk: 12, xpReward: 42, silverReward: 22, level: 1, robeColor: '#3f3838', trimColor: '#a6503c', weapon: 'sword', outfitStyle: 'warrior', respawnSec: 8 },
  { id: 'm-tl-3', name: 'Thích Khách Lẻn Đêm', regionId: 'tuyet-lac', x: 14, z: -4, maxHp: 140, atk: 14, xpReward: 48, silverReward: 26, level: 2, robeColor: '#292730', trimColor: '#9c352f', weapon: 'sword', outfitStyle: 'assassin', hasHat: true, respawnSec: 9 },
  { id: 'b-tl', name: 'Đầu Lĩnh Hắc Phong (Boss)', regionId: 'tuyet-lac', x: 0, z: 22, maxHp: 460, atk: 24, xpReward: 145, silverReward: 95, level: 3, isBoss: true, robeColor: '#4a1b1b', trimColor: '#e5b85c', weapon: 'spear', outfitStyle: 'warrior', respawnSec: 22 },

  // Tuyết Nguyệt Thành
  { id: 'm-tn-1', name: 'Đệ Tử Thách Đấu', regionId: 'tuyet-nguyet', x: 54, z: -18, maxHp: 175, atk: 16, xpReward: 62, silverReward: 34, level: 3, robeColor: '#3a5461', trimColor: '#dce6ec', weapon: 'sword', outfitStyle: 'scholar', respawnSec: 9 },
  { id: 'm-tn-2', name: 'Võ Sĩ Đăng Thiên', regionId: 'tuyet-nguyet', x: 56, z: -6, maxHp: 195, atk: 18, xpReward: 68, silverReward: 38, level: 3, robeColor: '#2f4b52', trimColor: '#e8c474', weapon: 'spear', outfitStyle: 'warrior', respawnSec: 9 },
  { id: 'b-tn', name: 'Bắc Hải Kiếm Ma (Boss)', regionId: 'tuyet-nguyet', x: 60, z: -14, maxHp: 680, atk: 30, xpReward: 210, silverReward: 140, level: 5, isBoss: true, robeColor: '#243a4d', trimColor: '#75d4f5', weapon: 'sword', outfitStyle: 'imperial', respawnSec: 25 },

  // Vô Song Thành
  { id: 'm-vs-1', name: 'Kiếm Nô Kiếm Trủng', regionId: 'vo-song', x: -57, z: -20, maxHp: 210, atk: 20, xpReward: 78, silverReward: 42, level: 4, robeColor: '#3d3932', trimColor: '#d9b56c', weapon: 'sword', outfitStyle: 'scholar', respawnSec: 9 },
  { id: 'm-vs-2', name: 'Hộ Vệ Vô Song', regionId: 'vo-song', x: -58, z: -6, maxHp: 230, atk: 22, xpReward: 84, silverReward: 46, level: 4, robeColor: '#4f463a', trimColor: '#c98a36', weapon: 'sword', outfitStyle: 'warrior', respawnSec: 9 },
  { id: 'b-vs', name: 'Vô Song Kiếm Khôi (Boss)', regionId: 'vo-song', x: -64, z: -14, maxHp: 820, atk: 34, xpReward: 260, silverReward: 180, level: 6, isBoss: true, robeColor: '#5c4322', trimColor: '#ffd46e', weapon: 'sword', outfitStyle: 'imperial', respawnSec: 26 },

  // Thành Thê Lương (Bắc Ly - Tiêu thị)
  { id: 'm-th-1', name: 'Thám Tử Ảnh Tông', regionId: 'the-luong', x: -12, z: -62, maxHp: 245, atk: 22, xpReward: 92, silverReward: 50, level: 5, robeColor: '#262336', trimColor: '#8e6bd9', weapon: 'sword', outfitStyle: 'assassin', hasHat: true, respawnSec: 10 },
  { id: 'm-th-2', name: 'Quân Phản Loạn', regionId: 'the-luong', x: 12, z: -62, maxHp: 265, atk: 24, xpReward: 98, silverReward: 55, level: 5, robeColor: '#47252c', trimColor: '#d9a84e', weapon: 'spear', outfitStyle: 'warrior', respawnSec: 10 },
  { id: 'b-th', name: 'Đại Thống Lĩnh Ảnh Tông (Boss)', regionId: 'the-luong', x: 0, z: -71, maxHp: 940, atk: 38, xpReward: 310, silverReward: 220, level: 7, isBoss: true, robeColor: '#301b42', trimColor: '#f2c86b', weapon: 'staff', outfitStyle: 'imperial', respawnSec: 28 },

  // Thiên Ngoại Thiên
  { id: 'm-tnt-1', name: 'Giáo Chúng Ma Giáo', regionId: 'thien-ngoai-thien', x: 52, z: -64, maxHp: 290, atk: 27, xpReward: 112, silverReward: 64, level: 6, robeColor: '#321d42', trimColor: '#c48eff', weapon: 'staff', outfitStyle: 'alchemist', respawnSec: 10 },
  { id: 'm-tnt-2', name: 'Hộ Pháp La Sát', regionId: 'thien-ngoai-thien', x: 54, z: -50, maxHp: 320, atk: 29, xpReward: 124, silverReward: 70, level: 6, robeColor: '#281736', trimColor: '#e85d75', weapon: 'spear', outfitStyle: 'warrior', respawnSec: 10 },
  { id: 'b-tnt', name: 'Hộ Giáo Trưởng Lão (Boss)', regionId: 'thien-ngoai-thien', x: 59, z: -59, maxHp: 1150, atk: 42, xpReward: 380, silverReward: 280, level: 8, isBoss: true, robeColor: '#290d38', trimColor: '#ff70a6', weapon: 'staff', outfitStyle: 'alchemist', respawnSec: 30 },

  // Nam Quyết
  { id: 'm-nq-1', name: 'Đao Khách Trúc Lâm', regionId: 'nam-quyet', x: 50, z: 48, maxHp: 205, atk: 19, xpReward: 75, silverReward: 42, level: 4, robeColor: '#254a3f', trimColor: '#9be0c4', weapon: 'sword', outfitStyle: 'scholar', respawnSec: 9 },
  { id: 'm-nq-2', name: 'Độc Sư Rừng Sâu', regionId: 'nam-quyet', x: 48, z: 36, maxHp: 220, atk: 21, xpReward: 82, silverReward: 48, level: 4, robeColor: '#2e3f47', trimColor: '#7be38b', weapon: 'staff', outfitStyle: 'alchemist', respawnSec: 9 },
  { id: 'b-nq', name: 'Nam Quyết Đao Tôn (Boss)', regionId: 'nam-quyet', x: 58, z: 44, maxHp: 780, atk: 33, xpReward: 250, silverReward: 175, level: 6, isBoss: true, robeColor: '#193b33', trimColor: '#73f0b8', weapon: 'sword', outfitStyle: 'imperial', respawnSec: 26 },

  // Tây Vực
  { id: 'm-tv-1', name: 'Sát Thủ Ám Hà', regionId: 'tay-vuc', x: -56, z: 48, maxHp: 280, atk: 26, xpReward: 108, silverReward: 62, level: 5, robeColor: '#1f1d24', trimColor: '#c43a2e', weapon: 'sword', outfitStyle: 'assassin', hasHat: true, respawnSec: 10 },
  { id: 'm-tv-2', name: 'Mạc Bắc Đạo Tặc', regionId: 'tay-vuc', x: -54, z: 34, maxHp: 295, atk: 28, xpReward: 116, silverReward: 68, level: 6, robeColor: '#593d28', trimColor: '#e8a855', weapon: 'spear', outfitStyle: 'warrior', respawnSec: 10 },
  { id: 'b-tv', name: 'Tô Xương Hà — Ám Hà (Boss)', regionId: 'tay-vuc', x: -62, z: 45, maxHp: 1180, atk: 44, xpReward: 400, silverReward: 300, level: 8, isBoss: true, robeColor: '#171217', trimColor: '#ff4238', weapon: 'sword', outfitStyle: 'assassin', respawnSec: 30 },
];

export interface MeridianNode {
  id: string;
  name: string;
  desc: string;
  costXp: number;
  bonusAtk: number;
  bonusDef: number;
  bonusHp: number;
  bonusCrit: number; // %
  x: number; // % inside SVG diagram
  y: number;
}

export const MERIDIAN_NODES: MeridianNode[] = [
  { id: 'dan-dien', name: 'Đan Điền', desc: 'Tụ khí căn bản', costXp: 40, bonusAtk: 8, bonusDef: 4, bonusHp: 60, bonusCrit: 1, x: 50, y: 66 },
  { id: 'dung-tuyen', name: 'Dũng Tuyền', desc: 'Khinh công bền bỉ', costXp: 60, bonusAtk: 6, bonusDef: 6, bonusHp: 80, bonusCrit: 2, x: 35, y: 84 },
  { id: 'noi-quan', name: 'Nội Quan', desc: 'Ổn định kinh lực', costXp: 85, bonusAtk: 12, bonusDef: 6, bonusHp: 90, bonusCrit: 2, x: 68, y: 56 },
  { id: 'nham-mach', name: 'Nhâm Mạch', desc: 'Hồi phục nội tức', costXp: 110, bonusAtk: 10, bonusDef: 10, bonusHp: 140, bonusCrit: 1, x: 50, y: 46 },
  { id: 'xung-mach', name: 'Xung Mạch', desc: 'Cường hóa bạo kích', costXp: 140, bonusAtk: 18, bonusDef: 8, bonusHp: 120, bonusCrit: 4, x: 32, y: 40 },
  { id: 'doi-mach', name: 'Đới Mạch', desc: 'Hộ thể kim cang', costXp: 175, bonusAtk: 14, bonusDef: 16, bonusHp: 190, bonusCrit: 2, x: 68, y: 38 },
  { id: 'doc-mach', name: 'Đốc Mạch', desc: 'Kình phong đột phá', costXp: 220, bonusAtk: 24, bonusDef: 14, bonusHp: 210, bonusCrit: 4, x: 50, y: 26 },
  { id: 'bach-hoi', name: 'Bách Hội', desc: 'Thần du huyền khiếu', costXp: 280, bonusAtk: 35, bonusDef: 22, bonusHp: 320, bonusCrit: 6, x: 50, y: 12 },
];

export const RARITY_META: Record<Rarity, { label: string; color: string; mult: number }> = {
  common: { label: 'Thường', color: '#b5bcc4', mult: 1.0 },
  uncommon: { label: 'Lục', color: '#6fd195', mult: 1.25 },
  rare: { label: 'Lam', color: '#6cb8f5', mult: 1.55 },
  epic: { label: 'Tím', color: '#c48eff', mult: 1.95 },
  legendary: { label: 'Cam', color: '#f5b949', mult: 2.5 },
};

export const EQUIP_SLOT_META: Record<EquipSlot, { label: string }> = {
  weapon: { label: 'Vũ khí' },
  armor: { label: 'Áo bào' },
  bracer: { label: 'Hộ uyển' },
  jade: { label: 'Ngọc bội' },
};

export interface GearItem {
  uid: string;
  name: string;
  slot: EquipSlot;
  rarity: Rarity;
  atk: number;
  def: number;
  hp: number;
  enhance: number;
}

const ITEM_NAMES: Record<EquipSlot, string[]> = {
  weapon: ['Thanh Cương Kiếm', 'Tuyết Sương Thương', 'Vô Cực Thiết Côn', 'Thiên Trảm Ảnh Kiếm', 'Đại Minh Chu Tước Kiếm'],
  armor: ['Bạch Y Trường Bào', 'Huyền Giáp Chiến Bào', 'Kim Ti Nhuyễn Giáp', 'Tuyết Nguyệt Tiên Bào', 'Hoàng Đế Long Bào'],
  bracer: ['Thiết Thủ Hộ Uyển', 'Hỏa Vân Hộ Thủ', 'Ngọc Tằm Hộ Uyển', 'Lôi Văn Hộ Thủ', 'Vô Song Chiến Uyển'],
  jade: ['Bình An Ngọc Bội', 'Hàn Băng Ngọc Bội', 'Linh Lung Điệp Bội', 'Lang Gia Cổ Ngọc', 'Thiên Khải Ấn Ngọc'],
};

export function generateGearDrop(level: number, guaranteedRarity?: Rarity): GearItem {
  const slots: EquipSlot[] = ['weapon', 'armor', 'bracer', 'jade'];
  const slot = slots[Math.floor(Math.random() * slots.length)];
  const roll = Math.random();
  let rarity: Rarity = guaranteedRarity ?? 'common';
  if (!guaranteedRarity) {
    if (roll > 0.94) rarity = 'legendary';
    else if (roll > 0.80) rarity = 'epic';
    else if (roll > 0.56) rarity = 'rare';
    else if (roll > 0.28) rarity = 'uncommon';
    else rarity = 'common';
  }
  const rIdx = ['common', 'uncommon', 'rare', 'epic', 'legendary'].indexOf(rarity);
  const mult = RARITY_META[rarity].mult;
  const scale = (1 + (level - 1) * 0.24) * mult;

  return {
    uid: `item-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
    name: ITEM_NAMES[slot][rIdx],
    slot,
    rarity,
    atk: slot === 'weapon' ? Math.round(22 * scale) : slot === 'bracer' ? Math.round(10 * scale) : slot === 'jade' ? Math.round(6 * scale) : 0,
    def: slot === 'armor' ? Math.round(14 * scale) : slot === 'bracer' ? Math.round(8 * scale) : Math.round(4 * scale),
    hp: slot === 'armor' ? Math.round(120 * scale) : slot === 'jade' ? Math.round(90 * scale) : Math.round(30 * scale),
    enhance: 0,
  };
}

export function gearPowerStats(item: GearItem): { atk: number; def: number; hp: number } {
  const em = 1 + item.enhance * 0.14;
  return {
    atk: Math.round(item.atk * em),
    def: Math.round(item.def * em),
    hp: Math.round(item.hp * em),
  };
}

export interface QuestDef {
  id: string;
  title: string;
  desc: string;
  type: 'kill' | 'master' | 'meridian' | 'enhance' | 'boss';
  regionId: RegionId;
  targetX: number;
  targetZ: number;
  goal: number;
  rewardXp: number;
  rewardSilver: number;
  rewardStones: number;
}

export const QUESTS: QuestDef[] = [
  {
    id: 'q-kill-tl',
    title: 'Dẹp thảo khấu Tuyết Lạc',
    desc: 'Hạ 3 sơn tặc/thích khách quanh Tuyết Lạc Sơn Trang.',
    type: 'kill',
    regionId: 'tuyet-lac',
    targetX: -11,
    targetZ: 14,
    goal: 3,
    rewardXp: 110,
    rewardSilver: 80,
    rewardStones: 3,
  },
  {
    id: 'q-bai-su',
    title: 'Bái sư truyền võ học',
    desc: 'Gặp bất kỳ Sư phụ nào và bái sư để nhận chiêu thức số 4.',
    type: 'master',
    regionId: 'tuyet-lac',
    targetX: -6.5,
    targetZ: 2.5,
    goal: 1,
    rewardXp: 140,
    rewardSilver: 100,
    rewardStones: 4,
  },
  {
    id: 'q-meridian',
    title: 'Đả thông kinh mạch',
    desc: 'Mở bảng Kinh mạch và đả thông ít nhất 1 huyệt vị.',
    type: 'meridian',
    regionId: 'tuyet-lac',
    targetX: 0,
    targetZ: 0,
    goal: 1,
    rewardXp: 150,
    rewardSilver: 110,
    rewardStones: 4,
  },
  {
    id: 'q-enhance',
    title: 'Cường hóa trang bị',
    desc: 'Cường hóa 1 món trang bị trong Hành trang lên cấp cao hơn.',
    type: 'enhance',
    regionId: 'tuyet-nguyet',
    targetX: 46,
    targetZ: -12,
    goal: 1,
    rewardXp: 160,
    rewardSilver: 120,
    rewardStones: 5,
  },
  {
    id: 'q-boss',
    title: 'Trảm Boss giang hồ',
    desc: 'Đánh bại 1 Boss thế giới tại bất kỳ khu vực nào.',
    type: 'boss',
    regionId: 'vo-song',
    targetX: -64,
    targetZ: -14,
    goal: 1,
    rewardXp: 320,
    rewardSilver: 260,
    rewardStones: 8,
  },
];

export interface TempleInteractable {
  id: string;
  label: string;
  kind: 'incense' | 'bell' | 'lantern' | 'fortune';
  x: number;
  z: number;
  range: number;
}

// Serene social side corner placed neatly inside Thành Thê Lương outskirts
export const TEMPLE_INTERACTABLES: TempleInteractable[] = [
  { id: 't-incense', label: 'Thắp hương cầu an (Hàn Thủy Tự)', kind: 'incense', x: -16, z: -48, range: 4.5 },
  { id: 't-bell', label: 'Thỉnh chuông đồng', kind: 'bell', x: -11, z: -51, range: 4.5 },
  { id: 't-lantern', label: 'Thả hoa đăng Hồ Nhỏ', kind: 'lantern', x: 16, z: -47, range: 5.0 },
  { id: 't-fortune', label: 'Rút quẻ Thiên Cơ', kind: 'fortune', x: -20, z: -51, range: 4.5 },
];

export interface FortuneSlip {
  number: string;
  tier: string;
  title: string;
  poem: string;
  meaning: string;
}

export const FORTUNE_SLIPS: FortuneSlip[] = [
  {
    number: 'Quẻ 01',
    tier: 'Thượng Thượng Cát',
    title: 'Thiên Trảm Xuất Thế',
    poem: 'Gió tuyết đầy trời chẳng khuất lối,\nMột kiếm sáng ngời giữa kinh thành.\nBằng hữu bốn phương cùng tương ngộ,\nKhúc ca thiếu niên vang dặm dài.',
    meaning: 'Thời vận hanh thông. Xuất chinh săn Boss hay bái sư đều gặp cơ duyên lớn.',
  },
  {
    number: 'Quẻ 02',
    tier: 'Thượng Cát',
    title: 'Nguyệt Lạc Đăng Thiên',
    poem: 'Hoa đào rơi trắng trước hiên lầu,\nTuyết Nguyệt phong vân rạng ánh châu.\nTâm tĩnh như gương không vướng bụi,\nĐường xa tự khắc bớt âu sầu.',
    meaning: 'Giữ vững nhịp chiêu và đả thông kinh mạch sẽ sớm đột phá cảnh giới mới.',
  },
  {
    number: 'Quẻ 03',
    tier: 'Trung Cát',
    title: 'Vô Song Ngự Kiếm',
    poem: 'Mười ba thanh kiếm vút tầng mây,\nMột niệm kiên trung phá sương dày.\nChí lớn nào ngại đường trắc trở,\nNgày mai danh tiếng khắp đông tây.',
    meaning: 'Hãy mạnh dạn thách đấu Boss các khu vực cao hơn để rèn thực chiến.',
  },
];

export interface OnlinePlayerSnapshot {
  id: string;
  name: string;
  clan: ClanId;
  robeColor: string;
  trimColor: string;
  weapon?: WeaponType;
  outfitStyle?: OutfitStyle;
  isFemale?: boolean;
  x: number;
  z: number;
  yaw: number;
  realmIndex: number;
  pose: PlayerPose;
  chatText?: string;
  chatAt?: number;
}

export interface LanternRecord {
  id: string;
  author: string;
  message: string;
  color: string;
  angle: number;
  radius: number;
  speed: number;
  createdAt: number;
}

export interface WishRecord {
  id: string;
  author: string;
  clan: ClanId;
  message: string;
  kind: 'wish' | 'lantern' | 'incense';
  createdAt: number;
}

export interface WorldInitPayload {
  selfId: string;
  incenseCount: number;
  bellChimes: number;
  players: OnlinePlayerSnapshot[];
  lanterns: LanternRecord[];
  wishes: WishRecord[];
}

export interface WorldNotice {
  id: string;
  text: string;
  tone: 'gold' | 'jade' | 'cinnabar';
}

export const LANTERN_COLORS = [
  { id: 'lotus-pink', name: 'Sen hồng', hex: '#f4a6b8' },
  { id: 'warm-gold', name: 'Vàng kim', hex: '#f5cb6e' },
  { id: 'jade-mist', name: 'Ngọc bích', hex: '#7fd1be' },
  { id: 'moon-ivory', name: 'Trăng ngà', hex: '#f5efe1' },
];
