import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { decode, encode } from 'base64-arraybuffer';
import * as FileSystem from 'expo-file-system/legacy';

import type { Gender, Player, RecruitPost, Skill } from './logic';
import { filterRosterRowsForOwner, isRemoteImageUri, listingImagePath, MAX_PARTY_SIZE, normalizeListingImages, normalizeSkill, normalizeSkills, normalizeUserId, recruitQrImagePath, remoteListingImages, rosterSyncDecision, serializeSkills } from './logic';
import type { AppData, SaleListing } from './store';
import { SYNC_META_KEY } from './storageKeys';
import { supabase } from './supabase';

// ---------------------------------------------------------------------------
// Đồng bộ đám mây (Supabase):
//   - Bài rao bán / pass đồ  -> bảng `listings`      (công khai, khách đọc được)
//   - Bài tuyển vãng lai     -> bảng `recruit_posts` (công khai, khách đọc được)
//   - Danh sách người chơi   -> bảng `roster_players` (RIÊNG từng tài khoản)
// (Sơ đồ bảng + RLS: xem ACCOUNTS_PLAN.md ở thư mục gốc project.)
//
// Nguyên tắc an toàn:
//   - Bài rao + tin tuyển: ĐỌC chạy cả khi CHƯA đăng nhập (anon key, chỉ
//     đọc — yêu cầu của anh 2026-12-03: khách mở app xem được bài rao/tin
//     tuyển).
//   - Roster là dữ liệu riêng của chủ tài khoản (chốt 2026-12-21, sau khi
//     đổi seed thành tên trung tính): khách và tài khoản khác KHÔNG được
//     kéo/hiển thị roster của chủ. Chỉ kéo/đẩy khi bucket đang hiển thị
//     và phiên đăng nhập là cùng một tài khoản, luôn lọc/gắn owner_id.
//     Server chưa chạy SQL thêm cột owner_id thì KHÔNG đẩy roster lên
//     bảng cũ (tránh làm lộ thêm) và không hợp nhất dòng nào từ server;
//     roster local giữ nguyên, bài rao/tin tuyển vẫn đồng bộ bình thường.
//   - ĐẨY dữ liệu lên (đăng bài/sửa/xoá) vẫn bắt buộc có phiên đăng nhập.
//   - Mọi lỗi mạng/server đều bị nuốt — dữ liệu trên máy luôn là chuẩn, app
//     không bao giờ kẹt vì đồng bộ.
//   - Trùng lặp hai máy sửa cùng lúc: last-write-wins theo cột updated_at.
//   - Xoá ở máy này sẽ xoá trên server và không bị "hồi sinh" khi kéo dữ
//     liệu về (dấu tombstone giữ trong máy cho tới khi server xác nhận).
// ---------------------------------------------------------------------------

const META_KEY = SYNC_META_KEY;

interface RowMeta {
  /** JSON của dòng dữ liệu (không gồm updated_at) ở lần đồng bộ gần nhất. */
  json: string;
  updatedAt: string;
}

interface TableMeta {
  synced: Record<string, RowMeta>;
  /** id -> thời điểm xoá trên máy này (chặn hồi sinh từ bản sao cũ trên server). */
  tombstones: Record<string, string>;
}

interface SyncMeta {
  listings: TableMeta;
  /**
   * Meta roster tách THEO CHỦ tài khoản: meta dùng chung mọi người như
   * trước sẽ khiến tài khoản mới "xoá hộ" roster của chủ cũ trên server
   * (dòng đã đồng bộ mà bucket này không có). Meta players kiểu cũ
   * (không rõ của ai) bị bỏ qua khi nạp — lần đồng bộ đầu theo chủ sẽ
   * upsert lại toàn bộ roster local, không xoá gì trên server.
   */
  playersByOwner: Record<string, TableMeta>;
  recruitPosts: TableMeta;
}

const emptyTableMeta = (): TableMeta => ({ synced: {}, tombstones: {} });
const emptyMeta = (): SyncMeta => ({
  listings: emptyTableMeta(),
  playersByOwner: {},
  recruitPosts: emptyTableMeta(),
});

function playersMetaFor(meta: SyncMeta, ownerId: string): TableMeta {
  if (!meta.playersByOwner[ownerId]) meta.playersByOwner[ownerId] = emptyTableMeta();
  return meta.playersByOwner[ownerId];
}

