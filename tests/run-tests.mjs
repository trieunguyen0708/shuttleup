// Logic tests for Xếp Trận Cầu Lông (Expo port).
// Compiles src/logic.ts + src/seed.ts with the project TypeScript, then asserts.
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const buildDir = path.join(here, '.build');
fs.rmSync(buildDir, { recursive: true, force: true });
execSync(
  `npx tsc --ignoreConfig src/logic.ts src/seed.ts src/shops.ts src/training.ts src/geo.ts --outDir tests/.build --module commonjs --target es2020 --skipLibCheck --esModuleInterop`,
  { cwd: root, stdio: 'inherit' },
);
const require = createRequire(import.meta.url);
const L = require(path.join(buildDir, 'logic.js'));
const S = require(path.join(buildDir, 'seed.js'));
const H = require(path.join(buildDir, 'shops.js'));
const T = require(path.join(buildDir, 'training.js'));
const G = require(path.join(buildDir, 'geo.js'));

let passed = 0;
let failed = 0;
function check(name, cond) {
  if (cond) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    console.log(`  ✗ FAIL: ${name}`);
  }
}
function eq(name, a, b) {
  check(`${name} (=${JSON.stringify(b)})`, JSON.stringify(a) === JSON.stringify(b));
}

// ---------------------------------------------------------------- seed roster
console.log('Seed roster');
const roster = S.seedRoster();
const hosts = L.hostsOf(roster);
eq('8 hosts', hosts.length, 8);
eq('12 total players (8 hosts + 4 guests)', roster.length, 12);
const player8 = hosts.find((h) => h.name === 'Người chơi 8');
eq('Người chơi 8 is female', player8.gender, 'female');
eq('Người chơi 8 skill Y', player8.skill, 'Y');
const player3 = hosts.find((h) => h.name === 'Người chơi 3');
const tnGuests = L.guestsOf(roster, player3.id);
eq('Người chơi 3 has 1 guest', tnGuests.length, 1);
eq("Người chơi 3's guest is female", tnGuests[0].gender, 'female');
eq("Người chơi 3's guest label", tnGuests[0].name, 'Bạn của Người chơi 3');
check(
  'all 4 seeded guests are female',
  roster.filter((p) => p.guestOfId !== null).every((g) => g.gender === 'female'),
);
const player1 = hosts.find((h) => h.name === 'Người chơi 1');
eq('Người chơi 1 skill TBY-', player1.skill, 'TBY-');
eq('Người chơi 1 partySize 2', player1.partySize, 2);
check(
  'seed roster contains no real group names',
  !hosts.some((h) => ['Triệu', 'Thuận', 'Thanh Nam', 'Huyền', 'Thái', 'Quang Tâm', 'Quang', 'Tâm'].includes(h.name)),
);
eq('seed host names are neutral samples', hosts.map((h) => h.name), [
  'Người chơi 1', 'Người chơi 2', 'Người chơi 3', 'Người chơi 4',
  'Người chơi 5', 'Người chơi 6', 'Người chơi 7', 'Người chơi 8',
]);

// ------------------------------------------------------- guest gender integrity
console.log('Guest gender integrity');
let ps = S.seedRoster();
const tn = () => ps.find((p) => p.name === 'Người chơi 3');
const tnGuest = () => ps.find((p) => p.guestOfId === tn().id);

// 1) Host gender flip never touches the guest
ps = L.setHostGender(ps, tn().id, 'female');
eq('guest stays female after host -> female', tnGuest().gender, 'female');
ps = L.setHostGender(ps, tn().id, 'male');
eq('guest stays female after host -> male', tnGuest().gender, 'female');

// 2) Shrink x2 -> x1 then regrow: guest returns with remembered gender,
//    even if the host's gender changed while the slot was gone.
ps = L.setPartySize(ps, tn().id, 1);
eq('guest removed at x1', L.guestsOf(ps, tn().id).length, 0);
ps = L.setHostGender(ps, tn().id, 'female');
ps = L.setPartySize(ps, tn().id, 2);
eq('regrown guest is female (remembered, not host gender)', tnGuest().gender, 'female');
ps = L.setHostGender(ps, tn().id, 'male');

// 3) Brand-new slots default to host gender at creation only; explicit guest
//    gender is remembered per slot.
let qs = L.addHost([], 'Chủ A', 'male').players;
const q = () => qs.find((p) => p.name === 'Chủ A');
qs = L.setPartySize(qs, q().id, 3);
let qGuests = L.guestsOf(qs, q().id);
eq('x3 creates 2 guests', qGuests.length, 2);
eq('new guests default to host gender (male)', qGuests.map((g) => g.gender), ['male', 'male']);
eq('x3 guest labels', qGuests.map((g) => g.name), ['Bạn 1 của Chủ A', 'Bạn 2 của Chủ A']);
qs = L.setGuestGender(qs, qGuests[1].id, 'female');
qs = L.setPartySize(qs, q().id, 2); // removes slot 2
qs = L.setPartySize(qs, q().id, 3); // regrows slot 2
qGuests = L.guestsOf(qs, q().id);
eq('slot 1 keeps male', qGuests[0].gender, 'male');
eq('slot 2 returns female (remembered)', qGuests[1].gender, 'female');

// 4) Carry-over preserves every guest gender and resets games
let cs = S.seedRoster();
cs = cs.map((p) => ({ ...p, games: 3 }));
const carried = L.carryOverRoster(cs);
check(
  'carry-over: all guests stay female',
  carried.filter((p) => p.guestOfId !== null).every((g) => g.gender === 'female'),
);
check('carry-over: games reset to 0', carried.every((p) => p.games === 0));

// 5) applyGendersByName never touches guest rows
let as = S.seedRoster();
as = L.applyGendersByName(as, [
  { name: 'Bạn của Người chơi 3', gender: 'male' },
  { name: 'Người chơi 3', gender: 'male' },
]);
const asGuest = as.find((p) => p.guestOfId !== null && p.name === 'Bạn của Người chơi 3');
eq('guest named in apply-list stays female', asGuest.gender, 'female');

// 6) Rename host: guest labels follow, genders untouched
let rs = S.seedRoster();
const rsTn = rs.find((p) => p.name === 'Người chơi 3');
rs = L.renamePlayer(rs, rsTn.id, 'Người chơi 3 Mới');
const rsGuest = rs.find((p) => p.guestOfId === rsTn.id);
eq('guest label follows host rename', rsGuest.name, 'Bạn của Người chơi 3 Mới');
eq('guest gender untouched by rename', rsGuest.gender, 'female');

// 7) Unicode-normalised duplicate detection (NFD input of an existing name)
const nfd = 'Người chơi 1'.normalize('NFD');
eq('addHost rejects NFD duplicate', L.addHost(S.seedRoster(), nfd, 'male'), null);
check('addHost accepts a genuinely new name', L.addHost(S.seedRoster(), 'Người Mới', 'female') !== null);

// ------------------------------------------------- guest skill independence
console.log('Guest skill independence');
let ks = S.seedRoster();
const kTn = () => ks.find((p) => p.name === 'Người chơi 3');
const kTnGuest = () => ks.find((p) => p.guestOfId === kTn().id);
const kTrieu = () => ks.find((p) => p.name === 'Người chơi 1');
const kTrieuGuest = () => ks.find((p) => p.guestOfId === kTrieu().id);

// 1) A guest does NOT inherit the host's skill: Người chơi 1 is TBY-, their guest
//    starts at the new-player default TBY.
eq("seeded guest does not inherit host skill (Người chơi 1 TBY- -> guest TBY)", kTrieuGuest().skill, 'TBY');

// 2) Changing a HOST's skill never touches any guest
ks = L.setHostSkill(ks, kTn().id, 'TB');
eq('host skill updated', kTn().skill, 'TB');
eq('guest skill untouched by host skill change', kTnGuest().skill, 'TBY');
ks = L.setHostSkill(ks, kTrieu().id, 'Y');
eq("other host's guest also untouched", kTrieuGuest().skill, 'TBY');

// 3) Setting one guest's skill changes only that guest
ks = L.setGuestSkill(ks, kTnGuest().id, 'Y');
eq('guest skill set explicitly', kTnGuest().skill, 'Y');
eq('host skill untouched by guest skill change', kTn().skill, 'TB');
eq("other guest untouched by guest skill change", kTrieuGuest().skill, 'TBY');

// 4) A brand-new guest defaults to TBY, never a copy of the host's skill
let ns = L.addHost([], 'Chủ Mạnh', 'male', 'TB').players;
const nHost = () => ns.find((p) => p.name === 'Chủ Mạnh');
ns = L.setPartySize(ns, nHost().id, 2);
const nGuest = () => ns.find((p) => p.guestOfId === nHost().id);
eq('new guest of a TB host defaults to TBY (not copied)', nGuest().skill, 'TBY');

// 5) Per-slot skills survive shrink/regrow — even if the host's skill
//    changes while a slot is gone, the slot returns with its OWN skill.
let ws = L.addHost([], 'Chủ A', 'male', 'TBY').players;
const w = () => ws.find((p) => p.name === 'Chủ A');
ws = L.setPartySize(ws, w().id, 3);
let wGuests = L.guestsOf(ws, w().id);
ws = L.setGuestSkill(ws, wGuests[0].id, 'Y');
ws = L.setGuestSkill(ws, wGuests[1].id, 'TB');
ws = L.setPartySize(ws, w().id, 2); // removes slot 2
ws = L.setHostSkill(ws, w().id, 'TB-'); // host improves while slot 2 is gone
ws = L.setPartySize(ws, w().id, 3); // regrows slot 2
wGuests = L.guestsOf(ws, w().id);
eq('slot 1 keeps its own skill Y', wGuests[0].skill, 'Y');
eq('slot 2 returns with remembered skill TB (not host skill)', wGuests[1].skill, 'TB');

// 6) removeGuest forgets that slot's skill; the remaining slot keeps its own
ws = L.removeGuest(ws, wGuests[0].id);
const wAfter = L.guestsOf(ws, w().id);
eq('one guest remains after removeGuest', wAfter.length, 1);
eq('remaining guest keeps its own skill TB', wAfter[0].skill, 'TB');

