import { Alert, Platform } from 'react-native';
import { ApiError } from '@/types/api';
import { getApiErrorMessage } from '@/utils/errors';

/**
 * Cross-platform confirmation prompt for destructive database actions.
 */
export function confirmDestructiveAction(
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void
): void {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) {
      onConfirm();
    }
    return;
  }

  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}

/**
 * Shared two-step manufacturer cascade delete flow:
 * 1) Confirms initial delete and invokes performDelete(false).
 * 2) If backend responds with 409 RESOURCE_IN_CIRCULATION, prompts once more to force-purge active custody twins.
 */
export function runCascadeDeleteWithPrompt<T>(options: {
  title: string;
  message: string;
  confirmLabel: string;
  onBusyChange: (busy: boolean) => void;
  performDelete: (force: boolean) => Promise<T>;
  onSuccess: (result: T) => void;
}): void {
  const { title, message, confirmLabel, onBusyChange, performDelete, onSuccess } = options;

  const execute = async (force: boolean) => {
    onBusyChange(true);
    try {
      const res = await performDelete(force);
      onSuccess(res);
    } catch (err) {
      if (!force && err instanceof ApiError && err.code === 'RESOURCE_IN_CIRCULATION') {
        const count = Number(err.details?.circulated_count ?? 0);
        onBusyChange(false);
        confirmDestructiveAction(
          'Units Active in Retail / Consumer Vault',
          `${count} unit(s) under this record are already dispatched, in retail, or sold. Force-purging will erase active retail/consumer custody records.\n\nProceed with forced cascade delete?`,
          'Force Purge',
          () => {
            void execute(true);
          }
        );
        return;
      }
      showNotice('Delete Failed', getApiErrorMessage(err));
    } finally {
      onBusyChange(false);
    }
  };

  confirmDestructiveAction(title, message, confirmLabel, () => {
    void execute(false);
  });
}

/**
 * Cross-platform alert notification helper.
 */
export function showNotice(title: string, message: string): void {
  if (Platform.OS === 'web') {
    window.alert(message);
  } else {
    Alert.alert(title, message);
  }
}
