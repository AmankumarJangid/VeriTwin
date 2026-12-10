import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View, Text, ViewStyle } from 'react-native';
import { Image, ImageStyle } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { storage } from '@/utils/storage';
import { normalizeAssetUrl } from '@/utils/assets';
import { Colors } from '@/theme/colors';
import { Radii } from '@/theme/spacing';

const TOKEN_KEY = 'vt_access_token';

interface AuthenticatedImageProps {
  url: string;
  style?: ImageStyle;
  containerStyle?: ViewStyle;
  resizeMode?: 'contain' | 'cover' | 'fill';
  placeholderIcon?: keyof typeof Ionicons.glyphMap;
  alt?: string;
}

export function AuthenticatedImage({
  url,
  style,
  containerStyle,
  resizeMode = 'contain',
  placeholderIcon = 'image-outline',
  alt,
}: AuthenticatedImageProps) {
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;
    storage.getItem(TOKEN_KEY).then((t) => {
      if (isMounted) {
        setToken(t);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const normalizedUrl = normalizeAssetUrl(url);

  if (!url || error) {
    return (
      <View style={[styles.placeholderContainer, containerStyle]}>
        <Ionicons name={placeholderIcon} size={28} color={Colors.hairline} />
        <Text style={styles.placeholderText}>{alt || 'Image unavailable'}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, containerStyle]}>
      <Image
        source={{
          uri: normalizedUrl,
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        }}
        contentFit={resizeMode}
        style={[styles.image, style]}
        onLoadStart={() => setLoading(true)}
        onLoad={() => setLoading(false)}
        onError={() => {
          setLoading(false);
          setError(true);
        }}
        cachePolicy="memory-disk"
      />
      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="small" color={Colors.roles.MANUFACTURER.primary} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderContainer: {
    backgroundColor: Colors.panel,
    borderWidth: 1,
    borderColor: Colors.hairline,
    borderRadius: Radii.md,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  placeholderText: {
    marginTop: 6,
    fontSize: 12,
    color: Colors.slate,
    fontFamily: 'Inter-Regular',
  },
});
