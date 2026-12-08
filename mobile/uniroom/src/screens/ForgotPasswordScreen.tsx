import { palette } from '../theme/palette';
import React, { useState } from 'react';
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
import { useTheme } from '../context/ThemeContext';
import ThemeToggleButton from '../components/ThemeToggleButton';
import { API_BASE_URL } from '../config';
import { validarEmailCliente } from '../utils/validation';

export default function ForgotPasswordScreen({ navigation }: any) {
    const [email, setEmail] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [emailError, setEmailError] = useState('');
    const [isFocused, setIsFocused] = useState(false);

    const { colors, isDark } = useTheme();

    const handleSendCode = async () => {
        const err = validarEmailCliente(email);
        if (err) {
            setEmailError(err);
            return;
        }

        const cleanEmail = email.trim().toLowerCase();
        setIsLoading(true);
        setEmailError('');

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
            setEmailError(error?.message ?? 'Ocurrió un error de conexión.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'android' ? 'padding' : 'height'}
            style={[styles.container, { backgroundColor: colors.background }]}
        >
            <View style={styles.content}>
                <View style={styles.header}>
                    <View style={[styles.iconContainer, { backgroundColor: isDark ? colors.cardBackground : palette.infoSoft }]}>
                        <Ionicons name="key-outline" size={48} color={colors.accent} />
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
                            borderColor: emailError
                                ? colors.error
                                : isFocused
                                ? colors.buttonMain
                                : colors.border,
                            borderWidth: emailError || isFocused ? 1.5 : 1,
                        }
                    ]}>
                        <TextInput
                            style={[styles.inputField, { color: colors.textPrimary }]}
                            placeholder="Correo electrónico"
                            placeholderTextColor={colors.textSecondary}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            autoCorrect={false}
                            maxLength={254}
                            value={email}
                            onChangeText={(text) => {
                                setEmail(text);
                                if (emailError) setEmailError('');
                            }}
                            onFocus={() => setIsFocused(true)}
                            onBlur={() => {
                                setIsFocused(false);
                                if (email.trim()) {
                                    const err = validarEmailCliente(email);
                                    if (err) setEmailError(err);
                                }
                            }}
                            editable={!isLoading}
                        />
                        {emailError ? (
                            <View style={styles.iconRight}>
                                <Ionicons name="alert-circle" size={20} color={colors.error} />
                            </View>
                        ) : null}
                    </View>
                    {emailError ? (
                        <View style={styles.fieldErrorRow}>
                            <Ionicons name="information-circle-outline" size={15} color={colors.error} />
                            <Text style={[styles.fieldErrorText, { color: colors.error }]}>{emailError}</Text>
                        </View>
                    ) : null}
                </View>

                <TouchableOpacity
                    style={[styles.sendButton, { backgroundColor: colors.buttonMain }]}
                    onPress={handleSendCode}
                    disabled={isLoading}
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
                >
                    <Ionicons name="arrow-back" size={20} color={colors.textSecondary} />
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
    },
    inputField: {
        flex: 1,
        padding: 16,
        fontSize: 16,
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
        marginTop: 8,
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
    },
    backLink: {
        fontSize: 16,
        marginLeft: 8,
    },
});
