import React from 'react';
import { Tabs } from 'expo-router';
import { PhonePeTabBar } from '@/components/navigation/PhonePeTabBar';

export default function ConsumerTabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <PhonePeTabBar {...props} role="CONSUMER" />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'My Vault' }} />
      <Tabs.Screen name="transfer" options={{ title: 'P2P Resale' }} />
      <Tabs.Screen name="scan" options={{ title: 'Scan QR' }} />
      <Tabs.Screen name="activity" options={{ title: 'Activity' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
