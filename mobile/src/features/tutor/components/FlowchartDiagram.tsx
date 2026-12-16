import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Polygon } from 'react-native-svg';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../../shared/theme/tokens';
import { AppText } from '../../../shared/ui/AppText';

interface FlowNode {
  id: string;
  label: string;
  shape: 'rect' | 'decision' | 'pill';
}

interface FlowStep {
  from: FlowNode;
  edgeLabel?: string;
  to: FlowNode;
}

function parseNodeToken(raw: string): FlowNode {
  const trimmed = raw.trim();
  // Match A{Label}, A[Label], A(Label), A((Label))
  const decisionMatch = /^([A-Za-z0-9_-]+)\{(.+)\}$/.exec(trimmed);
  if (decisionMatch) {
    return {
      id: decisionMatch[1]!,
      label: decisionMatch[2]!.replace(/^["']|["']$/g, '').trim(),
      shape: 'decision',
    };
  }
  const pillMatch = /^([A-Za-z0-9_-]+)\(\(?(.+?)\)?\)$/.exec(trimmed);
  if (pillMatch) {
    return {
      id: pillMatch[1]!,
      label: pillMatch[2]!.replace(/^["']|["']$/g, '').trim(),
      shape: 'pill',
    };
  }
  const rectMatch = /^([A-Za-z0-9_-]+)\[(.+)\]$/.exec(trimmed);
  if (rectMatch) {
    return {
      id: rectMatch[1]!,
      label: rectMatch[2]!.replace(/^["']|["']$/g, '').trim(),
      shape: 'rect',
    };
  }
  return {
    id: trimmed,
    label: trimmed.replace(/^["'\[\]()]+|["'\[\]()]+$/g, ''),
    shape: 'rect',
  };
}

function parseMermaidEdges(code: string): {
  steps: FlowStep[];
  nodesById: Map<string, FlowNode>;
} {
  const nodesById = new Map<string, FlowNode>();
  const steps: FlowStep[] = [];
  const lines = code.replace(/\r\n/g, '\n').split('\n');

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (
      !line ||
      /^(flowchart|graph|sequenceDiagram|classDiagram|stateDiagram|subgraph|end|style|classDef)\b/i.test(
        line,
      )
    ) {
      continue;
    }

    // Match A -->|label| B  or  A --> B  or  A -> B
    const edgeMatch =
      /^(.+?)\s*(?:--+>|==+>|-\.+->|->)\s*(?:\|([^|]+)\|)?\s*(.+)$/.exec(line);
    if (!edgeMatch) continue;

    const parsedFrom = parseNodeToken(edgeMatch[1]!);
    const parsedTo = parseNodeToken(edgeMatch[3]!);

    const fromNode =
      nodesById.get(parsedFrom.id) && parsedFrom.label === parsedFrom.id
        ? nodesById.get(parsedFrom.id)!
        : parsedFrom;
    if (!nodesById.has(fromNode.id) || parsedFrom.label !== parsedFrom.id) {
      nodesById.set(fromNode.id, fromNode);
    }

    const toNode =
      nodesById.get(parsedTo.id) && parsedTo.label === parsedTo.id
        ? nodesById.get(parsedTo.id)!
        : parsedTo;
    if (!nodesById.has(toNode.id) || parsedTo.label !== parsedTo.id) {
      nodesById.set(toNode.id, toNode);
    }

    steps.push({
      from: nodesById.get(fromNode.id)!,
      edgeLabel: edgeMatch[2]?.trim(),
      to: nodesById.get(toNode.id)!,
    });
  }

  return { steps, nodesById };
}

function DownArrow({ color, label }: { color: string; label?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.arrowWrap}>
      <Svg width={20} height={24} viewBox="0 0 20 24">
        <Line x1="10" y1="0" x2="10" y2="17" stroke={color} strokeWidth="2" />
        <Polygon points="4,15 16,15 10,23" fill={color} />
      </Svg>
      {label ? (
        <View
          style={[
            styles.edgePill,
            {
              backgroundColor: colors.bgElevated,
              borderColor: colors.borderSubtle,
            },
          ]}
        >
          <AppText variant="label" color="accent">
            {label}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

export function FlowchartDiagram({
  code,
  title = 'Visual Flowchart',
}: {
  code: string;
  title?: string;
}) {
  const { colors } = useTheme();
  const { steps } = parseMermaidEdges(code);

  if (steps.length === 0) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.bgSecondary,
            borderColor: colors.borderSubtle,
          },
        ]}
        testID="visual-diagram-card"
      >
        <AppText variant="label" color="accent">
          {title.toUpperCase()}
        </AppText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Text style={[styles.fallbackText, { color: colors.textPrimary }]}>
            {code.trim()}
          </Text>
        </ScrollView>
      </View>
    );
  }

  // Build ordered linear/branching visual flow
  const renderedPairs = steps;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.bgSecondary,
          borderColor: colors.borderSubtle,
        },
      ]}
      testID="visual-diagram-card"
    >
      <AppText variant="label" color="accent">
        {title.toUpperCase()}
      </AppText>

      <View style={styles.flowStack}>
        {renderedPairs.map((step, idx) => {
          const showFrom =
            idx === 0 || renderedPairs[idx - 1]!.to.id !== step.from.id;
          return (
            <View key={`${step.from.id}-${step.to.id}-${idx}`} style={styles.stepGroup}>
              {showFrom ? (
                <View
                  style={[
                    styles.nodeBox,
                    step.from.shape === 'pill' && styles.nodePill,
                    step.from.shape === 'decision' && styles.nodeDecision,
                    {
                      backgroundColor:
                        step.from.shape === 'decision'
                          ? colors.accentPrimaryMuted
                          : colors.bgElevated,
                      borderColor:
                        step.from.shape === 'decision'
                          ? colors.accentPrimary
                          : colors.borderStrong,
                    },
                  ]}
                >
                  <AppText
                    variant="bodyMedium"
                    color={step.from.shape === 'decision' ? 'accent' : 'primary'}
                    style={styles.nodeText}
                  >
                    {step.from.label}
                  </AppText>
                </View>
              ) : null}

              <DownArrow color={colors.accentPrimary} label={step.edgeLabel} />

              <View
                style={[
                  styles.nodeBox,
                  step.to.shape === 'pill' && styles.nodePill,
                  step.to.shape === 'decision' && styles.nodeDecision,
                  {
                    backgroundColor:
                      step.to.shape === 'decision'
                        ? colors.accentPrimaryMuted
                        : colors.bgElevated,
                    borderColor:
                      step.to.shape === 'decision'
                        ? colors.accentPrimary
                        : colors.borderStrong,
                  },
                ]}
              >
                <AppText
                  variant="bodyMedium"
                  color={step.to.shape === 'decision' ? 'accent' : 'primary'}
                  style={styles.nodeText}
                >
                  {step.to.label}
                </AppText>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: radii.md,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm,
    marginVertical: 4,
  },
  flowStack: {
    alignItems: 'center',
  },
  stepGroup: {
    width: '100%',
    alignItems: 'center',
  },
  nodeBox: {
    minWidth: '72%',
    maxWidth: '96%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  nodePill: {
    borderRadius: radii.full,
  },
  nodeDecision: {
    borderStyle: 'dashed',
  },
  nodeText: {
    textAlign: 'center',
  },
  arrowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginVertical: 2,
  },
  edgePill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  fallbackText: {
    fontFamily: 'monospace',
    fontSize: 12.5,
    lineHeight: 18,
  },
});
