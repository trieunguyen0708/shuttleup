import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

import type { BlockedAuthor, Expense, Match, Player, RecruitPost } from './logic';
import {
  bucketKeyFor,
  cleanGuestRoster,
  convertLegacyTbMinus,
  convertTbyPlus,
  decideLegacyMigration,
  legacyMigratedKeyFor,
  normalizeListingImages,
  normalizePlayerSkills,
  normalizeSkills,
  normalizeUserId,
  todayISO,
} from './logic';

/**
 * Chuẩn hoá một tin tuyển từ dữ liệu lưu/đồng bộ: bản cũ lưu một mức ở
 * trường `skill`, bản mới lưu nhiều mức ở `skills` (2026-11-27).
 */
function normalizeRecruitPost(p: RecruitPost): RecruitPost {
  const raw = p as unknown as {
    skills?: unknown;
    skill?: unknown;
    zaloLink?: unknown;
    qrImage?: unknown;
  };
  return {
    ...p,
    skills: normalizeSkills(raw.skills ?? raw.skill),
    zaloLink: typeof raw.zaloLink === 'string' ? raw.zaloLink : '',
    qrImage: typeof raw.qrImage === 'string' ? raw.qrImage : '',
  };
}
import type { Booking, SavedCourt } from './seed';
import { seedRoster, seedSavedCourts } from './seed';
import type { DirectoryEntry } from './shops';
import { STORAGE_KEY } from './storageKeys';
import { supabase } from './supabase';
import { initSync, notifyLocalChange, refreshShared } from './sync';

export interface SessionState {
  date: string; // yyyy-mm-dd
  courts: number;
}

/** One item posted for sale / pass-on in the Shop board. */
export interface SaleListing {
  id: string;
  title: string;
  price: number | null;
  condition: 'new' | 'used';
  sellerName: string;
  phone: string;
  note: string;
  /** Ảnh tình trạng món đồ: link server (https) hoặc file local chờ tải lên. */
  images: string[];
  sold: boolean;
  createdAt: string; // yyyy-mm-dd
  /**
   * Id tài khoản Supabase của người đăng (cột owner_id phía server).
   * null/thiếu = bài cũ trước 2026-12-21 — báo cáo/chặn chạy theo tên.
   */
  ownerId?: string | null;
}

export interface AppData {
  version: 1;
  session: SessionState;
  players: Player[];
  matches: Match[];
  pairCounts: Record<string, number>;
  roundCounter: number;
  expenses: Expense[];
  savedCourts: SavedCourt[];
  bookings: Booking[];
  /** User-given star ratings (1–5), keyed "coach:<id>" / "str:<id>". */
  userRatings: Record<string, number>;
  /** User-added directory entries for the classes group. */
  customCoaches: DirectoryEntry[];
  /** User-added directory entries for the stringing group. */
  customStringers: DirectoryEntry[];
  /** Built-in directory entries the user hid, keyed like userRatings. */
  hiddenDirEntries: string[];
  /** Shop board: items posted for sale / pass-on. */
  listings: SaleListing[];
  /** Tuyển vãng lai board: posts looking for extra drop-in players. */
  recruitPosts: RecruitPost[];
  /**
   * Người đăng đã bị chặn trên máy này (Apple guideline 1.2): tin của họ
   * bị ẩn khỏi bảng rao/tuyển. Chỉ lưu local trong bucket của tài khoản
   * đang dùng, KHÔNG đồng bộ lên server.
   */
  blockedAuthors: BlockedAuthor[];
  /**
   * Skill-scale version: 3 = five-level scale, 'TBY+' removed
   * (2026-11-27; holders land on 'TBY'). Version 2 was the six-level
   * scale with 'TBY+' (2026-11-21); saves older than that hold 'TB-'
   * where it meant the old 'TBY+' level. Each step converts once.
   */
  skillScaleV?: number;
}