// 7) Carry-over to a new session preserves every guest's own skill
let cs2 = S.seedRoster();
const cs2Guest = cs2.find((p) => p.guestOfId !== null);
cs2 = L.setGuestSkill(cs2, cs2Guest.id, 'TB-');
const carried2 = L.carryOverRoster(cs2);
eq('carry-over: guest skill preserved', carried2.find((p) => p.id === cs2Guest.id).skill, 'TB-');

// 7b) Skill scale: five levels Y · TBY- · TBY · TB- · TB since
//     2026-11-27, when the user removed 'TBY+' (it had been restored on
//     2026-11-21 after a brief rename to 'TB-'). Holders of 'TBY+' land
//     on 'TBY'; saves from the 2026-11-21 morning build, where 'TB-'
//     meant the old 'TBY+', also land on 'TBY' via convertLegacyTbMinus
//     (the store gates both conversions by skillScaleV).
eq('skill scale: SKILLS', L.SKILLS.join(','), 'Y,TBY-,TBY,TB-,TB');
eq(
  'skill scale: ranks 1..5',
  L.SKILLS.map((s) => L.SKILL_VALUE[s]).join(','),
  '1,2,3,4,5',
);
eq('skill scale: normalizeSkill TBY+ -> TBY (removed)', L.normalizeSkill('TBY+'), 'TBY');
eq('skill scale: normalizeSkill keeps TB-', L.normalizeSkill('TB-'), 'TB-');
eq('skill scale: normalizeSkill unknown -> TBY', L.normalizeSkill('???'), 'TBY');
const morningPlayers = [{
  id: 'lg1', name: 'Cũ', gender: 'male', skill: 'TB-', partySize: 3,
  guestOfId: null, guestGenders: ['female', 'female'], guestSkills: ['TB-', 'TB'],
  active: true, games: 0, moneyExcluded: false, paid: false,
}];
const restoredPlayers = L.convertLegacyTbMinus(morningPlayers);
eq('skill scale: morning TB- lands on TBY', restoredPlayers[0].skill, 'TBY');
eq('skill scale: restored rank is 3', L.SKILL_VALUE[restoredPlayers[0].skill], 3);
eq('skill scale: guest memory restored', restoredPlayers[0].guestSkills[0], 'TBY');
eq('skill scale: TB untouched by conversion', restoredPlayers[0].guestSkills[1], 'TB');
const plusPlayers = [{
  id: 'pl1', name: 'Cộng', gender: 'female', skill: 'TBY+', partySize: 2,
  guestOfId: null, guestGenders: ['male'], guestSkills: ['TBY+'],
  active: true, games: 0, moneyExcluded: false, paid: false,
}];
const foldedPlayers = L.convertTbyPlus(plusPlayers);
eq('skill scale: TBY+ folds to TBY', foldedPlayers[0].skill, 'TBY');
eq('skill scale: guest TBY+ folds to TBY', foldedPlayers[0].guestSkills[0], 'TBY');

// 7c) Khoá xoá bài pass đồ: chỉ tài khoản admin mới xoá được bài.
eq('admin email: exact match', L.isAdminEmail('trieunguyen0708@gmail.com', 'trieunguyen0708@gmail.com'), true);
eq('admin email: case-insensitive', L.isAdminEmail('TrieuNguyen0708@Gmail.com', 'trieunguyen0708@gmail.com'), true);
eq('admin email: other account rejected', L.isAdminEmail('thanhvien@gmail.com', 'trieunguyen0708@gmail.com'), false);
eq('admin email: signed out rejected', L.isAdminEmail(null, 'trieunguyen0708@gmail.com'), false);
eq('admin email: empty rejected', L.isAdminEmail('', 'trieunguyen0708@gmail.com'), false);

// 8) Old saves (hosts have no guestSkills memory yet) keep working: the
//    guest's current skill is adopted as its own, never reset or crashed.
const oldHost = {
  id: 'old_host', name: 'Xưa', gender: 'male', skill: 'TBY-', partySize: 2,
  guestOfId: null, guestGenders: ['female'], active: true, games: 0,
  moneyExcluded: false, paid: false,
  // no guestSkills field — written before per-guest skills existed
};
const oldGuest = {
  id: 'old_guest', name: 'Bạn của Xưa', gender: 'female', skill: 'TBY-',
  partySize: 1, guestOfId: 'old_host', guestGenders: [], guestSkills: [],
  active: true, games: 0, moneyExcluded: false, paid: false,
};
let os = [oldHost, oldGuest];
os = L.setPartySize(os, 'old_host', 1);
os = L.setPartySize(os, 'old_host', 2);
const oGuest = os.find((p) => p.guestOfId === 'old_host');
eq('old save: regrown guest keeps the skill it already had', oGuest.skill, 'TBY-');
os = L.setGuestSkill(os, oGuest.id, 'TB');
eq('old save: explicit guest skill set works', os.find((p) => p.id === oGuest.id).skill, 'TB');

// 9) Matchmaking reads the GUEST's own skill. Host A is TB- and his guest
//    is Y: the only possible foursome spans 4 steps, so no lineup. If the
//    guest were (wrongly) read at the host's TB-, the span would fit.
const mmHost = {
  id: 'mm_A', name: 'A', gender: 'male', skill: 'TB-', partySize: 2,
  guestOfId: null, guestGenders: ['female'], guestSkills: ['Y'], active: true,
  games: 0, moneyExcluded: false, paid: false,
};
const mmGuest = {
  id: 'mm_G', name: 'Bạn của A', gender: 'female', skill: 'Y', partySize: 1,
  guestOfId: 'mm_A', guestGenders: [], guestSkills: [], active: true, games: 0,
  moneyExcluded: false, paid: false,
};
const mmB = {
  id: 'mm_B', name: 'B', gender: 'male', skill: 'TB-', partySize: 1,
  guestOfId: null, guestGenders: [], guestSkills: [], active: true, games: 0,
  moneyExcluded: false, paid: false,
};
const mmC = { ...mmB, id: 'mm_C', name: 'C', skill: 'TBY' };
const mmSquad = [mmHost, mmGuest, mmB, mmC];
eq(
  'matchmaking: guest counted at own skill Y -> span too wide -> null',
  L.generateLineup(mmSquad, [], {}, () => 0.5),
  null,
);
const mmSquad2 = mmSquad.map((p) => (p.id === 'mm_G' ? { ...p, skill: 'TBY' } : p));
check(
  'matchmaking: same four fit once the guest is TBY',
  L.generateLineup(mmSquad2, [], {}, () => 0.5) !== null,
);

// ------------------------------------------------------------- matchmaking
console.log('Matchmaking');
const mk = (name, games, skill) => ({
  id: `p_${name}`,
  name,
  gender: 'male',
  skill,
  partySize: 1,
  guestOfId: null,
  guestGenders: [],
  active: true,
  games,
  moneyExcluded: false,
  paid: false,
});
const squad = [
  mk('A', 0, 'TB'), mk('B', 0, 'TB'), mk('C', 0, 'Y'), mk('D', 0, 'Y'),
  mk('E', 1, 'TBY'), mk('F', 1, 'TBY'), mk('G', 2, 'TBY'), mk('H', 3, 'TBY'),
];
const lineup = L.generateLineup(squad, [], {}, () => 0.9999);
const lineupIds = [...lineup.teamA, ...lineup.teamB];
const lineupSkills = lineupIds.map((id) => L.SKILL_VALUE[squad.find((p) => p.id === id).skill]);
check(
  'skill window: picked four span at most 2 skill steps',
  Math.max(...lineupSkills) - Math.min(...lineupSkills) <= 2,
);
eq(
  'fewest-games-first within the window (total games = 2)',
  lineupIds.reduce((s, id) => s + squad.find((p) => p.id === id).games, 0),
  2,
);
const teamSkills = (team) =>
  team.reduce((s, id) => s + L.SKILL_VALUE[squad.find((p) => p.id === id).skill], 0);
eq('split balances skill', Math.abs(teamSkills(lineup.teamA) - teamSkills(lineup.teamB)), 0);
// Repeated pairing avoidance on a forced foursome: A+B paired 5 times before
const four = [mk('A', 0, 'TB-'), mk('B', 0, 'TB-'), mk('E', 0, 'TBY'), mk('F', 0, 'TBY')];
const lineup2 = L.generateLineup(four, [], { 'p_A|p_B': 5 }, () => 0.9999);
check(
  'avoids the heavily repeated pairing A+B',
  !(lineup2.teamA.includes('p_A') && lineup2.teamA.includes('p_B')) &&
    !(lineup2.teamB.includes('p_A') && lineup2.teamB.includes('p_B')),
);
eq('fewer than 4 available -> null', L.generateLineup(squad.slice(0, 3), [], {}), null);
// Window can make arranging impossible: only Y and TB players free
const extremes = [
  mk('A', 0, 'Y'), mk('B', 0, 'Y'), mk('C', 0, 'Y'),
  mk('D', 0, 'TB'), mk('E', 0, 'TB'), mk('F', 0, 'TB'),
];
eq('Y + TB only -> null (gap over 2 steps)', L.generateLineup(extremes, [], {}, () => 0.5), null);

