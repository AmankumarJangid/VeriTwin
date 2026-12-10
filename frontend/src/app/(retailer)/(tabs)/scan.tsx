import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '@/theme/colors';
import { ScannerView } from '@/components/ScannerView';
import { useScanner } from '@/hooks/useScanner';

export default function RetailerScanScreen() {
  const { mode, setMode, busy, handleLogoCaptured, handleQrScanned } = useScanner('LOGO');

  return (
    <View style={styles.container}>
      <ScannerView
        mode={mode}
        onModeChange={setMode}
        onLogoCaptured={handleLogoCaptured}
        onQrScanned={handleQrScanned}
        busy={busy}
        roleAccentColor={Colors.roles.RETAILER.primary}
        hint={
          mode === 'LOGO'
            ? 'Store Intake: Align logo mark to authenticate luxury unit'
            : 'Store Intake: Scan signed QR code on box packaging'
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
