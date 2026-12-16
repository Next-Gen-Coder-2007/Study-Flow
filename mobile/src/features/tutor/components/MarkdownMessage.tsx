import React from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../../shared/theme/tokens';
import { AppText } from '../../../shared/ui/AppText';
import { FlowchartDiagram } from './FlowchartDiagram';

const MONO_FONT = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

const LATEX_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\\(?:text|mathrm|mathbf|mathit|operatorname)\{([^}]*)\}/g, '$1'],
  [/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)'],
  [/\\sqrt\{([^{}]+)\}/g, '√($1)'],
  [/\\sum/g, '∑'],
  [/\\prod/g, '∏'],
  [/\\int/g, '∫'],
  [/\\infty/g, '∞'],
  [/\\pm/g, '±'],
  [/\\mp/g, '∓'],
  [/\\times/g, '×'],
  [/\\cdot/g, '·'],
  [/\\div/g, '÷'],
  [/\\leq/g, '≤'],
  [/\\geq/g, '≥'],
  [/\\neq/g, '≠'],
  [/\\approx/g, '≈'],
  [/\\equiv/g, '≡'],
  [/\\Rightarrow/g, '⇒'],
  [/\\rightarrow|\\to/g, '→'],
  [/\\leftarrow/g, '←'],
  [/\\leftrightarrow/g, '↔'],
  [/\\forall/g, '∀'],
  [/\\exists/g, '∃'],
  [/\\notin/g, '∉'],
  [/\\in/g, '∈'],
  [/\\subset/g, '⊂'],
  [/\\cup/g, '∪'],
  [/\\cap/g, '∩'],
  [/\\partial/g, '∂'],
  [/\\nabla/g, '∇'],
  [/\\alpha/g, 'α'],
  [/\\beta/g, 'β'],
  [/\\gamma/g, 'γ'],
  [/\\delta/g, 'δ'],
  [/\\Delta/g, 'Δ'],
  [/\\epsilon|\\varepsilon/g, 'ε'],
  [/\\theta/g, 'θ'],
  [/\\lambda/g, 'λ'],
  [/\\mu/g, 'μ'],
  [/\\pi/g, 'π'],
  [/\\sigma/g, 'σ'],
  [/\\Sigma/g, 'Σ'],
  [/\\phi|\\varphi/g, 'φ'],
  [/\\omega/g, 'ω'],
  [/\\Omega/g, 'Ω'],
  [/\\left|\\right/g, ''],
  [/\^2\b/g, '²'],
  [/\^3\b/g, '³'],
  [/\^\{([^{}]+)\}/g, '^($1)'],
  [/\_\{([^{}]+)\}/g, '_($1)'],
];

export function formatMathExpression(raw: string): string {
  let out = raw.trim();
  // Run twice for nested \frac or \sqrt
  for (let pass = 0; pass < 2; pass++) {
    for (const [pattern, replacement] of LATEX_REPLACEMENTS) {
      out = out.replace(pattern, replacement);
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

type Block =
  | { type: 'code'; lang: string; content: string }
  | { type: 'flowchart'; content: string }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'formula'; content: string }
  | { type: 'heading'; level: 1 | 2 | 3; content: string }
  | { type: 'bullet'; content: string }
  | { type: 'numbered'; index: string; content: string }
  | { type: 'quote'; content: string }
  | { type: 'divider' }
  | { type: 'paragraph'; content: string };

function parseMarkdownBlocks(raw: string): Block[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i]!;
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code / flowchart / mermaid block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim().toLowerCase() || 'code';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i]!.trim().startsWith('```')) {
        codeLines.push(lines[i]!);
        i++;
      }
      i++; // skip closing ```
      if (lang === 'mermaid' || lang === 'flowchart' || lang === 'diagram') {
        blocks.push({ type: 'flowchart', content: codeLines.join('\n') });
      } else {
        blocks.push({ type: 'code', lang, content: codeLines.join('\n') });
      }
      continue;
    }

    // Markdown table | Col1 | Col2 |
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const tableLines: string[] = [];
      while (
        i < lines.length &&
        lines[i]!.trim().startsWith('|') &&
        lines[i]!.trim().endsWith('|')
      ) {
        tableLines.push(lines[i]!.trim());
        i++;
      }
      if (tableLines.length >= 2) {
        const parseCells = (row: string) =>
          row
            .slice(1, -1)
            .split('|')
            .map((c) => c.trim());
        const headers = parseCells(tableLines[0]!);
        const bodyRows = tableLines
          .slice(1)
          .filter((r) => !/^\|[\s:-]+\|/.test(r))
          .map(parseCells);
        blocks.push({ type: 'table', headers, rows: bodyRows });
        continue;
      }
    }

    // Display formula block $$ ... $$ or \[ ... \]
    if (trimmed.startsWith('$$') || trimmed.startsWith('\\[')) {
      const isBracket = trimmed.startsWith('\\[');
      const endDelim = isBracket ? '\\]' : '$$';
      const innerFirst = trimmed.slice(2).trim();
      if (innerFirst.endsWith(endDelim) && innerFirst.length >= 2) {
        blocks.push({
          type: 'formula',
          content: innerFirst.slice(0, -2).trim(),
        });
        i++;
        continue;
      }
      const formulaLines: string[] = innerFirst ? [innerFirst] : [];
      i++;
      while (i < lines.length) {
        const cur = lines[i]!.trim();
        if (cur.endsWith(endDelim)) {
          const before = cur.slice(0, -2).trim();
          if (before) formulaLines.push(before);
          i++;
          break;
        }
        formulaLines.push(cur);
        i++;
      }
      blocks.push({ type: 'formula', content: formulaLines.join('\n') });
      continue;
    }

    if (/^[-*_]{3,}$/.test(trimmed)) {
      blocks.push({ type: 'divider' });
      i++;
      continue;
    }

    const hMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (hMatch) {
      blocks.push({
        type: 'heading',
        level: hMatch[1]!.length as 1 | 2 | 3,
        content: hMatch[2]!,
      });
      i++;
      continue;
    }

    if (trimmed.startsWith('> ')) {
      blocks.push({ type: 'quote', content: trimmed.slice(2) });
      i++;
      continue;
    }

    const bMatch = /^[-*•]\s+(.+)$/.exec(trimmed);
    if (bMatch) {
      blocks.push({ type: 'bullet', content: bMatch[1]! });
      i++;
      continue;
    }

    const nMatch = /^(\d+)[.)]\s+(.+)$/.exec(trimmed);
    if (nMatch) {
      blocks.push({
        type: 'numbered',
        index: nMatch[1]!,
        content: nMatch[2]!,
      });
      i++;
      continue;
    }

    // Collect contiguous paragraph lines
    const paraLines: string[] = [trimmed];
    i++;
    while (i < lines.length) {
      const next = lines[i]!.trim();
      if (
        !next ||
        next.startsWith('```') ||
        next.startsWith('$$') ||
        next.startsWith('\\[') ||
        /^#{1,3}\s+/.test(next) ||
        /^[-*•]\s+/.test(next) ||
        /^\d+[.)]\s+/.test(next) ||
        next.startsWith('> ')
      ) {
        break;
      }
      paraLines.push(next);
      i++;
    }
    blocks.push({ type: 'paragraph', content: paraLines.join(' ') });
  }

  return blocks;
}

