import React from 'react';
import { Stack } from 'expo-router';
import { RoleGuard } from '@/components/auth/RoleGuard';

export default function ManufacturerLayout() {
  return (
    <RoleGuard allowedRole="MANUFACTURER">
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#f5f1ec' },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="products/new" />
        <Stack.Screen name="products/[id]" />
        <Stack.Screen name="batches/new" />
        <Stack.Screen name="twins/index" />
        <Stack.Screen name="twins/create" />
        <Stack.Screen name="twins/[id]" />
        <Stack.Screen name="audit" />
      </Stack>
    </RoleGuard>
  );
}
