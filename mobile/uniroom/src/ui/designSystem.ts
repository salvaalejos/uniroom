import {
    Button as WebButton,
    Card as WebCard,
    Checkbox as WebCheckbox,
    Dropdown as WebDropdown,
    Input as WebInput,
    Navbar as WebNavbar,
    RadioButton as WebRadioButton,
    Toggle as WebToggle,
    uniroomieTokens,
} from 'uniroomie-design-system';

export {
    WebButton,
    WebCard,
    WebCheckbox,
    WebDropdown,
    WebInput,
    WebNavbar,
    WebRadioButton,
    WebToggle,
    uniroomieTokens,
};

export const webDesignSystem = {
    Button: WebButton,
    Card: WebCard,
    Checkbox: WebCheckbox,
    Dropdown: WebDropdown,
    Input: WebInput,
    Navbar: WebNavbar,
    RadioButton: WebRadioButton,
    Toggle: WebToggle,
    tokens: uniroomieTokens,
} as const;

export type WebButtonProps = import('react').ComponentProps<typeof WebButton>;
export type WebCardProps = import('react').ComponentProps<typeof WebCard>;
export type WebCheckboxProps = import('react').ComponentProps<typeof WebCheckbox>;
export type WebDropdownProps = import('react').ComponentProps<typeof WebDropdown>;
export type WebInputProps = import('react').ComponentProps<typeof WebInput>;
export type WebNavbarProps = import('react').ComponentProps<typeof WebNavbar>;
export type WebRadioButtonProps = import('react').ComponentProps<typeof WebRadioButton>;
export type WebToggleProps = import('react').ComponentProps<typeof WebToggle>;
