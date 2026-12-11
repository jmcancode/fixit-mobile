import React, {useState} from 'react';
import {Pressable, StyleSheet, Switch, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import Icon from '@react-native-vector-icons/ionicons';
import {radius, spacing, useColors} from '@/theme';
import {toApiError} from '@/lib/api';
import {toastError, toastSuccess} from '@/lib/toast';
import {completeJob} from '@/services/tech';
import {LocalPhoto, uploadPhotos} from '@/services/uploads';
import {
  Button,
  Card,
  Input,
  PhotoPicker,
  Screen,
  SectionHeader,
  Text,
} from '@/components/ui';
import type {Material} from '@/types/models';
import type {TechStackParamList} from '@/navigation/types';

type Props = NativeStackScreenProps<TechStackParamList, 'TechComplete'>;

/**
 * The visit report the customer receives: before and after photos, the
 * materials used and what was done. At least one after photo is required.
 */
export function TechCompleteScreen({navigation, route}: Props) {
  const c = useColors();
  const {jobId, title} = route.params;
  const [before, setBefore] = useState<LocalPhoto[]>([]);
  const [after, setAfter] = useState<LocalPhoto[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [draft, setDraft] = useState({
    name: '',
    spec: '',
    qty: '1',
    included: true,
  });
  const [notes, setNotes] = useState('');
  const [stage, setStage] = useState<'idle' | 'uploading' | 'sending'>('idle');

  const addMaterial = () => {
    const qty = Math.max(1, Math.min(999, parseInt(draft.qty, 10) || 1));
    if (!draft.name.trim()) return;
    setMaterials([
      ...materials,
      {
        name: draft.name.trim(),
        spec: draft.spec.trim() || undefined,
        qty,
        included: draft.included,
      },
    ]);
    setDraft({name: '', spec: '', qty: '1', included: true});
  };

  const ready = after.length > 0 && notes.trim().length > 0;

  const submit = async () => {
    try {
      setStage('uploading');
      const beforePhotos = await uploadPhotos(before, 'tech');
      const afterPhotos = await uploadPhotos(after, 'tech');
      setStage('sending');
      await completeJob(jobId, {
        techNotes: notes.trim(),
        materials,
        beforePhotos,
        afterPhotos,
      });
      toastSuccess('Visit report sent', 'The customer can see it now.');
      navigation.popToTop();
    } catch (e) {
      toastError('Couldn’t send the report', toApiError(e).message);
      setStage('idle');
    }
  };

  return (
    <Screen scroll edges={[]}>
      <Text variant='h2' style={styles.title}>
        {title}
      </Text>

      <SectionHeader title='Before' />
      <PhotoPicker
        photos={before}
        onChange={setBefore}
        max={6}
        label='Before photo'
      />

      <SectionHeader title='After (required)' />
      <PhotoPicker
        photos={after}
        onChange={setAfter}
        max={6}
        label='After photo'
      />

      <SectionHeader title='Materials' />
      {materials.length ? (
        <Card style={styles.materials}>
          {materials.map((m, i) => (
            <View key={`${m.name}-${i}`} style={styles.material}>
              <View style={styles.flex}>
                <Text>{m.name}</Text>
                <Text variant='caption' muted>
                  {[m.spec, `×${m.qty}`, m.included ? 'Included' : 'Billed']
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              <Pressable
                hitSlop={10}
                accessibilityRole='button'
                accessibilityLabel={`Remove ${m.name}`}
                onPress={() =>
                  setMaterials(materials.filter((_, j) => j !== i))
                }>
                <Icon name='trash-outline' size={20} color={c.danger} />
              </Pressable>
            </View>
          ))}
        </Card>
      ) : null}
      <View style={[styles.addBox, {borderColor: c.border}]}>
        <Input
          placeholder='Part or material'
          value={draft.name}
          onChangeText={(name) => setDraft({...draft, name})}
        />
        <View style={styles.row}>
          <View style={styles.flex}>
            <Input
              placeholder='Size, model (optional)'
              value={draft.spec}
              onChangeText={(spec) => setDraft({...draft, spec})}
            />
          </View>
          <View style={styles.qty}>
            <Input
              placeholder='Qty'
              value={draft.qty}
              onChangeText={(qty) => setDraft({...draft, qty})}
              keyboardType='number-pad'
              maxLength={3}
            />
          </View>
        </View>
        <View style={styles.row}>
          <Text variant='small' style={styles.flex}>
            Included in the plan
          </Text>
          <Switch
            value={draft.included}
            onValueChange={(included) => setDraft({...draft, included})}
            trackColor={{true: c.brand, false: c.borderStrong}}
            accessibilityLabel='Included in the plan'
          />
        </View>
        <Button
          label='Add material'
          icon='add'
          variant='secondary'
          size='sm'
          onPress={addMaterial}
          disabled={!draft.name.trim()}
        />
      </View>

      <SectionHeader title='What we did' />
      <Input
        placeholder='Replaced the cartridge in the kitchen faucet, checked for leaks under the sink.'
        value={notes}
        onChangeText={setNotes}
        multiline
        maxLength={2000}
      />

      <View style={styles.submit}>
        <Button
          label={
            stage === 'uploading'
              ? 'Uploading photos…'
              : stage === 'sending'
              ? 'Sending…'
              : 'Send visit report'
          }
          onPress={submit}
          loading={stage !== 'idle'}
          disabled={!ready}
        />
        {!ready ? (
          <Text variant='caption' muted center>
            Add at least one after photo and a note.
          </Text>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  title: {marginTop: spacing.lg},
  materials: {marginBottom: spacing.md},
  material: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  addBox: {
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderRadius: radius.lg,
    borderStyle: 'dashed',
  },
  row: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
  qty: {width: 80},
  submit: {gap: spacing.sm, marginTop: spacing.xxl},
});
