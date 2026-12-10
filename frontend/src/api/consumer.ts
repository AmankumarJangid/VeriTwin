import { api, apiClient } from './client';
import {
  ApiResponse,
  CancelTransferResponseData,
  ClaimTransferResponseData,
  ConsumerVaultData,
  ConsumerVaultDetailData,
  CreateTransferResponseData,
  TransferStatusResponseData,
  VaultItem,
} from '@/types/api';

export type {
  VaultItem,
  ConsumerVaultData,
  ConsumerVaultDetailData,
  CreateTransferResponseData,
  TransferStatusResponseData,
  CancelTransferResponseData,
  ClaimTransferResponseData,
};

export const consumerApi = {
  async getVault(params?: {
    page?: number;
    limit?: number;
  }): Promise<{ items: VaultItem[]; meta?: ApiResponse<unknown>['meta'] }> {
    const query = new URLSearchParams();
    if (params?.page) query.append('page', params.page.toString());
    if (params?.limit) query.append('limit', params.limit.toString());

    const queryString = query.toString() ? `?${query.toString()}` : '';
    const res = await apiClient.get<ApiResponse<ConsumerVaultData>>(`/consumer/vault${queryString}`);
    return {
      items: res.data.data?.items || [],
      meta: res.data.meta,
    };
  },

  async getVaultItem(twinId: string): Promise<ConsumerVaultDetailData> {
    const res = await api.get<ConsumerVaultDetailData>(`/consumer/vault/${twinId}`);
    return res;
  },

  async createTransfer(twinId: string): Promise<CreateTransferResponseData> {
    const res = await api.post<CreateTransferResponseData>('/consumer/transfers', {
      twin_id: twinId,
    });
    return res;
  },

  async getTransferStatus(transferId: string): Promise<TransferStatusResponseData> {
    const res = await api.get<TransferStatusResponseData>(`/consumer/transfers/${transferId}`);
    return res;
  },

  async cancelTransfer(transferId: string): Promise<CancelTransferResponseData> {
    const res = await api.delete<CancelTransferResponseData>(`/consumer/transfers/${transferId}`);
    return res;
  },

  async claimTransfer(qrPayload: string): Promise<ClaimTransferResponseData> {
    const res = await api.post<ClaimTransferResponseData>('/consumer/transfers/claim', {
      qr_payload: qrPayload,
    });
    return res;
  },
};
