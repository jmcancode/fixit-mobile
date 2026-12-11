import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Alert, RefreshControl, StyleSheet, View} from 'react-native';
import Icon from '@react-native-vector-icons/ionicons';
import {radius, spacing, useColors} from '@/theme';
import {useAsync} from '@/hooks/useAsync';
import {toApiError} from '@/lib/api';
import {ago} from '@/lib/adminFormat';
import {toastError, toastSuccess} from '@/lib/toast';
import {
  findPerson,
  listOutreach,
  previewOutreach,
  sendOutreach,
  testOutreach,
} from '@/services/admin';
import {
  Button,
  Card,
  Chip,
  Input,
  RowsSkeleton,
  Screen,
  SectionHeader,
  Segmented,
  Text,
} from '@/components/ui';
import {AdminHead, Row} from './parts';
import type {
  OutreachAudience,
  OutreachKind,
  OutreachOpen,
  OutreachReach,
  PersonMatch,
} from '@/types/models';

const TITLE_MAX = 60;
const BODY_MAX = 180;

const AUDIENCES: {value: OutreachAudience; label: string}[] = [
  {value: 'everyone', label: 'Everyone'},
  {value: 'members', label: 'Fix It members'},
  {value: 'xtm', label: 'XTM customers'},
  {value: 'crew', label: 'Crew'},
  {value: 'person', label: 'One person'},
];

const KIND_HINT: Record<OutreachKind, string> = {
  update:
    'Hours, weather, schedule changes. Reaches everyone in the group with push on.',
  offer:
    'Deals and news. Only reaches people who turned on Offers and news in the app.',
};

const HTTPS = /^https:\/\/\S+\.\S+/i;
const newSendId = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/**
 * Outreach: write a push, pick who gets it, see it as it'll land, send a test
 * to yourself, then send. Recent sends below with how many devices took them.
 */
