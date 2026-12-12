import React, {useState} from 'react';
import {
  Linking,
  Platform,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {spacing, useColors} from '@/theme';
import {toApiError} from '@/lib/api';
import {formatDateTime, telHref, TIME_WINDOW_LABEL} from '@/lib/format';
import {toastError, toastSuccess} from '@/lib/toast';
import {useAsync} from '@/hooks/useAsync';
import {useRefreshOnFocus} from '@/hooks/useRefreshOnFocus';
import {getJob, getJobDocuments, markOnTheWay} from '@/services/tech';
import {DocumentRows} from '@/features/shared/JobDocuments';
import {
  Button,
  Card,
  DetailSkeleton,
  EmptyState,
  MemberBadge,
  PhotoStrip,
  Screen,
  SectionHeader,
  StatusPill,
  Text,
} from '@/components/ui';
import type {TechStackParamList} from '@/navigation/types';
import {readyToStart, visitSteps, type VisitStep} from './visitSteps';
import {PaidBanner, VisitStepsCard} from './VisitStepsCard';

type Props = NativeStackScreenProps<TechStackParamList, 'TechJobDetail'>;

const mapsUrl = (address: string) =>
  Platform.OS === 'ios'
    ? `http://maps.apple.com/?daddr=${encodeURIComponent(address)}`
    : `geo:0,0?q=${encodeURIComponent(address)}`;

/**
 * One job. The visit steps sit at the top with one button, always on the step
 * to do now: I'm on the way, I've arrived, The job is complete, then Send the
 * invoice. A paid job that hasn't started says so first, so the before photos
 * happen before the work.
 */
export function TechJobDetailScreen({navigation, route}: Props) {
  const c = useColors();
  const {jobId} = route.params;
  const {
    data: job,
    loading,
    refreshing,
    error,
    refresh,
    revalidate,
    setData,
  } = useAsync(() => getJob(jobId), [jobId]);
  // What's been quoted or invoiced on this job; reloads on coming back from
  // sending one.
  const docs = useAsync(() => getJobDocuments(jobId), [jobId]);
  useRefreshOnFocus(revalidate);
  useRefreshOnFocus(docs.revalidate);
  const [busy, setBusy] = useState(false);

  if (loading && !job) {
    return (
      <Screen scroll edges={[]}>
        <DetailSkeleton />
      </Screen>
    );
  }
  if (!job) {
    return (
      <Screen edges={[]}>
        <EmptyState
          icon='cloud-offline-outline'
          title='Couldn’t load this job'
          message={error ?? undefined}
          actionLabel='Try again'
          onAction={refresh}
        />
      </Screen>
    );
  }

  const onTheWay = async () => {
    setBusy(true);
    try {
      const updated = await markOnTheWay(job.id);
      setData({...job, status: updated.status});
      toastSuccess(
        'Marked on the way',
        'Tap I’ve arrived when you get there.',
      );
    } catch (e) {
      toastError('Couldn’t update the job', toApiError(e).message);
    } finally {
      setBusy(false);
    }
  };

  const params = {jobId: job.id, title: job.title};
  const goStart = () => navigation.navigate('TechStart', params);
  const goFinish = () => navigation.navigate('TechComplete', params);
  const goDocument = (kind: 'quote' | 'invoice') =>
    navigation.navigate('TechDocument', {...params, kind});

  const action = (s: VisitStep) => {
    switch (s.key) {
      case 'leave':
        return (
          <>
            <Button
              label='I’m on the way'
              icon='car-outline'
              size='lg'
              onPress={onTheWay}
              loading={busy}
            />
            <Button
              label='I’m already here'
              variant='ghost'
              size='sm'
              onPress={goStart}
              disabled={busy}
            />
          </>
        );
      case 'before':
        return (
          <Button
            label='I’ve arrived'
            icon='location-outline'
            size='lg'
            onPress={goStart}
          />
        );
      case 'work':
        return (
          <Button
            label='The job is complete'
            icon='checkmark-done-outline'
            size='lg'
            onPress={goFinish}
          />
        );
      case 'invoice':
        return (
          <Button
            label='Send the invoice'
            icon='card-outline'
            onPress={() => goDocument('invoice')}
          />
        );
    }
  };

  const cust = job.customer;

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
        <StatusPill status={job.status} />
        <Text variant='h1'>{job.title}</Text>
        <Text muted>
          {[job.categoryName, job.room].filter(Boolean).join(' · ')} ·{' '}
          {job.scheduledStart
            ? formatDateTime(job.scheduledStart)
            : TIME_WINDOW_LABEL[job.timeWindow]}
        </Text>
      </View>

      {readyToStart(job) ? <PaidBanner /> : null}
      <VisitStepsCard steps={visitSteps(job)} renderAction={action} />

      {job.beforePhotos.length ? (
        <>
          <SectionHeader title='Before photos' />
          <PhotoStrip photos={job.beforePhotos} size={88} />
        </>
      ) : null}
      {job.afterPhotos.length ? (
        <>
          <SectionHeader title='After photos' />
          <PhotoStrip photos={job.afterPhotos} size={88} />
        </>
      ) : null}

      {cust ? (
        <>
          <SectionHeader title='Customer' />
          <Card>
            <Text variant='h3'>{cust.name ?? 'Customer'}</Text>
            {cust.member ? (
              <View style={styles.member}>
                <MemberBadge member={cust.member} />
                <Text variant='small' color={c.textSoft}>
                  Priority customer. Give them the VIP treatment.
                </Text>
              </View>
            ) : null}
            {cust.address ? (
              <Text color={c.textSoft} style={styles.line}>
                {cust.address}
              </Text>
            ) : null}
            {cust.accessNotes ? (
              <View style={[styles.access, {backgroundColor: c.warningBg}]}>
                <Text variant='smallStrong' color={c.warning}>
                  Access
                </Text>
                <Text variant='small' color={c.textSoft}>
                  {cust.accessNotes}
                </Text>
              </View>
            ) : null}
            <View style={styles.contact}>
              {cust.phone ? (
                <Button
                  label='Call'
                  icon='call-outline'
                  variant='secondary'
                  size='sm'
                  fullWidth={false}
                  onPress={() => Linking.openURL(telHref(cust.phone as string))}
                />
              ) : null}
              {cust.address ? (
                <Button
                  label='Directions'
                  icon='navigate-outline'
                  variant='secondary'
                  size='sm'
                  fullWidth={false}
                  onPress={() => Linking.openURL(mapsUrl(cust.address))}
                />
              ) : null}
            </View>
          </Card>
        </>
      ) : null}

      {job.notes ? (
        <>
          <SectionHeader title='Customer notes' />
          <Text color={c.textSoft}>{job.notes}</Text>
        </>
      ) : null}
      {cust?.details ? (
        <>
          <SectionHeader title='About the home' />
          <Text color={c.textSoft}>{cust.details}</Text>
        </>
      ) : null}
      {job.customerPhotos.length ? (
        <>
          <SectionHeader title='Customer photos' />
          <PhotoStrip photos={job.customerPhotos} />
        </>
      ) : null}

      <SectionHeader title='Quote and invoice' />
      {docs.data ? (
        <DocumentRows quotes={docs.data.quotes} invoices={docs.data.invoices} />
      ) : null}
      <View style={styles.docActions}>
        <Button
          label='Send a quote'
          icon='document-text-outline'
          variant='secondary'
          size='sm'
          fullWidth={false}
          onPress={() => goDocument('quote')}
        />
        <Button
          label='Send an invoice'
          icon='card-outline'
          variant='secondary'
          size='sm'
          fullWidth={false}
          onPress={() => goDocument('invoice')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  docActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
    marginBottom: spacing.xxl,
  },
  head: {gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.lg},
  line: {marginTop: spacing.xs},
  member: {gap: spacing.xs, marginTop: spacing.sm},
  access: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: 12,
    gap: 2,
  },
  contact: {flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md},
});
