/**
 * Device details and permission answers reach users/{uid}.devices.{id}
 * through fixit-server: what each permission state means, onboarding's
 * "Not now", and when the app sends a report.
 */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {AppState, Platform} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {check, RESULTS} from 'react-native-permissions';
import {fbMessaging} from '../src/config/firebase';
import {
  collectDevice,
  locationState,
  notificationState,
} from '../src/lib/device';
import {markSkipped, requestLocation} from '../src/lib/permissions';

const mockSave = jest.fn(async () => {});
jest.mock('../src/services/account', () => ({
  saveDevice: (...args: unknown[]) => mockSave(...(args as [])),
}));
jest.mock('../src/lib/auth', () => ({
  useAuth: () => ({user: {uid: 'u1'}, profile: {uid: 'u1'}}),
}));
import {useDeviceSync} from '../src/hooks/useDeviceSync';

const messaging = fbMessaging() as unknown as {
  hasPermission: jest.Mock;
  getToken: jest.Mock;
};

beforeEach(async () => {
  await AsyncStorage.clear();
  mockSave.mockClear();
  messaging.hasPermission.mockResolvedValue(1);
  (check as jest.Mock).mockResolvedValue(RESULTS.GRANTED);
});

describe('permission states', () => {
  it('reads granted, provisional, denied and never asked', async () => {
    messaging.hasPermission.mockResolvedValueOnce(1);
    expect(await notificationState()).toBe('granted');
    messaging.hasPermission.mockResolvedValueOnce(2);
    expect(await notificationState()).toBe('provisional');
    messaging.hasPermission.mockResolvedValueOnce(0);
    expect(await notificationState()).toBe('denied');
    messaging.hasPermission.mockResolvedValueOnce(-1);
    expect(await notificationState()).toBe('not_asked');
  });

  it('remembers "Not now" from onboarding', async () => {
    await markSkipped('notifications');
    messaging.hasPermission.mockResolvedValueOnce(-1);
    expect(await notificationState()).toBe('skipped');

    await markSkipped('location');
    (check as jest.Mock).mockResolvedValueOnce(RESULTS.DENIED);
    expect(await locationState()).toBe('skipped');
  });

  it('turns "Not now" into a real answer once the prompt is shown', async () => {
    await markSkipped('location');
    await requestLocation();
    (check as jest.Mock).mockResolvedValueOnce(RESULTS.BLOCKED);
    expect(await locationState()).toBe('denied');
  });

  it('tells approximate location apart on Android', async () => {
    const restore = Platform.OS;
    Platform.OS = 'android';
    (check as jest.Mock)
      .mockResolvedValueOnce(RESULTS.DENIED) // fine
      .mockResolvedValueOnce(RESULTS.GRANTED); // coarse
    expect(await locationState()).toBe('approximate');
    Platform.OS = restore;
  });
});

describe('device report', () => {
  it('carries the phone, the app version and both permissions', async () => {
    const r = await collectDevice();
    expect(r.platform).toBe('ios');
    for (const k of [
      'osVersion',
      'model',
      'hardwareId',
      'appVersion',
      'buildNumber',
    ]) {
      expect(typeof r[k as keyof typeof r]).toBe('string');
    }
    expect(r.permissions).toEqual({
      notifications: 'granted',
      location: 'granted',
    });
    expect(r.fcmToken).toBe('test-token');
    expect(r.timeZone).toBeTruthy();
  });

  it('leaves the push token out when notifications are off', async () => {
    messaging.hasPermission.mockResolvedValue(0);
    expect((await collectDevice()).fcmToken).toBeUndefined();
  });
});

describe('useDeviceSync', () => {
  function Probe() {
    useDeviceSync();
    return null;
  }
  const settle = () => act(async () => new Promise((r) => setTimeout(r, 20)));

  it('sends on sign-in, skips an unchanged report, and resends on a change', async () => {
    let onChange: ((s: string) => void) | undefined;
    const spy = jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation((_type, cb) => {
        onChange = cb as (s: string) => void;
        return {remove: () => {}} as never;
      });

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(<Probe />);
    });
    await settle();
    expect(mockSave).toHaveBeenCalledTimes(1);
    const [id, report] = mockSave.mock.calls[0] as unknown as [
      string,
      {permissions: object},
    ];
    expect(typeof id).toBe('string');
    expect(report.permissions).toEqual({
      notifications: 'granted',
      location: 'granted',
    });

    // Back from the background with nothing changed: no new write.
    await act(async () => onChange?.('active'));
    await settle();
    expect(mockSave).toHaveBeenCalledTimes(1);

    // Location switched off in Settings: the next foreground reports it.
    (check as jest.Mock).mockResolvedValue(RESULTS.BLOCKED);
    await act(async () => onChange?.('active'));
    await settle();
    expect(mockSave).toHaveBeenCalledTimes(2);

    // Any prompt or "Not now" reports straight away.
    await act(async () => markSkipped('notifications'));
    await settle();
    expect(mockSave).toHaveBeenCalledTimes(3);

    spy.mockRestore();
    await act(async () => tree.unmount());
  });
});
