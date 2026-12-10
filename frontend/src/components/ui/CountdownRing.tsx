import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Colors } from '@/theme/colors';
import { Typography } from '@/theme/typography';

interface CountdownRingProps {
  expiresAt: string;
  totalSeconds: number;
  size?: number;
  strokeWidth?: number;
  accentColor?: string;
  onExpire?: () => void;
}

function computeRemainingSeconds(expiresAt: string): number {
  const targetMs = Date.parse(expiresAt);
  if (Number.isNaN(targetMs)) return 0;
  return Math.max(0, Math.ceil((targetMs - Date.now()) / 1000));
}

export function CountdownRing({
  expiresAt,
  totalSeconds,
  size = 112,
  strokeWidth = 8,
  accentColor = Colors.roles.CONSUMER.primary,
  onExpire,
}: CountdownRingProps) {
  const [remaining, setRemaining] = useState<number>(() => computeRemainingSeconds(expiresAt));
  const onExpireRef = useRef(onExpire);
  const expiredNotifiedRef = useRef<string | null>(null);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;

    const tick = () => {
      const next = computeRemainingSeconds(expiresAt);
      setRemaining(next);
      if (next <= 0) {
        if (timer) {
          clearInterval(timer);
          timer = null;
        }
        if (expiredNotifiedRef.current !== expiresAt) {
          expiredNotifiedRef.current = expiresAt;
          onExpireRef.current?.();
        }
      }
    };

    timer = setInterval(tick, 1000);

    return () => {
      if (timer) {
        clearInterval(timer);
      }
    };
  }, [expiresAt]);

  const safeTotal = Math.max(1, totalSeconds);
  const progress = Math.max(0, Math.min(1, remaining / safeTotal));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const timeFormatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const ringColor =
    remaining <= 0
      ? Colors.verdict.FAKE
      : remaining <= 25
      ? Colors.verdict.ALREADY_CLAIMED
      : accentColor;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size} style={[styles.svg, styles.rotatedSvg]}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={Colors.hairlineSoft}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={ringColor}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
      <View style={styles.centerLabel}>
        <Text style={[Typography.headline, styles.timeText, { color: ringColor }]}>
          {timeFormatted}
        </Text>
        <Text style={[Typography.caption, styles.subLabel]}>
          {remaining > 0 ? 'TTL LEFT' : 'EXPIRED'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  svg: {
    position: 'absolute',
  },
  rotatedSvg: {
    transform: [{ rotate: '-90deg' }],
  },
  centerLabel: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeText: {
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
  },
  subLabel: {
    color: Colors.inkSubtle,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.6,
  },
});
