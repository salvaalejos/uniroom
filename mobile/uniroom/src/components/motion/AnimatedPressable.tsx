import React, { useState } from 'react';
import {
    Pressable,
    PressableProps,
    StyleProp,
    ViewStyle,
    StyleSheet,
    Platform,
} from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import { useMotionConfig } from '../../hooks/useMotionConfig';
import { useTheme } from '../../context/ThemeContext';

const AnimatedPressableComponent = Animated.createAnimatedComponent(Pressable);

export interface AnimatedPressableProps extends PressableProps {
    style?: StyleProp<ViewStyle>;
    scaleTo?: number;
    activeOpacity?: number;
    focusRingColor?: string;
    children?: React.ReactNode;
}

export const AnimatedPressable: React.FC<AnimatedPressableProps> = ({
    style,
    scaleTo = 0.97,
    activeOpacity = 0.92,
    focusRingColor,
    onPressIn,
    onPressOut,
    onFocus,
    onBlur,
    disabled,
    accessibilityRole = 'button',
    accessibilityState,
    children,
    ...rest
}) => {
    const { reduceMotion, springSnappy, timingFast } = useMotionConfig();
    const { colors } = useTheme();
    const [isFocused, setIsFocused] = useState(false);

    const scale = useSharedValue(1);
    const opacity = useSharedValue(1);

    const handlePressIn: PressableProps['onPressIn'] = (e) => {
        if (!disabled) {
            if (!reduceMotion) {
                scale.value = withSpring(scaleTo, springSnappy);
            }
            opacity.value = withTiming(activeOpacity, timingFast);
        }
        onPressIn?.(e);
    };

    const handlePressOut: PressableProps['onPressOut'] = (e) => {
        if (!reduceMotion) {
            scale.value = withSpring(1, springSnappy);
        } else {
            scale.value = 1;
        }
        opacity.value = withTiming(1, timingFast);
        onPressOut?.(e);
    };

    const handleFocus: PressableProps['onFocus'] = (e) => {
        setIsFocused(true);
        onFocus?.(e);
    };

    const handleBlur: PressableProps['onBlur'] = (e) => {
        setIsFocused(false);
        onBlur?.(e);
    };

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: reduceMotion ? 1 : scale.value }],
        opacity: opacity.value,
    }));

    const resolvedFocusColor = focusRingColor || colors.accent || '#007AFF';

    return (
        <AnimatedPressableComponent
            {...rest}
            disabled={disabled}
            accessible={rest.accessible ?? true}
            accessibilityRole={accessibilityRole}
            accessibilityState={{
                disabled: Boolean(disabled),
                ...accessibilityState,
            }}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            onFocus={handleFocus}
            onBlur={handleBlur}
            style={[
                style,
                animatedStyle,
                isFocused && [
                    styles.focusRing,
                    {
                        borderColor: resolvedFocusColor,
                        ...(Platform.OS === 'web'
                            ? ({ outlineColor: resolvedFocusColor, outlineStyle: 'solid', outlineWidth: 2 } as any)
                            : {}),
                    },
                ],
            ]}
        >
            {children}
        </AnimatedPressableComponent>
    );
};

const styles = StyleSheet.create({
    focusRing: {
        borderWidth: 2,
    },
});
