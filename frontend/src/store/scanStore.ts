import { create } from 'zustand';
import { ScanResultData, LowConfidenceDetails } from '@/types/api';

interface ScanState {
  currentResult: ScanResultData | null;
  lowConfidenceStreak: number;
  fallbackModalVisible: boolean;
  fallbackDetails: LowConfidenceDetails | null;
  fallbackMessage: string | null;
  busy: boolean;
  setResult: (result: ScanResultData) => void;
  clearResult: () => void;
  recordLowConfidence: (details: LowConfidenceDetails, message: string) => void;
  resetLowConfidenceStreak: () => void;
  dismissFallbackModal: () => void;
  setBusy: (busy: boolean) => void;
}

export const useScanStore = create<ScanState>((set) => ({
  currentResult: null,
  lowConfidenceStreak: 0,
  fallbackModalVisible: false,
  fallbackDetails: null,
  fallbackMessage: null,
  busy: false,

  setResult: (result) =>
    set({
      currentResult: result,
      lowConfidenceStreak: 0,
      fallbackModalVisible: false,
      fallbackDetails: null,
      fallbackMessage: null,
      busy: false,
    }),

  clearResult: () =>
    set({
      currentResult: null,
      busy: false,
    }),

  recordLowConfidence: (details, message) =>
    set((state) => ({
      lowConfidenceStreak: state.lowConfidenceStreak + 1,
      fallbackModalVisible: true,
      fallbackDetails: details,
      fallbackMessage: message,
      busy: false,
    })),

  resetLowConfidenceStreak: () =>
    set({
      lowConfidenceStreak: 0,
      fallbackModalVisible: false,
      fallbackDetails: null,
      fallbackMessage: null,
    }),

  dismissFallbackModal: () =>
    set({
      fallbackModalVisible: false,
      fallbackDetails: null,
      fallbackMessage: null,
    }),

  setBusy: (busy) => set({ busy }),
}));
