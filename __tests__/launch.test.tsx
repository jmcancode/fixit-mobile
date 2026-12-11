/**
 * Launch: the animated splash, first-run onboarding and its permission asks,
 * the skeletons, and Apple/Google sign-in (Apple on iPhone only).
 */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {AccessibilityInfo, Platform} from 'react-native';
import BootSplash from 'react-native-bootsplash';
import {request, requestMultiple} from 'react-native-permissions';
import {fbMessaging} from '../src/config/firebase';
import {SplashOverlay} from '../src/components/splash/SplashOverlay';
import {PEN_STROKES} from '../src/components/brand/logoPaths';
import {
  ONBOARDING_STEPS,
  OnboardingScreen,
} from '../src/features/onboarding/OnboardingScreen';
import {
  DetailSkeleton,
  ListSkeleton,
  RowsSkeleton,
} from '../src/components/ui/Skeleton';
import {AccountLinkError, linkMessage} from '../src/lib/auth';
import {XtmLogo} from '../src/components/brand/XtmLogo';

const mockAuth = {
  signInWithApple: jest.fn(async () => {}),
  signInWithGoogle: jest.fn(async () => {}),
};
jest.mock('../src/lib/auth', () => ({
  ...jest.requireActual('../src/lib/auth'),
  useAuth: () => mockAuth,
}));
import {SocialAuthButtons} from '../src/features/auth/SocialAuthButtons';

jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);

async function render(el: React.ReactElement) {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(el);
  });
  await act(async () => {});
  return tree;
}

const press = (tree: ReactTestRenderer.ReactTestRenderer, label: string) =>
  tree.root.find(
    (n) =>
      n.props.accessibilityLabel === label &&
      typeof n.props.onPress === 'function',
  ).props.onPress;

const text = (tree: ReactTestRenderer.ReactTestRenderer) =>
  JSON.stringify(tree.toJSON());

describe('splash', () => {
  it('draws X, T and M in order, each inside its own letter', () => {
    expect(PEN_STROKES.map((s) => s.letter)).toEqual(['X', 'X', 'T', 'T', 'M']);
    PEN_STROKES.forEach((s, i) => {
      expect(s.to).toBeGreaterThan(s.from);
      if (i) expect(s.from).toBeGreaterThanOrEqual(PEN_STROKES[i - 1].to);
    });
    expect(PEN_STROKES[PEN_STROKES.length - 1].to).toBe(1);
  });

  it('writes the logo, waits for the app, then fades out', async () => {
    // Stand in for BootSplash: once laid out, hand over and start writing.
    // Like the real hook, call the latest `animate` (Reduce Motion is known
    // by then, so the writing finishes at once here).
    let started = false;
    let latest: {animate: () => void} | null = null;
    (BootSplash.useHideAnimation as jest.Mock).mockImplementation(
      (config: {animate: () => void}) => {
        latest = config;
        if (!started) {
          started = true;
          setTimeout(() => latest?.animate(), 50);
        }
        return {
          container: {style: {}, onLayout: () => {}},
          logo: {source: 0, style: {width: 176, height: 70}},
          brand: {source: 0},
        };
      },
    );
    const wait = (ms: number) =>
      act(async () => {
        await new Promise((r) => setTimeout(r, ms));
      });
    const onDone = jest.fn();
    const tree = await render(<SplashOverlay ready={false} onDone={onDone} />);
    const strokes = tree.root.findAll((n) => n.props.strokeDasharray);
    expect(new Set(strokes.map((n) => n.props.d)).size).toBe(
      PEN_STROKES.length,
    );
    await wait(300);
    expect(onDone).not.toHaveBeenCalled(); // the app isn't ready yet
    await act(async () => tree.update(<SplashOverlay ready onDone={onDone} />));
    await wait(600);
    expect(onDone).toHaveBeenCalledTimes(1);
    await act(async () => tree.unmount());
  });
});

