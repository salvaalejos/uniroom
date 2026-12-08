import React, { useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withTiming,
    withSpring,
} from 'react-native-reanimated';
import { useTheme } from '../context/ThemeContext';
import { useMotionConfig } from '../hooks/useMotionConfig';
import { fonts } from '../ui/tokens';

interface SectionHeaderProps {
    title: string;
    style?: any;
    textStyle?: any;
    isUppercase?: boolean;
}

export const SectionHeader = ({ title, style, textStyle, isUppercase = false }: SectionHeaderProps) => {
    const { colors } = useTheme();
    const { reduceMotion, springSmooth, timingFast } = useMotionConfig();

    const opacity = useSharedValue(reduceMotion ? 1 : 0);
    const translateX = useSharedValue(reduceMotion ? 0 : -6);

    useEffect(() => {
        if (reduceMotion) {
            opacity.value = 1;
            translateX.value = 0;
            return;
        }
        opacity.value = withTiming(1, timingFast);
        translateX.value = withSpring(0, springSmooth);
    }, [reduceMotion, springSmooth, timingFast]);

    const animatedStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
        transform: [{ translateX: reduceMotion ? 0 : translateX.value }],
    }));

    return (
        <Animated.View
            style={[styles.container, style, animatedStyle]}
            accessibilityRole="header"
        >
            <Text
                style={[
                    styles.title,
                    { color: colors.textPrimary },
                    isUppercase && styles.uppercase,
                    isUppercase && { color: colors.textSecondary },
                    textStyle,
                ]}
            >
                {title}
            </Text>
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    container: {
        marginBottom: 10,
    },
    title: {
        fontFamily: fonts.semibold,
        fontSize: 16,
    },
    uppercase: {
        fontFamily: fonts.medium,
        fontSize: 13,
        letterSpacing: 1,
        textTransform: 'uppercase',
    },
});