const cloneTableMeta = (m: TableMeta): TableMeta => JSON.parse(JSON.stringify(m)) as TableMeta;

async function loadMeta(): Promise<SyncMeta> {
  try {
    const raw = await AsyncStorage.getItem(META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SyncMeta>;
      return {
        listings: { ...emptyTableMeta(), ...(parsed.listings ?? {}) },
        playersByOwner:
          parsed.playersByOwner && typeof parsed.playersByOwner === 'object'
            ? parsed.playersByOwner
            : {},
        recruitPosts: { ...emptyTableMeta(), ...(parsed.recruitPosts ?? {}) },
      };
    }
  } catch {
    // meta hỏng -> coi như chưa đồng bộ gì, lần đẩy sau sẽ upsert lại từ đầu
  }
  return emptyMeta();
}

async function saveMeta(meta: SyncMeta): Promise<void> {
  try {
    await AsyncStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // không lưu được meta cũng không sao — lần sau đồng bộ lại
  }
}

// ------------------------------------------------------------ row mapping

interface ListingRow {
  id: string;
  title: string;
  price: number | null;
  condition: 'new' | 'used';
  seller_name: string;
  phone: string;
  note: string;
  sold: boolean;
  created_at: string;
  updated_at: string;
  /** Link ảnh tình trạng (chỉ link https). Optional vì server có thể chưa
   *  chạy SQL thêm cột — xem LISTINGS_CFG_NOIMG bên dưới. */
  images?: string[];
  /** Id tài khoản người đăng. Optional vì server có thể chưa chạy SQL
   *  thêm cột owner_id — xem LISTINGS_CFG_NOOWNER bên dưới. */
  owner_id?: string | null;
}

interface PlayerRow {
  id: string;
  name: string;
  gender: Gender;
  skill: Skill;
  party_size: number;
  guest_of_id: string | null;
  guest_genders: Gender[];
  guest_skills: Skill[];
  active: boolean;
  games: number;
  money_excluded: boolean;
  paid: boolean;
  updated_at: string;
  /** Id tài khoản chủ roster. Optional vì server có thể chưa chạy SQL
   *  thêm cột — khi đó app KHÔNG đẩy/kéo roster (xem đầu file). */
  owner_id?: string | null;
}

function listingToRow(l: SaleListing, updatedAt: string): ListingRow {
  return {
    id: l.id,
    title: l.title,
    price: l.price,
    condition: l.condition,
    seller_name: l.sellerName,
    phone: l.phone,
    note: l.note,
    sold: l.sold,
    created_at: l.createdAt,
    updated_at: updatedAt,
    // Cột images nằm CUỐI bảng (được ALTER TABLE thêm sau) — giữ images ở
    // cuối object này để rowJson khớp thứ tự khoá với dòng server trả về.
    // Chỉ đẩy link https: ảnh còn là file trên máy này không có ý nghĩa
    // với máy khác, nó sẽ được tải lên kho trước khi đẩy (xem pushAll).
    images: remoteListingImages(normalizeListingImages(l.images)),
    owner_id: l.ownerId ?? null,
  };
}

/** Bỏ các cột server chưa có (images/owner_id) khỏi dòng đẩy lên. */
function listingToRowVariant(
  l: SaleListing,
  updatedAt: string,
  opts: { images: boolean; owner: boolean },
): ListingRow {
  const row = listingToRow(l, updatedAt);
  if (!opts.images) delete row.images;
  if (!opts.owner) delete row.owner_id;
  return row;
}

function listingFromRow(r: ListingRow): SaleListing {
  return {
    ownerId: r.owner_id ?? null,
    id: r.id,
    title: r.title ?? '',
    price: r.price ?? null,
    condition: r.condition === 'new' ? 'new' : 'used',
    sellerName: r.seller_name ?? '',
    phone: r.phone ?? '',
    note: r.note ?? '',
    sold: !!r.sold,
    createdAt: r.created_at ?? '',
    images: remoteListingImages(normalizeListingImages(r.images)),
  };
}

// ------------------------------------------------------------ ảnh bài rao

/** Kho Supabase Storage chứa ảnh tình trạng của bài rao. */
const LISTING_IMAGES_BUCKET = 'listing-images';

