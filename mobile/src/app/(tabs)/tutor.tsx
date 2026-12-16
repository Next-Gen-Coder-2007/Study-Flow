import { useRouter } from 'expo-router';
import {
  AlertCircle,
  BookOpen,
  History,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  X,
} from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSubjectsQuery } from '../../features/subjects/subjectsApi';
import { MarkdownMessage } from '../../features/tutor/components/MarkdownMessage';
import {
  TutorMode,
  useCreateConversationMutation,
  useSendTutorMessageMutation,
  useTutorConversationsQuery,
  useTutorMessagesQuery,
} from '../../features/tutor/tutorApi';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { EmptyState } from '../../shared/ui/EmptyState';
import { ErrorState } from '../../shared/ui/ErrorState';
import { SkeletonCard } from '../../shared/ui/Skeleton';

const MODES: Array<{ key: TutorMode; label: string }> = [
  { key: 'beginner', label: 'Beginner' },
  { key: 'intermediate', label: 'Intermediate' },
  { key: 'advanced', label: 'Advanced' },
  { key: 'exam_prep', label: 'Exam Prep' },
  { key: 'interview_prep', label: 'Interview' },
  { key: 'socratic', label: 'Socratic' },
];

const STARTER_PROMPTS = [
  'Derive the quadratic formula step by step',
  'Explain Big-O time complexity with code examples',
  'Quiz me Socratic-style on my weakest topic',
];

