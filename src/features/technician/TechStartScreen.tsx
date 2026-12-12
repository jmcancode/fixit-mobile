import React, {useEffect, useState} from 'react';
import {Alert, StyleSheet, View} from 'react-native';
import {usePreventRemove} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import Icon from '@react-native-vector-icons/ionicons';
import {spacing, useColors} from '@/theme';
import {toApiError} from '@/lib/api';
import {toastError, toastSuccess} from '@/lib/toast';
import {startJob} from '@/services/tech';
import {LocalPhoto, uploadPhotos} from '@/services/uploads';
import {Button, Card, PhotoPicker, Screen, Text} from '@/components/ui';
import type {TechStackParamList} from '@/navigation/types';

type Props = NativeStackScreenProps<TechStackParamList, 'TechStart'>;

const TIPS = [
  {
    icon: 'hand-left-outline',
    text: 'Don’t touch anything until these are saved.',
  },
  {icon: 'scan-outline', text: 'Get the whole area first.'},
  {icon: 'search-outline', text: 'Then close-ups of the problem.'},
];

/**
 * Step 2 of the visit: before photos, saved to the job the moment they're
 * taken, so they're in before the work starts. The visit report later only
 * asks for after photos.
 */
export function TechStartScreen({navigation, route}: Props) {
  const c = useColors();
  const {jobId, title} = route.params;
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [stage, setStage] = useState<'idle' | 'uploading' | 'saving' | 'saved'>(
    'idle',
  );
  const busy = stage === 'uploading' || stage === 'saving';

  // Leaving with photos that aren't saved loses them: ask first.
  usePreventRemove(
    busy || (photos.length > 0 && stage !== 'saved'),
    ({data}) => {
      if (busy) return;
      Alert.alert(
        'Leave without saving?',
        'These before photos aren’t saved yet.',
        [
          {text: 'Stay', style: 'cancel'},
          {
            text: 'Leave',
            style: 'destructive',
            onPress: () => navigation.dispatch(data.action),
          },
        ],
      );
    },
  );

  useEffect(() => {
    if (stage === 'saved') navigation.goBack();
  }, [stage, navigation]);

  const save = async () => {
    try {
      setStage('uploading');
      const paths = await uploadPhotos(photos, 'tech');
      setStage('saving');
      await startJob(jobId, paths);
      toastSuccess(
        'Before photos saved',
        'Do the work, then tap The job is complete.',
      );
      setStage('saved');
    } catch (e) {
      toastError('Couldn’t save the photos', toApiError(e).message);
      setStage('idle');
    }
  };

  return (
    <Screen scroll edges={[]}>
      <View style={styles.head}>
        <Text variant='h1'>Before photos</Text>
        <Text muted>{title}</Text>
      </View>

      <Card style={styles.tips}>
        {TIPS.map((t) => (
          <View key={t.icon} style={styles.tip}>
            <Icon name={t.icon as never} size={20} color={c.brandInk} />
            <Text style={styles.flex}>{t.text}</Text>
          </View>
        ))}
      </Card>

      <PhotoPicker
        photos={photos}
        onChange={setPhotos}
        max={6}
        label='Take photo'
      />

      <View style={styles.submit}>
        <Button
          label={
            stage === 'uploading'
              ? 'Uploading photos…'
              : stage === 'saving'
              ? 'Saving…'
              : 'Save before photos'
          }
          icon='checkmark'
          size='lg'
          onPress={save}
          loading={busy}
          disabled={!photos.length}
        />
        <Text variant='caption' muted center>
          {photos.length
            ? 'Saving starts the visit. Then do the work.'
            : 'Take at least one photo.'}
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  head: {gap: spacing.xs, marginTop: spacing.lg, marginBottom: spacing.lg},
  tips: {gap: spacing.md, marginBottom: spacing.xl},
  tip: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
  submit: {gap: spacing.sm, marginTop: spacing.xxl},
});
