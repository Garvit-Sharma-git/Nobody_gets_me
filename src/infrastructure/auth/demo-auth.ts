import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AuthResult, AuthService, AuthUser } from '@/application/ports/auth';
import { createSessionCell } from '@/infrastructure/auth/session-cell';

const KEY = 'ngm.demo-account';
const OK: AuthResult = { ok: true };

const cell = createSessionCell();
let loading: Promise<void> | null = null;

const signIn = async (user: AuthUser) => {
  cell.set(user);
  await AsyncStorage.setItem(KEY, JSON.stringify(user)).catch(() => {});
};

const demoUser = (email: string, adultConfirmedAt: string | null = null): AuthUser => ({
  id: `demo-${email}`,
  email,
  adultConfirmedAt,
});

/**
 * Accounts for when no backend is configured, clearly labelled as a demo: nothing leaves the
 * phone, any email and password work, and no email needs confirming.
 */
export const demoAuth: AuthService = {
  kind: 'demo',
  loaded: cell.loaded,
  user: cell.user,
  pendingEmail: cell.pending,
  watch: cell.watch,

  load() {
    loading ??= (async () => {
      try {
        const saved = await AsyncStorage.getItem(KEY);
        cell.set(saved ? (JSON.parse(saved) as AuthUser) : null);
      } catch {
        cell.set(null);
      } finally {
        cell.markLoaded();
      }
    })();
    return loading;
  },

  async signUp(email, _password, adultConfirmedAt) {
    await signIn(demoUser(email, adultConfirmedAt));
    return { ok: true, needsConfirmation: false };
  },
  resendConfirmation: async () => OK,
  checkConfirmation: async () => OK,
  async logIn(email) {
    await signIn(demoUser(email));
    return OK;
  },
  async continueWithGoogle(adultConfirmedAt) {
    await signIn(demoUser('google@demo.example', adultConfirmedAt));
    return OK;
  },
  sendPasswordReset: async () => OK,
  async logOut() {
    cell.set(null);
    await AsyncStorage.removeItem(KEY).catch(() => {});
  },
  async deleteAccount() {
    await this.logOut();
    return OK;
  },
};
