import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { Brand, BrandFonts } from '@/constants/brand';

/**
 * Interactive "Places to Visit" pin picker, matching the website's own stack:
 * Leaflet.js + raw OpenStreetMap tiles (no API key) rendered inside a WebView
 * (works in Expo Go, unlike react-native-maps — no custom dev build needed),
 * plus the free public Nominatim API for forward/reverse geocoding, called
 * directly from RN via fetch rather than from inside the WebView's JS.
 */
export type PickedPlace = { name: string; lat: number; lng: number };

const DEFAULT_CENTER = { lat: 12.8797, lng: 121.774 }; // Philippines centroid

function buildMapHtml(lat: number, lng: number, hasPin: boolean): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { height: 100%; margin: 0; padding: 0; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const map = L.map('map').setView([${lat}, ${lng}], ${hasPin ? 15 : 6});
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    let marker = ${hasPin ? `L.marker([${lat}, ${lng}]).addTo(map)` : 'null'};
    map.on('click', function (e) {
      if (marker) { marker.setLatLng(e.latlng); } else { marker = L.marker(e.latlng).addTo(map); }
      window.ReactNativeWebView.postMessage(JSON.stringify({ lat: e.latlng.lat, lng: e.latlng.lng }));
    });
    window.__setPin = function (lat, lng) {
      const ll = [lat, lng];
      if (marker) { marker.setLatLng(ll); } else { marker = L.marker(ll).addTo(map); }
      map.setView(ll, 15);
    };
  </script>
</body>
</html>`;
}

export function PlaceMapPicker({
  visible,
  initialValue,
  onClose,
  onSave,
}: {
  visible: boolean;
  initialValue?: PickedPlace | null;
  onClose: () => void;
  onSave: (place: PickedPlace) => void;
}) {
  const webViewRef = useRef<WebView>(null);
  const [name, setName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [suggestions, setSuggestions] = useState<{ label: string; lat: number; lng: number }[]>([]);
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (!visible) return;
    setName(initialValue?.name ?? '');
    setSearchQuery('');
    setSuggestions([]);
    setPin(initialValue ? { lat: initialValue.lat, lng: initialValue.lng } : null);
  }, [visible, initialValue]);

  const initialHtml = useMemo(
    () => buildMapHtml(pin?.lat ?? DEFAULT_CENTER.lat, pin?.lng ?? DEFAULT_CENTER.lng, !!pin),
    // Only regenerated when the modal (re)opens — afterwards the pin moves via injectJavaScript, not a WebView reload.
    [visible],
  );

  const runSearch = async (query: string) => {
    setSearchQuery(query);
    if (query.trim().length < 3) {
      setSuggestions([]);
      return;
    }
    setSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(query)}`,
        { headers: { Accept: 'application/json' } },
      );
      const data = await res.json();
      setSuggestions(
        (Array.isArray(data) ? data : []).map((d: { display_name: string; lat: string; lon: string }) => ({
          label: d.display_name,
          lat: parseFloat(d.lat),
          lng: parseFloat(d.lon),
        })),
      );
    } catch {
      setSuggestions([]);
    } finally {
      setSearching(false);
    }
  };

  const selectSuggestion = (s: { label: string; lat: number; lng: number }) => {
    setName((prev) => prev || s.label.split(',')[0]);
    setPin({ lat: s.lat, lng: s.lng });
    setSuggestions([]);
    setSearchQuery('');
    webViewRef.current?.injectJavaScript(`window.__setPin(${s.lat}, ${s.lng}); true;`);
  };

  const onMapMessage = async (event: { nativeEvent: { data: string } }) => {
    try {
      const { lat, lng } = JSON.parse(event.nativeEvent.data);
      setPin({ lat, lng });
      if (!name.trim()) {
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
            { headers: { Accept: 'application/json' } },
          );
          const data = await res.json();
          const label = data?.display_name?.split(',')[0];
          if (label) setName(label);
        } catch {
          // Reverse geocoding is a nicety only — the pin itself is already set either way.
        }
      }
    } catch {
      // Malformed postMessage payload — ignore.
    }
  };

  const canSave = !!pin && name.trim().length > 0;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Pin a Place to Visit</Text>
          <Pressable style={styles.closeButton} onPress={onClose} hitSlop={6}>
            <Ionicons name="close" size={20} color={Brand.navy} />
          </Pressable>
        </View>

        <View style={styles.searchWrap}>
          <Ionicons name="search" size={15} color={Brand.muted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search a place name…"
            placeholderTextColor={Brand.muted}
            value={searchQuery}
            onChangeText={runSearch}
          />
          {searching && <ActivityIndicator size="small" color={Brand.teal2} />}
        </View>
        {suggestions.length > 0 && (
          <View style={styles.suggestionList}>
            {suggestions.map((s, i) => (
              <Pressable key={i} style={styles.suggestionRow} onPress={() => selectSuggestion(s)}>
                <Ionicons name="location-outline" size={14} color={Brand.teal2} />
                <Text style={styles.suggestionText} numberOfLines={2}>
                  {s.label}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        <View style={styles.mapWrap}>
          <WebView
            ref={webViewRef}
            source={{ html: initialHtml }}
            onMessage={onMapMessage}
            style={{ flex: 1 }}
          />
        </View>
        <Text style={styles.hint}>Tap anywhere on the map to drop a pin, or search above.</Text>

        <Text style={styles.fieldLabel}>Place Name</Text>
        <TextInput
          style={styles.nameInput}
          placeholder="e.g. Chocolate Hills"
          placeholderTextColor={Brand.muted}
          value={name}
          onChangeText={setName}
        />

        <View style={styles.footer}>
          <Pressable style={styles.btnCancel} onPress={onClose}>
            <Text style={styles.btnCancelText}>Cancel</Text>
          </Pressable>
          <Pressable
            style={[styles.btnSave, !canSave && styles.btnSaveDisabled]}
            disabled={!canSave}
            onPress={() => pin && onSave({ name: name.trim(), lat: pin.lat, lng: pin.lng })}>
            <Text style={styles.btnSaveText}>Save Place</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Brand.white, padding: 16, paddingTop: 50 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  headerTitle: { fontFamily: BrandFonts.heading, fontSize: 16, color: Brand.navy },
  closeButton: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#f0f2f5', alignItems: 'center', justifyContent: 'center' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  searchInput: { flex: 1, fontFamily: BrandFonts.body, fontSize: 13, color: Brand.navy },
  suggestionList: {
    borderWidth: 1,
    borderColor: Brand.border,
    borderRadius: 10,
    marginTop: 4,
    maxHeight: 160,
    overflow: 'hidden',
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  suggestionText: { flex: 1, fontFamily: BrandFonts.body, fontSize: 12, color: Brand.navy },
  mapWrap: {
    flex: 1,
    marginTop: 12,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Brand.border,
  },
  hint: { fontFamily: BrandFonts.body, fontSize: 10.5, color: Brand.muted, marginTop: 6 },
  fieldLabel: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 12,
    marginBottom: 6,
  },
  nameInput: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.navy,
  },
  footer: { flexDirection: 'row', gap: 10, marginTop: 14 },
  btnCancel: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: Brand.border,
    alignItems: 'center',
  },
  btnCancelText: { fontFamily: BrandFonts.bodySemiBold, fontSize: 12.5, color: Brand.muted },
  btnSave: { flex: 2, backgroundColor: Brand.coral, borderRadius: 9, paddingVertical: 12, alignItems: 'center' },
  btnSaveDisabled: { opacity: 0.5 },
  btnSaveText: { fontFamily: BrandFonts.bodyBold, fontSize: 12.5, color: Brand.white },
});
