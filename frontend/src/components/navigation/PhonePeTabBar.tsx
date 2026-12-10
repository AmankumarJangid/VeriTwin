import React from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { UserRole } from '@/types/api';

export interface TabConfig {
  name: string;
  label: string;
  iconOutline: keyof typeof Ionicons.glyphMap;
  iconFilled: keyof typeof Ionicons.glyphMap;
  isCenter?: boolean;
}

export interface PhonePeTabBarProps {
  state: {
    index: number;
    routes: { key: string; name: string }[];
  };
  descriptors?: Record<string, any>;
  navigation?: {
    navigate: (name: string) => void;
    emit: (event: { type: string; target: string; canPreventDefault?: boolean }) => { defaultPrevented: boolean };
  };
  navigateToTab?: (routeKey: string) => void;
  insets?: { top: number; bottom: number; left: number; right: number };
  role?: UserRole;
  customTabs?: TabConfig[];
}

const MANUFACTURER_TABS: TabConfig[] = [
  {
    name: 'index',
    label: 'Dashboard',
    iconOutline: 'grid-outline',
    iconFilled: 'grid',
  },
  {
    name: 'products',
    label: 'Products',
    iconOutline: 'cube-outline',
    iconFilled: 'cube',
  },
  {
    name: 'scan',
    label: 'Scan QR',
    iconOutline: 'qr-code-outline',
    iconFilled: 'qr-code',
    isCenter: true,
  },
  {
    name: 'batches',
    label: 'Batches',
    iconOutline: 'layers-outline',
    iconFilled: 'layers',
  },
  {
    name: 'profile',
    label: 'Profile',
    iconOutline: 'person-outline',
    iconFilled: 'person',
  },
];

const RETAILER_TABS: TabConfig[] = [
  {
    name: 'index',
    label: 'Inventory',
    iconOutline: 'file-tray-full-outline',
    iconFilled: 'file-tray-full',
  },
  {
    name: 'pos',
    label: 'POS Sell',
    iconOutline: 'card-outline',
    iconFilled: 'card',
  },
  {
    name: 'scan',
    label: 'Scan QR',
    iconOutline: 'qr-code-outline',
    iconFilled: 'qr-code',
    isCenter: true,
  },
  {
    name: 'sales',
    label: 'Sales',
    iconOutline: 'receipt-outline',
    iconFilled: 'receipt',
  },
  {
    name: 'profile',
    label: 'Profile',
    iconOutline: 'person-outline',
    iconFilled: 'person',
  },
];

const CONSUMER_TABS: TabConfig[] = [
  {
    name: 'index',
    label: 'My Vault',
    iconOutline: 'shield-checkmark-outline',
    iconFilled: 'shield-checkmark',
  },
  {
    name: 'transfer',
    label: 'P2P Resale',
    iconOutline: 'swap-horizontal-outline',
    iconFilled: 'swap-horizontal',
  },
  {
    name: 'scan',
    label: 'Scan QR',
    iconOutline: 'qr-code-outline',
    iconFilled: 'qr-code',
    isCenter: true,
  },
  {
    name: 'activity',
    label: 'Activity',
    iconOutline: 'time-outline',
    iconFilled: 'time',
  },
  {
    name: 'profile',
    label: 'Profile',
    iconOutline: 'person-outline',
    iconFilled: 'person',
  },
];

