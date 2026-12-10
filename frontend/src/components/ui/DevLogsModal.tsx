import React, { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LogEntry, logger } from '@/utils/logger';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Button } from './Button';

interface DevLogsModalProps {
  visible: boolean;
  onClose: () => void;
}

export const DevLogsModal: React.FC<DevLogsModalProps> = ({ visible, onClose }) => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = logger.subscribe((newLogs) => {
      setLogs(newLogs);
    });
    return unsubscribe;
  }, []);

  const getCategoryColor = (category: LogEntry['category'], level: LogEntry['level']) => {
    if (level === 'error' || category === 'API_ERR') {
      return { bg: Colors.errorBg, fg: Colors.errorText, border: Colors.errorBorder };
    }
    if (category === 'API_RES') {
      return { bg: Colors.successBg, fg: Colors.successText, border: Colors.successBorder };
    }
    if (category === 'AUTH') {
      return { bg: '#e0e7ff', fg: '#3730a3', border: '#c7d2fe' };
    }
    return { bg: Colors.surface2, fg: Colors.ink, border: Colors.hairline };
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.iconCircle}>
              <Ionicons name="terminal-outline" size={18} color={Colors.onPrimary} />
            </View>
            <View>
              <Text style={[Typography.subhead, styles.headerTitle]}>
                Network & API Logs
              </Text>
              <Text style={[Typography.caption, styles.headerSubtitle]}>
                {logs.length} logged events · Live backend sync
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <Button
              title="Clear"
              variant="secondary"
              size="sm"
              onPress={() => logger.clearLogs()}
            />
            <TouchableOpacity onPress={onClose} hitSlop={10} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color={Colors.ink} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Logs List */}
        <ScrollView contentContainerStyle={styles.listContent}>
          {logs.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="wifi-outline" size={32} color={Colors.inkTertiary} />
              <Text style={[Typography.bodySm, styles.emptyText]}>
                No network traffic recorded yet. Make an API call to view live logs.
              </Text>
            </View>
          ) : (
            logs.map((item) => {
              const isExpanded = expandedId === item.id;
              const time = item.timestamp.split('T')[1].replace('Z', '');
              const colors = getCategoryColor(item.category, item.level);

              return (
                <Pressable
                  key={item.id}
                  style={styles.logCard}
                  onPress={() => setExpandedId(isExpanded ? null : item.id)}
                >
                  <View style={styles.logHeader}>
                    <View
                      style={[
                        styles.badge,
                        { backgroundColor: colors.bg, borderColor: colors.border },
                      ]}
                    >
                      <Text style={[styles.badgeText, { color: colors.fg }]}>
                        {item.category}
                      </Text>
                    </View>
                    <Text style={[Typography.caption, styles.timeText]}>{time}</Text>
                  </View>

                  <Text
                    style={[
                      Typography.mono,
                      styles.logMessage,
                      item.level === 'error' && styles.errorText,
                    ]}
                  >
                    {item.message}
                  </Text>

                  {item.data !== undefined && (
                    <View style={styles.payloadPreview}>
                      <Text style={[Typography.caption, styles.tapToView]}>
                        {isExpanded ? 'Hide payload ▲' : 'View payload ▼'}
                      </Text>
                      {isExpanded && (
                        <View style={styles.jsonBox}>
                          <Text style={[Typography.mono, styles.jsonText]}>
                            {typeof item.data === 'string'
                              ? item.data
                              : JSON.stringify(item.data, null, 2)}
                          </Text>
                        </View>
                      )}
                    </View>
                  )}
                </Pressable>
              );
            })
          )}
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.canvas,
    paddingTop: Platform.OS === 'ios' ? 20 : 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.hairline,
    backgroundColor: Colors.surface,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: Radii.md,
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: Colors.ink,
    fontWeight: '600',
  },
  headerSubtitle: {
    color: Colors.inkSubtle,
    fontSize: 11,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  closeBtn: {
    padding: 4,
  },
  listContent: {
    padding: Spacing.sm,
    gap: Spacing.xs,
  },
  emptyState: {
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  emptyText: {
    color: Colors.inkSubtle,
    textAlign: 'center',
  },
  logCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.hairline,
    borderRadius: Radii.md,
    padding: Spacing.sm,
    gap: 4,
  },
  logHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radii.xs,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  timeText: {
    color: Colors.inkTertiary,
    fontSize: 11,
  },
  logMessage: {
    color: Colors.ink,
    fontSize: 12,
  },
  errorText: {
    color: Colors.verdict.FAKE,
  },
  payloadPreview: {
    marginTop: 2,
  },
  tapToView: {
    color: Colors.finOrange,
    fontSize: 11,
    fontWeight: '600',
  },
  jsonBox: {
    marginTop: 4,
    backgroundColor: Colors.surface2,
    borderRadius: Radii.xs,
    padding: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.hairlineSoft,
  },
  jsonText: {
    fontSize: 11,
    color: Colors.ink,
  },
});
