import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { colors } from '@/theme';

/** "Pelly" — the Foodiac pelican mascot. Big beak, bigger pouch (full of food). */
export function Pelican({ size = 96, waving = false }: { size?: number; waving?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      {/* body */}
      <Ellipse cx="52" cy="86" rx="30" ry="24" fill={colors.white} stroke={colors.ocean} strokeWidth="3" />
      {/* wing */}
      <Path
        d={waving ? 'M30 78 Q8 58 18 44 Q30 60 44 70 Z' : 'M34 80 Q30 100 54 104 Q46 92 48 80 Z'}
        fill={colors.feather}
        stroke={colors.ocean}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* neck + head */}
      <Path d="M58 70 Q56 46 62 34" stroke={colors.ocean} strokeWidth="14" strokeLinecap="round" fill="none" />
      <Path d="M58 70 Q56 46 62 34" stroke={colors.white} strokeWidth="8" strokeLinecap="round" fill="none" />
      <Circle cx="64" cy="30" r="16" fill={colors.white} stroke={colors.ocean} strokeWidth="3" />
      {/* crest */}
      <Path d="M58 15 Q62 6 70 10" stroke={colors.ocean} strokeWidth="3" strokeLinecap="round" fill="none" />
      {/* eye */}
      <Circle cx="68" cy="27" r="3.4" fill={colors.ocean} />
      <Circle cx="69.2" cy="25.8" r="1.1" fill={colors.white} />
      {/* beak (upper) */}
      <Path d="M76 30 L114 40 Q116 42 112 44 L76 38 Z" fill={colors.beak} stroke={colors.beakDark} strokeWidth="2" strokeLinejoin="round" />
      {/* pouch with food */}
      <Path d="M76 38 L112 44 Q104 66 84 62 Q74 58 76 38 Z" fill={colors.pouch} stroke={colors.beakDark} strokeWidth="2" strokeLinejoin="round" />
      <G>
        <Circle cx="88" cy="52" r="4" fill="#D64545" />
        <Circle cx="97" cy="50" r="3.2" fill="#1E9E6A" />
        <Circle cx="93" cy="57" r="3" fill={colors.ocean} opacity={0.7} />
      </G>
      {/* feet */}
      <Path d="M44 108 l-6 6 M44 108 l0 7 M44 108 l6 6" stroke={colors.beak} strokeWidth="3" strokeLinecap="round" />
      <Path d="M62 108 l-6 6 M62 108 l0 7 M62 108 l6 6" stroke={colors.beak} strokeWidth="3" strokeLinecap="round" />
    </Svg>
  );
}