export const PhonePeTabBar: React.FC<PhonePeTabBarProps> = ({
  state,
  navigation,
  navigateToTab,
  role = 'MANUFACTURER',
  customTabs,
}) => {
  const safeAreaInsets = useSafeAreaInsets();
  const currentRoute = state.routes[state.index];

  // Auto-hide bottom bar on detail & creation sub-screens
  const hiddenRoutes = [
    'products/new',
    'products/[id]',
    'batches/new',
    'twins/create',
    'twins/[id]',
    'sell/[twinId]',
    'vault/[twinId]',
    'transfer/[twinId]',
    'transfer/claim',
    'audit',
    'scan-result',
  ];
  if (currentRoute && hiddenRoutes.includes(currentRoute.name)) {
    return null;
  }

  const roleTheme = Colors.roles[role];
  const tabs =
    customTabs ||
    (role === 'RETAILER'
      ? RETAILER_TABS
      : role === 'CONSUMER'
      ? CONSUMER_TABS
      : MANUFACTURER_TABS);

  return (
    <View style={[styles.barWrapper, { paddingBottom: Math.max(safeAreaInsets.bottom, 6) }]}>
      <View style={styles.tabBar}>
        {tabs.map((tab) => {
          const isFocused = currentRoute?.name === tab.name;

          const onPress = () => {
            const targetRoute = state.routes.find((r) => r.name === tab.name);
            if (!targetRoute) return;

            if (navigation?.emit) {
              const event = navigation.emit({
                type: 'tabPress',
                target: targetRoute.key,
                canPreventDefault: true,
              });
              if (event?.defaultPrevented) return;
            }

            if (!isFocused) {
              if (navigateToTab) {
                navigateToTab(targetRoute.key);
              } else if (navigation?.navigate) {
                navigation.navigate(tab.name);
              }
            }
          };

          // Center Elevated PhonePe Scanner Button
          if (tab.isCenter) {
            return (
              <View key={tab.name} style={styles.centerItemSlot}>
                <Pressable
                  onPress={onPress}
                  style={({ pressed }) => [
                    styles.phonePeButton,
                    { shadowColor: roleTheme.primary },
                    pressed && styles.phonePeButtonPressed,
                  ]}
                >
                  <View style={[styles.phonePeInnerCircle, { backgroundColor: roleTheme.primary }]}>
                    <Ionicons name="qr-code" size={26} color="#ffffff" />
                  </View>
                </Pressable>
                <Text
                  style={[
                    styles.tabLabel,
                    styles.centerLabel,
                    { color: isFocused ? roleTheme.primary : Colors.inkMuted },
                  ]}
                >
                  {tab.label}
                </Text>
              </View>
            );
          }

          // Regular Tab Item
          const iconName = isFocused ? tab.iconFilled : tab.iconOutline;
          const activeColor = roleTheme.primary;
          const inactiveColor = Colors.inkSubtle;

          return (
            <Pressable
              key={tab.name}
              onPress={onPress}
              style={({ pressed }) => [
                styles.tabItem,
                pressed && styles.tabItemPressed,
              ]}
            >
              <Ionicons
                name={iconName}
                size={22}
                color={isFocused ? activeColor : inactiveColor}
              />
              <Text
                style={[
                  Typography.caption,
                  styles.tabLabel,
                  { color: isFocused ? activeColor : inactiveColor, fontWeight: isFocused ? '600' : '500' },
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  barWrapper: {
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.hairline,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -3 },
        shadowOpacity: 0.05,
        shadowRadius: 5,
      },
      android: {
        elevation: 8,
      },
      web: {
        boxShadow: '0 -2px 10px rgba(0,0,0,0.04)',
      },
    }),
  },
  tabBar: {
    flexDirection: 'row',
    height: 60,
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: Spacing.xs,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  tabItemPressed: {
    opacity: 0.7,
  },
  tabLabel: {
    fontSize: 11,
    marginTop: 3,
    textAlign: 'center',
  },
  centerItemSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  phonePeButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#ffffff',
    borderWidth: 3.5,
    borderColor: '#ffffff',
    marginTop: -22,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.35,
        shadowRadius: 8,
      },
      android: {
        elevation: 9,
      },
      web: {
        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.25)',
      },
    }),
  },
  phonePeButtonPressed: {
    transform: [{ scale: 0.94 }],
  },
  phonePeInnerCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerLabel: {
    fontWeight: '700',
    fontSize: 10.5,
    marginTop: 2,
  },
});
