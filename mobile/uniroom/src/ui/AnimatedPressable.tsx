import React, { useState } from 'react';
import {
    Platform,
    Pressable,
    PressableProps,
    StyleProp,
    StyleSheet,
    ViewStyle,
} from 'react-native';
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../context/ThemeContext';
import { useMotionConfig } from '../hooks/useMotionConfig';
import { Button, ButtonProps, ButtonSize, ButtonVariant } from './Button';

const AnimatedPressableComponent = Animated.createAnimatedComponent(Pressable);

export interface AnimatedPressableProps extends PressableProps {
    style?: StyleProp<ViewStyle>;
    scaleTo?: number;
    activeOpacity?: number;
    focusRingColor?: string;
    children?: React.ReactNode;
    variant?: ButtonVariant;
    buttonSize?: ButtonSize;
    loading?: boolean;
    textStyle?: ButtonProps['textStyle'];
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
    variant,
    buttonSize = 'medium',
    loading,
    textStyle,
    ...rest
}) => {
    const { reduceMotion, springSnappy, timingFast } = useMotionConfig();
    const { colors } = useTheme();
    const [isFocused, setIsFocused] = useState(false);

    const scale = useSharedValue(1);
    const opacity = useSharedValue(1);

    if (variant) {
        return (
            <Button
                {...rest}
                variant={variant}
                size={buttonSize}
                loading={loading}
                disabled={disabled}
                style={style}
                textStyle={textStyle}
                onPressIn={onPressIn}
                onPressOut={onPressOut}
                accessibilityRole={accessibilityRole}
                accessibilityState={accessibilityState}
            >
                {children}
            </Button>
        );
    }

    const handlePressIn: PressableProps['onPressIn'] = (event) => {
        if (!disabled) {
            if (!reduceMotion) {
                scale.value = withSpring(scaleTo, springSnappy);
            }
            opacity.value = withTiming(activeOpacity, timingFast);
        }
        onPressIn?.(event);
    };

    const handlePressOut: PressableProps['onPressOut'] = (event) => {
        scale.value = reduceMotion ? 1 : withSpring(1, springSnappy);
        opacity.value = withTiming(1, timingFast);
        onPressOut?.(event);
    };

    const handleFocus: PressableProps['onFocus'] = (event) => {
        setIsFocused(true);
        onFocus?.(event);
    };

    const handleBlur: PressableProps['onBlur'] = (event) => {
        setIsFocused(false);
        onBlur?.(event);
    };

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: reduceMotion ? 1 : scale.value }],
        opacity: opacity.value,
    }));

    const resolvedFocusColor = focusRingColor || colors.accent;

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
