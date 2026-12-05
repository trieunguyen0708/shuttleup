import React, { useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import type { Gender, Player, Skill } from './logic';
import {
  SKILLS,
  addHost,
  busyPlayerIds,
  guestsOf,
  hostsOf,
  nameKey,
  removeGuest,
  renamePlayer,
  setGuestGender,
  setGuestSkill,
  setHostGender,
  setHostSkill,
  setPartySize,
} from './logic';
import { useStore } from './store';
import {
  ActionButton,
  COLORS,
  confirmAction,
  GenderSymbol,
  GenderToggle,
  PartyToggle,
  Section,
  showMessage,
  SkillChip,
} from './ui';

export function RosterSection() {
  const { data, update } = useStore();
  const [newName, setNewName] = useState('');
  const [newGender, setNewGender] = useState<Gender>('male');
  const [newSkill, setNewSkill] = useState<Skill>('TBY');
  const [renameTarget, setRenameTarget] = useState<Player | null>(null);
  const [renameText, setRenameText] = useState('');
  if (!data) return null;
  const { players, matches } = data;
  const busy = busyPlayerIds(matches);
  const hosts = hostsOf(players);

  const trySetParty = (host: Player, size: number) => {
    if (size < host.partySize) {
      const guests = guestsOf(players, host.id);
      const removed = guests.slice(size - 1);
      const onCourt = removed.find((g) => busy.has(g.id));
      if (onCourt) {
        showMessage('Chưa giảm suất được', `${onCourt.name} đang ở trên sân.`);
        return;
      }
    }
    update((d) => ({ ...d, players: setPartySize(d.players, host.id, size) }));
  };

  const doAdd = () => {
    const name = newName.trim();
    if (!name) return;
    const res = addHost(players, name, newGender, newSkill);
    if (!res) {
      showMessage('Đã có người này', 'Tên này đã có trong danh sách hôm nay.');
      return;
    }
    setNewName('');
    update((d) => ({ ...d, players: res.players }));
  };

  const doRename = () => {
    if (!renameTarget) return;
    const cleaned = renameText.trim();
    if (!cleaned) return;
    const dup = players.some(
      (p) => p.id !== renameTarget.id && nameKey(p.name) === nameKey(cleaned),
    );
    if (dup) {
      showMessage('Trùng tên', 'Tên này đã có trong danh sách.');
      return;
    }
    update((d) => ({ ...d, players: renamePlayer(d.players, renameTarget.id, cleaned) }));
    setRenameTarget(null);
  };

  const toggleActive = (p: Player) => {
    if (busy.has(p.id) && p.active) {
      showMessage('Đang trên sân', `${p.name} đang đánh, không chuyển sang nghỉ được.`);
      return;
    }
    update((d) => ({
      ...d,
      players: d.players.map((x) => (x.id === p.id ? { ...x, active: !x.active } : x)),
    }));
  };

  const deleteHost = (host: Player) => {
    const ids = [host.id, ...guestsOf(players, host.id).map((g) => g.id)];
    if (ids.some((id) => busy.has(id))) {
      showMessage('Đang trên sân', 'Người này (hoặc bạn đi cùng) đang đánh, chưa xoá được.');
      return;
    }
    confirmAction(
      'Xoá khỏi danh sách?',
      `Xoá ${host.name} khỏi buổi hôm nay?`,
      () => update((d) => ({ ...d, players: d.players.filter((p) => !ids.includes(p.id)) })),
      'Xoá',
    );
  };

  const removeGuestFlow = (g: Player) => {
    if (busy.has(g.id)) {
      showMessage('Đang trên sân', `${g.name} đang đánh, chưa bớt được.`);
      return;
    }
    confirmAction(
      'Bớt bạn đi cùng?',
      `Bớt ${g.name} khỏi buổi hôm nay?`,
      () => update((d) => ({ ...d, players: removeGuest(d.players, g.id) })),
      'Bớt',
    );
  };

  const clearToday = () => {
    confirmAction(
      'Xoá danh sách hôm nay?',
      'Xoá toàn bộ người chơi (kể cả bạn đi cùng), huỷ các trận đang xếp và làm trống phần chia tiền. Tên khoản chi và số tiền vẫn giữ. Không hoàn tác được.',
      () =>
        update((d) => ({
          ...d,
          players: [],
          matches: [],
          pairCounts: {},
          expenses: d.expenses.map((e) => ({ ...e, participants: {}, slotFixed: {} })),
        })),
      'Xoá hết',
    );
  };

  return (
    <>
      <Section title="Danh sách đi hôm nay">
        {players.length === 0 && <Text style={styles.dim}>Chưa có ai. Thêm người ở ô bên dưới.</Text>}
        {players.map((p) => (
          <View
            key={p.id}
            style={[
              styles.listRow,
              p.guestOfId !== null && styles.guestRow,
              !p.active && { opacity: 0.45 },
            ]}
          >
            <GenderSymbol gender={p.gender} />
            <Text style={styles.listName}>{p.name}</Text>
            <SkillChip skill={p.skill} />
            {!p.active && <Text style={styles.dim}>đang nghỉ</Text>}
            <TouchableOpacity
              onPress={() => (p.guestOfId === null ? deleteHost(p) : removeGuestFlow(p))}
              hitSlop={10}
            >
              <Text style={styles.deleteX}>✕</Text>
            </TouchableOpacity>
          </View>
        ))}
        <View style={styles.addRow}>
          <TextInput
            value={newName}
            onChangeText={setNewName}
            placeholder="Tên người mới"
            placeholderTextColor={COLORS.dim}
            style={styles.input}
          />
          <GenderToggle gender={newGender} onChange={setNewGender} small />
          <ActionButton label="＋ Thêm" onPress={doAdd} small primary />
        </View>
        <View style={[styles.skillRow, { marginTop: 8, alignItems: 'center' }]}>
          <Text style={styles.dim}>Trình độ:</Text>
          {SKILLS.map((s: Skill) => (
            <TouchableOpacity
              key={s}
              onPress={() => setNewSkill(s)}
              style={[styles.skillBtn, newSkill === s && styles.skillBtnActive]}
            >
              <Text style={[styles.skillBtnText, newSkill === s && { color: COLORS.lime }]}>
                {s}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={styles.dim}>
          Ai huỷ slot thì bấm ✕ ở cuối dòng để bớt người — bấm ✕ ở dòng chủ sẽ xoá cả chủ lẫn
          bạn đi cùng.
        </Text>
      </Section>

      <Section title="Sửa danh sách hôm nay">
        {hosts.map((host) => (
          <View key={host.id} style={styles.editorBlock}>
            <View style={styles.editorRow}>
              <TouchableOpacity
                onPress={() => {
                  setRenameTarget(host);
                  setRenameText(host.name);
                }}
                style={styles.nameBtn}
              >
                <Text style={styles.editorName}>{host.name} ✎</Text>
              </TouchableOpacity>
              <GenderToggle
                gender={host.gender}
                onChange={(g) =>
                  update((d) => ({ ...d, players: setHostGender(d.players, host.id, g) }))
                }
                small
              />
              <TouchableOpacity onPress={() => deleteHost(host)}>
                <Text style={styles.deleteX}>✕</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.editorRow}>
              <View style={styles.skillRow}>
                {SKILLS.map((s: Skill) => (
                  <TouchableOpacity
                    key={s}
                    onPress={() =>
                      update((d) => ({ ...d, players: setHostSkill(d.players, host.id, s) }))
                    }
                    style={[styles.skillBtn, host.skill === s && styles.skillBtnActive]}
                  >
                    <Text style={[styles.skillBtnText, host.skill === s && { color: COLORS.lime }]}>
                      {s}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <PartyToggle size={host.partySize} onChange={(n) => trySetParty(host, n)} />
              <ChipToggle
                label={host.active ? 'Có mặt' : 'Nghỉ'}
                active={host.active}
                onPress={() => toggleActive(host)}
              />
            </View>
            {guestsOf(players, host.id).map((g) => (
              <View key={g.id}>
                <View style={styles.guestEditRow}>
                  <Text style={styles.guestEditLabel}>+ {g.name}:</Text>
                  <GenderToggle
                    gender={g.gender}
                    onChange={(gender) =>
                      update((d) => ({ ...d, players: setGuestGender(d.players, g.id, gender) }))
                    }
                    small
                  />
                </View>
                <View style={[styles.guestEditRow, { marginTop: 2 }]}>
                  <View style={styles.skillRow}>
                    {SKILLS.map((s: Skill) => (
                      <TouchableOpacity
                        key={s}
                        onPress={() =>
                          update((d) => ({ ...d, players: setGuestSkill(d.players, g.id, s) }))
                        }
                        style={[styles.skillBtn, g.skill === s && styles.skillBtnActive]}
                      >
                        <Text
                          style={[styles.skillBtnText, g.skill === s && { color: COLORS.lime }]}
                        >
                          {s}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>
            ))}
          </View>
        ))}

        <View style={{ marginTop: 14 }}>
          <ActionButton label="🗑 Xoá danh sách hôm nay" onPress={clearToday} danger small />
        </View>
      </Section>

      <Modal visible={renameTarget !== null} transparent animationType="fade">
        <View style={styles.modalWrap}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Đổi tên</Text>
            <TextInput
              value={renameText}
              onChangeText={setRenameText}
              style={styles.input}
              autoFocus
            />
            <View style={styles.modalBtns}>
              <ActionButton label="Huỷ" onPress={() => setRenameTarget(null)} small />
              <ActionButton label="Lưu" onPress={doRename} small primary />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

function ChipToggle({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.chipToggle, active && { borderColor: COLORS.lime }]}
    >
      <Text style={[styles.chipToggleText, active && { color: COLORS.lime }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  dim: { color: COLORS.dim, fontSize: 13 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  guestRow: { marginLeft: 18, borderStyle: 'dashed' },
  listName: { color: COLORS.text, fontSize: 16, fontWeight: '600', flex: 1 },
  editorBlock: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
    paddingVertical: 8,
  },
  editorRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 },
  nameBtn: { flex: 1, minWidth: 90 },
  editorName: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  deleteX: { color: COLORS.danger, fontSize: 18, paddingHorizontal: 4 },
  skillRow: { flexDirection: 'row', gap: 4, flexWrap: 'wrap', flex: 1 },
  skillBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  skillBtnActive: { borderColor: COLORS.lime, backgroundColor: '#26330F' },
  skillBtnText: { color: COLORS.dim, fontSize: 11 },
  guestEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 14,
    marginTop: 6,
  },
  guestEditLabel: { color: COLORS.dim, fontSize: 13, flex: 1 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, flexWrap: 'wrap' },
  input: {
    flex: 1,
    minWidth: 110,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    color: COLORS.text,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: COLORS.panel2,
    fontSize: 15,
  },
  chipToggle: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipToggleText: { color: COLORS.dim, fontSize: 12 },
  modalWrap: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: { backgroundColor: COLORS.panel, borderRadius: 14, padding: 18 },
  modalTitle: { color: COLORS.text, fontSize: 17, fontWeight: '700', marginBottom: 12 },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 14 },
});
