# Kế hoạch Tài khoản nhóm & Đồng bộ đám mây (Supabase)

> **CẬP NHẬT 2026-12-21 — roster là dữ liệu RIÊNG theo chủ tài khoản.**
> Phần mô tả `roster_players` là dữ liệu chung đọc/ghi mọi thành viên ở dưới
> đã bị thay thế: khách và tài khoản khác không được đọc roster của chủ.
> SQL chuẩn: `sql_roster_private_owner.sql` (thư mục files của goal cầu lông,
> chạy SAU `sql_app_store_ugc_delete_account.sql`). Không chạy lại policy
> "thành viên đọc ghi roster" hay `sql_public_read_guests.sql` phần roster.
> Bài rao + tin tuyển vẫn công khai như cũ; bài pass đồ chỉ admin xoá.

Trạng thái: **phần app đã xây xong nền tảng** (đăng nhập 4 cách + đồng bộ),
chưa nối backend thật. Khi chưa điền cấu hình, app chạy offline y như hiện tại.

Các file liên quan trong app:

| File | Vai trò |
| --- | --- |
| `src/config.ts` | Chỗ điền `SUPABASE_URL` + `SUPABASE_ANON_KEY` (đang để trống) |
| `src/supabase.ts` | Tạo client Supabase, lưu phiên đăng nhập bằng AsyncStorage |
| `src/auth.tsx` | `AuthProvider`/`useAuth`: email, Google, Facebook, SĐT (OTP) |
| `src/AuthSection.tsx` | Thẻ "👤 Tài khoản nhóm" trên màn hình chính |
| `src/sync.ts` | Đồng bộ 3 bảng dùng chung; lỗi mạng bị bỏ qua, dữ liệu máy luôn là chuẩn |

---

## 1. Mô hình dữ liệu — một không gian chung cho cả nhóm

Đợt 1 chỉ đồng bộ **3 loại dữ liệu dùng chung**. Mọi tài khoản đã đăng nhập
đều đọc/ghi cùng một bộ dữ liệu (chưa chia nhiều nhóm con):

- **Bài rao bán / pass đồ** → bảng `listings`
- **Danh sách người chơi** (gồm cả khách "Bạn của X") → bảng `roster_players`
- **Bài tuyển vãng lai** → bảng `recruit_posts`

Chưa đồng bộ ở đợt 1 (vẫn lưu trên máy người phụ trách buổi chơi): buổi chơi
(ngày/số sân), trận đang xếp, chia tiền, sân đã lưu, đặt sân, chấm sao thư mục.

### SQL tạo bảng (chạy 1 lần trong Supabase Dashboard → SQL Editor)

```sql
create table if not exists public.listings (
  id          text primary key,
  title       text not null,
  price       bigint,
  condition   text not null default 'used',   -- 'new' | 'used'
  seller_name text not null default '',
  phone       text not null default '',
  note        text not null default '',
  sold        boolean not null default false,
  created_at  date,                            -- ngày đăng (yyyy-mm-dd, theo app)
  updated_at  timestamptz not null default now()
);

create table if not exists public.roster_players (
  id             text primary key,
  name           text not null,
  gender         text not null,                -- 'male' | 'female'
  skill          text not null default 'TBY',  -- Y | TBY- | TBY | TBY+ | TB
  party_size     int  not null default 1,      -- suất đại diện ×1/×2/×3 (chỉ host)
  guest_of_id    text,                         -- null = host; có giá trị = khách của host đó
  guest_genders  jsonb not null default '[]',  -- giới tính nhớ cho từng slot khách
  active         boolean not null default true,
  games          int not null default 0,
  money_excluded boolean not null default false,
  paid           boolean not null default false,
  updated_at     timestamptz not null default now()
);

create table if not exists public.recruit_posts (
  id             text primary key,
  host_name      text not null default '',     -- người đăng
  phone          text not null default '',
  court_name     text not null default '',     -- tên sân (gõ tự do)
  court_id       text,                         -- id sân đã lưu nếu chọn từ danh sách, null = gõ tay
  date           date not null,                -- ngày chơi (yyyy-mm-dd, theo app)
  start_time     text not null default '',     -- 'HH:mm'
  end_time       text not null default '',     -- 'HH:mm'
  slots_needed   int  not null default 1,      -- số người cần thêm
  skill          text not null default 'TBY',  -- Y | TBY- | TBY | TBY+ | TB
  fee_per_person bigint not null default 0,    -- phí mỗi người (đ); 0 = thoả thuận
  note           text not null default '',
  closed         boolean not null default false, -- true = đã đủ người
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
```

