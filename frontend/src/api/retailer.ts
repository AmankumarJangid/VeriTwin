import { api } from './client';
import { AllowedAction, ApiResponse, TwinStatus, TwinView } from '@/types/api';

export interface RetailerTwinItem {
  twin_id: string;
  serial_number: string;
  status: TwinStatus;
  product: {
    name: string;
    sku: string;
    mrp: number;
  };
  dispatched_at: string | null;
  received_at: string | null;
}

export interface RetailerInventoryData {
  twins: RetailerTwinItem[];
  counts: {
    IN_TRANSIT: number;
    IN_RETAIL: number;
  };
}

export interface RetailerSaleItem {
  twin_id: string;
  serial_number: string;
  product_name: string;
  consumer_name: string;
  sale_price: number;
  invoice_no: string;
  sold_at: string;
}

export interface ConsumerLookupResult {
  consumer: {
    user_id: string;
    full_name: string;
    email_masked: string;
  };
}

export interface RetailerTwinDetailResponse {
  twin: TwinView;
  role_view: 'FULL' | 'LIMITED';
  allowed_actions: AllowedAction[];
}

export const retailerApi = {
  async getInventory(params?: {
    status?: 'IN_TRANSIT' | 'IN_RETAIL';
    q?: string;
    page?: number;
    limit?: number;
  }): Promise<RetailerInventoryData> {
    const query = new URLSearchParams();
    if (params?.status) query.append('status', params.status);
    if (params?.q) query.append('q', params.q);
    if (params?.page) query.append('page', params.page.toString());
    if (params?.limit) query.append('limit', params.limit.toString());

    const queryString = query.toString() ? `?${query.toString()}` : '';
    const res = await api.get<RetailerInventoryData>(`/retailer/inventory${queryString}`);
    return res;
  },

  async getTwin(twinId: string): Promise<RetailerTwinDetailResponse> {
    const res = await api.get<RetailerTwinDetailResponse>(`/products/twins/${twinId}`);
    return res;
  },

  async createEvent(
    twinId: string,
    eventType: 'RECEIVED_AT_RETAIL' | 'INSPECTED',
    notes?: string,
    metadata?: Record<string, unknown>
  ): Promise<unknown> {
    const res = await api.post(`/retailer/twins/${twinId}/events`, {
      event_type: eventType,
      notes,
      metadata,
    });
    return res;
  },

  async lookupConsumer(email: string): Promise<ConsumerLookupResult> {
    const res = await api.get<ConsumerLookupResult>(
      `/retailer/consumers/lookup?email=${encodeURIComponent(email)}`
    );
    return res;
  },

  async sellTwin(
    twinId: string,
    payload: {
      consumer_id: string;
      sale_price: number;
      invoice_no: string;
      notes?: string;
    }
  ): Promise<unknown> {
    const res = await api.post(`/retailer/twins/${twinId}/sell`, payload);
    return res;
  },

  async getSales(params?: {
    page?: number;
    limit?: number;
  }): Promise<{ sales: RetailerSaleItem[]; meta?: ApiResponse<unknown>['meta'] }> {
    const query = new URLSearchParams();
    if (params?.page) query.append('page', params.page.toString());
    if (params?.limit) query.append('limit', params.limit.toString());

    const queryString = query.toString() ? `?${query.toString()}` : '';
    const res = await api.get<{ sales: RetailerSaleItem[] }>(`/retailer/sales${queryString}`);
    return {
      sales: res.sales || [],
    };
  },
};
