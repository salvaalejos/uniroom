import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withSequence,
} from 'react-native-reanimated';
import { useTheme } from '../context/ThemeContext';
import { useMotionConfig } from '../hooks/useMotionConfig';
import { Toggle } from '../ui/Toggle';

interface ThemeToggleButtonProps {
    style?: any;
    variant?: 'icon' | 'switch';
}

export default function ThemeToggleButton({ style, variant = 'icon' }: ThemeToggleButtonProps) {
    const { isDark, toggleTheme, colors } = useTheme();
    const { reduceMotion, springBouncy, springSnappy } = useMotionConfig();
    const [isFocused, setIsFocused] = useState(false);

    const rotation = useSharedValue(isDark ? 180 : 0);
    const scale = useSharedValue(1);

    useEffect(() => {
        if (reduceMotion) {
            rotation.value = 0;
            scale.value = 1;
            return;
        }
        rotation.value = withSpring(isDark ? 180 : 0, springBouncy);
        scale.value = withSequence(
            withSpring(1.16, springSnappy),
            withSpring(1, springBouncy)
        );
    }, [isDark, reduceMotion, springBouncy, springSnappy]);

    const iconAnimatedStyle = useAnimatedStyle(() => ({
        transform: [
            { rotate: `${reduceMotion ? 0 : rotation.value}deg` },
            { scale: reduceMotion ? 1 : scale.value },
        ],
    }));

    if (variant === 'switch') {
        return (
            <Toggle
                checked={isDark}
                onChange={toggleTheme}
                label={isDark ? 'Modo oscuro' : 'Modo claro'}
                style={style}
            />
        );
    }

    return (
        <Pressable
            accessible={true}
            accessibilityRole="switch"
            accessibilityLabel={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            accessibilityState={{ checked: isDark }}
            onPress={toggleTheme}
            onPressIn={() => {
                if (!reduceMotion) {
                    scale.value = withSpring(0.9, springSnappy);
                }
            }}
            onPressOut={() => {
                if (!reduceMotion) {
                    scale.value = withSpring(1, springSnappy);
                }
            }}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            style={[
                styles.button,
                {
                    backgroundColor: colors.cardBackground,
                    borderColor: isFocused ? colors.accent : colors.border,
                    borderWidth: isFocused ? 2 : 1,
                    shadowColor: colors.shadow,
                },
                isFocused && Platform.OS === 'web'
                    ? ({ outlineColor: colors.accent, outlineStyle: 'solid', outlineWidth: 2 } as any)
                    : null,
                style,
            ]}
        >
            <Animated.View style={iconAnimatedStyle}>
                <Ionicons
                    name={isDark ? 'sunny' : 'moon'}
                    size={24}
                    color={isDark ? colors.warning : colors.textPrimary}
                />
            </Animated.View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    button: {
        width: 44,
        height: 44,
        borderRadius: 22,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
});
