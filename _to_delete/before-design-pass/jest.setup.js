/* eslint-disable no-undef */
// Jest setup: mock native modules that aren't available in the JS test runtime.

require('react-native-gesture-handler/jestSetup');

// Renders as a plain host element; the real package loads a .ttf at import.
jest.mock('@react-native-vector-icons/ionicons', () => 'Ionicons');

jest.mock('react-native-haptic-feedback', () => ({
  trigger: jest.fn(),
}));

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(async () => ({didCancel: true})),
  launchImageLibrary: jest.fn(async () => ({didCancel: true})),
}));

jest.mock('@react-native-firebase/app', () => ({}));
jest.mock('@react-native-firebase/auth', () => () => ({
  onAuthStateChanged: jest.fn(() => () => {}),
  currentUser: null,
  signInWithEmailAndPassword: jest.fn(),
  createUserWithEmailAndPassword: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  signOut: jest.fn(),
}));
jest.mock('@react-native-firebase/messaging', () => {
  const instance = {
    getToken: jest.fn(async () => 'test-token'),
    onMessage: jest.fn(() => () => {}),
    onTokenRefresh: jest.fn(() => () => {}),
    requestPermission: jest.fn(async () => 1),
    setBackgroundMessageHandler: jest.fn(),
  };
  const messaging = () => instance;
  messaging.AuthorizationStatus = {AUTHORIZED: 1, PROVISIONAL: 2, DENIED: 0};
  return messaging;
});

// react-native-dotenv inlines @env at transform time; this covers any import
// that reaches the resolver instead.
jest.mock(
  '@env',
  () => ({
    API_BASE_URL: 'http://localhost:4000',
  }),
  {virtual: true},
);

// Stripe's own Jest mock: PaymentSheet and friends resolve with no error.
jest.mock('@stripe/stripe-react-native', () =>
  require('@stripe/stripe-react-native/jest/mock.js'),
);
