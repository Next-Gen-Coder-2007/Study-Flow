import { useRouter } from 'expo-router';
import {
  BarChart3,
  BookOpen,
  Brain,
  CheckSquare,
  Layers,
  Plus,
  Sigma,
  Target,
  X,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  SubjectPriority,
  useCreateSubjectMutation,
  useSubjectsQuery,
} from '../../features/subjects/subjectsApi';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { EmptyState } from '../../shared/ui/EmptyState';
import { ErrorState } from '../../shared/ui/ErrorState';
import { Input } from '../../shared/ui/Input';
import { ProgressBar } from '../../shared/ui/ProgressBar';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';
import { SkeletonCard } from '../../shared/ui/Skeleton';

const PRIORITY_LABELS: Record<'all' | SubjectPriority, string> = {
  all: 'All',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export default function SubjectListScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState<SubjectPriority | undefined>(undefined);
  const [sortBy, setSortBy] = useState<'createdAt' | 'name'>('createdAt');
  const [showForm, setShowForm] = useState(false);

  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('General');
  const [newDescription, setNewDescription] = useState('');

  const subjectsQuery = useSubjectsQuery({
    search: search.trim() || undefined,
    priority,
    sortBy,
    sortOrder: sortBy === 'name' ? 'asc' : 'desc',
  });
  const createMutation = useCreateSubjectMutation();

  async function handleCreateSubject() {
    if (!newName.trim()) return;
    await createMutation.mutateAsync({
      name: newName.trim(),
      category: newCategory.trim() || 'General',
      description: newDescription.trim(),
      priority: 'medium',
    });
    setNewName('');
    setNewDescription('');
    setShowForm(false);
  }

  const studyTools = [
    {
      label: 'AI Quiz',
      route: '/(modals)/quiz-setup',
      icon: <Brain size={18} color={colors.accentPrimary} />,
    },
    {
      label: 'Flashcards',
      route: '/(modals)/flashcards',
      icon: <Layers size={18} color={colors.statusSuccess} />,
    },
    {
      label: 'Formulas',
      route: '/(modals)/formulas',
      icon: <Sigma size={18} color={colors.accentPrimary} />,
    },
    {
      label: 'Progress',
      route: '/(modals)/analytics',
      icon: <BarChart3 size={18} color={colors.statusWarning} />,
    },
    {
      label: 'Tasks',
      route: '/tasks',
      icon: <CheckSquare size={18} color={colors.statusSuccess} />,
    },
    {
      label: 'Goals',
      route: '/goals',
      icon: <Target size={18} color={colors.accentPrimary} />,
    },
  ];

  return (
    <ScreenContainer>
      <View style={styles.headerRow}>
        <View style={styles.flexOne}>
          <AppText variant="h1">Study Hub</AppText>
          <AppText variant="caption" color="secondary">
            Your subjects, quizzes, flashcards & tasks
          </AppText>
        </View>
        <Pressable
          onPress={() => setShowForm(true)}
          testID="toggle-create-subject"
          style={[styles.addPill, { backgroundColor: colors.accentPrimary }]}
        >
          <Plus size={16} color={colors.textInverse} />
          <AppText variant="label" color="inverse">
            Subject
          </AppText>
        </Pressable>
      </View>

      <View style={styles.toolsGrid}>
        {studyTools.map((tool) => (
          <Pressable
            key={tool.label}
            onPress={() => router.push(tool.route as never)}
            style={[
              styles.toolTile,
              {
                backgroundColor: colors.bgElevated,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            {tool.icon}
            <AppText variant="caption" color="primary">
              {tool.label}
            </AppText>
          </Pressable>
        ))}
      </View>

      <Input
        label="Find a Subject"
        value={search}
        onChangeText={setSearch}
        placeholder="Search subjects..."
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {(['all', 'high', 'medium', 'low'] as const).map((p) => {
          const active = (p === 'all' && !priority) || priority === p;
          return (
            <Pressable
              key={p}
              onPress={() => setPriority(p === 'all' ? undefined : p)}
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
              <AppText variant="caption" color={active ? 'accent' : 'secondary'}>
                {PRIORITY_LABELS[p]}
              </AppText>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() =>
            setSortBy((s) => (s === 'createdAt' ? 'name' : 'createdAt'))
          }
          style={[
            styles.chip,
            { backgroundColor: colors.bgMuted, borderColor: colors.borderSubtle },
          ]}
        >
          <AppText variant="caption" color="secondary">
            Sort: {sortBy === 'name' ? 'A–Z' : 'Recent'}
          </AppText>
        </Pressable>
      </ScrollView>

      {subjectsQuery.isLoading ? (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      ) : subjectsQuery.isError ? (
        <ErrorState
          message={subjectsQuery.error.message}
          onRetry={() => void subjectsQuery.refetch()}
        />
      ) : !subjectsQuery.data || subjectsQuery.data.length === 0 ? (
        <EmptyState
          title="No subjects yet"
          message="Tap + Subject to add your first course or topic."
          actionLabel="Add Subject"
          onAction={() => setShowForm(true)}
        />
      ) : (
        subjectsQuery.data.map((subject) => (
          <Pressable
            key={subject.id}
            onPress={() => router.push(`/subjects/${subject.id}`)}
          >
            <Card style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={styles.rowStart}>
                  <BookOpen size={16} color={subject.color || colors.accentPrimary} />
                  <AppText variant="h3" style={styles.flexOne} numberOfLines={1}>
                    {subject.name}
                  </AppText>
                </View>
                <Badge
                  label={subject.priority}
                  tone={subject.priority === 'high' ? 'warning' : 'neutral'}
                />
              </View>
              <AppText variant="caption" color="secondary">
                {subject.category} • {subject.totalTopics} topics ({subject.progress}% mastered)
              </AppText>
              <ProgressBar value={subject.progress} color={subject.color} />
            </Card>
          </Pressable>
        ))
      )}

      <Modal
        visible={showForm}
        transparent
        animationType="slide"
        onRequestClose={() => setShowForm(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <Pressable
            style={styles.modalDismiss}
            onPress={() => setShowForm(false)}
          />
          <View
            style={[
              styles.modalSheet,
              {
                backgroundColor: colors.bgElevated,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <View style={styles.rowBetween}>
              <AppText variant="h2">Add Subject</AppText>
              <Pressable
                onPress={() => setShowForm(false)}
                style={[styles.closeBtn, { backgroundColor: colors.bgMuted }]}
              >
                <X size={18} color={colors.textPrimary} />
              </Pressable>
            </View>
            <Input
              label="Subject Name"
              value={newName}
              onChangeText={setNewName}
              placeholder="e.g., Linear Algebra"
              testID="subject-name-input"
            />
            <Input
              label="Category"
              value={newCategory}
              onChangeText={setNewCategory}
              placeholder="e.g., Mathematics"
            />
            <Input
              label="Description (optional)"
              value={newDescription}
              onChangeText={setNewDescription}
              placeholder="Short note about this subject"
            />
            <Button
              label="Create Subject"
              onPress={() => void handleCreateSubject()}
              loading={createMutation.isPending}
              testID="subject-create-submit"
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flexOne: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  addPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    minHeight: 40,
    borderRadius: radii.full,
  },
  toolsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  toolTile: {
    width: '31.5%',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    gap: 4,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  rowStart: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flex: 1,
  },
  card: {
    gap: spacing.sm,
  },
  filterRow: {
    gap: spacing.xs,
    paddingVertical: 2,
  },
  chip: {
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    borderWidth: 1,
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalDismiss: { flex: 1 },
  modalSheet: {
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    borderTopWidth: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