export function AdminOutreachScreen() {
  const c = useColors();
  const history = useAsync(listOutreach);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<OutreachAudience>('everyone');
  const [kind, setKind] = useState<OutreachKind>('update');
  const [open, setOpen] = useState<OutreachOpen>('app');
  const [url, setUrl] = useState('');
  const [email, setEmail] = useState('');
  const [person, setPerson] = useState<PersonMatch | null>(null);
  const [finding, setFinding] = useState(false);
  const [findError, setFindError] = useState<string | null>(null);
  const [reach, setReach] = useState<OutreachReach | null>(null);
  const [reachError, setReachError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [sending, setSending] = useState(false);
  // One id per message: a retry after a timeout can't send it twice.
  const sendId = useRef(newSendId());

  const needsPerson = audience === 'person';
  const uid = needsPerson ? person?.uid : undefined;

  // Who it would reach, recounted when the group or kind changes.
  useEffect(() => {
    setReach(null);
    setReachError(null);
    if (needsPerson && !uid) return;
    let live = true;
    const t = setTimeout(() => {
      previewOutreach({audience, kind, uid})
        .then((r) => live && setReach(r))
        .catch((e) => live && setReachError(toApiError(e).message));
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [audience, kind, uid, needsPerson]);

  const linkError =
    open === 'link' && url.trim() && !HTTPS.test(url.trim())
      ? 'Use a full link that starts with https://'
      : null;
  const messageReady =
    title.trim().length > 0 &&
    body.trim().length > 0 &&
    (open !== 'link' || (HTTPS.test(url.trim()) && !linkError));
  const people = reach?.people ?? 0;
  const canSend = messageReady && !!reach && people > 0 && !sending;

  const message = useMemo(
    () => ({
      title: title.trim(),
      body: body.trim(),
      open,
      ...(open === 'link' ? {url: url.trim()} : {}),
    }),
    [title, body, open, url],
  );

  const find = async () => {
    if (!email.trim()) return;
    setFinding(true);
    setFindError(null);
    setPerson(null);
    try {
      setPerson(await findPerson(email.trim()));
    } catch (e) {
      setFindError(toApiError(e).message);
    } finally {
      setFinding(false);
    }
  };

  const test = async () => {
    setTesting(true);
    try {
      const r = await testOutreach(message);
      toastSuccess(
        'Test sent',
        r.phones === 1 ? 'Check your device.' : `Check your ${r.phones} devices.`,
      );
    } catch (e) {
      toastError('Test didn’t send', toApiError(e).message);
    } finally {
      setTesting(false);
    }
  };

  const send = async () => {
    setSending(true);
    try {
      const sent = await sendOutreach({
        ...message,
        sendId: sendId.current,
        audience,
        kind,
        ...(uid ? {uid} : {}),
      });
      toastSuccess(
        'Sent',
        `${sent.delivered} of ${plural(sent.phones, 'device', 'devices')} took it.`,
      );
      sendId.current = newSendId();
      setTitle('');
      setBody('');
      setUrl('');
      setOpen('app');
      void history.revalidate();
    } catch (e) {
      toastError('Didn’t send', toApiError(e).message);
    } finally {
      setSending(false);
    }
  };

  const confirmSend = () =>
    Alert.alert(
      `Send to ${plural(people, 'person', 'people')}?`,
      'It goes out now and can’t be taken back.',
      [
        {text: 'Cancel', style: 'cancel'},
        {text: 'Send', onPress: () => void send()},
      ],
    );

  const reachLine = (() => {
    if (needsPerson && !person) return 'Find the person first.';
    if (reachError) return reachError;
    if (!reach) return 'Counting…';
    if (!reach.people) {
      return kind === 'offer'
        ? 'No one in this group has turned on Offers and news yet.'
        : 'No one in this group can get a push yet.';
    }
    const rest = reach.accounts - reach.people;
    const why =
      kind === 'offer'
        ? 'haven’t opted in, have push off, or have no device set up'
        : 'have push off or no device set up';
    return `Reaches ${plural(reach.people, 'person', 'people')} on ${plural(
      reach.phones,
      'device',
      'devices',
    )}.${rest > 0 ? ` ${rest} more ${why}.` : ''}`;
  })();

  return (
    <Screen
      scroll
      refreshControl={
        <RefreshControl
          refreshing={history.refreshing}
          onRefresh={history.refresh}
          tintColor={c.brandInk}
        />
      }>
      <AdminHead
        overline='Admin'
        title='Outreach'
        sub='Send a push to people with the app.'
      />

      <SectionHeader title='Message' />
      <Input
        label='Title'
        value={title}
        onChangeText={setTitle}
        maxLength={TITLE_MAX}
        placeholder='Closed Monday for the freeze'
        hint={`${title.length}/${TITLE_MAX}`}
        returnKeyType='next'
      />
      <Input
        label='Message'
        value={body}
        onChangeText={setBody}
        maxLength={BODY_MAX}
        multiline
        placeholder='We’ll call to move any visits booked that day.'
        hint={`${body.length}/${BODY_MAX}`}
      />

      <SectionHeader title='Send to' />
      <View style={styles.chips}>
        {AUDIENCES.map((a) => (
          <Chip
            key={a.value}
            label={a.label}
            selected={audience === a.value}
            onPress={() => setAudience(a.value)}
          />
        ))}
      </View>
      {needsPerson ? (
        <View style={styles.find}>
          <Input
            label='Their email'
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              setPerson(null);
              setFindError(null);
            }}
            autoCapitalize='none'
            autoCorrect={false}
            keyboardType='email-address'
            returnKeyType='search'
            onSubmitEditing={find}
            error={findError}
            hint={
              person
                ? `${person.name ?? person.email} · ${person.email}`
                : undefined
            }
          />
          <Button
            label={person ? 'Found' : 'Find'}
            variant='secondary'
            size='sm'
            icon={person ? 'checkmark' : undefined}
            loading={finding}
            disabled={!email.trim()}
            onPress={find}
          />
        </View>
      ) : null}

      <SectionHeader title='Kind' />
      <Segmented
        value={kind}
        options={[
          {value: 'update', label: 'Update'},
          {value: 'offer', label: 'Offer or news'},
        ]}
        onChange={setKind}
      />
      <Text variant='caption' muted style={styles.hint}>
        {KIND_HINT[kind]}
      </Text>

      <SectionHeader title='Tapping it opens' />
      <Segmented
        value={open}
        options={[
          {value: 'app', label: 'The app'},
          {value: 'plans', label: 'Plans'},
          {value: 'link', label: 'A link'},
        ]}
        onChange={setOpen}
      />
      {open === 'link' ? (
        <Input
          label='Link'
          value={url}
          onChangeText={setUrl}
          autoCapitalize='none'
          autoCorrect={false}
          keyboardType='url'
          placeholder='https://fixitsanantonio.com'
          error={linkError}
        />
      ) : null}

      <SectionHeader title='Preview' />
      <View
        style={[styles.preview, {backgroundColor: c.surface, borderColor: c.border}]}
        accessible
        accessibilityLabel={`Preview. ${title || 'Title'}. ${body || 'Message'}`}>
        <View style={[styles.appIcon, {backgroundColor: c.brand}]}>
          <Icon name='home' size={16} color={c.onBrand} />
        </View>
        <View style={styles.flex}>
          <View style={styles.previewTop}>
            <Text variant='smallStrong' numberOfLines={1} style={styles.flex}>
              {title.trim() || 'Title'}
            </Text>
            <Text variant='caption' muted>
              now
            </Text>
          </View>
          <Text variant='small' muted={!body.trim()} numberOfLines={4}>
            {body.trim() || 'Your message shows here, up to four lines.'}
          </Text>
        </View>
      </View>

      <Text muted style={styles.reach} accessibilityLiveRegion='polite'>
        {reachLine}
      </Text>
      <View style={styles.actions}>
        <Button
          label='Send me a test'
          variant='secondary'
          icon='phone-portrait-outline'
          loading={testing}
          disabled={!messageReady || testing}
          onPress={test}
          fullWidth
        />
        <Button
          label={
            reach?.people
              ? `Send to ${plural(reach.people, 'person', 'people')}`
              : 'Send'
          }
          icon='paper-plane-outline'
          loading={sending}
          disabled={!canSend}
          onPress={confirmSend}
          fullWidth
        />
      </View>

      <SectionHeader title='Sent' />
      {history.data?.length ? (
        <Card padded={false} style={styles.group}>
          {history.data.map((o, i, arr) => (
            <Row
              key={o.id}
              title={o.title}
              sub={[
                o.audienceLabel,
                o.kind === 'offer' ? 'Offer' : null,
                o.createdAt ? ago(o.createdAt) : null,
                `${o.delivered} of ${plural(o.phones, 'device', 'devices')}`,
                o.sentBy.name,
              ]
                .filter(Boolean)
                .join(' · ')}
              last={i === arr.length - 1}
            />
          ))}
        </Card>
      ) : history.loading && !history.error ? (
        <RowsSkeleton count={2} />
      ) : (
        <Text muted>{history.error ?? 'Nothing sent yet.'}</Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  group: {paddingHorizontal: spacing.lg},
  chips: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm},
  find: {gap: spacing.sm, marginTop: spacing.md},
  hint: {marginTop: spacing.sm},
  preview: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  appIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewTop: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
  reach: {marginTop: spacing.md},
  actions: {gap: spacing.sm, marginTop: spacing.md},
});
