import React from 'react';

import { AddEntryForm, RatedCard, ShowHiddenButton } from './DirectoryShared';
import { featuredFirst } from './logic';
import { byUserRating, COACHES, dirRatingKey } from './shops';
import { useStore } from './store';
import { Section } from './ui';

export function CoachesSection() {
  const { data } = useStore();
  if (!data) return null;
  const hidden = new Set(data.hiddenDirEntries);
  const coaches = [
    ...COACHES.filter((c) => !hidden.has(dirRatingKey('coach', c.id))),
    ...data.customCoaches,
  ];
  const customIds = new Set(data.customCoaches.map((c) => c.id));
  return (
    <Section title="🎓 Thầy dạy & lớp học">
      {featuredFirst(byUserRating(coaches, data.userRatings, 'coach')).map((c) => (
        <RatedCard key={c.id} entry={c} group="coach" custom={customIds.has(c.id)} />
      ))}
      <ShowHiddenButton group="coach" />
      <AddEntryForm group="coach" />
    </Section>
  );
}
