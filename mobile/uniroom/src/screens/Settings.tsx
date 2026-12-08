import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { Card } from '../ui/Card';
import { Toggle } from '../ui/Toggle';
import { UniRoomieLogo } from '../ui/UniRoomieLogo';
import { SectionHeader } from '../components/SectionHeader';
import { fonts, spacing } from '../ui/tokens';

const Settings = () => {
    const { colors, isDark, setTheme } = useTheme();

    return (
        <ScrollView
            style={[styles.container, { backgroundColor: colors.background }]}
            contentContainerStyle={styles.content}
        >
            <View style={styles.logoWrapper}>
                <UniRoomieLogo size={72} orientation="vertical" />
            </View>

            <SectionHeader title="Apariencia" isUppercase />
            <Card variant="elevated" style={styles.card}>
                <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Tema de la aplicación</Text>
                <Text style={[styles.cardDescription, { color: colors.textSecondary }]}>
                    Elige entre el modo claro con fondo Beige UniRoomie o el modo oscuro con fondo Azul UniRoomie.
                </Text>
                <View style={styles.toggleRow}>
                    <Toggle
                        checked={isDark}
                        onChange={(checked) => setTheme(checked ? 'dark' : 'light')}
                        label={isDark ? 'Modo oscuro' : 'Modo claro'}
                    />
                </View>
            </Card>
        </ScrollView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    content: {
        padding: spacing.lg,
        gap: spacing.md,
    },
    logoWrapper: {
        alignItems: 'center',
        paddingVertical: spacing.md,
    },
    card: {
        gap: spacing.md,
    },
    cardTitle: {
        fontFamily: fonts.semibold,
        fontSize: 16,
    },
    cardDescription: {
        fontFamily: fonts.regular,
        fontSize: 13,
        lineHeight: 20,
    },
    toggleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
});

export default Settings;
