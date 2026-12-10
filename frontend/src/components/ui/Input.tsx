import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string | null;
  containerStyle?: ViewStyle;
  isPassword?: boolean;
  hint?: string;
  icon?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  containerStyle,
  isPassword = false,
  hint,
  icon,
  ...props
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <View style={[styles.container, containerStyle]}>
      {label && <Text style={[Typography.eyebrow, styles.label]}>{label}</Text>}
      <View
        style={[
          styles.inputWrapper,
          isFocused && styles.inputWrapperFocused,
          !!error && styles.inputWrapperError,
        ]}
      >
        {icon && <View style={styles.iconContainer}>{icon}</View>}
        <TextInput
          placeholderTextColor={Colors.inkTertiary}
          style={[styles.input, Typography.body]}
          secureTextEntry={isPassword && !showPassword}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          {...props}
        />
        {isPassword && (
          <Pressable
            hitSlop={8}
            onPress={() => setShowPassword(!showPassword)}
            style={styles.eyeButton}
          >
            <Ionicons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={Colors.inkMuted}
            />
          </Pressable>
        )}
      </View>
      {hint && !error && (
        <Text style={[Typography.caption, styles.hint]}>{hint}</Text>
      )}
      {error && (
        <Text style={[Typography.caption, styles.errorText]}>{error}</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: Spacing.xxs,
  },
  label: {
    color: Colors.inkMuted,
    marginBottom: 2,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.hairline,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.sm,
    minHeight: 46,
  },
  inputWrapperFocused: {
    borderColor: Colors.ink,
  },
  inputWrapperError: {
    borderColor: Colors.verdict.FAKE,
  },
  input: {
    flex: 1,
    color: Colors.ink,
    paddingVertical: 10,
  },
  iconContainer: {
    marginRight: Spacing.xs,
  },
  eyeButton: {
    padding: Spacing.xxs,
  },
  hint: {
    color: Colors.inkSubtle,
    marginTop: 2,
  },
  errorText: {
    color: Colors.verdict.FAKE,
    marginTop: 2,
  },
});
