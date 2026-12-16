import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  useCreateTextNoteMutation,
  useDeleteNoteMutation,
  useNotesQuery,
} from '../../features/notes/notesApi';
import { spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { EmptyState } from '../../shared/ui/EmptyState';
import { ErrorState } from '../../shared/ui/ErrorState';
import { Input } from '../../shared/ui/Input';
import { ModalHeader } from '../../shared/ui/ModalHeader';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';
import { SkeletonCard } from '../../shared/ui/Skeleton';

export default function NotesScreen() {
  const router = useRouter();
  const notesQuery = useNotesQuery();
  const createNote = useCreateTextNoteMutation();
  const deleteNote = useDeleteNoteMutation();

  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  async function handleAdd() {
    if (!title.trim() || !content.trim()) return;
    await createNote.mutateAsync({
      title: title.trim(),
      content: content.trim(),
    });
    setTitle('');
    setContent('');
    setShowAdd(false);
  }

  return (
    <ScreenContainer>
      <ModalHeader
        title="Notes & Materials"
        subtitle="Used by AI Tutor to ground answers"
        rightElement={
          <Button
            label={showAdd ? 'Close' : 'Add Note'}
            onPress={() => setShowAdd((v) => !v)}
          />
        }
      />

      {showAdd ? (
        <Card style={styles.card}>
          <Input
            label="Note Title"
            value={title}
            onChangeText={setTitle}
            placeholder="e.g., Eigenvalues Summary"
          />
          <Input
            label="Study Content"
            value={content}
            onChangeText={setContent}
            multiline
            placeholder="Paste lecture notes or formulas for AI Tutor RAG..."
          />
          <Button
            label="Index Note"
            onPress={handleAdd}
            loading={createNote.isPending}
          />
        </Card>
      ) : null}

      {notesQuery.isLoading ? (
        <SkeletonCard />
      ) : notesQuery.isError ? (
        <ErrorState
          message={notesQuery.error.message}
          onRetry={() => void notesQuery.refetch()}
        />
      ) : !notesQuery.data || notesQuery.data.length === 0 ? (
        <EmptyState
          title="No notes uploaded yet"
          message="Add study notes or upload PDFs so the AI Tutor can cite your material."
          actionLabel="Add Note"
          onAction={() => setShowAdd(true)}
        />
      ) : (
        notesQuery.data.map((note) => (
          <Card key={note.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <AppText variant="h3">{note.title}</AppText>
              <Badge
                label={note.status}
                tone={note.status === 'indexed' ? 'success' : 'neutral'}
              />
            </View>
            <AppText variant="caption" color="secondary">
              {note.sourceType.toUpperCase()} • {note.pageCount} page(s) •{' '}
              {note.chunkCount} chunks
            </AppText>
            <Button
              label="Delete"
              variant="ghost"
              onPress={() => void deleteNote.mutateAsync(note.id)}
            />
          </Card>
        ))
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  card: { gap: spacing.sm },
});
