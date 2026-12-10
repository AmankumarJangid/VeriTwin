// VeriTwin Shared Contract Types (mirrors 00_SHARED_CONTRACT.md 1:1)

export type UserRole = 'MANUFACTURER' | 'RETAILER' | 'CONSUMER';

export type ProductCategory = 'WATCH' | 'APPAREL' | 'FOOTWEAR' | 'ACCESSORY' | 'OTHER';

export type TwinStatus = 'MANUFACTURED' | 'QA_PASSED' | 'IN_TRANSIT' | 'IN_RETAIL' | 'SOLD';

export type LifecycleEventType =
  | 'MANUFACTURED'
  | 'QA_PASSED'
  | 'DISPATCHED_TO_RETAIL'
  | 'RECEIVED_AT_RETAIL'
  | 'INSPECTED'
  | 'FIRST_SALE'
  | 'RESOLD';

export type VerificationMethod = 'WATERMARK' | 'QR';

export type ScanVerdict = 'GENUINE' | 'FAKE' | 'ALREADY_CLAIMED';

export type TransferStatus = 'PENDING' | 'CLAIMED' | 'EXPIRED' | 'CANCELLED';

export type AllowedAction =
  | 'APPEND_EVENT'
  | 'RECEIVE'
  | 'INSPECT'
  | 'SELL'
  | 'INITIATE_TRANSFER';

export interface User {
  id?: string;
  user_id: string;
  full_name: string;
  email: string;
  role: UserRole;
  organization_name: string | null;
  created_at: string;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  full_name: string;
  email: string;
  password: string;
  role?: UserRole;
  organization_name?: string;
  invite_code?: string;
}

export interface AuthResponseData {
  user: User;
  tokens: AuthTokens;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    total_pages?: number;
  };
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
    request_id?: string;
  };
}

export class ApiError extends Error {
  code: string;
  details?: Record<string, unknown>;
  status?: number;
  requestId?: string;

  constructor(
    code: string,
    message: string,
    details?: Record<string, unknown>,
    status?: number,
    requestId?: string
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.details = details;
    this.status = status;
    this.requestId = requestId;
  }
}

// Product, Batch, Twin, and Event interfaces for future milestones
export interface Product {
  product_id: string;
  sku: string;
  name: string;
  brand: string;
  category: ProductCategory;
  mrp: number | string;
  currency: string;
  material: string | null;
  specs: Record<string, unknown>;
  description: string | null;
  created_at: string;
}

export interface CreateProductDto {
  sku: string;
  name: string;
  brand: string;
  category: ProductCategory;
  mrp: number;
  currency?: string;
  material?: string;
  specs?: Record<string, unknown>;
  description?: string;
}

export interface UpdateProductDto {
  name?: string;
  mrp?: number;
  material?: string;
  specs?: Record<string, unknown>;
  description?: string;
}

export interface Batch {
  batch_id: string;
  batch_no: string;
  product_id: string;
  planned_quantity: number;
  manufactured_on: string;
  factory_location: string | null;
  notes?: string | null;
  created_at: string;
}

export interface BatchWithCount extends Batch {
  twins_count?: number;
}

export interface CreateBatchDto {
  product_id: string;
  batch_no: string;
  planned_quantity: number;
  manufactured_on: string;
  factory_location?: string;
  notes?: string;
}

export interface ProductStats {
  twins_total: number | string;
  sold: number | string;
  in_retail: number | string;
}

export interface ProductDetailData {
  product: Product;
  stats: ProductStats;
}

export interface RetailerListItem {
  user_id: string;
  organization_name: string;
  email: string;
}

export interface TimelineEvent {
  event_id: string;
  event_type: LifecycleEventType;
  from_status: TwinStatus | null;
  to_status: TwinStatus;
  actor: {
    user_id: string | null;
    display: string;
    role: UserRole;
  };
  notes?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
  event_hash: string;
}

export interface TwinView {
  twin_id: string;
  serial_number: string;
  twin_code?: string;
  status: TwinStatus;
  product: Product;
  batch: Batch;
  current_retailer: {
    user_id: string;
    organization_name: string;
  } | null;
  owner: {
    user_id: string;
    full_name: string;
  } | null;
  claimed_at: string | null;
  timeline: TimelineEvent[];
}

export interface LimitedTwinView {
  serial_number: string;
  status: 'SOLD';
  claimed_at: string;
  product: {
    name: string;
    brand: string;
    sku: string;
  };
}

