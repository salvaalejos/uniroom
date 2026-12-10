import { palette } from '../theme/palette';
import React, { useState, useEffect, useRef } from 'react';
import {
    StyleSheet,
    Text,
    View,
    TextInput,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
    Alert,
    ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useForm, useWatch } from 'react-hook-form';
import type { FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTheme } from '../context/ThemeContext';
import { API_BASE_URL } from '../config';
import { verifyEmailSchema, type VerifyEmailFormValues } from '../forms/schemas/verifyEmail';

const OTP_LENGTH = 6;
const RESEND_COOLDOWN = 60;

export default function VerificarEmailScreen({ navigation, route }: any) {
    const [email] = useState((route.params?.email || '').trim().toLowerCase());
    const [password, setPassword] = useState(route.params?.password || '');

    const [isLoading, setIsLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [countdown, setCountdown] = useState(0);
    const [resending, setResending] = useState(false);
    const { colors, isDark } = useTheme();

    const {
        control,
        handleSubmit,
        setValue,
        setError,
        clearErrors,
        formState: { errors },
    } = useForm<VerifyEmailFormValues>({
        resolver: zodResolver(verifyEmailSchema),
        mode: 'onSubmit',
        defaultValues: { otp: '' },
    });

    const otp = useWatch({ control, name: 'otp' });

    const inputRefs = useRef<(TextInput | null)[]>([]);

    useEffect(() => {
        if (countdown > 0) {
            const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
            return () => clearTimeout(timer);
        }
    }, [countdown]);

    useEffect(() => {
        if (otp.length === OTP_LENGTH) {
            verifyCodeAndLogin();
        }
    }, [otp]);

    const getUserId = (payload: any) => {
        if (!payload || typeof payload !== 'object') return '';
        return payload.id_usuario ?? payload.usuario?.id_usuario ?? payload.user?.id_usuario ?? '';
    };

    const getUserName = (payload: any) => {
        if (!payload || typeof payload !== 'object') return '';
        return payload.nombre ?? payload.name ?? payload.usuario?.nombre ?? payload.user?.nombre ?? payload.user?.name ?? '';
    };

    const getUserRole = (payload: any) => {
        if (!payload || typeof payload !== 'object') return '';
        return payload.rol ?? payload.role ?? payload.usuario?.rol ?? payload.user?.rol ?? payload.user?.role ?? '';
    };

    const onSubmit = async (values: VerifyEmailFormValues) => {
        setIsLoading(true);
        setErrorMessage('');

        try {
            const verifyResponse = await fetch(`${API_BASE_URL}/auth/verify-otp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, codigo: values.otp })
            });

            const verifyPayload = await verifyResponse.json().catch(() => ({}));

            if (!verifyResponse.ok) {
                const apiError = verifyPayload?.error ?? 'Código inválido o expirado';
                throw new Error(apiError);
            }

            let userId = getUserId(verifyPayload);
            let token = verifyPayload.token;
            let userName = getUserName(verifyPayload);
            let userRole = getUserRole(verifyPayload);

            if ((!userId || !token) && password) {
                const loginResponse = await fetch(`${API_BASE_URL}/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password })
                });

                const loginPayload = await loginResponse.json().catch(() => ({}));

                if (!loginResponse.ok) {
                    throw new Error('Correo verificado. Por favor, ve a la pantalla de Iniciar Sesión.');
                }

                userId = getUserId(loginPayload);
                token = loginPayload.token;
                userName = getUserName(loginPayload);
                userRole = getUserRole(loginPayload);
            }

            if (!userId || !token) {
                throw new Error('Error al obtener los datos de acceso.');
            }

            await AsyncStorage.setItem('token', token);
            await AsyncStorage.setItem('userId', String(userId));
            if (userName) await AsyncStorage.setItem('userName', String(userName));
            if (userRole) await AsyncStorage.setItem('userRole', String(userRole));
            await AsyncStorage.removeItem('pendingAuth');

            setPassword('');

            navigation.replace('Navigator', { userId, token });

        } catch (error: any) {
            const message = error?.message ?? 'Error en la verificación';
            setError('otp', { type: 'server', message });
            setErrorMessage(message);
            setValue('otp', '');
            inputRefs.current[0]?.focus();
        } finally {
            setIsLoading(false);
        }
    };

    const onInvalid = (formErrors: FieldErrors<VerifyEmailFormValues>) => {
        if (formErrors.otp) {
            setErrorMessage(formErrors.otp.message ?? 'Ingresa los 6 dígitos del código enviado a tu correo.');
            inputRefs.current[0]?.focus();
        }
    };

    const verifyCodeAndLogin = handleSubmit(onSubmit, onInvalid);

    const handleResend = async () => {
        if (countdown > 0 || resending) return;

        setResending(true);
        setErrorMessage('');

        try {
            const response = await fetch(`${API_BASE_URL}/auth/resend-otp`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email })
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(data?.error ?? 'Error al reenviar el código');
            }

            setCountdown(RESEND_COOLDOWN);
            Alert.alert('Código enviado', `Hemos enviado un nuevo código de 6 dígitos a ${email}. Revisa tu bandeja de entrada o spam.`);

        } catch (error: any) {
            setErrorMessage(error?.message ?? 'Error al reenviar el código');
        } finally {
            setResending(false);
        }
    };

    const handleChangeText = (text: string, index: number) => {
        const cleanText = text.replace(/[^0-9]/g, '');
        if (errorMessage) setErrorMessage('');
        clearErrors('otp');

        if (cleanText.length > 0) {
            const newOtp = otp + cleanText;
            setValue('otp', newOtp.slice(0, OTP_LENGTH), { shouldValidate: false });

            if (index < OTP_LENGTH - 1 && newOtp.length < OTP_LENGTH) {
                inputRefs.current[index + 1]?.focus();
            }
        }
    };

    const handleBackspace = (index: number) => {
        if (otp.length > 0 && index >= 0) {
            setValue('otp', otp.slice(0, -1), { shouldValidate: false });
            if (index > 0) {
                inputRefs.current[index - 1]?.focus();
            }
        }
    };

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'android' ? 'padding' : 'height'}
            style={[styles.container, { backgroundColor: colors.background }]}
        >
            <View style={[styles.content, { backgroundColor: colors.background }]}>
                <View style={styles.header}>
                    <View style={[styles.iconContainer, { backgroundColor: isDark ? colors.cardBackground : palette.infoSoft }]}>
                        <Ionicons name="mail-unread" size={48} color={colors.accent} />
                    </View>
                    <Text style={[styles.title, { color: colors.textPrimary }]}>Verifica tu correo</Text>
                    <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                        Ingresa el código de 6 dígitos que enviamos a{' '}
                        <Text style={[styles.emailText, { color: colors.accent }]}>{email}</Text>
                    </Text>
                </View>

                <View style={styles.otpContainer}>
                    {Array.from({ length: OTP_LENGTH }).map((_, index) => (
                        <TextInput
                            key={index}
                            ref={(ref) => { inputRefs.current[index] = ref; }}
                            style={[
                                styles.otpInput,
                                { backgroundColor: colors.cardBackground, borderColor: colors.border, color: colors.textPrimary },
                                otp[index] && [styles.otpInputFilled, { borderColor: colors.accent, backgroundColor: isDark ? colors.backgroundSecondary : palette.infoSoft }],
                                errorMessage && [styles.otpInputError, { borderColor: colors.error, backgroundColor: colors.errorBackground }],
                            ]}
                            keyboardType="number-pad"
                            maxLength={2}
                            value={otp[index] || ''}
                            onChangeText={(text) => handleChangeText(text, index)}
                            onKeyPress={({ nativeEvent }) => {
                                if (nativeEvent.key === 'Backspace' && !otp[index]) {
                                    handleBackspace(index);
                                }
                            }}
                            onFocus={() => {
                                if (otp.length < index) {
                                    inputRefs.current[otp.length]?.focus();
                                }
                            }}
                            editable={!isLoading}
                            selectTextOnFocus
                            accessibilityLabel={`Dígito ${index + 1} del código de verificación`}
                            accessibilityState={{ disabled: isLoading }}
                        />
                    ))}
                </View>

                {errorMessage ? (
                    <View style={[styles.errorContainer, { backgroundColor: colors.errorBackground, borderColor: colors.error }]} accessibilityLiveRegion="assertive">
                        <Ionicons name="alert-circle" size={20} color={colors.error} accessible={false} />
                        <Text style={[styles.errorText, { color: colors.error }]}>{errorMessage}</Text>
                    </View>
                ) : null}

                <TouchableOpacity
                    style={[
                        styles.verifyButton,
                        { backgroundColor: colors.buttonMain },
                        (isLoading || otp.length !== OTP_LENGTH) && styles.verifyButtonDisabled,
                    ]}
                    onPress={verifyCodeAndLogin}
                    disabled={isLoading || otp.length !== OTP_LENGTH}
                    accessibilityRole="button"
                    accessibilityLabel="Verificar código"
                    accessibilityState={{ disabled: isLoading || otp.length !== OTP_LENGTH, busy: isLoading }}
                >
                    {isLoading ? (
                        <ActivityIndicator color={colors.buttonText} />
                    ) : (
                        <Text style={[styles.verifyButtonText, { color: colors.buttonText }]}>Verificar código</Text>
                    )}
                </TouchableOpacity>

                <View style={styles.resendContainer}>
                    {countdown > 0 ? (
                        <Text style={[styles.resendText, { color: colors.textSecondary }]}>
                            Esperar {formatTime(countdown)} para reenviar
                        </Text>
                    ) : (
                        <TouchableOpacity onPress={handleResend} disabled={resending} accessibilityRole="button" accessibilityLabel="Reenviar código" accessibilityState={{ disabled: resending, busy: resending }}>
                            {resending ? (
                                <ActivityIndicator size="small" color={colors.accent} />
                            ) : (
                                <Text style={[styles.resendLink, { color: colors.accent }]}>Reenviar código</Text>
                            )}
                        </TouchableOpacity>
                    )}
                </View>

                <TouchableOpacity
                    style={styles.backButton}
                    onPress={() => navigation.goBack()}
                    accessibilityRole="button"
                    accessibilityLabel="Volver"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                    <Ionicons name="arrow-back" size={20} color={colors.textSecondary} accessible={false} />
                    <Text style={[styles.backLink, { color: colors.textSecondary }]}>Volver</Text>
                </TouchableOpacity>
            </View>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: palette.gray100,
    },
    content: {
        flex: 1,
        justifyContent: 'center',
        padding: 24,
    },
    header: {
        alignItems: 'center',
        marginBottom: 40,
    },
    iconContainer: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: palette.infoSoft,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
    },
    title: {
        fontSize: 28,
        fontWeight: 'bold',
        color: palette.gray900,
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 16,
        color: palette.gray600,
        textAlign: 'center',
        lineHeight: 24,
    },
    emailText: {
        color: palette.brandOrange,
        fontWeight: '600',
    },
    otpContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginBottom: 32,
    },
    otpInput: {
        width: 45,
        height: 55,
        backgroundColor: palette.white,
        borderRadius: 12,
        borderWidth: 2,
        borderColor: palette.gray200,
        textAlign: 'center',
        fontSize: 22,
        fontWeight: 'bold',
        color: palette.gray900,
        marginHorizontal: 4,
    },
    otpInputFilled: {
        borderColor: palette.brandOrange,
        backgroundColor: palette.infoSoft,
    },
    otpInputError: {
        borderColor: palette.error,
        backgroundColor: palette.errorSoft,
    },
    errorContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: palette.errorSoft,
        padding: 14,
        borderRadius: 12,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: palette.errorSoftStrong,
    },
    errorText: {
        color: palette.error,
        marginLeft: 8,
        fontSize: 14,
        flex: 1,
    },
    verifyButton: {
        backgroundColor: palette.brandOrange,
        padding: 16,
        borderRadius: 12,
        alignItems: 'center',
    },
    verifyButtonDisabled: {
        backgroundColor: palette.gray400,
    },
    verifyButtonText: {
        color: palette.white,
        fontSize: 18,
        fontWeight: 'bold',
    },
    resendContainer: {
        alignItems: 'center',
        marginTop: 24,
    },
    resendText: {
        color: palette.gray400,
        fontSize: 14,
    },
    resendLink: {
        color: palette.brandOrange,
        fontSize: 16,
        fontWeight: '600',
    },
    backButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 32,
    },
    backLink: {
        color: palette.brandOrange,
        fontSize: 16,
        marginLeft: 8,
    },
});
