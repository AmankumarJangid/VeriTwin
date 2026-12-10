import React from 'react';
import { Stack } from 'expo-router';
import { RoleGuard } from '@/components/auth/RoleGuard';

export default function ConsumerLayout() {
  return (
    <RoleGuard allowedRole="CONSUMER">
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#f5f1ec' },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="vault/[twinId]" />
        <Stack.Screen name="transfer/[twinId]" />
        <Stack.Screen name="transfer/claim" />
      </Stack>
    </RoleGuard>
  );
}
