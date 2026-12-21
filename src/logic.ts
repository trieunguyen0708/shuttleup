// Pure logic for Xếp Trận Cầu Lông — no React Native imports, unit-testable in node.

export type Gender = 'male' | 'female';
export type Skill = 'Y' | 'TBY-' | 'TBY' | 'TB-' | 'TB';

export const SKILLS: Skill[] = ['Y', 'TBY-', 'TBY', 'TB-', 'TB'];
export const SKILL_VALUE: Record<Skill, number> = {
  Y: 1,
  'TBY-': 2,
  TBY: 3,
  'TB-': 4,
  TB: 5,
};

/**
 * Skill scale history (user decisions): on 2026-11-21 the scale went
 * Y · TBY- · TBY · TBY+ · TB- · TB (six levels, 'TBY+' restored at his
 * request after a brief rename to 'TB-'). On 2026-11-27 he removed
 * 'TBY+' again — the scale is now five levels and anyone who held
 * 'TBY+' lands on 'TBY' (see convertTbyPlus). normalizeSkill only
 * guards against unknown values (a stray 'TBY+' from an old build or
 * another phone also lands on 'TBY' through it).
 */
/**
 * Khoá xoá bài pass đồ (yêu cầu của anh 2026-11-27): chỉ tài khoản admin
 * mới xoá được bài; thành viên muốn gỡ bài phải liên hệ admin. So khớp
 * email không phân biệt hoa thường, bỏ khoảng trắng thừa; email trống
 * (chưa đăng nhập) thì không bao giờ là admin.
 */
export function isAdminEmail(
  email: string | null | undefined,
  adminEmail: string,
): boolean {
  const e = (email ?? '').trim().toLowerCase();
  const a = adminEmail.trim().toLowerCase();
  return a.length > 0 && e.length > 0 && e === a;
}

/**
 * Trình độ của một tin tuyển: CHỌN NHIỀU MỨC (yêu cầu của anh 2026-11-27,
 * VD "TBY, TB-"). Chấp nhận mọi dạng dữ liệu cũ/mới: mảng, chuỗi ngăn
 * cách bằng dấu phẩy (dạng lưu trên Supabase trong cột skill cũ), hoặc
 * một mức đơn lẻ. Trả về danh sách hợp lệ, không trùng, xếp theo thứ
 * hạng tăng dần; rỗng/không hợp lệ thì mặc định ['TBY'].
 */
export function normalizeSkills(value: unknown): Skill[] {
  const raw: unknown[] = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(',')
      : [value];
  const seen = new Set<string>();
  for (const v of raw) {
    if (typeof v === 'string') seen.add(v.trim());
  }
  const out = SKILLS.filter((s) => seen.has(s));
  return out.length > 0 ? out : ['TBY'];
}

/**
 * Chọn màu chữ dễ đọc trên một màu nền cho trước (hex #RRGGBB): nền TỐI
 * -> chữ trắng, nền SÁNG -> chữ đen xanh. Dùng cho chip trình độ khi
 * được chọn (nền = màu của mức) để mức nào cũng đọc rõ — trước đây TB-
 * nền xanh đen + chữ đen nên gần như không đọc được (anh góp ý
 * 2026-11-27). Ngưỡng độ sáng tương đối 0.18.
 */
export function readableTextOn(bgHex: string): string {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(bgHex.trim());
  if (!m) return '#FFFFFF';
  const n = parseInt(m[1], 16);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum =
    0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return lum < 0.18 ? '#FFFFFF' : '#1A2B05';
}

/** Dạng hiển thị: "TBY, TB-" (theo thứ hạng, cách nhau dấu phẩy + space). */
export function formatSkills(skills: readonly Skill[]): string {
  return normalizeSkills([...skills]).join(', ');
}

/** Dạng lưu trữ (cột skill trên Supabase): "TBY,TB-". */
export function serializeSkills(skills: readonly Skill[]): string {
  return normalizeSkills([...skills]).join(',');
}

export function normalizeSkill(value: unknown): Skill {
  return (SKILLS as string[]).includes(value as string) ? (value as Skill) : 'TBY';
}

/**
 * One-time conversion for saves written by the 2026-11-21 morning build,
 * where 'TB-' meant the old 'TBY+' level: those players land on 'TBY'
 * (the level 'TBY+' itself was folded into on 2026-11-27). The store
 * runs this exactly once (gated by skillScaleV) so a 'TB-' the user
 * picks afterwards is never converted.
 */
export function convertLegacyTbMinus(players: Player[]): Player[] {
  const conv = (s: Skill): Skill => (s === 'TB-' ? 'TBY' : s);
  return players.map((p) => ({
    ...p,
    skill: conv(p.skill),
    guestSkills: (p.guestSkills ?? []).map(conv),
  }));
}

/**
 * One-time conversion for the 2026-11-27 scale change: 'TBY+' was
 * removed, so every player (and remembered guest) who held it lands on
 * 'TBY'. Raw saves can still carry the string even though the Skill
 * type no longer does, hence the string comparison. The store runs
 * this exactly once (gated by skillScaleV).
 */
export function convertTbyPlus(players: Player[]): Player[] {
  const conv = (s: Skill): Skill => ((s as string) === 'TBY+' ? 'TBY' : s);
  return players.map((p) => ({
    ...p,
    skill: conv(p.skill),
    guestSkills: (p.guestSkills ?? []).map(conv),
  }));
}

/** Apply normalizeSkill to every player's own skill + guest-skill memory. */
export function normalizePlayerSkills(players: Player[]): Player[] {
  return players.map((p) => ({
    ...p,
    skill: normalizeSkill(p.skill),
    guestSkills: (p.guestSkills ?? []).map((s) => normalizeSkill(s)),
  }));
}

// ---------------------------------------------------------------------------
// Money weights ("Mức K"): kept at 1/1 for parity with the WEB app.
// The web app REMOVED gender rates on 2026-11-14 at the user's request
// ("bỏ mức đóng theo giới tính, vì ở dưới đã có rồi (tiền riêng cho mỗi
// người)"): server/src/schema.ts marks male_parts/female_parts legacy and
// client/src/App.tsx weights every split by representative party size
// (×1..×5) only — one suất per person, same for Nam and Nữ. The earlier
// 2K/1K assumption (a female slot worth half a male slot) came from a
// 2026-11-14 example in the records, not from the live web calculation,
// and the user confirmed on 2026-11-17 that 2K/1K is not correct.
// Differing prices are covered by per-person fixed amounts ("tiền riêng").
// ---------------------------------------------------------------------------
export const MALE_K = 1;
export const FEMALE_K = 1;

export function slotWeight(gender: Gender): number {
  return gender === 'male' ? MALE_K : FEMALE_K;
}

export interface Player {
  id: string;
  name: string;
  gender: Gender;
  skill: Skill;
  /** Hosts only: how many people this entry represents (1..MAX_PARTY_SIZE). Guests: 1. */
  partySize: number;
  /** Set when this row is a guest slot of the host with this id. */
  guestOfId: string | null;
  /**
   * Hosts only: remembered gender for each guest slot, in slot order.
   * This memory is the single source of truth when a guest slot is recreated
   * (party-size shrink/regrow, session carry-over). It changes ONLY when the
   * user explicitly sets that guest slot's gender.
   */
  guestGenders: Gender[];
  /**
   * Hosts only: remembered skill for each guest slot, in slot order.
   * Same integrity rule as guestGenders: this memory is the single source
   * of truth when a guest slot is recreated (party-size shrink/regrow,
   * session carry-over), and it changes ONLY when the user explicitly sets
   * that guest slot's skill. A guest's skill is NEVER copied from the
   * host's skill — a brand-new slot defaults to 'TBY'.
   */
  guestSkills: Skill[];
  active: boolean;
  games: number;
  moneyExcluded: boolean;
  paid: boolean;
}

export interface Match {
  id: string;
  court: number;
  teamA: string[];
  teamB: string[];
  round: number;
}

