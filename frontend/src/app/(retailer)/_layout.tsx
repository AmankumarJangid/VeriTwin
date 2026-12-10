import React from 'react';
import { Stack } from 'expo-router';
import { RoleGuard } from '@/components/auth/RoleGuard';

export default function RetailerLayout() {
  return (
    <RoleGuard allowedRole="RETAILER">
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#f5f1ec' },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="twins/[id]" />
        <Stack.Screen name="sell/[twinId]" />
      </Stack>
    </RoleGuard>
  );
}
