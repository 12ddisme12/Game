import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FORTUNE_SLIPS,
  MERIDIAN_NODES,
  QUESTS,
  REALMS,
  REGIONS,
  gearPowerStats,
  generateGearDrop,
  getClan,
  getLevelForXp,
  getMaster,
  getRealmForXp,
  getWeaponInfo,
  resolveClanId,
  resolveGenderType,
  resolveOutfitStyle,
  resolveWeaponType,
  type ClanId,
  type ClanInfo,
  type EquipSlot,
  type FortuneSlip,
  type GearItem,
  type GenderType,
  type LanternRecord,
  type MasterNpc,
  type MonsterSpawnDef,
  type OnlinePlayerSnapshot,
  type OutfitStyle,
  type PlayerPose,
  type QuestDef,
  type RegionInfo,
  type SkillDef,
  type TempleInteractable,
  type TimeOfDay,
  type WeaponType,
  type WishRecord,
  type WorldInitPayload,
  type WorldNotice,
} from './shared/lore.ts';
import { audioEngine } from './game/audio.ts';
import {
  KiemHanhWorld,
  type EnemyTargetSnapshot,
  type FloatTextEvent,
  type MiniMapSnapshot,
  type ProjectedLabel,
} from './game/world.ts';
import { EntryOverlay, type CharacterChoice } from './components/EntryOverlay.tsx';
import { MmorpgHud, type ChatLine, type DrawerKind } from './components/MmoprgHud.tsx';
import { RpgDrawers } from './components/RpgDrawers.tsx';

const STORAGE_KEY = 'tnkh_mmorpg_v1';

interface SavedCharacter {
  name: string;
  clan: ClanId;
  gender: GenderType;
  weapon: WeaponType;
  outfitStyle: OutfitStyle;
  xp: number;
  silver: number;
  stones: number;
  masterId: string | null;
  masterSkillLevel: number;
  equipped: Partial<Record<EquipSlot, GearItem>>;
  inventory: GearItem[];
  openedMeridians: string[];
  questProgress: Record<string, number>;
  claimedQuests: string[];
}

function starterGear(): Partial<Record<EquipSlot, GearItem>> {
  return {
    weapon: {
      uid: 'start-wpn',
      name: 'Thanh Cương Kiếm',
      slot: 'weapon',
      rarity: 'uncommon',
      atk: 26,
      def: 0,
      hp: 30,
      enhance: 0,
    },
    armor: {
      uid: 'start-arm',
      name: 'Bạch Y Trường Bào',
      slot: 'armor',
      rarity: 'common',
      atk: 0,
      def: 14,
      hp: 120,
      enhance: 0,
    },
  };
}

function loadCharacter(storageKey: string): SavedCharacter {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const p = JSON.parse(raw) as Partial<SavedCharacter>;
      const resolvedClan = getClan(resolveClanId(p.clan));
      return {
        name: typeof p.name === 'string' && p.name.trim() ? p.name.slice(0, 22) : 'Thiếu Niên Giang Hồ',
        clan: resolvedClan.id,
        gender: resolveGenderType(p.gender, resolvedClan.defaultGender ?? 'male'),
        weapon: resolveWeaponType(p.weapon, resolvedClan.weapon),
        outfitStyle: resolveOutfitStyle(p.outfitStyle, resolvedClan.outfitStyle),
        xp: typeof p.xp === 'number' && p.xp >= 0 ? p.xp : 0,
        silver: typeof p.silver === 'number' && p.silver >= 0 ? p.silver : 150,
        stones: typeof p.stones === 'number' && p.stones >= 0 ? p.stones : 5,
        masterId: typeof p.masterId === 'string' ? p.masterId : null,
        masterSkillLevel: typeof p.masterSkillLevel === 'number' && p.masterSkillLevel >= 1 ? Math.min(5, p.masterSkillLevel) : 1,
        equipped: p.equipped && typeof p.equipped === 'object' ? p.equipped : starterGear(),
        inventory: Array.isArray(p.inventory) ? p.inventory.slice(0, 30) : [],
        openedMeridians: Array.isArray(p.openedMeridians) ? p.openedMeridians : [],
        questProgress: p.questProgress && typeof p.questProgress === 'object' ? p.questProgress : {},
        claimedQuests: Array.isArray(p.claimedQuests) ? p.claimedQuests : [],
      };
    }
  } catch {
    // ignore storage errors
  }
  const defaultClan = getClan('tieu-thi');
  return {
    name: 'Thiếu Niên Giang Hồ',
    clan: defaultClan.id,
    gender: defaultClan.defaultGender ?? 'male',
    weapon: defaultClan.weapon,
    outfitStyle: defaultClan.outfitStyle,
    xp: 0,
    silver: 150,
    stones: 5,
    masterId: null,
    masterSkillLevel: 1,
    equipped: starterGear(),
    inventory: [],
    openedMeridians: [],
    questProgress: {},
    claimedQuests: [],
  };
}

function saveCharacter(storageKey: string, c: SavedCharacter) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(c));
  } catch {
    // ignore
  }
}

interface GameProps {
  account: { id: string; name: string };
  onLogout: () => void;
}

