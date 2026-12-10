// Contract Error-code to user-friendly UI message mapping (implements 02_FRONTEND.md §6.5)
import { ApiError } from '@/types/api';

export function getApiErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'TOKEN_EXPIRED':
      case 'UNAUTHENTICATED':
        return 'Session expired. Please log in again.';
      case 'FORBIDDEN':
        return "You don't have permission for that action.";
      case 'NOT_ASSIGNED':
        return "This item isn't assigned to your store.";
      case 'NOT_OWNER':
        return "You don't own this item.";
      case 'INVALID_STATE_TRANSITION': {
        const current = (error.details?.current_status as string) || 'current';
        return `That step isn't allowed right now (current status: ${current}).`;
      }
      case 'TRANSFER_INVALID':
        return 'This transfer QR code is invalid or no longer exists.';
      case 'TRANSFER_EXPIRED':
        return 'This transfer QR has expired. Ask the seller to generate a new one.';
      case 'TRANSFER_ALREADY_USED':
        return 'This transfer was already claimed or cancelled.';
      case 'CANNOT_CLAIM_OWN':
        return "You can't claim your own item.";
      case 'INVALID_QR_FORMAT': {
        const hint = error.details?.hint as string | undefined;
        if (hint === 'TRANSFER_QR') {
          return "That's a transfer QR — open P2P Resale → Claim Transfer to scan it.";
        }
        return hint ? `Invalid QR format (${hint}).` : "That isn't a valid VeriTwin QR code.";
      }
      case 'WATERMARK_LOW_CONFIDENCE':
        return error.message || "Couldn't read the watermark logo mark with high confidence.";
      case 'IMAGE_SERVICE_UNAVAILABLE':
        return 'Logo scanning is temporarily unavailable. Please switch to QR mode.';
      case 'RATE_LIMITED':
        return 'Too many attempts. Please wait a moment and try again.';
      case 'CONFLICT':
        return error.message || 'A record with this identifier already exists.';
      case 'RESOURCE_IN_CIRCULATION':
        return (
          error.message ||
          'Some units are already in retail or consumer custody. Confirm force delete to purge anyway.'
        );
      case 'VALIDATION_ERROR':
        return error.message || 'Please check the form fields and try again.';
      case 'NOT_FOUND':
        return error.message || 'The requested resource was not found.';
      default:
        return error.message || 'An unexpected error occurred.';
    }
  }

  if (error instanceof Error) {
    if (error.message.includes('Network Error') || error.message.includes('timeout')) {
      return "Can't reach server. Please check your Wi-Fi and API URL.";
    }
    return error.message;
  }

  return 'An unexpected error occurred. Please try again.';
}
