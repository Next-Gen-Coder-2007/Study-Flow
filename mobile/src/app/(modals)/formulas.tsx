import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  useCreateFormulaMutation,
  useDeleteFormulaMutation,
  useFormulasQuery,
} from '../../features/intelligence/intelligenceApi';
import { spacing } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { EmptyState } from '../../shared/ui/EmptyState';
import { ErrorState } from '../../shared/ui/ErrorState';
import { Input } from '../../shared/ui/Input';
import { ModalHeader } from '../../shared/ui/ModalHeader';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';
import { SkeletonCard } from '../../shared/ui/Skeleton';

export default function FormulasScreen() {
  const router = useRouter();
  const formulasQuery = useFormulasQuery();
  const createFormula = useCreateFormulaMutation();
  const deleteFormula = useDeleteFormulaMutation();

  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [expression, setExpression] = useState('');
  const [variables, setVariables] = useState('');

  async function handleAdd() {
    if (!title.trim() || !expression.trim()) return;
    await createFormula.mutateAsync({
      title: title.trim(),
      expression: expression.trim(),
      variables: variables.trim(),
    });
    setTitle('');
    setExpression('');
    setVariables('');
    setShowAdd(false);
  }

  return (
    <ScreenContainer>
      <ModalHeader
        title="Formula Library"
        subtitle="Quick-reference equations & variables"
        rightElement={
          <Button
            label={showAdd ? 'Close' : 'Add'}
            onPress={() => setShowAdd((v) => !v)}
          />
        }
      />

      {showAdd ? (
        <Card style={styles.card}>
          <Input
            label="Formula Name"
            value={title}
            onChangeText={setTitle}
            placeholder="e.g., Kinetic Energy"
          />
          <Input
            label="Expression"
            value={expression}
            onChangeText={setExpression}
            placeholder="KE = 0.5 * m * v^2"
          />
          <Input
            label="Variables"
            value={variables}
            onChangeText={setVariables}
            placeholder="m = mass (kg), v = velocity (m/s)"
          />
          <Button
            label="Save Formula"
            onPress={handleAdd}
            loading={createFormula.isPending}
          />
        </Card>
      ) : null}

      {formulasQuery.isLoading ? (
        <SkeletonCard />
      ) : formulasQuery.isError ? (
        <ErrorState
          message={formulasQuery.error.message}
          onRetry={() => void formulasQuery.refetch()}
        />
      ) : !formulasQuery.data || formulasQuery.data.length === 0 ? (
        <EmptyState
          title="No formulas saved yet"
          message="Build a quick-reference formula sheet for math, physics, and chemistry."
          actionLabel="Add Formula"
          onAction={() => setShowAdd(true)}
        />
      ) : (
        formulasQuery.data.map((f) => (
          <Card key={f.id} style={styles.card}>
            <AppText variant="h3">{f.title}</AppText>
            <AppText variant="bodyMedium" color="accent">
              {f.expression}
            </AppText>
            {f.variables ? (
              <AppText variant="caption" color="secondary">
                {f.variables}
              </AppText>
            ) : null}
            <Button
              label="Delete"
              variant="ghost"
              onPress={() => void deleteFormula.mutateAsync(f.id)}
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
