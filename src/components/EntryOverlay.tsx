import { useEffect, useRef, useState } from 'react';
import { RotateCcw, ScanFace, PersonStanding } from 'lucide-react';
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
  accountName: string;
  onLogout: () => void;
  defaultName: string;
  defaultClan: ClanId;
  defaultGender: GenderType;
  defaultWeapon: WeaponType;
  defaultOutfit: OutfitStyle;
  onlineCount: number;
  onPreview: (clan: ClanInfo, choice: CharacterChoice, rect: DOMRect, angle: number, close: boolean) => void;
  onEnter: (name: string, clan: ClanInfo, choice: CharacterChoice) => void;
}

export function EntryOverlay({
  accountName,
  onLogout,
  defaultName,
  defaultClan,
  defaultGender,
  defaultWeapon,
  defaultOutfit,
  onlineCount,
  onPreview,
  onEnter,
}: EntryOverlayProps) {
  const [name, setName] = useState(defaultName);
  const [clanId, setClanId] = useState<ClanId>(defaultClan);
  const [gender, setGender] = useState<GenderType>(defaultGender);
  const [weapon, setWeapon] = useState<WeaponType>(defaultWeapon);
  const [outfitStyle, setOutfitStyle] = useState<OutfitStyle>(defaultOutfit);

  const selectedClan = getClan(clanId);

  const viewport = useRef<HTMLDivElement>(null);
  const [angle, setAngle] = useState(-0.18);
  const [close, setClose] = useState(false);
  const [tab, setTab] = useState('Gia tộc');
  const drag = useRef({ x: 0, angle: 0 });

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const refresh = () => {
      onPreview(selectedClan, { gender, weapon, outfitStyle }, element.getBoundingClientRect(), angle, close);
    };
    const observer = new ResizeObserver(refresh);
    observer.observe(element);
    const frame = requestAnimationFrame(refresh);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [selectedClan, gender, weapon, outfitStyle, angle, close, onPreview]);

  const handleSelectClan = (clan: ClanInfo) => {
    setClanId(clan.id);
    setWeapon(clan.weapon);
    setOutfitStyle(clan.outfitStyle);
    if (clan.defaultGender) setGender(clan.defaultGender);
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
    <div className="fixed inset-0 z-30 flex flex-col md:flex-row">
      <section className="relative flex min-h-0 flex-1 flex-col justify-end">
        <div
          ref={viewport}
          aria-label="Xoay nhân vật"
          role="slider" tabIndex={0}
          aria-valuemin={0} aria-valuemax={360}
          aria-valuenow={Math.round(((angle * 180 / Math.PI) % 360 + 360) % 360)}
          className="flex-1 touch-none cursor-grab active:cursor-grabbing"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, angle };
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              setAngle(drag.current.angle + (e.clientX - drag.current.x) * 0.014);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault();
              setAngle(angle + (e.key === 'ArrowLeft' ? -1 : 1) * Math.PI / 8);
            }
          }}
        />
        <div className="flex items-center justify-center gap-4 py-3 md:py-6 text-sm bg-gradient-to-t from-[#050b17e8] to-transparent">
          <button type="button" className="flex gap-2 items-center rounded-full px-4 py-2 bg-[#0a1626df] border border-[#e6bc77]/50 text-[#ffdfa3] cursor-pointer" onClick={() => setClose(!close)}>
            {close ? <PersonStanding size={17}/> : <ScanFace size={17}/>}
            {close ? 'Toàn thân' : 'Cận mặt'}
          </button>
          <span className="drop-shadow-[0_1px_2px_black]">Kéo để xoay</span>
          <button type="button" className="rounded-full p-2 bg-[#0a1626df] border border-[#e6bc77]/50 cursor-pointer" aria-label="Xem chính diện" onClick={() => setAngle(0)}><RotateCcw size={16}/></button>
        </div>
      </section>
      <form onSubmit={handleSubmit} className="flex flex-col h-[54dvh] md:h-full w-full md:w-[min(49vw,570px)] bg-[#0b1828f5] text-[#fff6e3] border-l border-[#efd49a]/40 shadow-2xl">
        <div className="flex-1 min-h-0 overflow-y-auto scroll-ink px-5 pt-4 md:px-8 md:pt-8">
        <div className="flex justify-between items-center mb-3 text-sm text-[#cfbc98]">
          <span>{accountName}</span>
          <button type="button" className="cursor-pointer text-[#ffcf88] hover:underline" onClick={onLogout}>Đăng xuất</button>
        </div>
        <h1 className="font-display text-2xl md:text-4xl text-[#ffe2af] mb-5">{selectedClan.name}</h1>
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

        <div className="grid grid-cols-3 mb-4 border-b border-[#dab368]/25">
          {['Gia tộc', 'Binh khí', 'Trang phục'].map(label =>
            <button type="button" key={label} aria-pressed={tab === label} onClick={() => setTab(label)}
              className={`py-3 cursor-pointer text-sm border-b-2 ${tab === label ? 'border-[#eeb865] text-[#ffe1aa]' : 'border-transparent text-[#bbc2cc]'}`}>
              {label}
            </button>
          )}
        </div>
        <div hidden={tab !== 'Gia tộc'} className="mb-3.5">
          <div className="grid grid-cols-2 gap-2">
            {CLANS.map((clan) => {
              const active = clan.id === clanId;
              return (
                <button
                  key={clan.id}
                  type="button"
                  onClick={() => handleSelectClan(clan)}
                  className={`text-left rounded-xl p-2 border transition-colors cursor-pointer flex items-center gap-2 ${
                    active
                      ? 'bg-[#2c2419] border-[#f5c85c] text-[#fff8e6] shadow-[inset_0_0_16px_rgba(245,200,92,0.25)]'
                      : 'bg-[#0f1623] border-[#e5b553]/22 text-[#cfc5b0] hover:border-[#e5b553]/60 hover:text-[#fff6e3]'
                  }`}
                >
                  <span aria-hidden="true" className="grid place-items-center rounded-full shrink-0 w-9 h-9 font-display border text-lg"
                    style={{ backgroundColor: clan.robeColor, borderColor: clan.trimColor, color:'#fff', textShadow:'0 1px 3px #000' }}>
                    {clan.shortName[0]}
                  </span>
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
        <div hidden={tab !== 'Binh khí'} className="mb-4">
          <div className="grid grid-cols-2 gap-2">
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
        <div hidden={tab !== 'Trang phục'} className="mb-4">
          <div className="grid grid-cols-2 gap-1.5">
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

        </div>
        <div className="flex items-center justify-between gap-4 px-5 md:px-8 py-4 border-t border-[#e5b553]/30">
          <span className="text-xs text-[#dfd3b8] tabular-nums">
            {onlineCount > 0 ? `${onlineCount} đồng đạo đang online` : 'Sẵn sàng vào game'}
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
  );
}
