import React, { useEffect } from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, ThemeMode } from '../context/ThemeContext';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { UniRoomieLogo } from '../ui/UniRoomieLogo';
import { brandTokens, fonts, radius, spacing } from '../ui/tokens';
import { palette } from '../theme/palette';

const themeOptions: Array<{
    mode: ThemeMode;
    title: string;
    description: string;
    previewBackground: string;
    previewSurface: string;
    previewText: string;
}> = [
    {
        mode: 'light',
        title: 'Modo claro',
        description: 'Fondo Beige UniRoomie con tarjetas blancas y texto Azul UniRoomie.',
        previewBackground: brandTokens.beige,
        previewSurface: brandTokens.white,
        previewText: brandTokens.navy,
    },
    {
        mode: 'dark',
        title: 'Modo oscuro',
        description: 'Fondo Azul UniRoomie con superficies elevadas y texto Beige UniRoomie.',
        previewBackground: brandTokens.navy,
        previewSurface: brandTokens.darkSurfaceElevated,
        previewText: brandTokens.beige,
    },
];

const Themes = () => {
    const navigation = useNavigation();
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const { colors, mode, setTheme } = useTheme();

    useEffect(() => {
        const parent = navigation.getParent();
        if (parent) parent.setOptions({ headerShown: false });
        return () => {
            if (parent) {
                parent.setOptions({ headerShown: true });
            }
        };
    }, [navigation]);

    const selectTheme = async (nextMode: ThemeMode) => {
        await setTheme(nextMode);
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top + spacing.md }]}>
            <View style={styles.logoWrapper}>
                <UniRoomieLogo size={64} orientation="vertical" />
            </View>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Selecciona un tema</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                Personaliza la apariencia de UniRoomie con la paleta oficial de la marca.
            </Text>

            <View style={styles.options}>
                {themeOptions.map((option) => {
                    const selected = mode === option.mode;
                    return (
                        <Card
                            key={option.mode}
                            variant={selected ? 'elevated' : 'outlined'}
                            style={[
                                styles.optionCard,
                                {
                                    borderColor: selected ? colors.buttonMain : colors.border,
                                    borderWidth: selected ? 2 : 1,
                                },
                            ]}
                        >
                            <View style={styles.optionHeader}>
                                <View
                                    style={[
                                        styles.preview,
                                        {
                                            backgroundColor: option.previewBackground,
                                            borderColor: colors.border,
                                            width: Math.min(96, width * 0.22),
                                        },
                                    ]}
                                >
                                    <View style={[styles.previewSurface, { backgroundColor: option.previewSurface }]}>
                                        <View style={[styles.previewLine, { backgroundColor: option.previewText }]} />
                                        <View
                                            style={[
                                                styles.previewLine,
                                                styles.previewLineShort,
                                                { backgroundColor: option.previewText },
                                            ]}
                                        />
                                    </View>
                                    <View style={[styles.previewAccent, { backgroundColor: palette.brandOrange }]} />
                                </View>
                                <View style={styles.optionText}>
                                    <Text style={[styles.optionTitle, { color: colors.textPrimary }]}>
                                        {option.title}
                                    </Text>
                                    <Text style={[styles.optionDescription, { color: colors.textSecondary }]}>
                                        {option.description}
                                    </Text>
                                </View>
                            </View>
                            <Button
                                variant={selected ? 'primary' : 'secondary'}
                                size="small"
                                fullWidth
                                onPress={() => selectTheme(option.mode)}
                                accessibilityLabel={`Aplicar ${option.title}`}
                            >
                                {selected ? 'Aplicado' : 'Aplicar tema'}
                            </Button>
                        </Card>
                    );
                })}
            </View>

            <Button variant="ghost" onPress={() => navigation.goBack()} style={styles.closeButton}>
                Volver
            </Button>
        </View>
    );
};

export default Themes;

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: spacing.lg,
    },
    logoWrapper: {
        alignItems: 'center',
        marginBottom: spacing.md,
    },
    title: {
        fontFamily: fonts.bold,
        fontSize: 22,
        textAlign: 'center',
    },
    subtitle: {
        fontFamily: fonts.regular,
        fontSize: 13,
        lineHeight: 20,
        textAlign: 'center',
        marginTop: spacing.xs,
        marginBottom: spacing.lg,
    },
    options: {
        gap: spacing.md,
    },
    optionCard: {
        gap: spacing.md,
        borderRadius: radius.lg,
    },
    optionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
    },
    preview: {
        height: 84,
        borderRadius: radius.md,
        borderWidth: 1,
        padding: 8,
        justifyContent: 'space-between',
    },
    previewSurface: {
        borderRadius: radius.sm,
        padding: 7,
        gap: 5,
    },
    previewLine: {
        height: 4,
        borderRadius: 2,
        width: '80%',
        opacity: 0.85,
    },
    previewLineShort: {
        width: '55%',
        opacity: 0.5,
    },
    previewAccent: {
        width: 26,
        height: 8,
        borderRadius: 4,
    },
    optionText: {
        flex: 1,
        gap: 4,
    },
    optionTitle: {
        fontFamily: fonts.semibold,
        fontSize: 16,
    },
    optionDescription: {
        fontFamily: fonts.regular,
        fontSize: 12,
        lineHeight: 18,
    },
    closeButton: {
        marginTop: spacing.lg,
        alignSelf: 'center',
    },
});
