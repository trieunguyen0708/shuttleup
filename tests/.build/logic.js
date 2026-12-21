"use strict";
// Pure logic for Xếp Trận Cầu Lông — no React Native imports, unit-testable in node.
Object.defineProperty(exports, "__esModule", { value: true });
exports.PRICE_BANDS = exports.CALC_INITIAL = exports.MAX_SKILL_GAP = exports.MAX_PARTY_SIZE = exports.MAX_LISTING_IMAGES = exports.FEMALE_K = exports.MALE_K = exports.SKILL_VALUE = exports.SKILLS = void 0;
exports.isAdminEmail = isAdminEmail;
exports.normalizeSkills = normalizeSkills;
exports.readableTextOn = readableTextOn;
exports.formatSkills = formatSkills;
exports.serializeSkills = serializeSkills;
exports.normalizeSkill = normalizeSkill;
exports.convertLegacyTbMinus = convertLegacyTbMinus;
exports.convertTbyPlus = convertTbyPlus;
exports.normalizePlayerSkills = normalizePlayerSkills;
exports.slotWeight = slotWeight;
exports.uid = uid;
exports.isRemoteImageUri = isRemoteImageUri;
exports.listingImagePath = listingImagePath;
exports.recruitQrImagePath = recruitQrImagePath;
exports.listingImagePathFromUrl = listingImagePathFromUrl;
exports.normalizeListingImages = normalizeListingImages;
exports.remoteListingImages = remoteListingImages;
exports.nameKey = nameKey;
exports.cleanName = cleanName;
exports.foldText = foldText;
exports.guestName = guestName;
exports.guestsOf = guestsOf;
exports.hostsOf = hostsOf;
exports.setPartySize = setPartySize;
exports.setHostGender = setHostGender;
exports.setHostSkill = setHostSkill;
exports.setGuestGender = setGuestGender;
exports.setGuestSkill = setGuestSkill;
exports.removeGuest = removeGuest;
exports.applyGendersByName = applyGendersByName;
exports.renamePlayer = renamePlayer;
exports.addHost = addHost;
exports.carryOverRoster = carryOverRoster;
exports.busyPlayerIds = busyPlayerIds;
exports.pairKey = pairKey;
exports.generateLineup = generateLineup;
exports.validateManualLineup = validateManualLineup;
exports.recordPairs = recordPairs;
exports.slotsOf = slotsOf;
exports.computeFixedOverage = computeFixedOverage;
exports.computeExpenseShares = computeExpenseShares;
exports.applyGenderAmounts = applyGenderAmounts;
exports.computeMoneyTotals = computeMoneyTotals;
exports.recruitStatus = recruitStatus;
exports.isRecruitOpen = isRecruitOpen;
exports.sortRecruitPosts = sortRecruitPosts;
exports.formatGrouped = formatGrouped;
exports.formatMoney = formatMoney;
exports.fmtDate = fmtDate;
exports.todayISO = todayISO;
exports.addDaysISO = addDaysISO;
exports.daysUntil = daysUntil;
exports.relativeDayLabel = relativeDayLabel;
exports.weekdayVi = weekdayVi;
exports.parseTimeHHmm = parseTimeHHmm;
exports.parseDMY = parseDMY;
exports.calcDisplay = calcDisplay;
exports.calcPress = calcPress;
exports.calcResult = calcResult;
exports.courtMatchesSearch = courtMatchesSearch;
exports.courtArea = courtArea;
exports.courtAreas = courtAreas;
exports.courtPriceRange = courtPriceRange;
exports.courtMatchesPriceBand = courtMatchesPriceBand;
exports.filterCourts = filterCourts;
exports.featuredFirst = featuredFirst;
exports.normalizeUserId = normalizeUserId;
exports.bucketKeyFor = bucketKeyFor;
exports.legacyMigratedKeyFor = legacyMigratedKeyFor;
exports.decideLegacyMigration = decideLegacyMigration;
exports.rosterSyncDecision = rosterSyncDecision;
exports.filterRosterRowsForOwner = filterRosterRowsForOwner;
exports.cleanGuestRoster = cleanGuestRoster;
exports.authorKey = authorKey;
exports.isBlockedAuthor = isBlockedAuthor;
exports.addBlockedAuthor = addBlockedAuthor;
exports.removeBlockedAuthor = removeBlockedAuthor;
exports.dialogText = dialogText;
exports.SKILLS = ['Y', 'TBY-', 'TBY', 'TB-', 'TB'];
exports.SKILL_VALUE = {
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
function isAdminEmail(email, adminEmail) {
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
function normalizeSkills(value) {
    const raw = Array.isArray(value)
        ? value
        : typeof value === 'string'
            ? value.split(',')
            : [value];
    const seen = new Set();
    for (const v of raw) {
        if (typeof v === 'string')
            seen.add(v.trim());
    }
    const out = exports.SKILLS.filter((s) => seen.has(s));
    return out.length > 0 ? out : ['TBY'];
}
/**
 * Chọn màu chữ dễ đọc trên một màu nền cho trước (hex #RRGGBB): nền TỐI
 * -> chữ trắng, nền SÁNG -> chữ đen xanh. Dùng cho chip trình độ khi
 * được chọn (nền = màu của mức) để mức nào cũng đọc rõ — trước đây TB-
 * nền xanh đen + chữ đen nên gần như không đọc được (anh góp ý
 * 2026-11-27). Ngưỡng độ sáng tương đối 0.18.
 */
function readableTextOn(bgHex) {
    const m = /^#?([0-9a-fA-F]{6})$/.exec(bgHex.trim());
    if (!m)
        return '#FFFFFF';
    const n = parseInt(m[1], 16);
    const lin = (c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    const lum = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
    return lum < 0.18 ? '#FFFFFF' : '#1A2B05';
}
/** Dạng hiển thị: "TBY, TB-" (theo thứ hạng, cách nhau dấu phẩy + space). */
function formatSkills(skills) {
    return normalizeSkills([...skills]).join(', ');
}
/** Dạng lưu trữ (cột skill trên Supabase): "TBY,TB-". */
function serializeSkills(skills) {
    return normalizeSkills([...skills]).join(',');
}
function normalizeSkill(value) {
    return exports.SKILLS.includes(value) ? value : 'TBY';
}
/**
 * One-time conversion for saves written by the 2026-11-21 morning build,
 * where 'TB-' meant the old 'TBY+' level: those players land on 'TBY'
 * (the level 'TBY+' itself was folded into on 2026-11-27). The store
 * runs this exactly once (gated by skillScaleV) so a 'TB-' the user
 * picks afterwards is never converted.
 */
function convertLegacyTbMinus(players) {
    const conv = (s) => (s === 'TB-' ? 'TBY' : s);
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
function convertTbyPlus(players) {
    const conv = (s) => (s === 'TBY+' ? 'TBY' : s);
    return players.map((p) => ({
        ...p,
        skill: conv(p.skill),
        guestSkills: (p.guestSkills ?? []).map(conv),
    }));
}
/** Apply normalizeSkill to every player's own skill + guest-skill memory. */
function normalizePlayerSkills(players) {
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
exports.MALE_K = 1;
exports.FEMALE_K = 1;
function slotWeight(gender) {
    return gender === 'male' ? exports.MALE_K : exports.FEMALE_K;
}
let uidCounter = 0;
function uid(prefix = 'id') {
    uidCounter += 1;
    return `${prefix}_${Date.now().toString(36)}_${uidCounter}_${Math.floor(Math.random() * 1e9).toString(36)}`;
}
/** Tối đa số ảnh tình trạng trên một bài rao bán / pass đồ. */
exports.MAX_LISTING_IMAGES = 4;
/** Ảnh đã tải lên server (link http/https) hay còn là file trên máy này. */
function isRemoteImageUri(uri) {
    return /^https?:\/\//i.test(uri);
}
/** Đường dẫn file ảnh trong kho Supabase Storage của một bài đăng. */
function listingImagePath(listingId, index) {
    return `${listingId}/${index}.jpg`;
}
/** Đường dẫn trong kho cho ảnh mã QR nhóm Zalo của một tin tuyển. */
function recruitQrImagePath(postId) {
    return `recruit-qr/${postId}.jpg`;
}
/** Lấy lại đường dẫn trong kho từ link ảnh công khai (để xoá file khi xoá bài). */
function listingImagePathFromUrl(url) {
    const marker = '/listing-images/';
    const idx = url.indexOf(marker);
    if (idx < 0)
        return null;
    return url.slice(idx + marker.length).split('?')[0] || null;
}
/**
 * Chuẩn hoá danh sách ảnh của bài đăng: chỉ giữ chuỗi hợp lệ, bỏ trùng,
 * cắt ở mức tối đa. Dùng khi nạp dữ liệu cũ (chưa có trường ảnh).
 */
function normalizeListingImages(value) {
    if (!Array.isArray(value))
        return [];
    const out = [];
    value.forEach((v) => {
        if (typeof v === 'string' && v.trim() && !out.includes(v))
            out.push(v);
    });
    return out.slice(0, exports.MAX_LISTING_IMAGES);
}
/** Chỉ giữ các ảnh đã có link server — ảnh local không bao giờ đẩy lên bảng listings. */
function remoteListingImages(images) {
    return images.filter(isRemoteImageUri);
}
/** Unicode-safe name key: NFC-normalised, trimmed, single-spaced, lowercased. */
function nameKey(name) {
    return name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}
function cleanName(name) {
    return name.normalize('NFC').trim().replace(/\s+/g, ' ');
}
/**
 * Fold text for loose matching: NFC-normalised, whitespace-collapsed,
 * lowercased AND diacritics stripped ("Thủ Dầu Một" -> "thu dau mot",
 * "Đ" -> "d"). Accepts NFC or NFD input alike.
 */
function foldText(s) {
    return nameKey(s)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd');
}
/** Display name of guest slot `slotIndex` (0-based) of a host. */
function guestName(hostName, slotIndex, partySize) {
    if (partySize >= 3)
        return `Bạn ${slotIndex + 1} của ${hostName}`;
    return `Bạn của ${hostName}`;
}
function guestsOf(players, hostId) {
    return players.filter((p) => p.guestOfId === hostId);
}
function hostsOf(players) {
    return players.filter((p) => p.guestOfId === null);
}
function makeGuest(host, slotIndex, gender, skill) {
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
exports.MAX_PARTY_SIZE = 5;
function setPartySize(players, hostId, newSize) {
    const size = Math.min(exports.MAX_PARTY_SIZE, Math.max(1, Math.floor(newSize)));
    const host = players.find((p) => p.id === hostId);
    if (!host || host.guestOfId !== null)
        return players;
    const wanted = size - 1;
    let result = players.map((p) => ({ ...p }));
    const newHost = result.find((p) => p.id === hostId);
    const memory = [...(newHost.guestGenders ?? [])];
    const skillMemory = [...(newHost.guestSkills ?? [])];
    let guests = result.filter((p) => p.guestOfId === hostId);
    // Adopt live guest skills into any memory slot that has none yet
    // (migration for saves written before per-guest skills existed).
    guests.forEach((g, i) => {
        if (skillMemory[i] === undefined)
            skillMemory[i] = g.skill;
    });
    if (guests.length > wanted) {
        const removeIds = new Set(guests.slice(wanted).map((g) => g.id));
        result = result.filter((p) => !removeIds.has(p.id));
        guests = guests.slice(0, wanted);
    }
    while (guests.length < wanted) {
        const slot = guests.length;
        if (memory[slot] === undefined)
            memory[slot] = newHost.gender;
        if (skillMemory[slot] === undefined)
            skillMemory[slot] = 'TBY';
        const g = makeGuest(newHost, slot, memory[slot], skillMemory[slot]);
        // Insert right after the host / previous guests to keep slot order stable.
        const hostIdx = result.findIndex((p) => p.id === hostId);
        result.splice(hostIdx + 1 + slot, 0, g);
        guests.push(g);
    }
    // Refresh guest display names (party size affects "Bạn 1 của X" numbering).
    // A guest's gender and skill are its OWN — never refreshed from the host.
    guests.forEach((g, i) => {
        const row = result.find((p) => p.id === g.id);
        row.name = guestName(newHost.name, i, size);
    });
    newHost.partySize = size;
    newHost.guestGenders = memory;
    newHost.guestSkills = skillMemory;
    return result;
}
/** Change a HOST's gender. Never touches any guest row or guest memory. */
function setHostGender(players, hostId, gender) {
    return players.map((p) => (p.id === hostId && p.guestOfId === null ? { ...p, gender } : p));
}
/** Change a HOST's skill. Never touches any guest row or guest memory. */
function setHostSkill(players, hostId, skill) {
    return players.map((p) => (p.id === hostId && p.guestOfId === null ? { ...p, skill } : p));
}
/** Change one GUEST slot's gender explicitly; also updates the host's memory. */
function setGuestGender(players, guestId, gender) {
    const guest = players.find((p) => p.id === guestId);
    if (!guest || guest.guestOfId === null)
        return players;
    const hostId = guest.guestOfId;
    const slotIndex = guestsOf(players, hostId).findIndex((g) => g.id === guestId);
    return players.map((p) => {
        if (p.id === guestId)
            return { ...p, gender };
        if (p.id === hostId) {
            const memory = [...(p.guestGenders ?? [])];
            if (slotIndex >= 0)
                memory[slotIndex] = gender;
            return { ...p, guestGenders: memory };
        }
        return p;
    });
}
/** Change one GUEST slot's skill explicitly; also updates the host's memory. */
function setGuestSkill(players, guestId, skill) {
    const guest = players.find((p) => p.id === guestId);
    if (!guest || guest.guestOfId === null)
        return players;
    const hostId = guest.guestOfId;
    const slotIndex = guestsOf(players, hostId).findIndex((g) => g.id === guestId);
    return players.map((p) => {
        if (p.id === guestId)
            return { ...p, skill };
        if (p.id === hostId) {
            const memory = [...(p.guestSkills ?? [])];
            if (slotIndex >= 0)
                memory[slotIndex] = skill;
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
function removeGuest(players, guestId) {
    const guest = players.find((p) => p.id === guestId);
    if (!guest || guest.guestOfId === null)
        return players;
    const hostId = guest.guestOfId;
    const slotIndex = guestsOf(players, hostId).findIndex((g) => g.id === guestId);
    const result = players.filter((p) => p.id !== guestId).map((p) => ({ ...p }));
    const host = result.find((p) => p.id === hostId);
    if (!host)
        return result;
    const memory = [...(host.guestGenders ?? [])];
    if (slotIndex >= 0 && slotIndex < memory.length)
        memory.splice(slotIndex, 1);
    host.guestGenders = memory;
    const skillMemory = [...(host.guestSkills ?? [])];
    if (slotIndex >= 0 && slotIndex < skillMemory.length)
        skillMemory.splice(slotIndex, 1);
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
function applyGendersByName(players, entries) {
    const strip = foldText;
    return players.map((p) => {
        if (p.guestOfId !== null)
            return p;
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
function renamePlayer(players, playerId, newName) {
    const cleaned = cleanName(newName);
    if (!cleaned)
        return players;
    const target = players.find((p) => p.id === playerId);
    if (!target)
        return players;
    const dup = players.some((p) => p.id !== playerId && nameKey(p.name) === nameKey(cleaned));
    if (dup)
        return players;
    let result = players.map((p) => (p.id === playerId ? { ...p, name: cleaned } : p));
    if (target.guestOfId === null) {
        const host = result.find((p) => p.id === playerId);
        guestsOf(result, playerId).forEach((g, i) => {
            result = result.map((p) => p.id === g.id ? { ...p, name: guestName(cleaned, i, host.partySize) } : p);
        });
    }
    return result;
}
/** Add a host; returns null when the (normalised) name already exists. */
function addHost(players, name, gender, skill = 'TBY') {
    const cleaned = cleanName(name);
    if (!cleaned)
        return null;
    if (players.some((p) => nameKey(p.name) === nameKey(cleaned)))
        return null;
    const host = {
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
function carryOverRoster(players) {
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
function busyPlayerIds(matches) {
    const s = new Set();
    matches.forEach((m) => [...m.teamA, ...m.teamB].forEach((id) => s.add(id)));
    return s;
}
function pairKey(a, b) {
    return a < b ? `${a}|${b}` : `${b}|${a}`;
}
function shuffle(arr, rng) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}
/**
 * In an auto-arranged match the strongest and weakest player may differ by
 * at most this many skill steps (scale: Y · TBY- · TBY · TB- · TB).
 */
exports.MAX_SKILL_GAP = 2;
function combinations(items, size) {
    const out = [];
    const pickedIdx = [];
    const walk = (start) => {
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
function fitsKind(four, kind) {
    if (kind === 'free')
        return true;
    const males = four.filter((p) => p.gender === 'male').length;
    if (kind === 'male')
        return males === 4;
    if (kind === 'female')
        return males === 0;
    return males === 2; // mixed doubles: 2 nam + 2 nữ, split 1+1 per team below
}
function fitsSkillWindow(four) {
    const values = four.map((p) => exports.SKILL_VALUE[p.skill]);
    return Math.max(...values) - Math.min(...values) <= exports.MAX_SKILL_GAP;
}
/**
 * Auto-arrange one court. Candidate foursomes must fit the requested match
 * kind (free / men's / women's / mixed doubles) and the MAX_SKILL_GAP
 * window; among them the winner minimises total games played
 * (fewest-games-first), then repeated partner pairings, then the team
 * skill difference. Returns null when no foursome fits.
 */
function generateLineup(players, matches, pairCounts, rng = Math.random, kind = 'free') {
    const busy = busyPlayerIds(matches);
    const available = players.filter((p) => p.active && !busy.has(p.id));
    if (available.length < 4)
        return null;
    const byId = new Map(players.map((p) => [p.id, p]));
    let best = null;
    let bestScore = null;
    for (const four of shuffle(combinations(available, 4), rng)) {
        if (!fitsKind(four, kind) || !fitsSkillWindow(four))
            continue;
        const sumGames = four.reduce((s, p) => s + p.games, 0);
        const splits = [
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
            if (kind === 'mixed' && ta.filter((p) => p.gender === 'male').length !== 1)
                continue;
            const teamA = ta.map((p) => p.id);
            const teamB = tb.map((p) => p.id);
            const repeats = (pairCounts[pairKey(teamA[0], teamA[1])] ?? 0) +
                (pairCounts[pairKey(teamB[0], teamB[1])] ?? 0);
            const skillDiff = Math.abs(teamA.reduce((s, id) => s + exports.SKILL_VALUE[byId.get(id).skill], 0) -
                teamB.reduce((s, id) => s + exports.SKILL_VALUE[byId.get(id).skill], 0));
            const score = [sumGames, repeats, skillDiff];
            if (!bestScore ||
                score[0] < bestScore[0] ||
                (score[0] === bestScore[0] && score[1] < bestScore[1]) ||
                (score[0] === bestScore[0] && score[1] === bestScore[1] && score[2] < bestScore[2])) {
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
function validateManualLineup(players, matches, court, ids) {
    if (ids.length !== 4)
        return 'Cần chọn đúng 4 người cho một sân.';
    if (new Set(ids).size !== 4)
        return '4 người phải khác nhau.';
    const byId = new Map(players.map((p) => [p.id, p]));
    const otherBusy = new Map();
    matches
        .filter((m) => m.court !== court)
        .forEach((m) => [...m.teamA, ...m.teamB].forEach((id) => otherBusy.set(id, m.court)));
    for (const id of ids) {
        const p = byId.get(id);
        if (!p)
            return 'Có người không còn trong danh sách hôm nay.';
        if (!p.active)
            return `${p.name} đang nghỉ, không xếp vào trận được.`;
        const busyCourt = otherBusy.get(id);
        if (busyCourt !== undefined) {
            return `${p.name} đang đánh ở sân ${busyCourt} — hãy kết thúc hoặc huỷ trận ở sân ${busyCourt} trước.`;
        }
    }
    return null;
}
/** Record finished-match partner pairings (for repeat minimisation). */
function recordPairs(pairCounts, match) {
    const next = { ...pairCounts };
    for (const team of [match.teamA, match.teamB]) {
        if (team.length === 2) {
            const k = pairKey(team[0], team[1]);
            next[k] = (next[k] ?? 0) + 1;
        }
    }
    return next;
}
/** Slots a representative pays for: own slot first, then guest slots in order. */
function slotsOf(players, repId) {
    const rep = players.find((p) => p.id === repId);
    if (!rep)
        return [];
    const slots = [{ playerId: rep.id, gender: rep.gender, isGuest: false }];
    guestsOf(players, repId).forEach((g) => slots.push({ playerId: g.id, gender: g.gender, isGuest: true }));
    return slots;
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
function resolveSlotFixed(expense, players) {
    const reps = hostsOf(players).filter((p) => !p.moneyExcluded && expense.participants[p.id]?.included);
    return reps.map((rep) => {
        const slots = slotsOf(players, rep.id);
        const useSlotFixed = slots.some((s) => expense.slotFixed?.[s.playerId] != null);
        const legacyFixed = expense.participants[rep.id]?.fixed ?? null;
        const wSum = slots.reduce((s, slot) => s + slotWeight(slot.gender), 0) || 1;
        return {
            rep,
            slots: slots.map((slot) => {
                let fixed = null;
                if (useSlotFixed)
                    fixed = expense.slotFixed?.[slot.playerId] ?? null;
                else if (legacyFixed !== null)
                    fixed = (legacyFixed * slotWeight(slot.gender)) / wSum;
                return { playerId: slot.playerId, gender: slot.gender, isGuest: slot.isGuest, fixed };
            }),
        };
    });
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
function computeFixedOverage(expense, players) {
    const resolved = resolveSlotFixed(expense, players);
    const fixedTotal = Math.round(resolved.reduce((s, r) => s + r.slots.reduce((x, sl) => x + (sl.fixed ?? 0), 0), 0));
    const overage = fixedTotal - expense.amount;
    if (overage <= 0)
        return null;
    return { fixedTotal, amount: expense.amount, overage };
}
function computeRawSlots(expense, players) {
    const resolved = resolveSlotFixed(expense, players);
    if (resolved.length === 0)
        return [];
    const fixedTotal = resolved.reduce((s, r) => s + r.slots.reduce((x, sl) => x + (sl.fixed ?? 0), 0), 0);
    const remainder = Math.max(0, expense.amount - fixedTotal);
    const openWeight = resolved.reduce((s, r) => s + r.slots.reduce((x, sl) => x + (sl.fixed === null ? slotWeight(sl.gender) : 0), 0), 0);
    const unit = openWeight > 0 ? remainder / openWeight : 0;
    const raw = resolved.map((r) => ({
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
            if (t > lt)
                largest = r;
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
function computeExpenseShares(expense, players) {
    return computeRawSlots(expense, players).map((r) => {
        const own = r.slots.length > 0 ? r.slots[0].amount : 0;
        let guestMale = 0;
        let guestFemale = 0;
        r.slots.slice(1).forEach((s) => {
            if (s.gender === 'male')
                guestMale += s.amount;
            else
                guestFemale += s.amount;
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
function applyGenderAmounts(expense, players, male, female) {
    const valid = (v) => v != null && Number.isFinite(v) && v >= 0 ? Math.round(v) : null;
    const maleAmount = valid(male);
    const femaleAmount = valid(female);
    if (maleAmount === null && femaleAmount === null)
        return expense;
    const raw = computeRawSlots(expense, players);
    if (raw.length === 0)
        return expense;
    const slotFixed = { ...(expense.slotFixed ?? {}) };
    const participants = { ...expense.participants };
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
function computeMoneyTotals(expenses, players) {
    const perRepExpense = {};
    const perRepTotal = {};
    const groups = {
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
    const ownAcc = new Map();
    const gmAcc = new Map();
    const gfAcc = new Map();
    expenses.forEach((exp) => {
        grandTotal += exp.amount;
        computeExpenseShares(exp, players).forEach((share) => {
            if (!perRepExpense[share.repId])
                perRepExpense[share.repId] = {};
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
            }
            else {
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
/**
 * A post is 'past' once its date is before today (whatever its closed
 * flag), 'closed' when the host marked it full, otherwise 'open'.
 */
function recruitStatus(post, today = todayISO()) {
    if (post.date < today)
        return 'past';
    return post.closed ? 'closed' : 'open';
}
/** True when the post can still take players: not closed, not past. */
function isRecruitOpen(post, today = todayISO()) {
    return recruitStatus(post, today) === 'open';
}
/**
 * Display order for the recruit board: open posts first (soonest session
 * first), then closed-but-upcoming, then past ones — each group ordered by
 * date + start time ascending; newest post first when everything else
 * ties. Returns a new array; the input is not mutated.
 */
function sortRecruitPosts(posts, today = todayISO()) {
    const rank = (p) => {
        const s = recruitStatus(p, today);
        return s === 'open' ? 0 : s === 'closed' ? 1 : 2;
    };
    return [...posts].sort((a, b) => rank(a) - rank(b) ||
        a.date.localeCompare(b.date) ||
        a.startTime.localeCompare(b.startTime) ||
        b.createdAt.localeCompare(a.createdAt));
}
// ---------------------------------------------------------------------------
// Formatting & dates
// ---------------------------------------------------------------------------
/** Group thousands with '.', vi-VN style. Input is rounded to whole đồng. */
function formatGrouped(n) {
    const v = Math.round(n);
    const sign = v < 0 ? '-' : '';
    const digits = Math.abs(v).toString();
    return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
function formatMoney(n) {
    return `${formatGrouped(n)}đ`;
}
/** 'yyyy-mm-dd' -> 'dd/mm/yyyy' */
function fmtDate(iso) {
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
}
function todayISO(now = new Date()) {
    const y = now.getFullYear();
    const m = `${now.getMonth() + 1}`.padStart(2, '0');
    const d = `${now.getDate()}`.padStart(2, '0');
    return `${y}-${m}-${d}`;
}
function addDaysISO(iso, days) {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d + days);
    return todayISO(dt);
}
/** Whole days from today until the given ISO date (negative = past). */
function daysUntil(iso, today = todayISO()) {
    const a = new Date(`${today}T00:00:00`).getTime();
    const b = new Date(`${iso}T00:00:00`).getTime();
    return Math.round((b - a) / 86400000);
}
function relativeDayLabel(iso, today = todayISO()) {
    const diff = daysUntil(iso, today);
    if (diff === 0)
        return 'hôm nay';
    if (diff === 1)
        return 'ngày mai';
    if (diff > 1)
        return `còn ${diff} ngày`;
    if (diff === -1)
        return 'hôm qua';
    return `đã qua ${-diff} ngày`;
}
const WEEKDAYS_VI = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
/** Vietnamese weekday name of an ISO date ('yyyy-mm-dd'), e.g. 'Thứ 6'. */
function weekdayVi(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return WEEKDAYS_VI[new Date(y, m - 1, d).getDay()];
}
/** 'H:mm' / 'HH:mm' typed by the user -> normalised 'HH:mm', or null when invalid. */
function parseTimeHHmm(text) {
    const m = text.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m)
        return null;
    const h = Number(m[1]);
    const mi = Number(m[2]);
    if (h > 23 || mi > 59)
        return null;
    return `${`${h}`.padStart(2, '0')}:${m[2]}`;
}
/** 'dd/mm/yyyy' typed by the user -> 'yyyy-mm-dd', or null when invalid. */
function parseDMY(text) {
    const m = text.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!m)
        return null;
    const d = Number(m[1]);
    const mo = Number(m[2]);
    const y = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31)
        return null;
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d)
        return null;
    return `${y}-${`${mo}`.padStart(2, '0')}-${`${d}`.padStart(2, '0')}`;
}
exports.CALC_INITIAL = {
    expr: '',
    acc: null,
    op: null,
    current: '0',
    waiting: false,
    error: false,
};
function applyOp(a, b, op) {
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
const OP_SYMBOL = { '+': '+', '-': '−', '*': '×', '/': '÷' };
function calcDisplay(state) {
    if (state.error)
        return 'Lỗi';
    return formatGrouped(Number(state.current) || 0);
}
function calcPress(state, key) {
    if (state.error) {
        return key === 'C' ? { ...exports.CALC_INITIAL } : state;
    }
    if (/^[0-9]$/.test(key)) {
        if (state.waiting) {
            return { ...state, current: key, waiting: false };
        }
        const next = state.current === '0' ? key : state.current + key;
        if (next.replace('-', '').length > 12)
            return state;
        return { ...state, current: next };
    }
    if (key === 'back') {
        if (state.waiting)
            return state;
        const next = state.current.length > 1 ? state.current.slice(0, -1) : '0';
        return { ...state, current: next };
    }
    if (key === 'C')
        return { ...exports.CALC_INITIAL };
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
        const result = applyOp(state.acc, value, state.op);
        if (result === null)
            return { ...state, error: true };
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
        if (state.acc === null || state.op === null)
            return state;
        const value = Number(state.current) || 0;
        const result = applyOp(state.acc, value, state.op);
        if (result === null)
            return { ...state, error: true };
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
function calcResult(state) {
    if (state.error)
        return null;
    const v = Number(state.current);
    return Number.isFinite(v) ? Math.round(v) : null;
}
/** Free-text search: folded (diacritic-free) substring of name or address. */
function courtMatchesSearch(court, query) {
    const q = foldText(query);
    if (!q)
        return true;
    return foldText(court.name).includes(q) || foldText(court.address).includes(q);
}
/**
 * Area (khu vực) of a court. The explicit `district` field wins; otherwise
 * the ward segment of the address is used — "Phường X" in new-format
 * addresses ("…, Phường X, TP. Hồ Chí Minh"), or the segment just before
 * the city/province in old-format ones ("…, Hiệp Thành, Thủ Dầu Một,
 * Bình Dương" -> "Thủ Dầu Một"). '' when nothing can be derived.
 */
function courtArea(court) {
    const district = (court.district ?? '').trim();
    if (district)
        return district;
    const address = court.address ?? '';
    const ward = address.match(/Phường\s+([^,]+)/i);
    if (ward)
        return ward[1].trim();
    const parts = address
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
    if (parts.length >= 3)
        return parts[parts.length - 2];
    return '';
}
/** Distinct areas present in a court list, in first-appearance order. */
function courtAreas(courts) {
    const seen = new Set();
    courts.forEach((c) => {
        const a = courtArea(c);
        if (a)
            seen.add(a);
    });
    return [...seen];
}
/**
 * Price range (đồng/giờ) of a court: the numeric pricePerHour when set,
 * otherwise every plausible amount in the free-text priceNote ("60.000–
 * 80.000đ/giờ" -> 60000..80000; "Sáng 60.000 … tối 80.000" -> 60000..80000).
 * null when no price is known.
 */
function courtPriceRange(court) {
    if (court.pricePerHour != null && court.pricePerHour > 0) {
        return { min: court.pricePerHour, max: court.pricePerHour };
    }
    const nums = ((court.priceNote ?? '').match(/\d{1,3}(?:\.\d{3})+|\d+/g) ?? [])
        .map((t) => Number(t.replace(/\./g, '')))
        .filter((n) => Number.isFinite(n) && n >= 1000);
    if (nums.length === 0)
        return null;
    return { min: Math.min(...nums), max: Math.max(...nums) };
}
exports.PRICE_BANDS = [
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
function courtMatchesPriceBand(court, band) {
    if (band === 'all')
        return true;
    const range = courtPriceRange(court);
    if (range === null)
        return false;
    switch (band) {
        case 'le60':
            return range.min <= 60000;
        case 'mid':
            return range.min <= 80000 && range.max >= 60000;
        case 'gt80':
            return range.max > 80000;
    }
}
/** Combined discovery filter; preserves the input order. */
function filterCourts(courts, filter) {
    return courts.filter((c) => courtMatchesSearch(c, filter.query) &&
        (filter.area === '' || filter.area === 'Tất cả' || courtArea(c) === filter.area) &&
        courtMatchesPriceBand(c, filter.priceBand));
}
/**
 * Paid-placement ordering (built 2026-11-21 at the user's request; the
 * slots are sold only once the user base grows): entries flagged
 * `featured` float to the top keeping their relative order, everything
 * else keeps its order too (stable partition). Apply AFTER filtering /
 * rating sorts — a featured entry still has to pass the active filter.
 */
function featuredFirst(items) {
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
function normalizeUserId(raw) {
    if (typeof raw !== 'string')
        return null;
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
function bucketKeyFor(baseKey, userId) {
    const id = normalizeUserId(userId);
    return id ? `${baseKey}:user:${id}` : `${baseKey}:guest`;
}
/** Khoá ghi dấu "dữ liệu legacy đã di trú xong" (chỉ di trú đúng một lần). */
function legacyMigratedKeyFor(baseKey) {
    return `${baseKey}:legacy-migrated`;
}
/**
 * Quyết định di trú dữ liệu legacy (lưu toàn cục) sang mô hình bucket:
 * chỉ chạy MỘT lần, cho tài khoản đầu tiên đăng nhập sau khi cập nhật —
 * đó chính là chủ máy hiện tại nên không mất dữ liệu của anh. Khách thì
 * không bao giờ được gán legacy.
 */
function decideLegacyMigration(input) {
    if (!input.hasLegacyData || input.alreadyMigrated)
        return 'none';
    if (!normalizeUserId(input.userId))
        return 'wait';
    return input.userBucketExists ? 'discard' : 'assign';
}
/**
 * Chỉ đồng bộ roster khi bucket đang hiển thị và phiên đăng nhập là
 * CÙNG một tài khoản. Khách (bucket hoặc phiên trống) -> không kéo,
 * không đẩy. Bucket của người này mà phiên của người kia (đang đổi tài
 * khoản dở) -> bỏ qua vòng này, vòng sau khi bucket nạp xong sẽ chạy.
 */
function rosterSyncDecision(bucketUserId, sessionUserId) {
    const bucket = normalizeUserId(bucketUserId);
    const session = normalizeUserId(sessionUserId);
    if (!bucket || !session)
        return 'skip-guest';
    return bucket === session ? 'sync' : 'skip-mismatch';
}
/**
 * Lọc dòng roster server trả về: chỉ giữ dòng của đúng chủ. Dòng thiếu
 * owner_id (bảng cũ chưa chạy SQL) hoặc của người khác đều bị loại —
 * thà không hợp nhất còn hơn hiện tên thật của nhóm khác.
 */
function filterRosterRowsForOwner(rows, ownerId) {
    const owner = normalizeUserId(ownerId);
    if (!owner)
        return [];
    return rows.filter((r) => normalizeUserId(r.owner_id) === owner);
}
/**
 * Dọn bucket khách khi đăng xuất: bỏ những người chơi có id trùng với
 * roster của tài khoản vừa đăng xuất (bản sao bị kéo về bucket khách ở
 * các bản cũ), kèm khách đi kèm của họ. Người khách tự tạo (id khác)
 * giữ nguyên. Không còn host nào -> dùng danh sách mẫu trung tính.
 */
function cleanGuestRoster(guestPlayers, signedInPlayerIds, neutralSeed) {
    const signedIn = new Set(signedInPlayerIds);
    if (signedIn.size === 0)
        return [...guestPlayers];
    const kept = guestPlayers.filter((p) => !signedIn.has(p.id) && !(p.guestOfId && signedIn.has(p.guestOfId)));
    const hostIds = new Set(kept.filter((p) => !p.guestOfId).map((p) => p.id));
    const cleaned = kept.filter((p) => !p.guestOfId || hostIds.has(p.guestOfId));
    return hostIds.size > 0 ? cleaned : [...neutralSeed];
}
/**
 * Khoá nhận diện người đăng để chặn: ưu tiên ownerId (chính xác theo tài
 * khoản); tin cũ chưa có ownerId thì tạm theo tên người đăng chuẩn hoá
 * (bỏ khoảng trắng thừa, không phân biệt hoa thường). Không có cả hai
 * thì trả '' — không chặn được, chỉ báo cáo được.
 */
function authorKey(ownerId, authorName) {
    const uid = normalizeUserId(ownerId);
    if (uid)
        return `uid:${uid}`;
    const name = (authorName ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
    return name ? `name:${name}` : '';
}
/** Người đăng này có đang bị chặn trên máy này không. */
function isBlockedAuthor(blocked, ownerId, authorName) {
    const key = authorKey(ownerId, authorName);
    if (!key)
        return false;
    return (blocked ?? []).some((b) => b.key === key);
}
/** Thêm một người vào danh sách chặn (không trùng khoá). */
function addBlockedAuthor(blocked, ownerId, authorName) {
    const key = authorKey(ownerId, authorName);
    const list = [...(blocked ?? [])];
    if (!key || list.some((b) => b.key === key))
        return list;
    list.push({ key, label: (authorName ?? '').trim() || 'Người đăng' });
    return list;
}
/** Bỏ chặn theo khoá. */
function removeBlockedAuthor(blocked, key) {
    return (blocked ?? []).filter((b) => b.key !== key);
}
// ------------------------------------------------------------- hộp thoại
/**
 * Gộp tiêu đề + nội dung thành MỘT chuỗi cho hộp thoại của trình duyệt
 * (window.confirm / window.alert chỉ nhận đúng 1 chuỗi). Tiêu đề đứng
 * trước, cách nội dung một dòng trống; không có nội dung thì chỉ tiêu đề.
 * Phần chọn cơ chế theo nền tảng nằm ở showMessage/confirmAction (ui.tsx).
 */
function dialogText(title, message) {
    return message ? `${title}\n\n${message}` : title;
}
