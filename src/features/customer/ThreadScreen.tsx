import React, {useState} from 'react';
import {KeyboardAvoidingView, Platform, StyleSheet, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {spacing, useColors} from '@/theme';
import {useAsync} from '@/hooks/useAsync';
import {useRefreshOnFocus} from '@/hooks/useRefreshOnFocus';
import {toApiError} from '@/lib/api';
import {formatDate} from '@/lib/format';
import {haptic} from '@/lib/haptics';
import {toastError} from '@/lib/toast';
import {getMyThread, replyToMyThread} from '@/services/projects';
import {ThreadBubble} from '@/features/shared/ThreadBubble';
import {
  Button,
  EmptyState,
  Input,
  Screen,
  Text,
  ThreadSkeleton,
} from '@/components/ui';
import type {CustomerStackParamList} from '@/navigation/types';

type Props = NativeStackScreenProps<CustomerStackParamList, 'Thread'>;

const XTM = 'XTM Construction';

/**
 * A conversation with XTM Construction, started from the contact form on
 * xtm-construction.com. Read and reply here; the same thread shows on both
 * sites' account pages.
 */
export function ThreadScreen({route}: Props) {
  const c = useColors();
  const {messageId} = route.params;
  const {
    data: t,
    loading,
    error,
    reload,
    revalidate,
    setData,
  } = useAsync(() => getMyThread(messageId), [messageId]);
  useRefreshOnFocus(revalidate);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  if (loading && !t) {
    return (
      <Screen scroll edges={[]}>
        <ThreadSkeleton />
      </Screen>
    );
  }
  if (!t) {
    return (
      <Screen edges={[]}>
        <EmptyState
          icon='cloud-offline-outline'
          title='Couldn’t load this message'
          message={error ?? undefined}
          actionLabel='Try again'
          onAction={reload}
        />
      </Screen>
    );
  }

  const send = async () => {
    if (!body.trim() || sending) return;
    setSending(true);
    try {
      setData(await replyToMyThread(t.id, body));
      setBody('');
      haptic('notificationSuccess');
    } catch (e) {
      toastError('Reply not sent', toApiError(e).message);
    } finally {
      setSending(false);
    }
  };

  const you = 'You';
  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={96}>
      <Screen scroll edges={[]}>
        <View style={styles.head}>
          <Text variant='h1'>{t.service || 'Your message'}</Text>
          <Text muted>
            With {XTM} · Started {formatDate(t.createdAt)}
          </Text>
        </View>

        <ThreadBubble mine author={you} at={t.createdAt} body={t.message} />
        {t.replies.map((r) => (
          <ThreadBubble
            key={r.id}
            mine={r.role === 'customer'}
            author={r.role === 'customer' ? you : r.authorName || XTM}
            at={r.createdAt}
            body={r.body}
          />
        ))}

        <View style={[styles.composer, {borderTopColor: c.border}]}>
          <Input
            label='Reply'
            value={body}
            onChangeText={setBody}
            multiline
            maxLength={5000}
            placeholder={`Write to ${XTM}`}
          />
          <Button
            label='Send'
            icon='arrow-up-circle-outline'
            onPress={send}
            loading={sending}
            disabled={!body.trim()}
            fullWidth
          />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  head: {gap: spacing.xs, marginTop: spacing.lg, marginBottom: spacing.md},
  composer: {
    gap: spacing.md,
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
