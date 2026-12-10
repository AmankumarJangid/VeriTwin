import { api } from './client';
import {
  AuthResponseData,
  AuthTokens,
  LoginRequest,
  RegisterRequest,
  User,
} from '@/types/api';

export const authApi = {
  login: async (payload: LoginRequest): Promise<AuthResponseData> => {
    return api.post<AuthResponseData>('/auth/login', payload);
  },

  register: async (payload: RegisterRequest): Promise<AuthResponseData> => {
    return api.post<AuthResponseData>('/auth/register', payload);
  },

  refresh: async (refreshToken?: string): Promise<{ tokens: AuthTokens }> => {
    return api.post<{ tokens: AuthTokens }>(
      '/auth/refresh',
      refreshToken ? { refresh_token: refreshToken } : {}
    );
  },

  logout: async (refreshToken?: string): Promise<{ logged_out: boolean }> => {
    return api.post<{ logged_out: boolean }>(
      '/auth/logout',
      refreshToken ? { refresh_token: refreshToken } : {}
    );
  },

  me: async (): Promise<{ user: User }> => {
    return api.get<{ user: User }>('/auth/me');
  },
};