/**
 * Đọc một ảnh "local" thành chuỗi base64 để tải lên kho.
 * - Native: ảnh là file trong thư mục của app -> đọc bằng expo-file-system.
 * - Web: không có documentDirectory; ảnh là URI blob:/data: do ImagePicker /
 *   ImageManipulator trả về -> fetch lấy ArrayBuffer rồi mã hoá base64.
 */
async function readImageBase64(uri: string): Promise<string> {
  if (Platform.OS === 'web') {
    const res = await fetch(uri);
    if (!res.ok) throw new Error(`fetch ảnh web thất bại: ${res.status}`);
    return encode(await res.arrayBuffer());
  }
  return FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
}

/** Tải một ảnh local lên kho; trả về link công khai, lỗi thì null. */
async function uploadListingImage(listingId: string, index: number, localUri: string): Promise<string | null> {
  if (!supabase) return null;
  try {
    const base64 = await readImageBase64(localUri);
    const path = listingImagePath(listingId, index);
    const { error } = await supabase.storage
      .from(LISTING_IMAGES_BUCKET)
      .upload(path, decode(base64), { contentType: 'image/jpeg', upsert: true });
    if (error) return null;
    return supabase.storage.from(LISTING_IMAGES_BUCKET).getPublicUrl(path).data.publicUrl;
  } catch {
    return null;
  }
}

/**
 * Tải mọi ảnh còn ở máy của các bài rao lên kho và thay bằng link server.
 * Trả về mảng MỚI nếu có ít nhất một ảnh tải thành công (để ghi ngược vào
 * store); không có gì thay đổi thì trả lại mảng cũ. Ảnh tải lỗi giữ nguyên
 * dạng local, lần đồng bộ sau sẽ thử lại.
 */
async function uploadPendingListingImages(listings: SaleListing[]): Promise<SaleListing[]> {
  if (!supabase) return listings;
  let anyChanged = false;
  const out: SaleListing[] = [];
  for (const l of listings) {
    const images = normalizeListingImages(l.images);
    if (!images.some((u) => !isRemoteImageUri(u))) {
      out.push(l);
      continue;
    }
    const next: string[] = [];
    let changed = false;
    for (let i = 0; i < images.length; i++) {
      const uri = images[i];
      if (isRemoteImageUri(uri)) {
        next.push(uri);
        continue;
      }
      const url = await uploadListingImage(l.id, i, uri);
      next.push(url ?? uri);
      if (url) changed = true;
    }
    out.push(changed ? { ...l, images: next } : l);
    if (changed) anyChanged = true;
  }
  return anyChanged ? out : listings;
}

/**
 * Tải ảnh mã QR nhóm Zalo còn ở máy của các tin tuyển lên kho (cùng bucket
 * với ảnh bài rao, thư mục recruit-qr/) và thay bằng link server. Quy ước
 * giống hệt uploadPendingListingImages: trả mảng MỚI khi có thay đổi.
 */
async function uploadPendingRecruitQr(posts: RecruitPost[]): Promise<RecruitPost[]> {
  if (!supabase) return posts;
  let anyChanged = false;
  const out: RecruitPost[] = [];
  for (const p of posts) {
    const qr = p.qrImage ?? '';
    if (!qr || isRemoteImageUri(qr)) {
      out.push(p);
      continue;
    }
    let url: string | null = null;
    try {
      const base64 = await readImageBase64(qr);
      const path = recruitQrImagePath(p.id);
      const { error } = await supabase.storage
        .from(LISTING_IMAGES_BUCKET)
        .upload(path, decode(base64), { contentType: 'image/jpeg', upsert: true });
      if (!error) {
        url = supabase.storage.from(LISTING_IMAGES_BUCKET).getPublicUrl(path).data.publicUrl;
      }
    } catch {
      url = null;
    }
    out.push(url ? { ...p, qrImage: url } : p);
    if (url) anyChanged = true;
  }
  return anyChanged ? out : posts;
}

