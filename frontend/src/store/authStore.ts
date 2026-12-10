import { create } from 'zustand';
import { authApi } from '@/api/auth';
import { storage } from '@/utils/storage';
import { logger } from '@/utils/logger';
import { ApiError, AuthTokens, LoginRequest, RegisterRequest, User } from '@/types/api';

const TOKEN_KEY = 'vt_access_token';
const REFRESH_TOKEN_KEY = 'vt_refresh_token';

interface AuthState {
  user: User | null;
  tokens: AuthTokens | null;
  isAuthenticated: boolean;
  isInitialized: boolean;
  isLoading: boolean;
  error: string | null;

  login: (credentials: LoginRequest) => Promise<User>;
  register: (payload: RegisterRequest) => Promise<User>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<boolean>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  tokens: null,
  isAuthenticated: false,
  isInitialized: false,
  isLoading: false,
  error: null,

  login: async (credentials: LoginRequest) => {
    set({ isLoading: true, error: null });
    logger.auth(`Login attempt for ${credentials.email}`);

    try {
      const data = await authApi.login(credentials);
      
      // Persist tokens
      await storage.setItem(TOKEN_KEY, data.tokens.access_token);
      await storage.setItem(REFRESH_TOKEN_KEY, data.tokens.refresh_token);

      // Normalize user.user_id if needed
      const normalizedUser: User = {
        ...data.user,
        user_id: data.user.user_id || data.user.id || '',
      };

      set({
        user: normalizedUser,
        tokens: data.tokens,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });

      logger.auth(`Login successful: ${normalizedUser.full_name} (${normalizedUser.role})`, {
        userId: normalizedUser.user_id,
        org: normalizedUser.organization_name,
      });

      return normalizedUser;
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Invalid email or password. Please try again.';
      logger.auth(`Login failed for ${credentials.email}: ${message}`);
      set({ isLoading: false, error: message });
      throw err;
    }
  },

  register: async (payload: RegisterRequest) => {
    set({ isLoading: true, error: null });
    logger.auth(`Register attempt for ${payload.email} (${payload.role || 'CONSUMER'})`);

    try {
      const data = await authApi.register(payload);

      await storage.setItem(TOKEN_KEY, data.tokens.access_token);
      await storage.setItem(REFRESH_TOKEN_KEY, data.tokens.refresh_token);

      const normalizedUser: User = {
        ...data.user,
        user_id: data.user.user_id || data.user.id || '',
      };

      set({
        user: normalizedUser,
        tokens: data.tokens,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });

      logger.auth(`Registration successful: ${normalizedUser.full_name} (${normalizedUser.role})`);
      return normalizedUser;
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Registration failed. Please try again.';
      logger.auth(`Registration failed for ${payload.email}: ${message}`);
      set({ isLoading: false, error: message });
      throw err;
    }
  },

  logout: async () => {
    set({ isLoading: true });
    logger.auth('Logging out user...');

    try {
      const refreshToken = await storage.getItem(REFRESH_TOKEN_KEY);
      await authApi.logout(refreshToken || undefined).catch(() => {});
    } finally {
      await storage.removeItem(TOKEN_KEY);
      await storage.removeItem(REFRESH_TOKEN_KEY);
      set({
        user: null,
        tokens: null,
        isAuthenticated: false,
        isLoading: false,
        error: null,
      });
      logger.auth('User logged out and tokens wiped.');
    }
  },

  checkAuth: async () => {
    try {
      let token = await storage.getItem(TOKEN_KEY);
      if (!token) {
        // Attempt cookie-based session restoration on app launch
        try {
          const refreshData = await authApi.refresh();
          if (refreshData?.tokens?.access_token) {
            token = refreshData.tokens.access_token;
            await storage.setItem(TOKEN_KEY, refreshData.tokens.access_token);
            if (refreshData.tokens.refresh_token) {
              await storage.setItem(REFRESH_TOKEN_KEY, refreshData.tokens.refresh_token);
            }
          }
        } catch {
          // No cookie found or expired
        }
      }

      if (!token) {
        logger.auth('No saved session token found. Routing to login.');
        set({ isAuthenticated: false, user: null, isInitialized: true });
        return false;
      }

      logger.auth('Found session token. Verifying with GET /auth/me...');
      const { user } = await authApi.me();
      const normalizedUser: User = {
        ...user,
        user_id: user.user_id || user.id || '',
      };

      set({
        user: normalizedUser,
        isAuthenticated: true,
        isInitialized: true,
      });
      logger.auth(`Session restored: ${normalizedUser.full_name} (${normalizedUser.role})`);
      return true;
    } catch {
      logger.auth('Saved session token was invalid or expired. Cleared credentials.');
      await storage.removeItem(TOKEN_KEY);
      await storage.removeItem(REFRESH_TOKEN_KEY);
      set({
        user: null,
        tokens: null,
        isAuthenticated: false,
        isInitialized: true,
      });
      return false;
    }
  },

  clearError: () => set({ error: null }),
}));