export default function TutorScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const scrollRef = useRef<ScrollView>(null);

  const [selectedConvId, setSelectedConvId] = useState<string>('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [mode, setMode] = useState<TutorMode>('intermediate');
  const [question, setQuestion] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);

  const subjectsQuery = useSubjectsQuery({});
  const conversationsQuery = useTutorConversationsQuery();
  const activeConvId =
    selectedConvId || conversationsQuery.data?.[0]?.id || '';
  const activeConv = conversationsQuery.data?.find((c) => c.id === activeConvId);
  const messagesQuery = useTutorMessagesQuery(activeConvId);

  const createConv = useCreateConversationMutation();
  const sendMessage = useSendTutorMessageMutation();

  const messageCount = messagesQuery.data?.messages.length ?? 0;

  useEffect(() => {
    if (messageCount > 0) {
      setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messageCount]);

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      }, 80);
    });
    return () => sub.remove();
  }, []);

  async function handleNewChat() {
    setSendError(null);
    setHistoryOpen(false);
    try {
      const created = await createConv.mutateAsync({
        title: 'Study Tutor Session',
        subjectId: subjectsQuery.data?.[0]?.id ?? null,
        mode,
      });
      setSelectedConvId(created.id);
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : 'Unable to start conversation.',
      );
    }
  }

  async function handleAsk(customQuestion?: string) {
    const q = (customQuestion ?? question).trim();
    if (!q) return;
    setSendError(null);

    try {
      let convId = activeConvId;
      if (!convId) {
        const created = await createConv.mutateAsync({
          title: q.slice(0, 54),
          subjectId: subjectsQuery.data?.[0]?.id ?? null,
          mode,
        });
        convId = created.id;
        setSelectedConvId(convId);
      }

      if (!customQuestion) setQuestion('');
      await sendMessage.mutateAsync({
        conversationId: convId,
        question: q,
        mode,
      });
    } catch (err) {
      setSendError(
        err instanceof Error
          ? err.message
          : 'AI Tutor could not respond. Check your backend Gemini key and try again.',
      );
    }
  }

  const isSending = sendMessage.isPending || createConv.isPending;

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: colors.bgPrimary }]}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        {/* Top App Bar */}
        <View
          style={[
            styles.topBar,
            {
              backgroundColor: colors.bgPrimary,
              borderBottomColor: colors.borderSubtle,
            },
          ]}
        >
          <View style={styles.titleBlock}>
            <View style={styles.titleRow}>
              <Sparkles size={18} color={colors.accentPrimary} />
              <AppText variant="h2" numberOfLines={1} style={styles.flexOne}>
                {activeConv?.title && activeConv.title !== 'Study Tutor Session'
                  ? activeConv.title
                  : 'AI Study Tutor'}
              </AppText>
            </View>
            <AppText variant="caption" color="secondary" numberOfLines={1}>
              Ask anything • Formulas, diagrams &amp; notes
            </AppText>
          </View>

          <View style={styles.topActions}>
            <Pressable
              onPress={() => setHistoryOpen(true)}
              testID="open-tutor-history"
              accessibilityLabel="Chat history"
              style={[styles.iconPill, { backgroundColor: colors.bgMuted }]}
            >
              <History size={16} color={colors.textPrimary} />
              {conversationsQuery.data && conversationsQuery.data.length > 0 ? (
                <AppText variant="label" color="secondary">
                  {conversationsQuery.data.length}
                </AppText>
              ) : null}
            </Pressable>

            <Pressable
              onPress={() => router.push('/notes')}
              accessibilityLabel="Open Notes"
              style={[styles.iconBtn, { backgroundColor: colors.bgMuted }]}
            >
              <BookOpen size={16} color={colors.textPrimary} />
            </Pressable>

            <Pressable
              onPress={() => void handleNewChat()}
              testID="new-tutor-chat"
              accessibilityLabel="New chat"
              style={[
                styles.iconBtn,
                { backgroundColor: colors.accentPrimary },
              ]}
            >
              <Plus size={18} color={colors.textInverse} />
            </Pressable>
          </View>
        </View>

        {/* Horizontal Mode Selector */}
        <View
          style={[
            styles.modeBarWrap,
            { borderBottomColor: colors.borderSubtle },
          ]}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.modeBar}
          >
            {MODES.map((m) => {
              const active = mode === m.key;
              return (
                <Pressable
                  key={m.key}
                  onPress={() => setMode(m.key)}
                  style={[
                    styles.modePill,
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
                    {m.label}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Chat Stream */}
        <ScrollView
          ref={scrollRef}
          style={styles.chatScroll}
          contentContainerStyle={styles.chatContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {sendError ? (
            <Card
              style={[
                styles.errorBanner,
                {
                  borderColor: colors.statusError,
                  backgroundColor: colors.statusErrorBg,
                },
              ]}
            >
              <AlertCircle size={16} color={colors.statusError} />
              <AppText variant="caption" color="error" style={styles.flexOne}>
                {sendError}
              </AppText>
            </Card>
          ) : null}

          {conversationsQuery.isLoading ? (
            <SkeletonCard lines={3} />
          ) : conversationsQuery.isError ? (
            <ErrorState
              message={conversationsQuery.error.message}
              onRetry={() => void conversationsQuery.refetch()}
            />
          ) : !activeConvId ? (
            <View style={styles.welcomeWrap}>
              <EmptyState
                title="Ask anything to start"
                message="Get structured Markdown explanations, formulas, worked steps, code blocks, and note-grounded answers."
                actionLabel="Start Session"
                onAction={handleNewChat}
              />
              <View style={styles.starterBox}>
                <AppText variant="label" color="secondary">
                  Try asking
                </AppText>
                {STARTER_PROMPTS.map((sp) => (
                  <Pressable
                    key={sp}
                    onPress={() => void handleAsk(sp)}
                    style={[
                      styles.starterChip,
                      {
                        backgroundColor: colors.bgElevated,
                        borderColor: colors.borderSubtle,
                      },
                    ]}
                  >
                    <Sparkles size={14} color={colors.accentPrimary} />
                    <AppText variant="caption" color="primary" style={styles.flexOne}>
                      {sp}
                    </AppText>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : messagesQuery.isLoading ? (
            <SkeletonCard lines={4} />
          ) : messagesQuery.data && messagesQuery.data.messages.length === 0 ? (
            <View style={styles.welcomeWrap}>
              <EmptyState
                title="New Tutor Session Ready"
                message="Type any question below or pick a starter prompt to begin."
              />
              <View style={styles.starterBox}>
                {STARTER_PROMPTS.map((sp) => (
                  <Pressable
                    key={sp}
                    onPress={() => void handleAsk(sp)}
                    style={[
                      styles.starterChip,
                      {
                        backgroundColor: colors.bgElevated,
                        borderColor: colors.borderSubtle,
                      },
                    ]}
                  >
                    <Sparkles size={14} color={colors.accentPrimary} />
                    <AppText variant="caption" color="primary" style={styles.flexOne}>
                      {sp}
                    </AppText>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : messagesQuery.data ? (
            messagesQuery.data.messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <View
                  key={msg.id}
                  style={[
                    styles.msgRow,
                    isUser ? styles.msgRowUser : styles.msgRowAssistant,
                  ]}
                >
                  <Card
                    style={[
                      styles.msgCard,
                      isUser
                        ? [
                            styles.userBubble,
                            {
                              backgroundColor: colors.accentPrimary,
                              borderColor: colors.accentPrimary,
                            },
                          ]
                        : styles.assistantBubble,
                    ]}
                  >
                    <View style={styles.msgHeader}>
                      <Badge
                        label={isUser ? 'You' : 'StudyFlow Tutor'}
                        tone={isUser ? 'neutral' : 'success'}
                      />
                      {msg.structured?.uncertain ? (
                        <Badge label="Needs Context" tone="warning" />
                      ) : null}
                    </View>

                    {!isUser && msg.structured?.summary ? (
                      <View
                        style={[
                          styles.summaryBox,
                          {
                            backgroundColor: colors.accentPrimaryMuted,
                            borderColor: colors.accentPrimary,
                          },
                        ]}
                      >
                        <AppText variant="label" color="accent">
                          Key Takeaway
                        </AppText>
                        <AppText variant="caption" color="primary">
                          {msg.structured.summary}
                        </AppText>
                      </View>
                    ) : null}

                    <MarkdownMessage content={msg.content} inverse={isUser} />

                    {msg.structured && msg.structured.steps.length > 0 ? (
                      <View
                        style={[
                          styles.subSection,
                          { borderTopColor: colors.borderSubtle },
                        ]}
                      >
                        <AppText variant="label" color="secondary">
                          Step-by-Step Breakdown
                        </AppText>
                        {msg.structured.steps.map((step, i) => (
                          <View key={i} style={styles.stepRow}>
                            <View
                              style={[
                                styles.stepNum,
                                { backgroundColor: colors.accentPrimaryMuted },
                              ]}
                            >
                              <AppText variant="label" color="accent">
                                {i + 1}
                              </AppText>
                            </View>
                            <View style={styles.flexOne}>
                              <MarkdownMessage content={step} />
                            </View>
                          </View>
                        ))}
                      </View>
                    ) : null}

                    {msg.structured &&
                    msg.structured.commonMistakes.length > 0 ? (
                      <View
                        style={[
                          styles.mistakeBox,
                          {
                            backgroundColor: colors.statusErrorBg,
                            borderColor: colors.statusError,
                          },
                        ]}
                      >
                        <AppText variant="label" color="error">
                          Common Mistakes to Avoid
                        </AppText>
                        {msg.structured.commonMistakes.map((m, i) => (
                          <AppText key={i} variant="caption" color="error">
                            • {m}
                          </AppText>
                        ))}
                      </View>
                    ) : null}

                    {msg.citations.length > 0 ? (
                      <View
                        style={[
                          styles.subSection,
                          { borderTopColor: colors.borderSubtle },
                        ]}
                      >
                        <AppText variant="label" color="accent">
                          Source References
                        </AppText>
                        <View style={styles.chipRow}>
                          {msg.citations.map((c) => (
                            <View
                              key={c.noteId}
                              style={[
                                styles.citationPill,
                                {
                                  backgroundColor: colors.bgMuted,
                                  borderColor: colors.borderSubtle,
                                },
                              ]}
                            >
                              <AppText variant="caption" color="secondary">
                                [{c.noteTitle}, p. {c.pageNumber}]
                              </AppText>
                            </View>
                          ))}
                        </View>
                      </View>
                    ) : null}

                    {msg.structured &&
                    msg.structured.followUpQuestions.length > 0 ? (
                      <View style={styles.followUpWrap}>
                        <AppText variant="label" color="secondary">
                          Follow-up Questions
                        </AppText>
                        <View style={styles.chipRow}>
                          {msg.structured.followUpQuestions.map((fq, idx) => (
                            <Pressable
                              key={idx}
                              onPress={() => void handleAsk(fq)}
                              style={[
                                styles.followUpChip,
                                {
                                  backgroundColor: colors.bgMuted,
                                  borderColor: colors.borderSubtle,
                                },
                              ]}
                            >
                              <AppText variant="caption" color="accent">
                                {fq}
                              </AppText>
                            </Pressable>
                          ))}
                        </View>
                      </View>
                    ) : null}
                  </Card>
                </View>
              );
            })
          ) : null}

          {isSending ? (
            <Card style={styles.thinkingCard}>
              <ActivityIndicator size="small" color={colors.accentPrimary} />
              <AppText variant="caption" color="secondary">
                StudyFlow Tutor is crafting your explanation...
              </AppText>
            </Card>
          ) : null}
        </ScrollView>

        {/* Pinned Bottom Composer */}
        <View
          style={[
            styles.composerBar,
            {
              backgroundColor: colors.bgElevated,
              borderTopColor: colors.borderSubtle,
            },
          ]}
        >
          <TextInput
            value={question}
            onChangeText={setQuestion}
            multiline
            placeholder="Ask a concept, paste a problem, or request a formula..."
            placeholderTextColor={colors.textTertiary}
            testID="tutor-question-input"
            style={[
              styles.composerInput,
              {
                backgroundColor: colors.bgSecondary,
                borderColor: colors.borderSubtle,
                color: colors.textPrimary,
              },
            ]}
          />
          <Pressable
            onPress={() => void handleAsk()}
            disabled={isSending || !question.trim()}
            testID="tutor-send-button"
            accessibilityLabel="Send"
            style={[
              styles.sendBtn,
              {
                backgroundColor:
                  isSending || !question.trim()
                    ? colors.bgMuted
                    : colors.accentPrimary,
              },
            ]}
          >
            {isSending ? (
              <ActivityIndicator size="small" color={colors.accentPrimary} />
            ) : (
              <Send
                size={18}
                color={question.trim() ? colors.textInverse : colors.textTertiary}
              />
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* Chat History Modal */}
      <Modal
        visible={historyOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setHistoryOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={styles.modalDismiss}
            onPress={() => setHistoryOpen(false)}
          />
          <View
            testID="tutor-history-modal"
            style={[
              styles.modalSheet,
              {
                backgroundColor: colors.bgElevated,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <View
              style={[styles.handle, { backgroundColor: colors.borderStrong }]}
            />
            <View style={styles.modalHeader}>
              <AppText variant="h2">Chat History</AppText>
              <Pressable
                onPress={() => setHistoryOpen(false)}
                accessibilityLabel="Close history"
                style={[styles.closeBtn, { backgroundColor: colors.bgMuted }]}
              >
                <X size={18} color={colors.textPrimary} />
              </Pressable>
            </View>

            <Button
              label="New Conversation"
              onPress={() => void handleNewChat()}
              loading={createConv.isPending}
            />

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.historyList}
            >
              {!conversationsQuery.data ||
              conversationsQuery.data.length === 0 ? (
                <AppText variant="caption" color="secondary">
                  No past conversations yet. Start asking questions!
                </AppText>
              ) : (
                conversationsQuery.data.map((conv) => {
                  const active = conv.id === activeConvId;
                  return (
                    <Pressable
                      key={conv.id}
                      testID={`history-conv-${conv.id}`}
                      onPress={() => {
                        setSelectedConvId(conv.id);
                        setMode(conv.mode);
                        setHistoryOpen(false);
                      }}
                      style={[
                        styles.historyItem,
                        {
                          backgroundColor: active
                            ? colors.accentPrimaryMuted
                            : colors.bgSecondary,
                          borderColor: active
                            ? colors.accentPrimary
                            : colors.borderSubtle,
                        },
                      ]}
                    >
                      <MessageSquare
                        size={16}
                        color={
                          active ? colors.accentPrimary : colors.textSecondary
                        }
                      />
                      <View style={styles.flexOne}>
                        <AppText
                          variant="bodyMedium"
                          color={active ? 'accent' : 'primary'}
                          numberOfLines={1}
                        >
                          {conv.title}
                        </AppText>
                        <AppText variant="caption" color="secondary">
                          {conv.mode.replace('_', ' ')} •{' '}
                          {conv.lastMessageAt.slice(0, 10)}
                        </AppText>
                      </View>
                      {active ? <Badge label="Active" tone="accent" /> : null}
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  flexOne: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  iconPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 36,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.full,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBarWrap: {
    borderBottomWidth: 1,
  },
  modeBar: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    gap: spacing.xs,
  },
  modePill: {
    minHeight: 32,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    borderWidth: 1,
    justifyContent: 'center',
  },
  chatScroll: {
    flex: 1,
  },
  chatContent: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  welcomeWrap: {
    gap: spacing.md,
  },
  starterBox: {
    gap: spacing.xs,
  },
  starterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  msgRow: {
    width: '100%',
  },
  msgRowUser: {
    alignItems: 'flex-end',
  },
  msgRowAssistant: {
    alignItems: 'stretch',
  },
  msgCard: {
    gap: spacing.sm,
  },
  userBubble: {
    maxWidth: '88%',
  },
  assistantBubble: {
    width: '100%',
  },
  msgHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  summaryBox: {
    padding: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: 2,
  },
  subSection: {
    gap: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  mistakeBox: {
    padding: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: 4,
  },
  citationPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.sm,
    borderWidth: 1,
  },
  followUpWrap: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  followUpChip: {
    minHeight: 34,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.full,
    borderWidth: 1,
    justifyContent: 'center',
  },
  thinkingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
  },
  composerInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 110,
    borderWidth: 1,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 15,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalDismiss: {
    flex: 1,
  },
  modalSheet: {
    maxHeight: '78%',
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    borderTopWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: radii.full,
    alignSelf: 'center',
  },
  modalHeader: {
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
  historyList: {
    gap: spacing.sm,
    paddingBottom: spacing.lg,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
  },
});