interface RecruitRow {
  id: string;
  host_name: string;
  /** Cột cũ trên server: từ 2026-11-27 không còn dùng (thay bằng nhóm
   *  Zalo) nhưng vẫn gửi '' để giữ nguyên cấu trúc bảng. */
  phone: string;
  court_name: string;
  court_id: string | null;
  date: string;
  start_time: string;
  end_time: string;
  slots_needed: number;
  /** Một hoặc nhiều mức ngăn cách bằng dấu phẩy, VD "TBY,TB-". */
  skill: string;
  fee_per_person: number;
  note: string;
  closed: boolean;
  created_at: string;
  updated_at: string;
  /** Link nhóm Zalo + link ảnh mã QR (chỉ link https). Optional vì server
   *  có thể chưa chạy SQL thêm cột — xem RECRUIT_CFG_NOZALO bên dưới. */
  zalo_link?: string;
  qr_image?: string;
  /** Id tài khoản người đăng; optional như owner_id của listings. */
  owner_id?: string | null;
}

function recruitToRow(p: RecruitPost, updatedAt: string): RecruitRow {
  return {
    id: p.id,
    host_name: p.hostName,
    phone: '',
    court_name: p.courtName,
    court_id: p.courtId,
    date: p.date,
    start_time: p.startTime,
    end_time: p.endTime,
    slots_needed: p.slotsNeeded,
    skill: serializeSkills(p.skills),
    fee_per_person: p.feePerPerson,
    note: p.note,
    closed: p.closed,
    created_at: p.createdAt,
    updated_at: updatedAt,
    zalo_link: p.zaloLink ?? '',
    qr_image: p.qrImage && isRemoteImageUri(p.qrImage) ? p.qrImage : '',
    owner_id: p.ownerId ?? null,
  };
}

/** Bỏ các cột server chưa có (zalo_link/qr_image/owner_id) khỏi dòng đẩy lên. */
function recruitToRowVariant(
  p: RecruitPost,
  updatedAt: string,
  opts: { zalo: boolean; owner: boolean },
): RecruitRow {
  const row = recruitToRow(p, updatedAt);
  if (!opts.zalo) {
    delete row.zalo_link;
    delete row.qr_image;
  }
  if (!opts.owner) delete row.owner_id;
  return row;
}

function recruitFromRow(r: RecruitRow): RecruitPost {
  return {
    ownerId: r.owner_id ?? null,
    id: r.id,
    hostName: r.host_name ?? '',
    zaloLink: r.zalo_link ?? '',
    qrImage: r.qr_image ?? '',
    courtName: r.court_name ?? '',
    courtId: r.court_id ?? null,
    date: r.date ?? '',
    startTime: r.start_time ?? '',
    endTime: r.end_time ?? '',
    slotsNeeded: Math.max(1, Math.floor(r.slots_needed ?? 1)),
    skills: normalizeSkills(r.skill),
    feePerPerson: Math.max(0, Math.floor(r.fee_per_person ?? 0)),
    note: r.note ?? '',
    closed: !!r.closed,
    createdAt: r.created_at ?? '',
    updatedAt: r.updated_at ?? '',
  };
}

function playerToRow(p: Player, updatedAt: string, ownerId: string): PlayerRow {
  return {
    id: p.id,
    name: p.name,
    gender: p.gender,
    skill: p.skill,
    party_size: p.partySize,
    guest_of_id: p.guestOfId,
    guest_genders: [...(p.guestGenders ?? [])],
    guest_skills: [...(p.guestSkills ?? [])],
    active: p.active,
    games: p.games,
    money_excluded: p.moneyExcluded,
    paid: p.paid,
    updated_at: updatedAt,
    owner_id: ownerId,
  };
}

function playerFromRow(r: PlayerRow): Player {
  return {
    id: r.id,
    name: r.name ?? '',
    gender: r.gender === 'female' ? 'female' : 'male',
    skill: normalizeSkill(r.skill),
    partySize: Math.min(MAX_PARTY_SIZE, Math.max(1, r.party_size ?? 1)),
    guestOfId: r.guest_of_id ?? null,
    guestGenders: Array.isArray(r.guest_genders) ? r.guest_genders : [],
    guestSkills: Array.isArray(r.guest_skills) ? r.guest_skills.map((s) => normalizeSkill(s)) : [],
    active: r.active !== false,
    games: r.games ?? 0,
    moneyExcluded: !!r.money_excluded,
    paid: !!r.paid,
  };
}

