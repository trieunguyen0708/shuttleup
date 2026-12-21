import React, { useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { useAuth } from './auth';
import { addBlockedAuthor, authorKey, removeBlockedAuthor } from './logic';
import { useStore } from './store';
import { supabase } from './supabase';
import { ActionButton, COLORS, confirmAction, showMessage } from './ui';

// ---------------------------------------------------------------------------
// Kiểm duyệt nội dung người dùng đăng (UGC) — Apple guideline 1.2:
//   - Nút "Báo cáo" trên mỗi tin rao pass đồ / tin tuyển vãng lai: ghi vào
//     bảng `reports` phía Supabase (chỉ admin đọc được, xem SQL App Store
//     2026-12-21). Admin kiểm tra và xử lý: gỡ tin vi phạm, nhắc nhở hoặc
//     khoá người đăng tái phạm.
//   - Nút "Chặn người đăng": ẩn toàn bộ tin của người đó TRÊN MÁY NÀY
//     (danh sách chặn lưu local trong bucket tài khoản, bỏ chặn được).
//   - Quy định cộng đồng ngắn hiện ngay ở form đăng tin: không đăng nội
//     dung phản cảm/lừa đảo/quấy rối; tin vi phạm sẽ bị gỡ.
// Tin cũ chưa có ownerId vẫn báo cáo/chặn được theo tên người đăng.
// ---------------------------------------------------------------------------

export const COMMUNITY_RULES_TEXT =
  'Quy định cộng đồng: chỉ đăng tin cầu lông thật (pass đồ, tuyển người chơi). ' +
  'Không đăng nội dung phản cảm, lừa đảo, spam hay quấy rối người khác. ' +
  'Tin vi phạm sẽ bị gỡ và tài khoản đăng có thể bị khoá.';

/** Dòng quy định cộng đồng đặt trong form đăng tin. */
export function CommunityRulesNote() {
  return <Text style={styles.rules}>{COMMUNITY_RULES_TEXT}</Text>;
}

const REPORT_REASONS = [
  'Nội dung phản cảm / không phù hợp',
  'Lừa đảo / thông tin sai sự thật',
  'Spam / quảng cáo không liên quan',
  'Quấy rối / xúc phạm người khác',
  'Lý do khác',
] as const;

export interface ReportTarget {
  contentType: 'listing' | 'recruit';
  contentId: string;
  ownerId?: string | null;
  authorName: string;
  /** Tiêu đề tin (ảnh chụp nhanh để admin biết tin nào khi tin đã bị gỡ). */
  title: string;
}

/**
 * Hàng nút "🚩 Báo cáo" + "🚫 Chặn người đăng" dưới mỗi tin.
 * Không hiện trên tin của chính mình. Báo cáo cần đăng nhập (bảng reports
 * chỉ nhận ghi từ tài khoản đã đăng nhập để chống spam báo cáo nặc danh);
 * chặn thì khách cũng dùng được vì chỉ lưu trên máy này.
 */
export function ReportBlockButtons({ target }: { target: ReportTarget }) {
  const { user } = useAuth();
  const { update } = useStore();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const isOwnPost = !!user && !!target.ownerId && target.ownerId === user.id;
  if (isOwnPost) return null;

  const block = () => {
    if (!authorKey(target.ownerId, target.authorName)) {
      showMessage(
        'Chưa chặn được',
        'Tin này không có thông tin người đăng nên chưa chặn theo người được — anh dùng nút Báo cáo giúp em nhé.',
      );
      return;
    }
    confirmAction(
      'Chặn người đăng này?',
      `Toàn bộ tin của "${target.authorName || 'người đăng này'}" sẽ bị ẩn trên máy của anh. Anh bỏ chặn lại được ở cuối mục này.`,
      () => {
        update((d) => ({
          ...d,
          blockedAuthors: addBlockedAuthor(d.blockedAuthors, target.ownerId, target.authorName),
        }));
        showMessage('Đã chặn', 'Tin của người này đã được ẩn trên máy của anh.');
      },
      'Chặn',
    );
  };

  const sendReport = async (reason: string) => {
    setPickerOpen(false);
    if (!supabase) return;
    if (!user) {
      showMessage(
        'Cần đăng nhập để báo cáo',
        'Anh đăng nhập tài khoản nhóm (mục 👤 Tài khoản ở tab 🎓 Học cầu) rồi báo cáo lại nhé. Trong lúc chờ, anh có thể bấm "Chặn người đăng" để ẩn tin này ngay.',
      );
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.from('reports').insert({
        content_type: target.contentType,
        content_id: target.contentId,
        reported_owner_id: target.ownerId ?? null,
        reporter_id: user.id,
        reason,
        detail: target.title.slice(0, 300),
      });
      if (error) {
        const missingTable =
          (error as { code?: string }).code === 'PGRST205' ||
          /reports/.test(error.message ?? '');
        showMessage(
          'Chưa gửi được báo cáo',
          missingTable
            ? 'Hệ thống báo cáo đang được thiết lập phía máy chủ. Anh bấm "Chặn người đăng" để ẩn tin này ngay, hoặc báo trực tiếp cho admin nhóm nhé.'
            : 'Gửi báo cáo không thành công, anh thử lại sau nhé.',
        );
        return;
      }
      showMessage(
        'Đã gửi báo cáo',
        'Cảm ơn anh. Admin sẽ kiểm tra tin này và xử lý nếu vi phạm quy định cộng đồng.',
      );
    } catch {
      showMessage('Chưa gửi được báo cáo', 'Gửi báo cáo không thành công, anh thử lại sau nhé.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.btnRow}>
      <ActionButton
        label={busy ? 'Đang gửi…' : '🚩 Báo cáo'}
        small
        onPress={() => setPickerOpen(true)}
      />
      <ActionButton label="🚫 Chặn người đăng" small danger onPress={block} />
      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}
      >
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Báo cáo tin này</Text>
            <Text style={styles.dim}>Anh chọn lý do báo cáo:</Text>
            {REPORT_REASONS.map((r) => (
              <TouchableOpacity key={r} style={styles.reasonBtn} onPress={() => void sendReport(r)}>
                <Text style={styles.reasonText}>{r}</Text>
              </TouchableOpacity>
            ))}
            <ActionButton label="Huỷ" onPress={() => setPickerOpen(false)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

/**
 * Danh sách người đã chặn + nút bỏ chặn, đặt cuối mục rao/tuyển.
 * Không có ai bị chặn thì không hiện gì.
 */
export function BlockedAuthorsBox() {
  const { data, update } = useStore();
  const blocked = data?.blockedAuthors ?? [];
  if (blocked.length === 0) return null;
  return (
    <View style={styles.blockedBox}>
      <Text style={styles.blockedTitle}>🚫 Người đăng đang bị chặn trên máy này</Text>
      {blocked.map((b) => (
        <View key={b.key} style={styles.blockedRow}>
          <Text style={[styles.dim, styles.blockedLabel]}>{b.label}</Text>
          <ActionButton
            label="Bỏ chặn"
            small
            onPress={() =>
              update((d) => ({ ...d, blockedAuthors: removeBlockedAuthor(d.blockedAuthors, b.key) }))
            }
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rules: { color: COLORS.dim, fontSize: 12, lineHeight: 17, marginTop: 6 },
  dim: { color: COLORS.dim, fontSize: 13, marginTop: 4 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#151D19',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 16,
    gap: 8,
  },
  modalTitle: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  reasonBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.panel2,
  },
  reasonText: { color: COLORS.text, fontSize: 14 },
  blockedBox: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
    gap: 6,
  },
  blockedTitle: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
  blockedRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  blockedLabel: { flex: 1, marginTop: 0 },
});