// ------------------------------------------------- classified matchmaking
console.log('Classified matchmaking');
const mkG = (name, games, skill, gender) => ({ ...mk(name, games, skill), gender });
const mixedSquad = [
  mkG('M1', 0, 'TBY', 'male'), mkG('M2', 0, 'TBY', 'male'),
  mkG('M3', 0, 'TBY-', 'male'), mkG('M4', 0, 'TB-', 'male'),
  mkG('F1', 0, 'TBY', 'female'), mkG('F2', 0, 'TBY-', 'female'),
  mkG('F3', 0, 'TB-', 'female'), mkG('F4', 0, 'TBY', 'female'),
];
const genderOf = (sq, id) => sq.find((p) => p.id === id).gender;
const menOnly = L.generateLineup(mixedSquad, [], {}, () => 0.5, 'male');
check(
  'male kind picks 4 men',
  [...menOnly.teamA, ...menOnly.teamB].every((id) => genderOf(mixedSquad, id) === 'male'),
);
const womenOnly = L.generateLineup(mixedSquad, [], {}, () => 0.5, 'female');
check(
  'female kind picks 4 women',
  [...womenOnly.teamA, ...womenOnly.teamB].every((id) => genderOf(mixedSquad, id) === 'female'),
);
const mixedMatch = L.generateLineup(mixedSquad, [], {}, () => 0.5, 'mixed');
check(
  'mixed kind: each team is 1 nam + 1 nu',
  [mixedMatch.teamA, mixedMatch.teamB].every(
    (t) => t.filter((id) => genderOf(mixedSquad, id) === 'male').length === 1,
  ),
);
eq(
  'male kind needs 4 men free',
  L.generateLineup(mixedSquad.filter((p) => p.id !== 'p_M4'), [], {}, () => 0.5, 'male'),
  null,
);
const splitLevels = [
  mkG('M1', 0, 'TB', 'male'), mkG('M2', 0, 'TB', 'male'),
  mkG('F1', 0, 'Y', 'female'), mkG('F2', 0, 'Y', 'female'),
];
eq(
  'mixed kind still respects the 2-step window',
  L.generateLineup(splitLevels, [], {}, () => 0.5, 'mixed'),
  null,
);

// ------------------------------------------------------- directory helpers
console.log('Directory (shops/coaches)');
eq('dirRatingKey coach', H.dirRatingKey('coach', 'coach-ao-an'), 'coach:coach-ao-an');
eq('dirRatingKey str', H.dirRatingKey('str', 'shop-phi-van'), 'str:shop-phi-van');
const rated = H.byUserRating(
  H.COACHES,
  { 'coach:coach-minh-nhat': 5, 'coach:coach-ao-an': 3 },
  'coach',
);
eq('byUserRating puts the 5-star entry first', rated[0].id, 'coach-minh-nhat');
eq('byUserRating puts the 3-star entry second', rated[1].id, 'coach-ao-an');
check(
  'byUserRating leaves unrated entries last',
  rated.slice(2).every((e) => e.id !== 'coach-minh-nhat' && e.id !== 'coach-ao-an'),
);
const googleSorted = H.byRating(H.SHOPS);
eq('byRating: Quang Sport (5.0, 674) first', googleSorted[0].id, 'shop-quang-sport');
check(
  'every shop except none has a verified Google rating',
  H.SHOPS.every((s) => s.rating !== null),
);
eq(
  'stringing tiers: 4 pro + 3 fast built-in',
  [
    H.SHOPS.filter((s) => s.stringing?.tier === 'pro').length,
    H.SHOPS.filter((s) => s.stringing?.tier === 'fast').length,
  ].join('/'),
  '4/3',
);

// Manual lineup rules
const matchOnCourt2 = { id: 'm2', court: 2, teamA: ['p_A', 'p_B'], teamB: ['p_C', 'p_D'], round: 1 };
const busyErr = L.validateManualLineup(squad, [matchOnCourt2], 1, ['p_A', 'p_E', 'p_F', 'p_G']);
check('busy player on another court is refused', typeof busyErr === 'string' && busyErr.includes('đang đánh ở sân 2'));
eq(
  'same-court players can be re-picked when editing',
  L.validateManualLineup(squad, [matchOnCourt2], 2, ['p_A', 'p_B', 'p_E', 'p_F']),
  null,
);
check('3 picks -> error', L.validateManualLineup(squad, [], 1, ['p_A', 'p_B', 'p_C']) !== null);

// ------------------------------------------------------------- money split
console.log('Money split (equal slots: Nam 1, Nữ 1 — same as web app)');
const rep = (name, gender, size = 1) => ({
  id: `r_${name}`,
  name,
  gender,
  skill: 'TBY',
  partySize: 1,
  guestOfId: null,
  guestGenders: [],
  active: true,
  games: 0,
  moneyExcluded: false,
  paid: false,
});
function withGuest(hostPlayer, gender) {
  const g = {
    id: `g_${hostPlayer.name}`,
    name: `Bạn của ${hostPlayer.name}`,
    gender,
    skill: hostPlayer.skill,
    partySize: 1,
    guestOfId: hostPlayer.id,
    guestGenders: [],
    active: true,
    games: 0,
    moneyExcluded: false,
    paid: false,
  };
  return { ...hostPlayer, partySize: 2 };
}
const A = rep('A', 'male');
const B = rep('B', 'female');
let C = rep('C', 'male');
const Cg = {
  id: 'g_C', name: 'Bạn của C', gender: 'female', skill: 'TBY', partySize: 1,
  guestOfId: C.id, guestGenders: [], active: true, games: 0, moneyExcluded: false, paid: false,
};
C = { ...C, partySize: 2 };
const moneyPlayers = [A, B, C, Cg];
const exp1 = {
  id: 'e1', name: 'Tiền sân', amount: 210000,
  participants: { r_A: { included: true, fixed: null }, r_B: { included: true, fixed: null }, r_C: { included: true, fixed: null } },
};
const shares1 = Object.fromEntries(L.computeExpenseShares(exp1, moneyPlayers).map((s) => [s.repId, s]));
eq('male x1 pays one equal slot (210000 / 4 slots)', shares1.r_A.total, 52500);
eq('female x1 pays the same as male x1', shares1.r_B.total, 52500);
eq('male host + female guest total', shares1.r_C.total, 105000);
eq('host own share', shares1.r_C.own, 52500);
eq('guest female share separated', shares1.r_C.guestFemale, 52500);
const totals1 = L.computeMoneyTotals([exp1], moneyPlayers);
eq('grand total exact', totals1.grandTotal, 210000);
eq(
  'four groups sum exactly to grand total',
  totals1.groups.maleOwnTotal + totals1.groups.femaleOwnTotal + totals1.groups.guestMaleTotal + totals1.groups.guestFemaleTotal,
  210000,
);

// Fixed amounts are paid exactly; remainder splits by weight
const exp2 = {
  id: 'e2', name: 'Tiền cầu', amount: 100000,
  participants: { r_A: { included: true, fixed: 40000 }, r_B: { included: true, fixed: null }, r_C: { included: false, fixed: null } },
};
const shares2 = Object.fromEntries(L.computeExpenseShares(exp2, [A, B]).map((s) => [s.repId, s]));
eq('fixed payer pays exactly the fixed amount', shares2.r_A.total, 40000);
eq('remaining female pays the remainder (only B remains)', shares2.r_B.total, 60000);

// Rounding reconciliation: 100000 among three male x1 reps sums exactly
const three = [rep('X', 'male'), rep('Y', 'male'), rep('Z', 'male')];
const exp3 = {
  id: 'e3', name: 'Nước', amount: 100000,
  participants: { r_X: { included: true, fixed: null }, r_Y: { included: true, fixed: null }, r_Z: { included: true, fixed: null } },
};
const shares3 = L.computeExpenseShares(exp3, three);
eq('rounded shares still sum exactly', shares3.reduce((s, x) => s + x.total, 0), 100000);

// 17/11/2026 regression: expense total mistyped as 35đ while fixed amounts
// already total 440000đ. Old code dumped the whole -439965đ difference onto
// the largest payer. Now nobody goes negative: fixed payers keep
// their exact amounts and the rest pay 0.
const exp4 = {
  id: 'e4', name: 'Tiền sân', amount: 35,
  participants: { r_X: { included: true, fixed: 200000 }, r_Y: { included: true, fixed: 240000 }, r_Z: { included: true, fixed: null } },
};
const shares4 = Object.fromEntries(L.computeExpenseShares(exp4, three).map((s) => [s.repId, s]));
eq('over-fixed: first fixed payer keeps exact amount', shares4.r_X.total, 200000);
eq('over-fixed: second fixed payer keeps exact amount', shares4.r_Y.total, 240000);
eq('over-fixed: non-fixed payer pays 0, not a negative share', shares4.r_Z.total, 0);
check('over-fixed: no share is negative', Object.values(shares4).every((s) => s.total >= 0));

// ------------------------------------------------- per-slot fixed amounts
console.log('Per-slot fixed amounts (slotFixed)');
// moneyPlayers: A male x1 (r_A), B female x1 (r_B), C male x2 (r_C) whose
// guest g_C is female.
const slotShare = (exp) =>
  Object.fromEntries(L.computeExpenseShares(exp, moneyPlayers).map((s) => [s.repId, s]));
const allIncluded = {
  r_A: { included: true, fixed: null },
  r_B: { included: true, fixed: null },
  r_C: { included: true, fixed: null },
};

// (a) Guest has her own fixed, different from the host's: fixed slots pay
// exactly; the open slots split the remainder equally.
const expS1 = {
  id: 'es1', name: 'Tiền cầu', amount: 200000,
  participants: allIncluded,
  slotFixed: { r_C: 30000, g_C: 50000 },
};
const sA = slotShare(expS1);
eq('slotFixed: host own slot pays its own fixed', sA.r_C.own, 30000);
eq('slotFixed: guest pays her own fixed, not the host amount', sA.r_C.guestFemale, 50000);
eq('slotFixed: open slot A splits the remainder (200000-80000)/2', sA.r_A.total, 60000);
eq('slotFixed: open slot B splits the remainder equally', sA.r_B.total, 60000);
eq(
  'slotFixed: shares sum to the expense amount',
  Object.values(sA).reduce((s, x) => s + x.total, 0),
  200000,
);

// (b) Host slot fixed, guest slot blank: the guest joins the equal per-slot
// split of the remainder alongside the other open slots.
const expS2 = {
  id: 'es2', name: 'Tiền cầu', amount: 190000,
  participants: allIncluded,
  slotFixed: { r_C: 40000 },
};
const sB = slotShare(expS2);
eq('slotFixed: host pays exactly his own fixed', sB.r_C.own, 40000);
eq('slotFixed: blank guest gets an equal per-slot share of the remainder', sB.r_C.guestFemale, 50000);
eq('slotFixed: open rep A gets the same per-slot share', sB.r_A.total, 50000);
eq('slotFixed: open rep B gets the same per-slot share', sB.r_B.total, 50000);