/** JSON ổn định của một dòng (bỏ updated_at, sắp xếp khoá) để so sánh
 *  "có thay đổi không" — thứ tự cột server trả về khác thứ tự object
 *  client dựng (cột ALTER TABLE thêm sau nằm cuối bảng) nên phải chuẩn
 *  hoá, nếu không dòng nào cũng bị coi là "đã sửa". */
function rowJson(row: { updated_at: string }): string {
  const rest: Record<string, unknown> = { ...(row as Record<string, unknown>) };
  delete rest.updated_at;
  const sorted: Record<string, unknown> = {};
  Object.keys(rest)
    .sort()
    .forEach((k) => {
      sorted[k] = rest[k];
    });
  return JSON.stringify(sorted);
}

// ------------------------------------------------------------ push / pull

interface TableCfg<TItem, TRow extends { id: string; updated_at: string }> {
  table: string;
  toRow: (item: TItem, updatedAt: string) => TRow;
  fromRow: (row: TRow) => TItem;
  itemId: (item: TItem) => string;
  /** Lọc phía server khi kéo về (roster: chỉ dòng của đúng chủ). */
  selectEq?: { column: string; value: string };
  /** Lọc thêm phía client sau khi kéo (phòng RLS/cấu hình server sai). */
  filterRows?: (rows: TRow[]) => TRow[];
}

/**
 * True khi server chưa có cột tương ứng (chưa chạy SQL nâng cấp): đồng
 * bộ hạ xuống chế độ bỏ cột đó, chạy như cũ cho tới khi có cột.
 *   - listings.images: SQL ảnh bài rao
 *   - listings.owner_id / recruit_posts.owner_id: SQL App Store
 *     2026-12-21 (báo cáo/chặn + xoá tài khoản xoá luôn tin của mình)
 */
let listingsImagesColumnMissing = false;
let listingsOwnerColumnMissing = false;
let recruitOwnerColumnMissing = false;

const activeListingsCfg = (): TableCfg<SaleListing, ListingRow> => ({
  table: 'listings',
  toRow: (l, at) =>
    listingToRowVariant(l, at, {
      images: !listingsImagesColumnMissing,
      owner: !listingsOwnerColumnMissing,
    }),
  fromRow: listingFromRow,
  itemId: (l) => l.id,
});

/** Lỗi "server chưa có cột X" từ PostgREST (PGRST204 / schema cache). */
function isMissingColumnError(error: unknown, columnPattern: RegExp): boolean {
  const e = error as { code?: string; message?: string } | null;
  const msg = e?.message ?? '';
  return columnPattern.test(msg) && (e?.code === 'PGRST204' || /column|schema cache/i.test(msg));
}

/** Cấu hình đồng bộ roster cho MỘT chủ cụ thể: đẩy gắn owner_id = chủ,
 *  kéo chỉ lấy dòng của chủ (lọc cả server lẫn client). */
const playersCfgFor = (ownerId: string): TableCfg<Player, PlayerRow> => ({
  table: 'roster_players',
  toRow: (p, at) => playerToRow(p, at, ownerId),
  fromRow: playerFromRow,
  itemId: (p) => p.id,
  selectEq: { column: 'owner_id', value: ownerId },
  filterRows: (rows) => filterRosterRowsForOwner(rows, ownerId),
});

/**
 * True khi server chưa có hai cột zalo_link/qr_image: đồng bộ tin tuyển
 * chạy như cũ (không kèm link/QR) cho tới khi chạy SQL nâng cấp.
 */
let recruitZaloColumnsMissing = false;
const activeRecruitCfg = (): TableCfg<RecruitPost, RecruitRow> => ({
  table: 'recruit_posts',
  toRow: (p, at) =>
    recruitToRowVariant(p, at, {
      zalo: !recruitZaloColumnsMissing,
      owner: !recruitOwnerColumnMissing,
    }),
  fromRow: recruitFromRow,
  itemId: (p) => p.id,
});

