import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../../shared/theme/tokens';
import { AppText } from '../../../shared/ui/AppText';
import { Card } from '../../../shared/ui/Card';

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SHORT_HEADERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function formatReadableDate(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function getMondayOf(dateStr: string): Date {
  const base = new Date(`${dateStr}T00:00:00.000Z`);
  const day = base.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  return new Date(base.getTime() + diff * 24 * 3600 * 1000);
}

export function MonthCalendarStrip({
  selectedDate,
  onSelectDate,
}: {
  selectedDate: string;
  onSelectDate: (date: string) => void;
}) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => selectedDate.slice(0, 7));

  const todayStr = toIsoDate(new Date());
  const weekDays = useMemo(() => {
    const mon = getMondayOf(selectedDate);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(mon.getTime() + i * 24 * 3600 * 1000);
      return {
        iso: toIsoDate(d),
        dayNum: d.getUTCDate(),
        label: WEEKDAY_LABELS[i]!,
      };
    });
  }, [selectedDate]);

  const monthGrid = useMemo(() => {
    const [yStr, mStr] = viewMonth.split('-');
    const year = Number.parseInt(yStr ?? '2026', 10);
    const monthIdx = Number.parseInt(mStr ?? '1', 10) - 1;
    const first = new Date(Date.UTC(year, monthIdx, 1));
    const daysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
    const startOffset = (first.getUTCDay() + 6) % 7; // Mon=0..Sun=6

    const cells: Array<{ iso: string; dayNum: number } | null> = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(Date.UTC(year, monthIdx, day));
      cells.push({ iso: toIsoDate(d), dayNum: day });
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }

    const rows: Array<Array<{ iso: string; dayNum: number } | null>> = [];
    for (let i = 0; i < cells.length; i += 7) {
      rows.push(cells.slice(i, i + 7));
    }

    return {
      title: first.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }),
      rows,
    };
  }, [viewMonth]);

  function shiftSelectedDays(delta: number) {
    const d = new Date(`${selectedDate}T00:00:00.000Z`);
    const next = toIsoDate(new Date(d.getTime() + delta * 24 * 3600 * 1000));
    onSelectDate(next);
    setViewMonth(next.slice(0, 7));
  }

  function shiftMonth(delta: number) {
    const [yStr, mStr] = viewMonth.split('-');
    const d = new Date(
      Date.UTC(
        Number.parseInt(yStr ?? '2026', 10),
        Number.parseInt(mStr ?? '1', 10) - 1 + delta,
        1,
      ),
    );
    setViewMonth(toIsoDate(d).slice(0, 7));
  }

  return (
    <Card style={styles.card}>
      <View style={styles.headerRow}>
        <Pressable
          accessibilityLabel="Previous week"
          hitSlop={8}
          onPress={() => shiftSelectedDays(-7)}
          style={[styles.iconBtn, { backgroundColor: colors.bgMuted }]}
        >
          <ChevronLeft size={16} color={colors.textPrimary} />
        </Pressable>

        <Pressable
          onPress={() => {
            setViewMonth(selectedDate.slice(0, 7));
            setExpanded((e) => !e);
          }}
          style={[styles.monthToggle, { backgroundColor: colors.accentPrimaryMuted }]}
          testID="toggle-month-calendar"
        >
          <Calendar size={15} color={colors.accentPrimary} />
          <AppText variant="bodyMedium" color="accent">
            {formatReadableDate(selectedDate)}
          </AppText>
          {expanded ? (
            <ChevronUp size={15} color={colors.accentPrimary} />
          ) : (
            <ChevronDown size={15} color={colors.accentPrimary} />
          )}
        </Pressable>

        <View style={styles.rightControls}>
          {selectedDate !== todayStr ? (
            <Pressable
              onPress={() => {
                onSelectDate(todayStr);
                setViewMonth(todayStr.slice(0, 7));
              }}
              style={[
                styles.todayBtn,
                { backgroundColor: colors.bgMuted, borderColor: colors.borderSubtle },
              ]}
            >
              <AppText variant="label" color="accent">
                Today
              </AppText>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityLabel="Next week"
            hitSlop={8}
            onPress={() => shiftSelectedDays(7)}
            style={[styles.iconBtn, { backgroundColor: colors.bgMuted }]}
          >
            <ChevronRight size={16} color={colors.textPrimary} />
          </Pressable>
        </View>
      </View>

      <View style={styles.weekRow}>
        {weekDays.map((d) => {
          const active = d.iso === selectedDate;
          const isToday = d.iso === todayStr;
          return (
            <Pressable
              key={d.iso}
              onPress={() => onSelectDate(d.iso)}
              style={[
                styles.dayPill,
                {
                  backgroundColor: active
                    ? colors.accentPrimary
                    : isToday
                      ? colors.accentPrimaryMuted
                      : colors.bgMuted,
                  borderColor:
                    isToday && !active ? colors.accentPrimary : 'transparent',
                  borderWidth: isToday && !active ? 1 : 0,
                },
              ]}
            >
              <AppText
                variant="label"
                color={active ? 'inverse' : isToday ? 'accent' : 'secondary'}
              >
                {d.label}
              </AppText>
              <AppText
                variant="bodyMedium"
                color={active ? 'inverse' : 'primary'}
              >
                {d.dayNum}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {expanded ? (
        <View style={[styles.monthBox, { borderTopColor: colors.borderSubtle }]}>
          <View style={styles.headerRow}>
            <Pressable
              onPress={() => shiftMonth(-1)}
              style={[styles.iconBtn, { backgroundColor: colors.bgMuted }]}
            >
              <ChevronLeft size={16} color={colors.textPrimary} />
            </Pressable>
            <AppText variant="h3">{monthGrid.title}</AppText>
            <Pressable
              onPress={() => shiftMonth(1)}
              style={[styles.iconBtn, { backgroundColor: colors.bgMuted }]}
            >
              <ChevronRight size={16} color={colors.textPrimary} />
            </Pressable>
          </View>

          <View style={styles.gridRow}>
            {SHORT_HEADERS.map((h, i) => (
              <View key={i} style={styles.cell}>
                <AppText variant="label" color="tertiary">
                  {h}
                </AppText>
              </View>
            ))}
          </View>

          {monthGrid.rows.map((row, rIdx) => (
            <View key={rIdx} style={styles.gridRow}>
              {row.map((cell, cIdx) =>
                cell ? (
                  <Pressable
                    key={cell.iso}
                    onPress={() => {
                      onSelectDate(cell.iso);
                      setExpanded(false);
                    }}
                    style={[
                      styles.cell,
                      cell.iso === selectedDate
                        ? { backgroundColor: colors.accentPrimary }
                        : cell.iso === todayStr
                          ? { backgroundColor: colors.accentPrimaryMuted }
                          : undefined,
                    ]}
                  >
                    <AppText
                      variant="caption"
                      color={
                        cell.iso === selectedDate
                          ? 'inverse'
                          : cell.iso === todayStr
                            ? 'accent'
                            : 'primary'
                      }
                    >
                      {cell.dayNum}
                    </AppText>
                  </Pressable>
                ) : (
                  <View key={`empty-${rIdx}-${cIdx}`} style={styles.cell} />
                ),
              )}
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
  },
  rightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  todayBtn: {
    paddingHorizontal: spacing.sm,
    minHeight: 30,
    borderRadius: radii.full,
    borderWidth: 1,
    justifyContent: 'center',
  },
  weekRow: {
    flexDirection: 'row',
    gap: 4,
  },
  dayPill: {
    flex: 1,
    minHeight: 54,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  monthBox: {
    gap: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
  },
  gridRow: {
    flexDirection: 'row',
  },
  cell: {
    flex: 1,
    height: 36,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
