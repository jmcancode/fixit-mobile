import React, {useEffect, useState} from 'react';
import {Alert, Pressable, StyleSheet, Switch, View} from 'react-native';
import {usePreventRemove} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import Icon from '@react-native-vector-icons/ionicons';
import {radius, spacing, useColors} from '@/theme';
import {toApiError} from '@/lib/api';
import {toastError, toastSuccess} from '@/lib/toast';
import {useAsync} from '@/hooks/useAsync';
import {completeJob, getJob} from '@/services/tech';
import {LocalPhoto, uploadPhotos} from '@/services/uploads';
import {
  Button,
  Card,
  Input,
  PhotoPicker,
  PhotoStrip,
  Screen,
  Text,
} from '@/components/ui';
import type {Material} from '@/types/models';
import type {TechStackParamList} from '@/navigation/types';

type Props = NativeStackScreenProps<TechStackParamList, 'TechComplete'>;

const PARTS = [
  {key: 'after', label: 'After photos'},
  {key: 'materials', label: 'Parts'},
  {key: 'note', label: 'Note'},
] as const;

const EMPTY_DRAFT = {name: '', spec: '', qty: '1', included: true};

/**
 * Step 3 of the visit: the report the customer receives, one thing per
 * screen. After photos, then parts used, then a short note. The before
 * photos were saved when the visit started, so after photos can be skipped
 * when there are some; without any, the report needs one. Back (header or
 * swipe) goes to the previous part, and leaving with anything added asks
 * first.
 */
