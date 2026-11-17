import React, { useEffect } from 'react';
import { StyleProp, ViewStyle, ViewProps } from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withDelay,
    withTiming,
    withSpring,
} from 'react-native-reanimated';
import { useMotionConfig } from '../../hooks/useMotionConfig';

export interface FadeInViewProps extends ViewProps {
    delay?: number;
    duration?: number;
    translateY?: number;
    translateX?: number;
    scaleFrom?: number;
    style?: StyleProp<ViewStyle>;
    children: React.ReactNode;
}

export const FadeInView: React.FC<FadeInViewProps> = ({
    delay = 0,
    duration = 260,
    translateY = 12,
    translateX = 0,
    scaleFrom = 1,
    style,
    children,
    ...rest
}) => {
    const { reduceMotion, springSmooth } = useMotionConfig();

    const opacity = useSharedValue(reduceMotion ? 1 : 0);
    const offsetY = useSharedValue(reduceMotion ? 0 : translateY);
    const offsetX = useSharedValue(reduceMotion ? 0 : translateX);
    const scale = useSharedValue(reduceMotion ? 1 : scaleFrom);

    useEffect(() => {
        if (reduceMotion) {
            opacity.value = 1;
            offsetY.value = 0;
            offsetX.value = 0;
            scale.value = 1;
            return;
        }

        opacity.value = withDelay(
            delay,
            withTiming(1, { duration })
        );
        offsetY.value = withDelay(
            delay,
            withSpring(0, springSmooth)
        );
        offsetX.value = withDelay(
            delay,
            withSpring(0, springSmooth)
        );
        if (scaleFrom !== 1) {
            scale.value = withDelay(
                delay,
                withSpring(1, springSmooth)
            );
        }
    }, [delay, duration, translateY, translateX, scaleFrom, reduceMotion, springSmooth]);

    const animatedStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
        transform: [
            { translateY: reduceMotion ? 0 : offsetY.value },
            { translateX: reduceMotion ? 0 : offsetX.value },
            { scale: reduceMotion ? 1 : scale.value },
        ],
    }));

    return (
        <Animated.View
            {...rest}
            style={[style, animatedStyle]}
        >
            {children}
        </Animated.View>
    );
};
