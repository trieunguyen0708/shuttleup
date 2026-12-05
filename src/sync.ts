import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { decode, encode } from 'base64-arraybuffer';
import * as FileSystem from 'expo-file-system/legacy';

import type { Gender, Player, RecruitPost, Skill } from './logic';
import { isRemoteImageUri, listingImagePath, MAX_PARTY_SIZE, normalizeListingImages, normalizeSkill, normalizeSkills, recruitQrImagePath, remoteListingImages, serializeSkills } from './logic';
import type { AppData, SaleListing } from './store';
import { supabase } from './supabase';

// ---------------------------------------------------------------------------
// Đồng bộ đám mây (Supabase) cho ba loại dữ liệu DÙNG CHUNG của nhóm:
//   - Bài rao bán / pass đồ  -> bảng `listings`
//   - Danh sách người chơi   -> bảng `roster_players`
//   - Bài tuyển vãng lai     -> bảng `recruit_posts`
// (Sơ đồ bảng + RLS: xem ACCOUNTS_PLAN.md ở thư mục gốc project.)
//
// Nguyên tắc an toàn:
//   - ĐỌC dữ liệu chung chạy cả khi CHƯA đăng nhập (anon key, chỉ đọc —
//     yêu cầu của anh 2026-12-03: khách mở app phải xem được bài rao, tin
//     tuyển, danh sách thành viên; phía server RLS quyết định anon đọc
//     được gì, app không tự chặn).
//   - ĐẨY dữ liệu lên (đăng bài/sửa/xoá) vẫn bắt buộc có phiên đăng nhập.
//   - Mọi lỗi mạng/server đều bị nuốt — dữ liệu trên máy luôn là chuẩn, app
//     không bao giờ kẹt vì đồng bộ.
//   - Trùng lặp hai máy sửa cùng lúc: last-write-wins theo cột updated_at.
//   - Xoá ở máy này sẽ xoá trên server và không bị "hồi sinh" khi kéo dữ
//     liệu về (dấu tombstone giữ trong máy cho tới khi server xác nhận).
// ---------------------------------------------------------------------------

const META_KEY = 'xep-tran-cau-long-expo:sync-meta:v1';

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
  players: TableMeta;
  recruitPosts: TableMeta;
}

const emptyTableMeta = (): TableMeta => ({ synced: {}, tombstones: {} });
const emptyMeta = (): SyncMeta => ({
  listings: emptyTableMeta(),
  players: emptyTableMeta(),
  recruitPosts: emptyTableMeta(),
});

