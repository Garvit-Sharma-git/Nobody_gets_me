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
 * phone, any email and password work, and no code is needed.
 */
export const demoAuth: AuthService = {
  kind: 'demo',
  loaded: cell.loaded,
  user: cell.user,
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
    return { ok: true, needsCode: false };
  },
  confirmSignUp: async () => OK,
  resendSignUpCode: async () => OK,
  async logIn(email) {
    await signIn(demoUser(email));
    return OK;
  },
  async continueWithGoogle(adultConfirmedAt) {
    await signIn(demoUser('google@demo.example', adultConfirmedAt));
    return OK;
  },
  completeRedirect: async () => OK,
  sendResetCode: async () => OK,
  async resetPassword(email, code) {
    if (!/^\d{6}$/.test(code)) {
      return { ok: false, error: 'invalid-code' };
    }
    await signIn(demoUser(email));
    return OK;
  },
  async logOut() {
    cell.set(null);
    await AsyncStorage.removeItem(KEY).catch(() => {});
  },
  async deleteAccount() {
    await this.logOut();
    return OK;
  },
};
