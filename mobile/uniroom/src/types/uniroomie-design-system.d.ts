declare module 'uniroomie-design-system' {
    export type UniroomieColorTokens = {
        primary: string;
        primaryHover: string;
        primaryPressed: string;
        secondary: string;
        text: string;
        textMuted: string;
        surface: string;
        surfaceMuted: string;
        border: string;
        focus: string;
        error: string;
        success: string;
        warning: string;
        info: string;
    };

    export type UniroomieTokens = {
        colors: UniroomieColorTokens;
        spacing: {
            xs: string;
            sm: string;
            md: string;
            lg: string;
        };
        radius: {
            sm: string;
            md: string;
            lg: string;
        };
        typography: {
            family: string;
            body: string;
            small: string;
        };
    };

    export const uniroomieTokens: UniroomieTokens;
}
