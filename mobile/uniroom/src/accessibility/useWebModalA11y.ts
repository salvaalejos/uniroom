import { useEffect, useRef, type RefObject } from 'react';
import { AccessibilityInfo, findNodeHandle, Platform, type View } from 'react-native';

const FOCUSABLE_SELECTOR =
    'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function useWebModalA11y(
    visible: boolean,
    onClose?: () => void,
    containerRef?: RefObject<View | null>,
) {
    const onCloseRef = useRef(onClose);

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        if (!visible) {
            return;
        }

        if (Platform.OS !== 'web') {
            if (!containerRef?.current) {
                return;
            }

            const focusTimer = setTimeout(() => {
                const node = findNodeHandle(containerRef.current);
                if (node) {
                    AccessibilityInfo.setAccessibilityFocus(node);
                }
            }, 100);

            return () => clearTimeout(focusTimer);
        }

        if (typeof document === 'undefined') {
            return;
        }

        const container = containerRef?.current as unknown as HTMLElement | null;
        const previouslyFocused = document.activeElement as HTMLElement | null;

        const getFocusableElements = () => {
            if (!container) {
                return [] as HTMLElement[];
            }

            return Array.from(
                container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
            ).filter((element) => element.getAttribute('aria-hidden') !== 'true');
        };

        const focusTimer = setTimeout(() => {
            const [firstFocusable] = getFocusableElements();
            if (firstFocusable) {
                firstFocusable.focus();
            } else if (container) {
                container.setAttribute('tabindex', '-1');
                container.focus();
            }
        }, 0);

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                onCloseRef.current?.();
                return;
            }

            if (event.key !== 'Tab' || !container) {
                return;
            }

            const focusableElements = getFocusableElements();
            if (focusableElements.length === 0) {
                event.preventDefault();
                return;
            }

            const firstFocusable = focusableElements[0];
            const lastFocusable = focusableElements[focusableElements.length - 1];
            const activeElement = document.activeElement as HTMLElement | null;
            const focusIsOutside = !activeElement || !container.contains(activeElement);

            if (event.shiftKey) {
                if (activeElement === firstFocusable || focusIsOutside) {
                    event.preventDefault();
                    lastFocusable.focus();
                }
            } else if (activeElement === lastFocusable || focusIsOutside) {
                event.preventDefault();
                firstFocusable.focus();
            }
        };

        document.addEventListener('keydown', handleKeyDown);

        return () => {
            clearTimeout(focusTimer);
            document.removeEventListener('keydown', handleKeyDown);
            if (previouslyFocused?.isConnected) {
                previouslyFocused.focus();
            }
        };
    }, [visible, containerRef]);
}
