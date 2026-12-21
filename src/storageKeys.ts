// Khoá AsyncStorage dùng chung giữa store / sync / auth.
// Tách riêng để auth.tsx xoá được bucket local của tài khoản khi người
// dùng xoá tài khoản (App Store 5.1.1(v)) mà không tạo vòng import.

/** Khoá gốc dữ liệu app; bucket theo tài khoản = `${key}:user:<id>`, khách = `${key}:guest`. */
export const STORAGE_KEY = 'xep-tran-cau-long-expo:v1';

/** Khoá meta đồng bộ (dấu vết dòng đã đồng bộ + tombstone) trong src/sync.ts. */
export const SYNC_META_KEY = 'xep-tran-cau-long-expo:sync-meta:v1';
