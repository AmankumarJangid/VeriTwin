import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { LifecycleEventType, TimelineEvent, UserRole } from '@/types/api';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Badge } from './Badge';
import { formatDate } from '@/utils/format';

interface TimelineProps {
  events: TimelineEvent[];
}

const EVENT_CONFIG: Record<
  LifecycleEventType,
  { label: string; icon: keyof typeof Ionicons.glyphMap; color: string; bg: string }
> = {
  MANUFACTURED: {
    label: 'Minted at Factory',
    icon: 'construct-outline',
    color: Colors.roles.MANUFACTURER.primary,
    bg: Colors.roles.MANUFACTURER.soft,
  },
  QA_PASSED: {
    label: 'Quality Assurance Passed',
    icon: 'shield-checkmark-outline',
    color: '#1d4ed8',
    bg: '#eff6ff',
  },
  DISPATCHED_TO_RETAIL: {
    label: 'Dispatched to Retailer',
    icon: 'airplane-outline',
    color: '#a21caf',
    bg: '#fdf4ff',
  },
  RECEIVED_AT_RETAIL: {
    label: 'Received at Retailer',
    icon: 'business-outline',
    color: Colors.roles.RETAILER.primary,
    bg: Colors.roles.RETAILER.soft,
  },
  INSPECTED: {
    label: 'Store Inspection Logged',
    icon: 'search-outline',
    color: Colors.finOrange,
    bg: '#fff7ed',
  },
  FIRST_SALE: {
    label: 'First Retail Sale',
    icon: 'receipt-outline',
    color: Colors.successText,
    bg: Colors.successBg,
  },
  RESOLD: {
    label: 'P2P Ownership Transfer',
    icon: 'swap-horizontal-outline',
    color: Colors.roles.CONSUMER.primary,
    bg: Colors.roles.CONSUMER.soft,
  },
};