// (c) Legacy expense (rep-level fixed only, no slotFixed) still distributes
// the rep fixed across the rep's slots exactly as before.
const expS3 = {
  id: 'es3', name: 'Tiền cầu', amount: 200000,
  participants: {
    r_A: { included: true, fixed: null },
    r_B: { included: true, fixed: null },
    r_C: { included: true, fixed: 90000 },
  },
};
const sC = slotShare(expS3);
eq('legacy: rep fixed reaches the host slot', sC.r_C.own, 45000);
eq('legacy: rep fixed reaches the guest slot', sC.r_C.guestFemale, 45000);
eq('legacy: remainder splits among the other reps (A)', sC.r_A.total, 55000);
eq('legacy: remainder splits among the other reps (B)', sC.r_B.total, 55000);

// (d) Every slot fixed, sum below the expense total: shares are exactly the
// fixed amounts (the gap is far beyond rounding, so no reconciliation).
const expS4 = {
  id: 'es4', name: 'Tiền cầu', amount: 100000,
  participants: allIncluded,
  slotFixed: { r_A: 10000, r_B: 20000, r_C: 25000, g_C: 35000 },
};
const sD = slotShare(expS4);
eq('all-fixed: A pays exactly his slot fixed', sD.r_A.total, 10000);
eq('all-fixed: B pays exactly her slot fixed', sD.r_B.total, 20000);
eq('all-fixed: host slot exact', sD.r_C.own, 25000);
eq('all-fixed: guest slot exact', sD.r_C.guestFemale, 35000);
eq(
  'all-fixed: shares sum to the fixed sum, not the expense total',
  Object.values(sD).reduce((s, x) => s + x.total, 0),
  90000,
);
check(
  'all-fixed: no share is negative',
  Object.values(sD).every((s) => s.total >= 0 && s.own >= 0 && s.guestMale >= 0 && s.guestFemale >= 0),
);

// (e) Slot fixed sums exceeding the expense total (17/11 shape, per-slot):
// fixed slots keep their exact amounts, open slots pay 0, nobody negative.
const expS5 = {
  id: 'es5', name: 'Tiền sân', amount: 35,
  participants: allIncluded,
  slotFixed: { r_A: 200000, r_B: 240000 },
};
const sE = slotShare(expS5);
eq('over-fixed slots: first fixed slot keeps its exact amount', sE.r_A.total, 200000);
eq('over-fixed slots: second fixed slot keeps its exact amount', sE.r_B.total, 240000);
eq('over-fixed slots: open host slot pays 0', sE.r_C.own, 0);
eq('over-fixed slots: open guest slot pays 0', sE.r_C.guestFemale, 0);
check(
  'over-fixed slots: no share is negative',
  Object.values(sE).every((s) => s.total >= 0 && s.own >= 0 && s.guestMale >= 0 && s.guestFemale >= 0),
);

// ------------------------------------------------- fixed-overage warning
console.log('Fixed-overage warning (19/11 shape)');
// moneyPlayers: A male x1, B female x1, C male x2 whose guest g_C is
// female — 4 slots. Fixed 45.000đ/35.000đ per slot totals 160.000đ
// against a 150.000đ expense: the same 10.000đ overshoot as the 19/11
// court fee (590.000đ fixed on 580.000đ, 10 male + 4 female slots).
const expO1 = {
  id: 'eo1', name: 'Tiền sân cầu', amount: 150000,
  participants: allIncluded,
  slotFixed: { r_A: 45000, r_B: 35000, r_C: 45000, g_C: 35000 },
};
const over1 = L.computeFixedOverage(expO1, moneyPlayers);
eq('overage: fixed total is the per-slot sum', over1 && over1.fixedTotal, 160000);
eq('overage: expense amount is kept', over1 && over1.amount, 150000);
eq('overage: overshoot is the difference', over1 && over1.overage, 10000);
// One-tap fix: raising the total to the fixed sum clears the warning.
check(
  'overage: raising the total to the fixed sum clears it',
  L.computeFixedOverage({ ...expO1, amount: 160000 }, moneyPlayers) === null,
);
// 17/11 shape (per-slot): 440.000đ fixed on a 35đ total.
const over2 = L.computeFixedOverage(expS5, moneyPlayers);
eq('overage (17/11 shape): overshoot is 439965', over2 && over2.overage, 439965);
// Legacy rep-level fixed counts too (expS3: C fixed 90000 on 200000).
check('overage: legacy fixed inside the total is no warning', L.computeFixedOverage(expS3, moneyPlayers) === null);
const expO2 = {
  id: 'eo2', name: 'Tiền cầu', amount: 50000,
  participants: {
    r_A: { included: true, fixed: null },
    r_B: { included: true, fixed: null },
    r_C: { included: true, fixed: 90000 },
  },
};
const over3 = L.computeFixedOverage(expO2, moneyPlayers);
eq('overage (legacy): fixed total is the rep fixed', over3 && over3.fixedTotal, 90000);
eq('overage (legacy): overshoot is the difference', over3 && over3.overage, 40000);
// No fixed amounts at all, and fixed exactly equalling the total: no warning.
check('overage: no fixed amounts is no warning', L.computeFixedOverage(exp1, moneyPlayers) === null);
const expO3 = {
  id: 'eo3', name: 'Tiền sân', amount: 90000,
  participants: allIncluded,
  slotFixed: { r_A: 10000, r_B: 20000, r_C: 25000, g_C: 35000 },
};
check('overage: fixed exactly equalling the total is no warning', L.computeFixedOverage(expO3, moneyPlayers) === null);
// Excluded reps do not count toward the fixed total.
const excludedD = rep('D', 'female');
const expO4 = {
  id: 'eo4', name: 'Tiền sân', amount: 50000,
  participants: { ...allIncluded, r_D: { included: false, fixed: 12345 } },
  slotFixed: { r_D: 999 },
};
check(
  'overage: excluded rep fixed amounts do not count',
  L.computeFixedOverage(expO4, [...moneyPlayers, excludedD]) === null,
);

// ------------------------------------------------- apply gender amounts
console.log('Apply gender amounts (tự nhập theo Nam / Nữ)');
// (a) Mixed group, both genders provided: male host x2 with a FEMALE guest —
// the guest slot takes the FEMALE amount (guest's own gender). The base
// expense also carries a legacy rep fixed on C, which applying must clear.
const expG1 = {
  id: 'eg1', name: 'Tiền sân', amount: 200000,
  participants: {
    r_A: { included: true, fixed: null },
    r_B: { included: true, fixed: null },
    r_C: { included: true, fixed: 90000 },
  },
};
const appliedG1 = L.applyGenderAmounts(expG1, moneyPlayers, 80000, 30000);
eq('gender apply: male host slot gets the male amount', appliedG1.slotFixed.r_A, 80000);
eq('gender apply: female host slot gets the female amount', appliedG1.slotFixed.r_B, 30000);
eq('gender apply: x2 host own slot gets the male amount', appliedG1.slotFixed.r_C, 80000);
eq('gender apply: guest slot gets the FEMALE amount (her own gender)', appliedG1.slotFixed.g_C, 30000);
eq('gender apply: expense amount becomes the exact sum of the slots', appliedG1.amount, 220000);
eq('gender apply: legacy rep fixed is cleared for participating reps', appliedG1.participants.r_C.fixed, null);
const sG1 = slotShare(appliedG1);
eq('gender apply: recomputed male host share is exact', sG1.r_A.total, 80000);
eq('gender apply: recomputed female host share is exact', sG1.r_B.total, 30000);
eq('gender apply: recomputed x2 own share is exact', sG1.r_C.own, 80000);
eq('gender apply: recomputed guest share is exact', sG1.r_C.guestFemale, 30000);
check(
  'gender apply: no recomputed share is negative',
  Object.values(sG1).every((s) => s.total >= 0 && s.own >= 0 && s.guestMale >= 0 && s.guestFemale >= 0),
);

// (b) Only the male amount provided: female slots freeze at their CURRENT
// computed shares. Base = expS2 shape: host C's own slot fixed at 40000,
// the three open slots (A, B, guest) split 150000 -> 50000 each.
const expG2 = {
  id: 'eg2', name: 'Tiền cầu', amount: 190000,
  participants: allIncluded,
  slotFixed: { r_C: 40000 },
};
const appliedG2 = L.applyGenderAmounts(expG2, moneyPlayers, 47000, null);
eq('gender apply (nam only): open male slot gets the male amount', appliedG2.slotFixed.r_A, 47000);
eq('gender apply (nam only): previously fixed male slot is overwritten', appliedG2.slotFixed.r_C, 47000);
eq('gender apply (nam only): female host frozen at her current share', appliedG2.slotFixed.r_B, 50000);
eq('gender apply (nam only): female guest frozen at her current share', appliedG2.slotFixed.g_C, 50000);
eq('gender apply (nam only): amount is the exact slot sum', appliedG2.amount, 194000);
const sG2 = slotShare(appliedG2);
eq(
  'gender apply (nam only): recomputed shares sum to the new amount',
  Object.values(sG2).reduce((s, x) => s + x.total, 0),
  appliedG2.amount,
);
eq('gender apply (nam only): recomputed frozen female share is exact', sG2.r_B.total, 50000);
eq('gender apply (nam only): recomputed frozen guest share is exact', sG2.r_C.guestFemale, 50000);

// (c) Nothing usable provided -> the expense is returned unchanged.
check('gender apply: both null returns the expense unchanged', L.applyGenderAmounts(expG1, moneyPlayers, null, null) === expG1);
check('gender apply: negative / NaN counts as not provided', L.applyGenderAmounts(expG1, moneyPlayers, -5, NaN) === expG1);

