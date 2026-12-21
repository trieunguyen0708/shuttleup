import React, { useState } from 'react';
import {
  Image,
  Linking,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { directoryStyles as styles } from './DirectoryShared';
import type { RecruitPost, Skill } from './logic';
import {
  SKILLS,
  fmtDate,
  formatMoney,
  isBlockedAuthor,
  parseDMY,
  parseTimeHHmm,
  recruitStatus,
  relativeDayLabel,
  sortRecruitPosts,
  todayISO,
  uid,
  weekdayVi,
} from './logic';
import { useAuth } from './auth';
import { BlockedAuthorsBox, CommunityRulesNote, ReportBlockButtons } from './moderation';
import { isSupabaseConfigured } from './config';
import { useStore } from './store';
import { ActionButton, ChipButton, COLORS, confirmAction, Section, showMessage, SKILL_COLORS, SkillChip } from './ui';

const local = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  half: { flex: 1 },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepperLabel: { color: COLORS.text, fontSize: 14, flex: 1 },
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
});

/** Mở link nhóm Zalo (tự thêm https:// nếu người đăng dán thiếu). */
function openZaloGroup(link: string) {
  const url = /^https?:\/\//i.test(link) ? link : `https://${link}`;
  Linking.openURL(url).catch(() =>
    showMessage('Không mở được link', 'Link nhóm Zalo có vẻ chưa đúng, anh báo người đăng kiểm tra lại nhé.'),
  );
}