async function pushTable<TItem, TRow extends { id: string; updated_at: string }>(
  cfg: TableCfg<TItem, TRow>,
  items: TItem[],
  meta: TableMeta,
): Promise<void> {
  if (!supabase) return;
  const now = new Date().toISOString();
  const upserts: TRow[] = [];
  const seen = new Set<string>();
  items.forEach((item) => {
    const id = cfg.itemId(item);
    seen.add(id);
    const json = rowJson(cfg.toRow(item, ''));
    if (meta.synced[id]?.json !== json) {
      upserts.push(cfg.toRow(item, now));
      meta.synced[id] = { json, updatedAt: now };
    }
    delete meta.tombstones[id];
  });
  const deletedIds = Object.keys(meta.synced).filter((id) => !seen.has(id));
  if (upserts.length > 0) {
    const { error } = await supabase.from(cfg.table).upsert(upserts);
    if (error) throw error;
  }
  if (deletedIds.length > 0) {
    const { error } = await supabase.from(cfg.table).delete().in('id', deletedIds);
    if (error) throw error;
    deletedIds.forEach((id) => {
      delete meta.synced[id];
      meta.tombstones[id] = now;
    });
  }
}

async function pullMergeTable<TItem, TRow extends { id: string; updated_at: string }>(
  cfg: TableCfg<TItem, TRow>,
  localItems: TItem[],
  meta: TableMeta,
): Promise<TItem[]> {
  if (!supabase) return localItems;
  let query = supabase.from(cfg.table).select('*');
  if (cfg.selectEq) query = query.eq(cfg.selectEq.column, cfg.selectEq.value);
  const { data, error } = await query;
  if (error) throw error;
  const fetchedRows = (data ?? []) as TRow[];
  const remoteRows = cfg.filterRows ? cfg.filterRows(fetchedRows) : fetchedRows;
  const remoteById = new Map(remoteRows.map((r) => [r.id, r]));
  const merged: TItem[] = [];
  const localIds = new Set<string>();

  localItems.forEach((item) => {
    const id = cfg.itemId(item);
    localIds.add(id);
    const localJson = rowJson(cfg.toRow(item, ''));
    const synced = meta.synced[id];
    const dirty = !synced || synced.json !== localJson;
    const remote = remoteById.get(id);
    if (remote) {
      const remoteJson = rowJson(remote);
      if (!dirty && synced && Date.parse(remote.updated_at) > Date.parse(synced.updatedAt)) {
        // Máy khác mới sửa gần hơn -> lấy bản trên server.
        merged.push(cfg.fromRow(remote));
        meta.synced[id] = { json: remoteJson, updatedAt: remote.updated_at };
      } else {
        merged.push(item);
      }
    } else if (synced && !dirty) {
      // Đã từng đồng bộ mà server không còn -> máy khác đã xoá, bỏ khỏi máy này.
      delete meta.synced[id];
    } else {
      // Mới tạo trên máy này hoặc có sửa chưa đẩy -> giữ lại, lát nữa sẽ đẩy lên.
      merged.push(item);
    }
  });

  remoteRows.forEach((remote) => {
    if (localIds.has(remote.id)) return;
    const tomb = meta.tombstones[remote.id];
    if (tomb && Date.parse(tomb) >= Date.parse(remote.updated_at)) {
      // Máy này đã xoá sau lần sửa cuối trên server -> đừng hồi sinh,
      // và xoá lại trên server cho chắc (nuốt lỗi).
      void supabase!.from(cfg.table).delete().eq('id', remote.id);
      return;
    }
    merged.push(cfg.fromRow(remote));
    meta.synced[remote.id] = { json: rowJson(remote), updatedAt: remote.updated_at };
    delete meta.tombstones[remote.id];
  });

  return merged;
}

// ------------------------------------------------------------ orchestration

interface StoreBridge {
  getData: () => AppData | null;
  /** Danh tính bucket đang hiển thị: user id; null = khách. */
  getUserId: () => string | null;
  /** Ghi dữ liệu đã hợp nhất từ server vào store local (roster chỉ của
   *  đúng chủ; khách/tài khoản khác nhận lại roster local nguyên vẹn). */
  applyShared: (listings: SaleListing[], players: Player[], recruitPosts: RecruitPost[]) => void;
}

let bridge: StoreBridge | null = null;
let started = false;
let pulling = false;
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let pendingData: AppData | null = null;
/** Chủ của bucket lúc pendingData được chụp — chống đẩy dữ liệu của
 *  người này dưới phiên đăng nhập của người khác khi đổi tài khoản nhanh. */
let pendingOwnerId: string | null = null;