// Non-participating players are untouched: D is excluded, keeps her legacy
// fixed and her stale slotFixed entry, and gains no new entry.
const D = rep('D', 'female');
const expG3 = {
  id: 'eg3', name: 'Tiền sân', amount: 200000,
  participants: { ...allIncluded, r_D: { included: false, fixed: 12345 } },
  slotFixed: { r_D: 999 },
};
const appliedG3 = L.applyGenderAmounts(expG3, [...moneyPlayers, D], 80000, 30000);
eq('gender apply: excluded rep keeps her legacy fixed', appliedG3.participants.r_D.fixed, 12345);
eq('gender apply: excluded rep keeps her slotFixed entry untouched', appliedG3.slotFixed.r_D, 999);
check(
  'gender apply: excluded rep has no share afterwards',
  L.computeExpenseShares(appliedG3, [...moneyPlayers, D]).every((s) => s.repId !== 'r_D'),
);

// The recorded 14/11/2026 shape: 953000 across the seeded roster sums exactly
const seed = S.seedRoster();
const expBig = {
  id: 'eb', name: 'Tiền sân cầu', amount: 953000,
  participants: Object.fromEntries(L.hostsOf(seed).map((h) => [h.id, { included: true, fixed: null }])),
};
const totalsBig = L.computeMoneyTotals([expBig], seed);
eq('953k grand total', totalsBig.grandTotal, 953000);
eq(
  '953k: per-rep totals sum exactly',
  Object.values(totalsBig.perRepTotal).reduce((s, v) => s + v, 0),
  953000,
);
eq(
  '953k: four groups sum exactly',
  totalsBig.groups.maleOwnTotal + totalsBig.groups.femaleOwnTotal + totalsBig.groups.guestMaleTotal + totalsBig.groups.guestFemaleTotal,
  953000,
);
const perSlot = (totals, players, name) => {
  const h = players.find((p) => p.name === name);
  return totals.perRepTotal[h.id];
};
check(
  'female rep (Người chơi 4, x2 with female guest) pays the same as male rep (Người chơi 1, x2 with female guest) up to rounding — equal slots, no gender rate (each slot rounds to whole đồng, then the ≤12đ remainder is reconciled on one payer)',
  Math.abs(perSlot(totalsBig, seed, 'Người chơi 4') - perSlot(totalsBig, seed, 'Người chơi 1')) <= 12,
);

// ------------------------------------------------------------- calculator
console.log('Calculator');
let calc = L.CALC_INITIAL;
const press = (keys) => keys.forEach((k) => (calc = L.calcPress(calc, k)));
press(['1', '2', '0', '0', '0', '+', '3', '0', '0', '0', '=']);
eq('12000 + 3000 = 15000', L.calcResult(calc), 15000);
calc = L.CALC_INITIAL;
press(['1', '0', '0', '*', '2', '+', '5', '0', '=']);
eq('chained 100 x 2 + 50 = 250', L.calcResult(calc), 250);
calc = L.CALC_INITIAL;
press(['8', '/', '0', '=']);
eq('division by zero shows Lỗi', L.calcDisplay(calc), 'Lỗi');
eq('error state has no usable result', L.calcResult(calc), null);
calc = L.CALC_INITIAL;
press(['1', '2', '3', 'back']);
eq('backspace edits last digit', calc.current, '12');
eq('formatGrouped vi-VN', L.formatGrouped(1234567), '1.234.567');

// ------------------------------------------------------------- dates
console.log('Dates');
eq('fmtDate', L.fmtDate('2026-11-17'), '17/11/2026');
eq('parseDMY valid', L.parseDMY('17/11/2026'), '2026-11-17');
eq('parseDMY rejects 31/02', L.parseDMY('31/02/2026'), null);
eq('relative label', L.relativeDayLabel('2026-11-18', '2026-11-17'), 'ngày mai');
eq('relative label N days', L.relativeDayLabel('2026-11-20', '2026-11-17'), 'còn 3 ngày');

// ------------------------------------------------- remove guest (cancelled)
console.log('Remove guest');
{
  let ps = S.seedRoster();
  const player3 = ps.find((p) => p.name === 'Người chơi 3');
  const guest = L.guestsOf(ps, player3.id)[0];
  eq('seed guest of Người chơi 3 is female', guest.gender, 'female');
  ps = L.removeGuest(ps, guest.id);
  eq('guest row removed', L.guestsOf(ps, player3.id).length, 0);
  eq('host party size back to 1', ps.find((p) => p.id === player3.id).partySize, 1);

  // Removing the FIRST of two guests keeps the second guest's own gender.
  const base = S.seedRoster();
  let ps2 = L.setPartySize(base, base.find((p) => p.name === 'Người chơi 7').id, 3);
  const quang = ps2.find((p) => p.name === 'Người chơi 7');
  const [g1, g2] = L.guestsOf(ps2, quang.id);
  ps2 = L.setGuestGender(ps2, g2.id, 'male');
  ps2 = L.removeGuest(ps2, g1.id);
  const remaining = L.guestsOf(ps2, quang.id);
  eq('one guest remains after removing the first', remaining.length, 1);
  eq('remaining guest keeps its own gender', remaining[0].gender, 'male');
  eq('remaining guest renumbered', remaining[0].name, 'Bạn của Người chơi 7');
  eq('removeGuest on a host is a no-op', L.removeGuest(ps2, quang.id), ps2);
}

// ------------------------------------------------------- training data
console.log('Training data (Rèn luyện thể chất)');
eq('5 training categories', T.TRAINING_CATEGORIES.length, 5);
check('at least 20 exercises', T.EXERCISES.length >= 20);
for (const c of T.TRAINING_CATEGORIES) {
  check(
    `category "${c}" has >= 4 exercises`,
    T.EXERCISES.filter((e) => e.category === c).length >= 4,
  );
  eq(
    `exercisesByCategory("${c}") matches the filter`,
    T.exercisesByCategory(c).length,
    T.EXERCISES.filter((e) => e.category === c).length,
  );
}
check(
  'every exercise belongs to a known category',
  T.EXERCISES.every((e) => T.TRAINING_CATEGORIES.includes(e.category)),
);
eq(
  'exercise ids are unique',
  new Set(T.EXERCISES.map((e) => e.id)).size,
  T.EXERCISES.length,
);
check(
  'every exercise has a non-empty name, target, equipment and sets text',
  T.EXERCISES.every(
    (e) =>
      e.name.trim().length > 0 &&
      e.target.trim().length > 0 &&
      e.equipment.trim().length > 0 &&
      e.sets.trim().length > 0,
  ),
);
check(
  'every exercise has 3-5 non-empty steps',
  T.EXERCISES.every(
    (e) => e.steps.length >= 3 && e.steps.length <= 5 && e.steps.every((s) => s.trim().length > 0),
  ),
);
check(
  'every difficulty is Dễ / Trung bình / Khó',
  T.EXERCISES.every((e) => ['Dễ', 'Trung bình', 'Khó'].includes(e.difficulty)),
);
eq('weekly plan has 3 training days', T.WEEKLY_PLAN.length, 3);
check(
  'weekly plan days reference valid categories and have details',
  T.WEEKLY_PLAN.every(
    (d) =>
      d.day.trim().length > 0 &&
      d.detail.trim().length > 0 &&
      d.categories.length > 0 &&
      d.categories.every((c) => T.TRAINING_CATEGORIES.includes(c)),
  ),
);
check(
  'safety notes present (warm-up + pain warning), all non-empty',
  T.TRAINING_SAFETY_NOTES.length >= 2 && T.TRAINING_SAFETY_NOTES.every((n) => n.trim().length > 0),
);

// ------------------------------------------------------------- geo helpers
console.log('Geo (định vị)');
const HCMC = { lat: 10.7769, lng: 106.7009 };
const HANOI = { lat: 21.0285, lng: 105.8542 };
eq('haversine of identical points is 0', G.haversineKm(HCMC, HCMC), 0);
const hnHcmc = G.haversineKm(HANOI, HCMC);
check(`Hanoi <-> HCMC in 1100-1200 km (got ${hnHcmc.toFixed(1)})`, hnHcmc > 1100 && hnHcmc < 1200);
eq('formatDistance 0.35 km -> metres', G.formatDistance(0.35), '350 m');
eq('formatDistance 1.25 km -> one decimal, comma', G.formatDistance(1.25), '1,3 km');
eq('formatDistance 12.3 km -> whole km', G.formatDistance(12.3), '12 km');
const geoItems = [
  { name: 'far', coords: HANOI },
  { name: 'noc1', coords: null },
  { name: 'near', coords: { lat: 10.8, lng: 106.72 } },
  { name: 'noc2', coords: null },
  { name: 'mid', coords: { lat: 10.9, lng: 106.75 } },
];
const sortedGeo = G.sortByDistance(geoItems, HCMC, (i) => i.coords);
eq(
  'sortByDistance: nearest first, no-coords last in original order',
  sortedGeo.map((w) => w.item.name),
  ['near', 'mid', 'far', 'noc1', 'noc2'],
);
eq('sortByDistance: distanceKm is null when coords are missing', sortedGeo[3].distanceKm, null);
check(
  'sortByDistance: distances strictly ascending for located items',
  sortedGeo[0].distanceKm < sortedGeo[1].distanceKm &&
    sortedGeo[1].distanceKm < sortedGeo[2].distanceKm,
);
check('sortByDistance: input array order untouched', geoItems[0].name === 'far');

// ------------------------------------------------------- recruit posts
console.log('Recruit posts (Tuyển vãng lai)');
const TODAY_R = '2026-11-20'; // a Friday
const mkPost = (patch) => ({
  id: 'rp_x',
  hostName: 'Chủ sân',
  zaloLink: 'https://zalo.me/g/abc123',
  qrImage: '',
  courtName: 'Sân A',
  courtId: null,
  date: '2026-11-21',
  startTime: '19:00',
  endTime: '21:00',
  slotsNeeded: 2,
  skills: ['TBY'],
  feePerPerson: 50000,
  note: '',
  closed: false,
  createdAt: '2026-11-20T01:00:00.000Z',
  updatedAt: '2026-11-20T01:00:00.000Z',
  ...patch,
});

