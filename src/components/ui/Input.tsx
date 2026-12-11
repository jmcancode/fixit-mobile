import React, {forwardRef} from 'react';
import {StyleSheet, TextInput, TextInputProps, View} from 'react-native';
import {radius, spacing, TAP, typography, useColors} from '@/theme';
import {Text} from './Text';

interface InputProps extends TextInputProps {
  label?: string;
  hint?: string;
  error?: string | null;
}

export const Input = forwardRef<TextInput, InputProps>(function Input(
  {label, hint, error, style, multiline, ...rest},
  ref,
) {
  const c = useColors();
  return (
    <View style={styles.wrap}>
      {label ? (
        <Text variant='smallStrong' style={styles.label}>
          {label}
        </Text>
      ) : null}
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        placeholderTextColor={c.textMuted}
        multiline={multiline}
        style={[
          styles.input,
          typography.body,
          {
            color: c.text,
            backgroundColor: c.surfaceAlt,
            borderColor: error ? c.danger : c.border,
          },
          multiline && styles.multiline,
          style,
        ]}
        {...rest}
      />
      {error ? (
        <Text variant='caption' color={c.danger} style={styles.under}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant='caption' muted style={styles.under}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {gap: spacing.xs},
  label: {marginBottom: 2},
  input: {
    minHeight: TAP,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  multiline: {minHeight: 104, textAlignVertical: 'top'},
  under: {marginTop: 2},
});