/**
 * True khi server chưa có cột roster_players.owner_id (chưa chạy SQL
 * riêng tư roster): roster chỉ lưu local, tuyệt đối không đẩy lên bảng
 * cũ và không kéo dòng nào về. Khởi động lại app sau khi chạy SQL là
 * đồng bộ roster hoạt động trở lại.
 */
let rosterOwnerColumnMissing = false;

async function sessionUserId(): Promise<string | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return normalizeUserId(data.session?.user?.id);
  } catch {
    return null;
  }
}

async function pushAll(data: AppData, ownerId: string | null): Promise<void> {
  if (!supabase) return;
  try {
    // Ảnh chụp phải thuộc đúng phiên đang đăng nhập; lệch chủ (vừa đổi
    // tài khoản) thì bỏ vòng này — bucket mới sẽ tự đẩy dữ liệu của nó.
    const sessionUid = await sessionUserId();
    if (!sessionUid || rosterSyncDecision(ownerId, sessionUid) !== 'sync') return;
    const meta = await loadMeta();
    // Ảnh bài rao còn ở máy -> tải lên kho trước, ghi link ngược vào store
    // để từ nay bài rao chỉ giữ link server.
    const listings = await uploadPendingListingImages(data.listings);
    if (listings !== data.listings && bridge) {
      bridge.applyShared(listings, data.players, data.recruitPosts ?? []);
    }
    // Đẩy bài rao; server thiếu cột nào (images/owner_id) thì tắt cột đó
    // và đẩy lại — đồng bộ không kẹt trong lúc chờ chạy SQL nâng cấp.
    for (let attempt = 0; ; attempt++) {
      try {
        await pushTable(activeListingsCfg(), listings, meta.listings);
        break;
      } catch (e) {
        if (attempt < 2 && !listingsImagesColumnMissing && isMissingColumnError(e, /images/)) {
          listingsImagesColumnMissing = true;
        } else if (
          attempt < 2 &&
          !listingsOwnerColumnMissing &&
          isMissingColumnError(e, /owner_id/)
        ) {
          listingsOwnerColumnMissing = true;
        } else {
          throw e;
        }
      }
    }
    // Roster riêng của chủ: chỉ đẩy khi server đã có cột owner_id.
    // Thiếu cột -> bỏ qua roster (không hạ cấp đẩy lên bảng cũ làm lộ
    // tên thật), bài rao/tin tuyển vẫn đẩy bình thường. Lỗi roster cũng
    // không chặn các bảng còn lại; meta roster khôi phục như trước lỗi
    // để lần sau thử lại từ trạng thái đúng.
    if (!rosterOwnerColumnMissing) {
      const ownerMeta = playersMetaFor(meta, sessionUid);
      const metaBackup = cloneTableMeta(ownerMeta);
      try {
        await pushTable(playersCfgFor(sessionUid), data.players, ownerMeta);
      } catch (e) {
        meta.playersByOwner[sessionUid] = metaBackup;
        if (isMissingColumnError(e, /owner_id/)) rosterOwnerColumnMissing = true;
      }
    }
    // Ảnh mã QR nhóm Zalo còn ở máy -> tải lên kho trước, như ảnh bài rao.
    const recruitPosts = await uploadPendingRecruitQr(data.recruitPosts ?? []);
    if (recruitPosts !== (data.recruitPosts ?? []) && bridge) {
      bridge.applyShared(listings, data.players, recruitPosts);
    }
    // Đẩy tin tuyển; thiếu cột Zalo/owner_id thì tắt cột đó và đẩy lại.
    for (let attempt = 0; ; attempt++) {
      try {
        await pushTable(activeRecruitCfg(), recruitPosts, meta.recruitPosts);
        break;
      } catch (e) {
        if (
          attempt < 2 &&
          !recruitZaloColumnsMissing &&
          isMissingColumnError(e, /zalo_link|qr_image/)
        ) {
          recruitZaloColumnsMissing = true;
        } else if (
          attempt < 2 &&
          !recruitOwnerColumnMissing &&
          isMissingColumnError(e, /owner_id/)
        ) {
          recruitOwnerColumnMissing = true;
        } else {
          throw e;
        }
      }
    }
    await saveMeta(meta);
  } catch {
    // nuốt lỗi: dữ liệu local vẫn là chuẩn, lần thay đổi sau sẽ thử lại
  }
}

