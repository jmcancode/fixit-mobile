import React, {useMemo, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import Icon from '@react-native-vector-icons/ionicons';
import {radius, spacing, TAP, useColors} from '@/theme';
import {toApiError} from '@/lib/api';
import {toastError, toastSuccess} from '@/lib/toast';
import {haptic} from '@/lib/haptics';
import {useContent} from '@/providers/ContentProvider';
import {createRequest} from '@/services/requests';
import {LocalPhoto, uploadPhotos} from '@/services/uploads';
import {
  Button,
  Chip,
  Input,
  PhotoPicker,
  Screen,
  SectionHeader,
  Segmented,
  Text,
} from '@/components/ui';
import type {TimeWindow} from '@/types/models';
import type {CustomerStackParamList} from '@/navigation/types';

type Props = NativeStackScreenProps<CustomerStackParamList, 'NewRequest'>;

const WINDOWS: {value: TimeWindow; label: string}[] = [
  {value: 'mornings', label: 'Mornings'},
  {value: 'afternoons', label: 'Afternoons'},
  {value: 'any', label: 'Any time'},
];

export function NewRequestScreen({navigation, route}: Props) {
  const c = useColors();
  const {checklist} = useContent();
  const [categoryId, setCategoryId] = useState(
    route.params?.categoryId ?? checklist.categories[0]?.id,
  );
  const [itemId, setItemId] = useState<string | undefined>(
    route.params?.itemId,
  );
  const [room, setRoom] = useState('');
  const [notes, setNotes] = useState('');
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('any');
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [stage, setStage] = useState<'idle' | 'uploading' | 'sending'>('idle');

  const category = useMemo(
    () => checklist.categories.find((cat) => cat.id === categoryId),
    [checklist, categoryId],
  );

  const submit = async () => {
    if (!category || !itemId) return;
    try {
      setStage(photos.length ? 'uploading' : 'sending');
      const photoPaths = await uploadPhotos(photos, 'request');
      setStage('sending');
      const created = await createRequest({
        categoryId: category.id,
        itemId,
        room: room.trim() || undefined,
        notes: notes.trim() || undefined,
        timeWindow,
        photoPaths,
      });
      toastSuccess('Request sent', 'We’ll confirm a visit time with you.');
      navigation.replace('RequestDetail', {requestId: created.id});
    } catch (e) {
      toastError('Couldn’t send your request', toApiError(e).message);
      setStage('idle');
    }
  };

  const busy = stage !== 'idle';

  return (
    <Screen scroll edges={[]}>
      <SectionHeader title='What needs fixing' />
      <View style={styles.chips}>
        {checklist.categories.map((cat) => (
          <Chip
            key={cat.id}
            label={cat.name}
            selected={cat.id === categoryId}
            onPress={() => {
              setCategoryId(cat.id);
              setItemId(undefined);
            }}
          />
        ))}
      </View>
      <View style={styles.items} accessibilityRole='radiogroup'>
        {category?.items.map((item) => {
          const on = item.id === itemId;
          return (
            <Pressable
              key={item.id}
              accessibilityRole='radio'
              accessibilityState={{selected: on}}
              onPress={() => {
                haptic('selection');
                setItemId(item.id);
              }}
              style={[
                styles.item,
                {
                  backgroundColor: c.surfaceAlt,
                  borderColor: on ? c.check : c.border,
                },
              ]}>
              <Icon
                name={on ? 'radio-button-on' : 'radio-button-off'}
                size={22}
                color={on ? c.check : c.borderStrong}
              />
              <Text style={styles.flex}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <SectionHeader title='Details' />
      <View style={styles.form}>
        <Input
          label='Room'
          placeholder='Kitchen, hall bath, back porch…'
          value={room}
          onChangeText={setRoom}
          maxLength={60}
        />
        <Input
          label='Notes for the crew'
          placeholder='What’s happening, when it started, anything we should know'
          value={notes}
          onChangeText={setNotes}
          multiline
          maxLength={1000}
        />
        <Text variant='smallStrong'>Best time for a visit</Text>
        <Segmented
          value={timeWindow}
          options={WINDOWS}
          onChange={setTimeWindow}
        />
      </View>

      <SectionHeader title='Photos' />
      <Text variant='small' muted style={styles.hint}>
        A couple of photos help the crew bring the right part the first time.
      </Text>
      <PhotoPicker photos={photos} onChange={setPhotos} />

      <View style={styles.submit}>
        <Button
          label={
            stage === 'uploading'
              ? 'Uploading photos…'
              : stage === 'sending'
              ? 'Sending…'
              : 'Send request'
          }
          onPress={submit}
          loading={busy}
          disabled={!itemId}
        />
        {!itemId ? (
          <Text variant='caption' muted center>
            Pick what needs fixing to continue.
          </Text>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  items: {gap: spacing.sm},
  item: {
    minHeight: TAP + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  form: {gap: spacing.md},
  hint: {marginBottom: spacing.md},
  submit: {gap: spacing.sm, marginTop: spacing.xxl},
});
