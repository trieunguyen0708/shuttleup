import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { AuthSection } from './src/AuthSection';
import { CoachesSection } from './src/CoachesSection';
import { CourtsSection } from './src/CourtsSection';
import { MarketplaceSection } from './src/MarketplaceSection';
import { MatchesSection } from './src/MatchesSection';
import { MoneySection } from './src/MoneySection';
import { RecruitSection } from './src/RecruitSection';
import { RosterSection } from './src/RosterSection';
import { StringingSection } from './src/StringingSection';
import { TrainingSection } from './src/TrainingSection';
import { addDaysISO, carryOverRoster, fmtDate, hostsOf, parseDMY, todayISO } from './src/logic';
import { seedRoster } from './src/seed';
import { AuthProvider } from './src/auth';
import { StoreProvider, useStore } from './src/store';
import { ActionButton, COLORS, GlassView } from './src/ui';
import { useKeyboardHeight } from './src/useKeyboard';
import logoImage from './assets/icon.png';

/**
 * Nền phát sáng nhẹ cố định phía sau toàn app: ba quầng sáng màu (xanh
 * sân, chanh, xanh dương) để các lớp kính mờ phía trên có ánh để bắt —
 * không có nó thì kính mờ trên nền đen phẳng sẽ gần như không thấy.
 */
function AppBackdrop() {
  return (
    <View style={styles.backdrop} pointerEvents="none">
      <View style={[styles.glow, styles.glowCourt]} />
      <View style={[styles.glow, styles.glowLime]} />
      <View style={[styles.glow, styles.glowBlue]} />
    </View>
  );
}

/** Fixed brand header (logo + app name + tagline), shown above every tab. */
function BrandHeader() {
  return (
    <View style={styles.brandWrap} pointerEvents="box-none">
      <GlassView intensity={50} style={styles.brandGlass}>
        <View style={styles.brandRow}>
          <Image source={logoImage} style={styles.brandLogo} />
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Xếp Trận Cầu Lông</Text>
            <Text style={styles.brandTag}>Xếp trận · Chia tiền · Rao bán · Rèn luyện</Text>
          </View>
        </View>
      </GlassView>
    </View>
  );
}

