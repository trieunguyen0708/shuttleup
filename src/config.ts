// ---------------------------------------------------------------------------
// Cấu hình Supabase cho tính năng TÀI KHOẢN NHÓM (đăng nhập + đồng bộ đám mây).
//
// ĐÃ ĐIỀN 2026-11-21: project "xeptran" (ref qykjarbgiuwspajayiup, Singapore,
// gói Free) do anh tự tạo bằng tài khoản Supabase của anh; 3 bảng + RLS +
// hàm delete_current_user đã chạy SQL xong cùng ngày.
//
// Khi đã tạo project Supabase (xem ACCOUNTS_PLAN.md ở thư mục gốc project):
//   1. Vào trang Supabase Dashboard → chọn project của nhóm
//   2. Mở Settings → API
//   3. Copy "Project URL" dán vào SUPABASE_URL
//      Copy "anon / public key" dán vào SUPABASE_ANON_KEY
// Cả hai giá trị này đều là thông tin công khai phía client (anon key an toàn
// vì dữ liệu được bảo vệ bằng Row Level Security phía server) — không phải
// mật khẩu bí mật, có thể để ngay trong mã nguồn.
// ---------------------------------------------------------------------------

export const SUPABASE_URL = 'https://qykjarbgiuwspajayiup.supabase.co';
export const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF5a2phcmJnaXV3c3BhamF5aXVwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUyMTkzODMsImV4cCI6MjExMDc5NTM4M30.lYnc1RaDIoJ2jSYEyJonercvWoYKKMlDV4d9aifmbIQ';

/** Đã điền đủ URL + anon key hay chưa. Chưa điền thì mọi tính năng tài khoản tắt. */
export const isSupabaseConfigured =
  SUPABASE_URL.trim().length > 0 && SUPABASE_ANON_KEY.trim().length > 0;

/**
 * Email tài khoản ADMIN (anh Triệu) — yêu cầu của anh 2026-11-27: bài
 * đăng pass đồ CHỈ admin mới xoá được; thành viên muốn gỡ bài phải liên
 * hệ admin. Bảo mật hai lớp: (1) app chỉ mở nút xoá khi đang đăng nhập
 * đúng tài khoản này; (2) máy chủ Supabase cũng chỉ cho tài khoản này
 * xoá bài (RLS policy "listings_delete_admin_only" — xem file SQL
 * sql_listings_delete_admin_only.sql). Đây là tài khoản app anh đã tạo
 * 2026-11-21, KHÔNG phải email tài khoản Expo.
 */
export const ADMIN_EMAIL = 'trieunguyen0708@gmail.com';

/**
 * CỜ BẬT/TẮT CÁCH ĐĂNG NHẬP — bản store đầu tiên (2026-12-21) CHỈ mở
 * đăng nhập email + chế độ khách:
 *   - Google/Facebook/Apple: provider phía Supabase CHƯA cấu hình, nút
 *     bấm vào sẽ lỗi. Ngoài ra Apple guideline 4.8: app iOS cho đăng nhập
 *     bằng dịch vụ bên thứ ba (Google/Facebook) thì BẮT BUỘC có thêm
 *     "Đăng nhập bằng Apple" chạy thật. Chưa đủ cả hai điều kiện nên ẩn.
 *   - Số điện thoại OTP: chưa nối nhà cung cấp SMS (Twilio trả phí).
 * Code đường đăng nhập (src/auth.tsx: signInWithOAuth/signInWithPhone)
 * GIỮ NGUYÊN. Cách bật lại: cấu hình provider trong Supabase Dashboard
 * (Authentication → Providers; Apple cần Services ID + key từ tài khoản
 * Apple Developer), test đăng nhập thật trên máy, rồi đổi cờ dưới đây
 * thành true và phát hành bản mới.
 */
export const SHOW_SOCIAL_LOGIN = false;
export const SHOW_PHONE_LOGIN = false;

/**
 * URL công khai dự kiến sau khi host (điền vào App Store Connect):
 * privacy-policy.html + support.html ở thư mục gốc project. Tên miền
 * xeptran.vn chưa xác nhận hoạt động — host xong phải mở thử hai link
 * này ở chế độ ẩn danh trước khi nộp duyệt.
 */
export const PRIVACY_POLICY_URL = 'https://xeptran.vn/chinh-sach-bao-mat.html';
export const SUPPORT_URL = 'https://xeptran.vn/ho-tro.html';
