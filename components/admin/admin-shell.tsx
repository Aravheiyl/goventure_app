import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  interpolate,
  interpolateColor,
  runOnJS,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Line, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { buildWavePoints, CloudPuffs, CornerLeaf, pointsToPath } from '@/components/onboarding/decor';
import { Brand, BrandFonts } from '@/constants/brand';
import { useAuth } from '@/contexts/auth-context';
import { useNotifications } from '@/contexts/notifications-context';

export type AdminNavKey =
  | 'dashboard'
  | 'bookings'
  | 'documents'
  | 'messages'
  | 'notifications'
  | 'tours'
  | 'custom-tours'
  | 'calendar'
  | 'payments'
  | 'accounts'
  | 'profile'
  | 'settings';

const NAV_ITEMS: { key: AdminNavKey; label: string; icon: keyof typeof Ionicons.glyphMap; href: string }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: 'grid-outline', href: '/admin/dashboard' },
  { key: 'bookings', label: 'Bookings', icon: 'clipboard-outline', href: '/admin/bookings' },
  { key: 'documents', label: 'Documents', icon: 'document-text-outline', href: '/admin/documents' },
  { key: 'messages', label: 'Messages', icon: 'mail-outline', href: '/admin/messages' },
  { key: 'notifications', label: 'Notifications', icon: 'notifications-outline', href: '/admin/notifications' },
  { key: 'tours', label: 'Tours', icon: 'map-outline', href: '/admin/tours' },
  { key: 'custom-tours', label: 'Custom Trip Requests', icon: 'compass-outline', href: '/admin/custom-tours' },
  { key: 'calendar', label: 'Calendar', icon: 'calendar-outline', href: '/admin/calendar' },
  { key: 'payments', label: 'Payments', icon: 'card-outline', href: '/admin/payments' },
  { key: 'accounts', label: 'Accounts', icon: 'people-outline', href: '/admin/accounts' },
  { key: 'profile', label: 'Profile', icon: 'person-circle-outline', href: '/admin/profile' },
  { key: 'settings', label: 'Settings', icon: 'settings-outline', href: '/admin/settings' },
];

// Full menu lives in the drawer; the four most common destinations get their
// own floating bottom nav instead of being duplicated in both places.
const DRAWER_KEYS: AdminNavKey[] = ['tours', 'custom-tours', 'documents', 'payments', 'calendar', 'accounts', 'profile', 'settings'];
const BOTTOM_NAV_KEYS: AdminNavKey[] = ['dashboard', 'bookings', 'messages', 'notifications'];

// Pending-item counts shown as coral badges in the drawer; omitted keys render no badge.
const DRAWER_BADGES: Partial<Record<AdminNavKey, number>> = {
  documents: 3,
  payments: 2,
};

