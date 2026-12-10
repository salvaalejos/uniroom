import { palette } from '../theme/palette';
import React, { useRef, useState } from 'react';
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Controller, useForm } from 'react-hook-form';
import type { FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTheme } from '../context/ThemeContext';
import ThemeToggleButton from '../components/ThemeToggleButton';
import { API_BASE_URL } from '../config';
import { forgotPasswordSchema, type ForgotPasswordFormValues } from '../forms/schemas/forgotPassword';

export default function ForgotPasswordScreen({ navigation }: any) {
    const [isLoading, setIsLoading] = useState(false);
    const [isFocused, setIsFocused] = useState(false);
    const emailInputRef = useRef<TextInput>(null);

    const { colors, isDark } = useTheme();

    const {
        control,
        handleSubmit,
        setError,
        formState: { errors },
    } = useForm<ForgotPasswordFormValues>({
        resolver: zodResolver(forgotPasswordSchema),
        mode: 'onBlur',
        defaultValues: { email: '' },
    });

    const onSubmit = async (values: ForgotPasswordFormValues) => {
        const cleanEmail = values.email.trim().toLowerCase();
        setIsLoading(true);

        try {
            const response = await fetch(`${API_BASE_URL}/auth/forgot-password-otp`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email: cleanEmail })
            });

            const payload = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(payload?.error ?? 'Error al enviar el código de recuperación.');
            }

            navigation.navigate('ResetPassword', { email: cleanEmail });
        } catch (error: any) {
            setError('email', {
                type: 'server',
                message: error?.message ?? 'Ocurrió un error de conexión.',
            });
        } finally {
            setIsLoading(false);
        }
    };

    const onInvalid = (formErrors: FieldErrors<ForgotPasswordFormValues>) => {
        if (formErrors.email) {
            emailInputRef.current?.focus();
        }
    };

    const handleSendCode = handleSubmit(onSubmit, onInvalid);

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'android' ? 'padding' : 'height'}
            style={[styles.container, { backgroundColor: colors.background }]}
        >
            <View style={styles.content}>
                <View style={styles.header}>
                    <View style={[styles.iconContainer, { backgroundColor: isDark ? colors.cardBackground : palette.infoSoft }]}>
                        <Ionicons name="key-outline" size={48} color={colors.accent} accessible={false} />
                    </View>
                    <Text style={[styles.title, { color: colors.textPrimary }]}>Recuperar contraseña</Text>
                    <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                        Ingresa el correo electrónico asociado a tu cuenta para enviarte un código de 6 dígitos.
                    </Text>
                </View>

                <View style={styles.fieldWrapper}>
                    <View style={[
                        styles.inputContainer,
                        {
                            backgroundColor: colors.cardBackground,
                            borderColor: errors.email
                                ? colors.error
                                : isFocused
                                ? colors.buttonMain
                                : colors.border,
                            borderWidth: errors.email || isFocused ? 1.5 : 1,
                        }
                    ]}>
                        <Controller
                            control={control}
                            name="email"
                            render={({ field: { onChange, onBlur, value } }) => (
                                <TextInput
                                    ref={emailInputRef}
                                    style={[styles.inputField, { color: colors.textPrimary }]}
                                    placeholder="Correo electrónico"
                                    placeholderTextColor={colors.textSecondary}
                                    keyboardType="email-address"
                                    autoCapitalize="none"
                                    autoCorrect={false}
                                    maxLength={254}
                                    value={value}
                                    onChangeText={onChange}
                                    onFocus={() => setIsFocused(true)}
                                    onBlur={() => {
                                        setIsFocused(false);
                                        onBlur();
                                    }}
                                    editable={!isLoading}
                                    accessibilityLabel="Correo electrónico"
                                    accessibilityState={{ disabled: isLoading }}
                                />
                            )}
                        />
                        {errors.email ? (
                            <View style={styles.iconRight}>
                                <Ionicons name="alert-circle" size={20} color={colors.error} accessible={false} />
                            </View>
                        ) : null}
                    </View>
                    {errors.email?.message ? (
                        <View style={styles.fieldErrorRow} accessibilityLiveRegion="polite">
                            <Ionicons name="information-circle-outline" size={15} color={colors.error} accessible={false} />
                            <Text style={[styles.fieldErrorText, { color: colors.error }]}>{errors.email.message}</Text>
                        </View>
                    ) : null}
                </View>

                <TouchableOpacity
                    style={[styles.sendButton, { backgroundColor: colors.buttonMain }, isLoading && styles.sendButtonDisabled]}
                    onPress={handleSendCode}
                    disabled={isLoading}
                    accessibilityRole="button"
                    accessibilityLabel="Enviar código de recuperación"
                    accessibilityState={{ disabled: isLoading, busy: isLoading }}
                >
                    {isLoading ? (
                        <ActivityIndicator color={colors.buttonText} />
                    ) : (
                        <Text style={[styles.sendButtonText, { color: colors.buttonText }]}>Enviar código</Text>
                    )}
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.backButton}
                    onPress={() => navigation.goBack()}
                    accessibilityRole="button"
                    accessibilityLabel="Volver al inicio de sesión"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                    <Ionicons name="arrow-back" size={20} color={colors.textSecondary} accessible={false} />
                    <Text style={[styles.backLink, { color: colors.textSecondary }]}>Volver al inicio de sesión</Text>
                </TouchableOpacity>
            </View>
            <View style={styles.bottomRightButtonContainer}>
                <ThemeToggleButton />
            </View>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    bottomRightButtonContainer: {
        position: 'absolute',
        bottom: 40,
        right: 24,
        zIndex: 10,
    },
    content: {
        flex: 1,
        justifyContent: 'center',
        padding: 24,
    },
    header: {
        alignItems: 'center',
        marginBottom: 36,
    },
    iconContainer: {
        width: 80,
        height: 80,
        borderRadius: 40,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
    },
    title: {
        fontSize: 28,
        fontWeight: 'bold',
        marginBottom: 8,
        textAlign: 'center',
    },
    subtitle: {
        fontSize: 16,
        textAlign: 'center',
        lineHeight: 24,
    },
    fieldWrapper: {
        marginBottom: 16,
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 12,
        borderWidth: 1,
        minHeight: 48,
    },
    inputField: {
        flex: 1,
        padding: 16,
        fontSize: 16,
        minHeight: 48,
    },
    iconRight: {
        paddingHorizontal: 14,
    },
    fieldErrorRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 6,
        paddingHorizontal: 4,
    },
    fieldErrorText: {
        fontSize: 13,
        marginLeft: 5,
        flex: 1,
    },
    sendButton: {
        padding: 16,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 8,
        minHeight: 48,
    },
    sendButtonDisabled: {
        opacity: 0.7,
    },
    sendButtonText: {
        fontSize: 18,
        fontWeight: 'bold',
    },
    backButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 32,
        minHeight: 48,
    },
    backLink: {
        fontSize: 16,
        marginLeft: 8,
    },
});