export interface ExpenseParticipant {
  included: boolean;
  fixed: number | null;
}

export interface Expense {
  id: string;
  name: string;
  amount: number;
  participants: Record<string, ExpenseParticipant>;
  /**
   * Per-slot fixed amounts, keyed by the individual player row id (the host
   * row and each guest row). Resolution is per rep: if ANY of a rep's slots
   * has a non-null entry here, those entries are that rep's source of truth
   * (a slot with an entry pays exactly that amount; a slot without one joins
   * the equal split of the remainder) and the legacy rep-level
   * participants[repId].fixed is ignored for that rep. Reps with no entry at
   * all fall back to the legacy rep-level fixed, so expenses stored before
   * per-slot entry existed compute exactly as they always have.
   */
  slotFixed?: Record<string, number | null>;
}

let uidCounter = 0;
export function uid(prefix = 'id'): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}_${Math.floor(
    Math.random() * 1e9,
  ).toString(36)}`;
}

/** Tối đa số ảnh tình trạng trên một bài rao bán / pass đồ. */
export const MAX_LISTING_IMAGES = 4;

/** Ảnh đã tải lên server (link http/https) hay còn là file trên máy này. */
export function isRemoteImageUri(uri: string): boolean {
  return /^https?:\/\//i.test(uri);
}

/** Đường dẫn file ảnh trong kho Supabase Storage của một bài đăng. */
export function listingImagePath(listingId: string, index: number): string {
  return `${listingId}/${index}.jpg`;
}

/** Đường dẫn trong kho cho ảnh mã QR nhóm Zalo của một tin tuyển. */
export function recruitQrImagePath(postId: string): string {
  return `recruit-qr/${postId}.jpg`;
}

/** Lấy lại đường dẫn trong kho từ link ảnh công khai (để xoá file khi xoá bài). */
export function listingImagePathFromUrl(url: string): string | null {
  const marker = '/listing-images/';
  const idx = url.indexOf(marker);
  if (idx < 0) return null;
  return url.slice(idx + marker.length).split('?')[0] || null;
}

/**
 * Chuẩn hoá danh sách ảnh của bài đăng: chỉ giữ chuỗi hợp lệ, bỏ trùng,
 * cắt ở mức tối đa. Dùng khi nạp dữ liệu cũ (chưa có trường ảnh).
 */
export function normalizeListingImages(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  value.forEach((v) => {
    if (typeof v === 'string' && v.trim() && !out.includes(v)) out.push(v);
  });
  return out.slice(0, MAX_LISTING_IMAGES);
}

/** Chỉ giữ các ảnh đã có link server — ảnh local không bao giờ đẩy lên bảng listings. */
export function remoteListingImages(images: string[]): string[] {
  return images.filter(isRemoteImageUri);
}

/** Unicode-safe name key: NFC-normalised, trimmed, single-spaced, lowercased. */
export function nameKey(name: string): string {
  return name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function cleanName(name: string): string {
  return name.normalize('NFC').trim().replace(/\s+/g, ' ');
}

/**
 * Fold text for loose matching: NFC-normalised, whitespace-collapsed,
 * lowercased AND diacritics stripped ("Thủ Dầu Một" -> "thu dau mot",
 * "Đ" -> "d"). Accepts NFC or NFD input alike.
 */
export function foldText(s: string): string {
  return nameKey(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

/** Display name of guest slot `slotIndex` (0-based) of a host. */
export function guestName(hostName: string, slotIndex: number, partySize: number): string {
  if (partySize >= 3) return `Bạn ${slotIndex + 1} của ${hostName}`;
  return `Bạn của ${hostName}`;
}

export function guestsOf(players: Player[], hostId: string): Player[] {
  return players.filter((p) => p.guestOfId === hostId);
}

export function hostsOf(players: Player[]): Player[] {
  return players.filter((p) => p.guestOfId === null);
}

function makeGuest(host: Player, slotIndex: number, gender: Gender, skill: Skill): Player {
  return {
    id: uid('guest'),
    name: guestName(host.name, slotIndex, Math.max(host.partySize, slotIndex + 2)),
    gender,
    skill,
    partySize: 1,
    guestOfId: host.id,
    guestGenders: [],
    guestSkills: [],
    active: true,
    games: 0,
    moneyExcluded: false,
    paid: false,
  };
}

/**
 * Resize a host's party. Guest-attribute integrity rules (gender AND skill):
 * - A recreated guest slot takes its REMEMBERED gender (host.guestGenders[i])
 *   and its REMEMBERED skill (host.guestSkills[i]).
 * - A brand-new slot (never existed) defaults to the host's current gender,
 *   and that default is recorded into the memory at creation time only.
 *   A brand-new slot's skill defaults to 'TBY' (the new-player default) —
 *   NEVER a copy of the host's skill — and is likewise recorded at creation.
 * - Shrinking never erases either memory, so regrowing restores each
 *   slot's gender and skill exactly.
 * - Saves from before guestSkills existed have no skill memory yet; an
 *   empty memory slot then adopts the live guest row's current skill (the
 *   value that guest has been showing), so nothing changes for old data.
 */
/** Largest party a host can represent: host + (MAX_PARTY_SIZE - 1) guests. */
export const MAX_PARTY_SIZE = 5;

export function setPartySize(players: Player[], hostId: string, newSize: number): Player[] {
  const size = Math.min(MAX_PARTY_SIZE, Math.max(1, Math.floor(newSize)));
  const host = players.find((p) => p.id === hostId);
  if (!host || host.guestOfId !== null) return players;
  const wanted = size - 1;
  let result = players.map((p) => ({ ...p }));
  const newHost = result.find((p) => p.id === hostId)!;
  const memory: Gender[] = [...(newHost.guestGenders ?? [])];
  const skillMemory: Skill[] = [...(newHost.guestSkills ?? [])];
  let guests = result.filter((p) => p.guestOfId === hostId);

  // Adopt live guest skills into any memory slot that has none yet
  // (migration for saves written before per-guest skills existed).
  guests.forEach((g, i) => {
    if (skillMemory[i] === undefined) skillMemory[i] = g.skill;
  });

  if (guests.length > wanted) {
    const removeIds = new Set(guests.slice(wanted).map((g) => g.id));
    result = result.filter((p) => !removeIds.has(p.id));
    guests = guests.slice(0, wanted);
  }
  while (guests.length < wanted) {
    const slot = guests.length;
    if (memory[slot] === undefined) memory[slot] = newHost.gender;
    if (skillMemory[slot] === undefined) skillMemory[slot] = 'TBY';
    const g = makeGuest(newHost, slot, memory[slot], skillMemory[slot]);
    // Insert right after the host / previous guests to keep slot order stable.
    const hostIdx = result.findIndex((p) => p.id === hostId);
    result.splice(hostIdx + 1 + slot, 0, g);
    guests.push(g);
  }
  // Refresh guest display names (party size affects "Bạn 1 của X" numbering).
  // A guest's gender and skill are its OWN — never refreshed from the host.
  guests.forEach((g, i) => {
    const row = result.find((p) => p.id === g.id)!;
    row.name = guestName(newHost.name, i, size);
  });
  newHost.partySize = size;
  newHost.guestGenders = memory;
  newHost.guestSkills = skillMemory;
  return result;
}

/** Change a HOST's gender. Never touches any guest row or guest memory. */
export function setHostGender(players: Player[], hostId: string, gender: Gender): Player[] {
  return players.map((p) => (p.id === hostId && p.guestOfId === null ? { ...p, gender } : p));
}

/** Change a HOST's skill. Never touches any guest row or guest memory. */
export function setHostSkill(players: Player[], hostId: string, skill: Skill): Player[] {
  return players.map((p) => (p.id === hostId && p.guestOfId === null ? { ...p, skill } : p));
}

/** Change one GUEST slot's gender explicitly; also updates the host's memory. */
export function setGuestGender(players: Player[], guestId: string, gender: Gender): Player[] {
  const guest = players.find((p) => p.id === guestId);
  if (!guest || guest.guestOfId === null) return players;
  const hostId = guest.guestOfId;
  const slotIndex = guestsOf(players, hostId).findIndex((g) => g.id === guestId);
  return players.map((p) => {
    if (p.id === guestId) return { ...p, gender };
    if (p.id === hostId) {
      const memory = [...(p.guestGenders ?? [])];
      if (slotIndex >= 0) memory[slotIndex] = gender;
      return { ...p, guestGenders: memory };
    }
    return p;
  });
}

/** Change one GUEST slot's skill explicitly; also updates the host's memory. */
export function setGuestSkill(players: Player[], guestId: string, skill: Skill): Player[] {
  const guest = players.find((p) => p.id === guestId);
  if (!guest || guest.guestOfId === null) return players;
  const hostId = guest.guestOfId;
  const slotIndex = guestsOf(players, hostId).findIndex((g) => g.id === guestId);
  return players.map((p) => {
    if (p.id === guestId) return { ...p, skill };
    if (p.id === hostId) {
      const memory = [...(p.guestSkills ?? [])];
      if (slotIndex >= 0) memory[slotIndex] = skill;
      return { ...p, guestSkills: memory };
    }
    return p;
  });
}

/**
 * Remove ONE guest slot entirely (that guest cancelled their slot). Unlike
 * shrinking the party size — which remembers the slot for a later regrow —
 * this forgets the slot: its remembered gender and skill are dropped so the
 * remaining slots keep their own memory alignment, the host's party size
 * decreases by one, and the remaining guests are renumbered.
 */
export function removeGuest(players: Player[], guestId: string): Player[] {
  const guest = players.find((p) => p.id === guestId);
  if (!guest || guest.guestOfId === null) return players;
  const hostId = guest.guestOfId;
  const slotIndex = guestsOf(players, hostId).findIndex((g) => g.id === guestId);
  const result = players.filter((p) => p.id !== guestId).map((p) => ({ ...p }));
  const host = result.find((p) => p.id === hostId);
  if (!host) return result;
  const memory = [...(host.guestGenders ?? [])];
  if (slotIndex >= 0 && slotIndex < memory.length) memory.splice(slotIndex, 1);
  host.guestGenders = memory;
  const skillMemory = [...(host.guestSkills ?? [])];
  if (slotIndex >= 0 && slotIndex < skillMemory.length) skillMemory.splice(slotIndex, 1);
  host.guestSkills = skillMemory;
  host.partySize = Math.max(1, host.partySize - 1);
  result
    .filter((p) => p.guestOfId === hostId)
    .forEach((g, i) => {
      g.name = guestName(host.name, i, host.partySize);
    });
  return result;
}

/**
 * Apply a name → gender classification to HOST rows only. Guest rows are
 * excluded from name matching by design (a guest named "Bạn của Người chơi 3"
 * must never be matched and overwritten). Matching ignores diacritics and
 * also tries the last word of the name (e.g. "3" → "Người chơi 3").
 */
export function applyGendersByName(
  players: Player[],
  entries: { name: string; gender: Gender }[],
): Player[] {
  const strip = foldText;
  return players.map((p) => {
    if (p.guestOfId !== null) return p;
    const key = strip(p.name);
    const lastWord = key.split(' ').pop() ?? key;
    const hit = entries.find((e) => {
      const ek = strip(e.name);
      return ek === key || ek === lastWord;
    });
    return hit ? { ...p, gender: hit.gender } : p;
  });
}

/** Rename any player; guest display names follow their host's name. */
export function renamePlayer(players: Player[], playerId: string, newName: string): Player[] {
  const cleaned = cleanName(newName);
  if (!cleaned) return players;
  const target = players.find((p) => p.id === playerId);
  if (!target) return players;
  const dup = players.some((p) => p.id !== playerId && nameKey(p.name) === nameKey(cleaned));
  if (dup) return players;
  let result = players.map((p) => (p.id === playerId ? { ...p, name: cleaned } : p));
  if (target.guestOfId === null) {
    const host = result.find((p) => p.id === playerId)!;
    guestsOf(result, playerId).forEach((g, i) => {
      result = result.map((p) =>
        p.id === g.id ? { ...p, name: guestName(cleaned, i, host.partySize) } : p,
      );
    });
  }
  return result;
}

/** Add a host; returns null when the (normalised) name already exists. */
export function addHost(
  players: Player[],
  name: string,
  gender: Gender,
  skill: Skill = 'TBY',
): { players: Player[]; host: Player } | null {
  const cleaned = cleanName(name);
  if (!cleaned) return null;
  if (players.some((p) => nameKey(p.name) === nameKey(cleaned))) return null;
  const host: Player = {
    id: uid('player'),
    name: cleaned,
    gender,
    skill,
    partySize: 1,
    guestOfId: null,
    guestGenders: [],
    guestSkills: [],
    active: true,
    games: 0,
    moneyExcluded: false,
    paid: false,
  };
  return { players: [...players, host], host };
}

/**
 * Deep-copy a roster for a new session: games/paid reset, guest genders and
 * guest skills preserved (both the live rows and the hosts' slot memories).
 */
export function carryOverRoster(players: Player[]): Player[] {
  return players.map((p) => ({
    ...p,
    guestGenders: [...(p.guestGenders ?? [])],
    guestSkills: [...(p.guestSkills ?? [])],
    games: 0,
    paid: false,
    moneyExcluded: false,
  }));
}

// ---------------------------------------------------------------------------
// Matchmaking
// ---------------------------------------------------------------------------

export function busyPlayerIds(matches: Match[]): Set<string> {
  const s = new Set<string>();
  matches.forEach((m) => [...m.teamA, ...m.teamB].forEach((id) => s.add(id)));
  return s;
}

export function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Match classification for auto-arranging. */
export type MatchKind = 'free' | 'male' | 'female' | 'mixed';

/**
 * In an auto-arranged match the strongest and weakest player may differ by
 * at most this many skill steps (scale: Y · TBY- · TBY · TB- · TB).
 */
export const MAX_SKILL_GAP = 2;

function combinations<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  const pickedIdx: number[] = [];
  const walk = (start: number) => {
    if (pickedIdx.length === size) {
      out.push(pickedIdx.map((i) => items[i]));
      return;
    }
    for (let i = start; i < items.length; i++) {
      pickedIdx.push(i);
      walk(i + 1);
      pickedIdx.pop();
    }
  };
  walk(0);
  return out;
}

function fitsKind(four: Player[], kind: MatchKind): boolean {
  if (kind === 'free') return true;
  const males = four.filter((p) => p.gender === 'male').length;
  if (kind === 'male') return males === 4;
  if (kind === 'female') return males === 0;
  return males === 2; // mixed doubles: 2 nam + 2 nữ, split 1+1 per team below
}

function fitsSkillWindow(four: Player[]): boolean {
  const values = four.map((p) => SKILL_VALUE[p.skill]);
  return Math.max(...values) - Math.min(...values) <= MAX_SKILL_GAP;
}

/**
 * Auto-arrange one court. Candidate foursomes must fit the requested match
 * kind (free / men's / women's / mixed doubles) and the MAX_SKILL_GAP
 * window; among them the winner minimises total games played
 * (fewest-games-first), then repeated partner pairings, then the team
 * skill difference. Returns null when no foursome fits.
 */
export function generateLineup(
  players: Player[],
  matches: Match[],
  pairCounts: Record<string, number>,
  rng: () => number = Math.random,
  kind: MatchKind = 'free',
): { teamA: string[]; teamB: string[] } | null {
  const busy = busyPlayerIds(matches);
  const available = players.filter((p) => p.active && !busy.has(p.id));
  if (available.length < 4) return null;
  const byId = new Map(players.map((p) => [p.id, p]));
  let best: { teamA: string[]; teamB: string[] } | null = null;
  let bestScore: [number, number, number] | null = null;
  for (const four of shuffle(combinations(available, 4), rng)) {
    if (!fitsKind(four, kind) || !fitsSkillWindow(four)) continue;
    const sumGames = four.reduce((s, p) => s + p.games, 0);
    const splits: [Player[], Player[]][] = [
      [
        [four[0], four[1]],
        [four[2], four[3]],
      ],
      [
        [four[0], four[2]],
        [four[1], four[3]],
      ],
      [
        [four[0], four[3]],
        [four[1], four[2]],
      ],
    ];
    for (const [ta, tb] of splits) {
      if (kind === 'mixed' && ta.filter((p) => p.gender === 'male').length !== 1) continue;
      const teamA = ta.map((p) => p.id);
      const teamB = tb.map((p) => p.id);
      const repeats =
        (pairCounts[pairKey(teamA[0], teamA[1])] ?? 0) +
        (pairCounts[pairKey(teamB[0], teamB[1])] ?? 0);
      const skillDiff = Math.abs(
        teamA.reduce((s, id) => s + SKILL_VALUE[byId.get(id)!.skill], 0) -
          teamB.reduce((s, id) => s + SKILL_VALUE[byId.get(id)!.skill], 0),
      );
      const score: [number, number, number] = [sumGames, repeats, skillDiff];
      if (
        !bestScore ||
        score[0] < bestScore[0] ||
        (score[0] === bestScore[0] && score[1] < bestScore[1]) ||
        (score[0] === bestScore[0] && score[1] === bestScore[1] && score[2] < bestScore[2])
      ) {
        bestScore = score;
        best = { teamA, teamB };
      }
    }
  }
  return best;
}

/**
 * Validate a hand-picked lineup for one court. Players already on THIS court
 * are fine (editing); players busy on another court are refused.
 */
export function validateManualLineup(
  players: Player[],
  matches: Match[],
  court: number,
  ids: string[],
): string | null {
  if (ids.length !== 4) return 'Cần chọn đúng 4 người cho một sân.';
  if (new Set(ids).size !== 4) return '4 người phải khác nhau.';
  const byId = new Map(players.map((p) => [p.id, p]));
  const otherBusy = new Map<string, number>();
  matches
    .filter((m) => m.court !== court)
    .forEach((m) => [...m.teamA, ...m.teamB].forEach((id) => otherBusy.set(id, m.court)));
  for (const id of ids) {
    const p = byId.get(id);
    if (!p) return 'Có người không còn trong danh sách hôm nay.';
    if (!p.active) return `${p.name} đang nghỉ, không xếp vào trận được.`;
    const busyCourt = otherBusy.get(id);
    if (busyCourt !== undefined) {
      return `${p.name} đang đánh ở sân ${busyCourt} — hãy kết thúc hoặc huỷ trận ở sân ${busyCourt} trước.`;
    }
  }
  return null;
}

/** Record finished-match partner pairings (for repeat minimisation). */
export function recordPairs(
  pairCounts: Record<string, number>,
  match: Match,
): Record<string, number> {
  const next = { ...pairCounts };
  for (const team of [match.teamA, match.teamB]) {
    if (team.length === 2) {
      const k = pairKey(team[0], team[1]);
      next[k] = (next[k] ?? 0) + 1;
    }
  }
  return next;
}

// ---------------------------------------------------------------------------
// Money split
// ---------------------------------------------------------------------------

export interface SlotShare {
  repId: string;
  total: number;
  own: number;
  guestMale: number;
  guestFemale: number;
}

/** Slots a representative pays for: own slot first, then guest slots in order. */
export function slotsOf(
  players: Player[],
  repId: string,
): { playerId: string; gender: Gender; isGuest: boolean }[] {
  const rep = players.find((p) => p.id === repId);
  if (!rep) return [];
  const slots = [{ playerId: rep.id, gender: rep.gender, isGuest: false }];
  guestsOf(players, repId).forEach((g) =>
    slots.push({ playerId: g.id, gender: g.gender, isGuest: true }),
  );
  return slots;
}

interface RawSlot {
  rep: Player;
  slots: { playerId: string; gender: Gender; isGuest: boolean; amount: number }[];
}

/**
 * Per-rep, per-slot amounts for ONE expense, before aggregation — the single
 * computation behind computeExpenseShares (which aggregates each rep's
 * slots into a SlotShare) and applyGenderAmounts (which needs every slot's
 * current share). Slots come in slotsOf order: the rep's own slot first,
 * then guest slots.
 *
 * Fixed amounts resolve PER SLOT (see Expense.slotFixed): a rep with any
 * per-slot entry uses those entries — a slot with an entry pays exactly that
 * amount, a slot without one joins the equal split. A rep with no per-slot
 * entry falls back to the legacy rep-level fixed distributed across its
 * slots by slot weight, so stored expenses from before per-slot entry
 * compute identically.
 */
interface ResolvedFixedSlot {
  playerId: string;
  gender: Gender;
  isGuest: boolean;
  /** The slot's fixed amount, or null when it joins the equal split. */
  fixed: number | null;
}

interface ResolvedFixedRep {
  rep: Player;
  slots: ResolvedFixedSlot[];
}

/**
 * Resolve the fixed amount (if any) of every participating slot — the
 * shared resolution behind computeRawSlots and computeFixedOverage.
 * Per rep: if ANY slot carries a slotFixed entry, those entries rule (a
 * slot with an entry pays exactly that; a slot without one joins the equal
 * split); otherwise the legacy rep-level fixed is distributed across the
 * rep's slots by slot weight. Non-participating and money-excluded reps
 * are left out entirely.
 */
function resolveSlotFixed(expense: Expense, players: Player[]): ResolvedFixedRep[] {
  const reps = hostsOf(players).filter(
    (p) => !p.moneyExcluded && expense.participants[p.id]?.included,
  );
  return reps.map((rep) => {
    const slots = slotsOf(players, rep.id);
    const useSlotFixed = slots.some((s) => expense.slotFixed?.[s.playerId] != null);
    const legacyFixed = expense.participants[rep.id]?.fixed ?? null;
    const wSum = slots.reduce((s, slot) => s + slotWeight(slot.gender), 0) || 1;
    return {
      rep,
      slots: slots.map((slot) => {
        let fixed: number | null = null;
        if (useSlotFixed) fixed = expense.slotFixed?.[slot.playerId] ?? null;
        else if (legacyFixed !== null) fixed = (legacyFixed * slotWeight(slot.gender)) / wSum;
        return { playerId: slot.playerId, gender: slot.gender, isGuest: slot.isGuest, fixed };
      }),
    };
  });
}

export interface FixedOverage {
  /** Sum of every participating slot's fixed amount (whole đồng). */
  fixedTotal: number;
  /** The expense total as entered. */
  amount: number;
  /** fixedTotal - amount; always > 0 when a value is returned. */
  overage: number;
}

/**
 * 19/11/2026: fixed amounts of 45.000đ/35.000đ per slot totalled 590.000đ
 * on a 580.000đ court fee, so the last three slots silently got 41.667đ
 * instead of what was set. The shares themselves cannot warn — fixed
 * payers keep their exact amounts and the rest get 0 — so the picker asks
 * this first: when the fixed total exceeds the expense total, it shows the
 * overage and offers to raise the total to the fixed sum in one tap.
 * Returns null when the fixed amounts fit inside the expense total
 * (including exactly equal), and when nobody has a fixed amount.
 */
export function computeFixedOverage(expense: Expense, players: Player[]): FixedOverage | null {
  const resolved = resolveSlotFixed(expense, players);
  const fixedTotal = Math.round(
    resolved.reduce((s, r) => s + r.slots.reduce((x, sl) => x + (sl.fixed ?? 0), 0), 0),
  );
  const overage = fixedTotal - expense.amount;
  if (overage <= 0) return null;
  return { fixedTotal, amount: expense.amount, overage };
}

function computeRawSlots(expense: Expense, players: Player[]): RawSlot[] {
  const resolved = resolveSlotFixed(expense, players);
  if (resolved.length === 0) return [];

  const fixedTotal = resolved.reduce(
    (s, r) => s + r.slots.reduce((x, sl) => x + (sl.fixed ?? 0), 0),
    0,
  );
  const remainder = Math.max(0, expense.amount - fixedTotal);
  const openWeight = resolved.reduce(
    (s, r) => s + r.slots.reduce((x, sl) => x + (sl.fixed === null ? slotWeight(sl.gender) : 0), 0),
    0,
  );
  const unit = openWeight > 0 ? remainder / openWeight : 0;

  const raw: RawSlot[] = resolved.map((r) => ({
    rep: r.rep,
    slots: r.slots.map((slot) => ({
      playerId: slot.playerId,
      gender: slot.gender,
      isGuest: slot.isGuest,
      amount: slot.fixed !== null ? slot.fixed : unit * slotWeight(slot.gender),
    })),
  }));

  // Round each slot to whole đồng, then reconcile the difference on the
  // largest payer's own slot so the total is exact.
  // Reconciliation is ONLY for rounding: each Math.round moves a slot by at
  // most 0.5đ, so the true rounding difference is at most the slot count.
  // When the fixed amounts already exceed the expense total (e.g. 17/11:
  // total mistyped as 35đ while fixed amounts summed 440000đ, diff
  // -439965đ), the difference is a data error, not rounding — dumping it
  // on the largest payer produced a negative share. In that case leave the
  // shares as computed (fixed payers exact, others 0); never go negative.
  raw.forEach((r) => r.slots.forEach((s) => (s.amount = Math.round(s.amount))));
  const sum = raw.reduce((s, r) => s + r.slots.reduce((x, sl) => x + sl.amount, 0), 0);
  const diff = expense.amount - sum;
  const slotCount = raw.reduce((s, r) => s + r.slots.length, 0);
  if (diff !== 0 && raw.length > 0 && Math.abs(diff) <= slotCount) {
    let largest = raw[0];
    raw.forEach((r) => {
      const t = r.slots.reduce((x, sl) => x + sl.amount, 0);
      const lt = largest.slots.reduce((x, sl) => x + sl.amount, 0);
      if (t > lt) largest = r;
    });
    largest.slots[0].amount += diff;
  }

  return raw;
}

/**
 * Shares for ONE expense. Fixed amounts are paid exactly; the remainder is
 * split by slot weights (slot weight = K of that slot holder's own gender).
 * Integer-đồng rounding is reconciled on the largest payer so the shares sum
 * EXACTLY to the expense amount.
 */
export function computeExpenseShares(expense: Expense, players: Player[]): SlotShare[] {
  return computeRawSlots(expense, players).map((r) => {
    const own = r.slots.length > 0 ? r.slots[0].amount : 0;
    let guestMale = 0;
    let guestFemale = 0;
    r.slots.slice(1).forEach((s) => {
      if (s.gender === 'male') guestMale += s.amount;
      else guestFemale += s.amount;
    });
    return {
      repId: r.rep.id,
      total: own + guestMale + guestFemale,
      own,
      guestMale,
      guestFemale,
    };
  });
}

/**
 * "Tự nhập theo Nam / Nữ": stamp per-slot fixed amounts onto ONE expense
 * from two hand-typed per-gender amounts (per slot of that gender — guests
 * count by the guest's OWN gender, not the host's).
 *
 * Semantics:
 * - A null / negative / non-finite gender amount means "not provided".
 *   If neither gender is provided the expense is returned unchanged, and
 *   if no slot participates the expense is also returned unchanged.
 * - Every participating slot gets a slotFixed entry: the provided amount
 *   for its gender, or — for the gender that was NOT provided — the slot's
 *   CURRENT computed share (whole đồng), so applying one gender freezes
 *   the other at today's amounts and the result is fully deterministic.
 * - The returned expense's amount is the exact sum of the new per-slot
 *   amounts, so the expense total, the summary table and the Nam/Nữ card
 *   all agree; recomputing shares on the result yields exactly the
 *   stamped amounts.
 * - Participating reps' legacy participants[repId].fixed is cleared (the
 *   per-slot values now rule, same as a manual per-slot edit).
 *   Non-participating players are untouched.
 */
export function applyGenderAmounts(
  expense: Expense,
  players: Player[],
  male: number | null,
  female: number | null,
): Expense {
  const valid = (v: number | null): number | null =>
    v != null && Number.isFinite(v) && v >= 0 ? Math.round(v) : null;
  const maleAmount = valid(male);
  const femaleAmount = valid(female);
  if (maleAmount === null && femaleAmount === null) return expense;

  const raw = computeRawSlots(expense, players);
  if (raw.length === 0) return expense;

  const slotFixed: Record<string, number | null> = { ...(expense.slotFixed ?? {}) };
  const participants: Record<string, ExpenseParticipant> = { ...expense.participants };
  let amount = 0;
  raw.forEach((r) => {
    r.slots.forEach((slot) => {
      const given = slot.gender === 'male' ? maleAmount : femaleAmount;
      const value = given !== null ? given : Math.round(slot.amount);
      slotFixed[slot.playerId] = value;
      amount += value;
    });
    const part = participants[r.rep.id];
    if (part && part.fixed !== null) {
      participants[r.rep.id] = { ...part, fixed: null };
    }
  });

  return { ...expense, amount, slotFixed, participants };
}

export interface MoneyTotals {
  /** repId -> expenseId -> amount */
  perRepExpense: Record<string, Record<string, number>>;
  /** repId -> total across expenses */
  perRepTotal: Record<string, number>;
  grandTotal: number;
  /** Four gender groups; the four subtotals sum exactly to grandTotal. */
  groups: {
    maleOwn: { repId: string; amount: number }[];
    femaleOwn: { repId: string; amount: number }[];
    guestMale: { repId: string; amount: number }[];
    guestFemale: { repId: string; amount: number }[];
    maleOwnTotal: number;
    femaleOwnTotal: number;
    guestMaleTotal: number;
    guestFemaleTotal: number;
  };
}

export function computeMoneyTotals(expenses: Expense[], players: Player[]): MoneyTotals {
  const perRepExpense: Record<string, Record<string, number>> = {};
  const perRepTotal: Record<string, number> = {};
  const groups: MoneyTotals['groups'] = {
    maleOwn: [],
    femaleOwn: [],
    guestMale: [],
    guestFemale: [],
    maleOwnTotal: 0,
    femaleOwnTotal: 0,
    guestMaleTotal: 0,
    guestFemaleTotal: 0,
  };
  let grandTotal = 0;
  const ownAcc = new Map<string, number>();
  const gmAcc = new Map<string, number>();
  const gfAcc = new Map<string, number>();

  expenses.forEach((exp) => {
    grandTotal += exp.amount;
    computeExpenseShares(exp, players).forEach((share) => {
      if (!perRepExpense[share.repId]) perRepExpense[share.repId] = {};
      perRepExpense[share.repId][exp.id] = share.total;
      perRepTotal[share.repId] = (perRepTotal[share.repId] ?? 0) + share.total;
      ownAcc.set(share.repId, (ownAcc.get(share.repId) ?? 0) + share.own);
      gmAcc.set(share.repId, (gmAcc.get(share.repId) ?? 0) + share.guestMale);
      gfAcc.set(share.repId, (gfAcc.get(share.repId) ?? 0) + share.guestFemale);
    });
  });

  hostsOf(players)
    .filter((p) => !p.moneyExcluded)
    .forEach((rep) => {
      const own = ownAcc.get(rep.id) ?? 0;
      if (own !== 0 || (perRepTotal[rep.id] ?? 0) > 0) {
        if (rep.gender === 'male') {
          groups.maleOwn.push({ repId: rep.id, amount: own });
          groups.maleOwnTotal += own;
        } else {
          groups.femaleOwn.push({ repId: rep.id, amount: own });
          groups.femaleOwnTotal += own;
        }
      }
      const gm = gmAcc.get(rep.id) ?? 0;
      if (gm !== 0) {
        groups.guestMale.push({ repId: rep.id, amount: gm });
        groups.guestMaleTotal += gm;
      }
      const gf = gfAcc.get(rep.id) ?? 0;
      if (gf !== 0) {
        groups.guestFemale.push({ repId: rep.id, amount: gf });
        groups.guestFemaleTotal += gf;
      }
    });

  return { perRepExpense, perRepTotal, grandTotal, groups };
}

// ---------------------------------------------------------------------------
// Tuyển vãng lai (recruit posts)
// ---------------------------------------------------------------------------

/**
 * One "tuyển vãng lai" post: a host looking for extra drop-in players for
 * one session at one court. Shared group data (synced via Supabase when
 * configured, see sync.ts) — createdAt/updatedAt are full ISO timestamps
 * so sync can do last-write-wins on updatedAt.
 */
export interface RecruitPost {
  id: string;
  /** Name of the person posting (người đăng). */
  hostName: string;
  /**
   * Link nhóm Zalo của buổi chơi (VD https://zalo.me/g/xxxxxx). Từ
   * 2026-11-27 thay cho số điện thoại theo yêu cầu của anh: người xem
   * bấm vào link (hoặc quét mã QR bên dưới) để vào nhóm, không gọi điện.
   */
  zaloLink: string;
  /**
   * Ảnh mã QR nhóm Zalo: URI file local trên máy người đăng, hoặc link
   * https sau khi đồng bộ tải lên kho. '' = không có ảnh.
   */
  qrImage: string;
  /** Court name, free text. */
  courtName: string;
  /** Set when the court was picked from the saved courts list. */
  courtId: string | null;
  /** yyyy-mm-dd */
  date: string;
  /** 'HH:mm' */
  startTime: string;
  /** 'HH:mm' */
  endTime: string;
  /** How many extra players are needed (số người cần thêm). */
  slotsNeeded: number;
  /**
   * Trình độ cần tuyển — NHIỀU mức (2026-11-27), VD ['TBY', 'TB-'].
   * Trên Supabase vẫn lưu trong cột text `skill` cũ dưới dạng "TBY,TB-"
   * nên không cần đổi cấu trúc bảng; bản cũ đọc vào vẫn ra 1 mức.
   */
  skills: Skill[];
  /** VND per person; 0 = "thoả thuận" (negotiable). */
  feePerPerson: number;
  note: string;
  /** true once the host has enough players ("Đã đủ người"). */
  closed: boolean;
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
  /**
   * Id tài khoản Supabase của người đăng (cột owner_id phía server).
   * null/thiếu = tin cũ đăng trước khi có cột này (2026-12-21) — app xử
   * lý tương thích ngược: báo cáo/chặn vẫn chạy theo tên người đăng.
   */
  ownerId?: string | null;
}

export type RecruitStatus = 'open' | 'closed' | 'past';

/**
 * A post is 'past' once its date is before today (whatever its closed
 * flag), 'closed' when the host marked it full, otherwise 'open'.
 */
export function recruitStatus(post: RecruitPost, today: string = todayISO()): RecruitStatus {
  if (post.date < today) return 'past';
  return post.closed ? 'closed' : 'open';
}

/** True when the post can still take players: not closed, not past. */
export function isRecruitOpen(post: RecruitPost, today: string = todayISO()): boolean {
  return recruitStatus(post, today) === 'open';
}

/**
 * Display order for the recruit board: open posts first (soonest session
 * first), then closed-but-upcoming, then past ones — each group ordered by
 * date + start time ascending; newest post first when everything else
 * ties. Returns a new array; the input is not mutated.
 */
export function sortRecruitPosts(posts: RecruitPost[], today: string = todayISO()): RecruitPost[] {
  const rank = (p: RecruitPost): number => {
    const s = recruitStatus(p, today);
    return s === 'open' ? 0 : s === 'closed' ? 1 : 2;
  };
  return [...posts].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      a.date.localeCompare(b.date) ||
      a.startTime.localeCompare(b.startTime) ||
      b.createdAt.localeCompare(a.createdAt),
  );
}

// ---------------------------------------------------------------------------
// Formatting & dates
// ---------------------------------------------------------------------------

/** Group thousands with '.', vi-VN style. Input is rounded to whole đồng. */
export function formatGrouped(n: number): string {
  const v = Math.round(n);
  const sign = v < 0 ? '-' : '';
  const digits = Math.abs(v).toString();
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatMoney(n: number): string {
  return `${formatGrouped(n)}đ`;
}

/** 'yyyy-mm-dd' -> 'dd/mm/yyyy' */
export function fmtDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function todayISO(now = new Date()): string {
  const y = now.getFullYear();
  const m = `${now.getMonth() + 1}`.padStart(2, '0');
  const d = `${now.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return todayISO(dt);
}