// Status: open / closed / past are decided by the date + the closed flag.
eq('recruit: future + not closed is open', L.recruitStatus(mkPost({ date: '2026-11-21' }), TODAY_R), 'open');
eq('recruit: today + not closed is open', L.recruitStatus(mkPost({ date: '2026-11-20' }), TODAY_R), 'open');
eq('recruit: future + closed is closed', L.recruitStatus(mkPost({ date: '2026-11-25', closed: true }), TODAY_R), 'closed');
eq('recruit: yesterday is past', L.recruitStatus(mkPost({ date: '2026-11-19' }), TODAY_R), 'past');
eq('recruit: past wins over the closed flag', L.recruitStatus(mkPost({ date: '2026-11-19', closed: true }), TODAY_R), 'past');
check('recruit: isRecruitOpen only for open posts', L.isRecruitOpen(mkPost({ date: '2026-11-21' }), TODAY_R));
check('recruit: closed post is not open', !L.isRecruitOpen(mkPost({ date: '2026-11-21', closed: true }), TODAY_R));
check('recruit: past post is not open', !L.isRecruitOpen(mkPost({ date: '2026-11-19' }), TODAY_R));

// Sorting: open first (date + start time ascending), then closed, then past.
const rpPast = mkPost({ id: 'rp_past', date: '2026-11-19', startTime: '07:00' });
const rpClosed = mkPost({ id: 'rp_closed', date: '2026-11-25', closed: true });
const rpOpenLate = mkPost({ id: 'rp_late', date: '2026-11-22', startTime: '19:00' });
const rpOpenEvening = mkPost({ id: 'rp_evening', date: '2026-11-21', startTime: '20:00' });
const rpOpenMorning = mkPost({ id: 'rp_morning', date: '2026-11-21', startTime: '07:00' });
const rpInput = [rpPast, rpOpenLate, rpClosed, rpOpenEvening, rpOpenMorning];
const rpSorted = L.sortRecruitPosts(rpInput, TODAY_R);
eq(
  'recruit sort: open by date/time, then closed, then past',
  rpSorted.map((p) => p.id),
  ['rp_morning', 'rp_evening', 'rp_late', 'rp_closed', 'rp_past'],
);
eq(
  'recruit sort: input array order untouched',
  rpInput.map((p) => p.id),
  ['rp_past', 'rp_late', 'rp_closed', 'rp_evening', 'rp_morning'],
);

// Trình độ NHIỀU mức (2026-11-27): chuẩn hoá từ mọi dạng dữ liệu.
eq('recruit skills: comma string parses', L.normalizeSkills('TBY,TB-'), ['TBY', 'TB-']);
eq('recruit skills: single string', L.normalizeSkills('TB'), ['TB']);
eq('recruit skills: legacy TBY+ folds to TBY', L.normalizeSkills('TBY+'), ['TBY']);
eq('recruit skills: array dedupes + sorts by rank', L.normalizeSkills(['TB', 'TBY', 'TB']), ['TBY', 'TB']);
eq('recruit skills: spaces tolerated', L.normalizeSkills('TBY, TB-'), ['TBY', 'TB-']);
eq('recruit skills: empty -> default TBY', L.normalizeSkills([]), ['TBY']);
eq('recruit skills: garbage -> default TBY', L.normalizeSkills('???'), ['TBY']);
eq('recruit skills: format for display', L.formatSkills(['TB-', 'TBY']), 'TBY, TB-');
eq('recruit skills: serialize for storage', L.serializeSkills(['TB-', 'TBY']), 'TBY,TB-');
eq('recruit: QR storage path', L.recruitQrImagePath('recruit_1'), 'recruit-qr/recruit_1.jpg');

// Màu chữ trên nền màu (chip trình độ khi chọn): nền tối -> trắng, sáng -> đen.
eq('contrast: white bg gets dark text', L.readableTextOn('#FFFFFF'), '#1A2B05');
eq('contrast: black bg gets white text', L.readableTextOn('#000000'), '#FFFFFF');
eq('contrast: TB purple gets white text', L.readableTextOn('#8E44AD'), '#FFFFFF');
eq('contrast: old TB- slate got white text', L.readableTextOn('#2E4053'), '#FFFFFF');
eq('contrast: new TB- blue gets dark text', L.readableTextOn('#2E86DE'), '#1A2B05');
eq('contrast: TBY green gets dark text', L.readableTextOn('#3FA34D'), '#1A2B05');
eq('contrast: Y gold gets dark text', L.readableTextOn('#B8860B'), '#1A2B05');
eq('contrast: garbage falls back to white', L.readableTextOn('???'), '#FFFFFF');

// Data shape: a post survives a JSON round-trip unchanged (AsyncStorage),
// and a save written before recruit posts existed defaults to an empty list.
const rpFull = mkPost({ id: 'rp_full', courtId: 'court_1', feePerPerson: 0, note: 'Mang cầu Yonex' });
eq('recruit: JSON round-trip keeps every field', JSON.parse(JSON.stringify(rpFull)), rpFull);
const legacySave = JSON.parse('{"version":1,"players":[],"listings":[]}');
eq('recruit: old save without recruitPosts defaults to []', legacySave.recruitPosts ?? [], []);

// Helpers the recruit form relies on.
eq('weekdayVi: 2026-11-20 is Thứ 6', L.weekdayVi('2026-11-20'), 'Thứ 6');
eq('weekdayVi: 2026-11-22 is Chủ nhật', L.weekdayVi('2026-11-22'), 'Chủ nhật');
eq('weekdayVi: 2026-11-23 is Thứ 2', L.weekdayVi('2026-11-23'), 'Thứ 2');
eq('parseTimeHHmm keeps HH:mm', L.parseTimeHHmm('19:00'), '19:00');
eq('parseTimeHHmm pads a single-digit hour', L.parseTimeHHmm('7:05'), '07:05');
eq('parseTimeHHmm rejects hour 24', L.parseTimeHHmm('24:00'), null);
eq('parseTimeHHmm rejects minute 60', L.parseTimeHHmm('19:60'), null);
eq('parseTimeHHmm rejects free text', L.parseTimeHHmm('7 giờ'), null);

// ------------------------------------------------- court discovery filters
console.log('Court discovery filters (Tìm sân)');
const sugg = S.SUGGESTED_COURTS;
const savedSeed = S.seedSavedCourts();
const courtByName = (list, name) => list.find((c) => c.name === name);
const vanHien = courtByName(sugg, 'Sân Cầu Lông Ô Tô Văn Hiền');
const thanhNamC = courtByName(sugg, 'Sân Cầu Lông Thành Nam');
const vsip = courtByName(sugg, 'Sân Cầu Lông VSIP');
const thangLoi = courtByName(savedSeed, 'Sân Cầu Lông Thắng Lợi');
const htlo = courtByName(savedSeed, 'HT.LO Badminton');
const bareCourt = (patch) => ({
  name: 'Sân X',
  address: '',
  district: '',
  pricePerHour: null,
  priceNote: '',
  ...patch,
});

// foldText: diacritic-free folding shared by search + name classification.
eq('foldText strips diacritics', L.foldText('Thủ Dầu Một'), 'thu dau mot');
eq('foldText maps Đ -> d', L.foldText('Đông Hòa'), 'dong hoa');
eq('foldText accepts NFD input', L.foldText('Thủ Dầu Một'.normalize('NFD')), 'thu dau mot');

// Search: folded substring over name or address.
check('search: folded substring of name', L.courtMatchesSearch(vanHien, 'van hien'));
check('search: diacritics + case in query still match', L.courtMatchesSearch(vanHien, 'VĂN HIỀN'));
check('search: NFD-typed query still matches', L.courtMatchesSearch(vanHien, 'Văn Hiền'.normalize('NFD')));
check('search: matches the address too', L.courtMatchesSearch(vanHien, 'minh khai'));
check('search: unrelated query does not match', !L.courtMatchesSearch(vanHien, 'quan 7'));
check('search: empty query matches everything', L.courtMatchesSearch(vanHien, ''));

// Area: explicit district wins, else derived from the address.
eq('area: district field (VSIP)', L.courtArea(vsip), 'Thuận An');
eq('area: district field (Thắng Lợi)', L.courtArea(thangLoi), 'Thủ Dầu Một');
eq(
  'area: derived from the Phường segment (new-format address)',
  L.courtArea(bareCourt({ address: '1 Đường A, Phường Phú Lợi, TP. Hồ Chí Minh' })),
  'Phú Lợi',
);
eq(
  'area: derived from the segment before the province (old-format address)',
  L.courtArea(bareCourt({ address: '9 Nguyễn Văn Siêu, Dĩ An, Bình Dương' })),
  'Dĩ An',
);
eq('area: underivable address -> empty', L.courtArea(bareCourt({ address: '123 Đường ABC' })), '');
eq('areas of the suggested courts', L.courtAreas(sugg), ['Thủ Dầu Một', 'Dĩ An', 'Thuận An']);

// Price range parsing: numeric field wins, else amounts inside priceNote.
eq('priceRange: Thắng Lợi note 60–80k', L.courtPriceRange(thangLoi), { min: 60000, max: 80000 });
eq('priceRange: HT.LO sáng/tối note', L.courtPriceRange(htlo), { min: 60000, max: 80000 });
eq('priceRange: Văn Hiền note 65–100k', L.courtPriceRange(vanHien), { min: 65000, max: 100000 });
eq('priceRange: unknown price -> null', L.courtPriceRange(thanhNamC), null);
eq(
  'priceRange: numeric pricePerHour wins over the note',
  L.courtPriceRange(bareCourt({ pricePerHour: 70000, priceNote: '50.000đ/giờ' })),
  { min: 70000, max: 70000 },
);

// Price bands: range-overlap semantics; unknown price only matches 'all'.
check('band: 60–80k range matches ≤60k (touches the floor)', L.courtMatchesPriceBand(thangLoi, 'le60'));
check('band: 60–80k range matches 60–80k', L.courtMatchesPriceBand(thangLoi, 'mid'));
check('band: 60–80k range does NOT match >80k (never above 80k)', !L.courtMatchesPriceBand(thangLoi, 'gt80'));
check('band: 65–100k range does NOT match ≤60k', !L.courtMatchesPriceBand(vanHien, 'le60'));
check('band: 65–100k range matches 60–80k', L.courtMatchesPriceBand(vanHien, 'mid'));
check('band: 65–100k range matches >80k', L.courtMatchesPriceBand(vanHien, 'gt80'));
check('band: unknown price matches Mọi giá', L.courtMatchesPriceBand(thanhNamC, 'all'));
check('band: unknown price matches no priced band', !L.courtMatchesPriceBand(thanhNamC, 'le60'));