export function AdminShell({
  activeNav,
  title,
  subtitle,
  variant = 'hero',
  userName,
  userEmail,
  userRole = 'Administrator',
  children,
}: {
  activeNav: AdminNavKey;
  title: string;
  subtitle: string;
  /** 'hero' shows the full animated welcome card (Dashboard only); 'compact' is a slim title bar for everything else. */
  variant?: 'hero' | 'compact';
  userName?: string;
  userEmail?: string;
  userRole?: string;
  children: React.ReactNode;
}) {
  const { width } = useWindowDimensions();
  const { user, signOut } = useAuth();
  const displayName = userName ?? user?.name ?? 'Maria Santos';
  const displayEmail = userEmail ?? user?.email ?? 'maria.santos@goventure.ph';
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [logoutVisible, setLogoutVisible] = useState(false);

  const cloudDrift = useSharedValue(0);

  useEffect(() => {
    cloudDrift.value = withRepeat(
      withTiming(1, { duration: 9000, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [cloudDrift]);

  const cloud1Style = useAnimatedStyle(() => ({ transform: [{ translateX: cloudDrift.value * 12 }] }));
  const cloud2Style = useAnimatedStyle(() => ({ transform: [{ translateX: -cloudDrift.value * 9 }] }));

  return (
    <View style={styles.root}>
      <View style={styles.sunGlowWrap} pointerEvents="none">
        <Svg width={260} height={220} viewBox="0 0 260 220">
          <Defs>
            <RadialGradient id="adminSun" cx="50%" cy="0%" r="65%">
              <Stop offset="0%" stopColor={Brand.gold} stopOpacity={0.22} />
              <Stop offset="100%" stopColor={Brand.gold} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={130} cy={20} r={130} fill="url(#adminSun)" />
        </Svg>
      </View>
      <CornerLeaf style={styles.leafTopLeft} rotate="-16deg" size={64} opacity={0.05} />
      <CornerLeaf style={styles.leafTopRight} rotate="150deg" mirror size={64} opacity={0.05} />
      <Animated.View style={[styles.cloud, styles.cloud1, cloud1Style]} pointerEvents="none">
        <CloudPuffs scale={0.5} />
      </Animated.View>
      <Animated.View style={[styles.cloud, styles.cloud2, cloud2Style]} pointerEvents="none">
        <CloudPuffs scale={0.36} />
      </Animated.View>

      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {variant === 'compact' ? (
          <CompactHeader title={title} subtitle={subtitle} onMenuPress={() => setDrawerOpen(true)} />
        ) : (
          <Header
            activeNav={activeNav}
            title={title}
            subtitle={subtitle}
            width={width}
            onMenuPress={() => setDrawerOpen(true)}
          />
        )}

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentInner}
          showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      </SafeAreaView>

      <BottomNav activeNav={activeNav} />

      <Drawer
        visible={drawerOpen}
        activeNav={activeNav}
        userName={displayName}
        userEmail={displayEmail}
        userRole={userRole}
        onClose={() => setDrawerOpen(false)}
        onLogoutPress={() => {
          setDrawerOpen(false);
          setLogoutVisible(true);
        }}
      />

      <LogoutModal
        visible={logoutVisible}
        onCancel={() => setLogoutVisible(false)}
        onConfirm={() => {
          setLogoutVisible(false);
          signOut().then(() => router.replace('/welcome'));
        }}
      />
    </View>
  );
}

function GlassButton({
  shape = 'circle',
  size = 46,
  onPress,
  children,
}: {
  shape?: 'circle' | 'square';
  size?: number;
  onPress?: () => void;
  children: React.ReactNode;
}) {
  const scale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => {
        scale.value = withTiming(0.96, { duration: 90 });
      }}
      onPressOut={() => {
        scale.value = withTiming(1, { duration: 160, easing: Easing.out(Easing.back(2)) });
      }}
      hitSlop={6}>
      <Animated.View
        style={[
          styles.glassButton,
          { width: size, height: size, borderRadius: shape === 'circle' ? size / 2 : 14 },
          pressStyle,
        ]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

// Each admin section gets its own icon + label pulled straight from NAV_ITEMS,
// so the hero card adapts automatically without every page needing new props.
function getSectionMeta(activeNav: AdminNavKey) {
  return NAV_ITEMS.find((item) => item.key === activeNav) ?? NAV_ITEMS[0];
}

function Header({
  activeNav,
  title,
  subtitle,
  width,
  onMenuPress,
}: {
  activeNav: AdminNavKey;
  title: string;
  subtitle: string;
  width: number;
  onMenuPress: () => void;
}) {
  const section = getSectionMeta(activeNav);

  const cardOpacity = useSharedValue(0);
  const cardScale = useSharedValue(0.96);
  const cardTranslateY = useSharedValue(30);
  const planePulse = useSharedValue(0);
  const menuMorph = useSharedValue(0);
  const sunGlow = useSharedValue(0);
  const greetingOpacity = useSharedValue(0);

  const cardWidth = Math.max(width - 32, 200);
  const routeWidth = cardWidth - 40 - 40;

  useEffect(() => {
    // "Daybreak" entrance: card lands, the sun rises behind the waves, the
    // plane makes its one flight, and the greeting fades in last of all.
    cardOpacity.value = withTiming(1, { duration: 500, easing: Easing.out(Easing.cubic) });
    cardScale.value = withTiming(1, { duration: 500, easing: Easing.out(Easing.cubic) });
    cardTranslateY.value = withTiming(0, { duration: 500, easing: Easing.out(Easing.cubic) });

    sunGlow.value = withSequence(
      withTiming(1, { duration: 1500, easing: Easing.out(Easing.sin) }),
      withRepeat(
        withSequence(
          withTiming(0.95, { duration: 3000, easing: Easing.inOut(Easing.sin) }),
          withTiming(1, { duration: 3000, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
      ),
    );

    // The airplane flies its dotted route once when the screen opens, then stops.
    planePulse.value = withDelay(500, withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.ease) }));

    greetingOpacity.value = withDelay(1800, withTiming(1, { duration: 450, easing: Easing.out(Easing.cubic) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cardStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ scale: cardScale.value }, { translateY: cardTranslateY.value }],
  }));

  const planeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(planePulse.value, [0, 0.06, 0.94, 1], [0, 1, 1, 0]),
    transform: [{ translateX: interpolate(planePulse.value, [0, 1], [0, routeWidth - 40]) }],
  }));

  const greetingStyle = useAnimatedStyle(() => ({
    opacity: greetingOpacity.value,
    transform: [{ translateY: interpolate(greetingOpacity.value, [0, 1], [6, 0]) }],
  }));

  const handleMenuPress = () => {
    menuMorph.value = withSequence(
      withTiming(1, { duration: 180 }),
      withDelay(420, withTiming(0, { duration: 220 })),
    );
    onMenuPress();
  };

  const menuIconStyle = useAnimatedStyle(() => ({
    opacity: 1 - menuMorph.value,
    transform: [{ scale: 1 - menuMorph.value * 0.3 }],
  }));
  const planeIconStyle = useAnimatedStyle(() => ({
    opacity: menuMorph.value,
    transform: [{ scale: 0.7 + menuMorph.value * 0.3 }],
  }));

  return (
    <View style={[styles.headerWrap, { width: cardWidth + 32 }]}>
      <Animated.View style={[styles.heroCardShadow, cardStyle]}>
        <View style={[styles.heroCard, { width: cardWidth }]}>
          <LinearGradient
            colors={['#0D3B66', '#184D82', '#236DA5']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
            <Defs>
              <RadialGradient id="heroSun" cx="8%" cy="6%" r="55%">
                <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.24} />
                <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect x={0} y={0} width="100%" height="100%" fill="url(#heroSun)" />
          </Svg>
          <View style={[styles.heroCircle, styles.heroCircle1]} pointerEvents="none" />
          <View style={[styles.heroCircle, styles.heroCircle2]} pointerEvents="none" />
          <View style={[styles.heroCircle, styles.heroCircle3]} pointerEvents="none" />
          <View style={styles.heroTopHighlight} pointerEvents="none" />

          <HeroSunrise sunGlow={sunGlow} />
          <HeroWaves width={cardWidth} />
          <HeroBirds width={cardWidth} />
          <CornerLeaf style={styles.heroLeaf} rotate="8deg" size={54} opacity={0.08} />

          <Ionicons
            name={section.icon}
            size={100}
            color={Brand.white}
            style={styles.heroWatermark}
            pointerEvents="none"
          />

          <View style={styles.heroContent}>
            <View style={styles.heroTopRow}>
              <GlassButton shape="square" onPress={handleMenuPress}>
                <View style={styles.menuIconStage}>
                  <Animated.View style={[styles.menuIconLayer, menuIconStyle]}>
                    <Ionicons name="menu" size={19} color={Brand.white} />
                  </Animated.View>
                  <Animated.View style={[styles.menuIconLayer, planeIconStyle]}>
                    <Ionicons name="airplane" size={17} color={Brand.gold} />
                  </Animated.View>
                </View>
              </GlassButton>

              <View style={styles.sectionBadge}>
                <Ionicons name={section.icon} size={12} color={Brand.white} />
                <Text style={styles.sectionBadgeText}>{section.label}</Text>
              </View>
            </View>

            <Animated.View style={greetingStyle}>
              <Text style={styles.headerTitle}>{title}</Text>
              <Text style={styles.headerSubtitle} numberOfLines={2}>
                {subtitle}
              </Text>
            </Animated.View>

            <View style={styles.headerRouteWrap}>
              <Ionicons
                name="airplane"
                size={13}
                color={Brand.gold}
                style={{ transform: [{ rotate: '90deg' }] }}
              />
              <Svg width={routeWidth} height={10} viewBox={`0 0 ${routeWidth} 10`}>
                <Path
                  d={`M2,5 L${routeWidth - 2},5`}
                  stroke={Brand.gold}
                  strokeWidth={1.2}
                  strokeDasharray="0.1,7"
                  strokeLinecap="round"
                  opacity={0.55}
                />
              </Svg>
              <Ionicons name="location" size={13} color={Brand.gold} style={styles.headerRoutePin} />
              <Animated.View style={[styles.headerRoutePlaneDot, planeStyle]}>
                <Ionicons
                  name="airplane"
                  size={11}
                  color={Brand.white}
                  style={{ transform: [{ rotate: '90deg' }] }}
                />
              </Animated.View>
            </View>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

function CompactHeader({
  title,
  subtitle,
  onMenuPress,
}: {
  title: string;
  subtitle?: string;
  onMenuPress: () => void;
}) {
  const entranceOpacity = useSharedValue(0);
  const entranceY = useSharedValue(-8);

  useEffect(() => {
    entranceOpacity.value = withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) });
    entranceY.value = withTiming(0, { duration: 380, easing: Easing.out(Easing.cubic) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const entranceStyle = useAnimatedStyle(() => ({
    opacity: entranceOpacity.value,
    transform: [{ translateY: entranceY.value }],
  }));

  return (
    <View style={styles.compactHeaderWrap}>
      <Animated.View style={[styles.compactHeaderCardShadow, entranceStyle]}>
        <LinearGradient
          colors={['#0D3B66', '#184D82', '#236DA5']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.compactHeaderCard}>
          <GlassButton size={34} onPress={onMenuPress}>
            <Ionicons name="menu" size={16} color={Brand.white} />
          </GlassButton>
          <View style={styles.compactHeaderTextWrap}>
            <Text style={styles.compactHeaderTitle} numberOfLines={1}>
              {title}
            </Text>
            {!!subtitle && (
              <Text style={styles.compactHeaderSubtitle} numberOfLines={1}>
                {subtitle}
              </Text>
            )}
          </View>
        </LinearGradient>
      </Animated.View>
    </View>
  );
}

/** Soft glowing sun, partially hidden behind the wave band near the hero card's lower-right. */
function HeroSunrise({ sunGlow }: { sunGlow: SharedValue<number> }) {
  const glowStyle = useAnimatedStyle(() => ({ opacity: sunGlow.value * 0.55 }));

  return (
    <Animated.View style={[styles.heroSunWrap, glowStyle]} pointerEvents="none">
      <Svg width={90} height={90} viewBox="0 0 90 90">
        <Defs>
          <RadialGradient id="heroSunrise" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={Brand.gold} stopOpacity={0.9} />
            <Stop offset="100%" stopColor={Brand.gold} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={45} cy={45} r={45} fill="url(#heroSunrise)" />
      </Svg>
    </Animated.View>
  );
}

/** Four-layer wave band across the hero card's lower edge, each layer swaying at its own speed. */
function HeroWaves({ width }: { width: number }) {
  const a = useSharedValue(0);
  const b = useSharedValue(0);
  const c = useSharedValue(0);
  const d = useSharedValue(0);

  useEffect(() => {
    a.value = withRepeat(withTiming(1, { duration: 12000, easing: Easing.inOut(Easing.sin) }), -1, true);
    b.value = withRepeat(withTiming(1, { duration: 10500, easing: Easing.inOut(Easing.sin) }), -1, true);
    c.value = withRepeat(withTiming(1, { duration: 9000, easing: Easing.inOut(Easing.sin) }), -1, true);
    d.value = withRepeat(withTiming(1, { duration: 8000, easing: Easing.inOut(Easing.sin) }), -1, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const h = 40;
  const w = width + 30;
  const layer1 = pointsToPath(buildWavePoints(w, h, 0.34, 5, 3, 0));
  const layer2 = pointsToPath(buildWavePoints(w, h, 0.54, 6, 3, 0.8));
  const layer3 = pointsToPath(buildWavePoints(w, h, 0.72, 5, 3.2, 1.6));
  const layer4 = pointsToPath(buildWavePoints(w, h, 0.88, 4, 3.4, 2.3));

  const style1 = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(a.value, [0, 1], [-14, 14]) }] }));
  const style2 = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(b.value, [0, 1], [10, -10]) }] }));
  const style3 = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(c.value, [0, 1], [-8, 8]) }] }));
  const style4 = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(d.value, [0, 1], [6, -6]) }] }));

  return (
    <View style={[styles.heroWavesWrap, { height: h }]} pointerEvents="none">
      <Animated.View style={[styles.heroWaveLayer, style1]}>
        <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
          <Path d={`${layer1} L${w},${h} L0,${h} Z`} fill="#1E4B45" opacity={0.28} />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.heroWaveLayer, style2]}>
        <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
          <Path d={`${layer2} L${w},${h} L0,${h} Z`} fill={Brand.teal} opacity={0.42} />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.heroWaveLayer, style3]}>
        <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
          <Path d={`${layer3} L${w},${h} L0,${h} Z`} fill="#9FE8DE" opacity={0.45} />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.heroWaveLayer, style4]}>
        <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
          <Path d={`${layer4} L${w},${h} L0,${h} Z`} fill="#FFF7D6" opacity={0.55} />
        </Svg>
      </Animated.View>
    </View>
  );
}