/**
 * Khoá gốc của dữ liệu app. Từ 2026-12-03 dữ liệu KHÔNG còn lưu thẳng ở
 * khoá này nữa mà tách theo tài khoản (yêu cầu của anh): mỗi tài khoản
 * một bucket `${STORAGE_KEY}:user:<id>`, khách dùng `${STORAGE_KEY}:guest`
 * (xem bucketKeyFor trong logic.ts). Khoá gốc chỉ còn là nơi chứa dữ liệu
 * CŨ (legacy) chờ di trú cho tài khoản đầu tiên đăng nhập sau cập nhật.
 */
const LEGACY_MIGRATED_KEY = legacyMigratedKeyFor(STORAGE_KEY);

export function defaultData(): AppData {
  return {
    version: 1,
    session: { date: todayISO(), courts: 2 },
    players: seedRoster(),
    matches: [],
    pairCounts: {},
    roundCounter: 0,
    expenses: [],
    savedCourts: seedSavedCourts(),
    bookings: [],
    userRatings: {},
    customCoaches: [],
    customStringers: [],
    hiddenDirEntries: [],
    listings: [],
    recruitPosts: [],
    blockedAuthors: [],
    skillScaleV: 3,
  };
}

interface Store {
  data: AppData | null;
  update: (fn: (d: AppData) => AppData) => void;
}

