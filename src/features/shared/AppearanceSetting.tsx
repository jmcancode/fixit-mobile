import React from 'react';
import {SectionHeader, Segmented} from '@/components/ui';
import {
  APPEARANCE_OPTIONS,
  setAppearance,
  useAppearance,
} from '@/lib/appearance';

/**
 * Account › Appearance: System, Light or Dark. Three choices in one control,
 * the same pattern as the phone's own display settings. Saved on this device.
 */
export function AppearanceSetting() {
  const pref = useAppearance();
  return (
    <>
      <SectionHeader title='Appearance' />
      <Segmented
        value={pref}
        options={APPEARANCE_OPTIONS}
        onChange={(v) => void setAppearance(v)}
        accessibilityLabel='Appearance'
      />
    </>
  );
}
