import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { lightColors, darkColors, ThemeColors } from '../theme/colors';

export type ThemeMode = 'light' | 'dark';

type ThemeContextType = {
    isDark: boolean;
    mode: ThemeMode;
    colors: ThemeColors;
    toggleTheme: () => void;
    setTheme: (mode: ThemeMode) => Promise<void>;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [isDark, setIsDark] = useState(false);

    useEffect(() => {
        const loadTheme = async () => {
            try {
                const storedTheme = await AsyncStorage.getItem('@theme');
                if (storedTheme !== null) {
                    setIsDark(storedTheme === 'dark');
                }
            } catch (error) {
                console.error('Error loading theme', error);
            }
        };
        loadTheme();
    }, []);

    const setTheme = useCallback(async (mode: ThemeMode) => {
        try {
            setIsDark(mode === 'dark');
            await AsyncStorage.setItem('@theme', mode);
        } catch (error) {
            console.error('Error saving theme', error);
        }
    }, []);

    const toggleTheme = useCallback(() => {
        void setTheme(isDark ? 'light' : 'dark');
    }, [isDark, setTheme]);

    const colors = isDark ? darkColors : lightColors;

    const value = useMemo(
        () => ({ isDark, mode: (isDark ? 'dark' : 'light') as ThemeMode, colors, toggleTheme, setTheme }),
        [isDark, colors, toggleTheme, setTheme],
    );

    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
};