const Ctx = createContext<Store>({ data: null, update: () => {} });

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData | null>(null);
  const dataRef = useRef<AppData | null>(null);
  /** Danh tính đang hiển thị: user id Supabase; null = khách chưa đăng nhập. */
  const identityRef = useRef<string | null>(null);
  /** Khoá AsyncStorage của bucket đang hiển thị — mọi lần ghi đều vào đây. */
  const activeKeyRef = useRef<string>(bucketKeyFor(STORAGE_KEY, null));
  /** Số thứ tự lần nạp bucket: lần bắt đầu sau thắng, chống đua khi đổi tài khoản liên tiếp. */
  const loadGenRef = useRef(0);
  /** Danh tính đang được nạp dở (để bỏ qua sự kiện auth trùng lặp). */
  const loadingForRef = useRef<{ uid: string | null } | null>(null);
  const syncReadyRef = useRef(false);

  const persist = (next: AppData) => {
    AsyncStorage.setItem(activeKeyRef.current, JSON.stringify(next)).catch(() => {});
  };

  // Cloud sync writes merged data back into the store: listings + recruit
  // posts are public; roster is private per account owner, so for guest /
  // other accounts sync passes this bucket's local roster back unchanged.
  // No-op effect on data behaviour when Supabase is not configured.
  const applyShared = (listings: SaleListing[], players: Player[], recruitPosts: RecruitPost[]) => {
    const current = dataRef.current;
    if (!current) return;
    const next: AppData = {
      ...current,
      listings: (listings ?? []).map((l) => ({ ...l, images: normalizeListingImages(l.images) })),
      players: normalizePlayerSkills(players),
      recruitPosts: (recruitPosts ?? []).map(normalizeRecruitPost),
    };
    dataRef.current = next;
    setData(next);
    persist(next);
  };

  /**
   * Parse + chuẩn hoá dữ liệu thô của MỘT bucket: gộp lên mặc định (trường
   * thêm ở bản sau không bao giờ undefined), chuẩn hoá roster/tin tuyển và
   * chuyển thang kỹ năng một lần (ghi ngược vào đúng khoá bucket đó).
   */
  const hydrate = (raw: string | null, key: string): AppData => {
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as AppData;
        if (parsed && parsed.version === 1 && Array.isArray(parsed.players)) {
          // Merge over defaults so fields added in later versions
          // (ratings, custom entries, listings…) are never undefined
          // for data saved by an older build.
          const merged: AppData = { ...defaultData(), ...parsed };
          merged.players = normalizePlayerSkills(merged.players);
          // Bản lưu cũ chưa có trường ảnh cho bài rao -> bổ sung mảng rỗng.
          merged.listings = (merged.listings ?? []).map((l) => ({
            ...l,
            images: normalizeListingImages(l.images),
          }));
          // Tin tuyển cũ: một mức ở trường `skill` (có thể còn 'TBY+'
          // đã bị bỏ) -> chuyển sang `skills` nhiều mức, tự hạ về 'TBY'.
          merged.recruitPosts = (merged.recruitPosts ?? []).map(normalizeRecruitPost);
          // Danh sách chặn người đăng (thêm 2026-12-21): bản lưu cũ chưa
          // có trường này -> mảng rỗng; lọc bỏ mục hỏng nếu có.
          merged.blockedAuthors = Array.isArray(merged.blockedAuthors)
            ? merged.blockedAuthors.filter(
                (b) => b && typeof b.key === 'string' && typeof b.label === 'string',
              )
            : [];
          if (parsed.skillScaleV !== 3) {
            // Saves older than the six-level scale (v1 / no stamp) hold
            // 'TB-' where it meant the old 'TBY+' level — convert those
            // first, then fold everyone who held 'TBY+' (removed from
            // the scale on 2026-11-27) into 'TBY'. Runs exactly once:
            // stamp v3 and persist so it never repeats.
            if (parsed.skillScaleV !== 2) {
              merged.players = convertLegacyTbMinus(merged.players);
            }
            merged.players = convertTbyPlus(merged.players);
            merged.skillScaleV = 3;
            AsyncStorage.setItem(key, JSON.stringify(merged)).catch(() => {});
          }
          return merged;
        }
      } catch {
        // dữ liệu hỏng -> rơi xuống mặc định như cài mới
      }
    }
    return defaultData();
  };

  /**
   * Di trú dữ liệu legacy cho tài khoản `uid` (quyết định thuần ở
   * decideLegacyMigration): gán bản cũ cho tài khoản đầu tiên đăng nhập
   * sau cập nhật — chính là chủ máy — rồi dọn khoá cũ để không tài khoản
   * thứ hai nào nhận trùng. Chưa đăng nhập thì không đụng vào legacy.
   */
  const runLegacyMigration = async (uid: string): Promise<void> => {
    try {
      const userKey = bucketKeyFor(STORAGE_KEY, uid);
      const [legacyRaw, marker, userRaw] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEY),
        AsyncStorage.getItem(LEGACY_MIGRATED_KEY),
        AsyncStorage.getItem(userKey),
      ]);
      const action = decideLegacyMigration({
        hasLegacyData: !!legacyRaw,
        alreadyMigrated: !!marker,
        userId: uid,
        userBucketExists: !!userRaw,
      });
      if (action === 'assign' && legacyRaw) {
        await AsyncStorage.setItem(userKey, legacyRaw);
        await AsyncStorage.setItem(LEGACY_MIGRATED_KEY, uid);
        await AsyncStorage.removeItem(STORAGE_KEY);
      } else if (action === 'discard') {
        await AsyncStorage.setItem(LEGACY_MIGRATED_KEY, uid);
        await AsyncStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // lỗi lưu trữ: bỏ qua, lần đăng nhập sau sẽ thử lại
    }
  };

  /**
   * Chế độ KHÔNG có Supabase (offline thuần): không có khái niệm tài khoản
   * nên gán legacy cho bucket khách một lần để dữ liệu cũ không bị khuất.
   */
  const migrateLegacyToGuestLocal = async (): Promise<void> => {
    try {
      const guestKey = bucketKeyFor(STORAGE_KEY, null);
      const [legacyRaw, marker, guestRaw] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEY),
        AsyncStorage.getItem(LEGACY_MIGRATED_KEY),
        AsyncStorage.getItem(guestKey),
      ]);
      if (legacyRaw && !marker && !guestRaw) {
        await AsyncStorage.setItem(guestKey, legacyRaw);
        await AsyncStorage.setItem(LEGACY_MIGRATED_KEY, 'local');
        await AsyncStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // bỏ qua như trên
    }
  };

  /**
   * Nạp bucket của một danh tính và đưa lên màn hình. Đăng xuất -> nạp
   * bucket khách (trống/mới của máy này); đăng nhập -> nạp bucket của
   * đúng tài khoản đó. Bucket của người khác không bao giờ bị đụng vào.
   */
  const loadForIdentity = async (rawUid: unknown): Promise<void> => {
    const uid = normalizeUserId(rawUid);
    // Đăng xuất (có tài khoản -> khách): ghi nhớ id roster của tài khoản
    // vừa rời đi để dọn bản sao của nó khỏi bucket khách (các bản cũ từng
    // kéo roster chung về bucket khách). Bucket tài khoản giữ nguyên.
    const prevUid = identityRef.current;
    const prevPlayerIds =
      prevUid && !uid && dataRef.current ? dataRef.current.players.map((pl) => pl.id) : [];
    const gen = ++loadGenRef.current;
    loadingForRef.current = { uid };
    try {
      if (supabase) {
        if (uid) await runLegacyMigration(uid);
      } else {
        await migrateLegacyToGuestLocal();
      }
      const key = bucketKeyFor(STORAGE_KEY, uid);
      let raw: string | null = null;
      try {
        raw = await AsyncStorage.getItem(key);
      } catch {
        raw = null;
      }
      if (gen !== loadGenRef.current) return; // đã có lần nạp mới hơn
      const next = hydrate(raw, key);
      if (!uid && prevPlayerIds.length > 0) {
        const cleaned = cleanGuestRoster(next.players, prevPlayerIds, seedRoster());
        if (cleaned.length !== next.players.length || cleaned.some((pl, i) => pl.id !== next.players[i]?.id)) {
          next.players = cleaned;
          AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
        }
      }
      identityRef.current = uid;
      activeKeyRef.current = key;
      dataRef.current = next;
      setData(next);
      if (!syncReadyRef.current) {
        syncReadyRef.current = true;
        initSync({
          getData: () => dataRef.current,
          getUserId: () => identityRef.current,
          applyShared,
        });
      } else {
        // Vừa đổi người dùng -> kéo dữ liệu chung mới nhất cho bucket này.
        refreshShared();
      }
    } finally {
      if (loadingForRef.current?.uid === uid) loadingForRef.current = null;
    }
  };

  useEffect(() => {
    let alive = true;
    // Nghe thay đổi đăng nhập TRƯỚC lần nạp đầu và TRƯỚC initSync, để
    // store luôn đổi bucket xong xuôi rồi sync mới kéo dữ liệu chung về
    // (sync cũng nghe sự kiện auth nhưng đăng ký sau, chạy sau).
    let unsub: (() => void) | null = null;
    if (supabase) {
      const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
        const nextUid = normalizeUserId(session?.user?.id);
        if (nextUid === identityRef.current && dataRef.current) return; // làm mới token…
        if (loadingForRef.current?.uid === nextUid) return; // đang nạp đúng danh tính này
        void loadForIdentity(nextUid);
      });
      unsub = () => sub.subscription.unsubscribe();
    }
    (async () => {
      let uid: string | null = null;
      if (supabase) {
        try {
          const { data } = await supabase.auth.getSession();
          uid = normalizeUserId(data.session?.user?.id);
        } catch {
          uid = null;
        }
      }
      if (!alive) return;
      if (loadingForRef.current?.uid === uid) return;
      if (identityRef.current === uid && dataRef.current) return;
      await loadForIdentity(uid);
    })();
    return () => {
      alive = false;
      unsub?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = (fn: (d: AppData) => AppData) => {
    const current = dataRef.current;
    if (!current) return;
    const next = fn(current);
    dataRef.current = next;
    setData(next);
    persist(next);
    // Fire-and-forget cloud sync (no-op unless configured + signed in).
    notifyLocalChange(next);
  };

  return <Ctx.Provider value={{ data, update }}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  return useContext(Ctx);
}
