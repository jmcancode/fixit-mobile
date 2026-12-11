import React, {useMemo, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import {makeStyles, radius, spacing, useColors} from '@/theme';
import {haptic} from '@/lib/haptics';
import {countInCategory, eligibility, itemKey} from '@/lib/eligibility';
import {useContent} from '@/providers/ContentProvider';
import {Card, Chip, Text} from '@/components/ui';

interface ChecklistCardProps {
  checked: Set<string>;
  onChange: (next: Set<string>) => void;
}

/**
 * The owner's eligibility checklist, one category at a time so the list stays
 * short (Miller's law). Only items that keep coming back fill the meter; a
 * one-time fix is tagged and adds a note that it's quoted for the first visit.
 * Items, kinds, threshold and messages come from fixitContent/checklist.
 */
export function ChecklistCard({checked, onChange}: ChecklistCardProps) {
  const c = useColors();
  const styles = useStyles();
  const {checklist, plans} = useContent();
  const [active, setActive] = useState(0);
  const category =
    checklist.categories[Math.min(active, checklist.categories.length - 1)];
  const result = useMemo(
    () => eligibility(checklist, checked, plans.currency),
    [checklist, checked, plans.currency],
  );

  if (!category) return null;

  const toggle = (k: string) => {
    haptic('selection');
    const next = new Set(checked);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    onChange(next);
  };

  return (
    <Card>
      <Text variant='h2'>{checklist.title}</Text>
      <Text variant='small' muted style={styles.sub}>
        {checklist.subtitle}
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        accessibilityRole='tablist'>
        {checklist.categories.map((cat, i) => (
          <Chip
            key={cat.id}
            label={cat.name}
            selected={i === active}
            count={countInCategory(checklist, cat.id, checked)}
            onPress={() => setActive(i)}
          />
        ))}
      </ScrollView>

      <View style={styles.items}>
        {category.items.map((item) => {
          const k = itemKey(category.id, item.id);
          const on = checked.has(k);
          const tag =
            item.kind === 'once' && checklist.onceTag ? checklist.onceTag : null;
          return (
            <Pressable
              key={k}
              accessibilityRole='checkbox'
              accessibilityState={{checked: on}}
              accessibilityLabel={tag ? `${item.label}, ${tag}` : item.label}
              onPress={() => toggle(k)}
              style={[styles.item, on && {borderColor: c.check}]}>
              <View
                style={[
                  styles.box,
                  on && {backgroundColor: c.check, borderColor: c.check},
                ]}>
                {on ? (
                  <Icon name='checkmark' size={15} color={c.onBrand} />
                ) : null}
              </View>
              <View style={styles.itemText}>
                <Text>{item.label}</Text>
                {tag ? (
                  <Text variant='small' muted>
                    {tag}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.meter}>
        <Text variant='display' style={styles.count}>
          {result.total}
        </Text>
        <View style={styles.meterBody}>
          <View style={styles.bars}>
            {Array.from({length: result.threshold}, (_, i) => (
              <View
                key={i}
                style={[
                  styles.bar,
                  {
                    backgroundColor:
                      i < result.total ? c.check : c.borderStrong,
                  },
                ]}
              />
            ))}
          </View>
          <Text
            variant='small'
            color={c.textSoft}
            accessibilityLiveRegion='polite'>
            {result.message}
          </Text>
        </View>
      </View>
      {result.notes.length > 0 ? (
        <View style={styles.notes} accessibilityLiveRegion='polite'>
          {result.notes.map((n) => (
            <Text key={n} variant='small' muted>
              {n}
            </Text>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

const useStyles = makeStyles((c) => ({
  sub: {marginTop: 4},
  chips: {gap: spacing.sm, paddingVertical: spacing.lg},
  items: {gap: spacing.sm},
  item: {
    minHeight: 52,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surfaceAlt,
  },
  box: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: c.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: {flex: 1, gap: 2},
  notes: {gap: 4, marginTop: spacing.md},
  meter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: c.border,
  },
  count: {minWidth: 28, fontSize: 40, lineHeight: 42},
  meterBody: {flex: 1, gap: spacing.sm},
  bars: {flexDirection: 'row', gap: 6},
  bar: {flex: 1, height: 6, borderRadius: 3},
}));
