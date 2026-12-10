import React from 'react';
import { Tabs } from 'expo-router';
import { PhonePeTabBar } from '@/components/navigation/PhonePeTabBar';

export default function RetailerTabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <PhonePeTabBar {...props} role="RETAILER" />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Inventory' }} />
      <Tabs.Screen name="pos" options={{ title: 'POS Sell' }} />
      <Tabs.Screen name="scan" options={{ title: 'Scan QR' }} />
      <Tabs.Screen name="sales" options={{ title: 'Sales' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
