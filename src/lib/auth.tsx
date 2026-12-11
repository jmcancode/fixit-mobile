import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {Platform} from 'react-native';
import {
  GoogleSignin,
  isErrorWithCode,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import {appleAuth} from '@invertase/react-native-apple-authentication';
import type {FirebaseAuthTypes} from '@react-native-firebase/auth';
import {fbAuth, fbMessaging, FirebaseUser} from '@/config/firebase';
import {Env} from '@/config/env';
import type {Role, UserProfile} from '@/types/models';
import {getMe, updateMe} from '@/services/account';
import {api, onAdminDenied, toApiError} from '@/lib/api';
import {getItem, setItem, StorageKeys} from '@/lib/storage';

/** Which auth screen to land on after leaving guest mode. */
export type GuestExitScreen = 'Welcome' | 'SignIn' | 'SignUp';

export type SocialProvider = 'apple' | 'google';

/**
 * Apple or Google sign-in hit an email that already has an account with a
 * different sign-in (usually the password from xtm-construction.com). The
 * credential is held; once the person signs in the existing way, it's linked
 * to that account, and both work from then on. Same pattern as Water Boy.
 */
export class AccountLinkError extends Error {
  code = 'auth/needs-account-link' as const;
  email: string | null;
  /** Existing methods, e.g. ['password']. Empty under email enumeration protection. */
  methods: string[];
  provider: SocialProvider;
  constructor(
    provider: SocialProvider,
    email: string | null,
    methods: string[],
  ) {
    super('This email already has an account with a different sign-in.');
    this.name = 'AccountLinkError';
    this.provider = provider;
    this.email = email;
    this.methods = methods;
  }
}

/** What the sign-in screen shows while a credential waits to be linked. */
export type PendingLinkInfo = {
  provider: SocialProvider;
  email: string | null;
  methods: string[];
};

type PendingLink = PendingLinkInfo & {
  credential: FirebaseAuthTypes.AuthCredential;
};

/**
 * Apple only puts the email on the response the first time someone signs in
 * to the app; the identity token always carries it. Used only to tell the
 * person which account to sign in to, never to trust anything.
 */
function emailFromAppleToken(token?: string | null): string | null {
  // Hermes has atob; the TypeScript DOM types that declare it aren't loaded.
  const atob = (globalThis as {atob?: (s: string) => string}).atob;
  try {
    const part = token?.split('.')[1];
    if (!part || !atob) return null;
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(b64)
        .split('')
        .map(
          (ch: string) => '%' + ch.charCodeAt(0).toString(16).padStart(2, '0'),
        )
        .join(''),
    );
    const claims = JSON.parse(json);
    return typeof claims.email === 'string' ? claims.email : null;
  } catch {
    return null;
  }
}

/** react-native-firebase puts the colliding email in different places. */
function emailFromAuthError(err: unknown, hint: string | null): string | null {
  const e = err as {
    email?: string;
    userInfo?: {email?: string; authCredential?: {email?: string}};
  };
  return (
    e?.email ?? e?.userInfo?.email ?? e?.userInfo?.authCredential?.email ?? hint
  );
}

