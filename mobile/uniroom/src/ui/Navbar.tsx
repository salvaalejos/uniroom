import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import type { WebNavbarProps } from './designSystem';
import { fonts, radius, spacing } from './tokens';

export type NavbarItem = NonNullable<WebNavbarProps['items']>[number];

export interface NavbarProps {
    brand?: string;
    items: NavbarItem[];
    activeItem?: string;
    variant?: NonNullable<WebNavbarProps['variant']>;
    action?: React.ReactNode;
    onNavigate?: WebNavbarProps['onNavigate'];
    style?: StyleProp<ViewStyle>;
}

export const Navbar = ({
    brand = 'Uniroomie',
    items,
    activeItem,
    variant = 'light',
    action,
    onNavigate,
    style,
}: NavbarProps) => {
    const { colors } = useTheme();
    const isDark = variant === 'dark';

    return (
        <View
            style={[
                styles.container,
                {
                    backgroundColor: isDark ? colors.navBackground : colors.cardBackground,
                    borderColor: colors.border,
                },
                style,
            ]}
        >
            <Text style={[styles.brand, { color: colors.buttonMain }]}>{brand}</Text>
            <View style={styles.items}>
                {items.map((item) => {
                    const active = item.id === activeItem;
                    return (
                        <Pressable
                            key={item.id}
                            accessibilityRole="link"
                            accessibilityState={{ selected: active }}
                            onPress={() => onNavigate?.(item.id, item.href)}
                            style={styles.item}
                        >
                            <Text
                                style={[
                                    styles.itemLabel,
                                    { color: active ? colors.buttonMain : isDark ? colors.navInactive : colors.textSecondary },
                                ]}
                            >
                                {item.label}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>
            {action && <View style={styles.action}>{action}</View>}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        width: '100%',
        minHeight: 60,
        paddingVertical: 10,
        paddingHorizontal: spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        borderBottomWidth: 1,
        borderRadius: radius.sm,
    },
    brand: {
        fontFamily: fonts.bold,
        fontSize: 20,
    },
    items: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        flexWrap: 'wrap',
        gap: 22,
    },
    item: {
        paddingVertical: 4,
    },
    itemLabel: {
        fontFamily: fonts.medium,
        fontSize: 12,
    },
    action: {
        marginLeft: 'auto',
    },
});
