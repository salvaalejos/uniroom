import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, Image, Pressable, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withTiming,
    withDelay,
} from 'react-native-reanimated';
import { useTheme } from '../context/ThemeContext';
import { Inmueble } from '../types/properties';
import { useMotionConfig } from '../hooks/useMotionConfig';
import { Card } from '../ui/Card';
import { fonts, radius } from '../ui/tokens';

interface InmuebleCardProps {
    inmueble: Inmueble;
    onPress?: () => void;
    rightAction?: React.ReactNode;
    showStatus?: boolean;
    index?: number;
}

export const InmuebleCard = React.memo(function InmuebleCard({
    inmueble,
    onPress,
    rightAction,
    showStatus = true,
    index = 0,
}: InmuebleCardProps) {
    const { colors, isDark } = useTheme();
    const { reduceMotion, springSmooth, springSnappy } = useMotionConfig();
    const [isFocused, setIsFocused] = useState(false);

    const estadoLabel = useMemo(
        () => (inmueble.estado === 'publicado' ? 'Publicado' : 'Pendiente'),
        [inmueble.estado],
    );
    const accessibilitySummary = useMemo(
        () => `${inmueble.titulo}, ubicado en ${inmueble.ubicacion}, $${inmueble.precio.toLocaleString('es-MX')} por mes${showStatus ? `, estado ${estadoLabel}` : ''}`,
        [inmueble.titulo, inmueble.ubicacion, inmueble.precio, showStatus, estadoLabel],
    );

    const enterOpacity = useSharedValue(reduceMotion ? 1 : 0);
    const enterTranslateY = useSharedValue(reduceMotion ? 0 : 12);
    const pressScale = useSharedValue(1);
    const badgeScale = useSharedValue(reduceMotion ? 1 : 0.9);

    useEffect(() => {
        const staggerDelay = Math.min(index * 55, 220);
        if (reduceMotion) {
            enterOpacity.value = 1;
            enterTranslateY.value = 0;
            badgeScale.value = 1;
            return;
        }
        enterOpacity.value = withDelay(staggerDelay, withTiming(1, { duration: 240 }));
        enterTranslateY.value = withDelay(staggerDelay, withSpring(0, springSmooth));
        badgeScale.value = withDelay(staggerDelay + 80, withSpring(1, springSnappy));
    }, [index, reduceMotion, springSmooth, springSnappy]);

    const cardAnimatedStyle = useAnimatedStyle(() => ({
        opacity: enterOpacity.value,
        transform: [
            { translateY: reduceMotion ? 0 : enterTranslateY.value },
            { scale: reduceMotion ? 1 : pressScale.value },
        ],
    }));

    const badgeAnimatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: reduceMotion ? 1 : badgeScale.value }],
    }));

    const CardContent = (
        <Animated.View style={cardAnimatedStyle}>
            <Card
                variant="elevated"
                style={[
                    styles.card,
                    {
                        borderColor: isFocused ? colors.accent : 'transparent',
                        borderWidth: isFocused ? 2 : 0,
                        shadowColor: isDark ? 'transparent' : colors.shadow,
                    },
                    isFocused && Platform.OS === 'web'
                        ? ({ outlineColor: colors.accent, outlineStyle: 'solid', outlineWidth: 2 } as any)
                        : null,
                ]}
            >
                <Image
                    source={typeof inmueble.foto === 'object' ? inmueble.foto : { uri: inmueble.foto }}
                    style={styles.cardFoto}
                    accessibilityIgnoresInvertColors
                />
                <View style={styles.cardInfo}>
                    <View style={styles.cardInfoTop}>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.cardTitulo, { color: colors.textPrimary }]} numberOfLines={1}>
                                {inmueble.titulo}
                            </Text>
                            <View style={styles.cardUbicacionRow}>
                                <MaterialCommunityIcons name="map-marker" size={13} color={colors.accent} />
                                <Text style={[styles.cardUbicacion, { color: colors.textSecondary }]} numberOfLines={1}>
                                    {inmueble.ubicacion}
                                </Text>
                            </View>
                            <Text style={[styles.cardDescripcion, { color: colors.textSecondary }]} numberOfLines={2}>
                                {inmueble.descripcion}
                            </Text>
                        </View>
                        {rightAction}
                    </View>
                    <View style={styles.cardFooter}>
                        <Text style={[styles.cardPrecio, { color: colors.textPrimary }]}>
                            ${inmueble.precio.toLocaleString('es-MX')}
                            <Text style={[styles.cardMes, { color: colors.textSecondary }]}> / mes</Text>
                        </Text>
                        {showStatus && (
                            <Animated.View
                                style={[
                                    styles.badge,
                                    inmueble.estado === 'publicado'
                                        ? [styles.badgePublicado, { backgroundColor: colors.buttonMain, borderColor: colors.buttonMain }]
                                        : [
                                            styles.badgePendiente,
                                            {
                                                backgroundColor: colors.cardBackground,
                                                borderColor: colors.lightOrange,
                                            },
                                        ],
                                    badgeAnimatedStyle,
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.badgeTexto,
                                        inmueble.estado === 'publicado'
                                            ? [styles.badgeTextoPublicado, { color: colors.buttonText }]
                                            : [styles.badgeTextoPendiente, { color: colors.textPrimary }],
                                    ]}
                                >
                                    {estadoLabel}
                                </Text>
                            </Animated.View>
                        )}
                    </View>
                </View>
            </Card>
        </Animated.View>
    );

    if (onPress) {
        return (
            <Pressable
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={accessibilitySummary}
                onPress={onPress}
                onPressIn={() => {
                    if (!reduceMotion) {
                        pressScale.value = withSpring(0.98, springSnappy);
                    }
                }}
                onPressOut={() => {
                    pressScale.value = reduceMotion ? 1 : withSpring(1, springSnappy);
                }}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
            >
                {CardContent}
            </Pressable>
        );
    }

    return (
        <View accessible={false} accessibilityLabel={accessibilitySummary}>
            {CardContent}
        </View>
    );
});

const styles = StyleSheet.create({
    card: {
        borderRadius: 14,
        overflow: 'hidden',
        padding: 0,
        elevation: 2,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 6,
        position: 'relative',
    },
    cardFoto: {
        width: '100%',
        height: 160,
        resizeMode: 'cover',
    },
    cardInfo: {
        padding: 14,
        gap: 10,
    },
    cardInfoTop: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
    },
    cardTitulo: {
        fontFamily: fonts.semibold,
        fontSize: 16,
    },
    cardUbicacionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        marginTop: 10,
    },
    cardUbicacion: {
        fontFamily: fonts.regular,
        fontSize: 12,
        flex: 1,
    },
    cardDescripcion: {
        fontFamily: fonts.regular,
        fontSize: 14,
        marginTop: 10,
    },
    cardFooter: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    cardPrecio: {
        fontFamily: fonts.semibold,
        fontSize: 18,
    },
    cardMes: {
        fontFamily: fonts.regular,
        fontSize: 12,
    },
    badge: {
        borderRadius: radius.md,
        paddingVertical: 4,
        paddingHorizontal: 10,
    },
    badgePublicado: {
        borderWidth: 1.5,
    },
    badgePendiente: {
        borderWidth: 1.5,
    },
    badgeTexto: {
        fontFamily: fonts.semibold,
        fontSize: 12,
    },
    badgeTextoPublicado: {},
    badgeTextoPendiente: {},
});
