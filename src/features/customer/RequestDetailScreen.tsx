import React, {useState} from 'react';
import {Pressable, RefreshControl, StyleSheet, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import Icon from '@react-native-vector-icons/ionicons';
import {spacing, useColors} from '@/theme';
import {toApiError} from '@/lib/api';
import {formatDate, formatDateTime, TIME_WINDOW_LABEL} from '@/lib/format';
import {haptic} from '@/lib/haptics';
import {toastError, toastSuccess} from '@/lib/toast';
import {useAsync} from '@/hooks/useAsync';
import {getMyRequest, rateRequest} from '@/services/requests';
import {
  Card,
  DetailSkeleton,
  EmptyState,
  PhotoStrip,
  Screen,
  SectionHeader,
  StatusPill,
  Text,
} from '@/components/ui';
import type {FixRequest, Material} from '@/types/models';
import type {CustomerStackParamList} from '@/navigation/types';

type Props = NativeStackScreenProps<CustomerStackParamList, 'RequestDetail'>;

/** A request, and once the crew is done, the visit report. */
export function RequestDetailScreen({route}: Props) {
  const c = useColors();
  const {requestId} = route.params;
  const {
    data: r,
    loading,
    refreshing,
    error,
    refresh,
    setData,
  } = useAsync(() => getMyRequest(requestId), [requestId]);

  if (loading && !r) {
    return (
      <Screen scroll edges={[]}>
        <DetailSkeleton />
      </Screen>
    );
  }
  if (!r) {
    return (
      <Screen edges={[]}>
        <EmptyState
          icon='cloud-offline-outline'
          title='Couldn’t load this visit'
          message={error ?? undefined}
          actionLabel='Try again'
          onAction={refresh}
        />
      </Screen>
    );
  }

  return (
    <Screen
      scroll
      edges={[]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refresh}
          tintColor={c.brandInk}
        />
      }>
      <View style={styles.head}>
        <StatusPill status={r.status} />
        <Text variant='h1'>{r.title}</Text>
        <Text muted>
          {[r.categoryName, r.room].filter(Boolean).join(' · ')}
        </Text>
      </View>

      <Card>
        <Fact
          icon='calendar-outline'
          label='Visit'
          value={
            r.scheduledStart
              ? formatDateTime(r.scheduledStart)
              : `We’ll confirm a time (${
                  TIME_WINDOW_LABEL[r.timeWindow] ?? 'any time'
                })`
          }
        />
        {r.techName ? (
          <Fact icon='person-outline' label='Crew' value={r.techName} />
        ) : null}
        <Fact
          icon='time-outline'
          label='Sent'
          value={formatDate(r.createdAt)}
          last
        />
      </Card>

      {r.notes ? (
        <>
          <SectionHeader title='Your notes' />
          <Text color={c.textSoft}>{r.notes}</Text>
        </>
      ) : null}

      {r.customerPhotos?.length ? (
        <>
          <SectionHeader title='Your photos' />
          <PhotoStrip photos={r.customerPhotos} />
        </>
      ) : null}

      {r.status === 'done' ? <VisitReport r={r} onRated={setData} /> : null}
    </Screen>
  );
}

function VisitReport({
  r,
  onRated,
}: {
  r: FixRequest;
  onRated: (r: FixRequest) => void;
}) {
  const c = useColors();
  return (
    <>
      <SectionHeader title={`Visit report · ${formatDate(r.completedAt)}`} />
      {r.techNotes ? <Text color={c.textSoft}>{r.techNotes}</Text> : null}

      {r.beforePhotos?.length ? (
        <>
          <Text variant='smallStrong' style={styles.sub}>
            Before
          </Text>
          <PhotoStrip photos={r.beforePhotos} />
        </>
      ) : null}
      {r.afterPhotos?.length ? (
        <>
          <Text variant='smallStrong' style={styles.sub}>
            After
          </Text>
          <PhotoStrip photos={r.afterPhotos} />
        </>
      ) : null}

      {r.materials.length ? (
        <>
          <SectionHeader title='Materials used' />
          <Card>
            {r.materials.map((m, i) => (
              <MaterialLine
                key={`${m.name}-${i}`}
                m={m}
                last={i === r.materials.length - 1}
              />
            ))}
          </Card>
        </>
      ) : null}

      <SectionHeader title='How did we do?' />
      <Rating request={r} onRated={onRated} />
    </>
  );
}

function MaterialLine({m, last}: {m: Material; last: boolean}) {
  const c = useColors();
  return (
    <View
      style={[
        styles.material,
        !last && {
          borderBottomColor: c.border,
          borderBottomWidth: StyleSheet.hairlineWidth,
        },
      ]}>
      <View style={styles.flex}>
        <Text>{m.name}</Text>
        {m.spec ? (
          <Text variant='caption' muted>
            {m.spec}
          </Text>
        ) : null}
      </View>
      <Text variant='small' muted>
        ×{m.qty}
      </Text>
      {m.included ? (
        <Text variant='caption' color={c.success}>
          Included
        </Text>
      ) : null}
    </View>
  );
}

function Rating({
  request,
  onRated,
}: {
  request: FixRequest;
  onRated: (r: FixRequest) => void;
}) {
  const c = useColors();
  const [busy, setBusy] = useState(false);
  const current = request.rating ?? 0;

  const rate = async (n: number) => {
    if (busy || request.rating) return;
    haptic('selection');
    setBusy(true);
    try {
      const updated = await rateRequest(request.id, n);
      onRated({...request, rating: updated.rating});
      toastSuccess('Thanks for the rating');
    } catch (e) {
      toastError('Couldn’t save your rating', toApiError(e).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View
      style={styles.stars}
      accessibilityRole='adjustable'
      accessibilityLabel={`Rating ${current} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable
          key={n}
          hitSlop={6}
          disabled={!!request.rating}
          onPress={() => rate(n)}
          accessibilityRole='button'
          accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`}>
          <Icon
            name={n <= current ? 'star' : 'star-outline'}
            size={32}
            color={c.brandInk}
          />
        </Pressable>
      ))}
    </View>
  );
}

function Fact({
  icon,
  label,
  value,
  last,
}: {
  icon: string;
  label: string;
  value: string;
  last?: boolean;
}) {
  const c = useColors();
  return (
    <View
      style={[
        styles.fact,
        !last && {
          borderBottomColor: c.border,
          borderBottomWidth: StyleSheet.hairlineWidth,
        },
      ]}>
      <Icon name={icon as never} size={18} color={c.brandInk} />
      <Text variant='small' muted style={styles.factLabel}>
        {label}
      </Text>
      <Text variant='smallStrong' style={styles.flex}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  head: {gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.lg},
  sub: {marginTop: spacing.md, marginBottom: spacing.sm},
  material: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  stars: {flexDirection: 'row', gap: spacing.sm},
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  factLabel: {width: 48},
});
