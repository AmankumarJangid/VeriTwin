import { Platform } from 'react-native';
import { api, apiClient } from './client';
import { ApiResponse, ScanResultData, TwinView, LimitedTwinView, AllowedAction } from '@/types/api';

function resolveImageFileMeta(imageUri: string): { filename: string; mimeType: 'image/jpeg' | 'image/png' } {
  const rawName = !imageUri.startsWith('data:') && !imageUri.startsWith('blob:')
    ? imageUri.split('?')[0].split('/').pop()
    : undefined;
  const filename = rawName && /\.(jpe?g|png)$/i.test(rawName) ? rawName : 'scan.jpg';
  const extMatch = /\.(\w+)$/i.exec(filename);
  const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
  const mimeType = ext === 'png' ? 'image/png' : 'image/jpeg';
  return { filename, mimeType };
}

export const scanApi = {
  /**
   * Primary verification via invisible watermark embedded in brand logo.
   * Multipart POST /products/scan-logo with 'image' file.
   */
  async scanLogo(imageUri: string, mockTwinCode?: string): Promise<ScanResultData> {
    const formData = new FormData();
    const { filename, mimeType } = resolveImageFileMeta(imageUri);

    if (Platform.OS === 'web') {
      const response = await fetch(imageUri);
      const blob = await response.blob();
      const normalizedType = blob.type === 'image/png' ? 'image/png' : 'image/jpeg';
      const normalizedName = normalizedType === 'image/png' ? 'scan.png' : filename;
      const file = new File([blob], normalizedName, { type: normalizedType });
      formData.append('image', file);
    } else {
      formData.append('image', {
        uri: imageUri,
        name: filename,
        type: mimeType,
      } as unknown as Blob);
    }

    const headers: Record<string, string> = {};
    if (mockTwinCode) {
      headers['x-mock-twin-code'] = mockTwinCode;
    }

    const res = await apiClient.post<ApiResponse<ScanResultData>>(
      '/products/scan-logo',
      formData,
      { headers }
    );

    return res.data.data;
  },

  /**
   * Fallback verification via HMAC-SHA256 signed QR code.
   * JSON POST /products/scan-qr with { qr_payload }
   */
  async scanQr(qrPayload: string): Promise<ScanResultData> {
    const res = await api.post<ScanResultData>('/products/scan-qr', {
      qr_payload: qrPayload,
    });
    return res;
  },

  /**
   * Refreshes twin view after actions or status transitions.
   * GET /products/twins/:twinId
   */
  async getTwin(twinId: string): Promise<{
    twin: TwinView | LimitedTwinView;
    role_view: 'FULL' | 'LIMITED';
    allowed_actions: AllowedAction[];
  }> {
    const res = await api.get<{
      twin: TwinView | LimitedTwinView;
      role_view: 'FULL' | 'LIMITED';
      allowed_actions: AllowedAction[];
    }>(`/products/twins/${twinId}`);
    return res;
  },
};
