import React, { useId, useState } from 'react';
import {
    StyleProp,
    StyleSheet,
    Text,
    TextInput,
    TextInputProps,
    View,
    ViewStyle,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';
import type { WebInputProps } from './designSystem';
import { controlSizes, fonts, radius, spacing } from './tokens';

export type InputSize = NonNullable<WebInputProps['inputSize']>;

export interface InputProps extends Omit<TextInputProps, 'style'> {
    id?: string;
    label?: string;
    error?: string;
    helperText?: string;
    success?: boolean;
    inputSize?: InputSize;
    containerStyle?: StyleProp<ViewStyle>;
    inputStyle?: StyleProp<ViewStyle>;
}

export const Input = React.forwardRef<TextInput, InputProps>(({
    label,
    error,
    helperText,
    success = false,
    inputSize = 'medium',
    containerStyle,
    inputStyle,
    editable = true,
    id,
    onFocus,
    onBlur,
    ...rest
}, ref) => {
    const { colors } = useTheme();
    const reactId = useId();
    const inputId = id ?? reactId;
    const [focused, setFocused] = useState(false);
    const message = error || helperText;
    const sizeToken = controlSizes[inputSize];

    const borderColor = error
        ? colors.error
        : success
            ? colors.success
            : focused
                ? colors.accent
                : colors.border;

    return (
        <View style={[styles.container, containerStyle]}>
            {label && (
                <Text
                    nativeID={`${inputId}-label`}
                    style={[styles.label, { color: colors.textSecondary }]}
                >
                    {label}
                </Text>
            )}
            <TextInput
                {...rest}
                ref={ref}
                nativeID={inputId}
                editable={editable}
                accessibilityLabel={rest.accessibilityLabel ?? label}
                accessibilityState={{ disabled: !editable }}
                placeholderTextColor={rest.placeholderTextColor ?? colors.textMuted}
                onFocus={(event) => {
                    setFocused(true);
                    onFocus?.(event);
                }}
                onBlur={(event) => {
                    setFocused(false);
                    onBlur?.(event);
                }}
                style={[
                    styles.field,
                    {
                        minHeight: sizeToken.minHeight,
                        paddingVertical: sizeToken.paddingVertical,
                        paddingHorizontal: 12,
                        borderColor,
                        backgroundColor: editable ? colors.inputBackground : colors.disabled,
                        color: editable ? colors.textPrimary : colors.disabledText,
                        fontSize: sizeToken.fontSize,
                    },
                    inputStyle,
                ]}
            />
            {message && (
                <Text
                    style={[
                        styles.message,
                        { color: error ? colors.error : success ? colors.success : colors.textSecondary },
                    ]}
                    accessibilityLiveRegion={error ? 'polite' : 'none'}
                >
                    {message}
                </Text>
            )}
        </View>
    );
});

Input.displayName = 'Input';

const styles = StyleSheet.create({
    container: {
        width: '100%',
        gap: 6,
    },
    label: {
        fontFamily: fonts.medium,
        fontSize: 12,
    },
    field: {
        width: '100%',
        borderWidth: 1,
        borderRadius: radius.md,
        fontFamily: fonts.regular,
    },
    message: {
        fontFamily: fonts.regular,
        fontSize: 11,
        paddingHorizontal: spacing.xxs,
    },
});
