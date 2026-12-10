declare module 'uniroomie-design-system' {
    type ReactComponent<P> = import('react').ComponentType<P>;
    type ReactNode = import('react').ReactNode;
    type ChangeEvent<T> = import('react').ChangeEvent<T>;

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

    export type UniroomieButtonVariant = 'primary' | 'secondary';
    export type UniroomieButtonSize = 'small' | 'medium' | 'large';

    export interface UniroomieButtonProps
        extends Omit<import('react').ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
        variant?: UniroomieButtonVariant;
        size?: UniroomieButtonSize;
        loading?: boolean;
        children?: ReactNode;
    }

    export const Button: ReactComponent<UniroomieButtonProps>;

    export type UniroomieCardVariant = 'default' | 'outlined' | 'elevated';

    export interface UniroomieCardProps extends import('react').HTMLAttributes<HTMLElement> {
        title?: string;
        description?: string;
        variant?: UniroomieCardVariant;
        children?: ReactNode;
    }

    export const Card: ReactComponent<UniroomieCardProps>;

    export interface UniroomieCheckboxProps
        extends Omit<import('react').InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'type'> {
        label?: string;
        id?: string;
        onChange?: (checked: boolean, event?: ChangeEvent<HTMLInputElement>) => void;
    }

    export const Checkbox: ReactComponent<UniroomieCheckboxProps>;

    export interface UniroomieRadioButtonProps
        extends Omit<import('react').InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'type'> {
        label?: string;
        id?: string;
        name?: string;
        value?: string;
        checked?: boolean;
        onChange?: (value: string, event?: ChangeEvent<HTMLInputElement>) => void;
    }

    export const RadioButton: ReactComponent<UniroomieRadioButtonProps>;

    export type UniroomieInputSize = 'small' | 'medium' | 'large';

    export interface UniroomieInputProps
        extends Omit<import('react').InputHTMLAttributes<HTMLInputElement>, 'size'> {
        label?: string;
        id?: string;
        error?: string;
        helperText?: string;
        success?: boolean;
        inputSize?: UniroomieInputSize;
    }

    export const Input: ReactComponent<UniroomieInputProps>;

    export interface UniroomieToggleProps
        extends Omit<import('react').InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'type'> {
        label?: string;
        id?: string;
        checked?: boolean;
        defaultChecked?: boolean;
        onChange?: (checked: boolean, event?: ChangeEvent<HTMLInputElement>) => void;
    }

    export const Toggle: ReactComponent<UniroomieToggleProps>;

    export interface UniroomieDropdownOption {
        label: string;
        value: string;
        disabled?: boolean;
    }

    export interface UniroomieDropdownProps
        extends Omit<import('react').SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> {
        label?: string;
        id?: string;
        options: UniroomieDropdownOption[];
        placeholder?: string;
        error?: string;
        onChange?: (value: string, event?: ChangeEvent<HTMLSelectElement>) => void;
    }

    export const Dropdown: ReactComponent<UniroomieDropdownProps>;

    export interface UniroomieNavbarItem {
        id: string;
        label: string;
        href?: string;
    }

    export interface UniroomieNavbarProps {
        brand?: string;
        items: UniroomieNavbarItem[];
        activeItem?: string;
        variant?: 'light' | 'dark';
        action?: ReactNode;
        onNavigate?: (id: string, href?: string) => void;
    }

    export const Navbar: ReactComponent<UniroomieNavbarProps>;
}