export function TechCompleteScreen({navigation, route}: Props) {
  const c = useColors();
  const {jobId, title} = route.params;
  // For the before photos to match angles, and to know if it's paid.
  const job = useAsync(() => getJob(jobId), [jobId]);
  const [part, setPart] = useState(0);
  const [after, setAfter] = useState<LocalPhoto[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [notes, setNotes] = useState('');
  const [stage, setStage] = useState<'idle' | 'uploading' | 'sending' | 'sent'>(
    'idle',
  );
  const busy = stage === 'uploading' || stage === 'sending';
  const dirty =
    after.length > 0 || materials.length > 0 || notes.trim().length > 0;
  const hasBefore =
    (job.data?.beforePhotos.length ?? 0) > 0 ||
    (job.data?.beforeCount ?? 0) > 0;
  const needsAfter = !after.length && !hasBefore;

  usePreventRemove(
    stage !== 'sent' && (busy || part > 0 || dirty),
    ({data}) => {
      if (busy) return;
      if (part > 0) {
        setPart(part - 1);
        return;
      }
      Alert.alert('Leave the report?', 'What you added here isn’t sent yet.', [
        {text: 'Stay', style: 'cancel'},
        {
          text: 'Leave',
          style: 'destructive',
          onPress: () => navigation.dispatch(data.action),
        },
      ]);
    },
  );

  useEffect(() => {
    if (stage === 'sent') navigation.goBack();
  }, [stage, navigation]);

  // A part typed in but not added yet still counts.
  const withDraft = (): Material[] => {
    if (!draft.name.trim()) return materials;
    const qty = Math.max(1, Math.min(999, parseInt(draft.qty, 10) || 1));
    return [
      ...materials,
      {
        name: draft.name.trim(),
        spec: draft.spec.trim() || undefined,
        qty,
        included: draft.included,
      },
    ];
  };

  const addMaterial = () => {
    setMaterials(withDraft());
    setDraft(EMPTY_DRAFT);
  };

  const submit = async () => {
    try {
      setStage('uploading');
      const afterPhotos = await uploadPhotos(after, 'tech');
      setStage('sending');
      await completeJob(jobId, {
        techNotes: notes.trim(),
        materials,
        afterPhotos,
      });
      const paid = job.data?.payment?.status === 'paid';
      toastSuccess(
        'Visit report sent',
        paid
          ? 'This job is paid. You’re all set.'
          : 'Last step: send the invoice from the job.',
      );
      setStage('sent');
    } catch (e) {
      toastError('Couldn’t send the report', toApiError(e).message);
      setStage('idle');
    }
  };

  const back =
    part > 0 ? (
      <Button
        label='Back'
        icon='arrow-back'
        variant='ghost'
        onPress={() => setPart(part - 1)}
        disabled={busy}
      />
    ) : null;

  const progress = (
    <View
      accessible
      accessibilityLabel={`Part ${part + 1} of ${PARTS.length}, ${
        PARTS[part].label
      }`}
      style={styles.progress}>
      {PARTS.map((p, i) => (
        <View key={p.key} style={styles.seg}>
          <View
            style={[
              styles.bar,
              {backgroundColor: i <= part ? c.brand : c.border},
            ]}
          />
          <Text
            variant={i === part ? 'smallStrong' : 'caption'}
            color={i === part ? c.text : c.textMuted}>
            {p.label}
          </Text>
        </View>
      ))}
    </View>
  );

  return (
    <Screen scroll edges={[]} key={part}>
      {progress}
      <Text variant='caption' muted style={styles.job}>
        {title}
      </Text>

      {part === 0 ? (
        <>
          <Text variant='h1'>After photos</Text>
          <Text muted style={styles.lead}>
            The work is done. Shoot the same spots as your before photos.
          </Text>
          {job.data?.beforePhotos.length ? (
            <View style={styles.ref}>
              <Text variant='smallStrong' color={c.textSoft}>
                Your before photos
              </Text>
              <PhotoStrip photos={job.data.beforePhotos} size={72} />
            </View>
          ) : null}
          <PhotoPicker
            photos={after}
            onChange={setAfter}
            max={6}
            label='Take photo'
          />
          <View style={styles.footer}>
            <Button
              label={after.length || !hasBefore ? 'Next' : 'Skip after photos'}
              iconRight='arrow-forward'
              size='lg'
              onPress={() => setPart(1)}
              disabled={needsAfter}
            />
            {needsAfter && job.data ? (
              <Text variant='caption' muted center>
                Take at least one after photo.
              </Text>
            ) : null}
          </View>
        </>
      ) : null}

      {part === 1 ? (
        <>
          <Text variant='h1'>Parts and materials</Text>
          <Text muted style={styles.lead}>
            Anything you used on this job. Nothing? Tap Next.
          </Text>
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
          <View
            style={[
              styles.addBox,
              {borderColor: c.border, backgroundColor: c.surfaceAlt},
            ]}>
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
              label='Add part'
              icon='add'
              variant='secondary'
              size='sm'
              onPress={addMaterial}
              disabled={!draft.name.trim()}
            />
          </View>
          <View style={styles.footer}>
            <Button
              label={
                materials.length || draft.name.trim()
                  ? 'Next'
                  : 'No parts used. Next'
              }
              iconRight='arrow-forward'
              size='lg'
              onPress={() => {
                addMaterial();
                setPart(2);
              }}
            />
            {back}
          </View>
        </>
      ) : null}

      {part === 2 ? (
        <>
          <Text variant='h1'>What you did</Text>
          <Text muted style={styles.lead}>
            One or two lines. The customer reads this.
          </Text>
          <Input
            placeholder='Replaced the cartridge in the kitchen faucet, checked for leaks under the sink.'
            value={notes}
            onChangeText={setNotes}
            multiline
            maxLength={2000}
            autoFocus
          />
          <View style={styles.footer}>
            <Button
              label={
                stage === 'uploading'
                  ? 'Uploading photos…'
                  : stage === 'sending'
                  ? 'Sending…'
                  : 'Send visit report'
              }
              icon='paper-plane-outline'
              size='lg'
              onPress={submit}
              loading={busy}
              disabled={!notes.trim()}
            />
            {!notes.trim() ? (
              <Text variant='caption' muted center>
                Write a short note to send.
              </Text>
            ) : null}
            {back}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  progress: {flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg},
  seg: {flex: 1, gap: spacing.xs},
  bar: {height: 4, borderRadius: 2},
  job: {marginTop: spacing.lg, marginBottom: spacing.xs},
  lead: {marginTop: spacing.xs, marginBottom: spacing.lg},
  ref: {gap: spacing.sm, marginBottom: spacing.lg},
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
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.lg,
  },
  row: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
  qty: {width: 80},
  footer: {gap: spacing.sm, marginTop: spacing.xxl},
});
