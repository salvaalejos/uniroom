import React, { useEffect, useState } from 'react';
import { View, Pressable, StyleSheet, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withSequence,
    withDelay,
} from 'react-native-reanimated';
import { useMotionConfig } from '../hooks/useMotionConfig';
import { useTheme } from '../context/ThemeContext';

interface RatingStarsProps {
    rating: number;
    maxStars?: number;
    size?: number;
    color?: string;
    onChange?: (rating: number) => void;
    readonly?: boolean;
}

interface StarItemProps {
    index: number;
    maxStars: number;
    iconName: 'star' | 'star-outline' | 'star-half';
    size: number;
    activeColor: string;
    emptyColor: string;
    isFilled: boolean;
    readonly: boolean;
    onSelect?: (star: number) => void;
}

const AnimatedStarItem: React.FC<StarItemProps> = ({
    index,
    maxStars,
    iconName,
    size,
    activeColor,
    emptyColor,
    isFilled,
    readonly,
    onSelect,
}) => {
    const { reduceMotion, springBouncy, springSnappy, springSmooth } = useMotionConfig();
    const { colors } = useTheme();
    const [isFocused, setIsFocused] = useState(false);
    const scale = useSharedValue(1);

    useEffect(() => {
        if (reduceMotion) {
            scale.value = 1;
            return;
        }
        if (isFilled && !readonly) {
            scale.value = withDelay(
                (index - 1) * 35,
                withSequence(
                    withSpring(1.25, springSnappy),
                    withSpring(1, springBouncy)
                )
            );
        } else {
            scale.value = withSpring(1, springSmooth);
        }
    }, [isFilled, readonly, index, reduceMotion, springBouncy, springSnappy, springSmooth]);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: reduceMotion ? 1 : scale.value }],
    }));

    const starIcon = (
        <Animated.View style={animatedStyle}>
            <MaterialCommunityIcons
                name={iconName}
                size={size}
                color={readonly ? activeColor : isFilled ? activeColor : emptyColor}
            />
        </Animated.View>
    );

    if (readonly || !onSelect) {
        return starIcon;
    }

    return (
        <Pressable
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel={`Calificar con ${index} de ${maxStars} estrellas`}
            accessibilityState={{ selected: isFilled }}
            onPress={() => onSelect(index)}
            onPressIn={() => {
                if (!reduceMotion) {
                    scale.value = withSpring(0.86, springSnappy);
                }
            }}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            style={[
                styles.starButton,
                isFocused && {
                    borderColor: colors.accent,
                    borderWidth: 1.5,
                    borderRadius: 6,
                    ...(Platform.OS === 'web'
                        ? ({ outlineColor: colors.accent, outlineStyle: 'solid', outlineWidth: 2 } as any)
                        : {}),
                },
            ]}
        >
            {starIcon}
        </Pressable>
    );
};

export const RatingStars = ({
    rating,
    maxStars = 5,
    size = 25,
    color,
    onChange,
    readonly = true,
}: RatingStarsProps) => {
    const { colors } = useTheme();
    const activeColor = color || colors.buttonMain;

    const renderStars = () => {
        const stars = [];
        for (let i = 1; i <= maxStars; i++) {
            let iconName: 'star' | 'star-outline' | 'star-half' = 'star-outline';

            if (readonly) {
                if (i <= Math.floor(rating)) {
                    iconName = 'star';
                } else if (i === Math.ceil(rating) && rating % 1 !== 0) {
                    iconName = 'star-half';
                }
            } else {
                if (i <= rating) {
                    iconName = 'star';
                }
            }

            stars.push(
                <AnimatedStarItem
                    key={i}
                    index={i}
                    maxStars={maxStars}
                    iconName={iconName}
                    size={size}
                    activeColor={activeColor}
                    emptyColor={colors.border}
                    isFilled={i <= rating}
                    readonly={readonly}
                    onSelect={onChange}
                />
            );
        }
        return stars;
    };

    return (
        <View
            style={styles.container}
            accessible={readonly}
            accessibilityRole={readonly ? 'text' : undefined}
            accessibilityLabel={readonly ? `Calificación ${rating.toFixed(1)} de ${maxStars} estrellas` : undefined}
        >
            {renderStars()}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        gap: 2,
        alignItems: 'center',
    },
    starButton: {
        padding: 2,
    },
});
