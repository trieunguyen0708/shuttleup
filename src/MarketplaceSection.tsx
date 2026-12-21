import React, { useState } from 'react';
import { Image, Linking, Modal, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { directoryStyles as styles } from './DirectoryShared';
import {
  formatMoney,
  isAdminEmail,
  isBlockedAuthor,
  isRemoteImageUri,
  listingImagePathFromUrl,
  MAX_LISTING_IMAGES,
  todayISO,
  uid,
} from './logic';
import { ADMIN_EMAIL, isSupabaseConfigured } from './config';
import { useAuth } from './auth';
import type { SaleListing } from './store';
import { useStore } from './store';
import { BlockedAuthorsBox, CommunityRulesNote, ReportBlockButtons } from './moderation';
import { supabase } from './supabase';
import { ActionButton, COLORS, confirmAction, Section, showMessage } from './ui';

const imgStyles = StyleSheet.create({
  main: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: 10,
    marginTop: 8,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  thumbRow: { flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' },
  thumb: { width: 52, height: 52, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.06)' },
  thumbOn: { borderWidth: 2, borderColor: COLORS.lime },
  pickThumbWrap: { position: 'relative', marginRight: 4, marginTop: 4 },
  pickRemove: {
    position: 'absolute',
    top: -7,
    right: -7,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#c0392b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickRemoveText: { color: '#fff', fontSize: 13, fontWeight: '700', lineHeight: 15 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center' },
  modalImg: { width: '100%', height: '72%' },
  modalClose: { position: 'absolute', top: 44, right: 18, zIndex: 2, padding: 10 },
  modalCloseText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  modalCount: { color: '#fff', textAlign: 'center', marginTop: 10, fontSize: 14 },
  modalThumbs: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
    flexWrap: 'wrap',
    paddingHorizontal: 16,
  },
});

/** Ảnh tình trạng trên thẻ bài: ảnh lớn + hàng ảnh nhỏ, chạm để xem phóng to. */
function ListingImages({ images }: { images: string[] }) {
  const [active, setActive] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);
  if (images.length === 0) return null;
  const idx = Math.min(active, images.length - 1);
  const thumbRow = (inModal: boolean) => (
    <View style={inModal ? imgStyles.modalThumbs : imgStyles.thumbRow}>
      {images.map((uri, i) => (
        <TouchableOpacity key={`${uri}-${i}`} onPress={() => setActive(i)}>
          <Image source={{ uri }} style={[imgStyles.thumb, i === idx && imgStyles.thumbOn]} resizeMode="cover" />
        </TouchableOpacity>
      ))}
    </View>
  );
  return (
    <View>
      <TouchableOpacity activeOpacity={0.9} onPress={() => setViewerOpen(true)}>
        <Image source={{ uri: images[idx] }} style={imgStyles.main} resizeMode="cover" />
      </TouchableOpacity>
      {images.length > 1 && thumbRow(false)}
      <Modal visible={viewerOpen} transparent animationType="fade" onRequestClose={() => setViewerOpen(false)}>
        <View style={imgStyles.modalBg}>
          <TouchableOpacity style={imgStyles.modalClose} onPress={() => setViewerOpen(false)}>
            <Text style={imgStyles.modalCloseText}>✕ Đóng</Text>
          </TouchableOpacity>
          <Image source={{ uri: images[idx] }} style={imgStyles.modalImg} resizeMode="contain" />
          <Text style={imgStyles.modalCount}>
            Ảnh {idx + 1}/{images.length}
            {images.length > 1 ? ' — chạm ảnh nhỏ bên dưới để đổi' : ''}
          </Text>
          {images.length > 1 && thumbRow(true)}
        </View>
      </Modal>
    </View>
  );
}

function ListingCard({ listing }: { listing: SaleListing }) {
  const { update } = useStore();
  const { user } = useAuth();
  // Khoá xoá bài (yêu cầu của anh 2026-11-27): chỉ khi đang đăng nhập
  // đúng tài khoản admin mới xoá được; phía máy chủ Supabase cũng chặn
  // tương tự (RLS) nên sửa app cũng không lách được. Thành viên khác
  // bấm Xoá chỉ thấy hướng dẫn liên hệ admin.
  const canDelete = isAdminEmail(user?.email, ADMIN_EMAIL);
  const toggleSold = () =>
    update((d) => ({
      ...d,
      listings: d.listings.map((l) => (l.id === listing.id ? { ...l, sold: !l.sold } : l)),
    }));
  const doDelete = () => {
    update((d) => ({ ...d, listings: d.listings.filter((l) => l.id !== listing.id) }));
    // Xoá luôn file ảnh trên kho chứa (best-effort, lỗi thì bỏ qua).
    if (supabase) {
      const paths = (listing.images ?? [])
        .map(listingImagePathFromUrl)
        .filter((p): p is string => !!p);
      if (paths.length > 0) {
        void supabase.storage
          .from('listing-images')
          .remove(paths)
          .catch(() => {});
      }
    }
  };
  const remove = () => {
    if (!canDelete) {
      showMessage(
        '🔒 Chỉ admin mới xoá được bài',
        'Muốn gỡ bài đăng, hãy liên hệ anh Triệu (admin nhóm) để được gỡ nhé.',
      );
      return;
    }
    confirmAction('Xoá bài đăng?', `Xoá "${listing.title}" khỏi bảng rao?`, doDelete, 'Xoá');
  };
  return (
    <View style={[styles.card, listing.sold && styles.cardSold]}>
      <View style={styles.cardHead}>
        <Text style={styles.cardName}>{listing.title}</Text>
        <Text style={styles.areaChip}>{listing.condition === 'new' ? 'Mới' : 'Pass lại'}</Text>
      </View>
      {listing.price !== null && <Text style={styles.ratingLine}>💰 {formatMoney(listing.price)}đ</Text>}
      {!!listing.sellerName && <Text style={styles.cardLine}>👤 {listing.sellerName}</Text>}
      {!!listing.note && <Text style={styles.dim}>{listing.note}</Text>}
      <ListingImages images={listing.images ?? []} />
      {listing.sold && <Text style={styles.soldText}>✅ ĐÃ BÁN</Text>}
      <View style={styles.btnRow}>
        {!!listing.phone && (
          <>
            <ActionButton label="📞 Gọi" small onPress={() => Linking.openURL(`tel:${listing.phone}`)} />
            <ActionButton label="Zalo" small onPress={() => Linking.openURL(`https://zalo.me/${listing.phone}`)} />
          </>
        )}
        <ActionButton label={listing.sold ? 'Mở bán lại' : 'Đã bán'} small onPress={toggleSold} />
        <ActionButton label={canDelete ? 'Xoá' : '🔒 Xoá'} small danger onPress={remove} />
      </View>
      <ReportBlockButtons
        target={{
          contentType: 'listing',
          contentId: listing.id,
          ownerId: listing.ownerId ?? null,
          authorName: listing.sellerName,
          title: listing.title,
        }}
      />
    </View>
  );
}

function AddListingForm() {
  const { update } = useStore();
  const { user } = useAuth();
  const [draftId, setDraftId] = useState(() => uid('sale'));
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [condition, setCondition] = useState<'new' | 'used'>('used');
  const [sellerName, setSellerName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);

  /** Nén ảnh về tối đa 1024px / JPEG 0.7 rồi chép vào thư mục bền của app,
   *  để file còn nguyên cho tới khi đồng bộ tải lên kho xong.
   *  Web: không có documentDirectory — dùng thẳng URI blob:/data: của ảnh
   *  đã nén (hiển thị được ngay, đồng bộ sẽ fetch URI này để tải lên kho). */
  const persistPicked = async (uri: string): Promise<string | null> => {
    try {
      const saved = await ImageManipulator.manipulateAsync(uri, [{ resize: { width: 1024 } }], {
        compress: 0.7,
        format: ImageManipulator.SaveFormat.JPEG,
      });
      if (Platform.OS === 'web') return saved.uri;
      const dir = `${FileSystem.documentDirectory}listing-images/`;
      try {
        await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
      } catch {
        // thư mục đã tồn tại
      }
      const dest = `${dir}${draftId}_${Date.now()}.jpg`;
      await FileSystem.copyAsync({ from: saved.uri, to: dest });
      return dest;
    } catch {
      return null;
    }
  };

  const addFromAssets = async (assets: ImagePicker.ImagePickerAsset[]) => {
    const room = MAX_LISTING_IMAGES - images.length;
    if (room <= 0) return;
    const added: string[] = [];
    for (const asset of assets.slice(0, room)) {
      const savedUri = await persistPicked(asset.uri);
      if (savedUri) added.push(savedUri);
    }
    if (added.length > 0) {
      setImages((prev) => [...prev, ...added].slice(0, MAX_LISTING_IMAGES));
    } else {
      showMessage('Không thêm được ảnh', 'Ảnh này không đọc được, anh thử ảnh khác nhé.');
    }
  };

  const pickFromLibrary = async () => {
    if (picking) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showMessage(
        'Chưa có quyền xem ảnh',
        'Anh cho phép ứng dụng truy cập thư viện ảnh (Cài đặt > Expo Go > Ảnh) để đính kèm ảnh món đồ nhé.',
      );
      return;
    }
    setPicking(true);
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: MAX_LISTING_IMAGES - images.length,
        quality: 1,
      });
      if (!res.canceled) await addFromAssets(res.assets);
    } finally {
      setPicking(false);
    }
  };

  const takePhoto = async () => {
    if (picking) return;
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      showMessage(
        'Chưa có quyền dùng camera',
        'Anh cho phép ứng dụng dùng camera (Cài đặt > Expo Go > Camera) để chụp ảnh món đồ nhé.',
      );
      return;
    }
    setPicking(true);
    try {
      const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
      if (!res.canceled) await addFromAssets(res.assets);
    } finally {
      setPicking(false);
    }
  };

  const removePicked = (uri: string) => {
    setImages((prev) => prev.filter((u) => u !== uri));
    // Web: ảnh chỉ là URI blob:/data:, không có file thật để xoá.
    if (!isRemoteImageUri(uri) && Platform.OS !== 'web') {
      void FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
    }
  };

  const submit = () => {
    // Đăng bài là GHI lên dữ liệu chung của nhóm -> bắt buộc đăng nhập
    // (khách chưa đăng nhập chỉ xem, theo yêu cầu của anh 2026-12-03).
    if (isSupabaseConfigured && !user) {
      showMessage(
        'Cần đăng nhập',
        'Đăng bài pass đồ là đăng lên dữ liệu chung của nhóm — anh đăng nhập tài khoản nhóm (mục 👤 Tài khoản ở tab 🎓 Học cầu) rồi đăng lại nhé.',
      );
      return;
    }
    const trimmed = title.trim();
    if (!trimmed) {
      showMessage('Thiếu tên món đồ', 'Anh nhập tên món cần bán trước nhé.');
      return;
    }
    const digits = price.replace(/[^0-9]/g, '');
    const listing: SaleListing = {
      id: draftId,
      title: trimmed,
      price: digits ? parseInt(digits, 10) : null,
      condition,
      sellerName: sellerName.trim(),
      phone: phone.replace(/[^0-9]/g, ''),
      note: note.trim(),
      images,
      sold: false,
      createdAt: todayISO(),
      ownerId: user?.id ?? null,
    };
    update((d) => ({ ...d, listings: [listing, ...d.listings] }));
    setTitle('');
    setPrice('');
    setSellerName('');
    setPhone('');
    setNote('');
    setImages([]);
    setDraftId(uid('sale'));
  };
  return (
    <View style={styles.formBox}>
      <Text style={styles.formTitle}>＋ Đăng bán / pass đồ</Text>
      <TextInput style={styles.input} placeholder="Tên món đồ (VD: Vợt Yonex Astrox 88D Pro)" placeholderTextColor={COLORS.dim} value={title} onChangeText={setTitle} />
      <TextInput style={styles.input} placeholder="Giá (đ) — để trống nếu thoả thuận" placeholderTextColor={COLORS.dim} value={price} onChangeText={setPrice} keyboardType="number-pad" />
      <View style={styles.chipRow}>
        <TouchableOpacity onPress={() => setCondition('used')} style={[styles.chip, condition === 'used' && styles.chipOn]}>
          <Text style={styles.chipText}>Pass lại (đã dùng)</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setCondition('new')} style={[styles.chip, condition === 'new' && styles.chipOn]}>
          <Text style={styles.chipText}>Mới</Text>
        </TouchableOpacity>
      </View>
      <TextInput style={styles.input} placeholder="Tên người bán" placeholderTextColor={COLORS.dim} value={sellerName} onChangeText={setSellerName} />
      <TextInput style={styles.input} placeholder="Số điện thoại liên hệ" placeholderTextColor={COLORS.dim} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <TextInput style={styles.input} placeholder="Ghi chú (tình trạng, size, màu…)" placeholderTextColor={COLORS.dim} value={note} onChangeText={setNote} />
      <Text style={styles.dim}>📷 Ảnh tình trạng món đồ (tối đa {MAX_LISTING_IMAGES} ảnh):</Text>
      {images.length > 0 && (
        <View style={imgStyles.thumbRow}>
          {images.map((uri) => (
            <View key={uri} style={imgStyles.pickThumbWrap}>
              <Image source={{ uri }} style={imgStyles.thumb} resizeMode="cover" />
              <TouchableOpacity style={imgStyles.pickRemove} onPress={() => removePicked(uri)}>
                <Text style={imgStyles.pickRemoveText}>✕</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}
      {images.length < MAX_LISTING_IMAGES && (
        <View style={styles.chipRow}>
          <TouchableOpacity onPress={takePhoto} style={styles.chip}>
            <Text style={styles.chipText}>📷 Chụp ảnh</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={pickFromLibrary} style={styles.chip}>
            <Text style={styles.chipText}>🖼 Chọn từ thư viện</Text>
          </TouchableOpacity>
        </View>
      )}
      <Text style={styles.dim}>
        Ảnh sẽ tự tải lên khi có mạng và anh đã đăng nhập tài khoản nhóm — người mua mở bài là thấy ảnh ngay.
      </Text>
      <CommunityRulesNote />
      <ActionButton label="Đăng bài" onPress={submit} primary />
    </View>
  );
}

export function MarketplaceSection() {
  const { data } = useStore();
  if (!data) return null;
  // Ẩn tin của người đăng đã bị chặn trên máy này (guideline 1.2).
  const visible = data.listings.filter(
    (l) => !isBlockedAuthor(data.blockedAuthors, l.ownerId, l.sellerName),
  );
  const openListings = visible.filter((l) => !l.sold);
  const soldListings = visible.filter((l) => l.sold);
  return (
    <Section title="🛍 Rao bán & pass đồ">
      <Text style={styles.dim}>
        🔒 Bài đăng chỉ được xoá bởi admin. Muốn gỡ bài, hãy liên hệ anh Triệu (admin nhóm).
      </Text>
      {data.listings.length === 0 && (
        <Text style={styles.dim}>Chưa có bài đăng nào — anh đăng món đầu tiên ở form dưới nhé.</Text>
      )}
      {openListings.map((l) => (
        <ListingCard key={l.id} listing={l} />
      ))}
      {soldListings.map((l) => (
        <ListingCard key={l.id} listing={l} />
      ))}
      <BlockedAuthorsBox />
      <AddListingForm />
    </Section>
  );
}
