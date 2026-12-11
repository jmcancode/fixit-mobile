import React, {useRef, useState} from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import {ScrollView} from 'react-native-gesture-handler';
import {SafeAreaView} from 'react-native-safe-area-context';
import Icon from '@react-native-vector-icons/ionicons';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {radius, spacing, useColors} from '@/theme';
import {readable} from '@/lib/layout';
import {useAuth} from '@/lib/auth';
import {toApiError} from '@/lib/api';
import {haptic} from '@/lib/haptics';
import {isComplete} from '@/lib/signature';
import {finishSignature} from '@/lib/agreementFlow';
import {toastError, toastSuccess} from '@/lib/toast';
import {useAsync} from '@/hooks/useAsync';
import {getMyAgreement, signAgreement} from '@/services/agreement';
import {approveQuote} from '@/services/requests';
import {money} from '@/features/shared/JobDocuments';
import {SignaturePad} from '@/components/signature/SignaturePad';
import {SignatureView} from '@/components/signature/SignatureView';
import {Button, Input, Text} from '@/components/ui';
import type {Signature} from '@/types/models';
import type {CustomerStackParamList} from '@/navigation/types';

type Props = NativeStackScreenProps<CustomerStackParamList, 'Sign'>;

/**
 * Signing, on a screen of its own so drawing never scrolls the page:
 *
 *  - agreement: the plan agreement just read on Agreement. Full name, a drawn
 *    or typed signature, and consent to sign electronically. When Plans
 *    started it, payment follows straight after.
 *  - quote: approving a quote. The saved signature from the plan agreement
 *    in one tap, or one drawn or typed here.
 */
export function SignScreen({route, navigation}: Props) {
  const c = useColors();
  const p = route.params;
  const {profile} = useAuth();
  const fullName = [profile?.firstName, profile?.lastName]
    .filter(Boolean)
    .join(' ');
  const [name, setName] = useState(fullName);
  const [signature, setSignature] = useState<Signature | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef(null);

  const isQuote = p.purpose === 'quote';
  const saved = useAsync(getMyAgreement, [], {enabled: isQuote});
  const savedSignature = isQuote ? saved.data?.signature ?? null : null;
  const [drawNew, setDrawNew] = useState(false);
  const useSaved = Boolean(savedSignature) && !drawNew;

  const ready =
    !busy &&
    (useSaved ||
      (name.trim().length >= 2 &&
        isComplete(signature) &&
        (isQuote || agreed)));

  const submit = async () => {
    if (!ready) return;
    setBusy(true);
    try {
      if (p.purpose === 'agreement') {
        await signAgreement({
          plan: p.plan,
          interval: p.interval,
          signature: signature!,
          signerName: name.trim(),
        });
        haptic('notificationSuccess');
        if (p.requestId) {
          // Plans takes it from here: payment.
          finishSignature(p.requestId, true);
        } else {
          toastSuccess('Agreement signed', 'A copy is in your account.');
        }
        navigation.pop(2);
        return;
      }
      const {invoice} = await approveQuote(
        p.quoteId,
        useSaved
          ? {useSavedSignature: true}
          : {signature: signature!, signerName: name.trim()},
      );
      haptic('notificationSuccess');
      toastSuccess('Quote approved', 'Your invoice is ready.');
      navigation.goBack();
      if (invoice?.payUrl) Linking.openURL(invoice.payUrl);
    } catch (e) {
      toastError(
        p.purpose === 'agreement' ? 'Couldn’t sign it' : 'Couldn’t approve it',
        toApiError(e).message,
      );
      setBusy(false);
    }
  };

  const title =
    p.purpose === 'agreement'
      ? 'Sign your agreement'
      : `Approve ${money(p.total)}`;
  const lead =
    p.purpose === 'agreement'
      ? p.planName
        ? `The Home Maintenance Plan Agreement for ${p.planName}.`
        : 'The Home Maintenance Plan Agreement.'
      : p.title;
  const cta =
    p.purpose === 'agreement'
      ? p.requestId
        ? 'Sign and continue to payment'
        : 'Sign agreement'
      : useSaved
      ? 'Approve with this signature'
      : 'Sign and approve';

  return (
    <KeyboardAvoidingView
      style={[styles.flex, {backgroundColor: c.bg}]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}>
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={[styles.body, readable]}
        keyboardShouldPersistTaps='handled'>
        <View style={styles.head}>
          <Text variant='h1' accessibilityRole='header'>
            {title}
          </Text>
          {lead ? <Text muted>{lead}</Text> : null}
        </View>

        {useSaved && savedSignature ? (
          <View style={styles.stack}>
            <Text color={c.textSoft}>
              The signature from your plan agreement goes on this approval.
            </Text>
            <View style={styles.paper}>
              <SignatureView signature={savedSignature.signature} />
              <View style={styles.line} />
            </View>
            <Text variant='small' muted>
              Signed as {savedSignature.signerName}
            </Text>
            <Pressable
              accessibilityRole='button'
              onPress={() => setDrawNew(true)}
              hitSlop={8}
              style={styles.textButton}>
              <Text variant='smallStrong' color={c.brandInk}>
                Sign a different way
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.stack}>
            <Input
              label='Your full name'
              value={name}
              onChangeText={setName}
              autoComplete='name'
              textContentType='name'
              autoCapitalize='words'
              maxLength={80}
            />
            <SignaturePad
              onChange={setSignature}
              typedName={name.trim()}
              blocksScroll={scrollRef}
            />
            {savedSignature ? (
              <Pressable
                accessibilityRole='button'
                onPress={() => setDrawNew(false)}
                hitSlop={8}
                style={styles.textButton}>
                <Text variant='smallStrong' color={c.brandInk}>
                  Use my saved signature
                </Text>
              </Pressable>
            ) : null}
            {p.purpose === 'agreement' ? (
              <Pressable
                accessibilityRole='checkbox'
                accessibilityState={{checked: agreed}}
                onPress={() => {
                  haptic('selection');
                  setAgreed((v) => !v);
                }}
                style={styles.consent}>
                <Icon
                  name={agreed ? 'checkbox' : 'square-outline'}
                  size={24}
                  color={agreed ? c.brand : c.textMuted}
                />
                <Text variant='small' color={c.textSoft} style={styles.flex}>
                  {p.consent}
                </Text>
              </Pressable>
            ) : null}
          </View>
        )}
      </ScrollView>

      <SafeAreaView
        edges={['bottom']}
        style={[styles.bar, {backgroundColor: c.bg, borderTopColor: c.border}]}>
        <View style={[styles.barInner, readable]}>
          <Button
            label={cta}
            icon='create-outline'
            fullWidth
            loading={busy}
            disabled={!ready}
            onPress={submit}
          />
        </View>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  body: {padding: spacing.lg, gap: spacing.xl},
  head: {gap: spacing.xs},
  stack: {gap: spacing.md},
  paper: {
    width: '100%',
    aspectRatio: 3,
    borderRadius: radius.lg - 4,
    backgroundColor: '#fdfcfa',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20,23,28,0.2)',
    overflow: 'hidden',
  },
  line: {
    position: 'absolute',
    left: '7%',
    right: '7%',
    bottom: '24%',
    height: 1,
    backgroundColor: 'rgba(20,23,28,0.22)',
  },
  textButton: {alignSelf: 'flex-start', paddingVertical: spacing.xs},
  consent: {flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md},
  bar: {borderTopWidth: StyleSheet.hairlineWidth},
  barInner: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
});
