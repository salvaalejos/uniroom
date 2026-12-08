import { palette } from '../theme/palette';
import React, { createContext, useContext, useState, useEffect } from 'react';
import { Modal, View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withTiming,
    withSequence,
} from 'react-native-reanimated';
import { useTheme } from './ThemeContext';
import { useMotionConfig } from '../hooks/useMotionConfig';
import { AnimatedPressable } from '../components/motion/AnimatedPressable';

export type CustomAlertOptions = {
    title: string;
    message: string;
    type?: 'info' | 'success' | 'warning' | 'error';
    onConfirm?: () => void;
    confirmText?: string;
    showCancel?: boolean;
    onCancel?: () => void;
    cancelText?: string;
};

type AlertContextType = {
    showAlert: (options: CustomAlertOptions | string, message?: string) => void;
};

const AlertContext = createContext<AlertContextType | undefined>(undefined);

export const AlertProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { colors, isDark } = useTheme();
    const { reduceMotion, springSmooth, springBouncy, timingFast } = useMotionConfig();
    const [visible, setVisible] = useState(false);
    const [options, setOptions] = useState<CustomAlertOptions>({
        title: '',
        message: '',
        type: 'info',
    });

    const scale = useSharedValue(reduceMotion ? 1 : 0.9);
    const opacity = useSharedValue(0);
    const iconScale = useSharedValue(reduceMotion ? 1 : 0.8);

    const showAlert = (optsOrTitle: CustomAlertOptions | string, msg?: string) => {
        if (typeof optsOrTitle === 'string') {
            setOptions({
                title: optsOrTitle,
                message: msg || '',
                type: 'info',
            });
        } else {
            setOptions({ type: 'info', ...optsOrTitle });
        }
        setVisible(true);
    };

    const hideAlert = () => {
        if (reduceMotion) {
            setVisible(false);
            return;
        }
        opacity.value = withTiming(0, { duration: 140 });
        scale.value = withTiming(0.92, { duration: 140 });
        setTimeout(() => {
            setVisible(false);
        }, 145);
    };

    useEffect(() => {
        if (visible) {
            opacity.value = withTiming(1, timingFast);
            if (reduceMotion) {
                scale.value = 1;
                iconScale.value = 1;
            } else {
                scale.value = withSpring(1, springSmooth);
                iconScale.value = withSequence(
                    withSpring(1.12, springBouncy),
                    withSpring(1, springSmooth)
                );
            }
        }
    }, [visible, reduceMotion, springSmooth, springBouncy, timingFast]);

    const overlayAnimatedStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
    }));

    const boxAnimatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: reduceMotion ? 1 : scale.value }],
    }));

    const iconAnimatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: reduceMotion ? 1 : iconScale.value }],
    }));

    const getIcon = () => {
        switch (options.type) {
            case 'success':
                return { name: 'check-circle', color: colors.success };
            case 'error':
                return { name: 'alert-circle', color: colors.error };
            case 'warning':
                return { name: 'alert', color: palette.warningStrong };
            default:
                return { name: 'information', color: colors.buttonMain };
        }
    };

    const iconData = getIcon();

    return (
        <AlertContext.Provider value={{ showAlert }}>
            {children}
            <Modal transparent visible={visible} animationType="none" onRequestClose={hideAlert}>
                <Animated.View
                    style={[styles.overlay, overlayAnimatedStyle]}
                    accessibilityViewIsModal={true}
                    accessibilityLiveRegion="assertive"
                >
                    <Animated.View
                        style={[
                            styles.alertBox,
                            { backgroundColor: colors.cardBackground },
                            boxAnimatedStyle,
                        ]}
                    >
                        <Animated.View style={[styles.iconContainer, iconAnimatedStyle]}>
                            <MaterialCommunityIcons
                                name={iconData.name as any}
                                size={48}
                                color={iconData.color}
                            />
                        </Animated.View>

                        <Text
                            style={[styles.title, { color: colors.textPrimary }]}
                            accessibilityRole="header"
                        >
                            {options.title}
                        </Text>
                        <Text style={[styles.message, { color: colors.textSecondary }]}>
                            {options.message}
                        </Text>

                        <View style={styles.buttonContainer}>
                            {options.showCancel && (
                                <AnimatedPressable
                                    style={[
                                        styles.button,
                                        styles.cancelButton,
                                        { backgroundColor: isDark ? colors.backgroundSecondary : palette.infoSoft },
                                    ]}
                                    accessibilityLabel={options.cancelText || 'Cancelar'}
                                    onPress={() => {
                                        if (options.onCancel) options.onCancel();
                                        hideAlert();
                                    }}
                                >
                                    <Text style={[styles.buttonText, { color: colors.textSecondary }]}>
                                        {options.cancelText || 'Cancelar'}
                                    </Text>
                                </AnimatedPressable>
                            )}
                            <AnimatedPressable
                                style={[styles.button, { backgroundColor: colors.buttonMain }]}
                                accessibilityLabel={options.confirmText || 'Aceptar'}
                                onPress={() => {
                                    if (options.onConfirm) options.onConfirm();
                                    hideAlert();
                                }}
                            >
                                <Text style={[styles.buttonText, { color: palette.white }]}>
                                    {options.confirmText || 'Aceptar'}
                                </Text>
                            </AnimatedPressable>
                        </View>
                    </Animated.View>
                </Animated.View>
            </Modal>
        </AlertContext.Provider>
    );
};

export const useCustomAlert = () => {
    const context = useContext(AlertContext);
    if (!context) {
        throw new Error('useCustomAlert must be used within an AlertProvider');
    }
    return context;
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: palette.overlay,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    alertBox: {
        width: '100%',
        maxWidth: 340,
        borderRadius: 24,
        padding: 24,
        alignItems: 'center',
        shadowColor: palette.black,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.15,
        shadowRadius: 20,
        elevation: 10,
    },
    iconContainer: {
        marginBottom: 16,
    },
    title: {
        fontSize: 20,
        fontWeight: '800',
        marginBottom: 8,
        textAlign: 'center',
    },
    message: {
        fontSize: 15,
        textAlign: 'center',
        marginBottom: 24,
        lineHeight: 22,
    },
    buttonContainer: {
        flexDirection: 'row',
        gap: 12,
        width: '100%',
    },
    button: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cancelButton: {
        borderWidth: 0,
    },
    buttonText: {
        fontSize: 15,
        fontWeight: '700',
    },
});