// Combined filter over the real seed data.
eq('filter: suggested courts total after Alobo import', sugg.length, 27);
eq(
  'filter: area Dĩ An keeps its 11 courts in order',
  L.filterCourts(sugg, { query: '', area: 'Dĩ An', priceBand: 'all' }).map((c) => c.name),
  [
    'Sân Cầu Lông Gia Hân', 'Sân Cầu Lông Huy Cường', 'Sân Cầu Lông Ao An',
    'Sân Cầu Lông Đông An 2', 'CLB Cầu Lông Chiêu Liêu', 'CLB Thể Thao Toriido',
    'TH Badminton', 'CLB Cầu Lông Đông Minh Sport', 'Cầu Lông HL Sport',
    'Streak Badminton', 'CLB Cầu Lông TPT Sport - Làng Đại Học',
  ],
);
eq(
  'filter: ≤60k over suggested (unknown prices excluded)',
  L.filterCourts(sugg, { query: '', area: 'Tất cả', priceBand: 'le60' }).map((c) => c.name),
  [
    'Sân Cầu Lông Liên Anh', 'Sân Cầu Lông Gia Hân', 'Sân Cầu Lông Ao An',
    'Sân Cầu Lông VSIP', 'CLB Cầu Lông Lê Vũ', 'CLB Cầu Lông & Pickleball Phúc Quân',
    'Hoàng Gia Pickleball - Badminton', 'JJ Sports Badminton', 'Sân Cầu Lông Đông An 2',
    'CLB Thể Thao Toriido', 'TH Badminton', 'CLB Cầu Lông Đông Minh Sport',
    'Cầu Lông HL Sport', 'Streak Badminton', 'CLB Cầu Lông TPT Sport - Làng Đại Học',
    'Sân Cầu Lông Hải Đăng Thuận An', 'Sân Cầu Lông YO TSB Thuận Giao',
    'Sân Cầu Lông Hải An', 'Sân Cầu Lông Minh Nhật', 'Sân Cầu Lông Bi Badminton',
    'Sân Cầu Lông Hùng Hải', 'Sân Cầu Lông Năm Trúc',
  ],
);
eq(
  'filter: query + area + band compose',
  L.filterCourts(sugg, { query: 'san cau long', area: 'Thuận An', priceBand: 'le60' }).map((c) => c.name),
  [
    'Sân Cầu Lông VSIP', 'Sân Cầu Lông Hải Đăng Thuận An',
    'Sân Cầu Lông YO TSB Thuận Giao', 'Sân Cầu Lông Hải An',
    'Sân Cầu Lông Minh Nhật', 'Sân Cầu Lông Bi Badminton',
    'Sân Cầu Lông Hùng Hải', 'Sân Cầu Lông Năm Trúc',
  ],
);
eq(
  'filter: saved courts by the 60–80k band',
  L.filterCourts(savedSeed, { query: '', area: 'Tất cả', priceBand: 'mid' }).map((c) => c.name),
  ['Sân Cầu Lông Thắng Lợi', 'HT.LO Badminton'],
);
eq(
  'filter: nothing matches -> empty list',
  L.filterCourts(sugg, { query: 'khong co san nay', area: 'Tất cả', priceBand: 'all' }),
  [],
);

// ------------------------------------------------------- featured slots
console.log('Featured (Nổi bật) slots');
eq(
  'featured: stable partition, featured first, order kept',
  L.featuredFirst([
    { name: 'a' }, { name: 'b', featured: true }, { name: 'c' },
    { name: 'd', featured: true }, { name: 'e', featured: false },
  ]).map((x) => x.name),
  ['b', 'd', 'a', 'c', 'e'],
);
eq('featured: none featured -> unchanged', L.featuredFirst([{ name: 'a' }, { name: 'b' }]).map((x) => x.name), ['a', 'b']);
eq('featured: empty -> empty', L.featuredFirst([]), []);
// Demo featured slots removed 2026-12-21 for the App Store build (ad
// sales deferred by the user) — mechanism stays, data carries no flags.
eq(
  'featured: no demo court slot in store data',
  sugg.filter((c) => c.featured).map((c) => c.name),
  [],
);
check(
  'featured: Gia Hân still listed in Dĩ An after filtering',
  L.filterCourts(sugg, { query: '', area: 'Dĩ An', priceBand: 'all' }).some(
    (c) => c.name === 'Sân Cầu Lông Gia Hân',
  ),
);
eq(
  'featured: no demo directory slots in store data',
  [...H.SHOPS, ...H.COACHES].filter((e) => e.featured).map((e) => e.id).sort(),
  [],
);

// ------------------------------------------------------- listing images
console.log('Listing images');
eq('images: https link is remote', L.isRemoteImageUri('https://x.supabase.co/storage/v1/object/public/listing-images/a/0.jpg'), true);
eq('images: http link is remote', L.isRemoteImageUri('http://a.b/c.jpg'), true);
eq('images: local file uri is not remote', L.isRemoteImageUri('file:///data/user/0/x.jpg'), false);
eq('images: storage path by listing + index', L.listingImagePath('sale_abc', 2), 'sale_abc/2.jpg');
eq('images: path back from public url', L.listingImagePathFromUrl('https://x.supabase.co/storage/v1/object/public/listing-images/sale_abc/2.jpg'), 'sale_abc/2.jpg');
eq('images: path from foreign url -> null', L.listingImagePathFromUrl('https://a.b/c.jpg'), null);
eq('images: normalize drops junk + dedupes', L.normalizeListingImages(['a', '', 3, 'a', null, 'b']), ['a', 'b']);
eq('images: normalize non-array -> []', L.normalizeListingImages(undefined), []);
eq('images: normalize caps at max', L.normalizeListingImages(['1', '2', '3', '4', '5', '6']).length, L.MAX_LISTING_IMAGES);
eq('images: remote filter keeps only urls', L.remoteListingImages(['file:///x.jpg', 'https://a/1.jpg']), ['https://a/1.jpg']);

// ------------------------------------------------------- account buckets
console.log('Account buckets (lưu theo tài khoản, 2026-12-03)');
const BASE = 'xep-tran-cau-long-expo:v1';
eq('bucket: khoá theo user id', L.bucketKeyFor(BASE, 'user-123'), 'xep-tran-cau-long-expo:v1:user:user-123');
eq('bucket: khách (null) dùng bucket guest', L.bucketKeyFor(BASE, null), 'xep-tran-cau-long-expo:v1:guest');
eq('bucket: user id rỗng -> guest', L.bucketKeyFor(BASE, '   '), 'xep-tran-cau-long-expo:v1:guest');
check(
  'bucket: hai tài khoản hai khoá khác nhau',
  L.bucketKeyFor(BASE, 'u-a') !== L.bucketKeyFor(BASE, 'u-b'),
);
check(
  'bucket: khoá tài khoản khác khoá khách và khác khoá legacy',
  L.bucketKeyFor(BASE, 'u-a') !== L.bucketKeyFor(BASE, null) && L.bucketKeyFor(BASE, 'u-a') !== BASE,
);
eq('bucket: normalize cắt khoảng trắng', L.normalizeUserId('  abc-1 '), 'abc-1');
eq('bucket: normalize null -> null', L.normalizeUserId(null), null);
eq('bucket: normalize số -> null', L.normalizeUserId(42), null);
eq('bucket: khoá dấu đã di trú', L.legacyMigratedKeyFor(BASE), 'xep-tran-cau-long-expo:v1:legacy-migrated');
// Quyết định di trú legacy: chỉ một lần, chỉ cho người đăng nhập đầu tiên.
eq(
  'migrate: đăng nhập lần đầu, chưa có bucket -> gán legacy',
  L.decideLegacyMigration({ hasLegacyData: true, alreadyMigrated: false, userId: 'u1', userBucketExists: false }),
  'assign',
);
eq(
  'migrate: chưa ai đăng nhập -> chờ, không đụng legacy',
  L.decideLegacyMigration({ hasLegacyData: true, alreadyMigrated: false, userId: null, userBucketExists: false }),
  'wait',
);
eq(
  'migrate: đã di trú rồi -> không làm lại (không gán cho tài khoản thứ hai)',
  L.decideLegacyMigration({ hasLegacyData: true, alreadyMigrated: true, userId: 'u2', userBucketExists: false }),
  'none',
);
eq(
  'migrate: không còn legacy -> none',
  L.decideLegacyMigration({ hasLegacyData: false, alreadyMigrated: false, userId: 'u1', userBucketExists: false }),
  'none',
);
eq(
  'migrate: bucket tài khoản đã có dữ liệu riêng -> không ghi đè, chỉ dọn legacy',
  L.decideLegacyMigration({ hasLegacyData: true, alreadyMigrated: false, userId: 'u1', userBucketExists: true }),
  'discard',
);
eq(
  'migrate: khách không bao giờ được gán legacy kể cả khi bucket khách trống',
  L.decideLegacyMigration({ hasLegacyData: true, alreadyMigrated: false, userId: '', userBucketExists: false }),
  'wait',
);

// ---------------------------------------------------------------- dialogText
console.log('Hộp thoại web (dialogText)');
eq('dialog: có nội dung -> tiêu đề + dòng trống + nội dung', L.dialogText('Xoá?', 'Xoá mục này?'), 'Xoá?\n\nXoá mục này?');
eq('dialog: không nội dung -> chỉ tiêu đề', L.dialogText('Đã sao chép'), 'Đã sao chép');
eq('dialog: nội dung rỗng -> chỉ tiêu đề', L.dialogText('Đã sao chép', ''), 'Đã sao chép');

