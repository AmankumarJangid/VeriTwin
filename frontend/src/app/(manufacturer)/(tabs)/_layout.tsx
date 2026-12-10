import React from 'react';
import { Tabs } from 'expo-router';
import { PhonePeTabBar } from '@/components/navigation/PhonePeTabBar';

export default function ManufacturerTabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <PhonePeTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Dashboard' }} />
      <Tabs.Screen name="products" options={{ title: 'Products' }} />
      <Tabs.Screen name="scan" options={{ title: 'Scan QR' }} />
      <Tabs.Screen name="batches" options={{ title: 'Batches' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
