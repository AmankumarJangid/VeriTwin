import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '@/theme/colors';
import { ScannerView } from '@/components/ScannerView';
import { useScanner } from '@/hooks/useScanner';

export default function ManufacturerScanScreen() {
  const { mode, setMode, busy, handleLogoCaptured, handleQrScanned } = useScanner('LOGO');

  return (
    <View style={styles.container}>
      <ScannerView
        mode={mode}
        onModeChange={setMode}
        onLogoCaptured={handleLogoCaptured}
        onQrScanned={handleQrScanned}
        busy={busy}
        roleAccentColor={Colors.roles.MANUFACTURER.primary}
        hint={
          mode === 'LOGO'
            ? 'Factory QA: Align brand logo to verify embedded watermark'
            : 'Factory QA: Scan signed HMAC fallback barcode'
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
});