// ------------------------------------------------- party sizes x4 / x5
console.log('Party sizes x4 / x5');
{
  eq('MAX_PARTY_SIZE is 5', L.MAX_PARTY_SIZE, 5);

  // x5 creates exactly 4 guest rows, numbered Bạn 1..Bạn 4.
  let xs = L.addHost([], 'Năm', 'male').players;
  const xHost = () => xs.find((p) => p.name === 'Năm');
  xs = L.setPartySize(xs, xHost().id, 5);
  const xGuests = L.guestsOf(xs, xHost().id);
  eq('x5: host partySize is 5', xHost().partySize, 5);
  eq('x5: exactly 4 guest rows', xGuests.length, 4);
  eq(
    'x5: guest labels numbered 1..4',
    xGuests.map((g) => g.name),
    ['Bạn 1 của Năm', 'Bạn 2 của Năm', 'Bạn 3 của Năm', 'Bạn 4 của Năm'],
  );

  // x4 creates exactly 3 guest rows.
  xs = L.setPartySize(xs, xHost().id, 4);
  eq('x4: exactly 3 guest rows', L.guestsOf(xs, xHost().id).length, 3);
  xs = L.setPartySize(xs, xHost().id, 5);

  // Requests above the max clamp to x5, never beyond.
  xs = L.setPartySize(xs, xHost().id, 9);
  eq('clamp: asking x9 lands on x5', xHost().partySize, 5);
  eq('clamp: still exactly 4 guest rows', L.guestsOf(xs, xHost().id).length, 4);

  // Per-guest gender/skill for slots 3 and 4 are remembered across a
  // shrink + regrow (this memory is what sync stores as guest_skills).
  const grown = L.guestsOf(xs, xHost().id);
  xs = L.setGuestGender(xs, grown[2].id, 'female');
  xs = L.setGuestSkill(xs, grown[2].id, 'TB');
  xs = L.setGuestGender(xs, grown[3].id, 'female');
  xs = L.setGuestSkill(xs, grown[3].id, 'Y');
  eq('x5: guestSkills memory holds all 4 slots', xHost().guestSkills.length, 4);
  eq('x5: guestSkills slot 3 remembered', xHost().guestSkills[2], 'TB');
  eq('x5: guestSkills slot 4 remembered', xHost().guestSkills[3], 'Y');
  eq('x5: guestGenders slot 4 remembered', xHost().guestGenders[3], 'female');
  xs = L.setPartySize(xs, xHost().id, 2);
  xs = L.setPartySize(xs, xHost().id, 5);
  const regrown = L.guestsOf(xs, xHost().id);
  eq('x5 regrow: slot 3 skill restored', regrown[2].skill, 'TB');
  eq('x5 regrow: slot 4 skill restored', regrown[3].skill, 'Y');
  eq('x5 regrow: slot 4 gender restored', regrown[3].gender, 'female');

  // Money: an x5 host pays exactly 5 equal slots; slotsOf lists 5 slots.
  const x5 = xs;
  eq('x5: slotsOf returns 5 slots', L.slotsOf(x5, xHost().id).length, 5);
  const solo = L.addHost([], 'Một', 'female').players;
  const all = [...x5, ...solo];
  const exp5 = {
    id: 'e_x5', name: 'Tiền sân', amount: 300000,
    participants: {
      [xHost().id]: { included: true, fixed: null },
      [solo[0].id]: { included: true, fixed: null },
    },
  };
  const shares5 = Object.fromEntries(
    L.computeExpenseShares(exp5, all).map((s) => [s.repId, s]),
  );
  eq('x5: host pays 5 of 6 slots', shares5[xHost().id].total, 250000);
  eq('x5: host own share is 1 slot', shares5[xHost().id].own, 50000);
  eq('x5: x1 player pays 1 slot', shares5[solo[0].id].total, 50000);
  eq('x5: money grand total exact', L.computeMoneyTotals([exp5], all).grandTotal, 300000);

  // Carry-over to a new session keeps the x5 party and all 4 guests.
  const carried5 = L.carryOverRoster(x5);
  const cHost = carried5.find((p) => p.name === 'Năm');
  eq('carry-over: partySize stays 5', cHost.partySize, 5);
  eq('carry-over: all 4 guests kept', L.guestsOf(carried5, cHost.id).length, 4);

  // Shrink guard (same rule the roster/money editors apply via
  // busyPlayerIds): shrinking must be blocked when a guest that would be
  // removed — slot 3 or slot 4 here — is on court.
  const shrinkBlocked = (players, hostId, newSize, matches) => {
    const busy = L.busyPlayerIds(matches);
    const removed = L.guestsOf(players, hostId).slice(newSize - 1);
    return removed.some((g) => busy.has(g.id));
  };
  const g4 = L.guestsOf(x5, xHost().id);
  const matchWith = (ids) => [{ id: 'mx', court: 1, teamA: ids.slice(0, 2), teamB: ids.slice(2, 4), round: 1 }];
  check(
    'guard: guest slot 4 on court blocks shrink x5 -> x4',
    shrinkBlocked(x5, xHost().id, 4, matchWith([g4[3].id, 'zz1', 'zz2', 'zz3'])),
  );
  check(
    'guard: guest slot 3 on court blocks shrink x5 -> x3',
    shrinkBlocked(x5, xHost().id, 3, matchWith([g4[2].id, 'zz1', 'zz2', 'zz3'])),
  );
  check(
    'guard: shrink allowed when only kept guests are on court',
    !shrinkBlocked(x5, xHost().id, 4, matchWith([g4[0].id, g4[1].id, g4[2].id, 'zz1'])),
  );
}

// ------------------------------------------------------- UGC report/block
console.log('UGC block author (App Store guideline 1.2)');
{
  let blocked = [];
  blocked = L.addBlockedAuthor(blocked, 'user-123', 'Người Lạ');
  eq('block by ownerId key', blocked[0].key, 'uid:user-123');
  check('blocked by uid even if name differs', L.isBlockedAuthor(blocked, 'user-123', 'Tên Khác'));
  check('other uid not blocked', !L.isBlockedAuthor(blocked, 'user-999', 'Người Lạ'));
  blocked = L.addBlockedAuthor(blocked, 'user-123', 'Người Lạ');
  eq('no duplicate block', blocked.length, 1);
  // Legacy posts without ownerId fall back to normalised author name.
  blocked = L.addBlockedAuthor(blocked, null, '  Anh   Ba ');
  check('legacy name block matches normalised', L.isBlockedAuthor(blocked, null, 'anh ba'));
  check('empty author never blocked', !L.isBlockedAuthor(blocked, null, ''));
  blocked = L.removeBlockedAuthor(blocked, 'uid:user-123');
  check('unblock works', !L.isBlockedAuthor(blocked, 'user-123', 'Người Lạ'));
  eq('authorKey empty without id/name', L.authorKey(null, '  '), '');
}

// ------------------------------------------------------- no demo featured
console.log('No demo featured slots in store data');
{
  const courts = S.seedSavedCourts();
  check('no featured demo court', courts.every((c) => !c.featured));
  check('no featured demo shop/coach', [...H.SHOPS, ...H.COACHES].every((e) => !e.featured));
  // Mechanism itself stays intact for a future paid slot.
  const ordered = L.featuredFirst([{ id: 'a' }, { id: 'b', featured: true }]);
  eq('featuredFirst mechanism intact', ordered[0].id, 'b');
}

// ------------------------------------------------- roster privacy by owner
console.log('Roster privacy (owner-only sync, chốt 2026-12-21)');
{
  // Only same bucket + same session syncs the private roster.
  eq('guest bucket never syncs roster', L.rosterSyncDecision(null, 'uid-a'), 'skip-guest');
  eq('no session never syncs roster', L.rosterSyncDecision('uid-a', null), 'skip-guest');
  eq('both guest never syncs roster', L.rosterSyncDecision(null, null), 'skip-guest');
  eq('other account bucket does not sync', L.rosterSyncDecision('uid-a', 'uid-b'), 'skip-mismatch');
  eq('own bucket + own session syncs', L.rosterSyncDecision('uid-a', 'uid-a'), 'sync');
  eq('blank ids treated as guest', L.rosterSyncDecision('  ', 'uid-a'), 'skip-guest');

  // Server rows: only the owner's rows survive; legacy rows without
  // owner_id (pre-SQL table) and other owners' rows are dropped.
  const rows = [
    { id: 'p1', owner_id: 'uid-a' },
    { id: 'p2', owner_id: 'uid-b' },
    { id: 'p3', owner_id: null },
    { id: 'p4' },
    { id: 'p5', owner_id: ' uid-a ' },
  ];
  eq(
    'filter keeps only owner rows',
    L.filterRosterRowsForOwner(rows, 'uid-a').map((r) => r.id),
    ['p1', 'p5'],
  );
  eq('filter for guest keeps nothing', L.filterRosterRowsForOwner(rows, null), []);

  // Sign-out cleanup: guest bucket copies of the signed-in roster are
  // removed (with their guest slots); guest-created players stay.
  const seed = S.seedRoster();
  const signedInIds = seed.map((p) => p.id);
  const ownGuestPlayer = { ...seed[1], id: 'guest-own-1', name: 'Bạn Khách Tự Tạo', guestOfId: null, partySize: 1 };
  const polluted = [...seed, ownGuestPlayer];
  const cleaned = L.cleanGuestRoster(polluted, signedInIds, S.seedRoster());
  eq('sign-out cleanup keeps only guest-created player', cleaned.map((p) => p.id), ['guest-own-1']);
  // Fully polluted guest bucket falls back to the neutral seed.
  const fallback = L.cleanGuestRoster(seed, signedInIds, S.seedRoster());
  eq(
    'fully polluted guest bucket falls back to neutral seed',
    L.hostsOf(fallback).map((h) => h.name),
    ['Người chơi 1', 'Người chơi 2', 'Người chơi 3', 'Người chơi 4',
     'Người chơi 5', 'Người chơi 6', 'Người chơi 7', 'Người chơi 8'],
  );
  // No signed-in roster -> guest roster untouched.
  eq('cleanGuestRoster no-op without signed-in ids', L.cleanGuestRoster(seed, [], []), seed);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
