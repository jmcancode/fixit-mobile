import React, {useEffect, useRef, useState} from 'react';
import {
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
} from 'react-native';
import BootSplash from 'react-native-bootsplash';
import Svg, {ClipPath, Defs, G, Path} from 'react-native-svg';
import {useReducedMotion} from '@/hooks/useReducedMotion';
import {
  LETTER_CLIPS,
  LOGO_VIEWBOX,
  PEN_STROKES,
  type Letter,
} from '@/components/brand/logoPaths';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** The logo's white (#eeefee in logo.png), so the drawn letters match it. */
const INK = '#eeefee';
/** Launch background (assets/bootsplash/manifest.json). */
const INK_BG = '#0e1115';
const DRAW_MS = 1250;
const SUBTITLE_MS = 300;
const EXIT_MS = 360;
/** If the launch logo never loads, don't leave the native splash up. */
const FAILSAFE_MS = 4000;

// Android 15 and later draw edge to edge, so the JS copy must cover the
// status and navigation bars too, or the logo jumps when the native splash
// hands over.
const EDGE_TO_EDGE =
  Platform.OS === 'android' && Number(Platform.Version) >= 35;

interface Props {
  /** True once the app underneath has what it needs (auth, onboarding flag). */
  ready: boolean;
  /** Called after the fade-out, so the parent can unmount the splash. */
  onDone: () => void;
}

/**
 * Launch animation. The native launch screen (react-native-bootsplash) shows
 * the XTM logo faintly on ink. This component mounts an identical copy, hides
 * the native one behind it, then writes X, T and M over the faint logo,
 * stroke by stroke, and brings up "CONSTRUCTION LLC". It holds the finished
 * logo until the app is ready, then fades out. Tapping skips to the end once
 * the app is ready. With Reduce Motion on, the logo appears whole.
 */
export function SplashOverlay({ready, onDone}: Props) {
  const reduce = useReducedMotion();
  const draw = useRef(new Animated.Value(0)).current;
  const subtitle = useRef(new Animated.Value(0)).current;
  const exit = useRef(new Animated.Value(0)).current;
  const [written, setWritten] = useState(false);
  const leaving = useRef(false);

  const {container, logo} = BootSplash.useHideAnimation({
    manifest: require('../../../assets/bootsplash/manifest.json'),
    logo: require('../../../assets/bootsplash/logo.png'),
    statusBarTranslucent: EDGE_TO_EDGE,
    navigationBarTranslucent: EDGE_TO_EDGE,
    // Runs once the copy is laid out and the native splash is hidden.
    animate: () => {
      Animated.sequence([
        Animated.timing(draw, {
          toValue: 1,
          duration: reduce ? 0 : DRAW_MS,
          easing: Easing.inOut(Easing.sin),
          // SVG stroke props can't run on the native driver.
          useNativeDriver: false,
        }),
        Animated.timing(subtitle, {
          toValue: 1,
          duration: reduce ? 0 : SUBTITLE_MS,
          useNativeDriver: true,
        }),
      ]).start(() => setWritten(true));
    },
  });

  useEffect(() => {
    const t = setTimeout(() => {
      void BootSplash.hide({fade: true});
      setWritten(true);
    }, FAILSAFE_MS);
    return () => clearTimeout(t);
  }, []);

  const leave = () => {
    if (leaving.current) return;
    leaving.current = true;
    draw.stopAnimation();
    draw.setValue(1);
    subtitle.setValue(1);
    Animated.timing(exit, {
      toValue: 1,
      duration: reduce ? 200 : EXIT_MS,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(({finished}) => finished && onDone());
  };

  useEffect(() => {
    if (ready && written) leave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, written]);

  const size = {
    width: Number(logo.style?.width ?? 176),
    height: Number(logo.style?.height ?? 70),
  };
  const opacity = exit.interpolate({inputRange: [0, 1], outputRange: [1, 0]});
  const scale = exit.interpolate({inputRange: [0, 1], outputRange: [1, 1.06]});

  return (
    <Animated.View
      {...container}
      style={[container.style, styles.top, {opacity}]}>
      <StatusBar barStyle='light-content' backgroundColor={INK_BG} />
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={ready ? leave : undefined}
        accessibilityLabel='XTM Construction'
        accessibilityHint={ready ? 'Opens the app' : undefined}
      />
      <Animated.View
        pointerEvents='none'
        style={[size, {transform: [{scale}]}]}>
        {/* The faint logo, identical to the native launch screen. */}
        <Image {...logo} />
        <Svg
          style={StyleSheet.absoluteFill}
          width={size.width}
          height={size.height}
          viewBox={`0 0 ${LOGO_VIEWBOX.width} ${LOGO_VIEWBOX.height}`}>
          <Defs>
            {(Object.keys(LETTER_CLIPS) as Letter[]).map((letter) => (
              <ClipPath key={letter} id={`xtm-${letter}`}>
                <Path d={LETTER_CLIPS[letter]} />
              </ClipPath>
            ))}
          </Defs>
          {PEN_STROKES.map((s, i) => (
            <G key={i} clipPath={`url(#xtm-${s.letter})`}>
              <AnimatedPath
                d={s.d}
                fill='none'
                stroke={INK}
                strokeWidth={s.width}
                strokeLinecap='butt'
                strokeLinejoin='round'
                strokeDasharray={[s.length, s.length]}
                strokeDashoffset={draw.interpolate({
                  inputRange: [s.from, s.to],
                  outputRange: [s.length, 0],
                  extrapolate: 'clamp',
                })}
              />
            </G>
          ))}
        </Svg>
        <Animated.Image
          source={require('../../assets/splash/subtitle.png')}
          resizeMode='contain'
          fadeDuration={0}
          style={[StyleSheet.absoluteFill, size, {opacity: subtitle}]}
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  top: {zIndex: 100, elevation: 100},
});
