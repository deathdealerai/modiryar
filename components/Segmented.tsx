import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { Ionicons } from '../lib/icons';
import { T, useTheme } from './ui';
import { inkOn, radiusFor, SP } from '../lib/theme';
import { useReduceMotion } from '../lib/motionPref';
import { useHaptics } from './motion';
import { useTourTarget } from './tour/registry';

export type SegItem = { key: string; label: string; icon?: string; size?: number };
function SegCell({ item, active, tourId, wrap, onPress }: { item: SegItem; active: boolean; tourId?: string; wrap: boolean; onPress: () => void }) {
  const theme = useTheme();
  const ref = useTourTarget(tourId || `seg-unused-${item.key}`);
  return <View style={{ flex: 1, minWidth: 0 }} collapsable={false} ref={tourId ? (ref as any) : undefined}>
    <Pressable onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: active }} aria-selected={active} accessibilityLabel={item.label}
      style={{ flex: 1, minWidth: 0, minHeight: wrap ? 54 : 44, paddingVertical: wrap ? SP.xs : SP.md, borderRadius: radiusFor.control, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: item.icon ? SP.xs : 0 }}>
      {item.icon && <Ionicons name={item.icon as any} size={(item.size || 12.5) + 2.5} color={active ? inkOn(theme.primary) : theme.muted} />}
      <T weight="700" center size={item.size || 12.5} color={active ? inkOn(theme.primary) : theme.subtext} numberOfLines={wrap ? 2 : 1}
        style={wrap ? { maxWidth: '100%', flexShrink: 1, lineHeight: (item.size || 12.5) * 1.45 } : undefined}>{item.label}</T>
    </Pressable>
  </View>;
}

export function Segmented({ items, value, onChange, style, tourPrefix, wrapLabels = false }: { items: SegItem[]; value: string; onChange: (k: string) => void; style?: any; tourPrefix?: string; wrapLabels?: boolean }) {
  const theme = useTheme(), haptics = useHaptics(), reduce = useReduceMotion();
  const idx = Math.max(0, items.findIndex(i => i.key === value));
  const anim = useRef(new Animated.Value(idx)).current;
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (reduce) { anim.setValue(idx); return; }
    const move = Animated.timing(anim, { toValue: idx, duration: 160, useNativeDriver: false });
    move.start(); return () => move.stop();
  }, [idx, anim, reduce]);
  const cell = width / Math.max(1, items.length);
  return <View style={[{ backgroundColor: theme.card, borderRadius: radiusFor.control, padding: SP.xs, borderWidth: 1, borderColor: theme.border }, style]}>
    <View accessibilityRole="tablist" onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ flexDirection: 'row-reverse' }}>
      {cell > 0 && <Animated.View pointerEvents="none" testID="segment-indicator" style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: cell, backgroundColor: theme.primary, borderRadius: radiusFor.control,
        transform: [{ translateX: Animated.multiply(anim, -cell) }] }} />}
      {items.map(it => <SegCell key={it.key} item={it} wrap={wrapLabels} active={it.key === value} tourId={tourPrefix && `${tourPrefix}-${it.key}`} onPress={() => { haptics('light'); onChange(it.key); }} />)}
    </View>
  </View>;
}
