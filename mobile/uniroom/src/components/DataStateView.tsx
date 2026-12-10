import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useTheme } from '../context/ThemeContext';
import { Button } from '../ui/Button';
import { fonts } from '../ui/tokens';

export type DataStateVariant = 'loading' | 'error' | 'empty';

interface DataStateViewProps {
    variant: DataStateVariant;
    title?: string;
    message?: string;
    onRetry?: () => void;
    retryLabel?: string;
    compact?: boolean;
}

const DEFAULTS: Record<DataStateVariant, { title: string; message: string; icon: string }> = {
    loading: {
        title: 'Cargando',
        message: 'Estamos obteniendo la información.',
        icon: 'progress-clock',
    },
    error: {
        title: 'No se pudo cargar',
        message: 'Revisa tu conexión e inténtalo de nuevo.',
        icon: 'alert-circle-outline',
    },
    empty: {
        title: 'Sin resultados',
        message: 'Todavía no hay información para mostrar.',
        icon: 'inbox-outline',
    },
};

export const DataStateView = ({
    variant,
    title,
    message,
    onRetry,
    retryLabel = 'Reintentar',
    compact = false,
}: DataStateViewProps) => {
    const { colors } = useTheme();
    const fallback = DEFAULTS[variant];
    const isError = variant === 'error';

    return (
        <View
            style={[styles.container, compact && styles.containerCompact]}
            accessibilityLiveRegion={isError ? 'assertive' : 'polite'}
            accessible={variant !== 'loading'}
            accessibilityLabel={`${title ?? fallback.title}. ${message ?? fallback.message}`}
        >
            {variant === 'loading' ? (
                <ActivityIndicator size="large" color={colors.buttonMain} style={styles.icon} />
            ) : (
                <MaterialCommunityIcons
                    name={fallback.icon as any}
                    size={compact ? 32 : 44}
                    color={isError ? colors.error : colors.textSecondary}
                    accessible={false}
                />
            )}
            <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">
                {title ?? fallback.title}
            </Text>
            <Text style={[styles.message, { color: colors.textSecondary }]}>
                {message ?? fallback.message}
            </Text>
            {isError && onRetry ? (
                <Button
                    variant="primary"
                    size="medium"
                    onPress={onRetry}
                    style={styles.retry}
                    accessibilityLabel={retryLabel}
                >
                    {retryLabel}
                </Button>
            ) : null}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 48,
        paddingHorizontal: 24,
        gap: 10,
    },
    containerCompact: {
        paddingVertical: 28,
    },
    icon: {
        marginBottom: 4,
    },
    title: {
        fontFamily: fonts.semibold,
        fontSize: 17,
        textAlign: 'center',
    },
    message: {
        fontFamily: fonts.regular,
        fontSize: 14,
        textAlign: 'center',
        lineHeight: 20,
    },
    retry: {
        marginTop: 8,
        alignSelf: 'center',
    },
});
