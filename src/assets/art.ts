import wuxiaHeroSplash from './images/wuxia_hero_splash_1797931983965.jpg';
import type { ClanId, GenderType } from '../shared/lore.ts';

export const HERO_SPLASH_ART = wuxiaHeroSplash;

const portraits = import.meta.glob<string>('./portraits/*.webp', {
  eager: true,
  import: 'default',
});

const masterPortraits = import.meta.glob<string>('./masters/*.webp', {
  eager: true,
  import: 'default',
});

export function getClanPortrait(clanId: ClanId, gender: GenderType): string {
  return portraits[`./portraits/${clanId}-${gender}.webp`] ?? wuxiaHeroSplash;
}

export function getMasterPortrait(masterId: string): string {
  return masterPortraits[`./masters/${masterId}.webp`] ?? wuxiaHeroSplash;
}