async function pullAndMerge(): Promise<void> {
  if (!supabase || !bridge || pulling) return;
  pulling = true;
  try {
    const current = bridge.getData();
    if (!current) return;
    const bucketUid = bridge.getUserId();
    const sessionUid = await sessionUserId();
    const meta = await loadMeta();
    const listings = await pullMergeTable(activeListingsCfg(), current.listings, meta.listings);
    // Roster: chỉ kéo khi bucket + phiên cùng một tài khoản. Khách và
    // tài khoản khác giữ nguyên roster local của bucket mình (mẫu trung
    // tính hoặc danh sách riêng), không nhận tên thật của chủ khác.
    let players = current.players;
    if (rosterSyncDecision(bucketUid, sessionUid) === 'sync' && sessionUid) {
      if (!rosterOwnerColumnMissing) {
        const ownerMeta = playersMetaFor(meta, sessionUid);
        const metaBackup = cloneTableMeta(ownerMeta);
        try {
          players = await pullMergeTable(playersCfgFor(sessionUid), current.players, ownerMeta);
        } catch (e) {
          // Server chưa có cột owner_id (hoặc lỗi mạng riêng roster):
          // giữ roster local, không hợp nhất gì từ bảng cũ.
          meta.playersByOwner[sessionUid] = metaBackup;
          if (isMissingColumnError(e, /owner_id/)) rosterOwnerColumnMissing = true;
          players = current.players;
        }
      }
    }
    const recruitPosts = await pullMergeTable(
      activeRecruitCfg(),
      current.recruitPosts ?? [],
      meta.recruitPosts,
    );
    // Đang kéo mà người dùng đổi tài khoản -> bỏ kết quả vòng này, vòng
    // refreshShared của bucket mới sẽ kéo lại đúng dữ liệu của nó.
    if (bridge.getUserId() !== bucketUid) return;
    await saveMeta(meta);
    bridge.applyShared(listings, players, recruitPosts);
    // Đẩy ngược những mục local mới hơn/chưa từng lên server — CHỈ khi
    // bucket + phiên cùng một tài khoản; khách chỉ đọc bài rao/tin tuyển.
    const after = bridge.getData();
    if (after && rosterSyncDecision(bucketUid, sessionUid) === 'sync') {
      await pushAll(after, bucketUid);
    }
  } catch {
    // nuốt lỗi như trên
  } finally {
    pulling = false;
  }
}

/**
 * Gắn đồng bộ vào store. Gọi một lần khi store sẵn sàng. Chưa cấu hình
 * Supabase thì hàm này không làm gì cả — app chạy offline y như hiện tại.
 * Bài rao/tin tuyển kéo về ngay cả khi chưa đăng nhập (khách xem chỉ
 * đọc); roster chỉ kéo cho đúng chủ đã đăng nhập. Mọi thay đổi phiên
 * (đăng nhập/đăng xuất) đều kéo lại một vòng.
 */
export function initSync(b: StoreBridge): void {
  bridge = b;
  if (!supabase || started) return;
  started = true;
  void pullAndMerge();
  supabase.auth.onAuthStateChange(() => {
    void pullAndMerge();
  });
}

/**
 * Store gọi sau khi đổi bucket theo tài khoản (đăng nhập/đăng xuất/đổi
 * người): kéo dữ liệu chung mới nhất về cho bucket vừa mở. Vòng kéo của
 * chính sync theo sự kiện auth có thể đã chạy với bucket cũ nên store
 * chủ động gọi thêm lần này; pullAndMerge tự chống chạy chồng.
 */
export function refreshShared(): void {
  void pullAndMerge();
}

/**
 * Store gọi sau mỗi lần dữ liệu thay đổi. Chỉ đẩy lên khi đã cấu hình và
 * đang đăng nhập; gom nhiều thay đổi liên tiếp thành một lần đẩy.
 */
export function notifyLocalChange(data: AppData): void {
  if (!supabase) return;
  pendingData = data;
  pendingOwnerId = bridge?.getUserId() ?? null;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    const snapshot = pendingData;
    const ownerId = pendingOwnerId;
    pendingData = null;
    pendingOwnerId = null;
    if (!snapshot) return;
    void pushAll(snapshot, ownerId);
  }, 900);
}
