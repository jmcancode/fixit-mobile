import React from 'react';
import {Linking, RefreshControl, StyleSheet, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {spacing, useColors} from '@/theme';
import {formatDate, telHref} from '@/lib/format';
import {useAsync} from '@/hooks/useAsync';
import {useRefreshOnFocus} from '@/hooks/useRefreshOnFocus';
import {getMyProject} from '@/services/projects';
import {useContent} from '@/providers/ContentProvider';
import {Fact} from '@/features/shared/Fact';
import {
  Button,
  Card,
  DetailSkeleton,
  EmptyState,
  ProjectStatusPill,
  Screen,
  SectionHeader,
  Text,
} from '@/components/ui';
import type {MyProject} from '@/types/models';
import type {CustomerStackParamList} from '@/navigation/types';
import {RequestDocuments} from './RequestDocuments';

type Props = NativeStackScreenProps<CustomerStackParamList, 'Project'>;

const DONE = ['completed', 'cancelled'];

// What the visit line says before a crew is booked.
function visitLine(p: MyProject): string {
  if (p.visit?.when) return p.visit.when;
  if (p.status === 'new') return 'We’ll reach out to set a time';
  if (p.status === 'in_review') return 'We’re looking it over';
  return 'We’ll confirm a time';
}

/**
 * An XTM Construction project: where it stands, the crew visit, and the
 * quote and invoice to approve or pay, all here instead of on the website.
 */
export function ProjectScreen({route}: Props) {
  const c = useColors();
  const {config} = useContent();
  const {projectId} = route.params;
  const {
    data: p,
    loading,
    refreshing,
    error,
    refresh,
    revalidate,
  } = useAsync(() => getMyProject(projectId), [projectId]);
  useRefreshOnFocus(revalidate);

  if (loading && !p) {
    return (
      <Screen scroll edges={[]}>
        <DetailSkeleton />
      </Screen>
    );
  }
  if (!p) {
    return (
      <Screen edges={[]}>
        <EmptyState
          icon='cloud-offline-outline'
          title='Couldn’t load this project'
          message={error ?? undefined}
          actionLabel='Try again'
          onAction={refresh}
        />
      </Screen>
    );
  }

  const title = p.title || p.serviceType || 'Your project';
  const onTheWay = p.visit?.status === 'on_the_way';
  const done = DONE.includes(p.status);
  const facts: {icon: string; label: string; value: string}[] = [];
  if (!done || p.visit) {
    facts.push({icon: 'calendar-outline', label: 'Visit', value: visitLine(p)});
  }
  if (p.visit?.techName) {
    facts.push({
      icon: 'person-outline',
      label: 'Crew',
      value: p.visit.techName,
    });
  }
  if (p.address) {
    facts.push({icon: 'location-outline', label: 'Where', value: p.address});
  }
  if (p.targetDate) {
    facts.push({
      icon: 'flag-outline',
      label: 'Target',
      value: formatDate(p.targetDate) || p.targetDate,
    });
  }
  facts.push({
    icon: 'time-outline',
    label: 'Sent',
    value: formatDate(p.createdAt),
  });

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
        <ProjectStatusPill status={p.status} onTheWay={onTheWay} />
        <Text variant='h1'>{title}</Text>
        <Text muted>
          {['XTM Construction', p.title ? p.serviceType : null]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>

      <Card>
        {facts.map((f, i) => (
          <Fact key={f.label} {...f} last={i === facts.length - 1} />
        ))}
      </Card>

      {p.project ? (
        <>
          <SectionHeader title='About the project' />
          <Text color={c.textSoft}>{p.project}</Text>
        </>
      ) : null}

      <RequestDocuments source='xtm' requestId={p.id} />

      <View style={styles.footer}>
        <Button
          label={`Call ${config.support.phone}`}
          variant='secondary'
          icon='call-outline'
          onPress={() => Linking.openURL(telHref(config.support.phone))}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: {gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.lg},
  footer: {marginTop: spacing.xl, marginBottom: spacing.lg},
});
