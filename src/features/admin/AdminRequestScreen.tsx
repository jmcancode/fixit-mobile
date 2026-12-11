import React, {useEffect, useMemo, useState} from 'react';
import {Alert, Linking, Pressable, StyleSheet, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import Icon from '@react-native-vector-icons/ionicons';
import {radius, spacing, TAP, useColors} from '@/theme';
import {useAsync} from '@/hooks/useAsync';
import {toApiError} from '@/lib/api';
import {telHref, formatDateTime, TIME_WINDOW_LABEL} from '@/lib/format';
import {toastError, toastSuccess} from '@/lib/toast';
import {
  dayLabel,
  dayLong,
  initials,
  slotsFor,
  zonedDay,
} from '@/lib/adminFormat';
import {MEMBER_LABEL} from '@/lib/membership';
import {
  cancelRequest,
  getAdminRequest,
  getCrewBoard,
  scheduleVisit,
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
  StatusPill,
  Text,
} from '@/components/ui';
import {Option} from './parts';
import {AdminDocuments} from './AdminDocuments';
import type {AdminStackParamList} from '@/navigation/types';
import type {AdminRequest, CrewBoard} from '@/types/models';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminRequest'>;

/** One request: who, where, what, photos, and booking the visit. */
export function AdminRequestScreen({route, navigation}: Props) {
  const {requestId} = route.params;
  const c = useColors();
  const req = useAsync(() => getAdminRequest(requestId), [requestId]);
  const board = useAsync(getCrewBoard);
  const r = req.data;

  if (req.loading && !r) {
    return (
      <Screen scroll>
        <DetailSkeleton />
      </Screen>
    );
  }
  if (!r) {
    return (
      <EmptyState
        icon='cloud-offline-outline'
        title='Couldn’t load this request'
        message={req.error ?? undefined}
        actionLabel='Try again'
        onAction={req.reload}
      />
    );
  }

  const cust = r.customer;
  const home = cust?.home ?? {};
  const address = [
    home.line1,
    home.line2,
    home.city,
    [home.state, home.zip].filter(Boolean).join(' '),
  ]
    .filter(Boolean)
    .join(', ');
  const canBook = r.status === 'requested' || r.status === 'scheduled';

  return (
    <Screen scroll>
      <View style={styles.head}>
        <StatusPill status={r.status} />
        <Text variant='h1'>{r.title}</Text>
        <Text muted>
          {[r.categoryName, r.room].filter(Boolean).join(' · ')} · Requested{' '}
          {formatDateTime(r.createdAt)}
        </Text>
      </View>

      <Card style={styles.block}>
        {cust ? (
          <>
            <View style={styles.person}>
              <Pressable
                onPress={() =>
                  navigation.navigate('AdminMember', {
                    uid: cust.uid,
                    name: cust.name,
                  })
                }
                accessibilityRole='button'
                accessibilityLabel={`${cust.name ?? cust.email ?? 'Member'}${
                  cust.member ? ', priority customer' : ''
                }. Opens their profile`}
                style={({pressed}) => [
                  styles.person,
                  styles.flex,
                  pressed && styles.pressed,
                ]}>
                <View style={[styles.avatar, {backgroundColor: c.brandSoft}]}>
                  <Text variant='smallStrong' color={c.brandInk}>
                    {initials(cust.name)}
                  </Text>
                </View>
                <View style={styles.flex}>
                  <Text variant='bodyStrong'>{cust.name ?? cust.email}</Text>
                  {cust.member ? (
                    <MemberBadge member={cust.member} style={styles.badge} />
                  ) : null}
                  <Text variant='small' muted>
                    {cust.member
                      ? ''
                      : cust.plan?.status
                      ? `${MEMBER_LABEL[cust.plan.status]} · `
                      : 'No plan · '}
                    {cust.visitsThisYear}{' '}
                    {cust.visitsThisYear === 1 ? 'visit' : 'visits'} this year
                  </Text>
                </View>
                <Icon name='chevron-forward' size={18} color={c.textMuted} />
              </Pressable>
              {cust.phone ? (
                <>
                  <IconButton
                    icon='call-outline'
                    label={`Call ${cust.name ?? 'member'}`}
                    onPress={() => Linking.openURL(telHref(cust.phone!))}
                  />
                  <IconButton
                    icon='chatbubble-outline'
                    label={`Text ${cust.name ?? 'member'}`}
                    onPress={() =>
                      Linking.openURL(`sms:${cust.phone!.replace(/\D/g, '')}`)
                    }
                  />
                </>
              ) : cust.email ? (
                <IconButton
                  icon='mail-outline'
                  label={`Email ${cust.name ?? 'member'}`}
                  onPress={() => Linking.openURL(`mailto:${cust.email}`)}
                />
              ) : null}
            </View>
            <Text>{address || 'No address saved yet.'}</Text>
            {home.accessNotes ? <Text muted>{home.accessNotes}</Text> : null}
          </>
        ) : (
          <Text muted>This member deleted their account.</Text>
        )}
      </Card>

      {r.notes ? (
        <>
          <SectionHeader title='Member’s notes' />
          <Text>{r.notes}</Text>
        </>
      ) : null}
      <SectionHeader title='Prefers' />
      <Text>{TIME_WINDOW_LABEL[r.timeWindow] ?? 'Any time'}</Text>

      {r.customerPhotos?.length ? (
        <>
          <SectionHeader title='Photos' />
          <PhotoStrip photos={r.customerPhotos} />
        </>
      ) : null}

      {r.status === 'done' ? <Report r={r} /> : null}
      {r.status === 'canceled' ? (
        <>
          <SectionHeader title='Canceled' />
          <Text muted>{r.cancelReason || 'No reason given.'}</Text>
        </>
      ) : null}
      {r.status === 'on_the_way' ? (
        <Text muted style={styles.block}>
          {r.techName ?? 'The crew'} is on the way.
        </Text>
      ) : null}

      <AdminDocuments source='fixit' jobId={r.id} navigation={navigation} />

      {canBook ? (
        board.data ? (
          <BookVisit
            r={r}
            board={board.data}
            onBooked={(updated) => {
              req.setData(updated);
              void board.revalidate();
            }}
            onCanceled={() => navigation.goBack()}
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
      ) : null}
    </Screen>
  );
}

function IconButton({
  icon,
  label,
  onPress,
}: {
  icon: string;
  label: string;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole='button'
      accessibilityLabel={label}
      style={[styles.iconBtn, {borderColor: c.border}]}>
      <Icon name={icon as never} size={20} color={c.brandInk} />
    </Pressable>
  );
}

function Report({r}: {r: AdminRequest}) {
  return (
    <>
      <SectionHeader title='Visit report' />
      <Text muted>
        {r.techName ?? 'Crew'} · {formatDateTime(r.completedAt)}
        {r.rating ? ` · rated ${r.rating} of 5` : ''}
      </Text>
      {r.techNotes ? <Text style={styles.gapTop}>{r.techNotes}</Text> : null}
      {r.materials.length ? (
        <View style={styles.gapTop}>
          {r.materials.map((m, i) => (
            <Text key={i} variant='small'>
              {m.qty} × {m.name}
              {m.spec ? ` · ${m.spec}` : ''}
              {m.included === false ? ' · billed separately' : ''}
            </Text>
          ))}
        </View>
      ) : null}
      {r.afterPhotos?.length ? (
        <>
          <SectionHeader title='After' />
          <PhotoStrip photos={r.afterPhotos} />
        </>
      ) : null}
    </>
  );
}

function BookVisit({
  r,
  board,
  onBooked,
  onCanceled,
}: {
  r: AdminRequest;
  board: CrewBoard;
  onBooked: (r: AdminRequest) => void;
  onCanceled: () => void;
}) {
  const c = useColors();
  const bookedDay = r.scheduledStart
    ? zonedDay(r.scheduledStart, board.timezone)
    : null;
  const [techId, setTechId] = useState<string | null>(r.assignedTechId);
  const [day, setDay] = useState<string | null>(
    bookedDay ?? board.days[0] ?? null,
  );
  const [windowId, setWindowId] = useState<string | null>(r.windowId);
  const [note, setNote] = useState(r.crewNote ?? '');
  const [busy, setBusy] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const now = new Date();
  const today = zonedDay(now, board.timezone);
  const slots = useMemo(
    () =>
      day
        ? slotsFor(board, techId, day, new Date(), {
            techId: r.assignedTechId,
            day: bookedDay,
            windowId: r.windowId,
          })
        : [],
    [board, techId, day, r.assignedTechId, bookedDay, r.windowId],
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
      const updated = await scheduleVisit(r.id, {
        techId,
        date: day,
        windowId: chosen.id,
        crewNote: note,
      });
      toastSuccess(
        'Visit booked',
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

  const cancel = () =>
    Alert.alert(
      'Cancel this request?',
      'The member gets a notice that it was canceled.',
      [
        {text: 'Keep it', style: 'cancel'},
        {
          text: 'Cancel request',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await cancelRequest(r.id, reason);
              toastSuccess('Request canceled');
              onCanceled();
            } catch (e) {
              toastError('Couldn’t cancel', toApiError(e).message);
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );

  return (
    <View style={styles.block}>
      <SectionHeader
        title={r.status === 'scheduled' ? 'Move this visit' : 'Book a visit'}
      />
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
          r.customer?.name?.split(' ')[0] ?? 'the member'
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
        label={r.status === 'scheduled' ? 'Move visit' : 'Book visit'}
        onPress={book}
        loading={busy}
        disabled={!techId || !day || !chosen}
        fullWidth
      />
      {techId && day && chosen ? (
        <Text variant='small' muted center accessibilityLiveRegion='polite'>
          {dayLong(day)}, {chosen.label} with {tech?.firstName ?? 'the crew'}.
          The member and crew get a push.
        </Text>
      ) : null}
      {canceling ? (
        <View style={styles.cancelBox}>
          <Input
            label='Reason (kept on the request for your records)'
            value={reason}
            onChangeText={setReason}
            multiline
            maxLength={500}
          />
          <Button
            label='Cancel request'
            variant='danger'
            onPress={cancel}
            loading={busy}
            fullWidth
          />
        </View>
      ) : (
        <Button
          label='Cancel this request'
          variant='ghost'
          onPress={() => setCanceling(true)}
          fullWidth
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  head: {gap: spacing.sm, marginTop: spacing.lg},
  block: {marginTop: spacing.lg, gap: spacing.md},
  person: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
  badge: {marginVertical: 3},
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn: {
    width: TAP - 4,
    height: TAP - 4,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  options: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm},
  cancelBox: {gap: spacing.md},
  gapTop: {marginTop: spacing.sm},
  pressed: {opacity: 0.6},
});
