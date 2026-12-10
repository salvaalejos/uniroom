import React, { useState } from 'react';
import {
    Modal,
    Pressable,
    ScrollView,
    StyleProp,
    StyleSheet,
    Text,
    View,
    ViewStyle,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import type { WebDropdownProps } from './designSystem';
import { fonts, radius, spacing } from './tokens';

export type DropdownOption = NonNullable<WebDropdownProps['options']>[number];

export interface DropdownProps {
    label?: string;
    options: DropdownOption[];
    placeholder?: string;
    error?: string;
    value?: string;
    defaultValue?: string;
    disabled?: boolean;
    onChange?: WebDropdownProps['onChange'];
    style?: StyleProp<ViewStyle>;
}

export const Dropdown = ({
    label,
    options,
    placeholder = 'Seleccionar opción',
    error,
    value,
    defaultValue = '',
    disabled = false,
    onChange,
    style,
}: DropdownProps) => {
    const { colors } = useTheme();
    const [internalValue, setInternalValue] = useState(defaultValue);
    const [open, setOpen] = useState(false);
    const isControlled = value !== undefined;
    const currentValue = isControlled ? value : internalValue;
    const selected = options.find((option) => option.value === currentValue);

    const selectOption = (option: DropdownOption) => {
        if (option.disabled) return;
        if (!isControlled) setInternalValue(option.value);
        setOpen(false);
        onChange?.(option.value);
    };

    return (
        <View style={[styles.container, style]}>
            {label && <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>}
            <Pressable
                accessible
                accessibilityRole="combobox"
                accessibilityLabel={label}
                accessibilityState={{ expanded: open, disabled }}
                onPress={() => !disabled && setOpen(true)}
                disabled={disabled}
                style={[
                    styles.field,
                    {
                        borderColor: error ? colors.error : colors.border,
                        backgroundColor: disabled ? colors.disabled : colors.inputBackground,
                    },
                ]}
            >
                <Text
                    style={[
                        styles.value,
                        { color: selected ? colors.textPrimary : colors.textMuted },
                    ]}
                    numberOfLines={1}
                >
                    {selected?.label ?? placeholder}
                </Text>
                <MaterialCommunityIcons name="chevron-down" size={20} color={colors.textMuted} />
            </Pressable>
            {error && <Text style={[styles.error, { color: colors.error }]}>{error}</Text>}

            <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
                <Pressable style={[styles.overlay, { backgroundColor: colors.overlay }]} onPress={() => setOpen(false)}>
                    <Pressable
                        style={[styles.sheet, { backgroundColor: colors.cardElevated, borderColor: colors.border }]}
                        onPress={(event) => event.stopPropagation()}
                        accessibilityViewIsModal
                    >
                        {label && (
                            <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>{label}</Text>
                        )}
                        <ScrollView style={styles.optionsList}>
                            {options.map((option) => {
                                const isSelected = option.value === currentValue;
                                return (
                                    <Pressable
                                        key={option.value}
                                        accessibilityRole="menuitem"
                                        accessibilityState={{ selected: isSelected, disabled: option.disabled }}
                                        onPress={() => selectOption(option)}
                                        disabled={option.disabled}
                                        style={[
                                            styles.option,
                                            isSelected && { backgroundColor: colors.accentSoft },
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.optionLabel,
                                                {
                                                    color: option.disabled
                                                        ? colors.disabledText
                                                        : isSelected
                                                            ? colors.buttonMain
                                                            : colors.textPrimary,
                                                },
                                            ]}
                                        >
                                            {option.label}
                                        </Text>
                                        {isSelected && (
                                            <MaterialCommunityIcons
                                                name="check"
                                                size={18}
                                                color={colors.buttonMain}
                                            />
                                        )}
                                    </Pressable>
                                );
                            })}
                        </ScrollView>
                    </Pressable>
                </Pressable>
            </Modal>
        </View>
    );
};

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
        minHeight: 40,
        borderWidth: 1,
        borderRadius: radius.md,
        paddingHorizontal: 12,
        paddingVertical: 8,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
    },
    value: {
        fontFamily: fonts.regular,
        fontSize: 14,
        flex: 1,
    },
    error: {
        fontFamily: fonts.regular,
        fontSize: 11,
    },
    overlay: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: spacing.lg,
    },
    sheet: {
        width: '100%',
        maxHeight: '70%',
        borderRadius: radius.lg,
        borderWidth: 1,
        padding: spacing.md,
    },
    sheetTitle: {
        fontFamily: fonts.semibold,
        fontSize: 16,
        marginBottom: spacing.sm,
    },
    optionsList: {
        maxHeight: 320,
    },
    option: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        paddingHorizontal: 10,
        borderRadius: radius.sm,
    },
    optionLabel: {
        fontFamily: fonts.medium,
        fontSize: 14,
        flex: 1,
    },
});