/** Ảnh mã QR nhóm Zalo trên thẻ tin: chạm để xem lớn rồi quét vào nhóm. */
function QrImage({ uri }: { uri: string }) {
  const [full, setFull] = useState(false);
  return (
    <View style={{ marginTop: 6 }}>
      <TouchableOpacity
        onPress={() => setFull(true)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
      >
        <Image source={{ uri }} style={{ width: 72, height: 72, borderRadius: 8, backgroundColor: '#fff' }} />
        <Text style={[styles.dim, { flex: 1 }]}>Mã QR nhóm Zalo — chạm để xem lớn, quét mã để vào nhóm</Text>
      </TouchableOpacity>
      <Modal visible={full} transparent animationType="fade" onRequestClose={() => setFull(false)}>
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center', padding: 24 }}
          activeOpacity={1}
          onPress={() => setFull(false)}
        >
          <Image source={{ uri }} style={{ width: '92%', aspectRatio: 1, backgroundColor: '#fff', borderRadius: 12 }} resizeMode="contain" />
          <Text style={{ color: '#fff', marginTop: 14, fontSize: 15 }}>Quét mã để vào nhóm Zalo · chạm để đóng</Text>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

function RecruitCard({ post }: { post: RecruitPost }) {
  const { update } = useStore();
  const [editing, setEditing] = useState(false);
  const status = recruitStatus(post);
  const touch = (patch: Partial<RecruitPost>) =>
    update((d) => ({
      ...d,
      recruitPosts: d.recruitPosts.map((p) =>
        p.id === post.id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p,
      ),
    }));
  const remove = () =>
    confirmAction(
      'Xoá bài tuyển?',
      `Xoá bài tuyển ở "${post.courtName}" khỏi bảng?`,
      () => update((d) => ({ ...d, recruitPosts: d.recruitPosts.filter((p) => p.id !== post.id) })),
      'Xoá',
    );
  if (editing) {
    return (
      <View style={[styles.card, status !== 'open' && styles.cardSold]}>
        <RecruitForm post={post} onDone={() => setEditing(false)} />
      </View>
    );
  }
  return (
    <View style={[styles.card, status !== 'open' && styles.cardSold]}>
      <View style={styles.cardHead}>
        <Text style={styles.cardName}>{post.courtName}</Text>
        <View style={{ flexDirection: 'row', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {(post.skills ?? []).map((s) => (
            <SkillChip key={s} skill={s} />
          ))}
        </View>
      </View>
      <Text style={styles.cardLine}>
        📅 {weekdayVi(post.date)}, {fmtDate(post.date)} ({relativeDayLabel(post.date)})
      </Text>
      <Text style={styles.cardLine}>
        🕖 {post.startTime} – {post.endTime} · Cần thêm {post.slotsNeeded} người
      </Text>
      <Text style={styles.ratingLine}>
        💰 {post.feePerPerson > 0 ? `${formatMoney(post.feePerPerson)}/người` : 'Thoả thuận'}
      </Text>
      {!!post.hostName && <Text style={styles.cardLine}>👤 {post.hostName}</Text>}
      {!!post.note && <Text style={styles.dim}>{post.note}</Text>}
      {!!post.qrImage && <QrImage uri={post.qrImage} />}
      {status === 'closed' && <Text style={styles.soldText}>✅ ĐÃ ĐỦ NGƯỜI</Text>}
      {status === 'past' && <Text style={styles.soldText}>🗓 ĐÃ QUA NGÀY CHƠI</Text>}
      <View style={styles.btnRow}>
        {!!post.zaloLink && (
          <ActionButton label="💬 Nhóm Zalo" small onPress={() => openZaloGroup(post.zaloLink)} />
        )}
        <ActionButton label="✎ Sửa" small onPress={() => setEditing(true)} />
        <ActionButton
          label={post.closed ? 'Mở lại' : 'Đã đủ người'}
          small
          onPress={() => touch({ closed: !post.closed })}
        />
        <ActionButton label="Xoá" small danger onPress={remove} />
      </View>
      <ReportBlockButtons
        target={{
          contentType: 'recruit',
          contentId: post.id,
          ownerId: post.ownerId ?? null,
          authorName: post.hostName,
          title: `Tuyển vãng lai tại ${post.courtName} ngày ${post.date}`,
        }}
      />
    </View>
  );
}

/**
 * Form đăng tin mới (post = undefined) hoặc SỬA một tin đã đăng (post có
 * sẵn, form điền sẵn giá trị cũ — anh yêu cầu 2026-11-27). Lưu sửa tại
 * chỗ: giữ nguyên id/createdAt, chỉ cập nhật nội dung + updatedAt để
 * đồng bộ đẩy bản mới lên server.
 */
function RecruitForm({ post, onDone }: { post?: RecruitPost; onDone: () => void }) {
  const { data, update } = useStore();
  const { user } = useAuth();
  const editing = !!post;
  const [hostName, setHostName] = useState(post?.hostName ?? '');
  const [zaloLink, setZaloLink] = useState(post?.zaloLink ?? '');
  // Ảnh mã QR nhóm Zalo (1 ảnh): lưu local trong lúc soạn, đồng bộ sẽ tải lên kho.
  const [qrImage, setQrImage] = useState(post?.qrImage ?? '');
  const [qrDraftKey, setQrDraftKey] = useState(() => uid('recruitqr'));
  const [pickingQr, setPickingQr] = useState(false);

  const persistQr = async (sourceUri: string): Promise<string> => {
    const shot = await ImageManipulator.manipulateAsync(
      sourceUri,
      [{ resize: { width: 1024 } }],
      { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG },
    );
    // Web: không có documentDirectory — dùng thẳng URI blob:/data: của ảnh
    // đã nén (hiển thị được ngay, đồng bộ sẽ fetch URI này để tải lên kho).
    if (Platform.OS === 'web') return shot.uri;
    const outDir = `${FileSystem.documentDirectory}recruit-qr/`;
    await FileSystem.makeDirectoryAsync(outDir, { intermediates: true }).catch(() => {});
    const dest = `${outDir}${qrDraftKey}.jpg`;
    await FileSystem.copyAsync({ from: shot.uri, to: dest });
    return dest;
  };
  const removeQr = () => {
    // Khi đang sửa: chỉ bỏ chọn, KHÔNG xoá file — lỡ anh bấm Huỷ thì ảnh
    // cũ của tin vẫn còn nguyên. Khi đăng mới thì xoá file nháp luôn.
    // Web: ảnh chỉ là URI blob:/data:, không có file thật để xoá.
    if (!editing && qrImage && Platform.OS !== 'web') {
      FileSystem.deleteAsync(qrImage, { idempotent: true }).catch(() => {});
    }
    setQrImage('');
  };
  const pickQr = async (fromCamera: boolean) => {
    if (pickingQr) return;
    setPickingQr(true);
    try {
      const perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showMessage(
          'Chưa có quyền truy cập',
          fromCamera
            ? 'App cần quyền camera để chụp mã QR. Anh mở Cài đặt > Expo Go > Camera giúp em nhé.'
            : 'App cần quyền thư viện ảnh để chọn ảnh mã QR. Anh mở Cài đặt > Expo Go > Ảnh giúp em nhé.',
        );
        return;
      }
      const res = fromCamera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (!res.canceled && res.assets && res.assets.length > 0) {
        setQrImage(await persistQr(res.assets[0].uri));
      }
    } catch {
      showMessage('Không lấy được ảnh', 'Anh thử lại giúp em nhé.');
    } finally {
      setPickingQr(false);
    }
  };
  const [courtName, setCourtName] = useState(post?.courtName ?? '');
  const [courtId, setCourtId] = useState<string | null>(post?.courtId ?? null);
  const [dateText, setDateText] = useState(() =>
    post ? fmtDate(post.date) : fmtDate(data?.session.date ?? todayISO()),
  );
  const [startText, setStartText] = useState(post?.startTime ?? '19:00');
  const [endText, setEndText] = useState(post?.endTime ?? '21:00');
  const [slots, setSlots] = useState(post?.slotsNeeded ?? 2);
  // Trình độ cần tuyển: chọn NHIỀU mức (2026-11-27), luôn giữ ít nhất 1 mức.
  const [skills, setSkills] = useState<Skill[]>(post?.skills ?? ['TBY']);
  const toggleSkill = (s: Skill) =>
    setSkills((prev) => {
      if (prev.includes(s)) {
        return prev.length > 1 ? prev.filter((x) => x !== s) : prev;
      }
      return SKILLS.filter((x) => x === s || prev.includes(x));
    });
  const [fee, setFee] = useState(post && post.feePerPerson > 0 ? String(post.feePerPerson) : '');
  const [note, setNote] = useState(post?.note ?? '');
  if (!data) return null;
  const savedCourts = data.savedCourts;

  const pickCourt = (id: string, name: string) => {
    setCourtId(id);
    setCourtName(name);
  };
  const typeCourt = (text: string) => {
    setCourtName(text);
    const match = savedCourts.find((c) => c.name === text.trim());
    setCourtId(match ? match.id : null);
  };

  const submit = () => {
    // Đăng/sửa tin tuyển là GHI lên dữ liệu chung của nhóm -> bắt buộc
    // đăng nhập (khách chưa đăng nhập chỉ xem, yêu cầu của anh 2026-12-03).
    if (isSupabaseConfigured && !user) {
      showMessage(
        'Cần đăng nhập',
        'Đăng tin tuyển vãng lai là đăng lên dữ liệu chung của nhóm — anh đăng nhập tài khoản nhóm (mục 👤 Tài khoản ở tab 🎓 Học cầu) rồi đăng lại nhé.',
      );
      return;
    }
    const court = courtName.trim();
    if (!court) {
      showMessage('Thiếu tên sân', 'Anh nhập tên sân (hoặc chọn nhanh sân đã lưu) trước nhé.');
      return;
    }
    const iso = parseDMY(dateText);
    if (!iso) {
      showMessage('Ngày chưa đúng', 'Nhập ngày chơi theo dạng dd/mm/yyyy.');
      return;
    }
    const start = parseTimeHHmm(startText);
    const end = parseTimeHHmm(endText);
    if (!start || !end) {
      showMessage('Giờ chưa đúng', 'Nhập giờ theo dạng HH:mm, ví dụ 19:00.');
      return;
    }
    if (end <= start) {
      showMessage('Giờ chưa đúng', 'Giờ kết thúc phải sau giờ bắt đầu.');
      return;
    }
    const feeDigits = fee.replace(/[^0-9]/g, '');
    const now = new Date().toISOString();
    const fields = {
      hostName: hostName.trim(),
      zaloLink: zaloLink.trim(),
      qrImage,
      courtName: court,
      courtId,
      date: iso,
      startTime: start,
      endTime: end,
      slotsNeeded: slots,
      skills,
      feePerPerson: feeDigits ? parseInt(feeDigits, 10) : 0,
      note: note.trim(),
    };
    if (post) {
      // Sửa tại chỗ: giữ id/createdAt/trạng thái đóng, cập nhật updatedAt.
      update((d) => ({
        ...d,
        recruitPosts: d.recruitPosts.map((p) =>
          p.id === post.id ? { ...p, ...fields, updatedAt: now } : p,
        ),
      }));
      onDone();
      return;
    }
    const newPost: RecruitPost = {
      id: uid('recruit'),
      ...fields,
      closed: false,
      createdAt: now,
      updatedAt: now,
      ownerId: user?.id ?? null,
    };
    update((d) => ({ ...d, recruitPosts: [newPost, ...d.recruitPosts] }));
    setHostName('');
    setZaloLink('');
    setQrImage('');
    setQrDraftKey(uid('recruitqr'));
    setCourtName('');
    setCourtId(null);
    setSlots(2);
    setFee('');
    setNote('');
    onDone();
  };

  return (
    <View style={styles.formBox}>
      <Text style={styles.formTitle}>{editing ? '✎ Sửa tin tuyển' : '＋ Đăng tin tuyển vãng lai'}</Text>
      <TextInput style={styles.input} placeholder="Tên sân" placeholderTextColor={COLORS.dim} value={courtName} onChangeText={typeCourt} />
      {savedCourts.length > 0 && (
        <View style={styles.chipRow}>
          {savedCourts.map((c) => (
            <TouchableOpacity
              key={c.id}
              onPress={() => pickCourt(c.id, c.name)}
              style={[styles.chip, courtId === c.id && styles.chipOn]}
            >
              <Text style={styles.chipText}>{c.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
      <View style={local.row}>
        <TextInput style={[styles.input, local.half]} placeholder="Ngày chơi (dd/mm/yyyy)" placeholderTextColor={COLORS.dim} value={dateText} onChangeText={setDateText} keyboardType="numbers-and-punctuation" />
      </View>
      <View style={local.row}>
        <TextInput style={[styles.input, local.half]} placeholder="Giờ bắt đầu (19:00)" placeholderTextColor={COLORS.dim} value={startText} onChangeText={setStartText} keyboardType="numbers-and-punctuation" />
        <TextInput style={[styles.input, local.half]} placeholder="Giờ kết thúc (21:00)" placeholderTextColor={COLORS.dim} value={endText} onChangeText={setEndText} keyboardType="numbers-and-punctuation" />
      </View>
      <View style={local.stepperRow}>
        <Text style={local.stepperLabel}>Cần thêm mấy người:</Text>
        <View style={local.stepper}>
          <TouchableOpacity style={local.stepBtn} onPress={() => setSlots(Math.max(1, slots - 1))}>
            <Text style={local.stepBtnText}>−</Text>
          </TouchableOpacity>
          <Text style={local.stepValue}>{slots}</Text>
          <TouchableOpacity style={local.stepBtn} onPress={() => setSlots(Math.min(10, slots + 1))}>
            <Text style={local.stepBtnText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>
      <Text style={styles.dim}>Trình độ cần tuyển (chạm để chọn thêm/bỏ — chọn được nhiều mức):</Text>
      <View style={styles.chipRow}>
        {SKILLS.map((s) => (
          <ChipButton key={s} label={s} color={SKILL_COLORS[s]} active={skills.includes(s)} onPress={() => toggleSkill(s)} />
        ))}
      </View>
      <TextInput style={styles.input} placeholder="Phí mỗi người (đ) — để trống/0 = thoả thuận" placeholderTextColor={COLORS.dim} value={fee} onChangeText={setFee} keyboardType="number-pad" />
      <TextInput style={styles.input} placeholder="Tên người đăng" placeholderTextColor={COLORS.dim} value={hostName} onChangeText={setHostName} />
      <TextInput style={styles.input} placeholder="Link nhóm Zalo (dán link zalo.me/g/…)" placeholderTextColor={COLORS.dim} value={zaloLink} onChangeText={setZaloLink} autoCapitalize="none" autoCorrect={false} />
      <Text style={styles.dim}>Mã QR nhóm Zalo (không bắt buộc — người xem quét mã để vào nhóm):</Text>
      {qrImage ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Image source={{ uri: qrImage }} style={{ width: 72, height: 72, borderRadius: 8, backgroundColor: '#fff' }} />
          <ActionButton label="✕ Bỏ ảnh QR" small danger onPress={removeQr} />
        </View>
      ) : (
        <View style={styles.chipRow}>
          <TouchableOpacity style={styles.chip} onPress={() => pickQr(true)}>
            <Text style={styles.chipText}>📷 Chụp mã QR</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.chip} onPress={() => pickQr(false)}>
            <Text style={styles.chipText}>🖼 Chọn ảnh QR</Text>
          </TouchableOpacity>
        </View>
      )}
      <TextInput style={styles.input} placeholder="Ghi chú (điểm hẹn, mang cầu gì…)" placeholderTextColor={COLORS.dim} value={note} onChangeText={setNote} />
      <CommunityRulesNote />
      <ActionButton label={editing ? 'Lưu thay đổi' : 'Đăng tin'} onPress={submit} primary />
      {editing && <ActionButton label="Huỷ" onPress={onDone} />}
    </View>
  );
}

export function RecruitSection() {
  const { data } = useStore();
  const [showForm, setShowForm] = useState(false);
  if (!data) return null;
  // Ẩn tin của người đăng đã bị chặn trên máy này (guideline 1.2).
  const posts = sortRecruitPosts(
    (data.recruitPosts ?? []).filter(
      (p) => !isBlockedAuthor(data.blockedAuthors, p.ownerId, p.hostName),
    ),
  );
  return (
    <Section title="🤝 Tuyển vãng lai">
      {posts.length === 0 && (
        <Text style={styles.dim}>
          Chưa có tin tuyển nào — buổi nào thiếu người, anh đăng tin ở dưới để rủ thêm bạn vãng lai nhé.
        </Text>
      )}
      {posts.map((p) => (
        <RecruitCard key={p.id} post={p} />
      ))}
      <BlockedAuthorsBox />
      {showForm ? (
        <RecruitForm onDone={() => setShowForm(false)} />
      ) : (
        <ActionButton label="＋ Đăng tin tuyển" onPress={() => setShowForm(true)} primary />
      )}
    </Section>
  );
}
