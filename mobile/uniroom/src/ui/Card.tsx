import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewProps, ViewStyle } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import type { WebCardProps } from './designSystem';
import { fonts, radius, spacing } from './tokens';

export type CardVariant = NonNullable<WebCardProps['variant']>;

export interface CardProps extends ViewProps {
    title?: string;
    description?: string;
    variant?: CardVariant;
    style?: StyleProp<ViewStyle>;
    children?: React.ReactNode;
}

export const Card = ({
    title,
    description,
    variant = 'default',
    style,
    children,
    ...rest
}: CardProps) => {
    const { colors, isDark } = useTheme();

    return (
        <View
            {...rest}
            style={[
                styles.card,
                {
                    backgroundColor: colors.cardBackground,
                    borderColor:
                        variant === 'outlined'
                            ? colors.border
                            : variant === 'elevated'
                                ? 'transparent'
                                : colors.border,
                    borderWidth: variant === 'outlined' ? 1 : variant === 'default' ? 1 : 0,
                    shadowColor: isDark ? colors.shadow : colors.shadow,
                },
                variant === 'elevated' && styles.elevated,
                style,
            ]}
        >
            {(title || description) && (
                <View style={styles.header}>
                    {title && <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>}
                    {description && (
                        <Text style={[styles.description, { color: colors.textSecondary }]}>
                            {description}
                        </Text>
                    )}
                </View>
            )}
            <View style={styles.content}>{children}</View>
        </View>
    );
};

const styles = StyleSheet.create({
    card: {
        borderRadius: radius.md,
        padding: 18,
    },
    elevated: {
        elevation: 3,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 10,
    },
    header: {
        marginBottom: 14,
        gap: 5,
    },
    title: {
        fontFamily: fonts.semibold,
        fontSize: 16,
    },
    description: {
        fontFamily: fonts.regular,
        fontSize: 13,
        lineHeight: 19,
    },
    content: {
        minWidth: 0,
    },
});
