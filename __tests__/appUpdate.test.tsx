/**
 * Update prompts: versions set in the admin console decide whether an install
 * is blocked (below the minimum), offered an update once per store release, or
 * left alone.
 */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {Linking, Platform} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DeviceInfo from 'react-native-device-info';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import fallback from '../src/content/fallback.json';
import type {Content} from '../src/types/models';
import {compareVersions, updateStatus} from '../src/lib/appVersion';
import {StorageKeys} from '../src/lib/storage';

let mockConfig: Content['config'];
jest.mock('../src/providers/ContentProvider', () => ({
  useContent: () => ({config: mockConfig}),
}));
import {AppUpdateGate} from '../src/features/update/AppUpdate';

const APP_STORE = 'https://apps.apple.com/us/app/xtm/id6739000000';
const PLAY_STORE =
  'https://play.google.com/store/apps/details?id=com.xtmconstruction.bboycreative';

const base = (fallback as unknown as Content).config;
function setConfig(
  min: string,
  latest: {ios?: string | null; android?: string | null} | null,
  links: {appStore?: string | null; playStore?: string | null} = {
    appStore: APP_STORE,
    playStore: PLAY_STORE,
  },
) {
  mockConfig = {
    ...base,
    minAppVersion: min,
    latestAppVersion: latest ?? {ios: null, android: null},
    links: {...base.links, ...links},
  };
}

const initialSize = {
  frame: {x: 0, y: 0, width: 390, height: 844},
  insets: {top: 47, left: 0, right: 0, bottom: 34},
};

async function renderGate() {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(
      <SafeAreaProvider initialMetrics={initialSize}>
        <AppUpdateGate />
      </SafeAreaProvider>,
    );
  });
  // Let the saved dismissal load.
  await act(async () => {});
  return r;
}

const byTestId = (r: ReactTestRenderer.ReactTestRenderer, id: string) =>
  r.root.findAll((n) => n.props.testID === id && typeof n.type === 'string');

const nothingShown = (r: ReactTestRenderer.ReactTestRenderer) =>
  byTestId(r, 'update-required').length === 0 &&
  byTestId(r, 'update-available').length === 0;

const pressByLabel = async (
  r: ReactTestRenderer.ReactTestRenderer,
  label: string,
) => {
  const btn = r.root.find(
    (n) => n.props.accessibilityLabel === label && !!n.props.onPress,
  );
  await act(async () => {
    btn.props.onPress();
  });
};

let version: jest.SpyInstance;
let openURL: jest.SpyInstance;

beforeEach(async () => {
  await AsyncStorage.clear();
  version = jest.spyOn(DeviceInfo, 'getVersion').mockReturnValue('1.0.1');
  openURL = jest.spyOn(Linking, 'openURL').mockImplementation(async () => true);
  Platform.OS = 'ios';
});

afterEach(() => {
  version.mockRestore();
  openURL.mockRestore();
});

describe('compareVersions', () => {
  it('compares part by part as numbers', () => {
    expect(compareVersions('1.0', '1.0.0')).toBe(0);
    expect(compareVersions('1.9', '1.10')).toBe(-1);
    expect(compareVersions('2', '1.99.99')).toBe(1);
    expect(compareVersions('1.0.1', '1.0')).toBe(1);
  });
});

describe('updateStatus', () => {
  it('blocks below the minimum, even when the prompt was closed', () => {
    expect(
      updateStatus({
        installed: '1.0.1',
        min: '1.1',
        latest: '1.1',
        dismissed: '1.1',
      }),
    ).toBe('required');
  });

  it('offers a newer store version once', () => {
    expect(
      updateStatus({installed: '1.0.1', min: '1.0', latest: '1.0.2'}),
    ).toBe('available');
    expect(
      updateStatus({
        installed: '1.0.1',
        min: '1.0',
        latest: '1.0.2',
        dismissed: '1.0.2',
      }),
    ).toBe('current');
    // A later release asks again.
    expect(
      updateStatus({
        installed: '1.0.1',
        min: '1.0',
        latest: '1.0.3',
        dismissed: '1.0.2',
      }),
    ).toBe('available');
  });

  it('leaves current and newer installs alone', () => {
    expect(
      updateStatus({installed: '1.0.1', min: '1.0', latest: '1.0.1'}),
    ).toBe('current');
    expect(updateStatus({installed: '1.2', min: '1.0', latest: '1.1'})).toBe(
      'current',
    );
    expect(updateStatus({installed: '1.0.1', min: '1.0', latest: null})).toBe(
      'current',
    );
  });

  it('ignores values that are not versions', () => {
    expect(updateStatus({installed: 'unknown', min: '9.9'})).toBe('current');
    expect(updateStatus({installed: '1.0', min: 'soon', latest: 'v2'})).toBe(
      'current',
    );
  });
});

describe('AppUpdateGate', () => {
  it('shows nothing when this install is current', async () => {
    setConfig('1.0.0', {ios: '1.0.1', android: '1.0'});
    const r = await renderGate();
    expect(nothingShown(r)).toBe(true);
  });

  it('blocks below the minimum and opens the platform store', async () => {
    setConfig('1.1.0', {ios: '1.1.0', android: '1.1'});
    const r = await renderGate();
    expect(byTestId(r, 'update-required')).toHaveLength(1);
    expect(byTestId(r, 'update-available')).toHaveLength(0);
    await pressByLabel(r, 'Update in the App Store');
    expect(openURL).toHaveBeenCalledWith(APP_STORE);
  });

  it('uses Google Play on Android', async () => {
    Platform.OS = 'android';
    version.mockReturnValue('1.0');
    setConfig('1.1', {ios: '1.1.0', android: '1.1'});
    const r = await renderGate();
    await pressByLabel(r, 'Update on Google Play');
    expect(openURL).toHaveBeenCalledWith(PLAY_STORE);
  });

  it('still blocks without a store link, with directions instead', async () => {
    setConfig('1.1.0', null, {appStore: null, playStore: null});
    const r = await renderGate();
    expect(byTestId(r, 'update-required')).toHaveLength(1);
    const text = JSON.stringify(r.toJSON());
    expect(text).toContain('update the app');
  });

  it('offers a newer version once and remembers "Not now"', async () => {
    setConfig('1.0.0', {ios: '1.0.2', android: '1.0'});
    const r = await renderGate();
    expect(byTestId(r, 'update-available')).toHaveLength(1);
    await pressByLabel(r, 'Not now');
    expect(nothingShown(r)).toBe(true);
    expect(await AsyncStorage.getItem(StorageKeys.updateDismissed)).toBe(
      '1.0.2',
    );

    const again = await renderGate();
    expect(nothingShown(again)).toBe(true);
  });

  it('"Update" opens the store and closes the sheet', async () => {
    setConfig('1.0.0', {ios: '1.0.2', android: '1.0'});
    const r = await renderGate();
    await pressByLabel(r, 'Update');
    expect(openURL).toHaveBeenCalledWith(APP_STORE);
    expect(nothingShown(r)).toBe(true);
  });

  it('skips the optional prompt when there is no store link to send to', async () => {
    setConfig('1.0.0', {ios: '1.0.2', android: '1.0'}, {appStore: null});
    const r = await renderGate();
    expect(nothingShown(r)).toBe(true);
  });
});
