import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Gesture, GestureDetector} from 'react-native-gesture-handler';
import Svg from 'react-native-svg';
import {radius, spacing, TAP, useColors} from '@/theme';
import {haptic} from '@/lib/haptics';
import {BOX, FONT, INKS, hasEnoughInk} from '@/lib/signature';
import {Input, Segmented, Text} from '@/components/ui';
import type {Ink, Signature} from '@/types/models';
import {Strokes, TypedName} from './SignatureView';

/**
 * Sign by drawing with a finger or stylus, or by typing a name, in black or
 * blue ink, like a pen. The drawing is kept as points in a 600 by 200 box
 * (lib/signature.ts), the same as the sites, so it looks the same everywhere
 * and the server can check it.
 *
 * In a scrolling screen, pass the gesture-handler ScrollView's ref as
 * blocksScroll so a stroke down the box draws instead of scrolling.
 */

const MIN_STEP = 1.5; // box units between kept points

type Method = Signature['method'];

export function SignaturePad({
  onChange,
  typedName = '',
  blocksScroll,
}: {
  onChange: (sig: Signature | null) => void;
  typedName?: string;
  /** A gesture-handler ScrollView around the pad: it waits while someone draws. */
  blocksScroll?: React.RefObject<unknown>;
}) {
  const c = useColors();
  const [method, setMethod] = useState<Method>('draw');
  const [ink, setInk] = useState<Ink>('black');
  const [strokes, setStrokesState] = useState<{p: number[]}[]>([]);
  const [text, setText] = useState(typedName);
  const strokesRef = useRef(strokes);
  const width = useRef(1);
  const typedTouched = useRef(false);

  useEffect(() => {
    if (!typedTouched.current) setText(typedName);
  }, [typedName]);

  const emit = useCallback(
    (next: {
      method?: Method;
      ink?: Ink;
      strokes?: {p: number[]}[];
      text?: string;
    }) => {
      const m = next.method ?? method;
      const k = next.ink ?? ink;
      onChange(
        m === 'type'
          ? {
              method: 'type',
              ink: k,
              text: (next.text ?? text).trim(),
              font: FONT,
            }
          : {
              method: 'draw',
              ink: k,
              strokes: next.strokes ?? strokesRef.current,
            },
      );
    },
    [method, ink, text, onChange],
  );

  // The parent hears about the typed name as it changes from outside.
  useEffect(() => {
    if (method === 'type' && !typedTouched.current) emit({text: typedName});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typedName]);

  const setStrokes = (next: {p: number[]}[]) => {
    strokesRef.current = next;
    setStrokesState(next);
  };

  // Touch point in the box's units.
  const toBox = (x: number, y: number): [number, number] => {
    const scale = BOX.width / width.current;
    const bx = Math.min(Math.max(x * scale, 0), BOX.width);
    const by = Math.min(Math.max(y * scale, 0), BOX.height);
    return [Math.round(bx * 10) / 10, Math.round(by * 10) / 10];
  };

  const begin = (x: number, y: number) => {
    const [bx, by] = toBox(x, y);
    setStrokes([...strokesRef.current, {p: [bx, by]}]);
  };
  const extend = (x: number, y: number) => {
    const all = strokesRef.current;
    const cur = all[all.length - 1];
    if (!cur) return;
    const [bx, by] = toBox(x, y);
    const lx = cur.p[cur.p.length - 2];
    const ly = cur.p[cur.p.length - 1];
    if (Math.hypot(bx - lx, by - ly) < MIN_STEP) return;
    setStrokes([...all.slice(0, -1), {p: [...cur.p, bx, by]}]);
  };
  const end = () => emit({strokes: strokesRef.current});

  let pan = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .maxPointers(1)
    .shouldCancelWhenOutside(false)
    .onBegin((e) => begin(e.x, e.y))
    .onUpdate((e) => extend(e.x, e.y))
    .onFinalize(() => end());
  if (blocksScroll) {
    pan = pan.blocksExternalGesture(
      blocksScroll as Parameters<typeof pan.blocksExternalGesture>[0],
    );
  }

  const clear = () => {
    haptic('selection');
    setStrokes([]);
    emit({strokes: []});
  };

  const typed = method === 'type';
  const ready = typed ? text.trim().length >= 2 : hasEnoughInk(strokes);
  const color = INKS[ink];

  return (
    <View style={styles.wrap}>
      <View style={styles.bar}>
        <Segmented<Method>
          value={method}
          accessibilityLabel='How to sign'
          onChange={(m) => {
            setMethod(m);
            emit({method: m});
          }}
          options={[
            {value: 'draw', label: 'Draw'},
            {value: 'type', label: 'Type'},
          ]}
        />
        <View
          style={[styles.inks, {backgroundColor: c.segment}]}
          accessibilityRole='radiogroup'
          accessibilityLabel='Ink'>
          {(Object.keys(INKS) as Ink[]).map((k) => {
            const on = k === ink;
            return (
              <Pressable
                key={k}
                accessibilityRole='radio'
                accessibilityState={{selected: on}}
                accessibilityLabel={k === 'black' ? 'Black ink' : 'Blue ink'}
                hitSlop={6}
                onPress={() => {
                  haptic('selection');
                  setInk(k);
                  emit({ink: k});
                }}
                style={[styles.ink, on && {backgroundColor: c.surface}]}>
                <View style={[styles.swatch, {backgroundColor: INKS[k]}]} />
                <Text variant='smallStrong' color={on ? c.text : c.textMuted}>
                  {k === 'black' ? 'Black' : 'Blue'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {typed ? (
        <>
          <Input
            label='Type your name'
            value={text}
            autoComplete='name'
            textContentType='name'
            autoCapitalize='words'
            maxLength={60}
            onChangeText={(v) => {
              typedTouched.current = true;
              setText(v);
              emit({text: v});
            }}
          />
          <View
            style={styles.paper}
            accessibilityElementsHidden
            importantForAccessibility='no-hide-descendants'>
            <Svg
              width='100%'
              height='100%'
              viewBox={`0 0 ${BOX.width} ${BOX.height}`}>
              {text.trim() ? (
                <TypedName text={text.trim()} color={color} />
              ) : null}
            </Svg>
            <View style={styles.line} />
          </View>
        </>
      ) : (
        <GestureDetector gesture={pan}>
          <View
            style={styles.paper}
            onLayout={(e) => {
              width.current = e.nativeEvent.layout.width || 1;
            }}
            accessible
            accessibilityLabel={
              strokes.length
                ? 'Your drawn signature'
                : 'Signature box. Draw your signature with your finger, or choose Type.'
            }>
            <Svg
              width='100%'
              height='100%'
              viewBox={`0 0 ${BOX.width} ${BOX.height}`}>
              <Strokes strokes={strokes} color={color} />
            </Svg>
            <View style={styles.line} pointerEvents='none' />
            {!strokes.length ? (
              <Text
                variant='small'
                color='rgba(20,23,28,0.45)'
                style={styles.placeholder}>
                Sign here
              </Text>
            ) : null}
          </View>
        </GestureDetector>
      )}

      <View style={styles.foot}>
        <Text variant='small' muted style={styles.flex}>
          {typed
            ? 'Your name, set as a signature.'
            : strokes.length && !ready
            ? 'Keep going: sign your full signature.'
            : 'Sign with your finger or a stylus.'}
        </Text>
        {!typed && strokes.length ? (
          <Pressable
            accessibilityRole='button'
            onPress={clear}
            hitSlop={8}
            style={[styles.clear, {borderColor: c.borderStrong}]}>
            <Text variant='smallStrong'>Clear</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {gap: spacing.md},
  flex: {flex: 1},
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  inks: {flexDirection: 'row', borderRadius: radius.pill, padding: 3},
  ink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
  },
  swatch: {width: 12, height: 12, borderRadius: 6},
  // Paper in light and dark, so the ink reads like it does on a page.
  paper: {
    width: '100%',
    aspectRatio: BOX.width / BOX.height,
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
  placeholder: {position: 'absolute', left: '7%', bottom: '27%'},
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: TAP - 8,
  },
  clear: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
});
