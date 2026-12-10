import React, { useEffect, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '@/store/authStore';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { DevLogsModal } from '@/components/ui/DevLogsModal';
import { api } from '@/api/client';
import { formatDate } from '@/utils/format';

export default function RetailerProfileScreen() {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const [healthStatus, setHealthStatus] = useState<string>('Checking backend...');
  const [logsModalVisible, setLogsModalVisible] = useState<boolean>(false);

  useEffect(() => {
    api
      .get<{ api: string; db: string }>('/health')
      .then((data) => {
        setHealthStatus(`API: ${data.api.toUpperCase()} · PostgreSQL: ${data.db.toUpperCase()}`);
      })
      .catch(() => {
        setHealthStatus('Backend unreachable');
      });
  }, []);

  const handleLogout = async () => {
    await logout();
    router.replace('/(auth)/login');
  };

  const roleTheme = Colors.roles.RETAILER;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Top Banner */}
      <View style={styles.header}>
        <Text style={[Typography.displayMd, styles.title]}>Store Settings</Text>
        <Text style={[Typography.subhead, styles.subtitle]}>
          Retailer branch profile & session details
        </Text>
      </View>

      {/* Store Identity Card */}
      <Card style={styles.card} padding="lg">
        <View style={styles.userHeaderRow}>
          <View style={[styles.avatarCircle, { backgroundColor: roleTheme.soft }]}>
            <Ionicons name="storefront" size={32} color={roleTheme.primary} />
          </View>
          <View style={styles.userInfo}>
            <Text style={[Typography.headline, styles.userName]}>
              {user?.organization_name || 'TimeHouse Retail'}
            </Text>
            <Text style={[Typography.bodySm, styles.userEmail]}>{user?.email}</Text>
            <View style={styles.badgeRow}>
              <Badge label="RETAILER" role="RETAILER" />
              <Badge label="Active Storefront" variant="success" />
            </View>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.detailGrid}>
          <View style={styles.detailItem}>
            <Text style={[Typography.eyebrow, styles.detailLabel]}>STORE NAME</Text>
            <Text style={[Typography.body, styles.detailValue]}>
              {user?.organization_name || 'TimeHouse Retail'}
            </Text>
          </View>

          <View style={styles.detailItem}>
            <Text style={[Typography.eyebrow, styles.detailLabel]}>OPERATOR ACCOUNT</Text>
            <Text style={[Typography.body, styles.detailValue]}>{user?.full_name}</Text>
          </View>

          <View style={styles.detailItem}>
            <Text style={[Typography.eyebrow, styles.detailLabel]}>RETAILER ID</Text>
            <Text style={[Typography.mono, styles.detailValueSmall]}>{user?.user_id}</Text>
          </View>

          <View style={styles.detailItem}>
            <Text style={[Typography.eyebrow, styles.detailLabel]}>MEMBER SINCE</Text>
            <Text style={[Typography.body, styles.detailValue]}>{formatDate(user?.created_at)}</Text>
          </View>
        </View>
      </Card>

      {/* System Diagnostics Card */}
      <Card style={styles.card} padding="md">
        <View style={styles.cardHeaderRow}>
          <Ionicons name="server-outline" size={20} color={Colors.ink} />
          <Text style={[Typography.cardTitle, styles.cardSectionTitle]}>System Diagnostics</Text>
        </View>

        <View style={styles.diagnosticRow}>
          <View style={styles.diagnosticStatusIndicator} />
          <Text style={[Typography.caption, styles.diagnosticText]}>{healthStatus}</Text>
        </View>

        <Button
          title="Inspect API Logs"
          variant="secondary"
          size="sm"
          onPress={() => setLogsModalVisible(true)}
          icon={<Ionicons name="terminal-outline" size={16} color={Colors.ink} />}
          style={{ marginTop: Spacing.xs }}
        />
      </Card>

      {/* Sign Out Card */}
      <Card style={styles.card} padding="md">
        <Text style={[Typography.cardTitle, styles.dangerTitle]}>Sign Out</Text>
        <Text style={[Typography.bodySm, styles.dangerDesc]}>
          Sign out of TimeHouse Retail POS session.
        </Text>
        <Button
          title="Sign Out of Store"
          variant="danger"
          size="md"
          onPress={handleLogout}
          icon={<Ionicons name="log-out-outline" size={18} color="#ffffff" />}
          style={{ marginTop: Spacing.sm }}
        />
      </Card>

      {/* Dev Logs Modal */}
      <DevLogsModal
        visible={logsModalVisible}
        onClose={() => setLogsModalVisible(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
  content: {
    padding: Spacing.md,
    paddingTop: Platform.OS === 'web' ? Spacing.lg : Spacing.xl + 10,
    paddingBottom: Spacing.xl * 2,
    gap: Spacing.md,
  },
  header: {
    marginBottom: Spacing.xs,
  },
  title: {
    color: Colors.ink,
  },
  subtitle: {
    color: Colors.inkMuted,
    marginTop: 2,
  },
  card: {
    gap: Spacing.sm,
  },
  userHeaderRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    alignItems: 'center',
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userInfo: {
    flex: 1,
    gap: 3,
  },
  userName: {
    color: Colors.ink,
  },
  userEmail: {
    color: Colors.inkMuted,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.hairlineSoft,
    marginVertical: Spacing.xs,
  },
  detailGrid: {
    gap: Spacing.sm,
  },
  detailItem: {
    gap: 2,
  },
  detailLabel: {
    color: Colors.inkSubtle,
  },
  detailValue: {
    color: Colors.ink,
    fontWeight: '500',
  },
  detailValueSmall: {
    color: Colors.inkMuted,
    fontSize: 11,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  cardSectionTitle: {
    color: Colors.ink,
  },
  diagnosticRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.surface2,
    padding: Spacing.xs,
    borderRadius: Radii.sm,
  },
  diagnosticStatusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.semanticSuccess,
  },
  diagnosticText: {
    color: Colors.ink,
    fontWeight: '500',
  },
  dangerTitle: {
    color: Colors.semanticError,
  },
  dangerDesc: {
    color: Colors.inkMuted,
    marginBottom: Spacing.xs,
  },
});