function InlineRichText({
  text,
  inverse = false,
}: {
  text: string;
  inverse?: boolean;
}) {
  const { colors } = useTheme();
  const baseColor = inverse ? colors.textInverse : colors.textPrimary;

  // Split on **bold**, *italic*, `code`, $math$, or \(math\)
  const tokenRegex =
    /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`|\$[^$\n]+\$|\\\([^)]+\\\))/g;
  const parts = text.split(tokenRegex);

  return (
    <Text style={[styles.inlineBase, { color: baseColor }]}>
      {parts.map((part, idx) => {
        if (!part) return null;
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <Text key={idx} style={styles.bold}>
              {part.slice(2, -2)}
            </Text>
          );
        }
        if (part.startsWith('*') && part.endsWith('*')) {
          return (
            <Text key={idx} style={styles.italic}>
              {part.slice(1, -1)}
            </Text>
          );
        }
        if (part.startsWith('`') && part.endsWith('`')) {
          return (
            <Text
              key={idx}
              style={[
                styles.inlineCode,
                {
                  backgroundColor: inverse
                    ? 'rgba(255,255,255,0.18)'
                    : colors.bgMuted,
                  color: inverse ? colors.textInverse : colors.accentPrimary,
                },
              ]}
            >
              {` ${part.slice(1, -1)} `}
            </Text>
          );
        }
        if (
          (part.startsWith('$') && part.endsWith('$')) ||
          (part.startsWith('\\(') && part.endsWith('\\)'))
        ) {
          const inner = part.startsWith('$')
            ? part.slice(1, -1)
            : part.slice(2, -2);
          return (
            <Text
              key={idx}
              style={[
                styles.inlineMath,
                {
                  backgroundColor: inverse
                    ? 'rgba(255,255,255,0.18)'
                    : colors.accentPrimaryMuted,
                  color: inverse ? colors.textInverse : colors.accentPrimary,
                },
              ]}
            >
              {` ${formatMathExpression(inner)} `}
            </Text>
          );
        }
        return <Text key={idx}>{part}</Text>;
      })}
    </Text>
  );
}

export function MarkdownMessage({
  content,
  inverse = false,
}: {
  content: string;
  inverse?: boolean;
}) {
  const { colors } = useTheme();
  const blocks = parseMarkdownBlocks(content);

  return (
    <View style={styles.container}>
      {blocks.map((block, idx) => {
        if (block.type === 'flowchart') {
          return <FlowchartDiagram key={idx} code={block.content} />;
        }

        if (block.type === 'table') {
          return (
            <ScrollView
              key={idx}
              horizontal
              showsHorizontalScrollIndicator={false}
              style={[
                styles.tableWrap,
                {
                  borderColor: colors.borderSubtle,
                  backgroundColor: colors.bgSecondary,
                },
              ]}
            >
              <View>
                <View
                  style={[
                    styles.tableRow,
                    {
                      backgroundColor: colors.accentPrimaryMuted,
                      borderBottomColor: colors.borderSubtle,
                    },
                  ]}
                >
                  {block.headers.map((h, hIdx) => (
                    <View key={hIdx} style={styles.tableCell}>
                      <AppText variant="label" color="accent">
                        {h}
                      </AppText>
                    </View>
                  ))}
                </View>
                {block.rows.map((row, rIdx) => (
                  <View
                    key={rIdx}
                    style={[
                      styles.tableRow,
                      { borderBottomColor: colors.borderSubtle },
                    ]}
                  >
                    {row.map((cell, cIdx) => (
                      <View key={cIdx} style={styles.tableCell}>
                        <InlineRichText text={cell} inverse={inverse} />
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            </ScrollView>
          );
        }

        if (block.type === 'code') {
          return (
            <View
              key={idx}
              style={[
                styles.codeBox,
                {
                  backgroundColor: '#0F172A',
                  borderColor: colors.borderSubtle,
                },
              ]}
            >
              <View style={styles.codeHeader}>
                <Text style={styles.codeLang}>{block.lang.toUpperCase()}</Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <Text style={styles.codeText}>{block.content}</Text>
              </ScrollView>
            </View>
          );
        }

        if (block.type === 'formula') {
          return (
            <View
              key={idx}
              style={[
                styles.formulaBox,
                {
                  backgroundColor: colors.accentPrimaryMuted,
                  borderLeftColor: colors.accentPrimary,
                },
              ]}
            >
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <Text
                  style={[
                    styles.formulaText,
                    { color: colors.accentPrimary },
                  ]}
                >
                  {formatMathExpression(block.content)}
                </Text>
              </ScrollView>
            </View>
          );
        }

        if (block.type === 'heading') {
          return (
            <AppText
              key={idx}
              variant={block.level === 1 ? 'h2' : 'h3'}
              color={inverse ? 'inverse' : 'primary'}
              style={styles.heading}
            >
              {block.content}
            </AppText>
          );
        }

        if (block.type === 'bullet') {
          return (
            <View key={idx} style={styles.listRow}>
              <Text
                style={[
                  styles.listMarker,
                  { color: inverse ? colors.textInverse : colors.accentPrimary },
                ]}
              >
                •
              </Text>
              <View style={styles.listBody}>
                <InlineRichText text={block.content} inverse={inverse} />
              </View>
            </View>
          );
        }

        if (block.type === 'numbered') {
          return (
            <View key={idx} style={styles.listRow}>
              <Text
                style={[
                  styles.listMarker,
                  styles.bold,
                  { color: inverse ? colors.textInverse : colors.accentPrimary },
                ]}
              >
                {block.index}.
              </Text>
              <View style={styles.listBody}>
                <InlineRichText text={block.content} inverse={inverse} />
              </View>
            </View>
          );
        }

        if (block.type === 'quote') {
          return (
            <View
              key={idx}
              style={[
                styles.quoteBox,
                {
                  borderLeftColor: colors.borderStrong,
                  backgroundColor: colors.bgMuted,
                },
              ]}
            >
              <InlineRichText text={block.content} inverse={inverse} />
            </View>
          );
        }

        if (block.type === 'divider') {
          return (
            <View
              key={idx}
              style={[styles.divider, { backgroundColor: colors.borderSubtle }]}
            />
          );
        }

        return (
          <InlineRichText key={idx} text={block.content} inverse={inverse} />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  inlineBase: {
    fontSize: 15,
    lineHeight: 22,
  },
  bold: {
    fontWeight: '700',
  },
  italic: {
    fontStyle: 'italic',
  },
  inlineCode: {
    fontFamily: MONO_FONT,
    fontSize: 13,
    borderRadius: 4,
  },
  inlineMath: {
    fontFamily: MONO_FONT,
    fontSize: 13.5,
    fontWeight: '600',
    borderRadius: 4,
  },
  heading: {
    marginTop: spacing.xs,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    paddingLeft: 2,
  },
  listMarker: {
    fontSize: 15,
    lineHeight: 22,
    minWidth: 16,
  },
  listBody: {
    flex: 1,
  },
  codeBox: {
    borderRadius: radii.md,
    borderWidth: 1,
    overflow: 'hidden',
    marginVertical: 2,
  },
  codeHeader: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  codeLang: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  codeText: {
    fontFamily: MONO_FONT,
    fontSize: 13,
    lineHeight: 19,
    color: '#E2E8F0',
    padding: spacing.sm,
  },
  formulaBox: {
    borderLeftWidth: 3,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginVertical: 2,
  },
  formulaText: {
    fontFamily: MONO_FONT,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600',
  },
  quoteBox: {
    borderLeftWidth: 3,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  divider: {
    height: 1,
    marginVertical: spacing.xs,
  },
  tableWrap: {
    borderRadius: radii.md,
    borderWidth: 1,
    marginVertical: 4,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tableCell: {
    minWidth: 110,
    maxWidth: 200,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    justifyContent: 'center',
  },
});
