import React from 'react';
import { Text } from 'react-native';

import { AddEntryForm, directoryStyles as styles, RatedCard, ShowHiddenButton } from './DirectoryShared';
import { featuredFirst } from './logic';
import { byUserRating, dirRatingKey, SHOPS } from './shops';
import { useStore } from './store';
import { Section } from './ui';

export function StringingSection() {
  const { data } = useStore();
  if (!data) return null;
  const hidden = new Set(data.hiddenDirEntries);
  const stringersOf = (tier: 'pro' | 'fast') => [
    ...SHOPS.filter((s) => s.stringing?.tier === tier && !hidden.has(dirRatingKey('str', s.id))),
    ...data.customStringers.filter((s) => s.stringing?.tier === tier),
  ];
  const customIds = new Set(data.customStringers.map((s) => s.id));
  return (
    <Section title="🧵 Đan vợt & căng vợt">
      <Text style={styles.tierTitle}>Cấp chuyên nghiệp · máy đan điện tử</Text>
      {featuredFirst(byUserRating(stringersOf('pro'), data.userRatings, 'str')).map((s) => (
        <RatedCard key={`pro-${s.id}`} entry={s} group="str" custom={customIds.has(s.id)} stringingNote={s.stringing?.note} />
      ))}
      <Text style={styles.tierTitle}>Căng lấy liền · tại shop</Text>
      {featuredFirst(byUserRating(stringersOf('fast'), data.userRatings, 'str')).map((s) => (
        <RatedCard key={`fast-${s.id}`} entry={s} group="str" custom={customIds.has(s.id)} stringingNote={s.stringing?.note} />
      ))}
      <ShowHiddenButton group="str" />
      <AddEntryForm group="str" />
      <Text style={styles.dim}>
        Khu vực Bình Dương cũ (Thủ Dầu Một · Thuận An · Dĩ An). Sao ở mục Lớp học và Đan vợt là do
        anh tự chấm và lưu trên máy này. Bài rao bán đồng bộ lên đám mây khi anh đã đăng nhập
        (mục 👤 Tài khoản nhóm ở đầu tab 🎓 Học cầu).
      </Text>
    </Section>
  );
}
