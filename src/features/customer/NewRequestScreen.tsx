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

// "Something else": a fix in the member's own words. As the item it sits
// under the chosen category; as the chip too, it fits no category. Matches
// CUSTOM_PICK in fixit-server (utils/requestPick.js).
const CUSTOM = 'custom';
const CUSTOM_LABEL = 'Something else';

const WINDOWS: {value: TimeWindow; label: string}[] = [
  {value: 'mornings', label: 'Mornings'},
  {value: 'afternoons', label: 'Afternoons'},
  {value: 'any', label: 'Any time'},
];

export function NewRequestScreen({navigation, route}: Props) {
  const {checklist} = useContent();
  const [categoryId, setCategoryId] = useState(
    route.params?.categoryId ?? checklist.categories[0]?.id ?? CUSTOM,
  );
  const [itemId, setItemId] = useState<string | undefined>(
    route.params?.itemId,
  );
  // Kept while they switch categories, so their words aren't lost.
  const [title, setTitle] = useState('');
  const [room, setRoom] = useState('');
  const [notes, setNotes] = useState('');
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('any');
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [stage, setStage] = useState<'idle' | 'uploading' | 'sending'>('idle');

  const category = useMemo(
    () => checklist.categories.find((cat) => cat.id === categoryId),
    [checklist, categoryId],
  );
  const items = useMemo(
    () => (category?.items ?? []).filter((item) => item.id !== CUSTOM),
    [category],
  );

  const onItsOwn = categoryId === CUSTOM;
  const pick = onItsOwn ? CUSTOM : itemId;
  const custom = pick === CUSTOM;
  const words = title.trim();
  const ready = Boolean(pick) && (!custom || words.length > 0);

  const chooseCategory = (id: string) => {
    setCategoryId(id);
    setItemId(undefined);
  };

  const submit = async () => {
    if (!ready || !pick || (!onItsOwn && !category)) return;
    try {
      setStage(photos.length ? 'uploading' : 'sending');
      const photoPaths = await uploadPhotos(photos, 'request');
      setStage('sending');
      const created = await createRequest({
        categoryId: onItsOwn ? CUSTOM : category!.id,
        itemId: pick,
        title: custom ? words : undefined,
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

  const describe = (
    <View style={styles.describe}>
      <Input
        label='Describe it in a few words'
        placeholder='Ceiling fan wobbles, gate won’t latch…'
        value={title}
        onChangeText={setTitle}
        maxLength={120}
        autoFocus
        autoCapitalize='sentences'
        returnKeyType='done'
        submitBehavior='blurAndSubmit'
      />
    </View>
  );

  return (
    <Screen scroll edges={[]}>
      <SectionHeader title='What needs fixing' />
      <View style={styles.chips}>
        {checklist.categories.map((cat) => (
          <Chip
            key={cat.id}
            label={cat.name}
            selected={cat.id === categoryId}
            onPress={() => chooseCategory(cat.id)}
          />
        ))}
        <Chip
          label={CUSTOM_LABEL}
          selected={onItsOwn}
          onPress={() => chooseCategory(CUSTOM)}
        />
      </View>

      {onItsOwn ? (
        describe
      ) : (
        <>
          <View style={styles.items} accessibilityRole='radiogroup'>
            {items.map((item) => (
              <Option
                key={item.id}
                label={item.label}
                selected={item.id === itemId}
                onPress={() => setItemId(item.id)}
              />
            ))}
            <Option
              label={CUSTOM_LABEL}
              selected={custom}
              onPress={() => setItemId(CUSTOM)}
            />
          </View>
          {custom ? describe : null}
        </>
      )}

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
          disabled={!ready}
        />
        {!ready ? (
          <Text variant='caption' muted center>
            {custom
              ? 'Describe what needs fixing to continue.'
              : 'Pick what needs fixing to continue.'}
          </Text>
        ) : null}
      </View>
    </Screen>
  );
}

function Option({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole='radio'
      accessibilityState={{selected}}
      onPress={() => {
        haptic('selection');
        onPress();
      }}
      style={[
        styles.item,
        {
          backgroundColor: c.surfaceAlt,
          borderColor: selected ? c.check : c.border,
        },
      ]}>
      <Icon
        name={selected ? 'radio-button-on' : 'radio-button-off'}
        size={22}
        color={selected ? c.check : c.borderStrong}
      />
      <Text style={styles.flex}>{label}</Text>
    </Pressable>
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
  describe: {marginTop: spacing.md},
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