async function loadMeta(): Promise<SyncMeta> {
  try {
    const raw = await AsyncStorage.getItem(META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SyncMeta>;
      return {
        listings: { ...emptyTableMeta(), ...(parsed.listings ?? {}) },
        players: { ...emptyTableMeta(), ...(parsed.players ?? {}) },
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
  };
}

/** Như listingToRow nhưng bỏ hẳn cột images — dùng khi server chưa có cột. */
function listingToRowNoImages(l: SaleListing, updatedAt: string): ListingRow {
  const row = listingToRow(l, updatedAt);
  delete row.images;
  return row;
}

function listingFromRow(r: ListingRow): SaleListing {
  return {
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
  };
}

/** Như recruitToRow nhưng bỏ hai cột Zalo (server chưa chạy SQL thêm cột). */
function recruitToRowNoZalo(p: RecruitPost, updatedAt: string): RecruitRow {
  const row = recruitToRow(p, updatedAt);
  delete row.zalo_link;
  delete row.qr_image;
  return row;
}

function recruitFromRow(r: RecruitRow): RecruitPost {
  return {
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

function playerToRow(p: Player, updatedAt: string): PlayerRow {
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

/** JSON ổn định của một dòng (bỏ updated_at) để so sánh "có thay đổi không". */
function rowJson(row: { updated_at: string }): string {
  const rest: Record<string, unknown> = { ...(row as Record<string, unknown>) };
  delete rest.updated_at;
  return JSON.stringify(rest);
}

// ------------------------------------------------------------ push / pull

interface TableCfg<TItem, TRow extends { id: string; updated_at: string }> {
  table: string;
  toRow: (item: TItem, updatedAt: string) => TRow;
  fromRow: (row: TRow) => TItem;
  itemId: (item: TItem) => string;
}

const LISTINGS_CFG: TableCfg<SaleListing, ListingRow> = {
  table: 'listings',
  toRow: listingToRow,
  fromRow: listingFromRow,
  itemId: (l) => l.id,
};

const LISTINGS_CFG_NOIMG: TableCfg<SaleListing, ListingRow> = {
  table: 'listings',
  toRow: listingToRowNoImages,
  fromRow: listingFromRow,
  itemId: (l) => l.id,
};

/**
 * True khi server chưa có cột listings.images (chưa chạy SQL nâng cấp):
 * đồng bộ bài rao chạy như cũ, không kèm ảnh, cho tới khi có cột.
 */
let listingsImagesColumnMissing = false;
const activeListingsCfg = (): TableCfg<SaleListing, ListingRow> =>
  listingsImagesColumnMissing ? LISTINGS_CFG_NOIMG : LISTINGS_CFG;

function isMissingImagesColumnError(error: unknown): boolean {
  const e = error as { code?: string; message?: string } | null;
  const msg = e?.message ?? '';
  return /images/.test(msg) && (e?.code === 'PGRST204' || /column|schema cache/i.test(msg));
}

const PLAYERS_CFG: TableCfg<Player, PlayerRow> = {
  table: 'roster_players',
  toRow: playerToRow,
  fromRow: playerFromRow,
  itemId: (p) => p.id,
};

const RECRUIT_CFG: TableCfg<RecruitPost, RecruitRow> = {
  table: 'recruit_posts',
  toRow: recruitToRow,
  fromRow: recruitFromRow,
  itemId: (p) => p.id,
};

const RECRUIT_CFG_NOZALO: TableCfg<RecruitPost, RecruitRow> = {
  table: 'recruit_posts',
  toRow: recruitToRowNoZalo,
  fromRow: recruitFromRow,
  itemId: (p) => p.id,
};

/**
 * True khi server chưa có hai cột zalo_link/qr_image: đồng bộ tin tuyển
 * chạy như cũ (không kèm link/QR) cho tới khi chạy SQL nâng cấp.
 */
let recruitZaloColumnsMissing = false;
const activeRecruitCfg = (): TableCfg<RecruitPost, RecruitRow> =>
  recruitZaloColumnsMissing ? RECRUIT_CFG_NOZALO : RECRUIT_CFG;

function isMissingZaloColumnError(error: unknown): boolean {
  const e = error as { code?: string; message?: string } | null;
  const msg = e?.message ?? '';
  return /zalo_link|qr_image/.test(msg) && (e?.code === 'PGRST204' || /column|schema cache/i.test(msg));
}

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
  const { data, error } = await supabase.from(cfg.table).select('*');
  if (error) throw error;
  const remoteRows = (data ?? []) as TRow[];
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
  /** Ghi dữ liệu dùng chung (đã hợp nhất từ server) vào store local. */
  applyShared: (listings: SaleListing[], players: Player[], recruitPosts: RecruitPost[]) => void;
}

let bridge: StoreBridge | null = null;
let started = false;
let pulling = false;
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let pendingData: AppData | null = null;

async function hasSession(): Promise<boolean> {
  if (!supabase) return false;
  try {
    const { data } = await supabase.auth.getSession();
    return !!data.session;
  } catch {
    return false;
  }
}

async function pushAll(data: AppData): Promise<void> {
  if (!supabase) return;
  try {
    const meta = await loadMeta();
    // Ảnh bài rao còn ở máy -> tải lên kho trước, ghi link ngược vào store
    // để từ nay bài rao chỉ giữ link server.
    const listings = await uploadPendingListingImages(data.listings);
    if (listings !== data.listings && bridge) {
      bridge.applyShared(listings, data.players, data.recruitPosts ?? []);
    }
    try {
      await pushTable(activeListingsCfg(), listings, meta.listings);
    } catch (e) {
      if (!listingsImagesColumnMissing && isMissingImagesColumnError(e)) {
        // Server chưa có cột images: hạ xuống chế độ không-ảnh và đẩy lại,
        // để đồng bộ bài rao không kẹt trong lúc chờ chạy SQL nâng cấp.
        listingsImagesColumnMissing = true;
        await pushTable(LISTINGS_CFG_NOIMG, listings, meta.listings);
      } else {
        throw e;
      }
    }
    await pushTable(PLAYERS_CFG, data.players, meta.players);
    // Ảnh mã QR nhóm Zalo còn ở máy -> tải lên kho trước, như ảnh bài rao.
    const recruitPosts = await uploadPendingRecruitQr(data.recruitPosts ?? []);
    if (recruitPosts !== (data.recruitPosts ?? []) && bridge) {
      bridge.applyShared(listings, data.players, recruitPosts);
    }
    try {
      await pushTable(activeRecruitCfg(), recruitPosts, meta.recruitPosts);
    } catch (e) {
      if (!recruitZaloColumnsMissing && isMissingZaloColumnError(e)) {
        // Server chưa có cột Zalo: hạ xuống chế độ không-Zalo và đẩy lại.
        recruitZaloColumnsMissing = true;
        await pushTable(RECRUIT_CFG_NOZALO, recruitPosts, meta.recruitPosts);
      } else {
        throw e;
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
    const meta = await loadMeta();
    const listings = await pullMergeTable(activeListingsCfg(), current.listings, meta.listings);
    const players = await pullMergeTable(PLAYERS_CFG, current.players, meta.players);
    const recruitPosts = await pullMergeTable(
      activeRecruitCfg(),
      current.recruitPosts ?? [],
      meta.recruitPosts,
    );
    await saveMeta(meta);
    bridge.applyShared(listings, players, recruitPosts);
    // Đẩy ngược những mục local mới hơn/chưa từng lên server — CHỈ khi
    // đang đăng nhập; khách thì phần kéo về ở trên là đủ (chỉ đọc).
    const after = bridge.getData();
    if (after && (await hasSession())) await pushAll(after);
  } catch {
    // nuốt lỗi như trên
  } finally {
    pulling = false;
  }
}

/**
 * Gắn đồng bộ vào store. Gọi một lần khi store sẵn sàng. Chưa cấu hình
 * Supabase thì hàm này không làm gì cả — app chạy offline y như hiện tại.
 * Kéo dữ liệu chung về ngay cả khi chưa đăng nhập (khách xem chỉ đọc);
 * mọi thay đổi phiên (đăng nhập/đăng xuất) đều kéo lại một vòng.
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
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    const snapshot = pendingData;
    pendingData = null;
    if (!snapshot) return;
    void (async () => {
      if (await hasSession()) await pushAll(snapshot);
    })();
  }, 900);
}
