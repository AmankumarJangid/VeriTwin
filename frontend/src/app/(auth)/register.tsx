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
import { UserRole } from '@/types/api';

const ROLES: UserRole[] = ['CONSUMER', 'RETAILER', 'MANUFACTURER'];

export default function RegisterScreen() {
  const router = useRouter();
  const { register, isLoading, error, clearError } = useAuthStore();

  const [role, setRole] = useState<UserRole>('CONSUMER');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [orgName, setOrgName] = useState('');
  const [inviteCode, setInviteCode] = useState('');

  const isOrgRequired = role === 'MANUFACTURER' || role === 'RETAILER';

  const handleRegister = async () => {
    if (!fullName.trim() || !email.trim() || !password) return;
    if (isOrgRequired && (!orgName.trim() || !inviteCode.trim())) return;

    try {
      const user = await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        role,
        organization_name: isOrgRequired ? orgName.trim() : undefined,
        invite_code: isOrgRequired ? inviteCode.trim() : undefined,
      });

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
        {/* Back Link */}
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => router.back()}
          hitSlop={10}
        >
          <Ionicons name="arrow-back" size={20} color={Colors.ink} />
          <Text style={[Typography.bodySm, styles.backText]}>Back to Sign In</Text>
        </TouchableOpacity>

        {/* Title */}
        <View style={styles.header}>
          <Text style={[Typography.displayMd, styles.title]}>Create Account</Text>
          <Text style={[Typography.subhead, styles.subtitle]}>
            Join VeriTwin to secure and verify product authenticity
          </Text>
        </View>

        {/* Form Card */}
        <Card style={styles.formCard} padding="lg">
          {error && (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color={Colors.errorText} />
              <Text style={[Typography.bodySm, styles.errorBannerText]}>
                {error}
              </Text>
            </View>
          )}

          {/* Role Selection Tabs */}
          <View style={styles.roleContainer}>
            <Text style={[Typography.eyebrow, styles.roleLabel]}>Account Type</Text>
            <View style={styles.roleTabs}>
              {ROLES.map((r) => {
                const isSelected = role === r;
                return (
                  <TouchableOpacity
                    key={r}
                    onPress={() => {
                      setRole(r);
                      clearError();
                    }}
                    style={[
                      styles.roleTab,
                      isSelected && styles.roleTabSelected,
                    ]}
                  >
                    <Text
                      style={[
                        Typography.caption,
                        styles.roleTabText,
                        isSelected && styles.roleTabTextSelected,
                      ]}
                    >
                      {r}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.formFields}>
            <Input
              label="Full Name"
              placeholder="e.g. Maya Patel"
              value={fullName}
              onChangeText={(t) => {
                setFullName(t);
                clearError();
              }}
            />

            <Input
              label="Email"
              placeholder="name@example.com"
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                clearError();
              }}
            />

            <Input
              label="Password"
              placeholder="Minimum 8 characters"
              isPassword
              value={password}
              onChangeText={(t) => {
                setPassword(t);
                clearError();
              }}
            />

            {isOrgRequired && (
              <>
                <Input
                  label="Organization Name"
                  placeholder="e.g. Apex Horology Ltd"
                  value={orgName}
                  onChangeText={(t) => {
                    setOrgName(t);
                    clearError();
                  }}
                />

                <Input
                  label="Invite Code"
                  placeholder="e.g. MFR-2026 or RETAIL-2026"
                  autoCapitalize="characters"
                  value={inviteCode}
                  hint="Required for non-consumer roles to prevent unauthorized access"
                  onChangeText={(t) => {
                    setInviteCode(t);
                    clearError();
                  }}
                />
              </>
            )}

            <Button
              title="Create Account"
              variant="primary"
              size="lg"
              loading={isLoading}
              disabled={
                !fullName.trim() ||
                !email.trim() ||
                !password ||
                (isOrgRequired && (!orgName.trim() || !inviteCode.trim()))
              }
              onPress={handleRegister}
              style={styles.submitBtn}
            />
          </View>
        </Card>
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
    paddingTop: Platform.OS === 'ios' ? 50 : 30,
    paddingBottom: Spacing.xxl,
    maxWidth: 500,
    width: '100%',
    alignSelf: 'center',
    gap: Spacing.md,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.xs,
  },
  backText: {
    color: Colors.ink,
    fontWeight: '500',
  },
  header: {
    gap: Spacing.xxs,
  },
  title: {
    color: Colors.ink,
  },
  subtitle: {
    color: Colors.inkMuted,
  },
  formCard: {
    gap: Spacing.md,
  },
  roleContainer: {
    gap: Spacing.xs,
  },
  roleLabel: {
    color: Colors.inkMuted,
  },
  roleTabs: {
    flexDirection: 'row',
    backgroundColor: Colors.surface2,
    borderRadius: Radii.pill,
    padding: 3,
  },
  roleTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: Radii.pill,
  },
  roleTabSelected: {
    backgroundColor: Colors.surface,
  },
  roleTabText: {
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  roleTabTextSelected: {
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
});
