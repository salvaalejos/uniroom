import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, Text, View } from 'react-native';
import { registerAnnouncer, type AnnouncePoliteness } from './announce';

type LiveMessage = {
    id: number;
    text: string;
    politeness: AnnouncePoliteness;
};

export function LiveAnnouncer() {
    const [message, setMessage] = useState<LiveMessage | null>(null);

    useEffect(() => registerAnnouncer((text, politeness) => {
        setMessage((previous) => ({
            id: (previous?.id ?? 0) + 1,
            text,
            politeness,
        }));
        if (Platform.OS !== 'web') {
            AccessibilityInfo.announceForAccessibility(text);
        }
    }), []);

    useEffect(() => {
        if (!message) return;
        const timer = setTimeout(() => setMessage(null), 6000);
        return () => clearTimeout(timer);
    }, [message]);

    if (!message || Platform.OS !== 'web') {
        return null;
    }

    return (
        <View style={styles.container} pointerEvents="none">
            <Text
                key={message.id}
                accessibilityLiveRegion={message.politeness}
                accessibilityRole="alert"
                style={styles.text}
            >
                {message.text}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        width: 1,
        height: 1,
        overflow: 'hidden',
        opacity: 0,
    },
    text: {
        fontSize: 1,
    },
});
