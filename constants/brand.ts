export const Brand = {
  navy: '#0D3B66',
  navy2: '#0a2f52',
  bg: '#FEF9EF',
  bgWarm: '#FEF3DC',
  coral: '#FF6B6B',
  coral2: '#e85555',
  teal: '#2EC4B6',
  teal2: '#24a99d',
  muted: '#6b7f99',
  sand: '#F5EDE0',
  white: '#FFFFFF',
  // Admin-portal specific (from be_dashboard.php's :root)
  gold: '#C9A84C',
  gold2: '#b8922e',
  tealLight: '#eaf7f6',
  border: '#c8e8e4',
  adminTeal2: '#1aada0',
  // Secondary navy, used as the dashboard's "Blue" stat accent
  blue: '#1B5B91',
  goldLight: '#fbf3e2',
  coralLight: '#ffefef',
  blueLight: '#eaf1f8',
  // Donut chart's 4th categorical slot (Revenue Breakdown / Booking Status)
  lavender: '#9b8ce0',
};

/** Fixed categorical order for the dashboard's donut charts — never cycle or reassign per filter. */
export const DONUT_COLORS = [Brand.teal, Brand.gold, Brand.coral, Brand.lavender];

/** Sequential single-hue ramp (light → dark) for the booking heatmap, from be_dashboard.php. */
export const HEATMAP_RAMP = ['#eef3f2', '#cdeae6', '#8fd9cf', '#45c6b8', '#127a70'];

export const BrandFonts = {
  body: 'Poppins_400Regular',
  bodyMedium: 'Poppins_500Medium',
  bodySemiBold: 'Poppins_600SemiBold',
  bodyBold: 'Poppins_700Bold',
  heading: 'PlayfairDisplay_700Bold',
  headingExtraBold: 'PlayfairDisplay_800ExtraBold',
  headingItalic: 'PlayfairDisplay_700Bold_Italic',
};
