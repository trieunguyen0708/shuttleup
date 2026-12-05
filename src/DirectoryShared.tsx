import React, { useState } from 'react';
import {
  Linking,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { uid } from './logic';
import type { DirectoryEntry } from './shops';
import { dirRatingKey } from './shops';
import { useStore } from './store';
import { ActionButton, COLORS, confirmAction, showMessage } from './ui';

/** Shared styles for the directory-style sections (marketplace, coaches, stringing). */
export const directoryStyles = StyleSheet.create({
  dim: { color: COLORS.dim, fontSize: 13, marginTop: 4 },
  tierTitle: { color: COLORS.lime, fontSize: 14, fontWeight: '700', marginTop: 4, marginBottom: 8 },
  card: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
    padding: 12,
    marginBottom: 10,
    backgroundColor: COLORS.panel2,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  cardSold: { opacity: 0.55 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardName: { color: COLORS.text, fontSize: 16, fontWeight: '700', flex: 1 },
  areaChip: {
    color: COLORS.lime,
    fontSize: 11,
    borderWidth: 1,
    borderColor: COLORS.lime,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  cardFeatured: { borderColor: COLORS.gold, borderWidth: 1.5 },
  featuredChip: {
    color: COLORS.gold,
    fontSize: 11,
    fontWeight: '700',
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  ratingLine: { color: COLORS.gold, fontSize: 14, fontWeight: '700', marginTop: 4 },
  cardLine: { color: COLORS.text, fontSize: 13, marginTop: 3 },
  soldText: { color: COLORS.lime, fontSize: 13, fontWeight: '800', marginTop: 4 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  starsRow: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 4 },
  star: { color: COLORS.dim, fontSize: 26, paddingHorizontal: 1 },
  starOn: { color: COLORS.gold },
  formBox: { gap: 8, marginTop: 6, marginBottom: 6 },
  formTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 9,
    color: COLORS.text,
    backgroundColor: COLORS.panel,
    fontSize: 14,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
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
});

const styles = directoryStyles;

function mapsUrl(query: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** Five tappable stars; tapping the current value again clears it. */
function Stars({ value, onRate }: { value: number; onRate: (stars: number) => void }) {
  return (
    <View style={styles.starsRow}>
      {[1, 2, 3, 4, 5].map((n) => (
        <TouchableOpacity key={n} onPress={() => onRate(n === value ? 0 : n)} hitSlop={6}>
          <Text style={[styles.star, n <= value && styles.starOn]}>{n <= value ? '★' : '☆'}</Text>
        </TouchableOpacity>
      ))}
      <Text style={styles.dim}>{value > 0 ? `${value}/5` : 'Chưa đánh giá — chạm sao để chấm'}</Text>
    </View>
  );
}

function ContactButtons({ phone, name, address }: { phone: string; name: string; address: string }) {
  return (
    <View style={styles.btnRow}>
      {!!phone && (
        <>
          <ActionButton label="📞 Gọi" small onPress={() => Linking.openURL(`tel:${phone}`)} />
          <ActionButton label="Zalo" small onPress={() => Linking.openURL(`https://zalo.me/${phone}`)} />
        </>
      )}
      <ActionButton
        label="Chỉ đường"
        small
        onPress={() => Linking.openURL(mapsUrl(`${name} ${address}`))}
      />
    </View>
  );
}

/**
 * Directory card rated by the user (classes & stringing groups): interactive
 * stars instead of any imported rating, plus hide (built-in) / delete (custom).
 */
export function RatedCard({
  entry,
  group,
  custom,
  stringingNote,
}: {
  entry: DirectoryEntry;
  group: 'coach' | 'str';
  custom?: boolean;
  stringingNote?: string;
}) {
  const { data, update } = useStore();
  if (!data) return null;
  const key = dirRatingKey(group, entry.id);
  const value = data.userRatings[key] ?? 0;
  const rate = (stars: number) =>
    update((d) => {
      const userRatings = { ...d.userRatings };
      if (stars === 0) delete userRatings[key];
      else userRatings[key] = stars;
      return { ...d, userRatings };
    });
  const hide = () =>
    confirmAction(
      'Ẩn mục này?',
      `Ẩn "${entry.name}" khỏi danh sách? Anh có thể hiện lại bất cứ lúc nào.`,
      () => update((d) => ({ ...d, hiddenDirEntries: [...d.hiddenDirEntries, key] })),
      'Ẩn',
    );
  const remove = () =>
    confirmAction(
      'Xoá mục này?',
      `Xoá "${entry.name}" khỏi danh sách?`,
      () =>
        update((d) => ({
          ...d,
          customCoaches: group === 'coach' ? d.customCoaches.filter((c) => c.id !== entry.id) : d.customCoaches,
          customStringers: group === 'str' ? d.customStringers.filter((c) => c.id !== entry.id) : d.customStringers,
        })),
      'Xoá',
    );
  return (
    <View style={[styles.card, entry.featured && styles.cardFeatured]}>
      <View style={styles.cardHead}>
        <Text style={styles.cardName}>{entry.name}</Text>
        <Text style={styles.areaChip}>{entry.area}</Text>
        {entry.featured && <Text style={styles.featuredChip}>⭐ Nổi bật</Text>}
      </View>
      <Stars value={value} onRate={rate} />
      <Text style={styles.cardLine}>📍 {entry.address}</Text>
      {!!entry.tags.length && <Text style={styles.cardLine}>🏷 {entry.tags.join(' · ')}</Text>}
      {!!stringingNote && <Text style={styles.cardLine}>🧵 {stringingNote}</Text>}
      {!!entry.note && <Text style={styles.dim}>{entry.note}</Text>}
      <ContactButtons phone={entry.phone} name={entry.name} address={entry.address} />
      <View style={styles.btnRow}>
        {custom ? (
          <ActionButton label="Xoá" small danger onPress={remove} />
        ) : (
          <ActionButton label="Ẩn mục này" small onPress={hide} />
        )}
      </View>
    </View>
  );
}

export function ShowHiddenButton({ group }: { group: 'coach' | 'str' }) {
  const { data, update } = useStore();
  if (!data) return null;
  const prefix = `${group}:`;
  const count = data.hiddenDirEntries.filter((k) => k.startsWith(prefix)).length;
  if (count === 0) return null;
  return (
    <ActionButton
      label={`Hiện lại ${count} mục đã ẩn`}
      small
      onPress={() =>
        update((d) => ({
          ...d,
          hiddenDirEntries: d.hiddenDirEntries.filter((k) => !k.startsWith(prefix)),
        }))
      }
    />
  );
}

export function AddEntryForm({ group }: { group: 'coach' | 'str' }) {
  const { update } = useStore();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [tier, setTier] = useState<'pro' | 'fast'>('fast');
  const isCoach = group === 'coach';
  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      showMessage('Thiếu tên', isCoach ? 'Anh nhập tên lớp/CLB trước nhé.' : 'Anh nhập tên chỗ đan vợt trước nhé.');
      return;
    }
    const entry: DirectoryEntry = {
      id: uid(isCoach ? 'coach' : 'str'),
      name: trimmed,
      address: address.trim(),
      area: '',
      phone: phone.replace(/[^0-9]/g, ''),
      hours: '',
      tags: [],
      rating: null,
      ratingCount: null,
      note: note.trim(),
      ...(isCoach ? {} : { stringing: { tier, note: note.trim() } }),
    };
    update((d) =>
      isCoach
        ? { ...d, customCoaches: [...d.customCoaches, entry] }
        : { ...d, customStringers: [...d.customStringers, entry] },
    );
    setName('');
    setAddress('');
    setPhone('');
    setNote('');
  };
  return (
    <View style={styles.formBox}>
      <Text style={styles.formTitle}>{isCoach ? '＋ Thêm lớp / CLB mới' : '＋ Thêm chỗ đan vợt mới'}</Text>
      <TextInput style={styles.input} placeholder={isCoach ? 'Tên lớp / CLB' : 'Tên shop / chỗ đan'} placeholderTextColor={COLORS.dim} value={name} onChangeText={setName} />
      <TextInput style={styles.input} placeholder="Địa chỉ" placeholderTextColor={COLORS.dim} value={address} onChangeText={setAddress} />
      <TextInput style={styles.input} placeholder="Số điện thoại" placeholderTextColor={COLORS.dim} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      {!isCoach && (
        <View style={styles.chipRow}>
          <TouchableOpacity onPress={() => setTier('pro')} style={[styles.chip, tier === 'pro' && styles.chipOn]}>
            <Text style={styles.chipText}>Máy điện tử · chuyên nghiệp</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setTier('fast')} style={[styles.chip, tier === 'fast' && styles.chipOn]}>
            <Text style={styles.chipText}>Căng lấy liền · tại shop</Text>
          </TouchableOpacity>
        </View>
      )}
      <TextInput style={styles.input} placeholder="Ghi chú (đối tượng học, giá, kinh nghiệm…)" placeholderTextColor={COLORS.dim} value={note} onChangeText={setNote} />
      <ActionButton label={isCoach ? 'Thêm lớp / CLB' : 'Thêm chỗ đan vợt'} onPress={submit} primary />
    </View>
  );
}
