import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '@/theme/colors';
import { ScannerView } from '@/components/ScannerView';
import { useScanner } from '@/hooks/useScanner';

export default function ConsumerScanScreen() {
  const { mode, setMode, busy, handleLogoCaptured, handleQrScanned } = useScanner('LOGO');

  return (
    <View style={styles.container}>
      <ScannerView
        mode={mode}
        onModeChange={setMode}
        onLogoCaptured={handleLogoCaptured}
        onQrScanned={handleQrScanned}
        busy={busy}
        roleAccentColor={Colors.roles.CONSUMER.primary}
        hint={
          mode === 'LOGO'
            ? 'Anti-Counterfeit: Align brand logo to verify authenticity'
            : 'Anti-Counterfeit: Scan signed QR on warranty card'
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