interface AuthContextValue {
  initializing: boolean;
  user: FirebaseUser | null;
  /**
   * True when a signed-out visitor is browsing as a guest (App Review
   * 5.1.1(v): checking eligibility and plans must not require an account).
   */
  isGuest: boolean;
  /** Route the AuthNavigator opens on after `exitGuestMode` (mount-time only). */
  guestExitScreen: GuestExitScreen;
  enterGuestMode: () => void;
  exitGuestMode: (target?: GuestExitScreen) => void;
  profile: UserProfile | null;
  availableRoles: Role[];
  activeRole: Role;
  canSwitchRole: boolean;
  setActiveRole: (role: Role) => void;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (
    email: string,
    password: string,
    firstName?: string,
    lastName?: string,
  ) => Promise<void>;
  /** iOS and Android. Resolves quietly if the person cancels. */
  signInWithGoogle: () => Promise<void>;
  /** iOS only (Apple doesn't offer native Sign in with Apple on Android). */
  signInWithApple: () => Promise<void>;
  /** Set after an AccountLinkError until the existing sign-in succeeds. */
  pendingLink: PendingLinkInfo | null;
  cancelPendingLink: () => void;
  sendPasswordReset: (email: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  /** Replace the cached profile after a PATCH, without refetching. */
  setProfile: (profile: UserProfile) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/**
 * Modes this account can open the app in. Crew comes from users/{uid}.roles,
 * written only by fixit-server. Admin comes from the `admin` claim on the
 * sign-in token (the server reports it on GET /me), the same thing every
 * admin route checks, so the app never offers tools the server would refuse.
 * Admins can also use crew mode, to test a job end to end.
 */
export function rolesFromProfile(profile: UserProfile | null): Role[] {
  const r = profile?.roles;
  const out: Role[] = ['customer']; // everyone with an account
  if (r?.isTechnician || r?.isAdmin) out.push('technician');
  if (r?.isAdmin) out.push('admin');
  return out;
}

export function AuthProvider({children}: {children: React.ReactNode}) {
  const [initializing, setInitializing] = useState(true);
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeRole, setActiveRoleState] = useState<Role>('customer');
  // Browse-first: signed-out visitors land in guest browsing. Sign-in appears
  // in context (the guest prompt, the gated tabs), never as a front-door wall.
  const [isGuest, setIsGuest] = useState(true);
  const [guestExitScreen, setGuestExitScreen] =
    useState<GuestExitScreen>('Welcome');
  // Name typed on sign-up, written to the profile on its first load. A ref,
  // because the auth listener below holds the first loadProfile it was given.
  const pendingName = useRef<{firstName?: string; lastName?: string} | null>(
    null,
  );
  // A social credential waiting for the existing sign-in, then linked.
  const pendingLinkRef = useRef<PendingLink | null>(null);
  const [pendingLink, setPendingLink] = useState<PendingLinkInfo | null>(null);

  useEffect(() => {
    if (!Env.googleWebClientId) return;
    GoogleSignin.configure({
      webClientId: Env.googleWebClientId,
      iosClientId: Env.googleIosClientId || undefined,
    });
  }, []);

  const loadProfile = useCallback(async () => {
    try {
      let p = await getMe();
      const name = pendingName.current;
      pendingName.current = null;
      if (name && !p.firstName) {
        try {
          p = await updateMe(name);
        } catch {
          // The name can be added later from Account.
        }
      }
      setProfile(p);
      const roles = rolesFromProfile(p);
      const stored = (await getItem(StorageKeys.activeRole)) as Role | null;
      setActiveRoleState(
        stored && roles.includes(stored) ? stored : 'customer',
      );
    } catch (err) {
      if (__DEV__) {
        const e = toApiError(err);
        console.warn(
          `[auth] loadProfile failed → GET ${api.defaults.baseURL}/me`,
          `status=${e.status}`,
          `message=${e.message}`,
        );
      }
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    const unsub = fbAuth().onAuthStateChanged(async (fbUser) => {
      setUser(fbUser);
      if (fbUser) {
        setIsGuest(false);
        await loadProfile();
      } else {
        setProfile(null);
        setActiveRoleState('customer');
        setIsGuest(true);
      }
      setInitializing(false);
    });
    return unsub;
  }, [loadProfile]);

  // Admin refused by the server: refresh the token (a revoked session fails
  // here and signs out) and the profile, which drops admin mode if it's gone.
  useEffect(
    () =>
      onAdminDenied(async () => {
        const current = fbAuth().currentUser;
        if (!current) return;
        try {
          await current.getIdToken(true);
          await loadProfile();
        } catch {
          await fbAuth().signOut();
        }
      }),
    [loadProfile],
  );

  const availableRoles = useMemo(() => rolesFromProfile(profile), [profile]);

  const setActiveRole = useCallback((role: Role) => {
    setActiveRoleState(role);
    void setItem(StorageKeys.activeRole, role);
  }, []);

  const clearPendingLink = useCallback(() => {
    pendingLinkRef.current = null;
    setPendingLink(null);
  }, []);

  /** After any successful sign-in, attach the credential that was waiting. */
  const consumePendingLink = useCallback(async () => {
    const pending = pendingLinkRef.current;
    const current = fbAuth().currentUser;
    if (!pending || !current) return;
    try {
      await current.linkWithCredential(pending.credential);
    } catch (err) {
      // Already linked to a different account: nothing safe to merge here.
      // The person is signed in either way.
      if (__DEV__) console.warn('[auth] link failed', err);
    } finally {
      clearPendingLink();
    }
  }, [clearPendingLink]);

  /** Sign in with a social credential, or hold it if the email is taken. */
  const signInWithSocial = useCallback(
    async (
      provider: SocialProvider,
      credential: FirebaseAuthTypes.AuthCredential,
      emailHint: string | null,
    ) => {
      try {
        await fbAuth().signInWithCredential(credential);
      } catch (err) {
        if (
          (err as {code?: string})?.code ===
          'auth/account-exists-with-different-credential'
        ) {
          const email = emailFromAuthError(err, emailHint);
          let methods: string[] = [];
          try {
            methods = email
              ? await fbAuth().fetchSignInMethodsForEmail(email)
              : [];
          } catch {
            // Empty under email enumeration protection.
          }
          pendingLinkRef.current = {provider, email, methods, credential};
          setPendingLink({provider, email, methods});
          throw new AccountLinkError(provider, email, methods);
        }
        throw err;
      }
      await consumePendingLink();
    },
    [consumePendingLink],
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      await fbAuth().signInWithEmailAndPassword(email.trim(), password);
      await consumePendingLink();
    },
    [consumePendingLink],
  );

  const signInWithGoogle = useCallback(async () => {
    try {
      await GoogleSignin.hasPlayServices({showPlayServicesUpdateDialog: true});
      const result = await GoogleSignin.signIn();
      if (result.type !== 'success') return; // cancelled
      const {idToken, user: g} = result.data;
      if (!idToken) throw new Error('Google didn’t return a sign-in token.');
      if (g.givenName || g.familyName) {
        pendingName.current = {
          firstName: g.givenName ?? undefined,
          lastName: g.familyName ?? undefined,
        };
      }
      await signInWithSocial(
        'google',
        fbAuth.GoogleAuthProvider.credential(idToken),
        g.email ?? null,
      );
    } catch (err) {
      if (isErrorWithCode(err) && err.code === statusCodes.SIGN_IN_CANCELLED) {
        return;
      }
      throw err;
    }
  }, [signInWithSocial]);

  const signInWithApple = useCallback(async () => {
    if (Platform.OS !== 'ios') return;
    let response;
    try {
      response = await appleAuth.performRequest({
        requestedOperation: appleAuth.Operation.LOGIN,
        requestedScopes: [appleAuth.Scope.FULL_NAME, appleAuth.Scope.EMAIL],
      });
    } catch (err) {
      if ((err as {code?: string})?.code === appleAuth.Error.CANCELED) return;
      throw err;
    }
    const {identityToken, nonce, fullName, email} = response;
    if (!identityToken) throw new Error('Apple didn’t return a sign-in token.');
    // Apple sends the name only the first time someone signs in to the app.
    if (fullName?.givenName || fullName?.familyName) {
      pendingName.current = {
        firstName: fullName.givenName ?? undefined,
        lastName: fullName.familyName ?? undefined,
      };
    }
    await signInWithSocial(
      'apple',
      fbAuth.AppleAuthProvider.credential(identityToken, nonce),
      email ?? emailFromAppleToken(identityToken),
    );
  }, [signInWithSocial]);

  const signUpWithEmail = useCallback(
    async (
      email: string,
      password: string,
      firstName?: string,
      lastName?: string,
    ) => {
      if (firstName || lastName) {
        pendingName.current = {
          firstName: firstName?.trim() || undefined,
          lastName: lastName?.trim() || undefined,
        };
      }
      await fbAuth().createUserWithEmailAndPassword(email.trim(), password);
    },
    [],
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    await fbAuth().sendPasswordResetEmail(email.trim());
  }, []);

