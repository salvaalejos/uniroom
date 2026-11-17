import { useEffect, useState, useMemo } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { ReduceMotion, WithSpringConfig, WithTimingConfig, Easing, useReducedMotion } from 'react-native-reanimated';

export function useMotionConfig() {
    const reanimatedReduceMotion = useReducedMotion();
    const [systemReduceMotion, setSystemReduceMotion] = useState(false);

    useEffect(() => {
        let mounted = true;

        if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
            const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
            if (mounted) setSystemReduceMotion(mediaQuery.matches);

            const listener = (event: MediaQueryListEvent) => {
                if (mounted) setSystemReduceMotion(event.matches);
            };

            if (typeof mediaQuery.addEventListener === 'function') {
                mediaQuery.addEventListener('change', listener);
                return () => {
                    mounted = false;
                    mediaQuery.removeEventListener('change', listener);
                };
            }
        }

        AccessibilityInfo.isReduceMotionEnabled()
            .then((enabled) => {
                if (mounted) setSystemReduceMotion(Boolean(enabled));
            })
            .catch(() => {});

        const subscription = AccessibilityInfo.addEventListener(
            'reduceMotionChanged',
            (enabled) => {
                if (mounted) setSystemReduceMotion(Boolean(enabled));
            }
        );

        return () => {
            mounted = false;
            subscription?.remove();
        };
    }, []);

    const reduceMotion = Boolean(systemReduceMotion || reanimatedReduceMotion);

    const springSmooth = useMemo<WithSpringConfig>(() => ({
        damping: 20,
        stiffness: 220,
        mass: 0.8,
        reduceMotion: ReduceMotion.System,
    }), []);

    const springBouncy = useMemo<WithSpringConfig>(() => ({
        damping: 14,
        stiffness: 260,
        mass: 0.7,
        reduceMotion: ReduceMotion.System,
    }), []);

    const springSnappy = useMemo<WithSpringConfig>(() => ({
        damping: 18,
        stiffness: 320,
        mass: 0.6,
        reduceMotion: ReduceMotion.System,
    }), []);

    const timingFast = useMemo<WithTimingConfig>(() => ({
        duration: reduceMotion ? 0 : 180,
        easing: Easing.out(Easing.cubic),
        reduceMotion: ReduceMotion.System,
    }), [reduceMotion]);

    const timingMedium = useMemo<WithTimingConfig>(() => ({
        duration: reduceMotion ? 0 : 280,
        easing: Easing.out(Easing.cubic),
        reduceMotion: ReduceMotion.System,
    }), [reduceMotion]);

    return {
        reduceMotion,
        springSmooth,
        springBouncy,
        springSnappy,
        timingFast,
        timingMedium,
    };
}
