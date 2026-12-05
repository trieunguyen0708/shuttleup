import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import type { TrainingCategory, TrainingDifficulty, TrainingExercise } from './training';
import {
  EXERCISES,
  TRAINING_CATEGORIES,
  TRAINING_SAFETY_NOTES,
  WEEKLY_PLAN,
  WEEKLY_PLAN_NOTE,
  exercisesByCategory,
} from './training';
import { ChipButton, COLORS, Section } from './ui';

const DIFFICULTY_COLORS: Record<TrainingDifficulty, string> = {
  Dễ: '#3FA34D',
  'Trung bình': '#E67E22',
  Khó: '#C0392B',
};

function DifficultyChip({ difficulty }: { difficulty: TrainingDifficulty }) {
  return (
    <View style={[styles.diffChip, { backgroundColor: DIFFICULTY_COLORS[difficulty] }]}>
      <Text style={styles.diffChipText}>{difficulty}</Text>
    </View>
  );
}

function ExerciseCard({ exercise }: { exercise: TrainingExercise }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.card}>
      <TouchableOpacity onPress={() => setOpen(!open)} activeOpacity={0.7}>
        <View style={styles.cardHead}>
          <Text style={styles.cardName}>{exercise.name}</Text>
          <DifficultyChip difficulty={exercise.difficulty} />
          <Text style={styles.chevron}>{open ? '▾' : '▸'}</Text>
        </View>
        <Text style={styles.cardLine}>🎯 {exercise.target}</Text>
        <Text style={styles.cardLine}>🧰 {exercise.equipment}</Text>
        <Text style={styles.cardLine}>🔁 {exercise.sets}</Text>
        {!open && <Text style={styles.dim}>Chạm để xem cách tập</Text>}
      </TouchableOpacity>
      {open && (
        <View style={styles.stepsBox}>
          {exercise.steps.map((step, i) => (
            <Text key={i} style={styles.stepLine}>
              {i + 1}. {step}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

export function TrainingSection() {
  const [filter, setFilter] = useState<TrainingCategory | 'all'>('all');
  const shown = filter === 'all' ? EXERCISES : exercisesByCategory(filter);
  return (
    <Section title="🏋️ Rèn luyện thể chất">
      <View style={styles.noteBox}>
        {TRAINING_SAFETY_NOTES.map((note, i) => (
          <Text key={i} style={styles.noteText}>
            {i === 0 ? '🔥 ' : '⚠️ '}
            {note}
          </Text>
        ))}
      </View>

      <View style={styles.chipRow}>
        <ChipButton label="Tất cả" active={filter === 'all'} onPress={() => setFilter('all')} />
        {TRAINING_CATEGORIES.map((c) => (
          <ChipButton
            key={c}
            label={c}
            active={filter === c}
            onPress={() => setFilter(c)}
          />
        ))}
      </View>

      {shown.map((e) => (
        <ExerciseCard key={e.id} exercise={e} />
      ))}

      <Text style={styles.subTitle}>📅 Lịch tập gợi ý trong tuần</Text>
      {WEEKLY_PLAN.map((d) => (
        <View key={d.day} style={styles.card}>
          <View style={styles.cardHead}>
            <Text style={styles.cardName}>{d.day}</Text>
          </View>
          <Text style={styles.planTitle}>{d.title}</Text>
          <Text style={styles.cardLine}>🏷 {d.categories.join(' · ')}</Text>
          <Text style={styles.dim}>{d.detail}</Text>
        </View>
      ))}
      <Text style={styles.dim}>{WEEKLY_PLAN_NOTE}</Text>
    </Section>
  );
}

const styles = StyleSheet.create({
  dim: { color: COLORS.dim, fontSize: 13, marginTop: 4 },
  subTitle: { color: COLORS.text, fontSize: 16, fontWeight: '700', marginTop: 14, marginBottom: 8 },
  noteBox: {
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    backgroundColor: COLORS.panel2,
    gap: 6,
  },
  noteText: { color: COLORS.text, fontSize: 13, lineHeight: 19 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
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
  chevron: { color: COLORS.dim, fontSize: 16, fontWeight: '700' },
  diffChip: { borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  diffChipText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  cardLine: { color: COLORS.text, fontSize: 13, marginTop: 3 },
  stepsBox: { marginTop: 8, gap: 4 },
  stepLine: { color: COLORS.text, fontSize: 13, lineHeight: 19 },
  planTitle: { color: COLORS.lime, fontSize: 14, fontWeight: '700', marginTop: 4 },
});
