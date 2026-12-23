import wuxiaHeroSplash from './images/wuxia_hero_splash_1797931983965.jpg';
import clanTieuThi from './images/clan_tieu_thi_1797931985681.jpg';
import clanLoiGia from './images/clan_loi_gia_1797931987020.jpg';
import clanTuyetNguyet from './images/clan_tuyet_nguyet_1797931986192.jpg';
import clanAmHa from './images/clan_am_ha_1797931988530.jpg';
import clanDuongOn from './images/clan_duong_on_1797931989147.jpg';
import type { ClanId, GenderType } from '../shared/lore.ts';

export const HERO_SPLASH_ART = wuxiaHeroSplash;

const portraits = import.meta.glob<string>('./portraits/*.webp', {
  eager: true,
  import: 'default',
});

export const MASTER_PORTRAITS: Record<string, string> = {
  'tieu-sat': clanTieuThi,
  'loi-vo-kiet': clanLoiGia,
  'ly-han-y': clanTuyetNguyet,
  'tu-khong-thien-lac': clanDuongOn,
  'vo-song': clanTieuThi,
  'vo-tam': clanTuyetNguyet,
  'ta-tuyen': clanDuongOn,
  'to-mo-vu': clanAmHa,
};

export function getClanPortrait(clanId: ClanId, gender: GenderType): string {
  return portraits[`./portraits/${clanId}-${gender}.webp`] ?? clanTieuThi;
}

export function getMasterPortrait(masterId: string): string {
  return MASTER_PORTRAITS[masterId] ?? clanTieuThi;
}
