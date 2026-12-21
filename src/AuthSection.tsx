import React, { useState } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { displayNameOf, useAuth } from './auth';
import { isSupabaseConfigured, SHOW_PHONE_LOGIN, SHOW_SOCIAL_LOGIN } from './config';
import { ActionButton, COLORS, confirmAction, Section } from './ui';

/**
 * 👤 Tài khoản nhóm — đăng nhập/đăng ký để dùng dữ liệu chung của nhóm
 * (rao bán & danh sách người chơi đồng bộ qua Supabase).
 * Chưa cấu hình Supabase thì chỉ hiện ghi chú, không hiện form hỏng.
 */
export function AuthSection() {
  const auth = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  if (!isSupabaseConfigured) {
    return (
      <Section title="👤 Tài khoản nhóm">
        <Text style={styles.dim}>
          Tính năng tài khoản đang được thiết lập — khi hoàn tất, mọi người trong nhóm sẽ đăng
          nhập để thấy chung bảng rao bán và danh sách người chơi. Hiện app vẫn chạy offline
          trên máy này như bình thường.
        </Text>
      </Section>
    );
  }

  const run = async (
    fn: () => Promise<{ ok: true } | { ok: false; error: string }>,
    okText?: string,
  ) => {
    setBusy(true);
    setMessage(null);
    const res = await fn();
    setBusy(false);
    if (res.ok) {
      if (okText) setMessage({ ok: true, text: okText });
    } else {
      setMessage({ ok: false, text: res.error });
    }
    return res.ok;
  };

  const submitEmail = () => {
    if (mode === 'register') {
      if (!displayName.trim()) {
        setMessage({ ok: false, text: 'Anh nhập tên hiển thị trước nhé.' });
        return;
      }
      void run(
        () => auth.signUpWithEmail(email, password, displayName),
        'Đăng ký xong! Nếu Supabase yêu cầu xác nhận email, anh mở hộp thư bấm link xác nhận rồi đăng nhập lại nhé.',
      );
    } else {
      void run(() => auth.signInWithEmail(email, password), 'Đăng nhập thành công!');
    }
  };

  const sendOtp = async () => {
    const ok = await run(
      () => auth.signInWithPhone(phone),
      'Đã gửi mã OTP qua SMS — anh nhập mã 6 số vừa nhận nhé.',
    );
    if (ok) setOtpSent(true);
  };

  const verifyOtp = () => {
    void run(() => auth.verifyPhoneOtp(phone, otp), 'Đăng nhập thành công!');
  };

  /**
   * Xoá tài khoản — xác nhận 2 bước vì không hoàn tác được
   * (App Store/Google Play bắt buộc app có tạo tài khoản phải cho xoá trong app).
   */
  const confirmDeleteAccount = () => {
    confirmAction(
      'Xoá tài khoản?',
      'Tài khoản, thông tin đăng nhập và các tin rao/tin tuyển do anh đăng sẽ bị xoá vĩnh viễn khỏi hệ thống, không khôi phục được. Dữ liệu của tài khoản này trên máy cũng bị xoá và app chuyển về chế độ khách.',
      () =>
        confirmAction(
          'Xác nhận xoá tài khoản',
          'Anh chắc chắn muốn xoá vĩnh viễn tài khoản này chứ?',
          () =>
            void run(
              () => auth.deleteAccount(),
              'Đã xoá tài khoản. App đã chuyển về chế độ khách trên máy này.',
            ),
          'Xoá vĩnh viễn',
        ),
      'Tiếp tục',
    );
  };

  if (auth.loading) {
    return (
      <Section title="👤 Tài khoản nhóm">
        <Text style={styles.dim}>Đang kiểm tra đăng nhập…</Text>
      </Section>
    );
  }

  if (auth.user) {
    const user = auth.user;
    return (
      <Section title="👤 Tài khoản nhóm">
        <Text style={styles.hello}>Xin chào, {displayNameOf(user)} 👋</Text>
        {!!user.email && <Text style={styles.cardLine}>✉️ {user.email}</Text>}
        {!!user.phone && <Text style={styles.cardLine}>📱 {user.phone}</Text>}
        <Text style={styles.dim}>
          Anh đang dùng dữ liệu chung của nhóm: bảng rao bán và danh sách người chơi sẽ tự đồng
          bộ với các máy khác.
        </Text>
        <View style={styles.btnRow}>
          <ActionButton
            label={busy ? 'Đang đăng xuất…' : 'Đăng xuất'}
            small
            danger
            onPress={() => void run(() => auth.signOut())}
          />
          <ActionButton label="Xoá tài khoản" small danger onPress={confirmDeleteAccount} />
        </View>
        {!!message && (
          <Text style={[styles.msg, message.ok ? styles.msgOk : styles.msgErr]}>
            {message.text}
          </Text>
        )}
      </Section>
    );
  }

  return (
    <Section title="👤 Tài khoản nhóm">
      <Text style={styles.dim}>
        Đăng nhập để dùng dữ liệu chung của nhóm (rao bán & danh sách người chơi trên mọi máy).
        Chưa đăng nhập thì app vẫn chạy offline trên máy này.
      </Text>

      <View style={styles.chipRow}>
        <TouchableOpacity
          onPress={() => setMode('login')}
          style={[styles.chip, mode === 'login' && styles.chipOn]}
        >
          <Text style={styles.chipText}>Đăng nhập</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setMode('register')}
          style={[styles.chip, mode === 'register' && styles.chipOn]}
        >
          <Text style={styles.chipText}>Đăng ký tài khoản</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.formBox}>
        {mode === 'register' && (
          <TextInput
            style={styles.input}
            placeholder="Tên hiển thị (VD: Triệu)"
            placeholderTextColor={COLORS.dim}
            value={displayName}
            onChangeText={setDisplayName}
          />
        )}
        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor={COLORS.dim}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <TextInput
          style={styles.input}
          placeholder="Mật khẩu"
          placeholderTextColor={COLORS.dim}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />
        <ActionButton
          label={busy ? 'Đang xử lý…' : mode === 'register' ? 'Đăng ký' : 'Đăng nhập bằng email'}
          primary
          onPress={submitEmail}
        />
      </View>

      {/* Đăng nhập SĐT OTP + mạng xã hội: ẨN ở bản store đầu vì provider
          phía Supabase chưa cấu hình (Apple guideline 4.8 còn bắt buộc
          Đăng nhập bằng Apple khi có Google/Facebook). Bật lại bằng cờ
          SHOW_PHONE_LOGIN / SHOW_SOCIAL_LOGIN trong src/config.ts sau khi
          cấu hình provider xong — code xử lý bên dưới giữ nguyên. */}
      {SHOW_PHONE_LOGIN && (
        <>
          <Text style={styles.orText}>— hoặc —</Text>
          <View style={styles.formBox}>
            <TextInput
              style={styles.input}
              placeholder="Số điện thoại (dạng +84901234567)"
          placeholderTextColor={COLORS.dim}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />
        {otpSent ? (
          <>
            <TextInput
              style={styles.input}
              placeholder="Mã OTP 6 số trong SMS"
              placeholderTextColor={COLORS.dim}
              value={otp}
              onChangeText={setOtp}
              keyboardType="number-pad"
            />
            <ActionButton
              label={busy ? 'Đang xử lý…' : 'Xác nhận mã OTP'}
              primary
              onPress={verifyOtp}
            />
            <ActionButton label="Gửi lại mã" small onPress={() => void sendOtp()} />
          </>
        ) : (
          <ActionButton
            label={busy ? 'Đang gửi…' : 'Gửi mã OTP qua SMS'}
            onPress={() => void sendOtp()}
          />
        )}
          </View>
        </>
      )}

      {SHOW_SOCIAL_LOGIN && (
        <>
          <Text style={styles.orText}>— hoặc —</Text>
          <View style={styles.formBox}>
            {Platform.OS === 'ios' && (
          <ActionButton
            label="Đăng nhập bằng Apple"
            onPress={() => void run(() => auth.signInWithOAuth('apple'))}
          />
        )}
        <ActionButton
          label="Đăng nhập bằng Google"
          onPress={() => void run(() => auth.signInWithOAuth('google'))}
        />
            <ActionButton
              label="Đăng nhập bằng Facebook"
              onPress={() => void run(() => auth.signInWithOAuth('facebook'))}
            />
          </View>
        </>
      )}

      {!!message && (
        <Text style={[styles.msg, message.ok ? styles.msgOk : styles.msgErr]}>
          {message.text}
        </Text>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  dim: { color: COLORS.dim, fontSize: 13, marginTop: 4 },
  hello: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  cardLine: { color: COLORS.text, fontSize: 13, marginTop: 3 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  formBox: { gap: 8, marginTop: 8, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    color: COLORS.text,
    backgroundColor: COLORS.panel,
    fontSize: 14,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  chip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: COLORS.panel2,
  },
  chipOn: { borderColor: COLORS.lime, backgroundColor: 'rgba(163,230,53,0.12)' },
  chipText: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
  orText: { color: COLORS.dim, fontSize: 12, textAlign: 'center', marginVertical: 4 },
  msg: { fontSize: 13, marginTop: 8 },
  msgOk: { color: COLORS.lime },
  msgErr: { color: COLORS.danger },
});
