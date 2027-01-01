import React, { forwardRef, memo } from 'react';
import { Platform, StyleSheet, View, type ViewProps, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, LinearGradient as SvgGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { cardShadow, radiusFor, type Theme } from '../../lib/theme';

const fill: ViewStyle = { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 };
const web = Platform.OS === 'web';
type Tone = 'card' | 'inset' | 'ink' | 'chrome';

// Theme tokens are six-digit hex. Never apply opacity to the content tree.
function alpha(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

type Parts = { base: ViewStyle; reflection: [string, string, string]; lip: string };
const cache = new WeakMap<Theme, Partial<Record<Tone, Parts>>>();
function material(theme: Theme, tone: Tone): Parts {
  let tones = cache.get(theme);
  if (!tones) { tones = {}; cache.set(theme, tones); }
  const cached = tones[tone];
  if (cached) return cached;
  const ink = tone === 'ink', inset = tone === 'inset', chrome = tone === 'chrome';
  const dark = theme.dark || ink;
  const reflection: Parts['reflection'] = dark
    ? [alpha('#FFFFFF', ink ? .13 : .085), alpha('#FFFFFF', .015), alpha(theme.accent, .075)]
    : [alpha('#FFFFFF', inset ? .40 : .61), alpha('#FFFFFF', .08), alpha(theme.accent, .075)];
  const lip = alpha('#FFFFFF', dark ? .28 : .96);
  const base: ViewStyle = {
    // Navigation floats over text, so its backing must be denser than a data card.
    backgroundColor: ink ? alpha('#102E3B', theme.dark ? .76 : .82) : chrome ? alpha(theme.tabBar, theme.dark ? .95 : .93)
      : alpha(inset ? theme.cardAlt : theme.card, inset ? .36 : theme.dark ? .61 : .45),
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: alpha('#FFFFFF', dark ? .18 : .77),
    ...(web ? {
      // One paint layer per surface; no extra DOM/layout observers for a long list.
      backgroundImage: `linear-gradient(145deg, ${reflection[0]} 0%, ${reflection[1]} 56%, ${reflection[2]} 100%)`,
      ...(!inset ? { backdropFilter: chrome ? 'blur(18px)' : 'blur(10px) saturate(115%)', WebkitBackdropFilter: chrome ? 'blur(18px)' : 'blur(10px) saturate(115%)' } : {}),
      borderTopColor: lip,
    } : {}),
  };
  return tones[tone] = { base, reflection, lip };
}

/** Web uses a CSS lens; native uses a static translucent gradient, not a screen capture/blur. */
export const GlassSurface = forwardRef<View, ViewProps & { theme: Theme; tone?: Tone; radius?: number; raised?: boolean }>(
  function GlassSurface({ theme, tone = 'card', radius = radiusFor.card, raised = false, style, children, ...rest }, ref) {
    const { base, reflection, lip } = material(theme, tone);
    const outer = StyleSheet.flatten(style);
    const r = typeof outer?.borderRadius === 'number' ? outer.borderRadius : radius;
    return (
      <View ref={ref} {...rest} style={[base, { borderRadius: radius }, raised && {
        ...cardShadow(theme), shadowOpacity: theme.dark ? .24 : .085,
      }, style]}>
        {!web && <LinearGradient accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none"
          colors={reflection} locations={[0, .56, 1]} start={{ x: .06, y: 0 }} end={{ x: .94, y: 1 }}
          style={[fill, { borderRadius: r, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: lip }]} />}
        {children}
      </View>
    );
  },
);

/** One stationary, non-interactive light field behind every screen. The broad curved
 * bands give the eye something to follow through the cards without clutter behind type. */
export const GlassBackdrop = memo(function GlassBackdrop({ theme }: { theme: Theme }) {
  const d = theme.dark;
  return (
    <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[fill, { overflow: 'hidden' }]}>
      <Svg width="100%" height="100%" viewBox="0 0 400 860" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id="glass-teal" cx="92%" cy="28%" rx="92%" ry="55%">
            <Stop offset="0" stopColor={theme.accent} stopOpacity={d ? .28 : .32} />
            <Stop offset="1" stopColor={theme.accent} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="glass-prism" cx="0%" cy="49%" rx="80%" ry="45%">
            <Stop offset="0" stopColor={d ? '#7771B5' : '#9894D8'} stopOpacity={d ? .32 : .27} />
            <Stop offset="1" stopColor="#9894D8" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="glass-mint" cx="88%" cy="94%" rx="84%" ry="46%">
            <Stop offset="0" stopColor={d ? '#32988D' : '#78C7B7'} stopOpacity={d ? .28 : .40} />
            <Stop offset="1" stopColor="#78C7B7" stopOpacity="0" />
          </RadialGradient>
          <SvgGradient id="glass-band" x1="0%" y1="0%" x2="100%" y2="100%" gradientUnits="objectBoundingBox">
            <Stop offset="0" stopColor={theme.primary} stopOpacity={d ? .18 : .14} />
            <Stop offset=".55" stopColor={theme.accent} stopOpacity={d ? .03 : .04} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={d ? .08 : .29} />
          </SvgGradient>
        </Defs>
        <Rect width="400" height="860" fill="url(#glass-teal)" />
        <Rect width="400" height="860" fill="url(#glass-prism)" />
        <Rect width="400" height="860" fill="url(#glass-mint)" />
        <Path d="M-24 65 C140 135 280 124 434 322 L434 422 C292 244 114 238 -24 153Z" fill="url(#glass-band)" />
        <Path d="M-24 586 C119 500 250 610 434 420 L434 484 C263 668 101 568 -24 681Z" fill="url(#glass-band)" />
        <Path d="M-24 586 C119 500 250 610 434 420" fill="none" stroke="#FFFFFF" strokeWidth="1" strokeOpacity={d ? .12 : .46} />
      </Svg>
    </View>
  );
});