### Row Level Security (RLS) — bản phác thảo đợt 1

Nguyên tắc đợt 1: **ai đã đăng nhập cũng là thành viên nhóm** — được đọc/ghi
toàn bộ 3 bảng. Người lạ chưa đăng nhập không đụng được dữ liệu.

```sql
alter table public.listings enable row level security;
alter table public.roster_players enable row level security;
alter table public.recruit_posts enable row level security;

create policy "thanh vien nhom doc ghi listings"
  on public.listings for all
  to authenticated
  using (true)
  with check (true);

create policy "thanh vien nhom doc ghi roster"
  on public.roster_players for all
  to authenticated
  using (true)
  with check (true);

create policy "thanh vien nhom doc ghi recruit"
  on public.recruit_posts for all
  to authenticated
  using (true)
  with check (true);
```

**Bổ sung bắt buộc (rút kinh nghiệm khi tạo project thật 21/11/2026):** bảng
tạo bằng SQL thô chưa được cấp quyền bảng cho role `authenticated` — thiếu
GRANT thì người dùng đã đăng nhập vẫn bị "permission denied for table".
Phải chạy thêm:

```sql
grant select, insert, update, delete on public.listings to authenticated;
grant select, insert, update, delete on public.roster_players to authenticated;
grant select, insert, update, delete on public.recruit_posts to authenticated;
```

Trạng thái thật 21/11/2026: project **xeptran** (ref `qykjarbgiuwspajayiup`,
Singapore, Free) đã tạo xong bằng tài khoản Supabase của anh; SQL 3 bảng +
RLS + `delete_current_user` + 3 GRANT trên đã chạy; Redirect URLs
`xeptran://auth-callback` và `exp://**` đã lưu; URL + anon key đã điền vào
`src/config.ts`. Còn lại: providers Google/Facebook/Phone (mục B–D) — đăng
nhập Email chạy ngay được.

Đợt sau (nếu cần nhiều nhóm hoặc riêng tư hơn): thêm bảng `groups` +
`group_members (group_id, user_id, role)`, mỗi bảng dữ liệu thêm cột
`group_id`, và policy đổi thành "chỉ thành viên của group đó mới thấy dữ
liệu group đó". Cấu trúc app hiện tại không phải sửa nhiều khi nâng cấp.

### Cách đồng bộ hoạt động (trong `src/sync.ts`)

- Đăng nhập xong (hoặc mở app mà còn phiên) → kéo dữ liệu server về, hợp
  nhất theo từng dòng: **bản nào `updated_at` mới hơn thì thắng**
  (last-write-wins).
- Mỗi lần sửa dữ liệu trên máy → tự đẩy lên sau ~1 giây (chỉ đẩy dòng thay
  đổi; xoá trên máy thì xoá luôn trên server, có tombstone chống hồi sinh).
- Lỗi mạng/server ở bất kỳ bước nào cũng bị bỏ qua — dữ liệu trên máy luôn
  là chuẩn, app không bao giờ kẹt vì đồng bộ.

Giới hạn đã biết của đợt 1: hai máy cùng sửa **đúng một dòng** trong lúc một
máy mất mạng thì bản đẩy lên sau sẽ thắng; trường hợp này hiếm với quy mô
nhóm và chấp nhận được.

---

## 2. Checklist thiết lập nhà cung cấp

Đánh dấu 🔑 = **cần tài khoản của anh** (em không tự tạo thay được);
các bước còn lại em làm hoặc hướng dẫn từng bước.

### A. Supabase (backend chính) 🔑

