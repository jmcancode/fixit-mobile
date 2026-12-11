import React from 'react';
import Svg, {G, Path, Text as SvgText} from 'react-native-svg';
import {BOX, FONT_FAMILY, INKS, strokePath, typedSize} from '@/lib/signature';
import type {Signature} from '@/types/models';

/** Drawn strokes in one color, for the pad and the view. */
export function Strokes({
  strokes,
  color,
}: {
  strokes: {p: number[]}[];
  color: string;
}) {
  return (
    <G
      fill='none'
      stroke={color}
      strokeWidth={3.2}
      strokeLinecap='round'
      strokeLinejoin='round'>
      {strokes.map((s, i) => (
        <Path key={i} d={strokePath(s.p)} />
      ))}
    </G>
  );
}

/** The typed name in the signature script, centered on the line. */
export function TypedName({text, color}: {text: string; color: string}) {
  return (
    <SvgText
      x={BOX.width / 2}
      y={BOX.height * 0.64}
      textAnchor='middle'
      fill={color}
      fontFamily={FONT_FAMILY}
      fontSize={typedSize(text)}>
      {text}
    </SvgText>
  );
}

/** A signature, drawn or typed, filling its box at the 3:1 shape it was made in. */
export function SignatureView({signature}: {signature: Signature}) {
  const color = INKS[signature.ink] ?? INKS.black;
  return (
    <Svg
      width='100%'
      height='100%'
      viewBox={`0 0 ${BOX.width} ${BOX.height}`}
      accessible
      accessibilityLabel={
        signature.method === 'type'
          ? `Signature: ${signature.text}`
          : 'Signature'
      }>
      {signature.method === 'type' ? (
        <TypedName text={signature.text} color={color} />
      ) : (
        <Strokes strokes={signature.strokes} color={color} />
      )}
    </Svg>
  );
}
