import React, { useEffect, useRef, useState } from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  courtAreas,
  daysUntil,
  filterCourts,
  fmtDate,
  formatGrouped,
  formatMoney,
  hostsOf,
  nameKey,
  parseDMY,
  PRICE_BANDS,
  relativeDayLabel,
  todayISO,
  uid,
} from './logic';
import type { PriceBandKey } from './logic';
import type { GeoPoint, WithDistance } from './geo';
import { formatDistance, sortByDistance } from './geo';
import type { Booking, BookingStatus, SavedCourt, SuggestedCourt } from './seed';
import { BOOKING_STATUS_LABEL, SUGGESTED_COURTS } from './seed';
import { useStore } from './store';
import { ActionButton, ChipButton, COLORS, confirmAction, Section, showMessage } from './ui';
import { useLocation } from './useLocation';

function mapsUrl(query: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function CourtCard({
  court,
  onSave,
  saved,
  distanceKm,
  featured,
}: {
  court: Omit<SavedCourt, 'id' | 'isFavorite'>;
  onSave?: () => void;
  saved?: SavedCourt;
  distanceKm?: number | null;
  featured?: boolean;
}) {
  const { update } = useStore();
  return (
    <View style={[styles.card, featured && styles.cardFeatured]}>
      <View style={styles.cardHead}>
        <Text style={styles.cardName}>
          {saved?.isFavorite ? '⭐ ' : ''}
          {court.name}
        </Text>
        {!!court.district && <Text style={styles.districtChip}>{court.district}</Text>}
        {featured && <Text style={styles.featuredChip}>⭐ Nổi bật</Text>}
      </View>
      <Text style={styles.cardLine}>📍 {court.address}</Text>
      {distanceKm != null && (
        <Text style={styles.cardLine}>📍 cách bạn ~{formatDistance(distanceKm)}</Text>
      )}
      {!!court.openHours && <Text style={styles.cardLine}>🕐 {court.openHours}</Text>}
      {court.courtsCount != null && <Text style={styles.cardLine}>🏸 {court.courtsCount} sân</Text>}
      {!!court.priceNote && <Text style={styles.cardLine}>💰 {court.priceNote}</Text>}
      {court.pricePerHour != null && (
        <Text style={styles.cardLine}>💰 {formatMoney(court.pricePerHour)}/giờ</Text>
      )}
      {!!court.notes && <Text style={styles.dim}>{court.notes}</Text>}
      <View style={styles.btnRow}>
        {!!court.phone && (
          <>
            <ActionButton label="📞 Gọi" small onPress={() => Linking.openURL(`tel:${court.phone}`)} />
            <ActionButton
              label="Zalo"
              small
              onPress={() => Linking.openURL(`https://zalo.me/${court.phone}`)}
            />
          </>
        )}
        <ActionButton
          label="Chỉ đường"
          small
          onPress={() => Linking.openURL(mapsUrl(`${court.name} ${court.address}`))}
        />
        {saved ? (
          <>
            <ActionButton
              label={saved.isFavorite ? 'Bỏ ghim' : '⭐ Ghim'}
              small
              onPress={() =>
                update((d) => ({
                  ...d,
                  savedCourts: d.savedCourts.map((c) =>
                    c.id === saved.id ? { ...c, isFavorite: !c.isFavorite } : c,
                  ),
                }))
              }
            />
            <ActionButton
              label="Xoá"
              small
              danger
              onPress={() =>
                confirmAction(
                  'Xoá sân đã lưu?',
                  `Xoá "${saved.name}" khỏi danh sách của anh?`,
                  () =>
                    update((d) => ({
                      ...d,
                      savedCourts: d.savedCourts.filter((c) => c.id !== saved.id),
                    })),
                  'Xoá',
                )
              }
            />
          </>
        ) : (
          onSave && <ActionButton label="＋ Lưu sân" small primary onPress={onSave} />
        )}
      </View>
    </View>
  );
}

export function CourtsSection() {
  const { data, update } = useStore();
  // Discovery filters (search + area + price band) apply to BOTH the saved
  // and the suggested lists; the near-me toggle still sorts what remains.
  const [query, setQuery] = useState('');
  const [area, setArea] = useState<string>('Tất cả');
  const [priceBand, setPriceBand] = useState<PriceBandKey>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', address: '', phone: '', hours: '', price: '' });
  // Booking form
  const [bk, setBk] = useState({
    courtName: '',
    address: '',
    dateText: fmtDate(todayISO()),
    start: 17,
    end: 19,
    courts: 2,
    price: '',
  });
  // "Tìm sân gần tôi" (định vị): geocode court addresses once we have a fix,
  // then sort each court group nearest-first. Any location failure simply
  // leaves the normal order in place.
  const loc = useLocation();
  const [nearMe, setNearMe] = useState(false);
  const [courtCoords, setCourtCoords] = useState<Record<string, GeoPoint | null>>({});
  const geoAttempted = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!nearMe || loc.status !== 'ready') return;
    let cancelled = false;
    const addresses = new Set<string>();
    (data?.savedCourts ?? []).forEach((c) => c.address && addresses.add(c.address));
    SUGGESTED_COURTS.forEach((c) => c.address && addresses.add(c.address));
    const missing = [...addresses].filter((a) => !geoAttempted.current.has(a));
    if (missing.length === 0) return;
    missing.forEach((a) => geoAttempted.current.add(a));
    (async () => {
      for (const addr of missing) {
        const p = await loc.geocodeAddress(addr);
        if (cancelled) return;
        setCourtCoords((prev) => ({ ...prev, [addr]: p }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [nearMe, loc.status, loc, data]);
  if (!data) return null;
  const { savedCourts, bookings } = data;
  const courtFilter = { query, area, priceBand };
  // Area chips come from the courts actually present (saved + suggested);
  // keep a selected area visible even if its last court was just removed.
  const areaChips = ['Tất cả', ...courtAreas([...savedCourts, ...SUGGESTED_COURTS])];
  if (area !== 'Tất cả' && !areaChips.includes(area)) areaChips.push(area);
  const filteredSaved = filterCourts(savedCourts, courtFilter);
  const suggestions = filterCourts(SUGGESTED_COURTS, courtFilter);
  const sortedBookings = [...bookings].sort((a, b) => {
    const aPast = daysUntil(a.date) < 0 ? 1 : 0;
    const bPast = daysUntil(b.date) < 0 ? 1 : 0;
    if (aPast !== bPast) return aPast - bPast;
    return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
  });
  const bkHours = Math.max(0, bk.end - bk.start);
  const bkPrice = Number(bk.price.replace(/\D/g, '')) || null;
  const bkCost = bkPrice !== null && bkHours > 0 ? bk.courts * bkHours * bkPrice : null;

  const toggleNearMe = () => {
    if (nearMe) {
      setNearMe(false);
      return;
    }
    setNearMe(true);
    if (loc.status !== 'ready') void loc.requestAndGetPosition();
  };
  const nearActive = nearMe && loc.status === 'ready' && loc.position !== null;
  const coordsOfCourt = (c: { address: string }): GeoPoint | null =>
    courtCoords[c.address] ?? null;
  const savedDisplay: WithDistance<SavedCourt>[] = nearActive
    ? sortByDistance(filteredSaved, loc.position!, coordsOfCourt)
    : [...filteredSaved]
        .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite))
        .map((item) => ({ item, distanceKm: null }));
  // Featured ("Nổi bật" paid slot) courts pin above the rest; the near-me
  // distance sort still applies inside each group.
  const featuredSuggestions = suggestions.filter((c) => c.featured);
  const normalSuggestions = suggestions.filter((c) => !c.featured);
  const suggestedDisplay: WithDistance<SuggestedCourt>[] = nearActive
    ? [
        ...sortByDistance(featuredSuggestions, loc.position!, coordsOfCourt),
        ...sortByDistance(normalSuggestions, loc.position!, coordsOfCourt),
      ]
    : [...featuredSuggestions, ...normalSuggestions].map((item) => ({ item, distanceKm: null }));

  const saveCourt = (c: Omit<SavedCourt, 'id' | 'isFavorite'>) => {
    if (savedCourts.some((s) => nameKey(s.name) === nameKey(c.name))) {
      showMessage('Đã lưu rồi', 'Sân này đã có trong danh sách sân đã lưu.');
      return;
    }
    update((d) => ({
      ...d,
      savedCourts: [...d.savedCourts, { ...c, id: uid('court'), isFavorite: false }],
    }));
  };

  const addManualCourt = () => {
    if (!form.name.trim()) {
      showMessage('Thiếu tên sân', 'Hãy nhập tên sân.');
      return;
    }
    saveCourt({
      name: form.name.trim(),
      address: form.address.trim(),
      district: '',
      phone: form.phone.replace(/\D/g, ''),
      openHours: form.hours.trim(),
      courtsCount: null,
      pricePerHour: form.price ? Number(form.price.replace(/\D/g, '')) : null,
      priceNote: '',
      notes: '',
    });
    setForm({ name: '', address: '', phone: '', hours: '', price: '' });
    setShowAdd(false);
  };

  const createBooking = () => {
    const iso = parseDMY(bk.dateText);
    if (!bk.courtName.trim()) {
      showMessage('Thiếu tên sân', 'Chọn một sân đã lưu hoặc nhập tên sân.');
      return;
    }
    if (!iso) {
      showMessage('Ngày chưa đúng', 'Nhập ngày theo dạng dd/mm/yyyy.');
      return;
    }
    if (bkHours <= 0) {
      showMessage('Giờ chưa đúng', 'Giờ kết thúc phải sau giờ bắt đầu.');
      return;
    }
    const booking: Booking = {
      id: uid('booking'),
      courtName: bk.courtName.trim(),
      address: bk.address.trim(),
      date: iso,
      startHour: bk.start,
      endHour: bk.end,
      courts: bk.courts,
      pricePerHour: bkPrice,
      estCost: bkCost,
      status: 'pending',
    };
    update((d) => ({ ...d, bookings: [...d.bookings, booking] }));
    showMessage('Đã ghi lịch đặt', `${booking.courtName} — ${fmtDate(iso)}, ${bk.start}h–${bk.end}h.`);
  };

  const pushCostToSession = (b: Booking) => {
    if (b.estCost === null) {
      showMessage('Chưa có giá', 'Lịch đặt này chưa có giá sân để tính tiền.');
      return;
    }
    update((d) => {
      const participants: Record<string, { included: boolean; fixed: number | null }> = {};
      hostsOf(d.players)
        .filter((h) => !h.moneyExcluded)
        .forEach((h) => (participants[h.id] = { included: true, fixed: null }));
      return {
        ...d,
        expenses: [
          ...d.expenses,
          {
            id: uid('expense'),
            name: `Tiền sân ${b.courtName}`,
            amount: b.estCost!,
            participants,
          },
        ],
      };
    });
    showMessage('Đã đưa vào Chia tiền', `Đã thêm khoản "Tiền sân ${b.courtName}": ${formatMoney(b.estCost)}.`);
  };

  const cycleStatus = (b: Booking) => {
    const order: BookingStatus[] = ['pending', 'confirmed', 'done'];
    const next =
      b.status === 'cancelled'
        ? 'pending'
        : order[Math.min(order.indexOf(b.status) + 1, order.length - 1)];
    update((d) => ({
      ...d,
      bookings: d.bookings.map((x) => (x.id === b.id ? { ...x, status: next } : x)),
    }));
  };

  return (
    <Section title="🏟 Tìm sân & Đặt sân">
      <View style={styles.nearRow}>
        <ChipButton label="📍 Tìm sân gần tôi" active={nearMe} onPress={toggleNearMe} />
      </View>
      {nearMe && loc.status === 'requesting' && (
        <Text style={styles.dim}>Đang lấy vị trí của bạn…</Text>
      )}
      {nearMe && loc.status === 'denied' && (
        <Text style={styles.dim}>
          Chưa được cấp quyền vị trí — hãy cho phép ứng dụng dùng vị trí trong Cài đặt để xem sân
          gần bạn. Danh sách vẫn hiển thị theo thứ tự thường.
        </Text>
      )}
      {nearMe && loc.status === 'error' && (
        <Text style={styles.dim}>
          Không lấy được vị trí lúc này — danh sách vẫn hiển thị theo thứ tự thường.
        </Text>
      )}
      {nearActive && (
        <Text style={styles.dim}>
          Đã sắp xếp theo khoảng cách từ vị trí của bạn (khoảng cách chỉ gần đúng).
        </Text>
      )}
      <TextInput
        style={[styles.input, { marginTop: 8 }]}
        placeholder="🔍 Tìm theo tên sân hoặc địa chỉ…"
        placeholderTextColor={COLORS.dim}
        value={query}
        onChangeText={setQuery}
      />
      <Text style={styles.filterLabel}>Khu vực</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {areaChips.map((a) => (
            <TouchableOpacity
              key={a}
              onPress={() => setArea(a)}
              style={[styles.filterChip, area === a && styles.filterChipActive]}
            >
              <Text style={[styles.filterText, area === a && { color: COLORS.limeText }]}>
                {a}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
      <Text style={styles.filterLabel}>Giá</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {PRICE_BANDS.map((b) => (
            <TouchableOpacity
              key={b.key}
              onPress={() => setPriceBand(b.key)}
              style={[styles.filterChip, priceBand === b.key && styles.filterChipActive]}
            >
              <Text
                style={[styles.filterText, priceBand === b.key && { color: COLORS.limeText }]}
              >
                {b.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
      <Text style={styles.subTitle}>Sân đã lưu</Text>
      {savedCourts.length === 0 && <Text style={styles.dim}>Chưa lưu sân nào.</Text>}
      {savedCourts.length > 0 && savedDisplay.length === 0 && (
        <Text style={styles.dim}>Không tìm thấy sân nào phù hợp</Text>
      )}
      {savedDisplay.map(({ item: c, distanceKm }) => (
        <View key={c.id}>
          <CourtCard court={c} saved={c} distanceKm={distanceKm} />
            <View style={{ marginTop: -6, marginBottom: 8 }}>
              <ActionButton
                label="📅 Đặt sân này"
                small
                onPress={() =>
                  setBk((s) => ({
                    ...s,
                    courtName: c.name,
                    address: c.address,
                    price: c.pricePerHour ? String(c.pricePerHour) : s.price,
                  }))
                }
              />
            </View>
          </View>
        ))}

      <ActionButton
        label={showAdd ? 'Đóng form thêm sân' : '＋ Thêm sân thủ công'}
        small
        onPress={() => setShowAdd(!showAdd)}
      />
      {showAdd && (
        <View style={styles.formBox}>
          <TextInput style={styles.input} placeholder="Tên sân" placeholderTextColor={COLORS.dim} value={form.name} onChangeText={(t) => setForm({ ...form, name: t })} />
          <TextInput style={styles.input} placeholder="Địa chỉ" placeholderTextColor={COLORS.dim} value={form.address} onChangeText={(t) => setForm({ ...form, address: t })} />
          <TextInput style={styles.input} placeholder="Số điện thoại" placeholderTextColor={COLORS.dim} keyboardType="phone-pad" value={form.phone} onChangeText={(t) => setForm({ ...form, phone: t })} />
          <TextInput style={styles.input} placeholder="Giờ mở cửa (vd: 5h – 22h)" placeholderTextColor={COLORS.dim} value={form.hours} onChangeText={(t) => setForm({ ...form, hours: t })} />
          <TextInput style={styles.input} placeholder="Giá mỗi giờ (số, vd: 70000)" placeholderTextColor={COLORS.dim} keyboardType="number-pad" value={form.price} onChangeText={(t) => setForm({ ...form, price: t })} />
          <ActionButton label="Lưu sân" primary small onPress={addManualCourt} />
        </View>
      )}

      <Text style={styles.subTitle}>Gợi ý sân ở Bình Dương (cũ)</Text>
      {suggestedDisplay.length === 0 && (
        <Text style={styles.dim}>Không tìm thấy sân nào phù hợp</Text>
      )}
      {suggestedDisplay.map(({ item: c, distanceKm }) => (
        <CourtCard
          key={c.name}
          court={{ ...c, notes: '' }}
          onSave={() => saveCourt({ ...c, notes: '' })}
          distanceKm={distanceKm}
          featured={c.featured}
        />
      ))}
      <ActionButton
        label="🔍 Tìm thêm trên Google Maps"
        small
        onPress={() => Linking.openURL(mapsUrl('sân cầu lông Bình Dương'))}
      />

      <Text style={styles.subTitle}>Đặt sân</Text>
      <View style={styles.formBox}>
        <TextInput style={styles.input} placeholder="Tên sân" placeholderTextColor={COLORS.dim} value={bk.courtName} onChangeText={(t) => setBk({ ...bk, courtName: t })} />
        <TextInput style={styles.input} placeholder="Địa chỉ (ghi nhớ kèm lịch)" placeholderTextColor={COLORS.dim} value={bk.address} onChangeText={(t) => setBk({ ...bk, address: t })} />
        <TextInput style={styles.input} placeholder="Ngày (dd/mm/yyyy)" placeholderTextColor={COLORS.dim} value={bk.dateText} onChangeText={(t) => setBk({ ...bk, dateText: t })} />
        <View style={styles.stepRow}>
          <Text style={styles.stepLabel}>Từ {bk.start}h</Text>
          <Stepper value={bk.start} onChange={(v) => setBk({ ...bk, start: v })} min={4} max={23} />
          <Text style={styles.stepLabel}>đến {bk.end}h</Text>
          <Stepper value={bk.end} onChange={(v) => setBk({ ...bk, end: v })} min={5} max={24} />
        </View>
        <View style={styles.stepRow}>
          <Text style={styles.stepLabel}>Số sân</Text>
          <Stepper value={bk.courts} onChange={(v) => setBk({ ...bk, courts: v })} min={1} max={10} />
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Giá/giờ (vd: 70000)"
            placeholderTextColor={COLORS.dim}
            keyboardType="number-pad"
            value={bk.price ? formatGrouped(Number(bk.price.replace(/\D/g, '')) || 0) : ''}
            onChangeText={(t) => setBk({ ...bk, price: t.replace(/\D/g, '') })}
          />
        </View>
        <Text style={styles.dim}>
          Ước tính: {bk.courts} sân × {bkHours} giờ × {bkPrice ? formatMoney(bkPrice) : '—'} ={' '}
          {bkCost !== null ? formatMoney(bkCost) : '—'}
        </Text>
        <ActionButton label="Ghi lịch đặt sân" primary small onPress={createBooking} />
      </View>

      {sortedBookings.map((b) => (
        <View key={b.id} style={styles.card}>
          <View style={styles.cardHead}>
            <Text style={styles.cardName}>{b.courtName}</Text>
            <Text style={styles.statusChip}>{BOOKING_STATUS_LABEL[b.status]}</Text>
          </View>
          <Text style={styles.cardLine}>
            📅 {fmtDate(b.date)} ({relativeDayLabel(b.date)}) · {b.startHour}h–{b.endHour}h ·{' '}
            {b.courts} sân
          </Text>
          {b.estCost !== null && (
            <Text style={styles.cardLine}>💰 Ước tính: {formatMoney(b.estCost)}</Text>
          )}
          {!!b.address && <Text style={styles.dim}>📍 {b.address}</Text>}
          <View style={styles.btnRow}>
            <ActionButton
              label={b.status === 'cancelled' ? 'Đặt lại' : 'Đổi trạng thái'}
              small
              onPress={() => cycleStatus(b)}
            />
            {b.status !== 'cancelled' && (
              <ActionButton
                label="Đã huỷ"
                small
                danger
                onPress={() =>
                  update((d) => ({
                    ...d,
                    bookings: d.bookings.map((x) =>
                      x.id === b.id ? { ...x, status: 'cancelled' as BookingStatus } : x,
                    ),
                  }))
                }
              />
            )}
            <ActionButton label="Đưa tiền sân vào Chia tiền" small onPress={() => pushCostToSession(b)} />
            <ActionButton
              label="Xoá"
              small
              danger
              onPress={() =>
                update((d) => ({ ...d, bookings: d.bookings.filter((x) => x.id !== b.id) }))
              }
            />
          </View>
        </View>
      ))}
    </Section>
  );
}

function Stepper({
  value,
  onChange,
  min,
  max,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
}) {
  return (
    <View style={styles.stepper}>
      <TouchableOpacity style={styles.stepBtn} onPress={() => onChange(Math.max(min, value - 1))}>
        <Text style={styles.stepBtnText}>−</Text>
      </TouchableOpacity>
      <Text style={styles.stepValue}>{value}</Text>
      <TouchableOpacity style={styles.stepBtn} onPress={() => onChange(Math.min(max, value + 1))}>
        <Text style={styles.stepBtnText}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  dim: { color: COLORS.dim, fontSize: 13 },
  nearRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  subTitle: { color: COLORS.text, fontSize: 16, fontWeight: '700', marginTop: 14, marginBottom: 8 },
  card: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    backgroundColor: COLORS.panel2,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardName: { color: COLORS.text, fontSize: 16, fontWeight: '700', flex: 1 },
  districtChip: {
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
  statusChip: {
    color: COLORS.gold,
    fontSize: 11,
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  cardLine: { color: COLORS.text, fontSize: 13, marginTop: 3 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  formBox: { gap: 8, marginTop: 8 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    color: COLORS.text,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: COLORS.panel2,
    fontSize: 14,
  },
  filterChip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  filterChipActive: { backgroundColor: COLORS.lime, borderColor: COLORS.lime },
  filterText: { color: COLORS.text, fontSize: 13 },
  filterLabel: { color: COLORS.dim, fontSize: 12, fontWeight: '700', marginTop: 10, marginBottom: 6 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  stepLabel: { color: COLORS.text, fontSize: 14 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.panel,
  },
  stepBtnText: { color: COLORS.text, fontSize: 18, fontWeight: '700' },
  stepValue: { color: COLORS.text, fontSize: 16, fontWeight: '700', minWidth: 22, textAlign: 'center' },
});
