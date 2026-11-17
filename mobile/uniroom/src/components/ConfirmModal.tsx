import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Modal, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withTiming,
    withSequence,
} from 'react-native-reanimated';
import { useTheme } from '../context/ThemeContext';
import { useMotionConfig } from '../hooks/useMotionConfig';
import { AnimatedPressable } from './motion/AnimatedPressable';

interface ConfirmModalProps {
    visible: boolean;
    title: string;
    description?: string;
    icon?: keyof typeof MaterialCommunityIcons.glyphMap;
    iconColor?: string;
    iconBackgroundColor?: string;

    primaryButtonText: string;
    primaryButtonColor?: string;
    onPrimaryPress: () => void;
    isPrimaryLoading?: boolean;

    secondaryButtonText?: string;
    onSecondaryPress: () => void;

    buttonsLayout?: 'row' | 'column';
}

export const ConfirmModal = ({
    visible,
    title,
    description,
    icon,
    iconColor = '#ffffff',
    iconBackgroundColor,
    primaryButtonText,
    primaryButtonColor,
    onPrimaryPress,
    isPrimaryLoading = false,
    secondaryButtonText = 'Cancelar',
    onSecondaryPress,
    buttonsLayout = 'column',
}: ConfirmModalProps) => {
    const { colors } = useTheme();
    const { reduceMotion, springSmooth, springBouncy, timingFast } = useMotionConfig();

    const mainColor = primaryButtonColor || colors.buttonMain;
    const bgIconColor = iconBackgroundColor || mainColor;

    const overlayOpacity = useSharedValue(0);
    const cardScale = useSharedValue(reduceMotion ? 1 : 0.92);
    const cardTranslateY = useSharedValue(reduceMotion ? 0 : 14);
    const iconScale = useSharedValue(reduceMotion ? 1 : 0.8);

    useEffect(() => {
        if (visible) {
            overlayOpacity.value = withTiming(1, timingFast);
            if (reduceMotion) {
                cardScale.value = 1;
                cardTranslateY.value = 0;
                iconScale.value = 1;
            } else {
                cardScale.value = withSpring(1, springSmooth);
                cardTranslateY.value = withSpring(0, springSmooth);
                iconScale.value = withSequence(
                    withSpring(1.1, springBouncy),
                    withSpring(1, springSmooth)
                );
            }
        } else {
            overlayOpacity.value = 0;
            cardScale.value = reduceMotion ? 1 : 0.92;
            cardTranslateY.value = reduceMotion ? 0 : 14;
            iconScale.value = reduceMotion ? 1 : 0.8;
        }
    }, [visible, reduceMotion, springSmooth, springBouncy, timingFast]);

    const overlayAnimatedStyle = useAnimatedStyle(() => ({
        opacity: overlayOpacity.value,
    }));

    const cardAnimatedStyle = useAnimatedStyle(() => ({
        transform: [
            { scale: reduceMotion ? 1 : cardScale.value },
            { translateY: reduceMotion ? 0 : cardTranslateY.value },
        ],
    }));

    const iconAnimatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: reduceMotion ? 1 : iconScale.value }],
    }));

    return (
        <Modal
            visible={visible}
            transparent
            animationType="none"
            onRequestClose={onSecondaryPress}
        >
            <Animated.View
                style={[styles.modalOverlay, overlayAnimatedStyle]}
                accessibilityViewIsModal={true}
                accessibilityLiveRegion="polite"
            >
                <Animated.View
                    style={[
                        styles.modalCard,
                        { backgroundColor: colors.cardBackground },
                        cardAnimatedStyle,
                    ]}
                >
                    {icon && (
                        <Animated.View
                            style={[
                                buttonsLayout === 'column'
                                    ? [styles.modalIconoCol, { backgroundColor: bgIconColor }]
                                    : { marginBottom: 12 },
                                iconAnimatedStyle,
                            ]}
                        >
                            <MaterialCommunityIcons
                                name={icon}
                                size={buttonsLayout === 'column' ? 32 : 48}
                                color={buttonsLayout === 'column' ? iconColor : mainColor}
                            />
                        </Animated.View>
                    )}

                    <Text
                        style={[styles.modalTitulo, { color: colors.textPrimary }]}
                        accessibilityRole="header"
                    >
                        {title}
                    </Text>

                    {description && (
                        <Text
                            style={[
                                buttonsLayout === 'column' ? styles.modalSubtituloCol : styles.modalSubtituloRow,
                                { color: colors.textSecondary },
                            ]}
                        >
                            {description}
                        </Text>
                    )}

                    {buttonsLayout === 'column' ? (
                        <>
                            <AnimatedPressable
                                style={[
                                    styles.modalBtnPrimaryCol,
                                    { backgroundColor: mainColor },
                                    isPrimaryLoading && { opacity: 0.7 },
                                ]}
                                onPress={onPrimaryPress}
                                disabled={isPrimaryLoading}
                                accessibilityLabel={primaryButtonText}
                            >
                                {isPrimaryLoading ? (
                                    <ActivityIndicator color="#fff" />
                                ) : (
                                    <Text style={styles.modalBtnPrimaryColTxt}>{primaryButtonText}</Text>
                                )}
                            </AnimatedPressable>
                            <AnimatedPressable
                                style={styles.modalBtnVolver}
                                onPress={onSecondaryPress}
                                disabled={isPrimaryLoading}
                                accessibilityLabel={secondaryButtonText}
                            >
                                <Text style={[styles.modalBtnVolverTxt, { color: colors.textSecondary }]}>
                                    {secondaryButtonText}
                                </Text>
                            </AnimatedPressable>
                        </>
                    ) : (
                        <View style={styles.modalBotonesRow}>
                            <AnimatedPressable
                                style={[styles.modalBtnCancelarRow, { borderColor: colors.border }]}
                                onPress={onSecondaryPress}
                                disabled={isPrimaryLoading}
                                accessibilityLabel={secondaryButtonText}
                            >
                                <Text style={[styles.modalBtnCancelarRowTexto, { color: colors.textSecondary }]}>
                                    {secondaryButtonText}
                                </Text>
                            </AnimatedPressable>
                            <AnimatedPressable
                                style={[
                                    styles.modalBtnPrimaryRow,
                                    { backgroundColor: mainColor },
                                    isPrimaryLoading && { opacity: 0.7 },
                                ]}
                                onPress={onPrimaryPress}
                                disabled={isPrimaryLoading}
                                accessibilityLabel={primaryButtonText}
                            >
                                {isPrimaryLoading ? (
                                    <ActivityIndicator color="#fff" />
                                ) : (
                                    <Text style={styles.modalBtnPrimaryRowTexto}>{primaryButtonText}</Text>
                                )}
                            </AnimatedPressable>
                        </View>
                    )}
                </Animated.View>
            </Animated.View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.45)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    modalCard: {
        borderRadius: 24,
        padding: 28,
        width: '90%',
        alignItems: 'center',
        gap: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.15,
        shadowRadius: 20,
        elevation: 10,
    },
    modalIconoCol: {
        width: 68,
        height: 68,
        borderRadius: 34,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 4,
    },
    modalTitulo: {
        fontSize: 18,
        fontWeight: '800',
        textAlign: 'center',
    },
    modalSubtituloCol: {
        fontSize: 13,
        textAlign: 'center',
        lineHeight: 20,
    },
    modalBtnPrimaryCol: {
        borderRadius: 12,
        paddingVertical: 14,
        paddingHorizontal: 24,
        width: '100%',
        alignItems: 'center',
        marginTop: 6,
    },
    modalBtnPrimaryColTxt: {
        fontSize: 15,
        fontWeight: '700',
        color: '#ffffff',
    },
    modalBtnVolver: {
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderRadius: 8,
    },
    modalBtnVolverTxt: {
        fontSize: 14,
        fontWeight: '600',
    },
    modalSubtituloRow: {
        fontSize: 14,
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: 10,
    },
    modalBotonesRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 8,
        width: '100%',
    },
    modalBtnCancelarRow: {
        flex: 1,
        paddingVertical: 12,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: 'center',
    },
    modalBtnCancelarRowTexto: {
        fontWeight: '600',
        fontSize: 14,
    },
    modalBtnPrimaryRow: {
        flex: 1,
        paddingVertical: 12,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    modalBtnPrimaryRowTexto: {
        fontWeight: '700',
        color: '#fff',
        fontSize: 14,
    },
});
