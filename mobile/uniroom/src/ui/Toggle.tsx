import React, { useState } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import type { WebToggleProps } from './designSystem';
import { fonts } from './tokens';

export interface ToggleProps {
    label?: string;
    id?: string;
    checked?: boolean;
    defaultChecked?: boolean;
    disabled?: boolean;
    onChange?: WebToggleProps['onChange'];
    style?: StyleProp<ViewStyle>;
}

export const Toggle = ({
    label,
    checked,
    defaultChecked = false,
    disabled = false,
    onChange,
    style,
}: ToggleProps) => {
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
            accessibilityRole="switch"
            accessibilityLabel={label}
            accessibilityState={{ checked: value, disabled }}
            onPress={handlePress}
            disabled={disabled}
            style={[styles.container, disabled && styles.disabled, style]}
        >
            <View
                style={[
                    styles.track,
                    {
                        backgroundColor: value ? colors.buttonMain : colors.border,
                    },
                ]}
            >
                <View
                    style={[
                        styles.thumb,
                        {
                            backgroundColor: colors.cardBackground,
                            shadowColor: colors.shadow,
                            transform: [{ translateX: value ? 16 : 0 }],
                        },
                    ]}
                />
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
        gap: 9,
    },
    disabled: {
        opacity: 0.5,
    },
    track: {
        width: 38,
        height: 22,
        borderRadius: 11,
        padding: 2,
        justifyContent: 'center',
    },
    thumb: {
        width: 18,
        height: 18,
        borderRadius: 9,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.2,
        shadowRadius: 2,
        elevation: 2,
    },
    label: {
        fontFamily: fonts.regular,
        fontSize: 13,
        flexShrink: 1,
    },
});
