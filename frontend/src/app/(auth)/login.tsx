import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '@/store/authStore';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { DevLogsModal } from '@/components/ui/DevLogsModal';
import { UserRole } from '@/types/api';

const DEMO_ACCOUNTS: {
  name: string;
  email: string;
  role: UserRole;
  org?: string;
  pass: string;
}[] = [
  {
    name: 'Aurelia Maker',
    email: 'maker@veritwin.dev',
    role: 'MANUFACTURER',
    org: 'Aurelia Watches',
    pass: 'Maker@123',
  },
  {
    name: 'TimeHouse Retail',
    email: 'retail@veritwin.dev',
    role: 'RETAILER',
    org: 'TimeHouse Retail',
    pass: 'Retail@123',
  },
  {
    name: 'Riya Sharma',
    email: 'riya@veritwin.dev',
    role: 'CONSUMER',
    pass: 'Riya@123',
  },
  {
    name: 'Arjun Verma',
    email: 'arjun@veritwin.dev',
    role: 'CONSUMER',
    pass: 'Arjun@123',
  },
];

export default function LoginScreen() {
  const router = useRouter();
  const { login, isLoading, error, clearError } = useAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedDemoIndex, setSelectedDemoIndex] = useState<number | null>(null);
  const [logsModalVisible, setLogsModalVisible] = useState(false);

  const handleSelectDemo = (acc: typeof DEMO_ACCOUNTS[0], index: number) => {
    setEmail(acc.email);
    setPassword(acc.pass);
    setSelectedDemoIndex(index);
    clearError();
  };

  const handleLogin = async () => {
    if (!email.trim() || !password) return;
    try {
      const user = await login({ email: email.trim(), password });
      
      // Route by role strictly according to contract
      if (user.role === 'MANUFACTURER') {
        router.replace('/(manufacturer)' as any);
      } else if (user.role === 'RETAILER') {
        router.replace('/(retailer)' as any);
      } else {
        router.replace('/(consumer)' as any);
      }
    } catch {
      // Error handled in store
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={styles.brandIcon}>
              <Ionicons name="shield-checkmark" size={24} color={Colors.onPrimary} />
            </View>
            <Text style={[Typography.displayMd, styles.brandTitle]}>VeriTwin</Text>
          </View>
          <Text style={[Typography.subhead, styles.brandSubtitle]}>
            Tamper-evident Digital Twins for luxury goods
          </Text>
        </View>

        {/* Demo Accounts Quick-Select */}
        <View style={styles.demoSection}>
          <View style={styles.demoHeader}>
            <View style={styles.demoHeaderTitle}>
              <Ionicons name="flash-outline" size={16} color={Colors.finOrange} />
              <Text style={[Typography.eyebrow, styles.demoTitle]}>
                Database Seed Users
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setLogsModalVisible(true)}
              style={styles.logsBtn}
              hitSlop={8}
            >
              <Ionicons name="terminal-outline" size={14} color={Colors.ink} />
              <Text style={[Typography.caption, styles.logsBtnText]}>API Logs</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.demoGrid}>
            {DEMO_ACCOUNTS.map((acc, idx) => {
              const isSelected = selectedDemoIndex === idx;
              return (
                <TouchableOpacity
                  key={acc.email}
                  activeOpacity={0.8}
                  onPress={() => handleSelectDemo(acc, idx)}
                  style={[
                    styles.demoCard,
                    isSelected && styles.demoCardSelected,
                  ]}
                >
                  <View style={styles.demoCardTop}>
                    <Badge label={acc.role} role={acc.role} />
                    {isSelected && (
                      <Ionicons
                        name="checkmark-circle"
                        size={16}
                        color={Colors.ink}
                      />
                    )}
                  </View>
                  <Text style={[Typography.subhead, styles.demoName]} numberOfLines={1}>
                    {acc.name}
                  </Text>
                  <Text style={[Typography.caption, styles.demoEmail]} numberOfLines={1}>
                    {acc.email}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Login Form Card */}
        <Card style={styles.formCard} padding="lg">
          <Text style={[Typography.headline, styles.formTitle]}>Sign In</Text>

          {error && (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color={Colors.errorText} />
              <Text style={[Typography.bodySm, styles.errorBannerText]}>
                {error}
              </Text>
            </View>
          )}

          <View style={styles.formFields}>
            <Input
              label="Email"
              placeholder="name@company.com"
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                clearError();
              }}
            />

            <Input
              label="Password"
              placeholder="Enter your password"
              isPassword
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                clearError();
              }}
            />

            <Button
              title="Sign In"
              variant="primary"
              size="lg"
              loading={isLoading}
              disabled={!email.trim() || !password}
              onPress={handleLogin}
              style={styles.submitBtn}
            />
          </View>

          <View style={styles.footerRow}>
            <Text style={[Typography.bodySm, styles.footerText]}>
              Don&apos;t have an account?{' '}
            </Text>
            <TouchableOpacity onPress={() => router.push('/(auth)/register')}>
              <Text style={[Typography.bodySm, styles.registerLink]}>
                Create an account
              </Text>
            </TouchableOpacity>
          </View>
        </Card>

        {/* Live Network & Communication Logs Modal */}
        <DevLogsModal
          visible={logsModalVisible}
          onClose={() => setLogsModalVisible(false)}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
  scrollContent: {
    paddingHorizontal: Spacing.md,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: Spacing.xxl,
    maxWidth: 500,
    width: '100%',
    alignSelf: 'center',
    gap: Spacing.lg,
  },
  header: {
    gap: Spacing.xs,
    paddingHorizontal: Spacing.xs,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  brandIcon: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    color: Colors.ink,
  },
  brandSubtitle: {
    color: Colors.inkMuted,
  },
  demoSection: {
    gap: Spacing.xs,
  },
  demoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xs,
  },
  demoHeaderTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xxs,
  },
  logsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.hairline,
    borderRadius: Radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  logsBtnText: {
    color: Colors.ink,
    fontWeight: '600',
    fontSize: 11,
  },
  demoTitle: {
    color: Colors.inkMuted,
  },
  demoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  demoCard: {
    flexBasis: '48%',
    flexGrow: 1,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.hairline,
    borderRadius: Radii.lg,
    padding: Spacing.sm,
    gap: 4,
  },
  demoCardSelected: {
    borderColor: Colors.ink,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
  },
  demoCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  demoName: {
    color: Colors.ink,
    fontSize: 14,
    fontWeight: '600',
  },
  demoEmail: {
    color: Colors.inkSubtle,
    fontSize: 11,
  },
  formCard: {
    gap: Spacing.md,
  },
  formTitle: {
    color: Colors.ink,
  },
  formFields: {
    gap: Spacing.md,
  },
  submitBtn: {
    marginTop: Spacing.xs,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.errorBg,
    borderColor: Colors.errorBorder,
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.sm,
  },
  errorBannerText: {
    color: Colors.errorText,
    flex: 1,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  footerText: {
    color: Colors.inkMuted,
  },
  registerLink: {
    color: Colors.ink,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