function prepareSave(storageKey: string) {
  try {
    if (localStorage.getItem(storageKey)) return;
    const legacy = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('tnkh_profile_v2');
    if (legacy && !localStorage.getItem('tnkh_migrated') &&
        window.confirm('Máy này có nhân vật từ phiên bản trước. Bạn muốn nhận nhân vật đó vào tài khoản hiện tại?')) {
      localStorage.setItem(storageKey, legacy);
      localStorage.setItem('tnkh_migrated', storageKey);
    }
  } catch {
    // Storage may be disabled in a private browsing session.
  }
}

export default function App({ account, onLogout }: GameProps) {
  const storageKey = STORAGE_KEY + ':' + account.id;
  const [initial] = useState(() => {
    prepareSave(storageKey);
    return loadCharacter(storageKey);
  });
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<KiemHanhWorld | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<number | null>(null);
  const enteredRef = useRef(false);
  const noticeTimerRef = useRef<number | null>(null);

  const [entered, setEntered] = useState(false);
  const [heroName, setHeroName] = useState(initial.name);
  const [clan, setClan] = useState<ClanInfo>(getClan(initial.clan));
  const [gender, setGender] = useState<GenderType>(initial.gender);
  const [weapon, setWeapon] = useState<WeaponType>(initial.weapon);
  const [outfitStyle, setOutfitStyle] = useState<OutfitStyle>(initial.outfitStyle);
  const [xp, setXp] = useState(initial.xp);
  const [silver, setSilver] = useState(initial.silver);
  const [stones, setStones] = useState(initial.stones);
  const [masterId, setMasterId] = useState<string | null>(initial.masterId);
  const [masterSkillLevel, setMasterSkillLevel] = useState(initial.masterSkillLevel);
  const [equipped, setEquipped] = useState<Partial<Record<EquipSlot, GearItem>>>(initial.equipped);
  const [inventory, setInventory] = useState<GearItem[]>(initial.inventory);
  const [openedMeridians, setOpenedMeridians] = useState<string[]>(initial.openedMeridians);
  const [questProgress, setQuestProgress] = useState<Record<string, number>>(initial.questProgress);
  const [claimedQuests, setClaimedQuests] = useState<string[]>(initial.claimedQuests);

  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('dawn');
  const [muted, setMuted] = useState(false);
  const [drawer, setDrawer] = useState<DrawerKind>(null);
  const [talkMaster, setTalkMaster] = useState<MasterNpc | null>(null);
  const [fortuneSlip, setFortuneSlip] = useState<FortuneSlip | null>(null);
  const [autoCombat, setAutoCombat] = useState(false);
  const [hasCustomGlb, setHasCustomGlb] = useState(false);
  const [cooldowns, setCooldowns] = useState<Record<string, number>>({});

  const [region, setRegion] = useState<RegionInfo>(REGIONS[0]);
  const [target, setTarget] = useState<EnemyTargetSnapshot | null>(null);
  const [miniMap, setMiniMap] = useState<MiniMapSnapshot | null>(null);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const [floatTexts, setFloatTexts] = useState<FloatTextEvent[]>([]);
  const [nearby, setNearby] = useState<{ kind: 'master'; master: MasterNpc } | { kind: 'temple'; temple: TempleInteractable } | null>(null);
  const [onlineIds, setOnlineIds] = useState<string[]>([]);
  const [wishes, setWishes] = useState<WishRecord[]>([]);
  const [notice, setNotice] = useState<WorldNotice | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [chatLines, setChatLines] = useState<ChatLine[]>([
    {
      id: 'sys-0',
      sender: 'Hệ thống',
      text: 'Chào mừng đến Thiếu Niên Kiếm Hành Online! Nhấn J hoặc Auto để đánh quái, gặp Sư phụ để bái sư học tuyệt học.',
      tone: 'system',
    },
  ]);

  const master = useMemo(() => getMaster(masterId), [masterId]);
  const level = useMemo(() => getLevelForXp(xp), [xp]);
  const realm = useMemo(() => getRealmForXp(xp), [xp]);
  const nextRealm = REALMS[realm.index + 1] ?? null;
  const xpNext = nextRealm ? nextRealm.minXp : realm.minXp + 500;

  // Derived RPG stats
  const stats = useMemo(() => {
    let atk = 32 + (level - 1) * 7 + realm.bonusAtk;
    let def = 10 + (level - 1) * 3;
    let maxHp = 240 + (level - 1) * 45 + realm.bonusHp;
    let maxMp = 120 + (level - 1) * 14;
    let critPct = 10;

    for (const it of Object.values(equipped)) {
      if (!it) continue;
      const s = gearPowerStats(it);
      atk += s.atk;
      def += s.def;
      maxHp += s.hp;
    }
    for (const mid of openedMeridians) {
      const node = MERIDIAN_NODES.find((m) => m.id === mid);
      if (node) {
        atk += node.bonusAtk;
        def += node.bonusDef;
        maxHp += node.bonusHp;
        critPct += node.bonusCrit;
      }
    }
    if (master) {
      atk += Math.round(master.passiveAtk * (1 + (masterSkillLevel - 1) * 0.25));
      maxHp += Math.round(master.passiveHp * (1 + (masterSkillLevel - 1) * 0.25));
    }
    const power = Math.round(atk * 4.2 + def * 3.0 + maxHp * 0.45 + critPct * 12);
    return { atk, def, maxHp, maxMp, critPct, power };
  }, [equipped, level, master, masterSkillLevel, openedMeridians, realm.bonusAtk, realm.bonusHp]);

  const [hp, setHp] = useState(stats.maxHp);
  const [mp, setMp] = useState(stats.maxMp);

  // Refs for callbacks inside Three.js / WS listeners
  const stateRef = useRef({
    heroName,
    clan,
    gender,
    weapon,
    outfitStyle,
    xp,
    silver,
    stones,
    masterId,
    masterSkillLevel,
    equipped,
    inventory,
    openedMeridians,
    questProgress,
    claimedQuests,
    realmIndex: realm.index,
    stats,
    mp,
    cooldowns,
    master,
  });
  stateRef.current = {
    heroName,
    clan,
    gender,
    weapon,
    outfitStyle,
    xp,
    silver,
    stones,
    masterId,
    masterSkillLevel,
    equipped,
    inventory,
    openedMeridians,
    questProgress,
    claimedQuests,
    realmIndex: realm.index,
    stats,
    mp,
    cooldowns,
    master,
  };

  // Sync combat stats into Three.js engine
  useEffect(() => {
    worldRef.current?.setCombatStats(stats.atk, stats.critPct);
    setHp((prev) => Math.min(prev, stats.maxHp));
    setMp((prev) => Math.min(prev, stats.maxMp));
  }, [stats]);

  useEffect(() => {
    worldRef.current?.setInteractionBlocked(Boolean(drawer));
  }, [drawer]);

  // Persist character snapshot cleanly
  useEffect(() => {
    if (!entered) return;
    saveCharacter(storageKey, {
      name: heroName,
      clan: clan.id,
      gender,
      weapon,
      outfitStyle,
      xp,
      silver,
      stones,
      masterId,
      masterSkillLevel,
      equipped,
      inventory,
      openedMeridians,
      questProgress,
      claimedQuests,
    });
  }, [
    storageKey,
    claimedQuests,
    clan.id,
    entered,
    equipped,
    gender,
    heroName,
    inventory,
    masterId,
    masterSkillLevel,
    openedMeridians,
    outfitStyle,
    questProgress,
    silver,
    stones,
    weapon,
    xp,
  ]);

  const pushChat = useCallback((sender: string, text: string, tone: ChatLine['tone']) => {
    setChatLines((prev) => [...prev.slice(-28), { id: `${Date.now()}-${Math.random()}`, sender, text, tone }]);
  }, []);

  const showNotice = useCallback((text: string, tone: WorldNotice['tone'] = 'gold') => {
    setNotice({ id: `${Date.now()}-${Math.random()}`, text, tone });
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3200);
  }, []);

  const advanceQuest = useCallback(
    (type: QuestDef['type'], amount = 1) => {
      setQuestProgress((prev) => {
        const next = { ...prev };
        for (const q of QUESTS) {
          if (q.type !== type || stateRef.current.claimedQuests.includes(q.id)) continue;
          const cur = (next[q.id] ?? 0) + amount;
          next[q.id] = Math.min(q.goal, cur);
          if (cur >= q.goal && (prev[q.id] ?? 0) < q.goal) {
            window.setTimeout(() => {
              setClaimedQuests((cl) => (cl.includes(q.id) ? cl : [...cl, q.id]));
              setXp((x) => x + q.rewardXp);
              setSilver((s) => s + q.rewardSilver);
              setStones((st) => st + q.rewardStones);
              audioEngine.playBreakthrough();
              showNotice(`Hoàn thành "${q.title}"! +${q.rewardXp} Tu Vi, +${q.rewardSilver} bạc.`, 'gold');
              pushChat('Nhiệm vụ', `Hoàn thành "${q.title}" (+${q.rewardXp} TV, +${q.rewardStones} đá CH)`, 'loot');
            }, 250);
          }
        }
        return next;
      });
    },
    [pushChat, showNotice],
  );

  // Passive HP/MP regeneration & cooldown tick
  useEffect(() => {
    if (!entered) return;
    const t = window.setInterval(() => {
      setHp((h) => Math.min(stateRef.current.stats.maxHp, h + Math.max(4, Math.round(stateRef.current.stats.maxHp * 0.025))));
      setMp((m) => Math.min(stateRef.current.stats.maxMp, m + Math.max(4, Math.round(stateRef.current.stats.maxMp * 0.06))));
      setCooldowns((prev) => {
        let changed = false;
        const next: Record<string, number> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (v > 0.1) {
            next[k] = Math.max(0, v - 0.1);
            changed = true;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 100);
    return () => window.clearInterval(t);
  }, [entered]);

  // Float text cleanup
  const addFloatTexts = useCallback((events: FloatTextEvent[]) => {
    setFloatTexts((prev) => [...prev.slice(-18), ...events]);
    const ids = new Set(events.map((e) => e.id));
    window.setTimeout(() => {
      setFloatTexts((prev) => prev.filter((e) => !ids.has(e.id)));
    }, 880);
  }, []);

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  // Mount Three.js world once
  useEffect(() => {
    if (!canvasMountRef.current) return;
    const world = new KiemHanhWorld(canvasMountRef.current, {
      onMoveSync: (x, z, yaw, pose) => {
        sendWs({ type: 'player:move', x, z, yaw, pose, realmIndex: stateRef.current.realmIndex });
      },
      onRegionChange: (reg) => setRegion(reg),
      onNearbyChange: (item) => setNearby(item),
      onLabelsUpdate: (list) => setLabels(list),
      onTargetUpdate: (tgt) => setTarget(tgt),
      onFloatTexts: addFloatTexts,
      onMiniMapUpdate: (mm) => setMiniMap(mm),
      onMonsterKilled: (def: MonsterSpawnDef) => {
        const prevRealm = getRealmForXp(stateRef.current.xp);
        setXp((x) => {
          const nx = x + def.xpReward;
          const nr = getRealmForXp(nx);
          if (nr.index > prevRealm.index) {
            audioEngine.playBreakthrough();
            showNotice(`Đột phá cảnh giới: ${nr.name}!`, 'gold');
            worldRef.current?.setLocalRealm(nr.index);
          }
          return nx;
        });
        setSilver((s) => s + def.silverReward);
        const dropStone = def.isBoss ? 2 : Math.random() < 0.45 ? 1 : 0;
        if (dropStone > 0) setStones((st) => st + dropStone);

        if (def.isBoss || Math.random() < 0.48) {
          const gear = generateGearDrop(def.level, def.isBoss ? (Math.random() < 0.35 ? 'legendary' : 'epic') : undefined);
          setInventory((inv) => [gear, ...inv].slice(0, 28));
          pushChat('Chiến lợi phẩm', `Nhặt được [${gear.name}] từ ${def.name}!`, 'loot');
          showNotice(`Nhặt được trang bị: ${gear.name}!`, 'gold');
        } else {
          pushChat('Chiến đấu', `Hạ ${def.name} (+${def.xpReward} Tu Vi, +${def.silverReward} bạc)`, 'system');
        }
        advanceQuest('kill', 1);
        if (def.isBoss) advanceQuest('boss', 1);
      },
      onPlayerDamaged: (dmg, attackerName) => {
        const reduced = Math.max(4, Math.round(dmg - stateRef.current.stats.def * 0.32));
        setHp((h) => {
          const next = h - reduced;
          if (next <= 0) {
            showNotice(`Bị ${attackerName} đánh trọng thương! Đã hồi phục về Tuyết Lạc Sơn Trang.`, 'cinnabar');
            worldRef.current?.teleportToRegion('tuyet-lac');
            return stateRef.current.stats.maxHp;
          }
          return next;
        });
      },
      onContextLost: (lost) => setContextLost(lost),
    });
    worldRef.current = world;
    return () => {
      world.dispose();
      worldRef.current = null;
      audioEngine.dispose();
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    };
  }, [addFloatTexts, advanceQuest, pushChat, sendWs, showNotice]);

  // Connect real WebSocket multiplayer
  useEffect(() => {
    let unmounted = false;
    const connect = () => {
      if (unmounted) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (enteredRef.current) {
          const pos = worldRef.current?.getPlayerPosition() ?? { x: 0, z: 8 };
          ws.send(
            JSON.stringify({
              type: 'player:join',
              name: stateRef.current.heroName,
              clan: stateRef.current.clan.id,
              weapon: stateRef.current.weapon,
              outfitStyle: stateRef.current.outfitStyle,
              isFemale: stateRef.current.gender === 'female',
              realmIndex: stateRef.current.realmIndex,
              x: pos.x,
              z: pos.z,
              yaw: 0,
            }),
          );
        }
      };

      ws.onmessage = (ev) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(ev.data as string) as Record<string, unknown>;
        } catch {
          return;
        }
        const t = msg.type;
        if (t === 'world:init') {
          const d = msg.payload as WorldInitPayload;
          setWishes(d.wishes);
          setOnlineIds(d.players.filter((p) => p.id !== d.selfId).map((p) => p.id));
          worldRef.current?.syncLanterns(d.lanterns);
          for (const p of d.players) {
            if (p.id !== d.selfId) worldRef.current?.upsertRemotePlayer(p);
          }
        } else if (t === 'player:upsert') {
          const p = msg.player as OnlinePlayerSnapshot;
          setOnlineIds((prev) => (prev.includes(p.id) ? prev : [...prev, p.id]));
          worldRef.current?.upsertRemotePlayer(p);
        } else if (t === 'player:moved') {
          worldRef.current?.moveRemotePlayer(
            msg.id as string,
            msg.x as number,
            msg.z as number,
            msg.yaw as number,
            msg.pose as PlayerPose,
            msg.realmIndex as number,
          );
        } else if (t === 'player:chat') {
          worldRef.current?.setRemoteChat(msg.id as string, msg.text as string, msg.at as number);
          pushChat(String(msg.name), String(msg.text), 'world');
        } else if (t === 'player:left') {
          const id = msg.id as string;
          setOnlineIds((prev) => prev.filter((x) => x !== id));
          worldRef.current?.removeRemotePlayer(id);
        } else if (t === 'ritual:incense') {
          worldRef.current?.addIncenseStick();
          pushChat('Hàn Thủy Tự', `${msg.actor} vừa dâng hương cầu an.`, 'system');
        } else if (t === 'ritual:bell') {
          worldRef.current?.ringBell();
          audioEngine.playBell();
          pushChat('Hàn Thủy Tự', `${msg.actor} vừa thỉnh chuông đồng.`, 'system');
        } else if (t === 'ritual:lantern') {
          const l = msg.lantern as LanternRecord;
          const w = msg.wish as WishRecord;
          worldRef.current?.addLantern(l);
          if (w) setWishes((prev) => (prev.some((x) => x.id === w.id) ? prev : [w, ...prev].slice(0, 60)));
        } else if (t === 'wish:added') {
          const w = msg.wish as WishRecord;
          setWishes((prev) => (prev.some((x) => x.id === w.id) ? prev : [w, ...prev].slice(0, 60)));
        }
      };

      ws.onclose = (event) => {
        if (!unmounted && event.code === 4001) {
          location.reload();
          return;
        }
        if (!unmounted) reconnectRef.current = window.setTimeout(connect, 2500);
      };
    };
    connect();
    return () => {
      unmounted = true;
      if (reconnectRef.current !== null) window.clearTimeout(reconnectRef.current);
      wsRef.current?.close();
    };
  }, [pushChat]);

  const previewCharacter = useCallback((
    selected: ClanInfo, choice: CharacterChoice, rect: DOMRect, angle: number, close: boolean,
  ) => {
    worldRef.current?.previewCharacter(selected, realm.index, {
      weapon: choice.weapon,
      outfitStyle: choice.outfitStyle,
      isFemale: choice.gender === 'female',
      hasHat: choice.outfitStyle === 'assassin',
    }, rect, angle, close);
  }, [realm.index]);

  const handleEnter = (
    name: string,
    chosenClan: ClanInfo,
    choice: { gender: GenderType; weapon: WeaponType; outfitStyle: OutfitStyle },
  ) => {
    audioEngine.unlock();
    setHeroName(name);
    setClan(chosenClan);
    setGender(choice.gender);
    setWeapon(choice.weapon);
    setOutfitStyle(choice.outfitStyle);
    enteredRef.current = true;
    worldRef.current?.enterWorld(chosenClan, realm.index, {
      weapon: choice.weapon,
      outfitStyle: choice.outfitStyle,
      isFemale: choice.gender === 'female',
      hasHat: choice.outfitStyle === 'assassin',
    });
    setEntered(true);
    setHp(stats.maxHp);
    setMp(stats.maxMp);
    sendWs({
      type: 'player:join',
      name,
      clan: chosenClan.id,
      weapon: choice.weapon,
      outfitStyle: choice.outfitStyle,
      isFemale: choice.gender === 'female',
      realmIndex: realm.index,
      x: 0,
      z: 8,
      yaw: Math.PI,
    });
    showNotice(`${name} (${chosenClan.shortName} · ${getWeaponInfo(choice.weapon).label}) đã nhập giang hồ!`, 'gold');
  };

  const handleAttack = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playSwordSlash();
    worldRef.current?.performAttack();
  }, []);

  const handleCastSkill = useCallback(
    (skill: SkillDef, isMasterSkill = false) => {
      audioEngine.unlock();
      if (isMasterSkill && stateRef.current.master && stateRef.current.master.weapon !== stateRef.current.weapon) {
        const req = getWeaponInfo(stateRef.current.master.weapon).label;
        showNotice(`Cần cầm ${req} để thi triển ${skill.name}! Đổi binh khí ở mục Nhân vật hoặc Bái sư.`, 'cinnabar');
        return;
      }
      if ((stateRef.current.cooldowns[skill.id] ?? 0) > 0) return;
      if (stateRef.current.mp < skill.mpCost) {
        showNotice('Nội lực không đủ!', 'cinnabar');
        return;
      }
      setMp((m) => Math.max(0, m - skill.mpCost));
      setCooldowns((prev) => ({ ...prev, [skill.id]: skill.cooldownSec }));
      audioEngine.playSwordSlash();
      const bonus = isMasterSkill ? 1 + (stateRef.current.masterSkillLevel - 1) * 0.25 : 1.0;
      worldRef.current?.castSkill(skill, bonus);
    },
    [showNotice],
  );

  const handleDodge = useCallback(() => {
    audioEngine.unlock();
    worldRef.current?.dodge();
  }, []);

  const handleToggleAuto = useCallback(() => {
    setAutoCombat((prev) => {
      const next = !prev;
      worldRef.current?.setAutoCombat(next);
      showNotice(next ? 'Đã bật AUTO đánh quái.' : 'Đã tắt AUTO.', 'jade');
      return next;
    });
  }, [showNotice]);

  // Combat hotkeys: J attack, 1/2/3 clan skills, 4 master skill, Space dodge, E interact, Escape close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (drawer) setDrawer(null);
        return;
      }
      if (!entered || drawer) return;
      const active = document.activeElement;
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return;

      if (e.code === 'KeyJ') {
        e.preventDefault();
        handleAttack();
      } else if (e.code === 'Digit1' && clan.skills[0]) {
        handleCastSkill(clan.skills[0]);
      } else if (e.code === 'Digit2' && clan.skills[1]) {
        handleCastSkill(clan.skills[1]);
      } else if (e.code === 'Digit3' && clan.skills[2]) {
        handleCastSkill(clan.skills[2]);
      } else if (e.code === 'Digit4' && master) {
        handleCastSkill(master.taughtSkill, true);
      } else if (e.code === 'Space') {
        e.preventDefault();
        handleDodge();
      } else if (e.code === 'KeyE' && nearby) {
        e.preventDefault();
        if (nearby.kind === 'master') {
          setTalkMaster(nearby.master);
          setDrawer('master-talk');
        } else {
          const t = nearby.temple;
          if (t.kind === 'incense') setDrawer('incense');
          else if (t.kind === 'lantern') setDrawer('lantern');
          else if (t.kind === 'bell') {
            sendWs({ type: 'ritual:bell' });
            worldRef.current?.ringBell();
            audioEngine.playBell();
          } else if (t.kind === 'fortune') {
            setFortuneSlip(FORTUNE_SLIPS[Math.floor(Math.random() * FORTUNE_SLIPS.length)]);
            setDrawer('fortune');
          }
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clan.skills, drawer, entered, handleAttack, handleCastSkill, handleDodge, master, nearby, sendWs]);

  const handleEquip = (item: GearItem) => {
    const old = equipped[item.slot];
    setEquipped((prev) => ({ ...prev, [item.slot]: item }));
    setInventory((inv) => {
      const rest = inv.filter((i) => i.uid !== item.uid);
      return old ? [old, ...rest] : rest;
    });
    showNotice(`Đã trang bị ${item.name}!`, 'jade');
  };

  const handleSell = (item: GearItem) => {
    const price = 15 + ['common', 'uncommon', 'rare', 'epic', 'legendary'].indexOf(item.rarity) * 20;
    setInventory((inv) => inv.filter((i) => i.uid !== item.uid));
    setSilver((s) => s + price);
    showNotice(`Bán ${item.name} được +${price} bạc.`, 'gold');
  };

  const handleEnhance = (slot: EquipSlot) => {
    const item = equipped[slot];
    if (!item) return;
    const costSilver = (item.enhance + 1) * 45;
    const costStones = item.enhance + 1;
    if (silver < costSilver || stones < costStones) return;
    setSilver((s) => s - costSilver);
    setStones((st) => st - costStones);
    setEquipped((prev) => ({
      ...prev,
      [slot]: { ...item, enhance: item.enhance + 1 },
    }));
    audioEngine.playBreakthrough();
    showNotice(`Cường hóa ${item.name} lên +${item.enhance + 1}!`, 'gold');
    advanceQuest('enhance', 1);
  };

  const handleOpenMeridian = (nodeId: string) => {
    const node = MERIDIAN_NODES.find((m) => m.id === nodeId);
    if (!node || openedMeridians.includes(nodeId) || xp < node.costXp) return;
    setXp((x) => x - node.costXp);
    setOpenedMeridians((prev) => [...prev, nodeId]);
    audioEngine.playBreakthrough();
    showNotice(`Đã đả thông huyệt ${node.name}!`, 'gold');
    advanceQuest('meridian', 1);
  };

  const handleApprentice = (m: MasterNpc, switchWeapon = false) => {
    let activeWeapon = stateRef.current.weapon;
    if (m.weapon !== activeWeapon) {
      if (!switchWeapon) {
        showNotice(
          `Đang cầm ${getWeaponInfo(activeWeapon).label}, không thể học trực tiếp ${getWeaponInfo(m.weapon).styleName} của ${m.name}!`,
          'cinnabar',
        );
        return;
      }
      activeWeapon = m.weapon;
      setWeapon(activeWeapon);
      worldRef.current?.updateLocalAppearance(stateRef.current.clan, realm.index, {
        weapon: activeWeapon,
        outfitStyle: stateRef.current.outfitStyle,
        isFemale: stateRef.current.gender === 'female',
        hasHat: stateRef.current.outfitStyle === 'assassin',
      });
      const pos = worldRef.current?.getPlayerPosition() ?? { x: 0, z: 8 };
      sendWs({
        type: 'player:join',
        name: stateRef.current.heroName,
        clan: stateRef.current.clan.id,
        weapon: activeWeapon,
        outfitStyle: stateRef.current.outfitStyle,
        isFemale: stateRef.current.gender === 'female',
        realmIndex: realm.index,
        x: pos.x,
        z: pos.z,
        yaw: 0,
      });
    }
    setMasterId(m.id);
    setMasterSkillLevel(1);
    audioEngine.playBreakthrough();
    showNotice(
      `Đã bái ${m.name} (${getWeaponInfo(activeWeapon).label})! Mở khóa "${m.taughtSkill.name}" (Phím 4).`,
      'gold',
    );
    pushChat('Sư môn', `Bái nhập môn hạ ${m.name} [${getWeaponInfo(activeWeapon).label}], lãnh hội [${m.taughtSkill.name}]!`, 'loot');
    advanceQuest('master', 1);
  };

  const handleUpgradeMasterSkill = () => {
    const cost = masterSkillLevel * 120;
    if (!master || masterSkillLevel >= 5 || xp < cost) return;
    setXp((x) => x - cost);
    setMasterSkillLevel((lv) => lv + 1);
    audioEngine.playBreakthrough();
    showNotice(`${master.taughtSkill.name} đã đột phá lên Tầng ${masterSkillLevel + 1}!`, 'gold');
  };

  const handleChangeIdentity = (
    newName: string,
    newClan: ClanInfo,
    choice: { gender: GenderType; weapon: WeaponType; outfitStyle: OutfitStyle },
  ) => {
    setHeroName(newName);
    setClan(newClan);
    setGender(choice.gender);
    setWeapon(choice.weapon);
    setOutfitStyle(choice.outfitStyle);
    worldRef.current?.updateLocalAppearance(newClan, realm.index, {
      weapon: choice.weapon,
      outfitStyle: choice.outfitStyle,
      isFemale: choice.gender === 'female',
      hasHat: choice.outfitStyle === 'assassin',
    });
    const pos = worldRef.current?.getPlayerPosition() ?? { x: 0, z: 8 };
    sendWs({
      type: 'player:join',
      name: newName,
      clan: newClan.id,
      weapon: choice.weapon,
      outfitStyle: choice.outfitStyle,
      isFemale: choice.gender === 'female',
      realmIndex: realm.index,
      x: pos.x,
      z: pos.z,
      yaw: 0,
    });
    showNotice(`Đã cập nhật: ${newName} · ${newClan.shortName} · ${getWeaponInfo(choice.weapon).label}.`, 'gold');
  };

  const nearbyPrompt = nearby
    ? nearby.kind === 'master'
      ? {
          label: `Sư phụ: ${nearby.master.name}`,
          sub: `Truyền: ${nearby.master.taughtSkill.name}`,
          onTrigger: () => {
            setTalkMaster(nearby.master);
            setDrawer('master-talk');
          },
        }
      : {
          label: nearby.temple.label,
          sub: 'Giao lưu tĩnh tâm (không tăng Tu Vi)',
          onTrigger: () => {
            const t = nearby.temple;
            if (t.kind === 'incense') setDrawer('incense');
            else if (t.kind === 'lantern') setDrawer('lantern');
            else if (t.kind === 'bell') {
              sendWs({ type: 'ritual:bell' });
              worldRef.current?.ringBell();
              audioEngine.playBell();
            } else if (t.kind === 'fortune') {
              setFortuneSlip(FORTUNE_SLIPS[Math.floor(Math.random() * FORTUNE_SLIPS.length)]);
              setDrawer('fortune');
            }
          },
        }
    : null;

  const totalOnline = onlineIds.length + (entered ? 1 : 0);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b101b]">
      {/* Isolated 3D WebGL Canvas */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full z-0" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b101b]/95 p-6 text-center">
          <div className="hud-panel max-w-md rounded-xl p-6">
            <h2 className="font-display text-xl text-[#f3ede0]">Không gian 3D tạm gián đoạn</h2>
            <p className="mt-2 text-sm text-[#b9b1a1]">Vui lòng tải lại trang để quay lại giang hồ.</p>
          </div>
        </div>
      )}

      {/* Projected 2D World Nameplates & Enemy HP Bars */}
      {entered && (
        <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
          {labels.map((lb) => (
            <div
              key={lb.id}
              className="absolute -translate-x-1/2 -translate-y-full text-center"
              style={{ left: lb.x, top: lb.y }}
            >
              {lb.chatText && (
                <div className="mb-1 max-w-[170px] rounded bg-[#0c121e]/90 border border-[#d9a84e]/40 px-2 py-0.5 text-[10px] text-[#f3ede0]">
                  {lb.chatText}
                </div>
              )}
              {(lb.kind === 'monster' || lb.kind === 'boss') && typeof lb.hpRatio === 'number' && (
                <div className="mx-auto mb-0.5 w-16 h-1.5 rounded-full bg-black/75 overflow-hidden border border-white/15">
                  <div
                    className={`h-full ${lb.kind === 'boss' ? 'bg-[#f5b949]' : 'bg-[#d9453a]'}`}
                    style={{ width: `${Math.max(0, Math.round(lb.hpRatio * 100))}%` }}
                  />
                </div>
              )}
              <div
                className={`text-[11px] font-semibold whitespace-nowrap drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] ${
                  lb.kind === 'master'
                    ? 'text-[#5ee8d2]'
                    : lb.kind === 'boss'
                      ? 'text-[#ffd066]'
                      : lb.kind === 'monster'
                        ? 'text-[#ff8f85]'
                        : 'text-[#f2f6fa]'
                }`}
              >
                {lb.name}
              </div>
            </div>
          ))}

          {/* Floating Damage / Crit / XP Numbers */}
          {floatTexts.map((ft) => (
            <div
              key={ft.id}
              className={`absolute -translate-x-1/2 font-bold pointer-events-none whitespace-nowrap drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] toast-enter ${
                ft.tone === 'crit'
                  ? 'text-lg text-[#ffd24d]'
                  : ft.tone === 'player-hit'
                    ? 'text-sm text-[#ff6054]'
                    : ft.tone === 'xp'
                      ? 'text-sm text-[#7fd1be]'
                      : 'text-base text-[#f8f3e8]'
              }`}
              style={{ left: ft.x, top: ft.y }}
            >
              {ft.text}
            </div>
          ))}
        </div>
      )}

      {/* Entry Screen */}
      {!entered && (
        <EntryOverlay
          accountName={account.name}
          onLogout={onLogout}
          defaultName={heroName}
          defaultClan={clan.id}
          defaultGender={gender}
          defaultWeapon={weapon}
          defaultOutfit={outfitStyle}
          onlineCount={totalOnline}
          onPreview={previewCharacter}
          onEnter={handleEnter}
        />
      )}

      {/* Ephemeral Notice Toast */}
      {entered && notice && (
        <div
          key={notice.id}
          className="toast-enter fixed top-24 left-1/2 -translate-x-1/2 z-30 pointer-events-none hud-panel rounded-lg px-4 py-1.5 text-xs text-[#f8f3e8] max-w-[90vw] truncate"
        >
          {notice.text}
        </div>
      )}

      {/* Full Action MMORPG HUD */}
      {entered && (
        <>
          <MmorpgHud
            heroName={heroName}
            clan={clan}
            weapon={weapon}
            master={master}
            masterSkillLevel={masterSkillLevel}
            level={level}
            realm={realm}
            xp={xp}
            xpNext={xpNext}
            hp={hp}
            maxHp={stats.maxHp}
            mp={mp}
            maxMp={stats.maxMp}
            power={stats.power}
            silver={silver}
            stones={stones}
            onlineCount={totalOnline}
            region={region}
            target={target}
            miniMap={miniMap}
            cooldowns={cooldowns}
            autoCombat={autoCombat}
            quests={QUESTS}
            questProgress={questProgress}
            claimedQuests={claimedQuests}
            nearbyPrompt={nearbyPrompt}
            chatLines={chatLines}
            timeOfDay={timeOfDay}
            muted={muted}
            onLogout={onLogout}
            onOpenDrawer={(k) => setDrawer(k)}
            onAttack={handleAttack}
            onCastSkill={handleCastSkill}
            onDodge={handleDodge}
            onToggleAuto={handleToggleAuto}
            onAutoRunQuest={(q) => {
              if (q.type === 'master') setDrawer('master');
              else if (q.type === 'meridian') setDrawer('meridian');
              else if (q.type === 'enhance') setDrawer('bag');
              else {
                if (region.id !== q.regionId) worldRef.current?.teleportToRegion(q.regionId);
                worldRef.current?.autoNavigateTo(q.targetX, q.targetZ);
                showNotice(`Đang tự tìm đường tới: ${q.title}`);
              }
            }}
            onSendChat={(text) => {
              sendWs({ type: 'player:chat', text });
              pushChat(heroName, text, 'world');
            }}
            onCycleTime={() => {
              const order: TimeOfDay[] = ['snow-night', 'dawn', 'dusk'];
              const next = order[(order.indexOf(timeOfDay) + 1) % order.length];
              setTimeOfDay(next);
              worldRef.current?.setTimeOfDay(next);
            }}
            onToggleMute={() => {
              audioEngine.unlock();
              setMuted(audioEngine.toggleMute());
            }}
          />

          <RpgDrawers
            drawer={drawer}
            heroName={heroName}
            clan={clan}
            gender={gender}
            weapon={weapon}
            outfitStyle={outfitStyle}
            masterId={masterId}
            masterSkillLevel={masterSkillLevel}
            talkMaster={talkMaster}
            xp={xp}
            silver={silver}
            stones={stones}
            equipped={equipped}
            inventory={inventory}
            openedMeridians={openedMeridians}
            wishes={wishes}
            fortuneSlip={fortuneSlip}
            onClose={() => setDrawer(null)}
            onEquip={handleEquip}
            onSell={handleSell}
            onEnhance={handleEnhance}
            onOpenMeridian={handleOpenMeridian}
            onApprentice={handleApprentice}
            onUpgradeMasterSkill={handleUpgradeMasterSkill}
            onTeleportRegion={(rid) => {
              worldRef.current?.teleportToRegion(rid);
              showNotice(`Đã dịch chuyển tới ${REGIONS.find((r) => r.id === rid)?.name ?? rid}.`);
            }}
            onChangeIdentity={handleChangeIdentity}
            onReleaseLantern={(msg, color) => {
              audioEngine.playLantern();
              sendWs({ type: 'ritual:lantern', message: msg, color });
              showNotice('Đã thả hoa đăng tại hồ nhỏ Thành Thê Lương.', 'jade');
            }}
            onLightIncense={(msg) => {
              audioEngine.playIncense();
              worldRef.current?.addIncenseStick();
              sendWs({ type: 'ritual:incense', message: msg });
              showNotice('Đã thắp hương cầu an tại Hàn Thủy Tự.', 'jade');
            }}
            onPostWish={(msg) => sendWs({ type: 'ritual:wish', message: msg })}
            onRedrawFortune={() => setFortuneSlip(FORTUNE_SLIPS[Math.floor(Math.random() * FORTUNE_SLIPS.length)])}
            hasCustomGlb={hasCustomGlb}
            onImportGlb={async (file) => {
              const ok = await worldRef.current?.importCustomHeroModel(file);
              if (ok) {
                setHasCustomGlb(true);
                showNotice('Đã nạp mô hình nhân vật 3D (.glb) thành công!', 'jade');
              } else {
                showNotice('Không đọc được file .glb/.gltf này.', 'cinnabar');
              }
            }}
            onResetGlb={() => {
              worldRef.current?.resetHeroModel();
              setHasCustomGlb(false);
              showNotice('Đã quay về mô hình nhân vật mặc định.');
            }}
          />
        </>
      )}
    </div>
  );
}
