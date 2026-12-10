export type AnnouncePoliteness = 'polite' | 'assertive';

type AnnounceListener = (message: string, politeness: AnnouncePoliteness) => void;

let activeListener: AnnounceListener | null = null;

export function registerAnnouncer(listener: AnnounceListener | null) {
    activeListener = listener;
    return () => {
        if (activeListener === listener) {
            activeListener = null;
        }
    };
}

export function announce(message: string, politeness: AnnouncePoliteness = 'polite') {
    const trimmed = message.trim();
    if (!trimmed) return;
    activeListener?.(trimmed, politeness);
}

export function announceSuccess(message: string) {
    announce(message, 'polite');
}

export function announceError(message: string) {
    announce(message, 'assertive');
}
