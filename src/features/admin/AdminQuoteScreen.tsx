import React, {useEffect, useMemo, useState} from 'react';
import {Linking, StyleSheet, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {spacing, useColors} from '@/theme';
import {useAsync} from '@/hooks/useAsync';
import {toApiError} from '@/lib/api';
import {formatDateTime, telHref} from '@/lib/format';
import {toastError, toastSuccess} from '@/lib/toast';
import {
  QUOTE_STATUSES,
  dayLabel,
  dayLong,
  quoteLabel,
  slotsFor,
  zonedDay,
} from '@/lib/adminFormat';
import {
  getCrewBoard,
  getQuote,
  scheduleQuote,
  setQuoteStatus,
} from '@/services/admin';
import {
  Button,
  Card,
  DetailSkeleton,
  EmptyState,
  Input,
  MemberBadge,
  PhotoStrip,
  RowsSkeleton,
  Screen,
  SectionHeader,
  Text,
} from '@/components/ui';
import {Option, Pill} from './parts';
import {AdminDocuments} from './AdminDocuments';
import {QUOTE_TONE} from './AdminXtmScreen';
import type {AdminStackParamList} from '@/navigation/types';
import type {
  CrewBoard,
  QuoteStatus,
  XtmQuoteDetail,
  XtmVisitReport,
} from '@/types/models';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminQuote'>;

// A quote can get a crew visit until it's completed or cancelled.
const BOOKABLE: QuoteStatus[] = ['new', 'in_review', 'scheduled', 'in_progress'];

/**
 * One XTM quote request: what they asked for, the crew visit (booked on the
 * same calendar as Fix It visits), reports from visits made, and its status.
 */
export function AdminQuoteScreen({route, navigation}: Props) {
  const {quoteId} = route.params;
  const quote = useAsync(() => getQuote(quoteId), [quoteId]);
  const board = useAsync(getCrewBoard);
  const [busy, setBusy] = useState<QuoteStatus | null>(null);
  const q = quote.data;

  if (quote.loading && !q) {
    return (
      <Screen scroll>
        <DetailSkeleton />
      </Screen>
    );
  }
  if (!q) {
    return (
      <EmptyState
        icon='document-text-outline'
        title='Couldn’t load this quote'
        message={
          quote.error ?? 'It may have been deleted on xtm-construction.com.'
        }
        actionLabel='Try again'
        onAction={quote.reload}
      />
    );
  }

  const move = async (status: QuoteStatus) => {
    if (status === q.status) return;
    setBusy(status);
    try {
      await setQuoteStatus(q.id, status);
      // Moving off the schedule cancels the visit, so read it back whole.
      await quote.revalidate();
      void board.revalidate();
      toastSuccess(`Moved to ${quoteLabel(status)}`);
    } catch (e) {
      toastError('Couldn’t update the quote', toApiError(e).message);
    } finally {
      setBusy(null);
    }
  };

  const facts = [
    ['Service', q.serviceType],
    ['Timeframe', q.timeframe],
    ['Target date', q.targetDate],
    ['Address', q.address],
    ['Submitted', formatDateTime(q.createdAt)],
    ['Account', q.hasAccount ? 'Signed in on the site' : 'No account'],
  ].filter(([, v]) => v) as [string, string][];

  const v = q.visit;
  const canBook = BOOKABLE.includes(q.status) && v?.status !== 'on_the_way';

  return (
    <Screen scroll>
      <View style={styles.head}>
        <Pill label={quoteLabel(q.status)} tone={QUOTE_TONE[q.status]} />
        <Text variant='h1'>{q.title || q.serviceType || 'Quote request'}</Text>
        <Text muted>{q.name ?? 'Unknown'}</Text>
        <MemberBadge member={q.member} />
      </View>

      <Card style={styles.block}>
        <Text>{q.project || 'No description.'}</Text>
      </Card>

      <Card style={styles.block}>
        {facts.map(([k, val]) => (
          <View key={k} style={styles.fact}>
            <Text variant='small' muted style={styles.key}>
              {k}
            </Text>
            <Text variant='small' style={styles.flex}>
              {val}
            </Text>
          </View>
        ))}
      </Card>

      <View style={styles.actions}>
        {q.phone ? (
          <Button
            label='Call'
            icon='call-outline'
            variant='secondary'
            onPress={() => Linking.openURL(telHref(q.phone!))}
          />
        ) : null}
        {q.email ? (
          <Button
            label='Email'
            icon='mail-outline'
            variant='secondary'
            onPress={() =>
              Linking.openURL(
                `mailto:${q.email}?subject=${encodeURIComponent(
                  `Your ${q.serviceType ?? 'project'} quote`,
                )}`,
              )
            }
          />
        ) : null}
      </View>

      {v ? (
        <>
          <SectionHeader title='Site visit' />
          <Card style={styles.visit}>
            <Text variant='h3'>
              {v.scheduledStart && board.data
                ? dayLong(zonedDay(v.scheduledStart, board.data.timezone))
                : formatDateTime(v.scheduledStart)}
              {v.windowLabel ? `, ${v.windowLabel}` : ''}
            </Text>
            <Text muted>
              {v.status === 'on_the_way'
                ? `${v.techName ?? 'The crew'} is on the way.`
                : `With ${v.techName ?? 'the crew'}.`}
            </Text>
            {v.crewNote ? (
              <Text variant='small' muted>
                Crew note: {v.crewNote}
              </Text>
            ) : null}
          </Card>
        </>
      ) : null}

      {canBook ? (
        board.data ? (
          <BookVisit
            q={q}
            board={board.data}
            onBooked={(updated) => {
              quote.setData(updated);
              void board.revalidate();
            }}
          />
        ) : board.loading ? (
          <RowsSkeleton count={3} />
        ) : (
          <EmptyState
            icon='people-outline'
            title='Couldn’t load the crew'
            message={board.error ?? undefined}
            actionLabel='Try again'
            onAction={board.reload}
          />
        )
      ) : !BOOKABLE.includes(q.status) ? (
        <Text variant='small' muted style={styles.block}>
          Move this quote back to In review to book a visit.
        </Text>
      ) : null}

      {q.reports.map((r) => (
        <Report key={r.id} r={r} />
      ))}

      <AdminDocuments source='xtm' jobId={q.id} navigation={navigation} />

      <SectionHeader title='Status' />
      <View style={styles.options}>
        {QUOTE_STATUSES.map((s) => (
          <Option
            key={s.id}
            label={s.label}
            sub={busy === s.id ? 'Saving…' : undefined}
            selected={q.status === s.id}
            disabled={!!busy}
            onPress={() => move(s.id)}
          />
        ))}
      </View>
      {v ? (
        <Text variant='small' muted style={styles.gapTop}>
          Moving it to anything but Scheduled or In progress cancels the visit.
        </Text>
      ) : null}
    </Screen>
  );
}

function BookVisit({
  q,
  board,
  onBooked,
}: {
  q: XtmQuoteDetail;
  board: CrewBoard;
  onBooked: (q: XtmQuoteDetail) => void;
}) {
  const c = useColors();
  const v = q.visit;
  const bookedDay = v?.scheduledStart
    ? zonedDay(v.scheduledStart, board.timezone)
    : null;
  const [techId, setTechId] = useState<string | null>(
    v?.assignedTechId ?? null,
  );
  const [day, setDay] = useState<string | null>(
    bookedDay ?? board.days[0] ?? null,
  );
  const [windowId, setWindowId] = useState<string | null>(v?.windowId ?? null);
  const [note, setNote] = useState(v?.crewNote ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = zonedDay(new Date(), board.timezone);
  const slots = useMemo(
    () =>
      day
        ? slotsFor(board, techId, day, new Date(), {
            techId: v?.assignedTechId,
            day: bookedDay,
            windowId: v?.windowId,
          })
        : [],
    [board, techId, day, v?.assignedTechId, bookedDay, v?.windowId],
  );
  const chosen = slots.find((s) => s.id === windowId && !s.disabled);
  const tech = board.crew.find((m) => m.uid === techId);

  useEffect(() => {
    // A window that became unavailable for the new crew or day is cleared.
    if (windowId && !slots.find((s) => s.id === windowId && !s.disabled))
      setWindowId(null);
  }, [slots, windowId]);

  if (!board.crew.length) {
    return (
      <Card style={styles.block}>
        <Text variant='h3'>No one is on the crew yet.</Text>
        <Text muted>
          Add crew in Team + roles on xtm-construction.com/dashboard, then book
          visits here.
        </Text>
      </Card>
    );
  }

  const book = async () => {
    if (!techId || !day || !chosen) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await scheduleQuote(q.id, {
        techId,
        date: day,
        windowId: chosen.id,
        crewNote: note,
      });
      toastSuccess(
        v ? 'Visit moved' : 'Visit booked',
        `${dayLong(day)}, ${chosen.label} with ${
          tech?.firstName ?? 'the crew'
        }.`,
      );
      onBooked(updated);
    } catch (e) {
      setError(toApiError(e).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.block}>
      <SectionHeader title={v ? 'Move this visit' : 'Book a site visit'} />
      <Text variant='smallStrong'>Crew</Text>
      <View style={styles.options}>
        {board.crew.map((m) => (
          <Option
            key={m.uid}
            label={m.firstName ?? m.name ?? 'Crew'}
            selected={techId === m.uid}
            onPress={() => setTechId(m.uid)}
          />
        ))}
      </View>
      <Text variant='smallStrong'>Day</Text>
      <View style={styles.options}>
        {board.days.map((d) => (
          <Option
            key={d}
            label={d === today ? 'Today' : dayLabel(d)}
            selected={day === d}
            onPress={() => setDay(d)}
          />
        ))}
      </View>
      <Text variant='smallStrong'>Window</Text>
      <View style={styles.options}>
        {slots.map((s) => (
          <Option
            key={s.id}
            label={s.label}
            sub={
              s.passed
                ? 'Passed'
                : s.booked
                ? 'Booked'
                : techId
                ? 'Open'
                : undefined
            }
            selected={windowId === s.id && !s.disabled}
            disabled={s.disabled}
            onPress={() => setWindowId(s.id)}
          />
        ))}
      </View>
      <Input
        label={`Note for the crew (${
          q.name?.split(' ')[0] ?? 'the customer'
        } doesn’t see it)`}
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={500}
      />
      {error ? (
        <Text variant='small' color={c.danger} accessibilityLiveRegion='polite'>
          {error}
        </Text>
      ) : null}
      <Button
        label={v ? 'Move visit' : 'Book visit'}
        onPress={book}
        loading={busy}
        disabled={!techId || !day || !chosen}
        fullWidth
      />
      {techId && day && chosen ? (
        <Text variant='small' muted center accessibilityLiveRegion='polite'>
          {dayLong(day)}, {chosen.label} with {tech?.firstName ?? 'the crew'}.
          The quote moves to Scheduled and the job goes on their list.
        </Text>
      ) : null}
    </View>
  );
}

function Report({r}: {r: XtmVisitReport}) {
  return (
    <>
      <SectionHeader title='Visit report' />
      <Text muted>
        {r.techName ?? 'Crew'} · {formatDateTime(r.completedAt)}
      </Text>
      {r.techNotes ? <Text style={styles.gapTop}>{r.techNotes}</Text> : null}
      {r.materials.length ? (
        <View style={styles.gapTop}>
          {r.materials.map((m, i) => (
            <Text key={i} variant='small'>
              {m.qty} × {m.name}
              {m.spec ? ` · ${m.spec}` : ''}
            </Text>
          ))}
        </View>
      ) : null}
      {r.beforePhotos.length ? (
        <>
          <SectionHeader title='Before' />
          <PhotoStrip photos={r.beforePhotos} />
        </>
      ) : null}
      {r.afterPhotos.length ? (
        <>
          <SectionHeader title='After' />
          <PhotoStrip photos={r.afterPhotos} />
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  head: {gap: spacing.sm, marginTop: spacing.lg},
  block: {marginTop: spacing.lg, gap: spacing.md},
  visit: {gap: spacing.xs},
  fact: {flexDirection: 'row', gap: spacing.md},
  key: {width: 96},
  actions: {flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg},
  options: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm},
  gapTop: {marginTop: spacing.sm},
});
