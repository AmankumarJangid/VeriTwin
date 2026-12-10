import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { retailerApi } from '@/api/retailer';
import { Colors } from '@/theme/colors';
import { Typography } from '@/theme/typography';

export default function RetailerSellTwinRedirectScreen() {
  const { twinId } = useLocalSearchParams<{ twinId: string }>();
  const [twinInfo, setTwinInfo] = useState<{
    twin_id: string;
    serial: string;
    mrp: number;
    name: string;
  } | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(twinId));

  useEffect(() => {
    let isMounted = true;
    if (twinId) {
      retailerApi
        .getTwin(twinId)
        .then((res) => {
          if (!isMounted) return;
          setTwinInfo({
            twin_id: res.twin.twin_id,
            serial: res.twin.serial_number,
            mrp: Number(res.twin.product.mrp) || 24999,
            name: res.twin.product.name,
          });
        })
        .catch(() => {})
        .finally(() => {
          if (isMounted) setLoading(false);
        });
    }

    return () => {
      isMounted = false;
    };
  }, [twinId]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.roles.RETAILER.primary} />
        <Text style={[Typography.caption, styles.text]}>Opening POS terminal...</Text>
      </View>
    );
  }

  if (twinInfo) {
    return (
      <Redirect
        href={{
          pathname: '/(retailer)/(tabs)/pos' as any,
          params: {
            twinId: twinInfo.twin_id,
            serial: twinInfo.serial,
            mrp: twinInfo.mrp.toString(),
            name: twinInfo.name,
          },
        }}
      />
    );
  }

  return <Redirect href={"/(retailer)/(tabs)/pos" as any} />;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.canvas,
    gap: 8,
  },
  text: {
    color: Colors.inkMuted,
  },
});
