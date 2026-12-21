import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session, User } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import React, { createContext, useContext, useEffect, useState } from 'react';

import { isSupabaseConfigured } from './config';
import { bucketKeyFor, listingImagePathFromUrl } from './logic';
import { STORAGE_KEY, SYNC_META_KEY } from './storageKeys';
import { supabase } from './supabase';

// Cần gọi một lần để phiên duyệt web OAuth đóng/mở đúng trên Android.
WebBrowser.maybeCompleteAuthSession();

/** Kết quả thống nhất cho mọi thao tác tài khoản: ok hoặc kèm lỗi tiếng Việt. */
export type AuthResult = { ok: true } | { ok: false; error: string };

export const NOT_CONFIGURED_MSG =
  'Tính năng tài khoản chưa được cấu hình (chưa có Supabase) — app vẫn chạy offline bình thường.';

const notConfigured = (): AuthResult => ({ ok: false, error: NOT_CONFIGURED_MSG });

function fail(error: unknown, fallback: string): AuthResult {
  const msg =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message: unknown }).message)
      : fallback;
  return { ok: false, error: msg || fallback };
}

/** Tên hiển thị của người dùng: tên tự đặt → phần tên trong email → số điện thoại → email. */
export function displayNameOf(user: User | null): string {
  if (!user) return '';
  const meta = user.user_metadata ?? {};
  const name =
    (typeof meta.display_name === 'string' && meta.display_name) ||
    (typeof meta.full_name === 'string' && meta.full_name) ||
    (typeof meta.name === 'string' && meta.name) ||
    '';
  return name || user.email || user.phone || '';
}

interface AuthState {
  session: Session | null;
  user: User | null;
  /** true trong lúc đang khôi phục phiên đã lưu khi mở app. */
  loading: boolean;
  signInWithEmail: (email: string, password: string) => Promise<AuthResult>;
  signUpWithEmail: (
    email: string,
    password: string,
    displayName: string,
  ) => Promise<AuthResult>;
  signInWithOAuth: (provider: 'google' | 'facebook' | 'apple') => Promise<AuthResult>;
  /** Gửi mã OTP về số điện thoại (định dạng quốc tế, VD +84901234567). */
  signInWithPhone: (phone: string) => Promise<AuthResult>;
  /** Xác nhận mã OTP 6 số nhận qua SMS. */
  verifyPhoneOtp: (phone: string, token: string) => Promise<AuthResult>;
  signOut: () => Promise<AuthResult>;
  /**
   * Xoá vĩnh viễn tài khoản đang đăng nhập — App Store (5.1.1(v)) và Google
   * Play bắt buộc với mọi app cho tạo tài khoản. Gọi RPC `delete_current_user`
   * phía Supabase (SQL App Store 2026-12-21: xoá tin rao/tin tuyển/báo cáo
   * của chính người dùng rồi xoá auth user), xoá bucket dữ liệu local của
   * tài khoản này + meta đồng bộ, rồi đăng xuất về chế độ khách.
   */
  deleteAccount: () => Promise<AuthResult>;
}

