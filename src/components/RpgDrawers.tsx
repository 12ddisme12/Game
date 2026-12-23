import { useEffect, useState } from 'react';
import {
  Backpack,
  Compass,
  Flame,
  GitBranch,
  GraduationCap,
  MapPin,
  ScrollText,
  Send,
  Sparkles,
  Swords,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { getClanPortrait, getMasterPortrait } from '../assets/art.ts';
import {
  CLANS,
  EQUIP_SLOT_META,
  LANTERN_COLORS,
  MASTERS,
  MERIDIAN_NODES,
  OUTFIT_OPTIONS,
  RARITY_META,
  REGIONS,
  WEAPON_OPTIONS,
  gearPowerStats,
  getClan,
  getWeaponInfo,
  isWeaponCompatible,
  type ClanId,
  type ClanInfo,
  type EquipSlot,
  type FortuneSlip,
  type GearItem,
  type GenderType,
  type MasterNpc,
  type OutfitStyle,
  type WeaponType,
  type WishRecord,
} from '../shared/lore.ts';
import type { DrawerKind } from './MmoprgHud.tsx';

interface RpgDrawersProps {
  drawer: DrawerKind;
  heroName: string;
  clan: ClanInfo;
  gender: GenderType;
  weapon: WeaponType;
  outfitStyle: OutfitStyle;
  masterId: string | null;
  masterSkillLevel: number;
  talkMaster: MasterNpc | null;
  xp: number;
  silver: number;
  stones: number;
  equipped: Partial<Record<EquipSlot, GearItem>>;
  inventory: GearItem[];
  openedMeridians: string[];
  wishes: WishRecord[];
  fortuneSlip: FortuneSlip | null;
  onClose: () => void;
  onEquip: (item: GearItem) => void;
  onSell: (item: GearItem) => void;
  onEnhance: (slot: EquipSlot) => void;
  onOpenMeridian: (nodeId: string) => void;
  onApprentice: (master: MasterNpc, switchWeapon?: boolean) => void;
  onUpgradeMasterSkill: () => void;
  onTeleportRegion: (regionId: string) => void;
  onChangeIdentity: (
    name: string,
    clan: ClanInfo,
    choice: { gender: GenderType; weapon: WeaponType; outfitStyle: OutfitStyle },
  ) => void;
  onReleaseLantern: (msg: string, color: string) => void;
  onLightIncense: (msg: string) => void;
  onPostWish: (msg: string) => void;
  onRedrawFortune: () => void;
  hasCustomGlb?: boolean;
  onImportGlb?: (file: File) => void;
  onResetGlb?: () => void;
}

export function RpgDrawers({
  drawer,
  heroName,
  clan,
  gender,
  weapon,
  outfitStyle,
  masterId,
  masterSkillLevel,
  talkMaster,
  xp,
  silver,
  stones,
  equipped,
  inventory,
  openedMeridians,
  wishes,
  fortuneSlip,
  onClose,
  onEquip,
  onSell,
  onEnhance,
  onOpenMeridian,
  onApprentice,
  onUpgradeMasterSkill,
  onTeleportRegion,
  onChangeIdentity,
  onReleaseLantern,
  onLightIncense,
  onPostWish,
  onRedrawFortune,
  hasCustomGlb,
  onImportGlb,
  onResetGlb,
}: RpgDrawersProps) {
  const [draftName, setDraftName] = useState(heroName);
  const [draftClan, setDraftClan] = useState<ClanId>(clan.id);
  const [draftGender, setDraftGender] = useState<GenderType>(gender);
  const [draftWeapon, setDraftWeapon] = useState<WeaponType>(weapon);
  const [draftOutfit, setDraftOutfit] = useState<OutfitStyle>(outfitStyle);
  const [pendingMasterId, setPendingMasterId] = useState<string | null>(null);
  const [lanternMsg, setLanternMsg] = useState('');
  const [lanternColor, setLanternColor] = useState(LANTERN_COLORS[1].hex);
  const [incenseMsg, setIncenseMsg] = useState('');
  const [wishDraft, setWishDraft] = useState('');

  useEffect(() => {
    if (drawer === 'clan') {
      setDraftName(heroName);
      setDraftClan(clan.id);
      setDraftGender(gender);
      setDraftWeapon(weapon);
      setDraftOutfit(outfitStyle);
    }
    if (drawer !== 'master' && drawer !== 'master-talk') {
      setPendingMasterId(null);
    }
  }, [drawer, heroName, clan.id, gender, weapon, outfitStyle]);

  if (!drawer) return null;

  const myWeaponInfo = getWeaponInfo(weapon);

  const currentMaster = MASTERS.find((m) => m.id === masterId) ?? null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#060a14]/60"
      onClick={onClose}
    >
      <div
        className="hud-panel w-full max-w-2xl max-h-[88vh] rounded-xl text-[#f3ede0] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. BAG / EQUIPMENT & ENHANCE */}
        {drawer === 'bag' && (
          <div className="p-5 overflow-y-auto scroll-ink space-y-4">
            <Header
              icon={Backpack}
              title="Hành Trang & Cường Hóa"
              subtitle={`Bạc: ${silver} · Đá cường hóa: ${stones}`}
              onClose={onClose}
            />

            {/* 4 Equipped Slots */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(['weapon', 'armor', 'bracer', 'jade'] as EquipSlot[]).map((slot) => {
                const item = equipped[slot];
                const stats = item ? gearPowerStats(item) : null;
                const costSilver = item ? (item.enhance + 1) * 45 : 0;
                const costStones = item ? item.enhance + 1 : 0;
                return (
                  <div
                    key={slot}
                    className="rounded-lg p-3 bg-[#0e1524] border border-white/10 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px] text-[#9e9688]">
                        <span>{EQUIP_SLOT_META[slot].label}</span>
                        {item && (
                          <span style={{ color: RARITY_META[item.rarity].color }}>
                            {RARITY_META[item.rarity].label}
                          </span>
                        )}
                      </div>
                      {item && stats ? (
                        <>
                          <div className="text-sm font-semibold mt-0.5" style={{ color: RARITY_META[item.rarity].color }}>
                            {item.name} {item.enhance > 0 && `+${item.enhance}`}
                          </div>
                          <div className="text-[11px] text-[#d6cec0] mt-1">
                            {stats.atk > 0 && `Công +${stats.atk} `}
                            {stats.def > 0 && `Thủ +${stats.def} `}
                            {stats.hp > 0 && `HP +${stats.hp}`}
                          </div>
                        </>
                      ) : (
                        <div className="text-xs text-[#6f695f] mt-1">Chưa trang bị</div>
                      )}
                    </div>
                    {item && (
                      <button
                        type="button"
                        disabled={silver < costSilver || stones < costStones}
                        onClick={() => onEnhance(slot)}
                        className="w-full py-1.5 rounded bg-[#d9a84e]/90 hover:bg-[#ebbf67] disabled:opacity-40 text-[#11151f] font-semibold text-xs cursor-pointer"
                      >
                        Cường hóa ({costSilver} bạc · {costStones} đá)
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Backpack items */}
            <div>
              <p className="text-xs font-semibold text-[#d9a84e] mb-2">
                Vật phẩm nhặt được ({inventory.length})
              </p>
              {inventory.length === 0 ? (
                <p className="text-xs text-[#8c8577]">
                  Chưa có trang bị trong túi. Hãy đánh quái hoặc hạ Boss để săn đồ!
                </p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto scroll-ink pr-1">
                  {inventory.map((it) => {
                    const st = gearPowerStats(it);
                    return (
                      <div
                        key={it.uid}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#0d1424] border border-white/10 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate" style={{ color: RARITY_META[it.rarity].color }}>
                            {it.name} ({EQUIP_SLOT_META[it.slot].label})
                          </div>
                          <div className="text-[10px] text-[#b9b1a1]">
                            {st.atk > 0 && `Công +${st.atk} `}
                            {st.def > 0 && `Thủ +${st.def} `}
                            {st.hp > 0 && `HP +${st.hp}`}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEquip(it)}
                            className="px-2.5 py-1 rounded bg-[#5ea89b] text-[#0c1414] text-[11px] font-semibold cursor-pointer"
                          >
                            Mặc
                          </button>
                          <button
                            type="button"
                            onClick={() => onSell(it)}
                            className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/15 text-[#d8d0c0] text-[11px] cursor-pointer"
                          >
                            Bán
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2. MERIDIANS (8 HUYỆT VỊ) */}
        {drawer === 'meridian' && (
          <div className="p-5 overflow-y-auto scroll-ink space-y-4">
            <Header
              icon={GitBranch}
              title="Đả Thông Kinh Mạch"
              subtitle={`Tu Vi hiện có: ${xp} · Đã khai thông ${openedMeridians.length}/${MERIDIAN_NODES.length} huyệt`}
              onClose={onClose}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              {/* SVG Meridian Figure */}
              <div className="rounded-xl bg-[#0c1322] border border-[#d9a84e]/25 p-3 aspect-square max-h-[280px] mx-auto w-full">
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  <polyline
                    points="50,84 50,66 50,46 50,26 50,12"
                    stroke="rgba(217,168,78,0.35)"
                    strokeWidth="1.6"
                    fill="none"
                  />
                  <line x1="35" y1="84" x2="50" y2="66" stroke="rgba(217,168,78,0.28)" strokeWidth="1.2" />
                  <line x1="50" y1="46" x2="32" y2="40" stroke="rgba(217,168,78,0.28)" strokeWidth="1.2" />
                  <line x1="50" y1="46" x2="68" y2="38" stroke="rgba(217,168,78,0.28)" strokeWidth="1.2" />
                  <line x1="50" y1="66" x2="68" y2="56" stroke="rgba(217,168,78,0.28)" strokeWidth="1.2" />
                  {MERIDIAN_NODES.map((n) => {
                    const open = openedMeridians.includes(n.id);
                    return (
                      <g key={n.id}>
                        <circle
                          cx={n.x}
                          cy={n.y}
                          r={open ? 4.4 : 3.2}
                          fill={open ? '#f5cb6e' : '#2a3448'}
                          stroke={open ? '#fff5cf' : '#73829e'}
                          strokeWidth="1"
                        />
                        <text
                          x={n.x + 6}
                          y={n.y + 1.5}
                          fontSize="4.2"
                          fill={open ? '#f8f3e8' : '#9aa3b2'}
                        >
                          {n.name}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="space-y-1.5 max-h-[290px] overflow-y-auto scroll-ink pr-1">
                {MERIDIAN_NODES.map((n) => {
                  const open = openedMeridians.includes(n.id);
                  const canAfford = xp >= n.costXp;
                  return (
                    <div
                      key={n.id}
                      className={`rounded-lg px-3 py-2 border flex items-center justify-between gap-2 ${
                        open
                          ? 'bg-[#17282b] border-[#5ea89b]/50'
                          : 'bg-[#0d1424] border-white/10'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold text-[#f8f3e8]">
                          {n.name} <span className="text-[10px] font-normal text-[#b9b1a1]">— {n.desc}</span>
                        </div>
                        <div className="text-[10px] text-[#7fd1be]">
                          +{n.bonusAtk} công · +{n.bonusDef} thủ · +{n.bonusHp} HP · +{n.bonusCrit}% bạo
                        </div>
                      </div>
                      {open ? (
                        <span className="text-[10px] font-semibold text-[#7fd1be] shrink-0">Đã thông</span>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onOpenMeridian(n.id)}
                          className="px-2.5 py-1 rounded bg-[#d9a84e] disabled:opacity-35 text-[#11151f] font-semibold text-[11px] shrink-0 cursor-pointer"
                        >
                          {n.costXp} TV
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 3. BÁI SƯ & TRUYỀN VÕ CÔNG */}
        {drawer === 'master' && (
          <div className="p-5 overflow-y-auto scroll-ink space-y-4">
            <Header
              icon={GraduationCap}
              title="Bái Sư & Truyền Võ Công"
              subtitle={`Binh khí đang cầm: ${myWeaponInfo.label} (${myWeaponInfo.styleName}) · Cần hợp binh khí để thi triển tuyệt học!`}
              onClose={onClose}
            />

            {currentMaster && (
              <div className="rounded-xl p-3.5 bg-[#172638] border border-[#d9a84e]/60 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] text-[#5ee8d2]">
                    Sư phụ hiện tại: <strong>{currentMaster.name}</strong> ({currentMaster.title})
                  </div>
                  <div className="text-sm font-semibold text-[#f5cb6e] mt-0.5">
                    Tuyệt học: {currentMaster.taughtSkill.name} — Tầng {masterSkillLevel}/5
                  </div>
                  <div className="text-[11px] text-[#d6cec0]">
                    Binh khí yêu cầu: <strong>{getWeaponInfo(currentMaster.weapon).label}</strong> ·{' '}
                    {isWeaponCompatible(weapon, currentMaster.weapon) ? (
                      <span className="text-[#6fd195] font-semibold">Đang hợp binh khí</span>
                    ) : (
                      <span className="text-[#ff9c66] font-semibold">Khác binh khí hiện tại</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {!isWeaponCompatible(weapon, currentMaster.weapon) && (
                    <button
                      type="button"
                      onClick={() => onApprentice(currentMaster, true)}
                      className="px-3 py-2 rounded-lg bg-[#5ee8d2] text-[#0c1414] font-semibold text-xs cursor-pointer"
                    >
                      Đổi sang {getWeaponInfo(currentMaster.weapon).label}
                    </button>
                  )}
                  {masterSkillLevel < 5 && (
                    <button
                      type="button"
                      disabled={xp < masterSkillLevel * 120}
                      onClick={onUpgradeMasterSkill}
                      className="px-3.5 py-2 rounded-lg bg-[#d9a84e] disabled:opacity-40 text-[#11151f] font-semibold text-xs cursor-pointer"
                    >
                      Tăng tầng ({masterSkillLevel * 120} TV)
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {MASTERS.map((m) => {
                const isMine = m.id === masterId;
                const reg = REGIONS.find((r) => r.id === m.regionId);
                const compatible = isWeaponCompatible(weapon, m.weapon);
                const mWeaponInfo = getWeaponInfo(m.weapon);
                const confirmingSwitch = pendingMasterId === m.id;
                return (
                  <div
                    key={m.id}
                    className={`rounded-lg p-3 border flex flex-col justify-between gap-2 ${
                      isMine ? 'bg-[#1a2b38] border-[#5ee8d2]' : 'bg-[#0e1524] border-white/10'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <img
                        src={getMasterPortrait(m.id)}
                        alt={m.name}
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 rounded-lg object-cover object-top shrink-0 border border-[#d9a84e]/60"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#f8f3e8] truncate">{m.name}</span>
                          <span className="text-[10px] text-[#b9b1a1] shrink-0">{reg?.shortName}</span>
                        </div>
                        <p className="text-[10px] text-[#d9a84e] mt-0.5 truncate">{m.title}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span className="px-1.5 py-0.5 rounded bg-white/8 text-[#f3ede0]">
                            {mWeaponInfo.label}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded font-semibold ${
                              compatible
                                ? 'bg-[#1e3d36] text-[#7fd1be]'
                                : 'bg-[#3d251b] text-[#ffaa75]'
                            }`}
                          >
                            {compatible ? 'Hợp binh khí' : 'Khác binh khí'}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#f3ede0]">
                        Truyền: <strong style={{ color: m.taughtSkill.color }}>{m.taughtSkill.name}</strong>
                      </p>
                      <p className="text-[10px] text-[#b9b1a1]">{m.taughtSkill.desc}</p>
                      <p className="text-[10px] text-[#7fd1be] mt-0.5">{m.passiveBonus}</p>
                    </div>

                    {confirmingSwitch && !compatible ? (
                      <div className="rounded-md bg-[#2b1f1a] border border-[#e08a42]/60 p-2 space-y-1.5">
                        <p className="text-[10px] text-[#ffcca8] leading-snug">
                          Bạn đang cầm <strong>{myWeaponInfo.label}</strong>, không thể học trực tiếp{' '}
                          <strong>{mWeaponInfo.styleName}</strong> của {m.name}. Bạn muốn:
                        </p>
                        <div className="flex flex-col gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onApprentice(m, true);
                              setPendingMasterId(null);
                            }}
                            className="w-full py-1.5 rounded bg-[#5ee8d2] text-[#0c1414] font-semibold text-[11px] cursor-pointer"
                          >
                            Đổi sang {mWeaponInfo.label} &amp; Bái sư
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingMasterId(null)}
                            className="w-full py-1 rounded bg-white/10 hover:bg-white/15 text-[#dfd8c9] text-[10px] cursor-pointer"
                          >
                            Giữ {myWeaponInfo.label} (chọn sư phụ khác)
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (compatible) {
                              onApprentice(m, false);
                            } else {
                              setPendingMasterId(m.id);
                            }
                          }}
                          className={`flex-1 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                            isMine
                              ? 'bg-[#5ee8d2]/20 text-[#5ee8d2] border border-[#5ee8d2]/40'
                              : compatible
                                ? 'bg-[#d9a84e] hover:bg-[#ebbf67] text-[#11151f]'
                                : 'bg-[#3b2920] hover:bg-[#4d3528] text-[#ffcca8] border border-[#e08a42]/50'
                          }`}
                        >
                          {isMine
                            ? 'Đang theo học'
                            : compatible
                              ? 'Bái sư học võ'
                              : `Đổi ${mWeaponInfo.label} & Bái sư`}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onTeleportRegion(m.regionId);
                            onClose();
                          }}
                          className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/15 text-[11px] text-[#f3ede0] cursor-pointer"
                        >
                          Tới gặp
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. MASTER QUICK TALK */}
        {drawer === 'master-talk' && talkMaster && (() => {
          const compatible = isWeaponCompatible(weapon, talkMaster.weapon);
          const mWeaponInfo = getWeaponInfo(talkMaster.weapon);
          return (
            <div className="p-6 space-y-4">
              <Header
                icon={GraduationCap}
                title={talkMaster.name}
                subtitle={talkMaster.title}
                onClose={onClose}
              />
              <div className="flex items-start gap-3.5 py-2">
                <img
                  src={getMasterPortrait(talkMaster.id)}
                  alt={talkMaster.name}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 rounded-xl object-cover object-top shrink-0 border-2 border-[#e5b553]"
                />
                <div className="space-y-1.5">
                  {talkMaster.lines.map((l, i) => (
                    <p key={i} className="font-display text-sm sm:text-base leading-relaxed text-[#f3ede0]">
                      “{l}”
                    </p>
                  ))}
                </div>
              </div>
              <div className="rounded-lg bg-[#0d1424] border border-[#d9a84e]/30 p-3 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[#d9a84e] font-semibold">
                    Tuyệt học truyền thụ (Phím 4): {talkMaster.taughtSkill.name}
                  </span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                      compatible ? 'bg-[#1e3d36] text-[#7fd1be]' : 'bg-[#3d251b] text-[#ffaa75]'
                    }`}
                  >
                    {compatible ? `Hợp ${mWeaponInfo.label}` : `Yêu cầu ${mWeaponInfo.label}`}
                  </span>
                </div>
                <p className="text-xs text-[#c7bfb0]">{talkMaster.taughtSkill.desc}</p>
                <p className="text-[11px] text-[#7fd1be]">Bị động: {talkMaster.passiveBonus}</p>
              </div>

              {!compatible ? (
                <div className="rounded-lg bg-[#2b1f1a] border border-[#e08a42]/60 p-3 space-y-2">
                  <p className="text-xs text-[#ffcca8]">
                    Bạn đang cầm <strong>{myWeaponInfo.label}</strong> ({myWeaponInfo.styleName}), không khớp với{' '}
                    <strong>{mWeaponInfo.label}</strong> ({mWeaponInfo.styleName}) của sư phụ {talkMaster.name}.
                  </p>
                  <div className="flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 rounded-lg bg-white/10 text-xs text-[#d8d0c0] cursor-pointer"
                    >
                      Giữ {myWeaponInfo.label}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onApprentice(talkMaster, true);
                        onClose();
                      }}
                      className="px-4 py-2 rounded-lg bg-[#5ee8d2] text-[#0c1414] font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Swords className="w-3.5 h-3.5" />
                      Đổi sang {mWeaponInfo.label} &amp; Bái sư
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-lg bg-white/10 text-xs text-[#d8d0c0] cursor-pointer"
                  >
                    Cáo từ
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onApprentice(talkMaster, false);
                      onClose();
                    }}
                    className="px-5 py-2 rounded-lg bg-[#d9a84e] hover:bg-[#ebbf67] text-[#11151f] font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    {talkMaster.id === masterId ? 'Đã là Sư phụ' : 'Quỳ bái sư & Nhận võ công'}
                  </button>
                </div>
              )}
            </div>
          );
        })()}

        {/* 5. WORLD MAP (7 REGIONS) */}
        {drawer === 'map' && (
          <div className="p-5 overflow-y-auto scroll-ink space-y-4">
            <Header
              icon={Compass}
              title="Bản Đồ Giang Hồ (7 Thành & Khu Vực)"
              subtitle="Chọn bất kỳ thành trì hoặc cấm địa nào để dịch chuyển tức thì"
              onClose={onClose}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {REGIONS.map((reg) => {
                const mastersHere = MASTERS.filter((m) => m.regionId === reg.id);
                return (
                  <button
                    key={reg.id}
                    type="button"
                    onClick={() => {
                      onTeleportRegion(reg.id);
                      onClose();
                    }}
                    className="text-left rounded-lg p-3.5 bg-[#0e1524] hover:bg-[#192338] border border-white/10 hover:border-[#d9a84e] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#f8f3e8] inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#d9a84e]" />
                        {reg.name}
                      </span>
                      <span className="text-[10px] text-[#7fd1be]">{reg.recommendedLevel}</span>
                    </div>
                    <p className="text-[11px] text-[#b9b1a1] mt-1">{reg.subtitle}</p>
                    {mastersHere.length > 0 && (
                      <p className="text-[10px] text-[#5ee8d2] mt-1.5">
                        Sư phụ: {mastersHere.map((m) => m.name).join(' · ')}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 6. CLAN / IDENTITY / WEAPON / OUTFIT SWITCHER */}
        {drawer === 'clan' && (
          <form
            className="p-5 overflow-y-auto scroll-ink space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              onChangeIdentity(draftName.trim().slice(0, 22) || heroName, getClan(draftClan), {
                gender: draftGender,
                weapon: draftWeapon,
                outfitStyle: draftOutfit,
              });
              onClose();
            }}
          >
            <Header
              icon={Users}
              title="Nhân Vật, Binh Khí & Trang Phục"
              subtitle="Tự do phối giới tính, binh khí và 7 kiểu trang phục 3D riêng biệt"
              onClose={onClose}
            />
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end">
              <div>
                <label className="block text-xs text-[#c7bfb0] mb-1">Hiệp danh</label>
                <input
                  type="text"
                  maxLength={22}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="w-full rounded-lg bg-[#0d1424] border border-[#d9a84e]/25 px-3.5 py-2 text-sm text-[#f3ede0] focus:outline-none focus:border-[#d9a84e]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#c7bfb0] mb-1">Giới tính</label>
                <div className="flex rounded-lg overflow-hidden border border-[#d9a84e]/35 bg-[#0d1424]">
                  {(
                    [
                      { id: 'male', label: 'Nam' },
                      { id: 'female', label: 'Nữ' },
                    ] as const
                  ).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setDraftGender(g.id)}
                      className={`px-4 py-2 text-xs font-semibold cursor-pointer ${
                        draftGender === g.id ? 'bg-[#d9a84e] text-[#11151f]' : 'text-[#d8d0c0]'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#d9a84e] mb-1.5">Gia tộc (quyết định bộ chiêu 1–2–3)</p>
              <div className="grid grid-cols-2 gap-2">
                {CLANS.map((c) => {
                  const active = draftClan === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setDraftClan(c.id);
                        setDraftOutfit(c.outfitStyle);
                      }}
                      className={`text-left rounded-lg p-2 border cursor-pointer flex items-center gap-2.5 ${
                        active ? 'bg-[#2a241b] border-[#d9a84e]' : 'bg-[#0e1524] border-white/10'
                      }`}
                    >
                      <img
                        src={getClanPortrait(c.id, draftGender)}
                        alt={c.shortName}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-md object-cover object-top shrink-0 border border-[#d9a84e]/40"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="text-xs font-semibold block truncate">{c.shortName}</span>
                        <p className="text-[10px] text-[#d9a84e] truncate">{c.familyLine}</p>
                        <p className="text-[10px] text-[#9e9688] truncate">{c.specialty}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#d9a84e] mb-1.5">Binh khí đang cầm</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {WEAPON_OPTIONS.map((w) => {
                  const active = draftWeapon === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setDraftWeapon(w.id)}
                      className={`text-left rounded-lg px-2.5 py-2 border cursor-pointer ${
                        active
                          ? 'bg-[#1a2e2c] border-[#5ee8d2] text-[#f3fffc]'
                          : 'bg-[#0e1524] border-white/10 text-[#c7bfb0]'
                      }`}
                    >
                      <div className="text-xs font-semibold truncate">{w.label}</div>
                      <div className="text-[10px] text-[#7fd1be] truncate">{w.styleName}</div>
                    </button>
                  );
                })}
              </div>
              {currentMaster && !isWeaponCompatible(draftWeapon, currentMaster.weapon) && (
                <div className="mt-2 rounded-lg bg-[#2b1f1a] border border-[#e08a42]/60 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#ffcca8]">
                  <span>
                    Binh khí này khác với tuyệt học <strong>{currentMaster.taughtSkill.name}</strong> của {currentMaster.name} (cần{' '}
                    <strong>{getWeaponInfo(currentMaster.weapon).label}</strong>).
                  </span>
                  <button
                    type="button"
                    onClick={() => setDraftWeapon(currentMaster.weapon)}
                    className="px-2.5 py-1 rounded bg-[#5ee8d2] text-[#0c1414] font-semibold cursor-pointer"
                  >
                    Dùng {getWeaponInfo(currentMaster.weapon).label}
                  </button>
                </div>
              )}
            </div>

            <div>
              <p className="text-xs font-semibold text-[#d9a84e] mb-1.5">Kiểu trang phục 3D</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {OUTFIT_OPTIONS.map((o) => {
                  const active = draftOutfit === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setDraftOutfit(o.id)}
                      className={`text-left rounded-lg px-2.5 py-1.5 border cursor-pointer ${
                        active
                          ? 'bg-[#2a241b] border-[#d9a84e] text-[#fff6e3]'
                          : 'bg-[#0e1524] border-white/10 text-[#c7bfb0]'
                      }`}
                    >
                      <div className="text-[11px] font-semibold truncate">{o.label}</div>
                      <div className="text-[9px] text-[#9e9688] truncate">{o.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {onImportGlb && (
              <div className="rounded-lg bg-[#0d1522] border border-[#5ee8d2]/30 p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] text-[#d6cec0]">
                  <div className="font-semibold text-[#5ee8d2]">Nạp mô hình nhân vật 3D (.glb / .gltf)</div>
                  <div className="text-[10px] text-[#9e9688]">
                    Hỗ trợ gắn xương Mixamo/Blender (idle, walk, attack, cast).
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <label className="px-3 py-1.5 rounded bg-[#5ee8d2]/20 hover:bg-[#5ee8d2]/30 border border-[#5ee8d2]/50 text-[#5ee8d2] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Chọn file .glb
                    <input
                      type="file"
                      accept=".glb,.gltf"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onImportGlb(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {hasCustomGlb && onResetGlb && (
                    <button
                      type="button"
                      onClick={onResetGlb}
                      className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-[11px] text-[#f3ede0] cursor-pointer"
                    >
                      Mặc định
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="px-4 py-2 text-xs text-[#b9b1a1] cursor-pointer">
                Hủy
              </button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-[#d9a84e] text-[#11151f] font-semibold text-xs cursor-pointer">
                Áp dụng ngay
              </button>
            </div>
          </form>
        )}

        {/* 7. SOCIAL WISH WALL / LANTERN / INCENSE / FORTUNE */}
        {drawer === 'wishes' && (
          <div className="p-5 overflow-y-auto scroll-ink space-y-3">
            <Header
              icon={ScrollText}
              title="Lời Nguyện Giang Hồ"
              subtitle="Khu vực giao lưu cộng đồng (Thành Thê Lương · Hàn Thủy Tự)"
              onClose={onClose}
            />
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!wishDraft.trim()) return;
                onPostWish(wishDraft.trim());
                setWishDraft('');
              }}
            >
              <input
                type="text"
                maxLength={140}
                value={wishDraft}
                onChange={(e) => setWishDraft(e.target.value)}
                placeholder="Gửi lời chúc tới đồng đạo..."
                className="flex-1 rounded-lg bg-[#0d1424] border border-white/15 px-3 py-2 text-xs text-[#f3ede0]"
              />
              <button type="submit" className="px-3.5 py-2 rounded-lg bg-[#d9a84e] text-[#11151f] font-semibold text-xs inline-flex items-center gap-1 cursor-pointer">
                <Send className="w-3.5 h-3.5" /> Gửi
              </button>
            </form>
            <div className="space-y-2 max-h-60 overflow-y-auto scroll-ink pr-1">
              {wishes.map((w) => (
                <div key={w.id} className="pb-2 border-b hud-divider">
                  <div className="text-[11px] text-[#9e9688]">
                    <strong className="text-[#f3ede0]">{w.author}</strong> · {getClan(w.clan).shortName}
                  </div>
                  <p className="text-xs text-[#dfd8c9] mt-0.5">{w.message}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {drawer === 'lantern' && (
          <form
            className="p-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              onReleaseLantern(lanternMsg.trim() || 'Chúc bằng hữu thượng lộ bình an.', lanternColor);
              setLanternMsg('');
              onClose();
            }}
          >
            <Header icon={Sparkles} title="Thả Hoa Đăng" subtitle="Hồ nhỏ ngoại ô Thành Thê Lương" onClose={onClose} />
            <div className="grid grid-cols-4 gap-2">
              {LANTERN_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setLanternColor(c.hex)}
                  className={`py-2 rounded-lg border text-xs flex flex-col items-center gap-1 cursor-pointer ${
                    lanternColor === c.hex ? 'border-[#d9a84e] bg-[#1a2438]' : 'border-white/10 bg-[#0e1524]'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full" style={{ backgroundColor: c.hex }} />
                  {c.name}
                </button>
              ))}
            </div>
            <input
              type="text"
              maxLength={120}
              value={lanternMsg}
              onChange={(e) => setLanternMsg(e.target.value)}
              placeholder="Lời nguyện gửi theo hoa đăng..."
              className="w-full rounded-lg bg-[#0d1424] border border-white/15 px-3 py-2 text-xs text-[#f3ede0]"
            />
            <div className="flex justify-end">
              <button type="submit" className="px-5 py-2 rounded-lg bg-[#d9a84e] text-[#11151f] font-semibold text-xs cursor-pointer">
                Thả đèn
              </button>
            </div>
          </form>
        )}

        {drawer === 'incense' && (
          <form
            className="p-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              onLightIncense(incenseMsg.trim());
              setIncenseMsg('');
              onClose();
            }}
          >
            <Header icon={Flame} title="Thắp Hương Cầu An" subtitle="Góc tĩnh tâm Hàn Thủy Tự (không tăng Tu Vi)" onClose={onClose} />
            <input
              type="text"
              maxLength={120}
              value={incenseMsg}
              onChange={(e) => setIncenseMsg(e.target.value)}
              placeholder="Lời khấn bình an..."
              className="w-full rounded-lg bg-[#0d1424] border border-white/15 px-3 py-2 text-xs text-[#f3ede0]"
            />
            <div className="flex justify-end">
              <button type="submit" className="px-5 py-2 rounded-lg bg-[#d9a84e] text-[#11151f] font-semibold text-xs cursor-pointer">
                Dâng hương
              </button>
            </div>
          </form>
        )}

        {drawer === 'fortune' && fortuneSlip && (
          <div className="p-5 space-y-4 text-center">
            <Header icon={ScrollText} title={fortuneSlip.title} subtitle={`${fortuneSlip.number} · ${fortuneSlip.tier}`} onClose={onClose} />
            <pre className="font-display italic text-base leading-7 text-[#f5efe1] whitespace-pre-wrap">
              {fortuneSlip.poem}
            </pre>
            <p className="text-xs text-[#c7bfb0]">{fortuneSlip.meaning}</p>
            <div className="flex justify-between pt-2">
              <button type="button" onClick={onRedrawFortune} className="text-xs text-[#d9a84e] cursor-pointer">
                Rút lại
              </button>
              <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#d9a84e] text-[#11151f] font-semibold text-xs cursor-pointer">
                Đóng
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Header({
  icon: Icon,
  title,
  subtitle,
  onClose,
}: {
  icon: typeof Backpack;
  title: string;
  subtitle: string;
  onClose: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3 pb-3 border-b hud-divider">
      <div>
        <h2 className="font-display text-xl font-semibold text-[#f8f3e8] flex items-center gap-2">
          <Icon className="w-5 h-5 text-[#d9a84e]" />
          {title}
        </h2>
        <p className="text-[11px] text-[#b9b1a1] mt-0.5">{subtitle}</p>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Đóng"
        className="p-1.5 rounded-lg text-[#b9b1a1] hover:text-[#f8f3e8] hover:bg-white/5 cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
