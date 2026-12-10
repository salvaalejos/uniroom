import React, { useState } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import type { WebCheckboxProps } from './designSystem';
import { fonts, radius } from './tokens';

export interface CheckboxProps {
    label?: string;
    id?: string;
    checked?: boolean;
    defaultChecked?: boolean;
    disabled?: boolean;
    onChange?: WebCheckboxProps['onChange'];
    style?: StyleProp<ViewStyle>;
}

export const Checkbox = ({
    label,
    checked,
    defaultChecked = false,
    disabled = false,
    onChange,
    style,
}: CheckboxProps) => {
    const { colors } = useTheme();
    const [internalChecked, setInternalChecked] = useState(defaultChecked);
    const isControlled = checked !== undefined;
    const value = isControlled ? checked : internalChecked;

    const handlePress = () => {
        if (disabled) return;
        const next = !value;
        if (!isControlled) setInternalChecked(next);
        onChange?.(next);
    };

    return (
        <Pressable
            accessible
            accessibilityRole="checkbox"
            accessibilityLabel={label}
            accessibilityState={{ checked: value, disabled }}
            onPress={handlePress}
            disabled={disabled}
            style={[styles.container, disabled && styles.disabled, style]}
        >
            <View
                style={[
                    styles.box,
                    {
                        backgroundColor: value ? colors.buttonMain : colors.inputBackground,
                        borderColor: value ? colors.buttonMain : colors.border,
                    },
                ]}
            >
                {value && <MaterialCommunityIcons name="check" size={14} color={colors.buttonText} />}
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
    box: {
        width: 20,
        height: 20,
        borderRadius: radius.xs,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    label: {
        fontFamily: fonts.regular,
        fontSize: 13,
        flexShrink: 1,
    },
});
