import { Trash2, X } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../../shared/theme/tokens';
import { AppText } from '../../../shared/ui/AppText';
import { Button } from '../../../shared/ui/Button';
import { Input } from '../../../shared/ui/Input';
import type { StudyBlockDTO } from '../plannerApi';

export interface SubjectOption {
  id: string;
  name: string;
  color: string;
}

export interface PlannerModalInitialValues {
  mode: 'create' | 'edit';
  block?: StudyBlockDTO;
  date: string;
  title?: string;
  subjectId?: string | null;
  taskId?: string | null;
  topicId?: string | null;
  durationMinutes?: number;
}

interface PlannerBlockModalProps {
  visible: boolean;
  initial: PlannerModalInitialValues;
  subjects: SubjectOption[];
  saving: boolean;
  deleting?: boolean;
  onClose: () => void;
  onSave: (payload: {
    mode: 'create' | 'edit';
    blockId?: string;
    date: string;
    title: string;
    subjectId: string | null;
    taskId?: string | null;
    topicId?: string | null;
    startTime: string;
    endTime: string;
    status?: 'scheduled' | 'completed' | 'skipped';
  }) => Promise<void>;
  onDelete?: (blockId: string) => Promise<void>;
}

const TIME_PRESETS = ['08:00', '09:00', '11:00', '14:00', '16:00', '19:00'];
const DURATION_PRESETS = [25, 45, 60, 90, 120];
const STATUS_OPTIONS: Array<{ value: 'scheduled' | 'completed' | 'skipped'; label: string }> = [
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'completed', label: 'Completed' },
  { value: 'skipped', label: 'Skipped' },
];

function getWeekDates(anchorDate: string): Array<{ iso: string; short: string }> {
  const base = new Date(`${anchorDate}T00:00:00.000Z`);
  if (Number.isNaN(base.getTime())) return [];
  const day = base.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  const mon = new Date(base.getTime() + diff * 24 * 3600 * 1000);
  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(mon.getTime() + i * 24 * 3600 * 1000);
    return {
      iso: d.toISOString().slice(0, 10),
      short: `${labels[i]} ${d.getUTCDate()}`,
    };
  });
}