export interface CreatedTwin {
  twin_id: string;
  serial_number: string;
  twin_code: string;
  status: TwinStatus;
  watermarked_logo_url: string;
  fallback_qr_url: string;
  fallback_qr_payload: string;
  created_at: string;
}

export interface CreateTwinsResponseData {
  count: number;
  twins: CreatedTwin[];
}

export interface ManufacturerTwinListItem {
  twin_id: string;
  serial_number: string;
  status: TwinStatus;
  product: {
    name: string;
    sku: string;
  };
  batch_no: string;
  current_retailer_name: string | null;
  owner_name: string | null;
  created_at: string;
}

export interface TwinDetailData {
  twin: TwinView;
  assets: {
    watermarked_logo_url: string;
    fallback_qr_url: string;
    fallback_qr_payload: string;
  };
}

export interface AppendEventDto {
  event_type: LifecycleEventType;
  notes?: string;
  metadata?: Record<string, unknown>;
}

export interface AppendEventResponseData {
  event: TimelineEvent;
  twin_status: TwinStatus;
}

export interface IntegrityCheckResult {
  valid: boolean;
  events_checked: number;
  broken_at_event_id: string | null;
}

export interface BulkEventDto {
  event_type: LifecycleEventType;
  notes?: string;
  retailer_id?: string;
}

export interface BulkEventResponseData {
  updated: number;
  skipped: {
    twin_id: string;
    reason: string;
    current_status: TwinStatus;
  }[];
}

export interface ScanResultData {
  scan_id: string;
  verdict: ScanVerdict;
  verification_method: VerificationMethod;
  confidence: number;
  is_owner: boolean;
  role_view: 'FULL' | 'LIMITED' | 'NONE';
  allowed_actions: AllowedAction[];
  twin: TwinView | LimitedTwinView | null;
  reason?: string;
  message: string;
}

export interface LowConfidenceDetails {
  confidence: number;
  threshold: number;
  fallback_required: boolean;
  suggested_action: 'SWITCH_TO_QR';
  scan_id: string;
}

export interface VaultItem {
  twin_id: string;
  serial_number: string;
  product: {
    name: string;
    brand: string;
    mrp: number;
  };
  acquired_at: string;
  acquired_via: 'FIRST_SALE' | 'RESOLD';
  has_active_transfer: boolean;
}

export interface ConsumerVaultData {
  items: VaultItem[];
}

export interface ConsumerVaultDetailData {
  twin: TwinView;
}

export interface CreateTransferResponseData {
  transfer_id: string;
  twin_id: string;
  qr_payload: string;
  status: TransferStatus;
  ttl_seconds: number;
  expires_at: string;
}

export interface TransferStatusResponseData {
  transfer_id: string;
  status: TransferStatus;
  expires_at: string;
  claimed_at: string | null;
}

export interface CancelTransferResponseData {
  transfer_id: string;
  status: TransferStatus;
}

export interface ClaimTransferResponseData {
  twin: TwinView;
  transferred_at: string;
  event: TimelineEvent;
}

export interface AnalyticsCloneAlert {
  twin_id: string;
  serial_number: string;
  already_claimed_scans: number;
  last_seen: string;
}

export interface AnalyticsScansPerDay {
  date: string;
  watermark: number;
  qr: number;
  fake: number;
}

export interface AnalyticsOverviewData {
  totals: {
    products: number;
    batches: number;
    twins: number;
    scans: number;
  };
  status_breakdown: Record<TwinStatus, number>;
  verification_methods: {
    WATERMARK: number;
    QR: number;
    fallback_rate: number;
  };
  verdicts: {
    GENUINE: number;
    FAKE: number;
    ALREADY_CLAIMED: number;
  };
  clone_alerts: AnalyticsCloneAlert[];
  scans_per_day: AnalyticsScansPerDay[];
}

export interface AuditEventItem extends TimelineEvent {
  twin_id: string;
  serial_number: string;
}

export interface AuditFeedResponseData {
  events: AuditEventItem[];
}

export interface DeleteProductResponseData {
  deleted: boolean;
  product_id: string;
  sku: string;
  deleted_batches: number;
  deleted_twins: number;
}

export interface DeleteBatchResponseData {
  deleted: boolean;
  batch_id: string;
  batch_no: string;
  deleted_twins: number;
}

export interface DeleteTwinResponseData {
  deleted: boolean;
  twin_id: string;
  serial_number: string;
}





