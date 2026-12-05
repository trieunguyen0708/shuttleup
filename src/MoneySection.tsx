import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import type { CalcState, Expense, Player } from './logic';
import {
  applyGenderAmounts,
  CALC_INITIAL,
  calcDisplay,
  calcPress,
  calcResult,
  computeFixedOverage,
  computeMoneyTotals,
  fmtDate,
  formatGrouped,
  formatMoney,
  guestsOf,
  hostsOf,
  setPartySize,
  slotWeight,
  slotsOf,
  uid,
} from './logic';
import { useStore } from './store';
import { ActionButton, COLORS, confirmAction, GenderSymbol, PartyToggle, Section, showMessage } from './ui';
import { useKeyboardHeight } from './useKeyboard';

function Calculator({ onUseResult }: { onUseResult: (v: number) => void }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<CalcState>(CALC_INITIAL);
  const result = calcResult(state);
  const keys: string[][] = [
    ['7', '8', '9', '/'],
    ['4', '5', '6', '*'],
    ['1', '2', '3', '-'],
    ['C', '0', 'back', '+'],
  ];
  const label = (k: string) =>
    k === '/' ? '÷' : k === '*' ? '×' : k === '-' ? '−' : k === 'back' ? '⌫' : k;
  return (
    <View style={styles.calcBox}>
      <TouchableOpacity onPress={() => setOpen(!open)} style={styles.calcHead}>
        <Text style={styles.calcHeadText}>🧮 Máy tính</Text>
        <Text style={styles.dim}>{open ? 'Thu gọn ▲' : 'Mở ra ▼'}</Text>
      </TouchableOpacity>
      {open && (
        <>
          <View style={styles.calcDisplay}>
            <Text style={styles.calcExpr}>{state.expr || ' '}</Text>
            <Text style={styles.calcValue}>{calcDisplay(state)}</Text>
          </View>
          {keys.map((row, i) => (
            <View key={i} style={styles.calcRow}>
              {row.map((k) => (
                <TouchableOpacity
                  key={k}
                  style={[styles.calcKey, (k === 'C' || k === 'back') && styles.calcKeyDanger]}
                  onPress={() => setState((s) => calcPress(s, k))}
                >
                  <Text style={styles.calcKeyText}>{label(k)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ))}
          <TouchableOpacity style={styles.calcEquals} onPress={() => setState((s) => calcPress(s, '='))}>
            <Text style={styles.calcEqualsText}>=</Text>
          </TouchableOpacity>
          <ActionButton
            label="Dùng kết quả làm số tiền khoản chi"
            onPress={() => {
              if (result === null) {
                showMessage('Chưa có kết quả', 'Máy tính đang báo lỗi hoặc chưa có số.');
                return;
              }
              onUseResult(result);
              showMessage('Đã điền số tiền', `Đã đưa ${formatMoney(result)} vào ô số tiền khoản chi.`);
            }}
            small
            primary
          />
        </>
      )}
    </View>
  );
}

export function MoneySection() {
  const { data, update } = useStore();
  const [expName, setExpName] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [pickerExpenseId, setPickerExpenseId] = useState<string | null>(null);
  const [compact, setCompact] = useState(false);
  const totals = useMemo(
    () => (data ? computeMoneyTotals(data.expenses, data.players) : null),
    [data],
  );
  if (!data || !totals) return null;
  const { players, expenses, session } = data;
  const hosts = hostsOf(players);
  const moneyHosts = hosts.filter((h) => !h.moneyExcluded);
  const excludedHosts = hosts.filter((h) => h.moneyExcluded);
  const byId = new Map(players.map((p) => [p.id, p]));
  const pickerExpense = expenses.find((e) => e.id === pickerExpenseId) ?? null;

  const addExpense = () => {
    const amount = Number(expAmount.replace(/\D/g, ''));
    if (!expName.trim()) {
      showMessage('Thiếu tên khoản chi', 'Hãy nhập tên khoản chi, ví dụ: Tiền sân.');
      return;
    }
    if (!amount || amount <= 0) {
      showMessage('Thiếu số tiền', 'Hãy nhập số tiền của khoản chi.');
      return;
    }
    const participants: Expense['participants'] = {};
    moneyHosts.forEach((h) => (participants[h.id] = { included: true, fixed: null }));
    const exp: Expense = { id: uid('expense'), name: expName.trim(), amount, participants };
    update((d) => ({ ...d, expenses: [...d.expenses, exp] }));
    setExpName('');
    setExpAmount('');
  };

  const buildZaloText = () => {
    const lines: string[] = [`Chia tiền hôm nay – ${fmtDate(session.date)}`];
    expenses.forEach((e) => lines.push(`• ${e.name}: ${formatMoney(e.amount)}`));
    lines.push('', 'Mỗi người phải trả:');
    moneyHosts.forEach((h) => {
      const t = totals.perRepTotal[h.id] ?? 0;
      if (t > 0 || expenses.length > 0) lines.push(`- ${h.name}: ${formatMoney(t)}`);
    });
    const g = totals.groups;
    const groupLines = (title: string, rows: { repId: string; amount: number }[], total: number, guest: boolean) => {
      if (rows.length === 0) return;
      lines.push('', `${title} (tổng ${formatMoney(total)}):`);
      rows.forEach((r) => {
        const rep = byId.get(r.repId);
        const label = guest ? `Bạn của ${rep?.name ?? ''}` : rep?.name ?? '';
        lines.push(`- ${label}: ${formatMoney(r.amount)}`);
      });
    };
    groupLines('NAM', g.maleOwn, g.maleOwnTotal, false);
    groupLines('NỮ', g.femaleOwn, g.femaleOwnTotal, false);
    groupLines('KHÁCH NAM', g.guestMale, g.guestMaleTotal, true);
    groupLines('KHÁCH NỮ', g.guestFemale, g.guestFemaleTotal, true);
    lines.push('', `TỔNG CỘNG: ${formatMoney(totals.grandTotal)}`);
    return lines.join('\n');
  };

  const copyZalo = async () => {
    await Clipboard.setStringAsync(buildZaloText());
    showMessage('Đã sao chép', 'Đã sao chép bảng chia tiền để gửi Zalo.');
  };

  return (
    <Section title={`Chia tiền hôm nay – ${fmtDate(session.date)}`}>
      <Calculator
        onUseResult={(v) => setExpAmount(String(v))}
      />

      <View style={styles.addExpRow}>
        <TextInput
          value={expName}
          onChangeText={setExpName}
          placeholder="Tên khoản chi (Tiền sân, Tiền cầu…)"
          placeholderTextColor={COLORS.dim}
          style={[styles.input, { flex: 1.2 }]}
        />
        <TextInput
          value={expAmount ? formatGrouped(Number(expAmount.replace(/\D/g, '')) || 0) : ''}
          onChangeText={(t) => setExpAmount(t.replace(/\D/g, ''))}
          placeholder="Số tiền"
          placeholderTextColor={COLORS.dim}
          keyboardType="number-pad"
          style={[styles.input, { flex: 1 }]}
        />
        <ActionButton label="Thêm" onPress={addExpense} small primary />
      </View>

      {expenses.map((exp) => {
        const includedCount = Object.values(exp.participants).filter((p) => p.included).length;
        return (
          <View key={exp.id} style={styles.expCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.expName}>{exp.name}</Text>
              <Text style={styles.dim}>
                {formatMoney(exp.amount)} · {includedCount} người chia
              </Text>
            </View>
            <ActionButton label="Chọn người chia" onPress={() => setPickerExpenseId(exp.id)} small />
            <TouchableOpacity
              onPress={() =>
                confirmAction(
                  'Xoá khoản chi?',
                  `Xoá "${exp.name}"?`,
                  () =>
                    update((d) => ({ ...d, expenses: d.expenses.filter((e) => e.id !== exp.id) })),
                  'Xoá',
                )
              }
            >
              <Text style={styles.deleteX}>✕</Text>
            </TouchableOpacity>
          </View>
        );
      })}

      {expenses.length > 0 && (
        <>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Tổng cộng</Text>
            <Text style={styles.totalValue}>{formatMoney(totals.grandTotal)}</Text>
          </View>

          <View style={styles.viewBtns}>
            <ActionButton
              label={compact ? 'Xem bảng đầy đủ' : 'Xem gọn'}
              onPress={() => setCompact(!compact)}
              small
            />
            <ActionButton label="Sao chép gửi Zalo" onPress={copyZalo} small primary />
          </View>

          {compact ? (
            <View>
              {moneyHosts.map((h) => (
                <View key={h.id} style={styles.compactRow}>
                  <Text style={styles.compactName}>{h.name}</Text>
                  <Text style={styles.compactAmount}>
                    {formatMoney(totals.perRepTotal[h.id] ?? 0)}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View>
                  <View style={styles.tableRow}>
                    <Text style={[styles.tableCell, styles.tableHead, { width: 118 }]}>Người</Text>
                    {expenses.map((e) => (
                      <Text key={e.id} style={[styles.tableCell, styles.tableHead, { width: 88 }]}>
                        {e.name}
                      </Text>
                    ))}
                    <Text style={[styles.tableCell, styles.tableHead, { width: 96 }]}>Tổng</Text>
                    <Text style={[styles.tableCell, styles.tableHead, { width: 92 }]}>Trả?</Text>
                    <Text style={[styles.tableCell, styles.tableHead, { width: 54 }]}> </Text>
                  </View>
                  {moneyHosts.map((h) => (
                    <View key={h.id} style={styles.tableRow}>
                      <View style={[{ width: 118 }, styles.nameCell]}>
                        <GenderSymbol gender={h.gender} />
                        <Text style={styles.tableName}>{h.name}</Text>
                      </View>
                      {expenses.map((e) => (
                        <Text key={e.id} style={[styles.tableCell, { width: 88 }]}>
                          {formatGrouped(totals.perRepExpense[h.id]?.[e.id] ?? 0)}
                        </Text>
                      ))}
                      <Text style={[styles.tableCell, styles.tableTotal, { width: 96 }]}>
                        {formatGrouped(totals.perRepTotal[h.id] ?? 0)}
                      </Text>
                      <View style={{ width: 92 }}>
                        <TouchableOpacity
                          onPress={() =>
                            update((d) => ({
                              ...d,
                              players: d.players.map((p) =>
                                p.id === h.id ? { ...p, paid: !p.paid } : p,
                              ),
                            }))
                          }
                          style={[styles.paidChip, h.paid && styles.paidChipDone]}
                        >
                          <Text style={[styles.paidChipText, h.paid && { color: COLORS.limeText }]}>
                            {h.paid ? 'Đã trả ✓' : 'Chưa trả'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                      <TouchableOpacity
                        style={{ width: 54, alignItems: 'center' }}
                        onPress={() =>
                          confirmAction(
                            'Loại khỏi chia tiền?',
                            `${h.name} sẽ không chia tiền trong buổi này nữa.`,
                            () =>
                              update((d) => ({
                                ...d,
                                players: d.players.map((p) =>
                                  p.id === h.id ? { ...p, moneyExcluded: true } : p,
                                ),
                              })),
                            'Loại',
                          )
                        }
                      >
                        <Text style={styles.deleteX}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                  <View style={styles.tableRow}>
                    <Text style={[styles.tableCell, styles.tableTotal, { width: 118 }]}>TỔNG</Text>
                    {expenses.map((e) => (
                      <Text key={e.id} style={[styles.tableCell, styles.tableTotal, { width: 88 }]}>
                        {formatGrouped(e.amount)}
                      </Text>
                    ))}
                    <Text style={[styles.tableCell, styles.tableTotal, { width: 96 }]}>
                      {formatGrouped(totals.grandTotal)}
                    </Text>
                    <Text style={{ width: 92 }} />
                    <Text style={{ width: 54 }} />
                  </View>
                </View>
              </ScrollView>

              <Text style={styles.subTitle}>Chia theo Nam / Nữ</Text>
              <View style={styles.genderGrid}>
                <GenderBox
                  title="♂ NAM"
                  color={COLORS.male}
                  rows={totals.groups.maleOwn.map((r) => ({
                    label: byId.get(r.repId)?.name ?? '',
                    amount: r.amount,
                  }))}
                  total={totals.groups.maleOwnTotal}
                />
                <GenderBox
                  title="♀ NỮ"
                  color={COLORS.female}
                  rows={totals.groups.femaleOwn.map((r) => ({
                    label: byId.get(r.repId)?.name ?? '',
                    amount: r.amount,
                  }))}
                  total={totals.groups.femaleOwnTotal}
                />
                <GenderBox
                  title="♂ KHÁCH NAM"
                  color={COLORS.male}
                  rows={totals.groups.guestMale.map((r) => ({
                    label: `Bạn của ${byId.get(r.repId)?.name ?? ''}`,
                    amount: r.amount,
                  }))}
                  total={totals.groups.guestMaleTotal}
                />
                <GenderBox
                  title="♀ KHÁCH NỮ"
                  color={COLORS.female}
                  rows={totals.groups.guestFemale.map((r) => ({
                    label: `Bạn của ${byId.get(r.repId)?.name ?? ''}`,
                    amount: r.amount,
                  }))}
                  total={totals.groups.guestFemaleTotal}
                />
              </View>
            </>
          )}
        </>
      )}

      {excludedHosts.length > 0 && (
        <View style={{ marginTop: 12 }}>
          <Text style={styles.dim}>Đã loại khỏi chia tiền:</Text>
          <View style={styles.rejoinRow}>
            {excludedHosts.map((h) => (
              <TouchableOpacity
                key={h.id}
                style={styles.rejoinChip}
                onPress={() =>
                  update((d) => ({
                    ...d,
                    players: d.players.map((p) =>
                      p.id === h.id ? { ...p, moneyExcluded: false } : p,
                    ),
                  }))
                }
              >
                <Text style={styles.rejoinText}>{h.name} — thêm lại</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      <ParticipantPicker
        expense={pickerExpense}
        onClose={() => setPickerExpenseId(null)}
      />
    </Section>
  );
}

function GenderBox({
  title,
  color,
  rows,
  total,
}: {
  title: string;
  color: string;
  rows: { label: string; amount: number }[];
  total: number;
}) {
  return (
    <View style={[styles.genderBox, { borderColor: color }]}>
      <Text style={[styles.genderBoxTitle, { color }]}>{title}</Text>
      {rows.length === 0 && <Text style={styles.dim}>—</Text>}
      {rows.map((r, i) => (
        <View key={i} style={styles.genderBoxRow}>
          <Text style={styles.genderBoxName}>{r.label}</Text>
          <Text style={styles.genderBoxAmount}>{formatGrouped(r.amount)}</Text>
        </View>
      ))}
      <View style={styles.genderBoxTotalRow}>
        <Text style={styles.genderBoxTotalLabel}>Tổng</Text>
        <Text style={[styles.genderBoxTotal, { color }]}>{formatMoney(total)}</Text>
      </View>
    </View>
  );
}

function ParticipantPicker({
  expense,
  onClose,
}: {
  expense: Expense | null;
  onClose: () => void;
}) {
  const { data, update } = useStore();
  const [fixedText, setFixedText] = useState<Record<string, string>>({});
  const [genderMaleText, setGenderMaleText] = useState('');
  const [genderFemaleText, setGenderFemaleText] = useState('');
  // The "Tự nhập theo Nam / Nữ" quick inputs start empty every time the
  // picker (re)opens — expense?.id flips to undefined while it is closed.
  const openExpenseId = expense?.id;
  useEffect(() => {
    if (openExpenseId) {
      setGenderMaleText('');
      setGenderFemaleText('');
    }
  }, [openExpenseId]);
  // Extra bottom padding while the keyboard is open, so a focused
  // "Tiền cố định" input can be scrolled clear of the keyboard.
  const keyboardHeight = useKeyboardHeight();
  if (!data) return null;
  const { players } = data;
  const hosts = hostsOf(players).filter((h) => !h.moneyExcluded);
  // 19/11: fixed amounts totalling more than the expense total used to
  // silently cut the last slots (590.000đ fixed on a 580.000đ fee). Flag
  // it here, where the amounts are set, with a one-tap fix.
  const overage = expense ? computeFixedOverage(expense, players) : null;
  const busy = new Set<string>();
  data.matches.forEach((m) => [...m.teamA, ...m.teamB].forEach((id) => busy.add(id)));

  const setParticipant = (repId: string, patch: Partial<{ included: boolean; fixed: number | null }>) => {
    if (!expense) return;
    update((d) => ({
      ...d,
      expenses: d.expenses.map((e) => {
        if (e.id !== expense.id) return e;
        const cur = e.participants[repId] ?? { included: false, fixed: null };
        return { ...e, participants: { ...e.participants, [repId]: { ...cur, ...patch } } };
      }),
    }));
  };

  /**
   * Value shown in a slot's "Tiền cố định" input: the slot's own per-slot
   * fixed if set, else the legacy rep-level fixed spread over the rep's
   * slots, else empty.
   */
  const displayFixed = (rep: Player, playerId: string): string => {
    if (!expense) return '';
    const own = expense.slotFixed?.[playerId];
    if (own != null) return String(own);
    const legacy = expense.participants[rep.id]?.fixed ?? null;
    if (legacy === null) return '';
    const slots = slotsOf(players, rep.id);
    const slot = slots.find((s) => s.playerId === playerId);
    if (!slot) return '';
    const wSum = slots.reduce((s, sl) => s + slotWeight(sl.gender), 0) || 1;
    return String(Math.round((legacy * slotWeight(slot.gender)) / wSum));
  };

  /**
   * Commit one slot's fixed amount. On the first per-slot edit of a rep that
   * still carries a legacy rep-level fixed, every slot of that rep is first
   * materialised into slotFixed from its displayed (legacy-distributed)
   * value and the legacy fixed is cleared, so slotFixed becomes the single
   * source of truth for that rep.
   */
  const setSlotFixed = (rep: Player, playerId: string, value: number | null) => {
    if (!expense) return;
    update((d) => ({
      ...d,
      expenses: d.expenses.map((e) => {
        if (e.id !== expense.id) return e;
        const slots = slotsOf(d.players, rep.id);
        const slotFixed: Record<string, number | null> = { ...(e.slotFixed ?? {}) };
        const hasSlotFixed = slots.some((s) => e.slotFixed?.[s.playerId] != null);
        const legacy = e.participants[rep.id]?.fixed ?? null;
        if (!hasSlotFixed && legacy !== null) {
          const wSum = slots.reduce((s, sl) => s + slotWeight(sl.gender), 0) || 1;
          slots.forEach((sl) => {
            slotFixed[sl.playerId] = Math.round((legacy * slotWeight(sl.gender)) / wSum);
          });
        }
        if (value === null) delete slotFixed[playerId];
        else slotFixed[playerId] = value;
        const part = e.participants[rep.id] ?? { included: false, fixed: null };
        return {
          ...e,
          slotFixed,
          participants: { ...e.participants, [rep.id]: { ...part, fixed: null } },
        };
      }),
    }));
  };

  /**
   * "Tự nhập theo Nam / Nữ": stamp the two hand-typed per-gender amounts
   * onto every participating slot at once (see applyGenderAmounts in
   * logic.ts). Both inputs empty = no-op. The picker stays open; clearing
   * the local text overrides makes every "Tiền cố định" field re-read the
   * freshly stamped slotFixed values.
   */
  const applyGender = () => {
    if (!expense) return;
    const male = genderMaleText.trim() === '' ? null : Number(genderMaleText);
    const female = genderFemaleText.trim() === '' ? null : Number(genderFemaleText);
    if (male === null && female === null) return;
    update((d) => ({
      ...d,
      expenses: d.expenses.map((e) =>
        e.id === expense.id ? applyGenderAmounts(e, d.players, male, female) : e,
      ),
    }));
    setFixedText({});
  };

  /**
   * One tap: raise this expense's total to the fixed sum, so every slot
   * keeps exactly the amount that was set instead of the last slots being
   * cut. (The "Tự nhập theo Nam / Nữ" apply already sets the total to the
   * exact sum, so this only fires for hand-typed per-slot fixed amounts.)
   */
  const fixOverage = () => {
    if (!expense || !overage) return;
    update((d) => ({
      ...d,
      expenses: d.expenses.map((e) =>
        e.id === expense.id ? { ...e, amount: overage.fixedTotal } : e,
      ),
    }));
  };

  const renderFixedInput = (rep: Player, playerId: string) => (
    <TextInput
      value={fixedText[playerId] ?? displayFixed(rep, playerId)}
      onChangeText={(t) => setFixedText((s) => ({ ...s, [playerId]: t.replace(/\D/g, '') }))}
      onEndEditing={(e) => {
        const v = e.nativeEvent.text.replace(/\D/g, '');
        setSlotFixed(rep, playerId, v ? Number(v) : null);
      }}
      placeholder="Tiền cố định"
      placeholderTextColor={COLORS.dim}
      keyboardType="number-pad"
      style={styles.fixedInput}
    />
  );

  const tryParty = (host: Player, size: number) => {
    if (!expense) return;
    if (size < host.partySize) {
      const removed = guestsOf(players, host.id).slice(size - 1);
      const onCourt = removed.find((g) => busy.has(g.id));
      if (onCourt) {
        showMessage('Chưa giảm suất được', `${onCourt.name} đang ở trên sân.`);
        return;
      }
    }
    update((d) => ({ ...d, players: setPartySize(d.players, host.id, size) }));
  };

  const renderHostRow = (host: Player) => {
    const part = expense?.participants[host.id];
    const included = part?.included ?? false;
    return (
      <View key={host.id} style={[styles.pickRowBox, !included && { opacity: 0.5 }]}>
        <TouchableOpacity
          style={styles.pickMain}
          onPress={() => setParticipant(host.id, { included: !included })}
        >
          <Text style={styles.pickCheck}>{included ? '☑' : '☐'}</Text>
          <GenderSymbol gender={host.gender} />
          <Text style={styles.pickName}>{host.name}</Text>
        </TouchableOpacity>
        <View style={styles.pickControls}>
          {renderFixedInput(host, host.id)}
          <PartyToggle size={host.partySize} onChange={(n) => tryParty(host, n)} />
        </View>
      </View>
    );
  };

  const renderGuestRow = (guest: Player, host: Player) => {
    const hostIncluded = expense?.participants[host.id]?.included ?? false;
    return (
      <View
        key={guest.id}
        style={[styles.pickRowBox, styles.guestPickRow, !hostIncluded && { opacity: 0.45 }]}
      >
        <View style={styles.pickMain}>
          <GenderSymbol gender={guest.gender} />
          <Text style={styles.pickName}>{guest.name}</Text>
        </View>
        <Text style={styles.guestNote}>tính trong {host.partySize} suất của {host.name}</Text>
        <View style={styles.pickControls}>{renderFixedInput(host, guest.id)}</View>
      </View>
    );
  };

  // Two columns: Nam left, Nữ right. Within a column, hosts appear in roster
  // order, each followed by their guests of that column's gender.
  const columnRows = (gender: 'male' | 'female') => {
    const rows: React.ReactNode[] = [];
    hosts.forEach((host) => {
      if (host.gender === gender) rows.push(renderHostRow(host));
      guestsOf(players, host.id)
        .filter((g) => g.gender === gender)
        .forEach((g) => rows.push(renderGuestRow(g, host)));
    });
    return rows;
  };

  return (
    <Modal visible={expense !== null} animationType="slide">
      <View style={styles.modalPage}>
        <Text style={styles.modalTitle}>Chọn người chia — {expense?.name}</Text>
        <Text style={styles.dim}>
          Chạm vào tên để chọn/bỏ chọn. Mỗi người — kể cả bạn đi cùng — có ô "Tiền cố định"
          riêng: nhập = trả đúng số đó, để trống = chia theo suất.
        </Text>
        <ScrollView
          style={{ flex: 1, marginTop: 10 }}
          contentContainerStyle={{ paddingBottom: keyboardHeight }}
          keyboardShouldPersistTaps="handled"
        >
          {overage && (
            <View style={styles.overageBox}>
              <Text style={styles.overageText}>
                ⚠️ Tiền cố định cộng lại {formatMoney(overage.fixedTotal)}, vượt tổng khoản
                chi {formatMoney(overage.amount)} là {formatMoney(overage.overage)} — mấy
                suất cuối sẽ bị cắt bớt, không đúng mức đã đặt.
              </Text>
              <TouchableOpacity style={styles.overageBtn} onPress={fixOverage}>
                <Text style={styles.overageBtnText}>
                  Đặt tổng thành {formatMoney(overage.fixedTotal)}
                </Text>
              </TouchableOpacity>
            </View>
          )}
          <View style={styles.genderApplyBox}>
            <Text style={styles.genderApplyTitle}>Tự nhập theo Nam / Nữ</Text>
            <View style={styles.genderApplyRow}>
              <TextInput
                value={genderMaleText}
                onChangeText={(t) => setGenderMaleText(t.replace(/\D/g, ''))}
                placeholder="Mỗi suất Nam (đ)"
                placeholderTextColor={COLORS.dim}
                keyboardType="number-pad"
                style={[styles.fixedInput, styles.genderApplyInput]}
              />
              <TextInput
                value={genderFemaleText}
                onChangeText={(t) => setGenderFemaleText(t.replace(/\D/g, ''))}
                placeholder="Mỗi suất Nữ (đ)"
                placeholderTextColor={COLORS.dim}
                keyboardType="number-pad"
                style={[styles.fixedInput, styles.genderApplyInput]}
              />
              <TouchableOpacity style={styles.genderApplyBtn} onPress={applyGender}>
                <Text style={styles.genderApplyBtnText}>Áp dụng</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.guestNote}>
              Nhập tiền mỗi suất cho Nam và/hoặc Nữ rồi bấm Áp dụng — giới nào để trống sẽ giữ
              nguyên mức hiện tại, tổng khoản chi tự khớp theo.
            </Text>
          </View>
          <View style={styles.twoCol}>
            <View style={styles.col}>
              <Text style={[styles.colHead, { color: COLORS.male }]}>♂ NAM</Text>
              {columnRows('male')}
            </View>
            <View style={styles.col}>
              <Text style={[styles.colHead, { color: COLORS.female }]}>♀ NỮ</Text>
              {columnRows('female')}
            </View>
          </View>
        </ScrollView>
        <ActionButton label="Xong" onPress={onClose} primary />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dim: { color: COLORS.dim, fontSize: 13 },
  deleteX: { color: COLORS.danger, fontSize: 18, paddingHorizontal: 6 },
  calcBox: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 10,
    backgroundColor: COLORS.panel2,
    marginBottom: 12,
  },
  calcHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  calcHeadText: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  calcDisplay: {
    backgroundColor: '#0A0F0C',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
    alignItems: 'flex-end',
  },
  calcExpr: { color: COLORS.dim, fontSize: 13, minHeight: 16 },
  calcValue: { color: COLORS.lime, fontSize: 30, fontWeight: '800' },
  calcRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  calcKey: {
    flex: 1,
    backgroundColor: COLORS.panel,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  calcKeyDanger: { borderColor: COLORS.danger },
  calcKeyText: { color: COLORS.text, fontSize: 18, fontWeight: '700' },
  calcEquals: {
    backgroundColor: COLORS.lime,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 10,
  },
  calcEqualsText: { color: COLORS.limeText, fontSize: 20, fontWeight: '800' },
  addExpRow: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    color: COLORS.text,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: COLORS.panel2,
    fontSize: 14,
    minWidth: 90,
  },
  expCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
    backgroundColor: COLORS.panel2,
  },
  expName: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
  },
  totalLabel: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  totalValue: { color: COLORS.lime, fontSize: 18, fontWeight: '800' },
  viewBtns: { flexDirection: 'row', gap: 10, marginVertical: 12, flexWrap: 'wrap' },
  compactRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  compactName: { color: COLORS.text, fontSize: 22, fontWeight: '700' },
  compactAmount: { color: COLORS.lime, fontSize: 22, fontWeight: '800' },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
    paddingVertical: 7,
  },
  tableCell: { color: COLORS.text, fontSize: 13 },
  tableHead: { color: COLORS.dim, fontWeight: '700', fontSize: 12 },
  tableTotal: { fontWeight: '800', color: COLORS.lime },
  nameCell: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  tableName: { color: COLORS.text, fontSize: 13, fontWeight: '600', flex: 1 },
  paidChip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  paidChipDone: { backgroundColor: COLORS.lime, borderColor: COLORS.lime },
  paidChipText: { color: COLORS.dim, fontSize: 11, fontWeight: '700' },
  subTitle: { color: COLORS.text, fontSize: 16, fontWeight: '700', marginTop: 16, marginBottom: 8 },
  genderGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  genderBox: {
    width: '48%',
    borderWidth: 2,
    borderRadius: 12,
    padding: 10,
    backgroundColor: COLORS.panel2,
  },
  genderBoxTitle: { fontSize: 14, fontWeight: '800', marginBottom: 6 },
  genderBoxRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 },
  genderBoxName: { color: COLORS.text, fontSize: 13, fontWeight: '600', flex: 1 },
  genderBoxAmount: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
  genderBoxTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginTop: 6,
    paddingTop: 6,
  },
  genderBoxTotalLabel: { color: COLORS.dim, fontSize: 13, fontWeight: '700' },
  genderBoxTotal: { fontSize: 15, fontWeight: '800' },
  rejoinRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  rejoinChip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  rejoinText: { color: COLORS.text, fontSize: 12 },
  modalPage: { flex: 1, backgroundColor: COLORS.bg, padding: 18, paddingTop: 48 },
  modalTitle: { color: COLORS.text, fontSize: 18, fontWeight: '800', marginBottom: 6 },
  genderApplyBox: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
    backgroundColor: COLORS.panel2,
  },
  genderApplyTitle: { color: COLORS.text, fontSize: 14, fontWeight: '800', marginBottom: 8 },
  genderApplyRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  genderApplyInput: { flex: 1 },
  genderApplyBtn: {
    backgroundColor: COLORS.lime,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  genderApplyBtnText: { color: COLORS.limeText, fontSize: 13, fontWeight: '800' },
  overageBox: {
    borderWidth: 1,
    borderColor: COLORS.danger,
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
    backgroundColor: '#2A1214',
  },
  overageText: { color: '#FFB4B4', fontSize: 13, fontWeight: '600', lineHeight: 18 },
  overageBtn: {
    backgroundColor: COLORS.danger,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  overageBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  twoCol: { flexDirection: 'row', gap: 10 },
  col: { flex: 1 },
  colHead: { fontSize: 15, fontWeight: '800', marginBottom: 8 },
  pickRowBox: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 8,
    marginBottom: 8,
    backgroundColor: COLORS.panel2,
  },
  guestPickRow: { borderStyle: 'dashed', backgroundColor: 'transparent' },
  pickMain: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pickCheck: { color: COLORS.lime, fontSize: 16 },
  pickName: { color: COLORS.text, fontSize: 14, fontWeight: '700', flex: 1 },
  pickControls: { marginTop: 8, gap: 6 },
  fixedInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 6,
    color: COLORS.text,
    paddingHorizontal: 8,
    paddingVertical: 5,
    fontSize: 13,
    backgroundColor: COLORS.panel,
  },
  guestNote: { color: COLORS.dim, fontSize: 11, marginTop: 4 },
});