export function PlannerBlockModal({
  visible,
  initial,
  subjects,
  saving,
  deleting = false,
  onClose,
  onSave,
  onDelete,
}: PlannerBlockModalProps) {
  const { colors } = useTheme();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(initial.date);
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [startTimeText, setStartTimeText] = useState('09:00');
  const [durationText, setDurationText] = useState('45');
  const [status, setStatus] = useState<'scheduled' | 'completed' | 'skipped'>('scheduled');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    if (initial.mode === 'edit' && initial.block) {
      setTitle(initial.block.title);
      setDate(initial.block.date);
      setSubjectId(initial.block.subjectId);
      setStartTimeText(initial.block.startTime.slice(11, 16));
      setDurationText(String(initial.block.estimatedMinutes));
      setStatus(initial.block.status);
    } else {
      setTitle(initial.title ?? '');
      setDate(initial.date);
      setSubjectId(initial.subjectId ?? subjects[0]?.id ?? null);
      setStartTimeText('09:00');
      setDurationText(String(initial.durationMinutes ?? 45));
      setStatus('scheduled');
    }
  }, [visible, initial, subjects]);

  const weekChips = useMemo(() => getWeekDates(date), [date]);

  async function handleSubmit() {
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Please enter a title for this study block.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      setError('Date must be in YYYY-MM-DD format.');
      return;
    }
    const timeMatch = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(startTimeText.trim());
    if (!timeMatch) {
      setError('Start time must be in HH:MM format (e.g. 09:00 or 14:30).');
      return;
    }
    const mins = Number.parseInt(durationText.trim(), 10);
    if (Number.isNaN(mins) || mins < 10 || mins > 480) {
      setError('Duration must be between 10 and 480 minutes.');
      return;
    }

    const hour = Number.parseInt(timeMatch[1]!, 10);
    const min = Number.parseInt(timeMatch[2]!, 10);
    const start = new Date(`${date.trim()}T00:00:00.000Z`);
    start.setUTCHours(hour, min, 0, 0);
    const end = new Date(start.getTime() + mins * 60000);

    setError(null);
    await onSave({
      mode: initial.mode,
      blockId: initial.block?.id,
      date: date.trim(),
      title: trimmed,
      subjectId,
      taskId: initial.taskId ?? null,
      topicId: initial.topicId ?? null,
      startTime: start.toISOString(),
      endTime: end.toISOString(),
      status: initial.mode === 'edit' ? status : undefined,
    });
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.backdrop}
      >
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <View
          testID="planner-block-modal"
          style={[
            styles.sheet,
            {
              backgroundColor: colors.bgElevated,
              borderColor: colors.borderSubtle,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />

          <View style={styles.header}>
            <AppText variant="h2">
              {initial.mode === 'edit' ? 'Edit Study Block' : 'Add Study Block'}
            </AppText>
            <Pressable
              onPress={onClose}
              accessibilityLabel="Close modal"
              testID="close-block-modal"
              hitSlop={8}
              style={[styles.closeBtn, { backgroundColor: colors.bgMuted }]}
            >
              <X size={18} color={colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            {error ? (
              <View
                style={[
                  styles.errorBox,
                  {
                    backgroundColor: colors.statusErrorBg,
                    borderColor: colors.statusError,
                  },
                ]}
              >
                <AppText variant="caption" color="error">
                  {error}
                </AppText>
              </View>
            ) : null}

            <Input
              label="Study Title"
              value={title}
              onChangeText={setTitle}
              placeholder="e.g., Practice Calculus Integrals"
              testID="block-title-input"
            />

            <View style={styles.section}>
              <AppText variant="label" color="secondary">
                Day
              </AppText>
              {weekChips.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.hChips}
                >
                  {weekChips.map((wc) => {
                    const active = date === wc.iso;
                    return (
                      <Pressable
                        key={wc.iso}
                        onPress={() => setDate(wc.iso)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active
                              ? colors.accentPrimary
                              : colors.bgMuted,
                            borderColor: active
                              ? colors.accentPrimary
                              : colors.borderSubtle,
                          },
                        ]}
                      >
                        <AppText
                          variant="caption"
                          color={active ? 'inverse' : 'secondary'}
                        >
                          {wc.short}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}
              <Input
                label="Or exact date (YYYY-MM-DD)"
                value={date}
                onChangeText={setDate}
                placeholder="2026-12-16"
              />
            </View>

            {subjects.length > 0 ? (
              <View style={styles.section}>
                <AppText variant="label" color="secondary">
                  Subject
                </AppText>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.hChips}
                >
                  <Pressable
                    onPress={() => setSubjectId(null)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          subjectId === null
                            ? colors.accentPrimaryMuted
                            : colors.bgMuted,
                        borderColor:
                          subjectId === null
                            ? colors.accentPrimary
                            : colors.borderSubtle,
                      },
                    ]}
                  >
                    <AppText
                      variant="caption"
                      color={subjectId === null ? 'accent' : 'secondary'}
                    >
                      General
                    </AppText>
                  </Pressable>
                  {subjects.map((s) => {
                    const active = subjectId === s.id;
                    return (
                      <Pressable
                        key={s.id}
                        onPress={() => setSubjectId(s.id)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active
                              ? colors.accentPrimaryMuted
                              : colors.bgMuted,
                            borderColor: active
                              ? colors.accentPrimary
                              : colors.borderSubtle,
                          },
                        ]}
                      >
                        <View style={[styles.dot, { backgroundColor: s.color }]} />
                        <AppText
                          variant="caption"
                          color={active ? 'accent' : 'secondary'}
                        >
                          {s.name}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}

            <View style={styles.section}>
              <AppText variant="label" color="secondary">
                Start Time
              </AppText>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hChips}
              >
                {TIME_PRESETS.map((t) => {
                  const active = startTimeText === t;
                  return (
                    <Pressable
                      key={t}
                      onPress={() => setStartTimeText(t)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active
                            ? colors.accentPrimary
                            : colors.bgMuted,
                          borderColor: active
                            ? colors.accentPrimary
                            : colors.borderSubtle,
                        },
                      ]}
                    >
                      <AppText
                        variant="caption"
                        color={active ? 'inverse' : 'secondary'}
                      >
                        {t}
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            <View style={styles.section}>
              <AppText variant="label" color="secondary">
                Duration
              </AppText>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hChips}
              >
                {DURATION_PRESETS.map((m) => {
                  const active = durationText === String(m);
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setDurationText(String(m))}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active
                            ? colors.accentPrimary
                            : colors.bgMuted,
                          borderColor: active
                            ? colors.accentPrimary
                            : colors.borderSubtle,
                        },
                      ]}
                    >
                      <AppText
                        variant="caption"
                        color={active ? 'inverse' : 'secondary'}
                      >
                        {m}m
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            <View style={styles.twoCol}>
              <View style={styles.flexCol}>
                <Input
                  label="Custom Start (HH:MM)"
                  value={startTimeText}
                  onChangeText={setStartTimeText}
                  placeholder="09:00"
                />
              </View>
              <View style={styles.flexCol}>
                <Input
                  label="Duration (min)"
                  value={durationText}
                  onChangeText={setDurationText}
                  keyboardType="number-pad"
                  placeholder="45"
                />
              </View>
            </View>

            {initial.mode === 'edit' ? (
              <View style={styles.section}>
                <AppText variant="label" color="secondary">
                  Status
                </AppText>
                <View style={styles.statusRow}>
                  {STATUS_OPTIONS.map((opt) => {
                    const active = status === opt.value;
                    return (
                      <Pressable
                        key={opt.value}
                        onPress={() => setStatus(opt.value)}
                        style={[
                          styles.statusPill,
                          {
                            backgroundColor: active
                              ? colors.accentPrimaryMuted
                              : colors.bgMuted,
                            borderColor: active
                              ? colors.accentPrimary
                              : colors.borderSubtle,
                          },
                        ]}
                      >
                        <AppText
                          variant="caption"
                          color={active ? 'accent' : 'secondary'}
                        >
                          {opt.label}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.borderSubtle }]}>
            {initial.mode === 'edit' && initial.block && onDelete ? (
              <Pressable
                onPress={() => void onDelete(initial.block!.id)}
                disabled={deleting || saving}
                accessibilityLabel="Delete study block"
                testID="delete-block-button"
                style={[
                  styles.deleteIconBtn,
                  {
                    backgroundColor: colors.statusErrorBg,
                    borderColor: colors.statusError,
                  },
                ]}
              >
                <Trash2 size={18} color={colors.statusError} />
              </Pressable>
            ) : (
              <Button
                label="Cancel"
                variant="secondary"
                onPress={onClose}
                style={styles.cancelBtn}
              />
            )}
            <Button
              label={
                initial.mode === 'edit' ? 'Save Changes' : 'Add to Schedule'
              }
              onPress={() => void handleSubmit()}
              loading={saving}
              style={styles.saveBtn}
              testID="save-block-button"
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    borderTopWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: radii.full,
    alignSelf: 'center',
    marginBottom: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  errorBox: {
    padding: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  section: {
    gap: spacing.xs,
  },
  hChips: {
    gap: spacing.xs,
    paddingVertical: 2,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radii.full,
  },
  twoCol: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flexCol: {
    flex: 1,
  },
  statusRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  statusPill: {
    flex: 1,
    minHeight: 38,
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
  },
  deleteIconBtn: {
    width: 48,
    height: 48,
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtn: {
    flex: 1,
  },
  saveBtn: {
    flex: 2,
  },
});