export function Timeline({ events }: TimelineProps) {
  const [expandedHashes, setExpandedHashes] = useState<Record<string, boolean>>({});
  const [expandedMetadata, setExpandedMetadata] = useState<Record<string, boolean>>({});
  const [copiedHashId, setCopiedHashId] = useState<string | null>(null);

  const toggleHash = (id: string) => {
    setExpandedHashes((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleMetadata = (id: string) => {
    setExpandedMetadata((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyHash = async (eventId: string, hash: string) => {
    try {
      await Clipboard.setStringAsync(hash);
      setCopiedHashId(eventId);
      setTimeout(() => {
        setCopiedHashId((current) => (current === eventId ? null : current));
      }, 2000);
    } catch {
      // Ignore clipboard write error
    }
  };

  if (!events || events.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="time-outline" size={24} color={Colors.slate} />
        <Text style={[Typography.caption, styles.emptyText]}>No lifecycle events recorded yet.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {events.map((event, index) => {
        const isLatest = index === events.length - 1;
        const config = EVENT_CONFIG[event.event_type] || {
          label: event.event_type,
          icon: 'ellipse-outline',
          color: Colors.ink,
          bg: Colors.surface2,
        };

        const isHashExpanded = !!expandedHashes[event.event_id];
        const isMetaExpanded = !!expandedMetadata[event.event_id];
        const isCopied = copiedHashId === event.event_id;
        const shortHash = event.event_hash ? `${event.event_hash.substring(0, 10)}...` : 'genesis';

        const hasMetadata = event.metadata && Object.keys(event.metadata).length > 0;
        const metaCondition = event.metadata?.condition as string | undefined;

        return (
          <View key={event.event_id || `evt-${index}`} style={styles.eventRow}>
            {/* Left Vertical Line and Node */}
            <View style={styles.nodeColumn}>
              <View
                style={[
                  styles.nodeCircle,
                  { backgroundColor: config.bg, borderColor: config.color },
                  isLatest && styles.latestNodeCircle,
                ]}
              >
                <Ionicons name={config.icon} size={15} color={config.color} />
              </View>
              {index < events.length - 1 && <View style={styles.verticalLine} />}
            </View>

            {/* Event Content */}
            <View style={[styles.contentCard, isLatest && styles.latestContentCard]}>
              <View style={styles.eventHeaderRow}>
                <Text style={[Typography.subhead, styles.eventTitle]}>{config.label}</Text>
                <View style={styles.badgesCluster}>
                  {metaCondition && (
                    <Badge
                      label={metaCondition}
                      variant={
                        metaCondition === 'OK'
                          ? 'success'
                          : metaCondition === 'DAMAGED'
                          ? 'error'
                          : 'warning'
                      }
                    />
                  )}
                  {event.actor?.role && (
                    <Badge label={event.actor.role} role={event.actor.role as UserRole} />
                  )}
                </View>
              </View>

              <Text style={[Typography.caption, styles.actorText]}>
                By {event.actor?.display || 'System'} • {formatDate(event.created_at)}
              </Text>

              {event.notes ? (
                <Text style={[Typography.bodySm, styles.notesText]}>{event.notes}</Text>
              ) : null}

              {/* Expandable Metadata Accordion */}
              {hasMetadata ? (
                <View style={styles.metadataContainer}>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => toggleMetadata(event.event_id)}
                    style={styles.metadataToggleRow}
                  >
                    <Ionicons name="information-circle-outline" size={13} color={Colors.inkMuted} />
                    <Text style={[Typography.caption, styles.metadataToggleText]}>
                      Event Metadata ({Object.keys(event.metadata!).length})
                    </Text>
                    <Ionicons
                      name={isMetaExpanded ? 'chevron-up' : 'chevron-down'}
                      size={12}
                      color={Colors.inkMuted}
                    />
                  </TouchableOpacity>

                  {isMetaExpanded && (
                    <View style={styles.metadataDetailsBox}>
                      {Object.entries(event.metadata!).map(([key, val]) => (
                        <View key={key} style={styles.metadataItemRow}>
                          <Text style={[Typography.caption, styles.metaKeyText]}>
                            {key.replace(/_/g, ' ').toUpperCase()}:
                          </Text>
                          <Text style={[Typography.caption, styles.metaValText]}>
                            {typeof val === 'object' ? JSON.stringify(val) : String(val)}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              ) : null}

              {/* SHA-256 Provenance Chain Hash with Tap-to-Copy */}
              {event.event_hash ? (
                <View style={styles.hashRowContainer}>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => toggleHash(event.event_id)}
                    style={styles.hashBadge}
                  >
                    <Ionicons name="lock-closed" size={11} color={Colors.slate} />
                    <Text style={[Typography.caption, styles.hashLabel]}>
                      {isHashExpanded ? event.event_hash : `Hash: ${shortHash}`}
                    </Text>
                    <Ionicons
                      name={isHashExpanded ? 'chevron-up' : 'chevron-down'}
                      size={11}
                      color={Colors.slate}
                    />
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => handleCopyHash(event.event_id, event.event_hash)}
                    style={[styles.copyBtn, isCopied && styles.copyBtnSuccess]}
                  >
                    <Ionicons
                      name={isCopied ? 'checkmark' : 'copy-outline'}
                      size={11}
                      color={isCopied ? Colors.semanticSuccess : Colors.slate}
                    />
                    <Text
                      style={[
                        Typography.caption,
                        styles.copyBtnText,
                        isCopied && styles.copyBtnSuccessText,
                      ]}
                    >
                      {isCopied ? 'Copied' : 'Copy'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: Spacing.xs,
  },
  eventRow: {
    flexDirection: 'row',
    marginBottom: Spacing.sm,
  },
  nodeColumn: {
    alignItems: 'center',
    width: 32,
    marginRight: Spacing.xs,
  },
  nodeCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
    backgroundColor: '#ffffff',
  },
  latestNodeCircle: {
    borderWidth: 2,
    shadowColor: Colors.ink,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  verticalLine: {
    flex: 1,
    width: 2,
    backgroundColor: Colors.hairline,
    marginVertical: 2,
  },
  contentCard: {
    flex: 1,
    backgroundColor: Colors.panel,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.hairline,
    padding: Spacing.sm,
    gap: 4,
  },
  latestContentCard: {
    borderColor: Colors.roles.MANUFACTURER.primary,
    backgroundColor: '#ffffff',
  },
  eventHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eventTitle: {
    fontWeight: '600',
    color: Colors.ink,
  },
  badgesCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actorText: {
    color: Colors.slate,
  },
  notesText: {
    color: Colors.ink,
    marginTop: 2,
  },
  metadataContainer: {
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: Colors.hairlineSoft,
    paddingTop: 4,
  },
  metadataToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metadataToggleText: {
    color: Colors.inkMuted,
    fontSize: 11,
    fontWeight: '600',
    flex: 1,
  },
  metadataDetailsBox: {
    backgroundColor: Colors.surface2,
    borderRadius: Radii.sm,
    padding: 6,
    marginTop: 4,
    gap: 3,
  },
  metadataItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaKeyText: {
    color: Colors.inkMuted,
    fontSize: 10,
    fontWeight: '700',
  },
  metaValText: {
    color: Colors.ink,
    fontSize: 11,
    fontWeight: '500',
  },
  hashRowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  hashBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.surface2,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.sm,
    alignSelf: 'flex-start',
    flexShrink: 1,
  },
  hashLabel: {
    fontSize: 10,
    fontFamily: 'JetBrainsMono-Bold',
    color: Colors.slate,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.surface2,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: Radii.sm,
  },
  copyBtnSuccess: {
    backgroundColor: Colors.successBg,
    borderColor: Colors.successBorder,
    borderWidth: 1,
  },
  copyBtnText: {
    fontSize: 10,
    color: Colors.slate,
    fontWeight: '600',
  },
  copyBtnSuccessText: {
    color: Colors.semanticSuccess,
  },
  emptyContainer: {
    padding: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  emptyText: {
    color: Colors.slate,
  },
});
