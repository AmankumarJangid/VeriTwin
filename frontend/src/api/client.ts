import axios, { AxiosError, AxiosRequestConfig, InternalAxiosRequestConfig } from 'axios';
import { Platform } from 'react-native';
import { storage } from '@/utils/storage';
import { logger } from '@/utils/logger';
import { ApiError, ApiResponse, AuthTokens } from '@/types/api';

const TOKEN_KEY = 'vt_access_token';
const REFRESH_TOKEN_KEY = 'vt_refresh_token';

function resolveBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl) {
    if (Platform.OS === 'android' && envUrl.includes('localhost')) {
      return envUrl.replace('localhost', '10.0.2.2');
    }
    return envUrl;
  }
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:4000/api';
  }
  return 'http://localhost:4000/api';
}

export const API_BASE_URL = resolveBaseUrl();

// eslint-disable-next-line import/no-named-as-default-member
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let isRefreshing = false;
let failedQueue: {
  resolve: (value: string) => void;
  reject: (error: unknown) => void;
}[] = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else if (token) {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

interface TimedAxiosRequestConfig extends InternalAxiosRequestConfig {
  _startTime?: number;
  _retry?: boolean;
}

// Request Interceptor: Attach Bearer Token & Log Request
apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const timedConfig = config as TimedAxiosRequestConfig;
    timedConfig._startTime = Date.now();

    const token = await storage.getItem(TOKEN_KEY);
    if (token && timedConfig.headers) {
      timedConfig.headers.Authorization = `Bearer ${token}`;
    }

    if (timedConfig.data instanceof FormData && timedConfig.headers) {
      if (Platform.OS === 'web') {
        if (typeof timedConfig.headers.delete === 'function') {
          timedConfig.headers.delete('Content-Type');
        } else {
          delete timedConfig.headers['Content-Type'];
        }
      } else {
        timedConfig.headers['Content-Type'] = 'multipart/form-data';
      }
    }

    const fullUrl = `${timedConfig.baseURL || ''}${timedConfig.url || ''}`;
    logger.apiReq(timedConfig.method || 'GET', fullUrl, timedConfig.data);

    return timedConfig;
  },
  (error) => {
    logger.error('Request setup error', error);
    return Promise.reject(error);
  }
);

// Response Interceptor: Handle Token Refresh & API Error unwrapping
apiClient.interceptors.response.use(
  (response) => {
    const timedConfig = response.config as TimedAxiosRequestConfig;
    const durationMs = Date.now() - (timedConfig._startTime || Date.now());
    const fullUrl = `${timedConfig.baseURL || ''}${timedConfig.url || ''}`;

    const responseReqId = response.headers?.['x-request-id'] as string | undefined;

    logger.apiRes(
      response.status,
      durationMs,
      timedConfig.method || 'GET',
      fullUrl,
      response.data,
      responseReqId
    );

    const payload = response.data;
    if (payload && typeof payload === 'object' && payload.success === false) {
      const err = payload.error || {};
      throw new ApiError(
        err.code || 'UNKNOWN_ERROR',
        err.message || 'An unexpected error occurred',
        err.details,
        response.status,
        err.request_id || responseReqId
      );
    }
    return response;
  },
  async (error: AxiosError<any>) => {
    const originalRequest = error.config as TimedAxiosRequestConfig;
    const durationMs = originalRequest?._startTime
      ? Date.now() - originalRequest._startTime
      : 0;
    const fullUrl = originalRequest
      ? `${originalRequest.baseURL || ''}${originalRequest.url || ''}`
      : 'UNKNOWN_URL';
    const method = originalRequest?.method || 'GET';

    const status = error.response?.status;
    const errorData = error.response?.data?.error;
    const errorCode = errorData?.code;
    const requestId =
      (errorData?.request_id as string | undefined) ||
      (error.response?.headers?.['x-request-id'] as string | undefined);

    logger.apiErr(status, durationMs, method, fullUrl, errorData || error.message, requestId);

    // Handle 401 TOKEN_EXPIRED with silent refresh
    if (status === 401 && errorCode === 'TOKEN_EXPIRED' && originalRequest && !originalRequest._retry) {
      logger.auth('Access token expired (401 TOKEN_EXPIRED). Attempting silent refresh...');

      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((newToken) => {
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
          }
          return apiClient(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = await storage.getItem(REFRESH_TOKEN_KEY);
      if (Platform.OS !== 'web' && !refreshToken) {
        logger.auth('No refresh token found in storage. Aborting refresh.');
        processQueue(new Error('No refresh token available'), null);
        isRefreshing = false;
        await storage.removeItem(TOKEN_KEY);
        await storage.removeItem(REFRESH_TOKEN_KEY);
        return Promise.reject(new ApiError('UNAUTHENTICATED', 'Session expired. Please log in again.', {}, 401));
      }

      try {
        const refreshResponse = await axios.post<ApiResponse<{ tokens: AuthTokens }>>(
          `${API_BASE_URL}/auth/refresh`,
          refreshToken ? { refresh_token: refreshToken } : {},
          { withCredentials: true }
        );

        const newTokens = refreshResponse.data.data.tokens;
        await storage.setItem(TOKEN_KEY, newTokens.access_token);
        if (newTokens.refresh_token) {
          await storage.setItem(REFRESH_TOKEN_KEY, newTokens.refresh_token);
        }

        logger.auth('Silent token refresh succeeded. Retrying queued requests.');
        processQueue(null, newTokens.access_token);

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newTokens.access_token}`;
        }
        return apiClient(originalRequest);
      } catch (refreshErr) {
        logger.auth('Silent token refresh failed. Wiping tokens and logging out.', refreshErr);
        processQueue(refreshErr, null);
        await storage.removeItem(TOKEN_KEY);
        await storage.removeItem(REFRESH_TOKEN_KEY);
        return Promise.reject(
          new ApiError('TOKEN_EXPIRED', 'Your session has expired. Please log in again.', {}, 401)
        );
      } finally {
        isRefreshing = false;
      }
    }

    // Standard API error normalization
    if (error.response?.data?.error) {
      const err = error.response.data.error;
      return Promise.reject(
        new ApiError(err.code || 'API_ERROR', err.message || error.message, err.details, status)
      );
    }

    // Network error
    if (error.request && !error.response) {
      return Promise.reject(
        new ApiError(
          'NETWORK_ERROR',
          `Unable to connect to server at ${API_BASE_URL}. Ensure backend is running.`,
          {},
          0
        )
      );
    }

    return Promise.reject(
      new ApiError('UNKNOWN_ERROR', error.message || 'Something went wrong', {}, status)
    );
  }
);

// Typed API Helpers
export const api = {
  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const res = await apiClient.get<ApiResponse<T>>(url, config);
    return res.data.data;
  },

  async post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    const res = await apiClient.post<ApiResponse<T>>(url, data, config);
    return res.data.data;
  },

  async patch<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    const res = await apiClient.patch<ApiResponse<T>>(url, data, config);
    return res.data.data;
  },

  async delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const res = await apiClient.delete<ApiResponse<T>>(url, config);
    return res.data.data;
  },
};
