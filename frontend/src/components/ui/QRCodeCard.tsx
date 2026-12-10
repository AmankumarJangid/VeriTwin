import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';

interface QRCodeCardProps {
  value: string;
  size?: number;
  title?: string;
  subtitle?: string;
  showCopyPayload?: boolean;
}

export function QRCodeCard({
  value,
  size = 260,
  title,
  subtitle,
  showCopyPayload = true,
}: QRCodeCardProps) {
  const [copied, setCopied] = useState<boolean>(false);

  const handleCopy = async () => {
    try {
      await Clipboard.setStringAsync(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback
    }
  };

  return (
    <View style={styles.wrapper}>
      {title ? <Text style={[Typography.cardTitle, styles.title]}>{title}</Text> : null}
      {subtitle ? <Text style={[Typography.caption, styles.subtitle]}>{subtitle}</Text> : null}

      <View style={styles.quietZone}>
        <QRCode
          value={value}
          size={size}
          color="#111111"
          backgroundColor="#ffffff"
          ecl="M"
        />
      </View>

      {showCopyPayload && (
        <Pressable onPress={handleCopy} style={styles.copyPill} hitSlop={6}>
          <Ionicons
            name={copied ? 'checkmark-circle' : 'copy-outline'}
            size={14}
            color={copied ? Colors.successText : Colors.roles.CONSUMER.text}
          />
          <Text style={[Typography.mono, styles.payloadText]} numberOfLines={1}>
            {copied ? 'Transfer payload copied!' : `${value.slice(0, 22)}…`}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  title: {
    color: Colors.ink,
    textAlign: 'center',
  },
  subtitle: {
    color: Colors.inkMuted,
    textAlign: 'center',
  },
  quietZone: {
    backgroundColor: '#ffffff',
    padding: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.roles.CONSUMER.soft,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  payloadText: {
    color: Colors.roles.CONSUMER.text,
    fontSize: 11.5,
  },
});