/** Whole days from today until the given ISO date (negative = past). */
export function daysUntil(iso: string, today: string = todayISO()): number {
  const a = new Date(`${today}T00:00:00`).getTime();
  const b = new Date(`${iso}T00:00:00`).getTime();
  return Math.round((b - a) / 86400000);
}

export function relativeDayLabel(iso: string, today: string = todayISO()): string {
  const diff = daysUntil(iso, today);
  if (diff === 0) return 'hôm nay';
  if (diff === 1) return 'ngày mai';
  if (diff > 1) return `còn ${diff} ngày`;
  if (diff === -1) return 'hôm qua';
  return `đã qua ${-diff} ngày`;
}

const WEEKDAYS_VI = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

/** Vietnamese weekday name of an ISO date ('yyyy-mm-dd'), e.g. 'Thứ 6'. */
export function weekdayVi(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return WEEKDAYS_VI[new Date(y, m - 1, d).getDay()];
}

/** 'H:mm' / 'HH:mm' typed by the user -> normalised 'HH:mm', or null when invalid. */
export function parseTimeHHmm(text: string): string | null {
  const m = text.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (h > 23 || mi > 59) return null;
  return `${`${h}`.padStart(2, '0')}:${m[2]}`;
}

/** 'dd/mm/yyyy' typed by the user -> 'yyyy-mm-dd', or null when invalid. */
export function parseDMY(text: string): string | null {
  const m = text.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  const y = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return `${y}-${`${mo}`.padStart(2, '0')}-${`${d}`.padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// Calculator (pure state machine; the UI keeps one CalcState)
// ---------------------------------------------------------------------------

export interface CalcState {
  expr: string;
  acc: number | null;
  op: string | null;
  current: string;
  waiting: boolean;
  error: boolean;
}

export const CALC_INITIAL: CalcState = {
  expr: '',
  acc: null,
  op: null,
  current: '0',
  waiting: false,
  error: false,
};

function applyOp(a: number, b: number, op: string): number | null {
  switch (op) {
    case '+':
      return a + b;
    case '-':
      return a - b;
    case '*':
      return a * b;
    case '/':
      return b === 0 ? null : a / b;
    default:
      return b;
  }
}

const OP_SYMBOL: Record<string, string> = { '+': '+', '-': '−', '*': '×', '/': '÷' };

export function calcDisplay(state: CalcState): string {
  if (state.error) return 'Lỗi';
  return formatGrouped(Number(state.current) || 0);
}

export function calcPress(state: CalcState, key: string): CalcState {
  if (state.error) {
    return key === 'C' ? { ...CALC_INITIAL } : state;
  }
  if (/^[0-9]$/.test(key)) {
    if (state.waiting) {
      return { ...state, current: key, waiting: false };
    }
    const next = state.current === '0' ? key : state.current + key;
    if (next.replace('-', '').length > 12) return state;
    return { ...state, current: next };
  }
  if (key === 'back') {
    if (state.waiting) return state;
    const next = state.current.length > 1 ? state.current.slice(0, -1) : '0';
    return { ...state, current: next };
  }
  if (key === 'C') return { ...CALC_INITIAL };
  if (key === '+' || key === '-' || key === '*' || key === '/') {
    const value = Number(state.current) || 0;
    if (state.acc === null) {
      return {
        expr: `${formatGrouped(value)} ${OP_SYMBOL[key]}`,
        acc: value,
        op: key,
        current: state.current,
        waiting: true,
        error: false,
      };
    }
    if (state.waiting) {
      return { ...state, op: key, expr: `${formatGrouped(state.acc)} ${OP_SYMBOL[key]}` };
    }
    const result = applyOp(state.acc, value, state.op!);
    if (result === null) return { ...state, error: true };
    return {
      expr: `${formatGrouped(result)} ${OP_SYMBOL[key]}`,
      acc: result,
      op: key,
      current: `${Math.round(result)}`,
      waiting: true,
      error: false,
    };
  }
  if (key === '=') {
    if (state.acc === null || state.op === null) return state;
    const value = Number(state.current) || 0;
    const result = applyOp(state.acc, value, state.op);
    if (result === null) return { ...state, error: true };
    return {
      expr: `${formatGrouped(state.acc)} ${OP_SYMBOL[state.op]} ${formatGrouped(value)} =`,
      acc: null,
      op: null,
      current: `${Math.round(result)}`,
      waiting: true,
      error: false,
    };
  }
  return state;
}

/** Current calculator result as a whole-đồng number, or null when in error. */
export function calcResult(state: CalcState): number | null {
  if (state.error) return null;
  const v = Number(state.current);
  return Number.isFinite(v) ? Math.round(v) : null;
}

// ------------------------------------------------------- court discovery
// Pure filtering helpers for the "Tìm sân" experience (search + area +
// price band). They operate on a structural minimum so both SavedCourt and
// SuggestedCourt (seed.ts) qualify without logic.ts importing seed.ts.

/** Structural minimum a court record needs for discovery filtering. */
export interface CourtLike {
  name: string;
  address: string;
  district?: string;
  pricePerHour: number | null;
  priceNote: string;
}

/** Free-text search: folded (diacritic-free) substring of name or address. */
export function courtMatchesSearch(court: CourtLike, query: string): boolean {
  const q = foldText(query);
  if (!q) return true;
  return foldText(court.name).includes(q) || foldText(court.address).includes(q);
}

/**
 * Area (khu vực) of a court. The explicit `district` field wins; otherwise
 * the ward segment of the address is used — "Phường X" in new-format
 * addresses ("…, Phường X, TP. Hồ Chí Minh"), or the segment just before
 * the city/province in old-format ones ("…, Hiệp Thành, Thủ Dầu Một,
 * Bình Dương" -> "Thủ Dầu Một"). '' when nothing can be derived.
 */
export function courtArea(court: CourtLike): string {
  const district = (court.district ?? '').trim();
  if (district) return district;
  const address = court.address ?? '';
  const ward = address.match(/Phường\s+([^,]+)/i);
  if (ward) return ward[1].trim();
  const parts = address
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 3) return parts[parts.length - 2];
  return '';
}

/** Distinct areas present in a court list, in first-appearance order. */
export function courtAreas(courts: readonly CourtLike[]): string[] {
  const seen = new Set<string>();
  courts.forEach((c) => {
    const a = courtArea(c);
    if (a) seen.add(a);
  });
  return [...seen];
}

/**
 * Price range (đồng/giờ) of a court: the numeric pricePerHour when set,
 * otherwise every plausible amount in the free-text priceNote ("60.000–
 * 80.000đ/giờ" -> 60000..80000; "Sáng 60.000 … tối 80.000" -> 60000..80000).
 * null when no price is known.
 */
export function courtPriceRange(court: CourtLike): { min: number; max: number } | null {
  if (court.pricePerHour != null && court.pricePerHour > 0) {
    return { min: court.pricePerHour, max: court.pricePerHour };
  }
  const nums = ((court.priceNote ?? '').match(/\d{1,3}(?:\.\d{3})+|\d+/g) ?? [])
    .map((t) => Number(t.replace(/\./g, '')))
    .filter((n) => Number.isFinite(n) && n >= 1000);
  if (nums.length === 0) return null;
  return { min: Math.min(...nums), max: Math.max(...nums) };
}

export type PriceBandKey = 'all' | 'le60' | 'mid' | 'gt80';

export const PRICE_BANDS: { key: PriceBandKey; label: string }[] = [
  { key: 'all', label: 'Mọi giá' },
  { key: 'le60', label: '≤ 60k/giờ' },
  { key: 'mid', label: '60–80k/giờ' },
  { key: 'gt80', label: '> 80k/giờ' },
];

/**
 * Price-band match by range overlap: a court matches a band when some part
 * of its price range falls inside the band ("≤ 60k" = it can cost 60k or
 * less; "> 80k" = some slot costs more than 80k). Unknown price matches
 * only 'all'.
 */
export function courtMatchesPriceBand(court: CourtLike, band: PriceBandKey): boolean {
  if (band === 'all') return true;
  const range = courtPriceRange(court);
  if (range === null) return false;
  switch (band) {
    case 'le60':
      return range.min <= 60000;
    case 'mid':
      return range.min <= 80000 && range.max >= 60000;
    case 'gt80':
      return range.max > 80000;
  }
}

export interface CourtFilter {
  query: string;
  /** 'Tất cả' (or '') disables the area filter. */
  area: string;
  priceBand: PriceBandKey;
}

/** Combined discovery filter; preserves the input order. */
export function filterCourts<T extends CourtLike>(
  courts: readonly T[],
  filter: CourtFilter,
): T[] {
  return courts.filter(
    (c) =>
      courtMatchesSearch(c, filter.query) &&
      (filter.area === '' || filter.area === 'Tất cả' || courtArea(c) === filter.area) &&
      courtMatchesPriceBand(c, filter.priceBand),
  );
}

/**
 * Paid-placement ordering (built 2026-11-21 at the user's request; the
 * slots are sold only once the user base grows): entries flagged
 * `featured` float to the top keeping their relative order, everything
 * else keeps its order too (stable partition). Apply AFTER filtering /
 * rating sorts — a featured entry still has to pass the active filter.
 */
export function featuredFirst<T extends { featured?: boolean }>(items: readonly T[]): T[] {
  return [...items.filter((i) => i.featured), ...items.filter((i) => !i.featured)];
}

// ------------------------------------------------- lưu trữ theo tài khoản
// Yêu cầu của anh 2026-12-03: dữ liệu cục bộ (buổi chơi, chia tiền, sân đã
// lưu, bookings, roster trên máy…) phải tách theo NGƯỜI ĐĂNG NHẬP — mỗi
// tài khoản Supabase một "bucket" riêng trong AsyncStorage, khách chưa
// đăng nhập dùng bucket 'guest' riêng, không bao giờ trộn lẫn nhau. Các
// hàm dưới đây là phần quyết định thuần (store.tsx thi hành): tính khoá
// bucket + quyết định di trú dữ liệu cũ (legacy) để test được độc lập.

/** Chuẩn hoá user id từ phiên đăng nhập: chuỗi rỗng/không phải chuỗi -> null (khách). */
export function normalizeUserId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed ? trimmed : null;
}

/**
 * Khoá AsyncStorage của bucket dữ liệu cho một danh tính:
 *   - có user id -> `${baseKey}:user:<id>`
 *   - khách (null) -> `${baseKey}:guest`
 * Hai tài khoản khác nhau luôn ra hai khoá khác nhau, và khoá tài khoản
 * không bao giờ trùng khoá khách.
 */
export function bucketKeyFor(baseKey: string, userId: string | null): string {
  const id = normalizeUserId(userId);
  return id ? `${baseKey}:user:${id}` : `${baseKey}:guest`;
}

/** Khoá ghi dấu "dữ liệu legacy đã di trú xong" (chỉ di trú đúng một lần). */
export function legacyMigratedKeyFor(baseKey: string): string {
  return `${baseKey}:legacy-migrated`;
}

export interface LegacyMigrationInput {
  /** Còn dữ liệu lưu theo khoá toàn cục cũ (trước bản lưu-theo-tài-khoản) không. */
  hasLegacyData: boolean;
  /** Đã từng di trú legacy rồi chưa (dấu ở legacyMigratedKeyFor). */
  alreadyMigrated: boolean;
  /** Tài khoản đang đăng nhập; null = đang là khách. */
  userId: string | null;
  /** Bucket riêng của tài khoản đó đã có dữ liệu chưa. */
  userBucketExists: boolean;
}

export type LegacyMigrationAction =
  /** Gán bản legacy cho tài khoản này: chép sang bucket của họ, đánh dấu, xoá khoá cũ. */
  | 'assign'
  /** Bucket của tài khoản đã có dữ liệu riêng -> không ghi đè; chỉ đánh dấu + dọn khoá cũ. */
  | 'discard'
  /** Chưa ai đăng nhập -> giữ nguyên legacy, chờ lần đăng nhập đầu tiên. */
  | 'wait'
  /** Không có gì để làm (không còn legacy, hoặc đã di trú rồi). */
  | 'none';

/**
 * Quyết định di trú dữ liệu legacy (lưu toàn cục) sang mô hình bucket:
 * chỉ chạy MỘT lần, cho tài khoản đầu tiên đăng nhập sau khi cập nhật —
 * đó chính là chủ máy hiện tại nên không mất dữ liệu của anh. Khách thì
 * không bao giờ được gán legacy.
 */
export function decideLegacyMigration(input: LegacyMigrationInput): LegacyMigrationAction {
  if (!input.hasLegacyData || input.alreadyMigrated) return 'none';
  if (!normalizeUserId(input.userId)) return 'wait';
  return input.userBucketExists ? 'discard' : 'assign';
}

// ------------------------------------------- riêng tư danh sách người chơi
// Chốt 2026-12-21: roster là dữ liệu RIÊNG của từng tài khoản (cột
// owner_id phía server), KHÔNG phải dữ liệu chung. Khách chưa đăng nhập
// và tài khoản khác không được kéo/hiển thị roster của chủ. Bài rao +
// tin tuyển vẫn công khai như cũ. Phần quyết định thuần ở đây để test
// được; sync.ts/store.tsx thi hành.

export type RosterSyncDecision = 'sync' | 'skip-guest' | 'skip-mismatch';

/**
 * Chỉ đồng bộ roster khi bucket đang hiển thị và phiên đăng nhập là
 * CÙNG một tài khoản. Khách (bucket hoặc phiên trống) -> không kéo,
 * không đẩy. Bucket của người này mà phiên của người kia (đang đổi tài
 * khoản dở) -> bỏ qua vòng này, vòng sau khi bucket nạp xong sẽ chạy.
 */
export function rosterSyncDecision(
  bucketUserId: string | null | undefined,
  sessionUserId: string | null | undefined,
): RosterSyncDecision {
  const bucket = normalizeUserId(bucketUserId);
  const session = normalizeUserId(sessionUserId);
  if (!bucket || !session) return 'skip-guest';
  return bucket === session ? 'sync' : 'skip-mismatch';
}

/**
 * Lọc dòng roster server trả về: chỉ giữ dòng của đúng chủ. Dòng thiếu
 * owner_id (bảng cũ chưa chạy SQL) hoặc của người khác đều bị loại —
 * thà không hợp nhất còn hơn hiện tên thật của nhóm khác.
 */
export function filterRosterRowsForOwner<T extends { owner_id?: string | null }>(
  rows: readonly T[],
  ownerId: string | null | undefined,
): T[] {
  const owner = normalizeUserId(ownerId);
  if (!owner) return [];
  return rows.filter((r) => normalizeUserId(r.owner_id) === owner);
}

/**
 * Dọn bucket khách khi đăng xuất: bỏ những người chơi có id trùng với
 * roster của tài khoản vừa đăng xuất (bản sao bị kéo về bucket khách ở
 * các bản cũ), kèm khách đi kèm của họ. Người khách tự tạo (id khác)
 * giữ nguyên. Không còn host nào -> dùng danh sách mẫu trung tính.
 */
export function cleanGuestRoster(
  guestPlayers: readonly Player[],
  signedInPlayerIds: readonly string[],
  neutralSeed: readonly Player[],
): Player[] {
  const signedIn = new Set(signedInPlayerIds);
  if (signedIn.size === 0) return [...guestPlayers];
  const kept = guestPlayers.filter(
    (p) => !signedIn.has(p.id) && !(p.guestOfId && signedIn.has(p.guestOfId)),
  );
  const hostIds = new Set(kept.filter((p) => !p.guestOfId).map((p) => p.id));
  const cleaned = kept.filter((p) => !p.guestOfId || hostIds.has(p.guestOfId));
  return hostIds.size > 0 ? cleaned : [...neutralSeed];
}

// ------------------------------------------------- báo cáo / chặn (UGC)
// Apple guideline 1.2: app có nội dung người dùng đăng (tin rao pass đồ,
// tin tuyển vãng lai) phải có cơ chế báo cáo nội dung xấu + chặn người
// đăng. Phần quyết định thuần nằm ở đây để test được; UI ở
// src/moderation.tsx, ghi báo cáo lên bảng `reports` phía Supabase.

/** Một người đăng đã bị chặn trên máy này (lưu local, không đồng bộ). */
export interface BlockedAuthor {
  /** Khoá nhận diện: "uid:<ownerId>" hoặc "name:<tên chuẩn hoá>" cho tin cũ. */
  key: string;
  /** Tên hiển thị để người dùng biết mình đã chặn ai và bỏ chặn được. */
  label: string;
}

/**
 * Khoá nhận diện người đăng để chặn: ưu tiên ownerId (chính xác theo tài
 * khoản); tin cũ chưa có ownerId thì tạm theo tên người đăng chuẩn hoá
 * (bỏ khoảng trắng thừa, không phân biệt hoa thường). Không có cả hai
 * thì trả '' — không chặn được, chỉ báo cáo được.
 */
export function authorKey(ownerId: string | null | undefined, authorName: string): string {
  const uid = normalizeUserId(ownerId);
  if (uid) return `uid:${uid}`;
  const name = (authorName ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  return name ? `name:${name}` : '';
}

/** Người đăng này có đang bị chặn trên máy này không. */
export function isBlockedAuthor(
  blocked: readonly BlockedAuthor[] | undefined,
  ownerId: string | null | undefined,
  authorName: string,
): boolean {
  const key = authorKey(ownerId, authorName);
  if (!key) return false;
  return (blocked ?? []).some((b) => b.key === key);
}

/** Thêm một người vào danh sách chặn (không trùng khoá). */
export function addBlockedAuthor(
  blocked: readonly BlockedAuthor[] | undefined,
  ownerId: string | null | undefined,
  authorName: string,
): BlockedAuthor[] {
  const key = authorKey(ownerId, authorName);
  const list = [...(blocked ?? [])];
  if (!key || list.some((b) => b.key === key)) return list;
  list.push({ key, label: (authorName ?? '').trim() || 'Người đăng' });
  return list;
}

/** Bỏ chặn theo khoá. */
export function removeBlockedAuthor(
  blocked: readonly BlockedAuthor[] | undefined,
  key: string,
): BlockedAuthor[] {
  return (blocked ?? []).filter((b) => b.key !== key);
}

// ------------------------------------------------------------- hộp thoại

/**
 * Gộp tiêu đề + nội dung thành MỘT chuỗi cho hộp thoại của trình duyệt
 * (window.confirm / window.alert chỉ nhận đúng 1 chuỗi). Tiêu đề đứng
 * trước, cách nội dung một dòng trống; không có nội dung thì chỉ tiêu đề.
 * Phần chọn cơ chế theo nền tảng nằm ở showMessage/confirmAction (ui.tsx).
 */
export function dialogText(title: string, message?: string): string {
  return message ? `${title}\n\n${message}` : title;
}
