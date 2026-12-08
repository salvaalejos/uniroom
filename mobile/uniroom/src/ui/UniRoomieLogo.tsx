import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { fonts, logo } from './tokens';

export interface UniRoomieLogoProps {
    size?: number;
    orientation?: 'horizontal' | 'vertical';
    style?: StyleProp<ViewStyle>;
    accessibilityLabel?: string;
}

export const UniRoomieLogo = ({
    size = logo.defaultSize,
    orientation = 'horizontal',
    style,
    accessibilityLabel = 'UniRoomie, Sin preocuparse de donde vivir',
}: UniRoomieLogoProps) => {
    const { colors } = useTheme();
    const iconSize = Math.max(logo.minWidth, size);
    const doorWidth = Math.max(8, Math.round(iconSize * 0.22));
    const sloganSize = Math.max(10, Math.round(iconSize * 0.18));
    const wordmarkSize = Math.max(16, Math.round(iconSize * 0.32));
    const isVertical = orientation === 'vertical';

    return (
        <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={accessibilityLabel}
            style={[
                styles.container,
                { padding: doorWidth, gap: doorWidth },
                isVertical ? styles.vertical : styles.horizontal,
                style,
            ]}
        >
            <View
                style={[
                    styles.isotype,
                    {
                        width: iconSize,
                        height: iconSize,
                        borderRadius: Math.round(iconSize * 0.28),
                        backgroundColor: colors.iconBackground,
                    },
                ]}
            >
                <MaterialCommunityIcons
                    name="home-roof"
                    size={Math.round(iconSize * 0.66)}
                    color={colors.buttonMain}
                />
            </View>
            <View style={[styles.wordmarkBlock, isVertical && styles.wordmarkVertical]}>
                <Text style={[styles.wordmark, { color: colors.buttonMain, fontSize: wordmarkSize }]}>
                    {logo.wordmark}
                </Text>
                <Text style={[styles.slogan, { color: colors.textSecondary, fontSize: sloganSize }]}>
                    {logo.slogan}
                </Text>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        minWidth: logo.minWidth,
        alignItems: 'center',
    },
    horizontal: {
        flexDirection: 'row',
    },
    vertical: {
        flexDirection: 'column',
    },
    isotype: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    wordmarkBlock: {
        flexShrink: 1,
    },
    wordmarkVertical: {
        alignItems: 'center',
    },
    wordmark: {
        fontFamily: fonts.bold,
    },
    slogan: {
        fontFamily: fonts.regular,
    },
});
