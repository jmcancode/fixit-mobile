import React, {useEffect, useRef} from 'react';
import {Linking, StyleSheet, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {SafeAreaView} from 'react-native-safe-area-context';
import {radius, spacing, useColors} from '@/theme';
import {readable} from '@/lib/layout';
import {finishSignature} from '@/lib/agreementFlow';
import {useAsync} from '@/hooks/useAsync';
import {getAgreement, previewAgreement} from '@/services/agreement';
import {SignatureView} from '@/components/signature/SignatureView';
import {
  Bone,
  Button,
  EmptyState,
  Screen,
  Skeleton,
  Text,
} from '@/components/ui';
import type {AgreementDocument} from '@/types/models';
import type {CustomerStackParamList} from '@/navigation/types';

type Props = NativeStackScreenProps<CustomerStackParamList, 'Agreement'>;

const longDate = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : '';

/**
 * The Home Maintenance Plan Agreement. To sign: read it here, then Sign opens
 * the signature screen (Sign). To look back: a signed copy with its
 * signature. The text comes from fixit-server, built from the Terms and the
 * plan, so it matches the site word for word.
 */
export function AgreementScreen({route, navigation}: Props) {
  const c = useColors();
  const params = route.params;
  const viewing = params.mode === 'view';
  const requestId = params.mode === 'sign' ? params.requestId : undefined;

  const preview = useAsync(
    () =>
      previewAgreement(
        params.mode === 'sign'
          ? {plan: params.plan, interval: params.interval}
          : undefined,
      ),
    [],
    {enabled: !viewing},
  );
  const signed = useAsync(
    () => getAgreement(params.mode === 'view' ? params.agreementId : ''),
    [],
    {enabled: viewing},
  );

  // Leaving without signing tells the Plans tab to stop waiting. Signing
  // finishes it first, so this does nothing then.
  const idRef = useRef(requestId);
  useEffect(() => () => finishSignature(idRef.current, false), []);

  const doc = viewing ? signed.data?.document : preview.data?.document;
  const loading = viewing ? signed.loading : preview.loading;
  const error = viewing ? signed.error : preview.error;

  return (
    <View style={styles.flex}>
      <Screen scroll edges={[]}>
        {loading && !doc ? (
          <View style={styles.body}>
            <Skeleton label='Loading the agreement'>
              <View style={styles.doc}>
                <Bone h={30} w='70%' />
                <Bone h={140} r={radius.lg} />
                <Bone h={320} r={radius.lg} />
              </View>
            </Skeleton>
          </View>
        ) : error && !doc ? (
          <EmptyState
            icon='cloud-offline-outline'
            title='Couldn’t load the agreement'
            message={error}
            actionLabel='Try again'
            onAction={() => (viewing ? signed.reload() : preview.reload())}
          />
        ) : doc ? (
          <View style={styles.body}>
            <DocumentView doc={doc} />
            {viewing && signed.data ? (
              <View style={styles.section}>
                <Text variant='h3'>Signature</Text>
                <View style={styles.paper}>
                  <SignatureView signature={signed.data.signature} />
                  <View style={styles.line} />
                </View>
                <Text variant='bodyStrong'>
                  {signed.data.signerName}, {longDate(signed.data.signedAt)}
                  {signed.data.signature.method === 'type' ? ' (typed)' : ''}
                </Text>
                {signed.data.consent ? (
                  <Text variant='small' muted>
                    {signed.data.consent}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}
      </Screen>

      {!viewing && preview.data ? (
        <SafeAreaView
          edges={['bottom']}
          style={[
            styles.bar,
            {backgroundColor: c.bg, borderTopColor: c.border},
          ]}>
          <View style={[styles.barInner, readable]}>
            <Button
              label='Sign'
              icon='create-outline'
              fullWidth
              onPress={() =>
                navigation.navigate('Sign', {
                  purpose: 'agreement',
                  plan: params.mode === 'sign' ? params.plan : undefined,
                  interval:
                    params.mode === 'sign' ? params.interval : undefined,
                  consent: preview.data!.consent,
                  planName: preview.data!.document.plan.name,
                  requestId,
                })
              }
            />
          </View>
        </SafeAreaView>
      ) : null}
    </View>
  );
}

/** The agreement's details, then each numbered section. */
export function DocumentView({doc}: {doc: AgreementDocument}) {
  const c = useColors();
  return (
    <View style={styles.doc}>
      <Text variant='h1'>{doc.title}</Text>
      <View style={[styles.details, {backgroundColor: c.surfaceAlt}]}>
        {doc.details.map((d) => (
          <View key={d.label} style={styles.detail}>
            <Text variant='overline' muted>
              {d.label}
            </Text>
            <Text variant='bodyStrong'>{d.value}</Text>
          </View>
        ))}
      </View>
      {doc.intro ? <Text color={c.textSoft}>{doc.intro}</Text> : null}
      {doc.sections.map((s, i) => (
        <View
          key={s.heading}
          style={styles.section}
          accessibilityRole='summary'>
          <Text variant='h3' accessibilityRole='header'>
            {i + 1}. {s.heading}
          </Text>
          {s.blocks.map((b, j) =>
            'ul' in b ? (
              <View key={j} style={styles.list}>
                {b.ul.map((item, n) => (
                  <View key={n} style={styles.item}>
                    <Text color={c.textSoft}>{'•'}</Text>
                    <Inline text={item} style={styles.flex} />
                  </View>
                ))}
              </View>
            ) : (
              <Inline key={j} text={b.p} />
            ),
          )}
        </View>
      ))}
      {doc.version ? (
        <Text variant='small' muted>
          Terms dated {doc.version}.
        </Text>
      ) : null}
    </View>
  );
}

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

/** **bold** and [label](/path), the Terms' light markup. */
function Inline({text, style}: {text: string; style?: object}) {
  const c = useColors();
  const parts = String(text || '').split(/(\*\*[^*]+\*\*)/g);
  return (
    <Text color={c.textSoft} style={style}>
      {parts.map((part, i) => {
        if (/^\*\*[^*]+\*\*$/.test(part)) {
          return (
            <Text key={i} variant='bodyStrong'>
              {part.slice(2, -2)}
            </Text>
          );
        }
        const out: React.ReactNode[] = [];
        let last = 0;
        for (const m of part.matchAll(LINK)) {
          out.push(part.slice(last, m.index));
          const href = m[2].startsWith('/')
            ? `https://fixitsanantonio.com${m[2]}`
            : m[2];
          out.push(
            <Text
              key={`${i}-${m.index}`}
              color={c.brandInk}
              style={styles.link}
              accessibilityRole='link'
              onPress={() => Linking.openURL(href)}>
              {m[1]}
            </Text>,
          );
          last = (m.index ?? 0) + m[0].length;
        }
        out.push(part.slice(last));
        return <React.Fragment key={i}>{out}</React.Fragment>;
      })}
    </Text>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  body: {paddingVertical: spacing.lg, gap: spacing.xl},
  doc: {gap: spacing.lg},
  details: {
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  detail: {gap: 2},
  section: {gap: spacing.sm},
  list: {gap: spacing.xs},
  item: {flexDirection: 'row', gap: spacing.sm},
  link: {textDecorationLine: 'underline'},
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
  bar: {borderTopWidth: StyleSheet.hairlineWidth},
  barInner: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
});