const Ctx = createContext<AuthState>({
  session: null,
  user: null,
  loading: false,
  signInWithEmail: async () => notConfigured(),
  signUpWithEmail: async () => notConfigured(),
  signInWithOAuth: async () => notConfigured(),
  signInWithPhone: async () => notConfigured(),
  verifyPhoneOtp: async () => notConfigured(),
  signOut: async () => notConfigured(),
  deleteAccount: async () => notConfigured(),
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let alive = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!alive) return;
        setSession(data.session);
        setLoading(false);
      })
      .catch(() => {
        if (alive) setLoading(false);
      });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setLoading(false);
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signInWithEmail = async (email: string, password: string): Promise<AuthResult> => {
    if (!supabase) return notConfigured();
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      return error ? fail(error, 'Đăng nhập không thành công.') : { ok: true };
    } catch (e) {
      return fail(e, 'Đăng nhập không thành công.');
    }
  };

  const signUpWithEmail = async (
    email: string,
    password: string,
    displayName: string,
  ): Promise<AuthResult> => {
    if (!supabase) return notConfigured();
    try {
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { display_name: displayName.trim() } },
      });
      return error ? fail(error, 'Đăng ký không thành công.') : { ok: true };
    } catch (e) {
      return fail(e, 'Đăng ký không thành công.');
    }
  };

  const signInWithOAuth = async (
    provider: 'google' | 'facebook' | 'apple',
  ): Promise<AuthResult> => {
    if (!supabase) return notConfigured();
    try {
      // Đường quay về app sau khi đăng nhập ở trình duyệt: trong Expo Go là
      // exp://…, ở bản cài riêng là scheme của app (xeptran://…).
      const redirectTo = Linking.createURL('auth-callback');
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (error) return fail(error, 'Mở đăng nhập không thành công.');
      if (!data?.url) return { ok: false, error: 'Không lấy được đường dẫn đăng nhập.' };
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success') {
        return { ok: false, error: 'Đã huỷ đăng nhập.' };
      }
      // Supabase trả access_token + refresh_token trong phần #fragment của URL.
      const params = parseAuthParams(result.url);
      const accessToken = params.get('access_token');
      const refreshToken = params.get('refresh_token');
      if (!accessToken || !refreshToken) {
        return { ok: false, error: 'Đăng nhập chưa hoàn tất — không nhận được phiên.' };
      }
      const { error: setError } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      return setError ? fail(setError, 'Lưu phiên đăng nhập không thành công.') : { ok: true };
    } catch (e) {
      return fail(e, 'Đăng nhập không thành công.');
    }
  };

  const signInWithPhone = async (phone: string): Promise<AuthResult> => {
    if (!supabase) return notConfigured();
    try {
      const { error } = await supabase.auth.signInWithOtp({
        phone: normalizePhone(phone),
      });
      return error ? fail(error, 'Gửi mã OTP không thành công.') : { ok: true };
    } catch (e) {
      return fail(e, 'Gửi mã OTP không thành công.');
    }
  };

  const verifyPhoneOtp = async (phone: string, token: string): Promise<AuthResult> => {
    if (!supabase) return notConfigured();
    try {
      const { error } = await supabase.auth.verifyOtp({
        phone: normalizePhone(phone),
        token: token.trim(),
        type: 'sms',
      });
      return error ? fail(error, 'Mã OTP chưa đúng.') : { ok: true };
    } catch (e) {
      return fail(e, 'Mã OTP chưa đúng.');
    }
  };

  const signOut = async (): Promise<AuthResult> => {
    if (!supabase) return notConfigured();
    try {
      const { error } = await supabase.auth.signOut();
      return error ? fail(error, 'Đăng xuất không thành công.') : { ok: true };
    } catch (e) {
      return fail(e, 'Đăng xuất không thành công.');
    }
  };

  const deleteAccount = async (): Promise<AuthResult> => {
    if (!supabase) return notConfigured();
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const uid = sessionData.session?.user?.id ?? null;
      if (!uid) return { ok: false, error: 'Anh chưa đăng nhập.' };

      // Dọn file ảnh của các bài rao do chính mình đăng trước khi xoá
      // tài khoản (best-effort: server chưa có cột owner_id thì bỏ qua,
      // RPC bên dưới vẫn xoá tài khoản + tin đăng).
      try {
        const { data: ownListings } = await supabase
          .from('listings')
          .select('images')
          .eq('owner_id', uid);
        const paths = (ownListings ?? [])
          .flatMap((row: { images?: string[] | null }) => row.images ?? [])
          .map(listingImagePathFromUrl)
          .filter((path): path is string => !!path);
        if (paths.length > 0) {
          await supabase.storage.from('listing-images').remove(paths);
        }
      } catch {
        // bỏ qua — không chặn việc xoá tài khoản vì dọn ảnh
      }

      // Hàm delete_current_user chạy phía server (security definer), chỉ
      // xoá đúng auth.uid(): tin rao + tin tuyển + báo cáo + roster riêng
      // của người này, rồi xoá luôn auth user. Xem file SQL App Store
      // 2026-12-21 và SQL riêng tư roster (chạy sau, bản hàm đầy đủ nhất).
      const { error } = await supabase.rpc('delete_current_user');
      if (error) {
        // RPC chưa được tạo trên Supabase (PostgREST báo PGRST202 / 404):
        // báo rõ bằng tiếng Việt thay vì đưa lỗi kỹ thuật khó hiểu.
        const code = (error as { code?: string }).code ?? '';
        if (code === 'PGRST202' || /could not find the function/i.test(error.message ?? '')) {
          return {
            ok: false,
            error:
              'Chức năng xoá tài khoản chưa được thiết lập phía máy chủ — anh báo em để em bật nhé.',
          };
        }
        return fail(error, 'Xoá tài khoản không thành công.');
      }
      // Đã xoá phía server -> xoá bucket dữ liệu local của tài khoản này
      // và meta đồng bộ (tránh tin đã xoá "hồi sinh" qua tombstone cũ),
      // rồi đăng xuất phiên local để app về chế độ khách. Bucket khách
      // và bucket của tài khoản khác không bị đụng vào.
      await AsyncStorage.multiRemove([bucketKeyFor(STORAGE_KEY, uid), SYNC_META_KEY]).catch(
        () => {},
      );
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      return { ok: true };
    } catch (e) {
      return fail(e, 'Xoá tài khoản không thành công.');
    }
  };

  return (
    <Ctx.Provider
      value={{
        session,
        user: session?.user ?? null,
        loading,
        signInWithEmail,
        signUpWithEmail,
        signInWithOAuth,
        signInWithPhone,
        verifyPhoneOtp,
        signOut,
        deleteAccount,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAuth(): AuthState {
  return useContext(Ctx);
}

/** Số điện thoại: bỏ khoảng trắng/dấu gạch, giữ nguyên định dạng +84… */
function normalizePhone(phone: string): string {
  return phone.replace(/[\s.-]+/g, '');
}

/** Gộp cả query (?…) lẫn fragment (#…) của URL quay về thành một bộ tham số. */
function parseAuthParams(url: string): URLSearchParams {
  const merged = new URLSearchParams();
  const qIdx = url.indexOf('?');
  const hIdx = url.indexOf('#');
  const parts: string[] = [];
  if (qIdx >= 0) parts.push(url.slice(qIdx + 1, hIdx > qIdx ? hIdx : undefined));
  if (hIdx >= 0) parts.push(url.slice(hIdx + 1));
  parts.forEach((part) => {
    new URLSearchParams(part).forEach((value, key) => merged.set(key, value));
  });
  return merged;
}
