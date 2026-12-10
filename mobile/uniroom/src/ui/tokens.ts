import { uniroomieTokens } from './designSystem';

const toNumber = (value: string) => parseInt(value, 10);

export const minTouchTarget = 48;

export const brandTokens = {
    orange: '#FC5D1F',
    navy: '#1A2530',
    lightOrange: '#F5D0B5',
    beige: '#F5EFEB',
    white: '#FFFFFF',
    darkSurface: '#233140',
    darkSurfaceElevated: '#2C3D4F',
} as const;

export const spacing = {
    xxs: 2,
    xs: toNumber(uniroomieTokens.spacing.xs),
    sm: toNumber(uniroomieTokens.spacing.sm),
    md: toNumber(uniroomieTokens.spacing.md),
    lg: toNumber(uniroomieTokens.spacing.lg),
    xl: 32,
    xxl: 40,
} as const;

export const radius = {
    xs: toNumber(uniroomieTokens.radius.sm),
    sm: toNumber(uniroomieTokens.radius.md),
    md: toNumber(uniroomieTokens.radius.lg),
    lg: 16,
    xl: 24,
    pill: 999,
} as const;

export const fonts = {
    regular: 'Poppins_400Regular',
    medium: 'Poppins_500Medium',
    semibold: 'Poppins_600SemiBold',
    bold: 'Poppins_700Bold',
    fallback: 'Roboto',
} as const;

export const fontSizes = {
    xs: 11,
    sm: 13,
    md: 15,
    lg: 18,
    xl: 22,
    xxl: 28,
} as const;

export const lineHeights = {
    xs: 16,
    sm: 18,
    md: 22,
    lg: 26,
    xl: 30,
} as const;

export const controlSizes = {
    small: { minHeight: minTouchTarget, paddingVertical: 10, paddingHorizontal: 14, fontSize: fontSizes.sm },
    medium: { minHeight: minTouchTarget, paddingVertical: 12, paddingHorizontal: 18, fontSize: fontSizes.md },
    large: { minHeight: 52, paddingVertical: 14, paddingHorizontal: 22, fontSize: fontSizes.md },
} as const;

export const typography = {
    h1: { fontFamily: fonts.bold, fontSize: fontSizes.xxl, lineHeight: lineHeights.xl },
    h2: { fontFamily: fonts.bold, fontSize: fontSizes.xl, lineHeight: lineHeights.xl },
    subtitle: { fontFamily: fonts.semibold, fontSize: fontSizes.lg, lineHeight: lineHeights.lg },
    button: { fontFamily: fonts.semibold, fontSize: fontSizes.md, lineHeight: lineHeights.md },
    label: { fontFamily: fonts.medium, fontSize: fontSizes.sm, lineHeight: lineHeights.sm },
    body: { fontFamily: fonts.regular, fontSize: fontSizes.md, lineHeight: lineHeights.md },
    caption: { fontFamily: fonts.regular, fontSize: fontSizes.xs, lineHeight: lineHeights.xs },
} as const;

export const logo = {
    minWidth: 40,
    defaultSize: 56,
    slogan: 'Sin preocuparse de donde vivir',
    wordmark: 'UniRoomie',
} as const;