- [ ] 🔑 Đăng ký tài khoản tại supabase.com (bằng Google/GitHub/email của anh)
- [ ] 🔑 Tạo project mới (chọn region Singapore cho gần Việt Nam), đặt mật
      khẩu database và lưu lại cẩn thận
- [ ] Chạy SQL ở mục 1 (tạo 3 bảng + RLS) trong SQL Editor
- [ ] Lấy **Project URL** + **anon key** (Settings → API) → điền vào
      `src/config.ts` trong app → phát hành bản cập nhật Expo mới
- [ ] Authentication → URL Configuration: thêm Redirect URLs
      `xeptran://auth-callback` (bản cài riêng) và mẫu `exp://**`
      (chạy thử bằng Expo Go)
- [ ] Authentication → Providers: bật **Email** (mặc định đã bật)

### B. Đăng nhập Google 🔑

- [ ] 🔑 Vào Google Cloud Console bằng tài khoản Google của anh → tạo
      project (VD: "Cau Long App")
- [ ] 🔑 Màn hình OAuth consent: đặt tên app, email hỗ trợ
- [ ] 🔑 Tạo OAuth Client ID loại **Web application**, mục Authorized
      redirect URIs điền: `https://<project-ref>.supabase.co/auth/v1/callback`
- [ ] Copy Client ID + Client Secret → dán vào Supabase → Authentication →
      Providers → **Google** → bật lên

### C. Đăng nhập Facebook (Meta) 🔑

- [ ] 🔑 Vào developers.facebook.com bằng Facebook của anh → tạo app loại
      "Consumer / Người tiêu dùng"
- [ ] Thêm sản phẩm **Facebook Login** → Settings: Valid OAuth Redirect
      URIs điền `https://<project-ref>.supabase.co/auth/v1/callback`
- [ ] Settings → Basic: lấy **App ID** + **App Secret** → dán vào Supabase →
      Providers → **Facebook** → bật lên
- [ ] 🔑 Điền Privacy Policy URL + chuyển app sang chế độ **Live** (nếu
      không, chỉ tài khoản của anh đăng nhập được)

### D. Đăng nhập bằng số điện thoại (SMS OTP qua Twilio) 🔑💰

- [ ] 🔑 Đăng ký tài khoản Twilio (twilio.com) bằng thông tin của anh
- [ ] 🔑 **Nạp tiền** vào Twilio (SMS về số Việt Nam tốn phí theo từng tin;
      tài khoản dùng thử chỉ gửi được tới số đã xác minh nên muốn dùng thật
      phải nâng cấp trả phí)
- [ ] 🔑 Lấy một số gửi SMS: mua số Twilio có hỗ trợ SMS, hoặc tạo
      Messaging Service
- [ ] Copy **Account SID** + **Auth Token** (+ số gửi / Messaging Service
      SID) → dán vào Supabase → Authentication → Providers → **Phone**
- [ ] Trong app, người dùng nhập SĐT dạng quốc tế `+84…` → nhận mã 6 số →
      nhập mã là đăng nhập xong

### E. Kiểm tra sau khi nối xong

- [ ] Đăng ký 1 tài khoản email trong app → đăng nhập được, tên hiển thị đúng
- [ ] Đăng 1 bài rao trên máy A → máy B (đăng nhập tài khoản khác) thấy bài
- [ ] Sửa tên 1 người chơi trên máy B → máy A cập nhật theo
- [ ] Đăng nhập Google / Facebook / SĐT mỗi cách thử 1 lần
- [ ] Tắt mạng → app vẫn dùng bình thường (offline), mở mạng lại → tự đồng bộ

---

## 3. Việc còn lại phía em sau khi anh xong các bước 🔑

1. Điền URL + anon key vào `src/config.ts`, chạy kiểm tra kiểu + test.
2. Phát hành bản Expo mới (cùng quy trình EAS Update như các bản trước) và
   kiểm tra trên máy chủ Expo.
3. Báo anh mở app: tắt hẳn Expo Go rồi mở lại bằng link để nhận bản mới,
   sau đó đăng nhập thử ngay trong thẻ "👤 Tài khoản nhóm".

