import React from 'react';
import {
    ActivityIndicator,
    Pressable,
    PressableProps,
    StyleProp,
    StyleSheet,
    Text,
    TextStyle,
    View,
    ViewStyle,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';
import type { WebButtonProps } from './designSystem';
import { controlSizes, fonts, radius } from './tokens';

export type ButtonVariant = NonNullable<WebButtonProps['variant']> | 'ghost' | 'danger';
export type ButtonSize = NonNullable<WebButtonProps['size']>;

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
    variant?: ButtonVariant;
    size?: ButtonSize;
    loading?: boolean;
    fullWidth?: boolean;
    children?: React.ReactNode;
    style?: StyleProp<ViewStyle>;
    textStyle?: StyleProp<TextStyle>;
}

export const Button = ({
    variant = 'primary',
    size = 'medium',
    loading = false,
    fullWidth = false,
    disabled,
    children,
    style,
    textStyle,
    ...rest
}: ButtonProps) => {
    const { colors } = useTheme();
    const sizeToken = controlSizes[size];
    const isDisabled = disabled || loading;

    const background: Record<ButtonVariant, string> = {
        primary: colors.buttonMain,
        secondary: colors.cardBackground,
        ghost: 'transparent',
        danger: colors.error,
    };

    const foreground: Record<ButtonVariant, string> = {
        primary: colors.buttonText,
        secondary: colors.buttonMain,
        ghost: colors.buttonMain,
        danger: colors.buttonText,
    };

    return (
        <Pressable
            {...rest}
            disabled={isDisabled}
            accessibilityRole={rest.accessibilityRole ?? 'button'}
            accessibilityState={{ disabled: Boolean(isDisabled), busy: loading, ...rest.accessibilityState }}
            style={({ pressed }) => [
                styles.base,
                {
                    minHeight: sizeToken.minHeight,
                    paddingVertical: sizeToken.paddingVertical,
                    paddingHorizontal: sizeToken.paddingHorizontal,
                    borderRadius: radius.md,
                    backgroundColor: isDisabled ? colors.disabled : background[variant],
                    borderColor: variant === 'secondary' ? colors.buttonMain : 'transparent',
                    borderWidth: variant === 'secondary' ? 1 : 0,
                    opacity: pressed && !isDisabled ? 0.88 : 1,
                    alignSelf: fullWidth ? 'stretch' : 'auto',
                },
                style,
            ]}
        >
            {loading ? (
                <ActivityIndicator color={foreground[variant]} />
            ) : (
                <View style={styles.content}>
                    {typeof children === 'string' ? (
                        <Text
                            style={[
                                styles.label,
                                {
                                    color: isDisabled ? colors.disabledText : foreground[variant],
                                    fontSize: sizeToken.fontSize,
                                },
                                textStyle,
                            ]}
                        >
                            {children}
                        </Text>
                    ) : (
                        children
                    )}
                </View>
            )}
        </Pressable>
    );
};

const styles = StyleSheet.create({
    base: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    label: {
        fontFamily: fonts.semibold,
        textAlign: 'center',
    },
});