describe('logo', () => {
  it('draws X, T and M as one image named XTM, at the asked height', async () => {
    const tree = await render(<XtmLogo height={20} />);
    const img = tree.root.find((n) => n.props.accessibilityLabel === 'XTM');
    expect(img.props.accessibilityRole).toBe('image');
    const svg = tree.root.find((n) => n.props.viewBox && n.props.height === 20);
    expect(svg.props.width).toBeCloseTo((20 * 805.6) / 257, 1);
    await act(async () => tree.unmount());
  });
});

describe('onboarding', () => {
  it('explains the app, then asks for notifications and location', async () => {
    const onDone = jest.fn();
    const tree = await render(<OnboardingScreen onDone={onDone} />);
    expect(text(tree)).toContain(ONBOARDING_STEPS[0].title);
    expect(text(tree)).toContain('Request a fix with photos');

    await act(async () => press(tree, 'Continue')());
    expect(text(tree)).toContain('Know when we’re on the way');
    await act(async () => press(tree, 'Turn on notifications')());
    expect(fbMessaging().requestPermission).toHaveBeenCalled();

    expect(text(tree)).toContain('See your crew on the way');
    await act(async () => press(tree, 'Allow location')());
    expect(request).toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledTimes(1);
    await act(async () => tree.unmount());
  });

  it('"Not now" moves on without asking', async () => {
    (request as jest.Mock).mockClear();
    const onDone = jest.fn();
    const tree = await render(<OnboardingScreen onDone={onDone} />);
    await act(async () => press(tree, 'Continue')());
    await act(async () => press(tree, 'Not now')());
    await act(async () => press(tree, 'Not now')());
    expect(request).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledTimes(1);
    await act(async () => tree.unmount());
  });

  it('asks Android for precise or approximate location', async () => {
    const restore = Platform.OS;
    Platform.OS = 'android';
    const tree = await render(<OnboardingScreen onDone={() => {}} />);
    await act(async () => press(tree, 'Continue')());
    await act(async () => press(tree, 'Not now')());
    await act(async () => press(tree, 'Allow location')());
    expect(requestMultiple).toHaveBeenCalled();
    Platform.OS = restore;
    await act(async () => tree.unmount());
  });
});

describe('skeletons', () => {
  it('tell screen readers the screen is loading', async () => {
    for (const el of [
      <ListSkeleton />,
      <RowsSkeleton flat />,
      <DetailSkeleton />,
    ]) {
      const tree = await render(el);
      const busy = tree.root.find(
        (n) => n.props.accessibilityState?.busy === true,
      );
      expect(busy.props.accessibilityLabel).toBeTruthy();
      await act(async () => tree.unmount());
    }
  });
});

describe('social sign-in', () => {
  it('offers Apple and Google on iPhone', async () => {
    const tree = await render(<SocialAuthButtons />);
    await act(async () => press(tree, 'Continue with Apple')());
    await act(async () => press(tree, 'Continue with Google')());
    expect(mockAuth.signInWithApple).toHaveBeenCalled();
    expect(mockAuth.signInWithGoogle).toHaveBeenCalled();
    await act(async () => tree.unmount());
  });

  it('offers only Google on Android', async () => {
    const restore = Platform.OS;
    Platform.OS = 'android';
    const tree = await render(<SocialAuthButtons />);
    expect(text(tree)).not.toContain('Continue with Apple');
    expect(text(tree)).toContain('Continue with Google');
    Platform.OS = restore;
    await act(async () => tree.unmount());
  });

  it('sends a taken email to the account-linking step', async () => {
    const err = new AccountLinkError('apple', 'jm@example.com', ['password']);
    mockAuth.signInWithApple.mockRejectedValueOnce(err);
    const onLinkNeeded = jest.fn();
    const tree = await render(
      <SocialAuthButtons onLinkNeeded={onLinkNeeded} />,
    );
    await act(async () => press(tree, 'Continue with Apple')());
    expect(onLinkNeeded).toHaveBeenCalledWith(err);
    expect(linkMessage(err)).toBe(
      'jm@example.com already has an account. Sign in with your password once and we’ll connect Apple to it.',
    );
    expect(
      linkMessage(new AccountLinkError('apple', null, ['google.com'])),
    ).toContain('Continue with Google once');
    await act(async () => tree.unmount());
  });
});
