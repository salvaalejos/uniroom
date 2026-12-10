import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import type { WebRadioButtonProps } from './designSystem';
import { fonts } from './tokens';

export interface RadioButtonProps {
    label?: string;
    id?: string;
    name?: string;
    value?: string;
    checked?: boolean;
    disabled?: boolean;
    onChange?: WebRadioButtonProps['onChange'];
    style?: StyleProp<ViewStyle>;
}

export const RadioButton = ({
    label,
    value = '',
    checked = false,
    disabled = false,
    onChange,
    style,
}: RadioButtonProps) => {
    const { colors } = useTheme();

    return (
        <Pressable
            accessible
            accessibilityRole="radio"
            accessibilityLabel={label}
            accessibilityState={{ checked, disabled }}
            onPress={() => onChange?.(value)}
            disabled={disabled || !onChange}
            style={[styles.container, disabled && styles.disabled, style]}
        >
            <View
                style={[
                    styles.circle,
                    {
                        borderColor: checked ? colors.buttonMain : colors.border,
                        backgroundColor: colors.inputBackground,
                    },
                ]}
            >
                {checked && <View style={[styles.dot, { backgroundColor: colors.buttonMain }]} />}
            </View>
            {label && (
                <Text style={[styles.label, { color: disabled ? colors.disabledText : colors.textPrimary }]}>
                    {label}
                </Text>
            )}
        </Pressable>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    disabled: {
        opacity: 0.6,
    },
    circle: {
        width: 20,
        height: 20,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dot: {
        width: 10,
        height: 10,
        borderRadius: 5,
    },
    label: {
        fontFamily: fonts.regular,
        fontSize: 13,
        flexShrink: 1,
    },
});
