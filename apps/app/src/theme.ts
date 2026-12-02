/**
 * Foodiac — pelican theme.
 * Beak orange for actions, deep-sea navy for text/brand, sky teal for live/map accents,
 * warm sand surfaces like a beach where pelicans hang out.
 */
export const colors = {
  beak: '#FF7A00', // primary
  beakDark: '#E06500',
  beakSoft: '#FFF1E3',
  pouch: '#FFB347',
  ocean: '#0B3954', // brand dark / headings
  oceanSoft: '#E6EEF4',
  sky: '#1FA2C8', // live tracking / info
  skySoft: '#E3F5FA',
  sand: '#FFF8F0', // app background
  white: '#FFFFFF',
  feather: '#EEF1F4', // borders, dividers
  text: '#13293D',
  textMuted: '#5E7184',
  textFaint: '#94A3B3',
  success: '#1E9E6A',
  successSoft: '#E3F6EE',
  danger: '#D64545',
  dangerSoft: '#FDECEC',
  star: '#F5A524',
} as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const font = {
  h1: { fontSize: 28, fontWeight: '800' as const, color: colors.ocean, letterSpacing: -0.5 },
  h2: { fontSize: 22, fontWeight: '800' as const, color: colors.ocean, letterSpacing: -0.3 },
  h3: { fontSize: 17, fontWeight: '700' as const, color: colors.text },
  body: { fontSize: 15, color: colors.text },
  small: { fontSize: 13, color: colors.textMuted },
  tiny: { fontSize: 11, color: colors.textFaint },
};

export const shadow = {
  card: {
    shadowColor: '#0B3954',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  float: {
    shadowColor: '#0B3954',
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
};

/** Max content width on web/tablets so the mobile-first layout stays readable. */
export const MAX_WIDTH = 760;