  const enterGuestMode = useCallback(() => {
    setGuestExitScreen('Welcome');
    setIsGuest(true);
  }, []);

  const exitGuestMode = useCallback((target: GuestExitScreen = 'Welcome') => {
    setGuestExitScreen(target);
    setIsGuest(false);
  }, []);

  const signOut = useCallback(async () => {
    clearPendingLink();
    // This phone stops getting the account's pushes: drop the token from the
    // profile, then retire it so the next sign-in here gets a fresh one and an
    // admin push can't reach a phone now signed in as a customer.
    await updateMe({fcmToken: null}).catch(() => {});
    await fbMessaging()
      .deleteToken()
      .catch(() => {});
    if (Env.googleWebClientId) await GoogleSignin.signOut().catch(() => {});
    await fbAuth().signOut();
  }, [clearPendingLink]);

  const value: AuthContextValue = {
    initializing,
    user,
    isGuest,
    guestExitScreen,
    enterGuestMode,
    exitGuestMode,
    profile,
    availableRoles,
    activeRole,
    canSwitchRole: availableRoles.length > 1,
    setActiveRole,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    signInWithApple,
    pendingLink,
    cancelPendingLink: clearPendingLink,
    sendPasswordReset,
    refreshProfile: loadProfile,
    setProfile,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}

/** Firebase auth error codes → plain sentences for the sign-in screens. */
export function authErrorMessage(err: unknown): string {
  if (err instanceof AccountLinkError) return linkMessage(err);
  const code = (err as {code?: string})?.code ?? '';
  switch (code) {
    case 'auth/invalid-email':
      return 'That email address doesn’t look right.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email or password is incorrect.';
    case 'auth/email-already-in-use':
      return 'That email already has an account. Sign in instead.';
    case 'auth/weak-password':
      return 'Use at least 6 characters for your password.';
    case 'auth/too-many-requests':
      return 'Too many tries. Wait a minute and try again.';
    case 'auth/network-request-failed':
      return 'No connection. Check your network and try again.';
    default:
      return toApiError(err).message || 'Something went wrong. Try again.';
  }
}

const PROVIDER_NAME: Record<string, string> = {
  apple: 'Apple',
  google: 'Google',
  'apple.com': 'Apple',
  'google.com': 'Google',
  password: 'your email and password',
};

/** Tells the person how to finish connecting a social sign-in. */
export function linkMessage(info: PendingLinkInfo): string {
  const adding = PROVIDER_NAME[info.provider];
  const existing = info.methods.find((m) => m !== `${info.provider}.com`);
  const who = info.email
    ? `${info.email} already has an account`
    : 'That email already has an account';
  if (existing && existing !== 'password') {
    return `${who}. Continue with ${
      PROVIDER_NAME[existing] ?? existing
    } once and we’ll connect ${adding} to it.`;
  }
  return `${who}. Sign in with your password once and we’ll connect ${adding} to it.`;
}
