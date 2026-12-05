import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@supabase/supabase-js';

import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from './config';

/**
 * Client Supabase dùng chung toàn app.
 *
 * - Phiên đăng nhập được lưu bằng AsyncStorage nên tắt/mở app vẫn còn đăng
 *   nhập, và tự làm mới token (autoRefreshToken).
 * - detectSessionInUrl: false vì app React Native không có URL đăng nhập
 *   kiểu web; luồng OAuth đi qua expo-web-browser và setSession thủ công
 *   (xem src/auth.tsx).
 * - Chưa cấu hình (src/config.ts còn trống) thì export null — mọi nơi dùng
 *   phải kiểm tra null và chạy ở chế độ offline như hiện tại.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;
