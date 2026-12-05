import React from 'react';
import { Alert, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';

import type { Gender, Skill } from './logic';
import { dialogText, MAX_PARTY_SIZE, readableTextOn } from './logic';

/**
 * HỘP THOẠI ĐA NỀN TẢNG (sửa lỗi web 2026-12-03): Alert.alert có mảng nút
 * bấm KHÔNG chạy trên React Native Web — hộp thoại không hiện, callback
 * không bao giờ chạy, nên mọi nút xoá/làm mới bấm như "chết" trên web.
 * Từ nay mọi điểm trong app phải đi qua 2 helper này thay vì Alert.alert:
 * - Native: giữ nguyên Alert.alert như cũ (hành vi không đổi 100%).
 * - Web: dùng window.confirm / window.alert của trình duyệt.
 */

/** Thông báo thuần (không có nút hành động, chỉ để người dùng đọc). */
export function showMessage(title: string, message?: string): void {
  if (Platform.OS === 'web') {
    window.alert(dialogText(title, message));
    return;
  }
  if (message === undefined) Alert.alert(title);
  else Alert.alert(title, message);
}

/**
 * Hỏi xác nhận trước một thao tác (xoá, reset, ẩn...): nút Huỷ + một nút
 * hành động destructive. Đồng ý thì chạy onConfirm, Huỷ thì không làm gì —
 * đúng ngữ nghĩa của các Alert.alert dạng [Huỷ, {destructive, onPress}]
 * mà helper này thay thế.
 */
export function confirmAction(
  title: string,
  message: string | undefined,
  onConfirm: () => void,
  confirmLabel = 'Đồng ý',
): void {
  if (Platform.OS === 'web') {
    if (window.confirm(dialogText(title, message))) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Huỷ', style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}

export const COLORS = {
  bg: '#0B100E',
  // Giao diện KÍNH MỜ (Liquid Glass, 2026-11-27): panel/panel2 chuyển
  // sang màu bán trong suốt + viền sáng mảnh để nền phát sáng phía sau
  // (AppBackdrop trong App.tsx) xuyên qua như kính mờ. Trước đây là
  // '#151D19' / '#1C2621' / viền '#2C3A33' đặc.
  panel: 'rgba(21,29,25,0.78)',
  panel2: 'rgba(255,255,255,0.06)',
  court: '#14532D',
  courtDark: '#0E3D21',
  border: 'rgba(255,255,255,0.14)',
  text: '#F2F5F3',
  dim: '#9DB3A8',
  lime: '#B9E33C',
  limeText: '#1A2B05',
  male: '#5EA8FF',
  maleBg: '#16324F',
  female: '#FF8AC2',
  femaleBg: '#47203A',
  danger: '#FF7A7A',
  gold: '#FFD34D',
};

export const SKILL_COLORS: Record<Skill, string> = {
  Y: '#B8860B',
  'TBY-': '#C77B3F',
  TBY: '#3FA34D',
  'TB-': '#2E86DE',
  TB: '#8E44AD',
};

/**
 * Lớp KÍNH MỜ thật (expo-blur) cho các thanh nổi — tiêu đề trên cùng và
 * thanh tab dưới cùng: làm mờ nội dung trôi phía sau, phủ một lớp tối
 * nhẹ, viền sáng mảnh và một đường highlight ở cạnh trên như kính Apple.
 * `style` truyền bo góc/đệm như một View thường.
 */
export function GlassView({
  children,
  style,
  intensity = 50,
}: {
  children?: React.ReactNode;
  style?: ViewStyle;
  intensity?: number;
}) {
  return (
    <View style={[glassStyles.shell, style]}>
      <BlurView intensity={intensity} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={glassStyles.shade} />
      <View style={glassStyles.highlight} />
      {children}
    </View>
  );
}

const glassStyles = StyleSheet.create({
  shell: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: 'rgba(18,26,22,0.25)',
  },
  shade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(13,20,17,0.28)',
  },
  highlight: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
});

export function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

export function GenderSymbol({ gender, size = 14 }: { gender: Gender; size?: number }) {
  return (
    <Text
      style={{
        color: gender === 'male' ? COLORS.male : COLORS.female,
        fontSize: size,
        fontWeight: '700',
      }}
    >
      {gender === 'male' ? '♂' : '♀'}
    </Text>
  );
}

export function SkillChip({ skill }: { skill: Skill }) {
  const bg = SKILL_COLORS[skill];
  return (
    <View style={[styles.skillChip, { backgroundColor: bg }]}>
      <Text style={[styles.skillChipText, { color: readableTextOn(bg) }]}>{skill}</Text>
    </View>
  );
}

export function ChipButton({
  label,
  onPress,
  active,
  color,
}: {
  label: string;
  onPress: () => void;
  active?: boolean;
  color?: string;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[
        styles.chipBtn,
        active && { backgroundColor: color ?? COLORS.lime, borderColor: color ?? COLORS.lime },
      ]}
    >
      <Text
        style={[
          styles.chipBtnText,
          active && { color: color ? readableTextOn(color) : COLORS.limeText },
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

export function ActionButton({
  label,
  onPress,
  primary,
  danger,
  small,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  danger?: boolean;
  small?: boolean;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[
        styles.actionBtn,
        small && styles.actionBtnSmall,
        primary && { backgroundColor: COLORS.lime, borderColor: COLORS.lime },
        danger && { borderColor: COLORS.danger },
      ]}
    >
      <Text
        style={[
          styles.actionBtnText,
          small && { fontSize: 13 },
          primary && { color: COLORS.limeText },
          danger && { color: COLORS.danger },
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

export function GenderToggle({
  gender,
  onChange,
  small,
}: {
  gender: Gender;
  onChange: (g: Gender) => void;
  small?: boolean;
}) {
  return (
    <View style={styles.genderToggle}>
      <TouchableOpacity
        onPress={() => onChange('male')}
        style={[
          styles.genderBtn,
          small && styles.genderBtnSmall,
          gender === 'male' && { backgroundColor: COLORS.maleBg, borderColor: COLORS.male },
        ]}
      >
        <Text
          style={[
            styles.genderBtnText,
            gender === 'male' && { color: COLORS.male, fontWeight: '700' },
          ]}
        >
          ♂ Nam
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => onChange('female')}
        style={[
          styles.genderBtn,
          small && styles.genderBtnSmall,
          gender === 'female' && {
            backgroundColor: COLORS.femaleBg,
            borderColor: COLORS.female,
          },
        ]}
      >
        <Text
          style={[
            styles.genderBtnText,
            gender === 'female' && { color: COLORS.female, fontWeight: '700' },
          ]}
        >
          ♀ Nữ
        </Text>
      </TouchableOpacity>
    </View>
  );
}

export function PartyToggle({
  size,
  onChange,
}: {
  size: number;
  onChange: (n: number) => void;
}) {
  return (
    <View style={styles.genderToggle}>
      {Array.from({ length: MAX_PARTY_SIZE }, (_, i) => i + 1).map((n) => (
        <TouchableOpacity
          key={n}
          onPress={() => onChange(n)}
          style={[styles.partyBtn, size === n && styles.partyBtnActive]}
        >
          <Text style={[styles.genderBtnText, size === n && { fontWeight: '700', color: COLORS.lime }]}>
            ×{n}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: COLORS.panel,
    borderRadius: 20,
    padding: 14,
    marginHorizontal: 12,
    marginTop: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  sectionTitle: { color: COLORS.text, fontSize: 18, fontWeight: '700', marginBottom: 10 },
  skillChip: { borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  skillChipText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  chipBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: COLORS.panel2,
  },
  chipBtnText: { color: COLORS.text, fontSize: 13 },
  actionBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: COLORS.panel2,
    alignItems: 'center',
  },
  actionBtnSmall: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8 },
  actionBtnText: { color: COLORS.text, fontSize: 15, fontWeight: '600' },
  genderToggle: { flexDirection: 'row', gap: 6 },
  genderBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: COLORS.panel2,
  },
  genderBtnSmall: { paddingHorizontal: 8, paddingVertical: 4 },
  genderBtnText: { color: COLORS.dim, fontSize: 13 },
  partyBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
    backgroundColor: COLORS.panel2,
  },
  partyBtnActive: { borderColor: COLORS.lime, backgroundColor: '#26330F' },
});