/** Two tiny birds that cross the upper sky of the hero card once every 20s. */
function HeroBirds({ width }: { width: number }) {
  const fly = useSharedValue(0);

  useEffect(() => {
    fly.value = withDelay(
      2400,
      withRepeat(
        withSequence(withTiming(1, { duration: 2600, easing: Easing.linear }), withTiming(0, { duration: 0 })),
        -1,
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flyStyle = useAnimatedStyle(() => ({
    opacity: interpolate(fly.value, [0, 0.08, 0.85, 1], [0, 1, 1, 0]),
    transform: [{ translateX: interpolate(fly.value, [0, 1], [-16, width + 16]) }],
  }));

  return (
    <Animated.View style={[styles.heroBirdsWrap, flyStyle]} pointerEvents="none">
      <Svg width={20} height={8} viewBox="0 0 20 8">
        <Path d="M0,5 Q2,1 4,5 Q6,1 8,5" stroke={Brand.white} strokeWidth={1} fill="none" opacity={0.45} />
        <Path d="M9,3 Q11,-1 13,3 Q15,-1 17,3" stroke={Brand.white} strokeWidth={1} fill="none" opacity={0.35} />
      </Svg>
    </Animated.View>
  );
}

const BOTTOM_NAV_INDICATOR_WIDTH = 26;

function BottomNav({ activeNav }: { activeNav: AdminNavKey }) {
  const items = NAV_ITEMS.filter((item) => BOTTOM_NAV_KEYS.includes(item.key));
  const activeIndex = items.findIndex((item) => item.key === activeNav);
  const insets = useSafeAreaInsets();
  const { unreadCount } = useNotifications();

  const [tabCenters, setTabCenters] = useState<number[]>([]);
  const indicatorX = useSharedValue(0);
  const indicatorReady = useSharedValue(0);
  const navEntrance = useSharedValue(0);
  const didPositionIndicator = useRef(false);

  useEffect(() => {
    navEntrance.value = withDelay(350, withTiming(1, { duration: 400, easing: Easing.out(Easing.cubic) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const target = tabCenters[activeIndex];
    if (target == null) return;
    if (!didPositionIndicator.current) {
      indicatorX.value = target;
      indicatorReady.value = withTiming(1, { duration: 250 });
      didPositionIndicator.current = true;
    } else {
      indicatorX.value = withTiming(target, { duration: 280, easing: Easing.inOut(Easing.cubic) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, tabCenters]);

  const handleTabLayout = (index: number) => (e: LayoutChangeEvent) => {
    const { x, width } = e.nativeEvent.layout;
    setTabCenters((prev) => {
      const next = [...prev];
      next[index] = x + width / 2;
      return next;
    });
  };

  const navEntranceStyle = useAnimatedStyle(() => ({
    opacity: navEntrance.value,
    transform: [{ translateY: interpolate(navEntrance.value, [0, 1], [40, 0]) }],
  }));

  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: indicatorReady.value,
    transform: [{ translateX: indicatorX.value - BOTTOM_NAV_INDICATOR_WIDTH / 2 }],
  }));

  return (
    <Animated.View style={[styles.bottomNavBar, navEntranceStyle, { paddingBottom: insets.bottom + 10 }]}>
      <LinearGradient colors={['#0D3B66', '#123F6E']} style={StyleSheet.absoluteFill} />
      <Animated.View style={[styles.bottomNavIndicator, indicatorStyle]} pointerEvents="none" />
      <View style={styles.bottomNavRow}>
        {items.map((item, index) => (
          <BottomNavTab
            key={item.key}
            item={item}
            active={item.key === activeNav}
            badge={item.key === 'notifications' ? unreadCount : undefined}
            onLayout={handleTabLayout(index)}
          />
        ))}
      </View>
    </Animated.View>
  );
}

function BottomNavTab({
  item,
  active,
  badge,
  onLayout,
}: {
  item: { key: AdminNavKey; label: string; icon: keyof typeof Ionicons.glyphMap; href: string };
  active: boolean;
  badge?: number;
  onLayout: (e: LayoutChangeEvent) => void;
}) {
  const riseY = useSharedValue(0);
  const labelColor = useSharedValue(0);

  useEffect(() => {
    riseY.value = withTiming(active ? -4 : 0, { duration: 280, easing: Easing.inOut(Easing.cubic) });
    labelColor.value = withTiming(active ? 1 : 0, { duration: 280, easing: Easing.inOut(Easing.cubic) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const iconStyle = useAnimatedStyle(() => ({ transform: [{ translateY: riseY.value }] }));
  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(labelColor.value, [0, 1], ['rgba(255,255,255,0.7)', Brand.teal]),
  }));

  return (
    <Pressable
      style={styles.bottomNavTab}
      onLayout={onLayout}
      onPress={() => !active && router.push(item.href as never)}>
      <Animated.View style={[iconStyle, styles.bottomNavIconWrap]}>
        <Ionicons name={item.icon} size={20} color={active ? Brand.teal : 'rgba(255,255,255,0.7)'} />
        {!!badge && badge > 0 && (
          <View style={styles.bottomNavBadge}>
            <Text style={styles.bottomNavBadgeText} numberOfLines={1}>
              {badge > 9 ? '9+' : badge}
            </Text>
          </View>
        )}
      </Animated.View>
      <Animated.Text style={[styles.bottomNavLabel, labelStyle]}>{item.label}</Animated.Text>
    </Pressable>
  );
}

const DRAWER_HEADER_BASE_HEIGHT = 118;

/** Simple compass-rose watermark: N/E/S/W ticks + a diamond needle. */
function CompassWatermark({
  size = 74,
  opacity = 0.07,
  color = Brand.white,
  style,
}: {
  size?: number;
  opacity?: number;
  color?: string;
  style?: object;
}) {
  const c = size / 2;
  const r = size / 2 - 4;
  return (
    <View style={[{ width: size, height: size, opacity }, style]} pointerEvents="none">
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle cx={c} cy={c} r={r} stroke={color} strokeWidth={1.4} fill="none" />
        <Circle cx={c} cy={c} r={r * 0.55} stroke={color} strokeWidth={1} fill="none" />
        <Line x1={c} y1={c - r} x2={c} y2={c - r + 8} stroke={color} strokeWidth={1.4} />
        <Line x1={c} y1={c + r} x2={c} y2={c + r - 8} stroke={color} strokeWidth={1.4} />
        <Line x1={c - r} y1={c} x2={c - r + 8} y2={c} stroke={color} strokeWidth={1.4} />
        <Line x1={c + r} y1={c} x2={c + r - 8} y2={c} stroke={color} strokeWidth={1.4} />
        <Path d={`M${c},${c - r * 0.5} L${c + r * 0.14},${c} L${c},${c + r * 0.5} L${c - r * 0.14},${c} Z`} fill={color} />
      </Svg>
    </View>
  );
}

function Drawer({
  visible,
  activeNav,
  userName,
  userEmail,
  userRole,
  onClose,
  onLogoutPress,
}: {
  visible: boolean;
  activeNav: AdminNavKey;
  userName: string;
  userEmail: string;
  userRole: string;
  onClose: () => void;
  onLogoutPress: () => void;
}) {
  const insets = useSafeAreaInsets();
  const translateX = useSharedValue(-30);
  const opacity = useSharedValue(0);
  const backdropOpacity = useSharedValue(0);
  const avatarFloat = useSharedValue(0);
  const [mounted, setMounted] = useState(visible);
  const initial = userName.charAt(0).toUpperCase();
  const headerHeight = insets.top + DRAWER_HEADER_BASE_HEIGHT;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      backdropOpacity.value = withTiming(1, { duration: 200 });
      opacity.value = withTiming(1, { duration: 280, easing: Easing.out(Easing.cubic) });
      translateX.value = withTiming(0, { duration: 280, easing: Easing.out(Easing.cubic) });
    } else if (mounted) {
      backdropOpacity.value = withTiming(0, { duration: 180 });
      opacity.value = withTiming(0, { duration: 200, easing: Easing.in(Easing.cubic) });
      translateX.value = withTiming(-30, { duration: 200, easing: Easing.in(Easing.cubic) }, (finished) => {
        if (finished) runOnJS(setMounted)(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  useEffect(() => {
    avatarFloat.value = withRepeat(withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }), -1, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const drawerStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: translateX.value }],
  }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdropOpacity.value }));
  const avatarFloatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(avatarFloat.value, [0, 1], [-2, 2]) }],
  }));

  if (!mounted) return null;

  const drawerItems = NAV_ITEMS.filter((item) => DRAWER_KEYS.includes(item.key));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={visible ? 'auto' : 'none'}>
      <Animated.View style={[styles.drawerBackdrop, backdropStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>

      <Animated.View style={[styles.drawerPanel, drawerStyle]}>
        <LinearGradient colors={['#FEF9EF', '#FBEFCB', '#F5E4B8']} style={StyleSheet.absoluteFill} />

        {/* Compact header: logo + signed-in user */}
        <View style={[styles.drawerHeader, { height: headerHeight, paddingTop: insets.top }]}>
          <LinearGradient
            colors={['#0D3B66', '#175A8C', '#2EC4B6']}
            locations={[0, 0.62, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={[styles.headerCircle, styles.headerCircle1]} pointerEvents="none" />
          <View style={[styles.headerCircle, styles.headerCircle2]} pointerEvents="none" />

          <View style={styles.headerLogoRow}>
            <Image
              source={require('@/assets/images/brand/logo.png')}
              style={styles.headerLogo}
              contentFit="contain"
            />
          </View>

          <View style={styles.headerUserRow}>
            <Animated.View style={avatarFloatStyle}>
              <View style={styles.drawerAvatar}>
                <Text style={styles.drawerAvatarText}>{initial}</Text>
              </View>
            </Animated.View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.drawerProfileName} numberOfLines={1}>
                {userName}
              </Text>
              <Text style={styles.drawerProfileEmail} numberOfLines={1}>
                {userEmail}
              </Text>
            </View>
            <View style={styles.roleBadge}>
              <Text style={styles.roleBadgeText}>{userRole}</Text>
            </View>
          </View>
        </View>

        <SafeAreaView edges={['bottom']} style={{ flex: 1 }}>
          <View style={styles.sectionDividerWrap}>
            <Svg width={190} height={10} viewBox="0 0 190 10">
              <Path d="M4,5 L182,5" stroke={Brand.navy} strokeWidth={1.1} strokeDasharray="0.1,7" opacity={0.24} />
            </Svg>
            <Ionicons name="airplane" size={11} color={Brand.coral} style={styles.sectionDividerPlane} />
          </View>

          <View style={styles.drawerNav}>
            {drawerItems.map((item, index) => (
              <DrawerItem
                key={item.key}
                item={item}
                index={index}
                visible={visible}
                isActive={item.key === activeNav}
                badge={DRAWER_BADGES[item.key]}
                onPress={() => {
                  onClose();
                  if (item.key !== activeNav) router.push(item.href as never);
                }}
              />
            ))}
          </View>

          <View style={{ flex: 1 }} />

          <View style={styles.sectionDividerWrap}>
            <Svg width={190} height={10} viewBox="0 0 190 10">
              <Path d="M4,5 L182,5" stroke={Brand.navy} strokeWidth={1.1} strokeDasharray="0.1,7" opacity={0.24} />
            </Svg>
            <Ionicons name="airplane" size={11} color={Brand.coral} style={styles.sectionDividerPlane} />
          </View>
          <Pressable style={styles.drawerLogoutPill} onPress={onLogoutPress}>
            <Ionicons name="log-out-outline" size={18} color={Brand.white} />
            <Text style={styles.drawerLogoutText}>Logout</Text>
          </Pressable>
        </SafeAreaView>

        <CompassWatermark style={styles.drawerFooterCompass} size={130} opacity={0.06} color={Brand.navy} />
      </Animated.View>
    </View>
  );
}

function DrawerItem({
  item,
  index,
  visible,
  isActive,
  badge,
  onPress,
}: {
  item: { key: AdminNavKey; label: string; icon: keyof typeof Ionicons.glyphMap; href: string };
  index: number;
  visible: boolean;
  isActive: boolean;
  badge?: number;
  onPress: () => void;
}) {
  const entrance = useSharedValue(0);
  const pressScale = useSharedValue(1);
  const planeSweep = useSharedValue(0);
  const badgePop = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      entrance.value = 0;
      entrance.value = withDelay(
        120 + index * 40,
        withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) }),
      );
    } else {
      entrance.value = 0;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  useEffect(() => {
    if (isActive) {
      planeSweep.value = 0;
      planeSweep.value = withTiming(1, { duration: 520, easing: Easing.inOut(Easing.ease) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive]);

  useEffect(() => {
    if (visible && badge) {
      badgePop.value = 0;
      badgePop.value = withDelay(
        160 + index * 40,
        withSequence(
          withTiming(1.15, { duration: 180, easing: Easing.out(Easing.cubic) }),
          withTiming(1, { duration: 140, easing: Easing.out(Easing.back(2)) }),
        ),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, badge]);

  const entranceStyle = useAnimatedStyle(() => ({
    opacity: entrance.value,
    transform: [{ translateY: interpolate(entrance.value, [0, 1], [10, 0]) }],
  }));

  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: pressScale.value }] }));

  const planeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(planeSweep.value, [0, 0.1, 0.85, 1], [0, 1, 1, 0]),
    transform: [{ translateX: interpolate(planeSweep.value, [0, 1], [0, 150]) }],
  }));

  const badgeStyle = useAnimatedStyle(() => ({ transform: [{ scale: badgePop.value }] }));

  const handlePress = () => {
    pressScale.value = withSequence(
      withTiming(0.98, { duration: 80 }),
      withTiming(1.03, { duration: 110 }),
      withTiming(1, { duration: 110 }),
    );
    onPress();
  };

  return (
    <Animated.View style={entranceStyle}>
      <Animated.View style={pressStyle}>
        <Pressable onPress={handlePress} style={[styles.drawerPill, isActive && styles.drawerPillActive]}>
          {isActive ? (
            <LinearGradient
              colors={['#0D3B66', '#1E5D90']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          {isActive && <View style={styles.drawerPillIndicator} />}
          {isActive && (
            <Animated.View style={[styles.drawerPillPlane, planeStyle]} pointerEvents="none">
              <Ionicons name="airplane" size={12} color={Brand.gold} />
            </Animated.View>
          )}

          <View style={[styles.drawerIconChip, isActive && styles.drawerIconChipActive]}>
            <LinearGradient
              colors={isActive ? ['rgba(255,255,255,0.3)', 'rgba(255,255,255,0.05)'] : [Brand.tealLight, 'rgba(13,59,102,0.06)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.drawerIconChipHighlight} pointerEvents="none" />
            <Ionicons name={item.icon} size={isActive ? 20 : 18} color={isActive ? Brand.white : Brand.navy} />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={[styles.drawerPillText, isActive && styles.drawerPillTextActive]}>{item.label}</Text>
            {isActive && (
              <View style={styles.drawerPillRouteWrap}>
                <Svg width={70} height={6} viewBox="0 0 70 6">
                  <Path d="M2,3 L60,3" stroke={Brand.gold} strokeWidth={1} strokeDasharray="0.1,5" opacity={0.7} />
                </Svg>
                <Ionicons name="airplane" size={9} color={Brand.gold} />
              </View>
            )}
          </View>

          {!!badge && (
            <Animated.View style={[styles.drawerBadge, badgeStyle]}>
              <Text style={styles.drawerBadgeText}>{badge}</Text>
            </Animated.View>
          )}
          <Ionicons
            name="chevron-forward"
            size={14}
            color={isActive ? 'rgba(255,255,255,0.6)' : 'rgba(13,59,102,0.3)'}
            style={styles.drawerChevron}
          />
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

function LogoutModal({
  visible,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.logoutBackdrop} onPress={onCancel}>
        <Pressable style={styles.logoutCard} onPress={(e) => e.stopPropagation()}>
          <Image
            source={require('@/assets/images/brand/hero-beach.jpg')}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
          <LinearGradient
            colors={['rgba(255,107,107,0.18)', 'rgba(13,59,102,0.6)', 'rgba(13,59,102,0.92)']}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.logoutContent}>
            <View style={styles.logoutIconWrap}>
              <Ionicons name="airplane" size={22} color={Brand.white} style={{ transform: [{ rotate: '-30deg' }] }} />
            </View>
            <Text style={styles.logoutTitle}>Ready for your next destination?</Text>
            <View style={styles.logoutButtonRow}>
              <Pressable style={styles.logoutCancelButton} onPress={onCancel}>
                <Text style={styles.logoutCancelText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.logoutConfirmButton} onPress={onConfirm}>
                <Text style={styles.logoutConfirmText}>Logout</Text>
              </Pressable>
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Brand.bg,
  },
  sunGlowWrap: {
    position: 'absolute',
    top: -20,
    alignSelf: 'center',
  },
  leafTopLeft: {
    top: -10,
    left: -14,
  },
  leafTopRight: {
    top: -10,
    right: -14,
  },
  cloud: {
    position: 'absolute',
  },
  cloud1: {
    top: 54,
    left: '20%',
  },
  cloud2: {
    top: 30,
    right: '14%',
  },
  safeArea: {
    flex: 1,
  },
  headerWrap: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 4,
    alignSelf: 'center',
  },
  heroCardShadow: {
    shadowColor: Brand.navy,
    shadowOpacity: 0.28,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 16 },
    elevation: 10,
  },
  heroCard: {
    borderRadius: 26,
    overflow: 'hidden',
    shadowColor: '#0A2F52',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  compactHeaderWrap: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 4,
  },
  compactHeaderCardShadow: {
    shadowColor: Brand.navy,
    shadowOpacity: 0.22,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  compactHeaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 10,
    overflow: 'hidden',
  },
  compactHeaderTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  compactHeaderTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 17,
    color: Brand.white,
  },
  compactHeaderSubtitle: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: 'rgba(255,255,255,0.75)',
    marginTop: 1,
  },
  heroCircle: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: Brand.white,
    opacity: 0.05,
  },
  heroCircle1: {
    width: 150,
    height: 150,
    top: -50,
    right: -30,
  },
  heroCircle2: {
    width: 90,
    height: 90,
    top: 60,
    right: 40,
  },
  heroCircle3: {
    width: 60,
    height: 60,
    bottom: -20,
    right: 90,
  },
  heroTopHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  heroWatermark: {
    position: 'absolute',
    bottom: -6,
    left: 4,
    opacity: 0.035,
  },
  heroContent: {
    padding: 12,
    gap: 2,
  },
  heroSunWrap: {
    position: 'absolute',
    right: 4,
    bottom: 6,
  },
  heroWavesWrap: {
    position: 'absolute',
    left: -15,
    right: -15,
    bottom: 0,
  },
  heroWaveLayer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
  },
  heroBirdsWrap: {
    position: 'absolute',
    top: 16,
    left: 0,
  },
  heroLeaf: {
    position: 'absolute',
    bottom: -8,
    left: -10,
  },
  glassButton: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.32)',
  },
  menuIconStage: {
    width: 19,
    height: 19,
  },
  menuIconLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(13,59,102,0.28)',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  sectionBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.white,
  },
  headerTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 24,
    lineHeight: 28,
    color: Brand.white,
  },
  headerSubtitle: {
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: 'rgba(255,255,255,0.8)',
    lineHeight: 17,
    marginTop: 4,
  },
  headerRouteWrap: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerRoutePin: {
    marginLeft: -6,
  },
  headerRoutePlaneDot: {
    position: 'absolute',
    left: 22,
    top: -4,
  },
  content: {
    flex: 1,
  },
  contentInner: {
    padding: 18,
    gap: 16,
    paddingBottom: 24,
  },
  bottomNavBar: {
    overflow: 'hidden',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 14,
    shadowColor: Brand.navy,
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -6 },
    elevation: 12,
  },
  bottomNavRow: {
    flexDirection: 'row',
  },
  bottomNavIndicator: {
    position: 'absolute',
    top: 14,
    width: BOTTOM_NAV_INDICATOR_WIDTH,
    height: 3,
    borderRadius: 2,
    backgroundColor: Brand.teal,
    shadowColor: Brand.teal,
    shadowOpacity: 0.9,
    shadowRadius: 6,
    elevation: 4,
  },
  bottomNavTab: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingTop: 10,
    paddingBottom: 4,
  },
  bottomNavIconWrap: {
    position: 'relative',
  },
  bottomNavBadge: {
    position: 'absolute',
    top: -5,
    right: -9,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.coral,
    borderWidth: 1.5,
    borderColor: '#0D3B66',
  },
  bottomNavBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 8,
    color: Brand.white,
  },
  bottomNavLabel: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 10,
  },
  drawerBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(13,59,102,0.5)',
  },
  drawerPanel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 280,
    overflow: 'hidden',
  },
  drawerHeader: {
    overflow: 'hidden',
  },
  headerCircle: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: Brand.white,
    opacity: 0.07,
  },
  headerCircle1: {
    width: 130,
    height: 130,
    top: -46,
    right: -34,
  },
  headerCircle2: {
    width: 70,
    height: 70,
    top: 40,
    right: 10,
  },
  headerLogoRow: {
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  headerLogo: {
    width: 34,
    height: 34,
  },
  headerUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    marginTop: 12,
  },
  drawerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.white,
  },
  drawerAvatarText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 14,
    color: Brand.navy,
  },
  drawerProfileName: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13.5,
    color: Brand.white,
  },
  drawerProfileEmail: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: 'rgba(255,255,255,0.75)',
    marginTop: 1,
  },
  roleBadge: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  roleBadgeText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 9.5,
    color: Brand.white,
  },
  sectionDividerWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
  },
  sectionDividerPlane: {
    position: 'absolute',
    transform: [{ rotate: '90deg' }],
  },
  drawerNav: {
    paddingHorizontal: 16,
    gap: 16,
  },
  drawerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 52,
    paddingLeft: 12,
    paddingRight: 10,
    borderRadius: 20,
    backgroundColor: Brand.white,
    overflow: 'hidden',
    shadowColor: Brand.navy,
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  drawerChevron: {
    marginLeft: 2,
  },
  drawerPillActive: {
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 4,
  },
  drawerPillIndicator: {
    position: 'absolute',
    left: 0,
    top: 10,
    bottom: 10,
    width: 4,
    borderRadius: 2,
    backgroundColor: Brand.coral,
  },
  drawerPillPlane: {
    position: 'absolute',
    left: 44,
    top: 10,
  },
  drawerIconChip: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: 'rgba(13,59,102,0.07)',
    shadowColor: Brand.navy,
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  drawerIconChipActive: {
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  drawerIconChipHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '50%',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  drawerPillText: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 13.5,
    color: Brand.navy,
  },
  drawerPillTextActive: {
    color: Brand.white,
    fontFamily: BrandFonts.bodySemiBold,
  },
  drawerPillRouteWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  drawerBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.coral,
  },
  drawerBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.white,
  },
  drawerLogoutPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 14,
    paddingHorizontal: 14,
    height: 50,
    borderRadius: 20,
    backgroundColor: Brand.coral,
    shadowColor: Brand.coral,
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  drawerLogoutText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13.5,
    color: Brand.white,
  },
  drawerFooterCompass: {
    position: 'absolute',
    right: -30,
    bottom: -30,
  },
  logoutBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(13,59,102,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  logoutCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 26,
    overflow: 'hidden',
    shadowColor: Brand.navy,
    shadowOpacity: 0.3,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 10,
  },
  logoutContent: {
    padding: 28,
    alignItems: 'center',
    gap: 16,
    minHeight: 220,
    justifyContent: 'flex-end',
  },
  logoutIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 19,
    color: Brand.white,
    textAlign: 'center',
  },
  logoutButtonRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  logoutCancelButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  logoutCancelText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13.5,
    color: Brand.white,
  },
  logoutConfirmButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 16,
    backgroundColor: Brand.coral,
  },
  logoutConfirmText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13.5,
    color: Brand.white,
  },
});
