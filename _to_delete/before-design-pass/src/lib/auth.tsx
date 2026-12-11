import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {fbAuth, FirebaseUser} from '@/config/firebase';
import type {Role, UserProfile} from '@/types/models';
import {getMe, updateMe} from '@/services/account';
import {api, onAdminDenied, toApiError} from '@/lib/api';
import {getItem, setItem, StorageKeys} from '@/lib/storage';

/** Which auth screen to land on after leaving guest mode. */
export type GuestExitScreen = 'Welcome' | 'SignIn' | 'SignUp';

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

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      await fbAuth().signInWithEmailAndPassword(email.trim(), password);
    },
    [],
  );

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
    await fbAuth().signOut();
  }, []);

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
