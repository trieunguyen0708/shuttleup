import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import type { Match, MatchKind, Player } from './logic';
import {
  busyPlayerIds,
  generateLineup,
  recordPairs,
  uid,
  validateManualLineup,
} from './logic';
import { useStore } from './store';
import { ActionButton, COLORS, GenderSymbol, Section, showMessage, SkillChip } from './ui';

export function MatchesSection() {
  const { data, update } = useStore();
  const [lineupCourt, setLineupCourt] = useState<number | null>(null);
  const [picks, setPicks] = useState<string[]>([]);
  const [swapFor, setSwapFor] = useState<{ matchId: string; playerId: string } | null>(null);
  const [cancelArm, setCancelArm] = useState<string | null>(null);
  const [kind, setKind] = useState<MatchKind>('free');
  if (!data) return null;
  const { players, matches, session } = data;
  const byId = new Map(players.map((p) => [p.id, p]));
  const busy = busyPlayerIds(matches);

  const KIND_LABELS: Record<MatchKind, string> = {
    free: 'Tự do',
    male: 'Nam vs Nam',
    female: 'Nữ vs Nữ',
    mixed: 'Nam+Nữ vs Nam+Nữ',
  };

  const autoGenerate = () => {
    let ms = [...matches];
    const round = ms.reduce((mx, m) => Math.max(mx, m.round), 0) + 1;
    let added = 0;
    let emptyCourts = 0;
    for (let court = 1; court <= session.courts; court++) {
      if (ms.some((m) => m.court === court)) continue;
      emptyCourts++;
      const lineup = generateLineup(players, ms, data.pairCounts, Math.random, kind);
      if (!lineup) break;
      ms = [...ms, { id: uid('match'), court, teamA: lineup.teamA, teamB: lineup.teamB, round }];
      added++;
    }
    if (added > 0) {
      const finalMatches = ms;
      update((d) => ({ ...d, matches: finalMatches, roundCounter: round }));
      return;
    }
    if (emptyCourts > 0) {
      const waitingCount = players.filter((p) => p.active && !busy.has(p.id)).length;
      showMessage(
        'Chưa xếp được trận',
        waitingCount < 4
          ? `Mới có ${waitingCount} người đang rảnh — cần ít nhất 4 người để xếp một trận.`
          : `Không tìm được 4 người đang rảnh hợp kiểu "${KIND_LABELS[kind]}" mà trình độ cách nhau không quá 2 bậc. Anh thử kiểu Tự do, hoặc xếp thủ công ở từng sân.`,
      );
    }
  };

  const finishMatch = (match: Match) => {
    update((d) => ({
      ...d,
      matches: d.matches.filter((m) => m.id !== match.id),
      players: d.players.map((p) =>
        [...match.teamA, ...match.teamB].includes(p.id) ? { ...p, games: p.games + 1 } : p,
      ),
      pairCounts: recordPairs(d.pairCounts, match),
    }));
  };

  const cancelMatch = (match: Match) => {
    if (cancelArm !== match.id) {
      setCancelArm(match.id);
      return;
    }
    setCancelArm(null);
    update((d) => ({ ...d, matches: d.matches.filter((m) => m.id !== match.id) }));
  };

  const openLineup = (court: number) => {
    const existing = matches.find((m) => m.court === court);
    setPicks(existing ? [...existing.teamA, ...existing.teamB] : []);
    setLineupCourt(court);
  };

  const togglePick = (p: Player) => {
    if (picks.includes(p.id)) {
      setPicks(picks.filter((id) => id !== p.id));
      return;
    }
    if (picks.length >= 4) return;
    const err = validateManualLineup(players, matches, lineupCourt!, [...picks, p.id]);
    if (err && picks.length === 3) {
      showMessage('Chưa xếp được', err);
      return;
    }
    // Busy-on-another-court players are rendered disabled, so just add.
    setPicks([...picks, p.id]);
  };

  const saveLineup = () => {
    if (lineupCourt === null) return;
    const err = validateManualLineup(players, matches, lineupCourt, picks);
    if (err) {
      showMessage('Chưa xếp được', err);
      return;
    }
    const court = lineupCourt;
    update((d) => {
      const existing = d.matches.find((m) => m.court === court);
      const match: Match = {
        id: existing?.id ?? uid('match'),
        court,
        teamA: picks.slice(0, 2),
        teamB: picks.slice(2, 4),
        round: existing?.round ?? d.roundCounter + 1,
      };
      return {
        ...d,
        matches: existing
          ? d.matches.map((m) => (m.id === existing.id ? match : m))
          : [...d.matches, match],
      };
    });
    setLineupCourt(null);
  };

  const applySwap = (otherId: string) => {
    if (!swapFor) return;
    const { matchId, playerId } = swapFor;
    update((d) => {
      const ms = d.matches.map((m) => ({ ...m, teamA: [...m.teamA], teamB: [...m.teamB] }));
      const mine = ms.find((m) => m.id === matchId);
      if (!mine) return d;
      const otherMatch = ms.find(
        (m) => m.id !== matchId && [...m.teamA, ...m.teamB].includes(otherId),
      );
      const replaceIn = (m: Match, from: string, to: string) => {
        m.teamA = m.teamA.map((id) => (id === from ? to : id));
        m.teamB = m.teamB.map((id) => (id === from ? to : id));
      };
      if (otherMatch) {
        replaceIn(mine, playerId, otherId);
        replaceIn(otherMatch, otherId, playerId);
      } else if ([...mine.teamA, ...mine.teamB].includes(otherId)) {
        replaceIn(mine, playerId, '__tmp__');
        replaceIn(mine, otherId, playerId);
        replaceIn(mine, '__tmp__', otherId);
      } else {
        replaceIn(mine, playerId, otherId);
      }
      return { ...d, matches: ms };
    });
    setSwapFor(null);
  };

  const playerChip = (id: string, matchId: string) => {
    const p = byId.get(id);
    if (!p) return null;
    return (
      <TouchableOpacity
        key={id}
        style={styles.chip}
        onPress={() => setSwapFor({ matchId, playerId: id })}
      >
        <GenderSymbol gender={p.gender} />
        <Text style={styles.chipName}>{p.name}</Text>
        <SkillChip skill={p.skill} />
        <Text style={styles.swapIcon}>⇄</Text>
      </TouchableOpacity>
    );
  };

  const swapMatch = swapFor ? matches.find((m) => m.id === swapFor.matchId) : undefined;
  const waiting = players.filter((p) => p.active && !busy.has(p.id));
  const lineupBusyCourt = new Map<string, number>();
  if (lineupCourt !== null) {
    matches
      .filter((m) => m.court !== lineupCourt)
      .forEach((m) => [...m.teamA, ...m.teamB].forEach((id) => lineupBusyCourt.set(id, m.court)));
  }

  return (
    <Section title="Xếp trận">
      <Text style={styles.dim}>Kiểu trận khi bấm XẾP TRẬN (trình độ trong trận lệch nhau tối đa 2 bậc):</Text>
      <View style={styles.kindRow}>
        {(Object.keys(KIND_LABELS) as MatchKind[]).map((k) => (
          <TouchableOpacity
            key={k}
            onPress={() => setKind(k)}
            style={[styles.kindBtn, kind === k && styles.kindBtnActive]}
          >
            <Text style={[styles.kindBtnText, kind === k && { color: COLORS.lime }]}>
              {KIND_LABELS[k]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <ActionButton label="XẾP TRẬN" onPress={autoGenerate} primary />
      {Array.from({ length: session.courts }, (_, i) => i + 1).map((court) => {
        const match = matches.find((m) => m.court === court);
        return (
          <View key={court} style={styles.courtCard}>
            <View style={styles.courtHead}>
              <Text style={styles.courtTitle}>SÂN {court}</Text>
              {match ? (
                <View style={styles.livePill}>
                  <Text style={styles.livePillText}>ĐANG ĐÁNH</Text>
                </View>
              ) : (
                <Text style={styles.dim}>đang trống</Text>
              )}
              {match && <Text style={styles.dim}>Lượt {match.round}</Text>}
            </View>
            {match ? (
              <>
                <Text style={styles.teamLabel}>ĐỘI A</Text>
                <View style={styles.teamRow}>
                  {match.teamA.map((id) => playerChip(id, match.id))}
                </View>
                <Text style={styles.vs}>VS</Text>
                <Text style={styles.teamLabel}>ĐỘI B</Text>
                <View style={styles.teamRow}>
                  {match.teamB.map((id) => playerChip(id, match.id))}
                </View>
                <View style={styles.matchBtns}>
                  <ActionButton label="Kết thúc trận này" onPress={() => finishMatch(match)} small primary />
                </View>
                <View style={styles.matchBtns}>
                  <ActionButton label="✎ Chỉnh thủ công" onPress={() => openLineup(court)} small />
                  <ActionButton
                    label={cancelArm === match.id ? 'Bấm lần nữa để huỷ trận' : 'Huỷ trận'}
                    onPress={() => cancelMatch(match)}
                    small
                    danger
                  />
                </View>
              </>
            ) : (
              <View style={styles.matchBtns}>
                <ActionButton label="✎ Xếp thủ công" onPress={() => openLineup(court)} small />
              </View>
            )}
          </View>
        );
      })}

      <Modal visible={lineupCourt !== null} animationType="slide">
        <View style={styles.modalPage}>
          <Text style={styles.modalTitle}>Xếp thủ công — Sân {lineupCourt}</Text>
          <Text style={styles.dim}>
            Chạm để chọn 4 người: 2 người chọn đầu vào Đội A, 2 người sau vào Đội B. Chạm lại để
            bỏ chọn.
          </Text>
          <View style={styles.slotRow}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={[styles.slot, i < 2 ? styles.slotA : styles.slotB]}>
                <Text style={styles.slotLabel}>{i < 2 ? `Đội A · ${i + 1}` : `Đội B · ${i - 1}`}</Text>
                <Text style={styles.slotName}>
                  {picks[i] ? byId.get(picks[i])?.name ?? '' : '—'}
                </Text>
              </View>
            ))}
          </View>
          <ScrollView style={{ flex: 1 }}>
            {players.map((p) => {
              const busyCourt = lineupBusyCourt.get(p.id);
              const picked = picks.includes(p.id);
              const disabled = busyCourt !== undefined || !p.active;
              return (
                <TouchableOpacity
                  key={p.id}
                  disabled={disabled && !picked}
                  onPress={() => togglePick(p)}
                  style={[
                    styles.pickRow,
                    picked && styles.pickRowActive,
                    disabled && !picked && { opacity: 0.4 },
                  ]}
                >
                  <GenderSymbol gender={p.gender} />
                  <Text style={styles.pickName}>{p.name}</Text>
                  <SkillChip skill={p.skill} />
                  {busyCourt !== undefined && (
                    <Text style={styles.dim}>đang ở sân {busyCourt}</Text>
                  )}
                  {!p.active && <Text style={styles.dim}>đang nghỉ</Text>}
                  {picked && <Text style={styles.pickedMark}>✓ đã chọn</Text>}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <View style={styles.modalBtns}>
            <ActionButton label="Đóng" onPress={() => setLineupCourt(null)} />
            <ActionButton label="Lưu đội hình" onPress={saveLineup} primary />
          </View>
        </View>
      </Modal>

      <Modal visible={swapFor !== null} animationType="slide" transparent>
        <View style={styles.sheetWrap}>
          <View style={styles.sheet}>
            <Text style={styles.modalTitle}>
              Đổi chỗ: {swapFor ? byId.get(swapFor.playerId)?.name : ''}
            </Text>
            <ScrollView>
              <Text style={styles.sheetGroup}>Người đang chờ</Text>
              {waiting.length === 0 && <Text style={styles.dim}>Không có ai đang chờ.</Text>}
              {waiting.map((p) => (
                <TouchableOpacity key={p.id} style={styles.pickRow} onPress={() => applySwap(p.id)}>
                  <GenderSymbol gender={p.gender} />
                  <Text style={styles.pickName}>{p.name}</Text>
                  <SkillChip skill={p.skill} />
                </TouchableOpacity>
              ))}
              {swapMatch && (
                <>
                  <Text style={styles.sheetGroup}>Đổi đội / đổi vị trí trong trận</Text>
                  {[...swapMatch.teamA, ...swapMatch.teamB]
                    .filter((id) => id !== swapFor!.playerId)
                    .map((id) => {
                      const p = byId.get(id)!;
                      return (
                        <TouchableOpacity
                          key={id}
                          style={styles.pickRow}
                          onPress={() => applySwap(id)}
                        >
                          <GenderSymbol gender={p.gender} />
                          <Text style={styles.pickName}>{p.name}</Text>
                          <SkillChip skill={p.skill} />
                        </TouchableOpacity>
                      );
                    })}
                  <Text style={styles.sheetGroup}>Người ở sân khác</Text>
                  {matches
                    .filter((m) => m.id !== swapMatch.id)
                    .flatMap((m) =>
                      [...m.teamA, ...m.teamB].map((id) => {
                        const p = byId.get(id)!;
                        return (
                          <TouchableOpacity
                            key={id}
                            style={styles.pickRow}
                            onPress={() => applySwap(id)}
                          >
                            <GenderSymbol gender={p.gender} />
                            <Text style={styles.pickName}>
                              {p.name} (sân {m.court})
                            </Text>
                            <SkillChip skill={p.skill} />
                          </TouchableOpacity>
                        );
                      }),
                    )}
                </>
              )}
            </ScrollView>
            <ActionButton label="Đóng" onPress={() => setSwapFor(null)} />
          </View>
        </View>
      </Modal>
    </Section>
  );
}

const styles = StyleSheet.create({
  dim: { color: COLORS.dim, fontSize: 13 },
  kindRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 8, marginBottom: 10 },
  kindBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: COLORS.panel2,
  },
  kindBtnActive: { borderColor: COLORS.lime, backgroundColor: 'rgba(163,230,53,0.12)' },
  kindBtnText: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  courtCard: {
    backgroundColor: COLORS.court,
    borderRadius: 14,
    padding: 12,
    marginTop: 12,
  },
  courtHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  courtTitle: { color: '#fff', fontSize: 19, fontWeight: '800', flex: 1 },
  livePill: { backgroundColor: COLORS.lime, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  livePillText: { color: COLORS.limeText, fontSize: 11, fontWeight: '800' },
  teamLabel: { color: '#CFE8D4', fontSize: 12, fontWeight: '700', textAlign: 'center', marginTop: 10 },
  teamRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  chip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  chipName: { color: '#fff', fontSize: 15, fontWeight: '700', flex: 1 },
  swapIcon: { color: '#D8F3DC', fontSize: 14 },
  vs: {
    alignSelf: 'center',
    backgroundColor: COLORS.lime,
    color: COLORS.limeText,
    fontWeight: '800',
    fontSize: 12,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 3,
    marginTop: 10,
    overflow: 'hidden',
  },
  matchBtns: { flexDirection: 'row', gap: 10, marginTop: 12, justifyContent: 'center', flexWrap: 'wrap' },
  modalPage: { flex: 1, backgroundColor: COLORS.bg, padding: 18, paddingTop: 48 },
  modalTitle: { color: COLORS.text, fontSize: 19, fontWeight: '800', marginBottom: 6 },
  slotRow: { flexDirection: 'row', gap: 8, marginVertical: 12 },
  slot: { flex: 1, borderRadius: 10, padding: 8, borderWidth: 1 },
  slotA: { borderColor: COLORS.male, backgroundColor: COLORS.maleBg },
  slotB: { borderColor: COLORS.female, backgroundColor: COLORS.femaleBg },
  slotLabel: { color: COLORS.dim, fontSize: 10, fontWeight: '700' },
  slotName: { color: COLORS.text, fontSize: 13, fontWeight: '700', marginTop: 2 },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  pickRowActive: { backgroundColor: '#22330F', borderRadius: 8, paddingHorizontal: 6 },
  pickName: { color: COLORS.text, fontSize: 16, fontWeight: '600', flex: 1 },
  pickedMark: { color: COLORS.lime, fontSize: 12, fontWeight: '700' },
  modalBtns: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginTop: 12 },
  sheetWrap: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: COLORS.panel,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 18,
    maxHeight: '82%',
  },
  sheetGroup: { color: COLORS.dim, fontSize: 13, fontWeight: '700', marginTop: 14, marginBottom: 4 },
});
