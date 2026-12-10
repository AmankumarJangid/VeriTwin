import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';

export type ButtonVariant = 'primary' | 'secondary' | 'fin' | 'tertiary' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  style,
  textStyle,
  icon,
}) => {
  const isInteractive = !loading && !disabled;

  return (
    <Pressable
      onPress={onPress}
      disabled={!isInteractive}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        styles[`size_${size}`],
        pressed && isInteractive && styles[`${variant}_pressed`],
        disabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'secondary' || variant === 'tertiary' ? Colors.ink : Colors.onPrimary}
        />
      ) : (
        <>
          {icon}
          <Text
            style={[
              Typography.button,
              styles[`${variant}_text`],
              styles[`text_size_${size}`],
              disabled && styles.disabled_text,
              textStyle,
            ]}
          >
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.md,
    gap: Spacing.xs,
  },
  size_sm: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    minHeight: 36,
  },
  size_md: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    minHeight: 46,
  },
  size_lg: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    minHeight: 52,
  },
  text_size_sm: {
    fontSize: 13,
  },
  text_size_md: {
    fontSize: 15,
  },
  text_size_lg: {
    fontSize: 16,
  },

  // Variants
  primary: {
    backgroundColor: Colors.ink,
  },
  primary_pressed: {
    backgroundColor: '#262626',
  },
  primary_text: {
    color: Colors.onPrimary,
  },

  fin: {
    backgroundColor: Colors.finOrange,
  },
  fin_pressed: {
    backgroundColor: Colors.finOrangeHover,
  },
  fin_text: {
    color: Colors.onPrimary,
  },

  secondary: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  secondary_pressed: {
    backgroundColor: Colors.surface2,
  },
  secondary_text: {
    color: Colors.ink,
  },

  tertiary: {
    backgroundColor: 'transparent',
  },
  tertiary_pressed: {
    backgroundColor: Colors.surface2,
  },
  tertiary_text: {
    color: Colors.inkMuted,
  },

  danger: {
    backgroundColor: Colors.errorBg,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
  },
  danger_pressed: {
    backgroundColor: '#fee2e2',
  },
  danger_text: {
    color: Colors.errorText,
  },

  disabled: {
    opacity: 0.5,
  },
  disabled_text: {
    opacity: 0.7,
  },
});
