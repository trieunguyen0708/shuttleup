# Phát hành Expo Go — các bước còn lại (cần đăng nhập Expo)

Dự án đã sẵn sàng: typecheck sạch, 58/58 kiểm thử logic đạt, `expo export`
thành công cho iOS + Android. Bước duy nhất còn thiếu là đăng nhập EAS bằng
tài khoản **trieunguyen0708** (máy hiện tại báo `Not logged in`).

Chạy trong thư mục dự án:

```bash
npx eas-cli@latest login            # đăng nhập trieunguyen0708
npx eas-cli@latest init             # tạo project EAS, ghi projectId vào app.json
npx eas-cli@latest update:configure # gắn updates.url
npx eas-cli@latest channel:create production   # nếu kênh production chưa có
rm -rf dist && CI=1 npx expo export
npx eas-cli@latest update --channel production --skip-bundler --message "Bản Expo Go đầu tiên"
npx eas-cli@latest update:list      # BẮT BUỘC kiểm chứng sau khi update
```

Sau khi phát hành, link mở app sẽ có dạng:
`exp://u.expo.dev/<projectId>?channel-name=production`
(projectId do `eas init` tạo và ghi vào `app.json` → `extra.eas.projectId`.)

`app.json` đã để `runtimeVersion.policy = sdkVersion` nên runtime là
`exposdk:58.0.0` — Expo Go mở được. Không đổi policy này.

## 2026-11-27 — publish tooling lesson
- Use the persistent eas-cli 27.11.0: ~/workspace/tools/eas-cli-install/node_modules/.bin/eas (the old npx-cached CLI is stale).
- This VM reaches api.expo.dev only through the egress proxy, which intermittently hangs up GraphQL calls ("socket hang up"). Symptom: eas exits silently with code 0 at random stages (before upload, after fingerprints, at Publishing). Expo status page may still say all-operational.
- Cure: retry in a loop (foreground or background), then ALWAYS verify via the u.expo.dev manifest (id + createdAt) or update:list. On 2026-11-27 the listing-images build took ~40 attempts over ~1 hour before landing (update 01a21aad, 08:44 +07).
