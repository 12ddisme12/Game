import { useState } from 'react';
import {
  Backpack,
  LogOut,
  Compass,
  GitBranch,
  GraduationCap,
  Map as MapIcon,
  MessageSquare,
  Moon,
  ScrollText,
  Send,
  Sun,
  Sunset,
  Swords,
  Users,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { getClanPortrait } from '../assets/art.ts';
import type {
  ClanInfo,
  MasterNpc,
  QuestDef,
  RealmInfo,
  RegionInfo,
  SkillDef,
  TimeOfDay,
  WeaponType,
} from '../shared/lore.ts';
import type { EnemyTargetSnapshot, MiniMapSnapshot } from '../game/world.ts';

export type DrawerKind =
  | null
  | 'bag'
  | 'meridian'
  | 'master'
  | 'map'
  | 'clan'
  | 'wishes'
  | 'lantern'
  | 'incense'
  | 'fortune'
  | 'master-talk';

export interface ChatLine {
  id: string;
  sender: string;
  text: string;
  tone: 'world' | 'system' | 'loot';
}

interface MmorpgHudProps {
  heroName: string;
  clan: ClanInfo;
  weapon: WeaponType;
  master: MasterNpc | null;
  masterSkillLevel: number;
  level: number;
  realm: RealmInfo;
  xp: number;
  xpNext: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  power: number;
  silver: number;
  stones: number;
  onlineCount: number;
  region: RegionInfo;
  target: EnemyTargetSnapshot | null;
  miniMap: MiniMapSnapshot | null;
  cooldowns: Record<string, number>;
  autoCombat: boolean;
  quests: QuestDef[];
  questProgress: Record<string, number>;
  claimedQuests: string[];
  nearbyPrompt: { label: string; sub: string; onTrigger: () => void } | null;
  chatLines: ChatLine[];
  timeOfDay: TimeOfDay;
  muted: boolean;
  onLogout: () => void;
  onOpenDrawer: (kind: DrawerKind) => void;
  onAttack: () => void;
  onCastSkill: (skill: SkillDef, isMasterSkill?: boolean) => void;
  onDodge: () => void;
  onToggleAuto: () => void;
  onAutoRunQuest: (q: QuestDef) => void;
  onSendChat: (text: string) => void;
  onCycleTime: () => void;
  onToggleMute: () => void;
}

export function MmorpgHud({
  heroName,
  clan,
  weapon,
  master,
  masterSkillLevel,
  level,
  realm,
  xp,
  xpNext,
  hp,
  maxHp,
  mp,
  maxMp,
  power,
  silver,
  stones,
  onlineCount,
  region,
  target,
  miniMap,
  cooldowns,
  autoCombat,
  quests,
  questProgress,
  claimedQuests,
  nearbyPrompt,
  chatLines,
  timeOfDay,
  muted,
  onLogout,
  onOpenDrawer,
  onAttack,
  onCastSkill,
  onDodge,
  onToggleAuto,
  onAutoRunQuest,
  onSendChat,
  onCycleTime,
  onToggleMute,
}: MmorpgHudProps) {
  const [chatDraft, setChatDraft] = useState('');
  const [chatOpen, setChatOpen] = useState(true);

  const hpPct = Math.max(0, Math.min(100, Math.round((hp / Math.max(1, maxHp)) * 100)));
  const mpPct = Math.max(0, Math.min(100, Math.round((mp / Math.max(1, maxMp)) * 100)));
  const xpPct = Math.max(0, Math.min(100, Math.round((xp / Math.max(1, xpNext)) * 100)));

  const activeQuest = quests.find((q) => !claimedQuests.includes(q.id)) ?? null;
  const masterSkill = master?.taughtSkill ?? null;
  const masterWeaponMismatch = Boolean(master && master.weapon !== weapon);

  const submitChat = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = chatDraft.trim();
    if (!txt) return;
    onSendChat(txt);
    setChatDraft('');
  };

  return (
    <>
      {/* TOP-LEFT: Classic MMORPG Character Status Frame */}
      <div className="fixed top-3 left-3 z-20 pointer-events-auto hud-panel rounded-xl px-3 py-2.5 w-[278px] sm:w-[308px]">
        <div className="flex items-center gap-2.5">
          {/* Painted Clan Portrait / Level Badge */}
          <button
            type="button"
            onClick={() => onOpenDrawer('clan')}
            className="relative w-12 h-12 rounded-xl shrink-0 border-2 border-[#f0c560] cursor-pointer shadow-md"
            style={{ backgroundColor: clan.robeColor }}
            title="Đổi gia tộc / hiệp danh / nạp model 3D .glb"
          >
            <img
              src={getClanPortrait(clan.id)}
              alt={clan.shortName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top rounded-[10px]"
            />
            <span className="absolute -bottom-1.5 -right-1.5 px-1.5 py-0 rounded bg-[#f0c560] text-[#1a1308] text-[10px] font-bold tabular-nums border border-[#1a1308]">
              {level}
            </span>
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#f8f3e8] truncate">{heroName}</span>
              <span className="text-[10px] font-semibold text-[#f5c85b] tabular-nums whitespace-nowrap">
                LC {power}
              </span>
            </div>
            <div className="text-[10px] text-[#c7bfb0] truncate">
              {clan.shortName} · {realm.name}
            </div>
            {/* HP Bar */}
            <div className="mt-1 relative h-2 rounded-full bg-[#1a1416] overflow-hidden border border-white/10">
              <div className="h-full bg-[#c9382e] transition-all duration-150" style={{ width: `${hpPct}%` }} />
            </div>
            {/* MP Bar */}
            <div className="mt-0.5 relative h-1.5 rounded-full bg-[#101824] overflow-hidden">
              <div className="h-full bg-[#3e8ed0] transition-all duration-150" style={{ width: `${mpPct}%` }} />
            </div>
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between text-[10px] text-[#b9b1a1] tabular-nums">
          <span>Bạc: {silver}</span>
          <span>Đá CH: {stones}</span>
          <span>{onlineCount} online</span>
        </div>
        {/* Subtle XP bar at bottom edge */}
        <div className="mt-1.5 h-1 rounded-full bg-white/10 overflow-hidden">
          <div className="h-full bg-[#e5b85c]" style={{ width: `${xpPct}%` }} />
        </div>
      </div>

      {/* TOP-CENTER: Target Enemy / World Boss HP Frame */}
      {target && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none hud-panel rounded-lg px-4 py-2 w-[250px] sm:w-[290px] border-[#c9382e]/50">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className={`font-semibold truncate ${target.isBoss ? 'text-[#ffd066]' : 'text-[#f8f3e8]'}`}>
              {target.name}
            </span>
            <span className="text-[10px] text-[#c7bfb0] tabular-nums shrink-0 ml-2">
              Cấp {target.level}
            </span>
          </div>
          <div className="relative h-2.5 rounded-full bg-[#1a1214] overflow-hidden border border-[#c9382e]/40">
            <div
              className={`h-full transition-all duration-150 ${target.isBoss ? 'bg-[#e89f2a]' : 'bg-[#c9382e]'}`}
              style={{ width: `${Math.max(0, Math.round((target.hp / Math.max(1, target.maxHp)) * 100))}%` }}
            />
          </div>
          <div className="mt-0.5 text-[10px] text-center text-[#d8d0c0] tabular-nums">
            {target.hp} / {target.maxHp}
          </div>
        </div>
      )}

      {/* TOP-RIGHT: Live Mini-map + Compact MMORPG Menu Strip */}
      <div className="fixed top-3 right-3 z-20 pointer-events-auto flex flex-col items-end gap-1.5">
        <div className="hud-panel rounded-xl p-2 flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenDrawer('map')}
            className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-lg bg-[#0d1626] border border-[#d9a84e]/40 overflow-hidden cursor-pointer"
            title="Mở Bản đồ thế giới (7 khu vực)"
          >
            <svg viewBox="-80 -80 160 160" className="w-full h-full">
              {/* Grid lines */}
              <line x1="-80" y1="0" x2="80" y2="0" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
              <line x1="0" y1="-80" x2="0" y2="80" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
              {/* Radar dots */}
              {miniMap?.dots.map((d) => {
                if (d.kind === 'master') {
                  return <circle key={d.id} cx={d.x} cy={d.z} r="3.2" fill="#5ee8d2" />;
                }
                if (d.kind === 'boss') {
                  return <rect key={d.id} x={d.x - 3.4} y={d.z - 3.4} width="6.8" height="6.8" transform={`rotate(45 ${d.x} ${d.z})`} fill="#f5c85b" />;
                }
                if (d.kind === 'monster') {
                  return <circle key={d.id} cx={d.x} cy={d.z} r="2.2" fill="#d9453a" />;
                }
                if (d.kind === 'remote') {
                  return <circle key={d.id} cx={d.x} cy={d.z} r="2.6" fill="#ffffff" />;
                }
                return <circle key={d.id} cx={d.x} cy={d.z} r="2.1" fill="#a88cff" />;
              })}
              {/* Local player arrow */}
              {miniMap && (
                <circle cx={miniMap.px} cy={miniMap.pz} r="4" fill="#ffe17d" stroke="#11151f" strokeWidth="1.5" />
              )}
            </svg>
            <span className="absolute bottom-1 left-1 right-1 text-[9px] font-semibold text-[#f3ede0] bg-[#0b101c]/80 rounded px-1 truncate">
              {region.shortName}
            </span>
          </button>

          {/* Compact Utility Buttons */}
          <div className="grid grid-cols-4 gap-1">
            <HudIconBtn icon={MapIcon} title="Bản đồ thế giới" onClick={() => onOpenDrawer('map')} />
            <HudIconBtn icon={Backpack} title="Hành trang & Cường hóa" onClick={() => onOpenDrawer('bag')} />
            <HudIconBtn icon={GitBranch} title="Kinh mạch" onClick={() => onOpenDrawer('meridian')} />
            <HudIconBtn icon={GraduationCap} title="Bái sư & Truyền võ công" onClick={() => onOpenDrawer('master')} highlight={!master} />
            <HudIconBtn icon={Users} title="Gia tộc / Hiệp danh" onClick={() => onOpenDrawer('clan')} />
            <HudIconBtn icon={LogOut} title="Đăng xuất" onClick={onLogout} />
            <HudIconBtn icon={ScrollText} title="Bảng lời nguyện" onClick={() => onOpenDrawer('wishes')} />
            <button
              type="button"
              onClick={onCycleTime}
              title="Đổi thời tiết"
              className="w-7 h-7 rounded-md bg-[#121a2b] hover:bg-[#1e2a42] border border-white/10 flex items-center justify-center text-[#f3ede0] cursor-pointer"
            >
              {timeOfDay === 'snow-night' ? <Moon className="w-3.5 h-3.5 text-[#cfe3ff]" /> : timeOfDay === 'dawn' ? <Sun className="w-3.5 h-3.5 text-[#ffd266]" /> : <Sunset className="w-3.5 h-3.5 text-[#ff9f5c]" />}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              title="Âm thanh"
              className="w-7 h-7 rounded-md bg-[#121a2b] hover:bg-[#1e2a42] border border-white/10 flex items-center justify-center text-[#f3ede0] cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-[#8c8577]" /> : <Volume2 className="w-3.5 h-3.5 text-[#d9a84e]" />}
            </button>
          </div>
        </div>
      </div>

      {/* LEFT: Compact Quest Tracker (click to auto-run!) */}
      {activeQuest && (
        <div className="fixed top-[146px] left-3 z-20 pointer-events-auto hud-panel rounded-lg px-3 py-2 w-[212px] hidden sm:block">
          <div className="flex items-center justify-between text-[10px] text-[#d9a84e] font-semibold mb-0.5">
            <span>Nhiệm vụ chính tuyến</span>
            <span className="tabular-nums">
              {Math.min(questProgress[activeQuest.id] ?? 0, activeQuest.goal)}/{activeQuest.goal}
            </span>
          </div>
          <p className="text-xs font-semibold text-[#f8f3e8] truncate">{activeQuest.title}</p>
          <p className="text-[10px] text-[#b9b1a1] leading-snug mt-0.5">{activeQuest.desc}</p>
          <button
            type="button"
            onClick={() => onAutoRunQuest(activeQuest)}
            className="mt-1.5 w-full inline-flex items-center justify-center gap-1 py-1 rounded bg-[#d9a84e]/20 hover:bg-[#d9a84e]/35 border border-[#d9a84e]/40 text-[10px] font-semibold text-[#f5cb6e] cursor-pointer"
          >
            <Compass className="w-3 h-3" />
            Tự tìm đường
          </button>
        </div>
      )}

      {/* Nearby NPC / Temple Prompt */}
      {nearbyPrompt && (
        <button
          type="button"
          onClick={nearbyPrompt.onTrigger}
          className="fixed bottom-44 left-1/2 -translate-x-1/2 z-20 pointer-events-auto hud-panel flex items-center gap-2.5 px-4 py-2 rounded-lg hover:border-[#d9a84e] cursor-pointer"
        >
          <span className="px-1.5 py-0.5 rounded bg-[#d9a84e] text-[#11151f] font-bold text-[11px]">E</span>
          <span className="text-left">
            <span className="block text-xs font-semibold text-[#f8f3e8] whitespace-nowrap">{nearbyPrompt.label}</span>
            <span className="block text-[10px] text-[#b9b1a1] whitespace-nowrap">{nearbyPrompt.sub}</span>
          </span>
        </button>
      )}

      {/* BOTTOM-LEFT: Collapsible World & System Chat */}
      <div className="fixed bottom-3 left-3 z-20 pointer-events-auto w-[250px] sm:w-[300px]">
        <button
          type="button"
          onClick={() => setChatOpen((o) => !o)}
          className="hud-panel mb-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] text-[#d8d0c0] cursor-pointer"
        >
          <MessageSquare className="w-3 h-3 text-[#d9a84e]" />
          {chatOpen ? 'Ẩn khung chat' : 'Mở kênh giang hồ'}
        </button>

        {chatOpen && (
          <div className="hud-panel rounded-xl overflow-hidden">
            <div className="max-h-24 overflow-y-auto scroll-ink px-2.5 py-1.5 space-y-1 text-[11px]">
              {chatLines.map((line) => (
                <div key={line.id} className="leading-snug">
                  <span
                    className={`font-semibold ${
                      line.tone === 'loot'
                        ? 'text-[#f5c85b]'
                        : line.tone === 'system'
                          ? 'text-[#7fd1be]'
                          : 'text-[#d9a84e]'
                    }`}
                  >
                    {line.sender}:{' '}
                  </span>
                  <span className="text-[#e6dfd1]">{line.text}</span>
                </div>
              ))}
            </div>
            <form onSubmit={submitChat} className="flex items-center border-t hud-divider px-2 py-1 gap-1">
              <input
                type="text"
                maxLength={100}
                value={chatDraft}
                onChange={(e) => setChatDraft(e.target.value)}
                placeholder="Trò chuyện thế giới..."
                className="flex-1 bg-transparent text-xs text-[#f3ede0] placeholder-[#7d776b] focus:outline-none px-1"
              />
              <button
                type="submit"
                className="p-1 rounded bg-[#d9a84e] text-[#11151f] cursor-pointer"
                aria-label="Gửi"
              >
                <Send className="w-3 h-3" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* BOTTOM-RIGHT: Classic Action MMORPG Skill Wheel */}
      <div className="fixed bottom-3 right-3 z-20 pointer-events-auto flex flex-col items-end gap-2">
        <div className="flex items-center gap-1.5">
          {/* Auto Combat Toggle */}
          <button
            type="button"
            onClick={onToggleAuto}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
              autoCombat
                ? 'bg-[#d9a84e] text-[#11151f] border-[#ffe394]'
                : 'hud-panel text-[#d8d0c0] hover:border-[#d9a84e]/60'
            }`}
          >
            {autoCombat ? 'AUTO: BẬT' : 'AUTO ĐÁNH'}
          </button>
          {/* Dodge / Khinh công */}
          <button
            type="button"
            onClick={onDodge}
            className="hud-panel inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] text-[#8bd0f2] hover:border-[#8bd0f2]/60 cursor-pointer"
            title="Khinh công né đòn (Space)"
          >
            <Wind className="w-3.5 h-3.5" />
            Lướt
          </button>
        </div>

        <div className="flex items-end gap-2">
          {/* 3 Clan Skills */}
          {clan.skills.map((sk, idx) => {
            const cd = cooldowns[sk.id] ?? 0;
            const ready = cd <= 0 && mp >= sk.mpCost;
            return (
              <SkillCircle
                key={sk.id}
                label={sk.name}
                keyBadge={String(idx + 1)}
                color={sk.color}
                cooldown={cd}
                disabled={!ready}
                onClick={() => onCastSkill(sk, false)}
              />
            );
          })}

          {/* Skill Slot 4: Master Inherited Skill! */}
          {masterSkill ? (
            <SkillCircle
              label={`${masterSkill.name} (T.${masterSkillLevel})${masterWeaponMismatch ? ' — Lệch binh khí!' : ''}`}
              keyBadge="4"
              color={masterWeaponMismatch ? '#e08a42' : masterSkill.color}
              cooldown={cooldowns[masterSkill.id] ?? 0}
              disabled={(cooldowns[masterSkill.id] ?? 0) > 0 || mp < masterSkill.mpCost || masterWeaponMismatch}
              isMaster
              mismatch={masterWeaponMismatch}
              onClick={() => onCastSkill(masterSkill, true)}
            />
          ) : (
            <button
              type="button"
              onClick={() => onOpenDrawer('master')}
              className="w-13 h-13 rounded-full bg-[#131a29]/90 border-2 border-dashed border-[#5ee8d2]/60 flex flex-col items-center justify-center text-[9px] text-[#5ee8d2] font-semibold cursor-pointer hover:bg-[#192838]"
              title="Bái sư để mở khóa Tuyệt học số 4"
            >
              <GraduationCap className="w-4 h-4 mb-0.5" />
              Bái sư
            </button>
          )}

          {/* Main Normal Attack Button */}
          <button
            type="button"
            onClick={onAttack}
            className="w-16 h-16 rounded-full bg-[#9e2a22] hover:bg-[#b8342a] active:scale-95 border-2 border-[#f2c86b] shadow-[0_0_18px_rgba(184,52,42,0.55)] flex flex-col items-center justify-center text-[#fff5dc] cursor-pointer transition-transform"
            title="Đánh thường (J)"
          >
            <Swords className="w-6 h-6" />
            <span className="text-[9px] font-bold tracking-wider mt-0.5">J</span>
          </button>
        </div>
      </div>
    </>
  );
}

function HudIconBtn({
  icon: Icon,
  title,
  onClick,
  highlight,
}: {
  icon: typeof MapIcon;
  title: string;
  onClick: () => void;
  highlight?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`w-7 h-7 rounded-md border flex items-center justify-center cursor-pointer transition-colors ${
        highlight
          ? 'bg-[#1a3335] border-[#5ee8d2] text-[#5ee8d2]'
          : 'bg-[#121a2b] hover:bg-[#1e2a42] border-white/10 text-[#f3ede0]'
      }`}
    >
      <Icon className="w-3.5 h-3.5" />
    </button>
  );
}

function SkillCircle({
  label,
  keyBadge,
  color,
  cooldown,
  disabled,
  isMaster,
  mismatch,
  onClick,
}: {
  label: string;
  keyBadge: string;
  color: string;
  cooldown: number;
  disabled: boolean;
  isMaster?: boolean;
  mismatch?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      className={`relative w-13 h-13 rounded-full flex flex-col items-center justify-center border-2 transition-transform active:scale-95 cursor-pointer overflow-hidden ${
        disabled ? 'opacity-65' : 'hover:scale-105'
      }`}
      style={{
        backgroundColor: '#121928',
        borderColor: mismatch ? '#d96b38' : isMaster ? '#f5cb6e' : color,
        boxShadow: isMaster && !disabled ? `0 0 14px ${color}66` : undefined,
      }}
    >
      <Zap className="w-4 h-4" style={{ color }} />
      <span className="text-[8px] font-semibold text-[#f3ede0] leading-none mt-0.5 max-w-[44px] truncate">
        {mismatch ? 'Lệch khí' : label.split(' ')[0]}
      </span>
      <span className="absolute top-0.5 right-1 text-[8px] font-bold text-[#c7bfb0]">
        {keyBadge}
      </span>
      {cooldown > 0 && (
        <div className="absolute inset-0 bg-[#080d17]/78 flex items-center justify-center text-xs font-bold text-[#f8f3e8] tabular-nums">
          {cooldown.toFixed(1)}
        </div>
      )}
    </button>
  );
}