---

## 4. Chuẩn phát hành store (iOS App Store + Google Play)

App có đăng nhập mạng xã hội và cho tạo tài khoản nên khi đưa lên store
phải tuân thêm các quy định bắt buộc dưới đây. Phần app đã chuẩn bị sẵn;
các mục 🔑 cần anh đứng tên đăng ký/thiết lập.

### Đăng nhập Apple — bắt buộc trên iOS (App Store Guideline 4.8)

App có nút đăng nhập Google/Facebook thì trên iOS **bắt buộc** phải có
thêm **Sign in with Apple** ở vị thế tương đương. App đã có sẵn nút
"Đăng nhập bằng Apple" (chỉ hiện trên iOS) đi qua Supabase provider
`apple`, cùng luồng trình duyệt như Google/Facebook.

- [ ] 🔑 Có tài khoản Apple Developer (xem mục đăng ký bên dưới) → tạo
      **Services ID** + key Sign in with Apple tại developer.apple.com
- [ ] Điền Services ID + key vào Supabase → Authentication → Providers →
      **Apple** → bật lên; Redirect URL vẫn là
      `https://<project-ref>.supabase.co/auth/v1/callback`

### Xoá tài khoản trong app — bắt buộc (App Store 5.1.1(v); Google Play cũng yêu cầu)

App cho tạo tài khoản thì **phải cho người dùng xoá tài khoản ngay trong
app**. App đã có nút "Xoá tài khoản" (xác nhận 2 bước) trong thẻ
👤 Tài khoản nhóm; nút này gọi hàm `delete_current_user` phía server —
cần tạo hàm đó trên Supabase (SQL Editor, chạy 1 lần, sau khi tạo project):

```sql
create or replace function public.delete_current_user()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Chua dang nhap';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
```

- [ ] Chạy SQL trên trước khi nộp store xét duyệt (chưa chạy thì nút xoá
      trong app sẽ báo "chưa được thiết lập phía máy chủ")

### Chính sách bảo mật (Privacy Policy) — bắt buộc ở cả hai store

- [ ] 🔑 Có **một trang web công khai** chứa Chính sách bảo mật: nêu rõ
      app thu thập email / số điện thoại / tên hiển thị để đăng nhập và
      đồng bộ dữ liệu nhóm, không bán dữ liệu, và cách xoá tài khoản
      (trang tĩnh miễn phí như GitHub Pages cũng được)
- [ ] Dán link Privacy Policy vào: App Store Connect, Google Play
      Console, và Facebook app (mục C phía trên cũng cần link này để
      chuyển app sang Live)
- [ ] Google Play: khai báo mục **Data safety** và đường dẫn/cách xoá
      tài khoản trong Play Console

### Tài khoản nhà phát triển — anh tự đăng ký 🔑💰

- [ ] 🔑 **Apple Developer Program: 99 USD/năm** — đăng ký tại
      developer.apple.com bằng Apple ID của anh (bắt buộc để nộp
      App Store và để dùng Sign in with Apple)
- [ ] 🔑 **Google Play Console: 25 USD, trả một lần** — đăng ký tại
      play.google.com/console bằng tài khoản Google của anh
- [ ] Sau khi có 2 tài khoản trên: `eas.json` đã có sẵn 3 profile build
      (development / preview / production) cho cả iOS + Android — em chạy
      `eas build` rồi `eas submit` để đưa bản cài riêng lên hai store
      (bản store dùng scheme `xeptran://` cho OAuth quay về app, đã khai
      trong app.json)

### Hình ảnh & hồ sơ store còn thiếu (cần có trước khi nộp)

- [x] **Icon app 1024×1024** — đã có (ghi chú sửa 20/11/2026: icon v6 đã làm xong
      17/11, `assets/icon.png`, `splash-icon.png`, `adaptive-icon.png`, `favicon.png`
      đều có sẵn và đã khai trong `app.json`; mục này trong bản kế hoạch cũ ghi
      thiếu là chưa chính xác)
- [ ] Ảnh chụp màn hình + mô tả app cho trang store của hai nền tảng