function SessionHeader() {
  const { data, update } = useStore();
  const [showDate, setShowDate] = useState(false);
  const [dateText, setDateText] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [newDateText, setNewDateText] = useState('');
  const [newCourts, setNewCourts] = useState(2);
  const [carry, setCarry] = useState(true);
  if (!data) return null;
  const { session, players, matches } = data;
  const registered = hostsOf(players).length;
  const total = players.length;
  const today = todayISO();
  const isFuture = session.date > today;

  const setCourts = (n: number) => {
    const count = Math.min(6, Math.max(1, n));
    if (count < session.courts) {
      const blocked = matches.find((m) => m.court > count);
      if (blocked) {
        Alert.alert(
          'Chưa giảm sân được',
          `Sân ${blocked.court} đang có trận. Hãy kết thúc hoặc huỷ trận ở sân đó trước.`,
        );
        return;
      }
    }
    update((d) => ({ ...d, session: { ...d.session, courts: count } }));
  };

  const applyDate = (iso: string | null) => {
    if (!iso) {
      Alert.alert('Ngày chưa đúng', 'Nhập ngày theo dạng dd/mm/yyyy.');
      return;
    }
    update((d) => ({ ...d, session: { ...d.session, date: iso } }));
    setShowDate(false);
  };

  const startNewSession = () => {
    const iso = parseDMY(newDateText);
    if (!iso) {
      Alert.alert('Ngày chưa đúng', 'Nhập ngày theo dạng dd/mm/yyyy.');
      return;
    }
    update((d) => ({
      ...d,
      session: { date: iso, courts: newCourts },
      players: carry ? carryOverRoster(d.players) : seedRoster(),
      matches: [],
      pairCounts: {},
      roundCounter: 0,
      expenses: [],
    }));
    setShowNew(false);
  };

  return (
    <View style={styles.header}>
      <View style={styles.headerRow}>
        <Text style={styles.dateText}>
          Buổi chơi: {fmtDate(session.date)}
          {isFuture ? ' · 📅 Buổi chuẩn bị trước' : ''}
        </Text>
        <ActionButton
          label="📅 Đổi ngày"
          small
          onPress={() => {
            setDateText(fmtDate(session.date));
            setShowDate(true);
          }}
        />
      </View>
      <Text style={styles.summary}>
        {registered} người đăng ký · tổng {total} người
      </Text>
      <View style={styles.headerRow}>
        <Text style={styles.courtsLabel}>Số sân:</Text>
        <View style={styles.stepper}>
          <TouchableOpacity style={styles.stepBtn} onPress={() => setCourts(session.courts - 1)}>
            <Text style={styles.stepBtnText}>−</Text>
          </TouchableOpacity>
          <Text style={styles.stepValue}>{session.courts}</Text>
          <TouchableOpacity style={styles.stepBtn} onPress={() => setCourts(session.courts + 1)}>
            <Text style={styles.stepBtnText}>+</Text>
          </TouchableOpacity>
        </View>
        <View style={{ flex: 1 }} />
        <ActionButton
          label="Buổi mới"
          small
          primary
          onPress={() => {
            setNewDateText(fmtDate(todayISO()));
            setNewCourts(session.courts);
            setCarry(true);
            setShowNew(true);
          }}
        />
      </View>

      <Modal visible={showDate} transparent animationType="fade">
        <View style={styles.modalWrap}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Đổi ngày buổi chơi</Text>
            <TextInput
              value={dateText}
              onChangeText={setDateText}
              style={styles.input}
              placeholder="dd/mm/yyyy"
              placeholderTextColor={COLORS.dim}
            />
            <View style={styles.quickRow}>
              <ActionButton label="Hôm nay" small onPress={() => applyDate(todayISO())} />
              <ActionButton
                label="Ngày mai"
                small
                onPress={() => applyDate(addDaysISO(todayISO(), 1))}
              />
              <ActionButton
                label="−1 ngày"
                small
                onPress={() => setDateText(fmtDate(addDaysISO(session.date, -1)))}
              />
              <ActionButton
                label="+1 ngày"
                small
                onPress={() => setDateText(fmtDate(addDaysISO(session.date, 1)))}
              />
            </View>
            <View style={styles.modalBtns}>
              <ActionButton label="Huỷ" small onPress={() => setShowDate(false)} />
              <ActionButton label="Lưu ngày" small primary onPress={() => applyDate(parseDMY(dateText))} />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showNew} transparent animationType="fade">
        <View style={styles.modalWrap}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Mở buổi mới</Text>
            <Text style={styles.dim}>Ngày chơi (dd/mm/yyyy)</Text>
            <TextInput
              value={newDateText}
              onChangeText={setNewDateText}
              style={styles.input}
              placeholder="dd/mm/yyyy"
              placeholderTextColor={COLORS.dim}
            />
            <View style={styles.headerRow}>
              <Text style={styles.courtsLabel}>Số sân:</Text>
              <View style={styles.stepper}>
                <TouchableOpacity
                  style={styles.stepBtn}
                  onPress={() => setNewCourts(Math.max(1, newCourts - 1))}
                >
                  <Text style={styles.stepBtnText}>−</Text>
                </TouchableOpacity>
                <Text style={styles.stepValue}>{newCourts}</Text>
                <TouchableOpacity
                  style={styles.stepBtn}
                  onPress={() => setNewCourts(Math.min(6, newCourts + 1))}
                >
                  <Text style={styles.stepBtnText}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
            <TouchableOpacity style={styles.carryRow} onPress={() => setCarry(!carry)}>
              <Text style={styles.carryCheck}>{carry ? '☑' : '☐'}</Text>
              <Text style={styles.carryText}>
                Mang theo danh sách buổi trước (tên, Nam/Nữ, trình độ, suất × và giới tính của
                từng bạn đi cùng được giữ nguyên)
              </Text>
            </TouchableOpacity>
            <Text style={styles.dim}>
              {carry
                ? 'Buổi mới bắt đầu với danh sách trên, số trận tính lại từ 0 và phần chia tiền làm mới.'
                : 'Buổi mới dùng danh sách nhóm mặc định.'}
            </Text>
            <View style={styles.modalBtns}>
              <ActionButton label="Huỷ" small onPress={() => setShowNew(false)} />
              <ActionButton label="Mở buổi mới" small primary onPress={startNewSession} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

type TabKey = 'play' | 'courts' | 'shop' | 'learn';

const TABS: { key: TabKey; emoji: string; label: string }[] = [
  { key: 'play', emoji: '🏸', label: 'Buổi chơi' },
  { key: 'courts', emoji: '📅', label: 'Đặt sân' },
  { key: 'shop', emoji: '🛍', label: 'Shop' },
  { key: 'learn', emoji: '🎓', label: 'Học cầu' },
];

function TabBar({ tab, onChange }: { tab: TabKey; onChange: (t: TabKey) => void }) {
  return (
    <View style={styles.tabBarWrap} pointerEvents="box-none">
      <GlassView intensity={55} style={styles.tabGlass}>
        <View style={styles.tabRow}>
          {TABS.map((t) => {
            const active = t.key === tab;
            return (
              <TouchableOpacity
                key={t.key}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
                onPress={() => onChange(t.key)}
              >
                <Text style={styles.tabEmoji}>{t.emoji}</Text>
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </GlassView>
    </View>
  );
}

function Main() {
  const { data } = useStore();
  const [tab, setTab] = useState<TabKey>('play');
  // Extra bottom padding while the keyboard is open, so a focused TextInput
  // in any section can be scrolled clear of the keyboard.
  const keyboardHeight = useKeyboardHeight();
  if (!data) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={COLORS.lime} size="large" />
        <Text style={styles.dim}>Đang tải…</Text>
      </View>
    );
  }
  return (
    <View style={{ flex: 1 }}>
      <AppBackdrop />
      <BrandHeader />
      <ScrollView
        key={tab}
        style={styles.scroll}
        contentContainerStyle={{ paddingTop: 128, paddingBottom: 124 + keyboardHeight }}
        keyboardShouldPersistTaps="handled"
      >
        {tab === 'play' && (
          <>
            <SessionHeader />
            <RosterSection />
            <MatchesSection />
            <MoneySection />
          </>
        )}
        {tab === 'courts' && (
          <>
            <CourtsSection />
            <RecruitSection />
          </>
        )}
        {tab === 'shop' && (
          <>
            <MarketplaceSection />
            <StringingSection />
          </>
        )}
        {tab === 'learn' && (
          <>
            <AuthSection />
            <CoachesSection />
            <TrainingSection />
          </>
        )}
      </ScrollView>
      <TabBar tab={tab} onChange={setTab} />
    </View>
  );
}

export default function App() {
  // Web: nền trang (html/body) mặc định là trắng; nếu khung app vì lý do
  // gì đó không phủ hết màn hình (Safari iOS), phần hở sẽ lộ trắng — sơn
  // nền trang cùng màu nền app để không bao giờ thấy viền trắng.
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.style.backgroundColor = COLORS.bg;
      document.body.style.backgroundColor = COLORS.bg;
    }
  }, []);
  return (
    <StoreProvider>
      <AuthProvider>
        <View style={styles.root}>
          <StatusBar style="light" />
          <Main />
        </View>
      </AuthProvider>
    </StoreProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
    // Web: neo khung app vào khung nhìn (top/left/right/bottom 0) thay vì
    // chỉ dựa vào chuỗi height:100% — Safari iOS có lúc tính chuỗi này
    // sai và khung app co nhỏ lại, lộ nền trang xung quanh.
    ...(Platform.OS === 'web'
      ? { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' }
      : null),
  },
  scroll: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  dim: { color: COLORS.dim, fontSize: 13 },
  header: { paddingHorizontal: 14, paddingTop: 2 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  glow: { position: 'absolute', borderRadius: 999 },
  glowCourt: { width: 340, height: 340, top: -120, right: -100, backgroundColor: 'rgba(20,83,45,0.5)' },
  glowLime: { width: 260, height: 260, top: 280, left: -130, backgroundColor: 'rgba(185,227,60,0.09)' },
  glowBlue: { width: 300, height: 300, bottom: -110, right: -70, backgroundColor: 'rgba(46,134,222,0.12)' },
  brandWrap: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20 },
  brandGlass: {
    paddingTop: 54,
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tabBarWrap: { position: 'absolute', left: 12, right: 12, bottom: 14, zIndex: 20 },
  tabGlass: { borderRadius: 28, padding: 6 },
  tabRow: { flexDirection: 'row' },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  tabBtnActive: {
    backgroundColor: 'rgba(185,227,60,0.16)',
    borderColor: 'rgba(185,227,60,0.30)',
  },
  tabEmoji: { fontSize: 21 },
  tabLabel: { color: COLORS.dim, fontSize: 12, fontWeight: '600' },
  tabLabelActive: { color: COLORS.lime },
  brandLogo: { width: 56, height: 56, borderRadius: 14 },
  brandTag: { color: COLORS.dim, fontSize: 12, marginTop: 3 },
  title: { color: COLORS.text, fontSize: 24, fontWeight: '800' },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, flexWrap: 'wrap' },
  dateText: { color: COLORS.text, fontSize: 16, fontWeight: '700', flex: 1 },
  summary: { color: COLORS.dim, fontSize: 14, marginTop: 8 },
  courtsLabel: { color: COLORS.text, fontSize: 15, fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.panel2,
  },
  stepBtnText: { color: COLORS.text, fontSize: 18, fontWeight: '700' },
  stepValue: { color: COLORS.text, fontSize: 17, fontWeight: '800', minWidth: 22, textAlign: 'center' },
  modalWrap: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 22 },
  modalCard: { backgroundColor: COLORS.panel, borderRadius: 20, padding: 18, gap: 10 },
  modalTitle: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    color: COLORS.text,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: COLORS.panel2,
    fontSize: 15,
  },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
  carryRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  carryCheck: { color: COLORS.lime, fontSize: 18 },
  carryText: { color: COLORS.text, fontSize: 14, flex: 1 },
});
