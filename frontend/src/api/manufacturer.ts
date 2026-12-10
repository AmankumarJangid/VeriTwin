import { api, apiClient } from './client';
import {
  ApiResponse,
  Product,
  ProductCategory,
  CreateProductDto,
  UpdateProductDto,
  ProductDetailData,
  BatchWithCount,
  CreateBatchDto,
  RetailerListItem,
  CreateTwinsResponseData,
  ManufacturerTwinListItem,
  TwinDetailData,
  AppendEventDto,
  AppendEventResponseData,
  IntegrityCheckResult,
  BulkEventDto,
  BulkEventResponseData,
  TwinStatus,
  AnalyticsOverviewData,
  AuditEventItem,
  LifecycleEventType,
  DeleteProductResponseData,
  DeleteBatchResponseData,
  DeleteTwinResponseData,
} from '@/types/api';

export const manufacturerApi = {
  // Products
  async getProducts(params?: {
    page?: number;
    limit?: number;
    q?: string;
    category?: ProductCategory;
  }): Promise<{ products: Product[]; meta?: ApiResponse<unknown>['meta'] }> {
    const query = new URLSearchParams();
    if (params?.page) query.append('page', params.page.toString());
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.q) query.append('q', params.q);
    if (params?.category) query.append('category', params.category);

    const queryString = query.toString() ? `?${query.toString()}` : '';
    const res = await api.get<{ products: Product[] }>(`/manufacturer/products${queryString}`);
    return {
      products: res.products || [],
    };
  },

  async getProduct(productId: string): Promise<ProductDetailData> {
    const res = await api.get<ProductDetailData>(`/manufacturer/products/${productId}`);
    return res;
  },

  async createProduct(dto: CreateProductDto): Promise<Product> {
    const res = await api.post<{ product: Product }>('/manufacturer/products', dto);
    return res.product;
  },

  async updateProduct(productId: string, dto: UpdateProductDto): Promise<Product> {
    const res = await api.patch<{ product: Product }>(`/manufacturer/products/${productId}`, dto);
    return res.product;
  },

  // Batches
  async getBatches(params?: {
    page?: number;
    limit?: number;
    product_id?: string;
  }): Promise<{ batches: BatchWithCount[]; meta?: ApiResponse<unknown>['meta'] }> {
    const query = new URLSearchParams();
    if (params?.page) query.append('page', params.page.toString());
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.product_id) query.append('product_id', params.product_id);

    const queryString = query.toString() ? `?${query.toString()}` : '';
    const res = await api.get<{ batches: BatchWithCount[] }>(`/manufacturer/batches${queryString}`);
    return {
      batches: res.batches || [],
    };
  },

  async createBatch(dto: CreateBatchDto): Promise<BatchWithCount> {
    const res = await api.post<{ batch: BatchWithCount }>('/manufacturer/batches', dto);
    return res.batch;
  },

  // Retailers (for dispatch dropdown in F3/F4)
  async getRetailers(): Promise<RetailerListItem[]> {
    const res = await api.get<{ retailers: RetailerListItem[] }>('/manufacturer/retailers');
    return res.retailers || [];
  },

  // Digital Twins (Milestone F3)
  async createTwins(formData: FormData): Promise<CreateTwinsResponseData> {
    const res = await apiClient.post<ApiResponse<CreateTwinsResponseData>>(
      '/manufacturer/twins',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return res.data.data;
  },

  async getTwins(params?: {
    page?: number;
    limit?: number;
    status?: TwinStatus;
    product_id?: string;
    batch_id?: string;
    q?: string;
  }): Promise<{ twins: ManufacturerTwinListItem[]; meta?: ApiResponse<unknown>['meta'] }> {
    const query = new URLSearchParams();
    if (params?.page) query.append('page', params.page.toString());
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.status) query.append('status', params.status);
    if (params?.product_id) query.append('product_id', params.product_id);
    if (params?.batch_id) query.append('batch_id', params.batch_id);
    if (params?.q) query.append('q', params.q);

    const queryString = query.toString() ? `?${query.toString()}` : '';
    const res = await apiClient.get<ApiResponse<{ twins: ManufacturerTwinListItem[] }>>(
      `/manufacturer/twins${queryString}`
    );
    return {
      twins: res.data.data?.twins || [],
      meta: res.data.meta,
    };
  },

  async getTwin(twinId: string): Promise<TwinDetailData> {
    const res = await api.get<TwinDetailData>(`/manufacturer/twins/${twinId}`);
    return res;
  },

  async appendTwinEvent(twinId: string, dto: AppendEventDto): Promise<AppendEventResponseData> {
    const res = await api.post<AppendEventResponseData>(`/manufacturer/twins/${twinId}/events`, dto);
    return res;
  },

  async checkTwinIntegrity(twinId: string): Promise<IntegrityCheckResult> {
    const res = await api.get<IntegrityCheckResult>(`/manufacturer/twins/${twinId}/integrity`);
    return res;
  },

  async bulkBatchEvents(batchId: string, dto: BulkEventDto): Promise<BulkEventResponseData> {
    const res = await api.post<BulkEventResponseData>(`/manufacturer/batches/${batchId}/events`, dto);
    return res;
  },

  async getAnalyticsOverview(days: 7 | 30 | 90 = 30): Promise<AnalyticsOverviewData> {
    const res = await api.get<AnalyticsOverviewData>(`/manufacturer/analytics/overview?days=${days}`);
    return res;
  },

  async getAuditFeed(params?: {
    page?: number;
    limit?: number;
    twin_id?: string;
    event_type?: LifecycleEventType;
  }): Promise<{ events: AuditEventItem[]; meta?: ApiResponse<unknown>['meta'] }> {
    const query = new URLSearchParams();
    if (params?.page) query.append('page', params.page.toString());
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.twin_id) query.append('twin_id', params.twin_id);
    if (params?.event_type) query.append('event_type', params.event_type);

    const queryString = query.toString() ? `?${query.toString()}` : '';
    const res = await apiClient.get<ApiResponse<{ events: AuditEventItem[] }>>(
      `/manufacturer/audit${queryString}`
    );
    return {
      events: res.data.data?.events || [],
      meta: res.data.meta,
    };
  },

  async deleteProduct(
    productId: string,
    options?: { force?: boolean }
  ): Promise<DeleteProductResponseData> {
    const q = options?.force ? '?force=true' : '';
    const res = await api.delete<DeleteProductResponseData>(`/manufacturer/products/${productId}${q}`);
    return res;
  },

  async deleteBatch(
    batchId: string,
    options?: { force?: boolean }
  ): Promise<DeleteBatchResponseData> {
    const q = options?.force ? '?force=true' : '';
    const res = await api.delete<DeleteBatchResponseData>(`/manufacturer/batches/${batchId}${q}`);
    return res;
  },

  async deleteTwin(
    twinId: string,
    options?: { force?: boolean }
  ): Promise<DeleteTwinResponseData> {
    const q = options?.force ? '?force=true' : '';
    const res = await api.delete<DeleteTwinResponseData>(`/manufacturer/twins/${twinId}${q}`);
    return res;
  },
};

