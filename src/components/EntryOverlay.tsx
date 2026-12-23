import { useState } from 'react';
import { HERO_SPLASH_ART, getClanPortrait } from '../assets/art.ts';
import {
  CLANS,
  OUTFIT_OPTIONS,
  WEAPON_OPTIONS,
  getClan,
  type ClanId,
  type ClanInfo,
  type GenderType,
  type OutfitStyle,
  type WeaponType,
} from '../shared/lore.ts';

export interface CharacterChoice {
  gender: GenderType;
  weapon: WeaponType;
  outfitStyle: OutfitStyle;
}

interface EntryOverlayProps {
  defaultName: string;
  defaultClan: ClanId;
  defaultGender: GenderType;
  defaultWeapon: WeaponType;
  defaultOutfit: OutfitStyle;
  onlineCount: number;
  onEnter: (name: string, clan: ClanInfo, choice: CharacterChoice) => void;
}

export function EntryOverlay({
  defaultName,
  defaultClan,
  defaultGender,
  defaultWeapon,
  defaultOutfit,
  onlineCount,
  onEnter,
}: EntryOverlayProps) {
  const [name, setName] = useState(defaultName);
  const [clanId, setClanId] = useState<ClanId>(defaultClan);
  const [gender, setGender] = useState<GenderType>(defaultGender);
  const [weapon, setWeapon] = useState<WeaponType>(defaultWeapon);
  const [outfitStyle, setOutfitStyle] = useState<OutfitStyle>(defaultOutfit);

  const selectedClan = getClan(clanId);

  const handleSelectClan = (clan: ClanInfo) => {
    setClanId(clan.id);
    setWeapon(clan.weapon);
    setOutfitStyle(clan.outfitStyle);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onEnter(name.trim().slice(0, 22) || 'Thiếu Niên', selectedClan, {
      gender,
      weapon,
      outfitStyle,
    });
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5 overflow-y-auto bg-[#0c1522]">
      {/* Full-bleed painted 2D wuxia key art backdrop */}
      <img
        src={HERO_SPLASH_ART}
        alt="Thiếu Niên Kiếm Hành Online"
        referrerPolicy="no-referrer"
        className="fixed inset-0 w-full h-full object-cover object-center opacity-90"
      />
      {/* Subtle scrim so gilded UI stays razor sharp */}
      <div className="fixed inset-0 bg-gradient-to-t from-[#0b1220]/85 via-[#0e192a]/40 to-[#0c1828]/55" />

      <div className="entry-layout relative z-10">
        <aside className="clan-art">
          <img src={getClanPortrait(clanId, gender)} alt="" />
          <div aria-live="polite">
            <h2 className="font-display">{selectedClan.shortName}</h2>
            <p>{selectedClan.specialty}</p>
          </div>
        </aside>
        <form
          onSubmit={handleSubmit}
          className="entry-form relative w-full max-h-[94vh] overflow-y-auto scroll-ink rounded-2xl p-5 md:p-6 text-[#fff6e3] bg-[#121926]/88 border-2 border-[#e5b553]/85 shadow-[0_22px_58px_rgba(6,12,24,0.72)]"
        >
          <div className="flex flex-col sm:flex-row items-center gap-4 pb-3.5 mb-3.5 border-b border-[#e5b553]/30">
            <div className="lg:hidden relative w-18 h-18 sm:w-22 sm:h-22 rounded-xl overflow-hidden border-2 border-[#f2c65e] shrink-0 shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
              <img
                src={getClanPortrait(clanId, gender)}
                alt={selectedClan.shortName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            </div>
            <div className="text-center sm:text-left flex-1 min-w-0">
              <p className="text-[11px] tracking-[0.2em] uppercase text-[#f2c65e] mb-0.5 font-semibold">
                Tạo nhân vật
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#fff5d9]">
                Thiếu Niên Kiếm Hành Online
              </h1>
              <p className="mt-1 text-xs text-[#e3d7be] leading-relaxed">
                Chọn môn phái, binh khí và trang phục cho hành trình của bạn.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 mb-3.5 items-end">
            <div>
              <label htmlFor="hero-name" className="block text-xs font-semibold text-[#f2c65e] mb-1">
                Hiệp danh của bạn
              </label>
              <input
                id="hero-name"
                type="text"
                value={name}
                maxLength={22}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nhập danh xưng giang hồ..."
                className="w-full rounded-lg bg-[#0d1421] border border-[#e5b553]/50 px-3.5 py-2 text-sm text-[#fff6e3] placeholder-[#8e8575] focus:outline-none focus:border-[#f7d06b]"
              />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#f2c65e] mb-1">Giới tính</p>
              <div className="flex rounded-lg overflow-hidden border border-[#e5b553]/40 bg-[#0d1421]">
                {(
                  [
                    { id: 'male', label: 'Nam' },
                    { id: 'female', label: 'Nữ' },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGender(g.id)}
                    className={`px-4 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                      gender === g.id
                        ? 'bg-[#e6b349] text-[#1a1308]'
                        : 'text-[#d8d0c0] hover:bg-white/5'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mb-3.5">
            <p className="text-xs font-semibold text-[#f2c65e] mb-1.5">
              1. Chọn gia tộc / thế lực xuất thân
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CLANS.map((clan) => {
                const active = clan.id === clanId;
                return (
                  <button
                    key={clan.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectClan(clan)}
                    className={`text-left rounded-xl p-2 border transition-colors cursor-pointer flex items-center gap-2 ${
                      active
                        ? 'bg-[#2c2419] border-[#f5c85c] text-[#fff8e6] shadow-[inset_0_0_16px_rgba(245,200,92,0.25)]'
                        : 'bg-[#0f1623] border-[#e5b553]/22 text-[#cfc5b0] hover:border-[#e5b553]/60 hover:text-[#fff6e3]'
                    }`}
                  >
                    <img
                      src={getClanPortrait(clan.id, gender)}
                      alt={clan.shortName}
                      referrerPolicy="no-referrer"
                      className={`w-11 h-11 rounded-lg object-cover object-top shrink-0 border ${
                        active ? 'border-[#f5c85c]' : 'border-white/15'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-semibold block truncate">{clan.shortName}</span>
                      <p className="text-[10px] text-[#f2c65e] truncate">{clan.familyLine}</p>
                      <p className="text-[10px] text-[#b8ae99] truncate">{clan.specialty}</p>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="mt-2 pt-2 border-t border-[#e5b553]/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-[11px]">
              <span className="italic text-[#f3e6c8] font-display">“{selectedClan.motto}”</span>
              <span className="text-[10px] text-[#d9c79e] shrink-0">{selectedClan.notable}</span>
            </div>
          </div>

          {/* 2. Weapon Choice */}
          <div className="mb-3.5">
            <p className="text-xs font-semibold text-[#f2c65e] mb-1.5">
              2. Chọn binh khí sở trường (quyết định tuyệt học bái sư phù hợp)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {WEAPON_OPTIONS.map((w) => {
                const active = weapon === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setWeapon(w.id)}
                    className={`text-left rounded-lg px-2.5 py-2 border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1a2e2c] border-[#5ee8d2] text-[#f3fffc]'
                        : 'bg-[#0f1623] border-white/12 text-[#cfc5b0] hover:border-[#5ee8d2]/45'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{w.label}</div>
                    <div className="text-[10px] text-[#7fd1be] truncate">{w.styleName}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Distinct Outfit Style Choice */}
          <div className="mb-4">
            <p className="text-xs font-semibold text-[#f2c65e] mb-1.5">
              3. Chọn kiểu trang phục (mỗi kiểu có tạo hình 3D riêng)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {OUTFIT_OPTIONS.map((o) => {
                const active = outfitStyle === o.id;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setOutfitStyle(o.id)}
                    className={`text-left rounded-lg px-2.5 py-1.5 border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#2c2419] border-[#f5c85c] text-[#fff8e6]'
                        : 'bg-[#0f1623] border-white/12 text-[#cfc5b0] hover:border-[#e5b553]/45'
                    }`}
                  >
                    <div className="text-[11px] font-semibold truncate">{o.label}</div>
                    <div className="text-[9px] text-[#b8ae99] truncate">{o.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 pt-3 border-t border-[#e5b553]/30">
            <span className="text-xs text-[#dfd3b8] tabular-nums">
              {onlineCount > 0 ? `${onlineCount} đồng đạo đang online` : 'Không cần đăng nhập · Vào chiến ngay'}
            </span>
            <button
              type="submit"
              className="px-7 py-2.5 rounded-lg bg-[#e6b349] hover:bg-[#f5c862] text-[#1a1308] font-bold text-sm border border-[#fff0be]/75 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-lg"
            >
              Nhập Giang Hồ
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
