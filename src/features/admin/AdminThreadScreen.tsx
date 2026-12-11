import React, {useState} from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {radius, spacing, useColors} from '@/theme';
import {useAsync} from '@/hooks/useAsync';
import {toApiError} from '@/lib/api';
import {formatDateTime} from '@/lib/format';
import {toastError} from '@/lib/toast';
import {getThread, replyToMessage} from '@/services/admin';
import {
  Button,
  EmptyState,
  Input,
  Screen,
  Text,
  ThreadSkeleton,
} from '@/components/ui';
import type {AdminStackParamList} from '@/navigation/types';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminThread'>;

/** An XTM contact message and its replies. Replies show in the customer's site dashboard. */
export function AdminThreadScreen({route}: Props) {
  const {messageId} = route.params;
  const c = useColors();
  const {
    data: t,
    loading,
    error,
    reload,
    setData,
  } = useAsync(() => getThread(messageId), [messageId]);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  if (loading && !t) {
    return (
      <Screen scroll>
        <ThreadSkeleton />
      </Screen>
    );
  }
  if (!t) {
    return (
      <EmptyState
        icon='chatbubbles-outline'
        title='Couldn’t load this message'
        message={error ?? undefined}
        actionLabel='Try again'
        onAction={reload}
      />
    );
  }

  const send = async () => {
    if (!body.trim()) return;
    setSending(true);
    try {
      setData(await replyToMessage(t.id, body));
      setBody('');
    } catch (e) {
      toastError('Reply not sent', toApiError(e).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={96}>
      <Screen scroll>
        <View style={styles.head}>
          <Text variant='h1'>{t.name ?? 'Unknown sender'}</Text>
          <Text muted>
            {[t.service, t.email, t.phone].filter(Boolean).join(' · ')}
          </Text>
          {!t.hasAccount ? (
            <Text variant='small' muted>
              No account on the site, so they won’t see replies here. Email or
              call them instead.
            </Text>
          ) : null}
        </View>

        <Bubble
          mine={false}
          author={t.name ?? 'Customer'}
          at={t.createdAt}
          body={t.message}
        />
        {t.replies.map((r) => (
          <Bubble
            key={r.id}
            mine={r.role === 'admin'}
            author={
              r.authorName ??
              (r.role === 'admin' ? 'XTM Construction' : t.name ?? 'Customer')
            }
            at={r.createdAt}
            body={r.body}
          />
        ))}

        <View style={[styles.composer, {borderTopColor: c.border}]}>
          {t.hasAccount ? (
            <>
              <Input
                label='Reply'
                value={body}
                onChangeText={setBody}
                multiline
                maxLength={5000}
                placeholder='Write a reply'
              />
              <Button
                label='Send reply'
                onPress={send}
                loading={sending}
                disabled={!body.trim()}
                fullWidth
              />
            </>
          ) : (
            <View style={styles.row}>
              {t.email ? (
                <Button
                  label='Email'
                  icon='mail-outline'
                  variant='secondary'
                  onPress={() => Linking.openURL(`mailto:${t.email}`)}
                />
              ) : null}
              {t.phone ? (
                <Button
                  label='Call'
                  icon='call-outline'
                  variant='secondary'
                  onPress={() =>
                    Linking.openURL(`tel:${t.phone!.replace(/\D/g, '')}`)
                  }
                />
              ) : null}
            </View>
          )}
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

function Bubble({
  mine,
  author,
  at,
  body,
}: {
  mine: boolean;
  author: string;
  at: string | null;
  body: string;
}) {
  const c = useColors();
  return (
    <View
      style={[
        styles.bubble,
        mine ? styles.mine : styles.theirs,
        {
          backgroundColor: mine ? c.brandSoft : c.surface,
          borderColor: c.border,
        },
      ]}>
      <Text variant='caption' muted>
        {author} · {formatDateTime(at)}
      </Text>
      <Text>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  head: {gap: spacing.xs, marginTop: spacing.lg, marginBottom: spacing.md},
  bubble: {
    maxWidth: '88%',
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing.sm,
  },
  mine: {alignSelf: 'flex-end'},
  theirs: {alignSelf: 'flex-start'},
  composer: {
    gap: spacing.md,
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  row: {flexDirection: 'row', gap: spacing.md},
});
