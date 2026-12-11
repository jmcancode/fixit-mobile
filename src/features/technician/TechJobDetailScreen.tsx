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
import {getJob, markOnTheWay} from '@/services/tech';
import {
  Button,
  Card,
  DetailSkeleton,
  EmptyState,
  PhotoStrip,
  Screen,
  SectionHeader,
  StatusPill,
  Text,
} from '@/components/ui';
import type {TechStackParamList} from '@/navigation/types';

type Props = NativeStackScreenProps<TechStackParamList, 'TechJobDetail'>;

const mapsUrl = (address: string) =>
  Platform.OS === 'ios'
    ? `http://maps.apple.com/?daddr=${encodeURIComponent(address)}`
    : `geo:0,0?q=${encodeURIComponent(address)}`;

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
  useRefreshOnFocus(revalidate);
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
      toastSuccess('Marked on the way');
    } catch (e) {
      toastError('Couldn’t update the job', toApiError(e).message);
    } finally {
      setBusy(false);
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

      {cust ? (
        <Card>
          <Text variant='h3'>{cust.name ?? 'Customer'}</Text>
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

      <View style={styles.actions}>
        {job.status === 'scheduled' ? (
          <Button
            label='I’m on my way'
            icon='car-outline'
            onPress={onTheWay}
            loading={busy}
          />
        ) : null}
        {job.status === 'scheduled' || job.status === 'on_the_way' ? (
          <Button
            label='Write visit report'
            icon='clipboard-outline'
            variant={job.status === 'on_the_way' ? 'primary' : 'secondary'}
            onPress={() =>
              navigation.navigate('TechComplete', {
                jobId: job.id,
                title: job.title,
              })
            }
          />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: {gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.lg},
  line: {marginTop: spacing.xs},
  access: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: 12,
    gap: 2,
  },
  contact: {flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md},
  actions: {gap: spacing.sm, marginTop: spacing.xxl},
});
