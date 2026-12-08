import { palette } from '../theme/palette';
import React, { useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    Image,
    ScrollView
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSequence,
    withTiming,
    withSpring,
} from 'react-native-reanimated';
import { useTheme } from '../context/ThemeContext';
import ThemeToggleButton from '../components/ThemeToggleButton';
import { API_BASE_URL } from '../config';
import { useMutation } from '@tanstack/react-query';
import { validarEmailCliente } from '../utils/validation';
import { useMotionConfig } from '../hooks/useMotionConfig';
import { FadeInView } from '../components/motion/FadeInView';
import { AnimatedPressable } from '../components/motion/AnimatedPressable';

type AuthenticatedUser = {
    name: string;
    role: string;
};

const getUserId = (payload: any) => {
    if (!payload || typeof payload !== 'object') return '';
    return payload.id_usuario ?? payload.usuario?.id_usuario ?? payload.user?.id_usuario ?? '';
};

const getUserName = (payload: any) => {
    if (!payload || typeof payload !== 'object') {
        return '';
    }
    return payload.nombre ?? payload.name ?? payload.usuario?.nombre ?? payload.user?.nombre ?? payload.user?.name ?? '';
};

const getUserRole = (payload: any) => {
    if (!payload || typeof payload !== 'object') {
        return '';
    }
    return payload.rol ?? payload.role ?? payload.usuario?.rol ?? payload.user?.rol ?? payload.user?.role ?? '';
};

export default function LoginScreen({ navigation }: any) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
    const [authenticatedUser, setAuthenticatedUser] = useState<AuthenticatedUser | null>(null);
    const [isEmailFocused, setIsEmailFocused] = useState(false);
    const [isPasswordFocused, setIsPasswordFocused] = useState(false);
    const [failedAttempts, setFailedAttempts] = useState(0);
    const [lockoutSeconds, setLockoutSeconds] = useState(0);

    const { colors, isDark } = useTheme();
    const { reduceMotion, springSnappy } = useMotionConfig();

    const shakeOffset = useSharedValue(0);
    const emailFocusScale = useSharedValue(1);
    const passwordFocusScale = useSharedValue(1);

    const triggerErrorShake = () => {
        if (reduceMotion) return;
        shakeOffset.value = withSequence(
            withTiming(-8, { duration: 50 }),
            withTiming(8, { duration: 50 }),
            withTiming(-6, { duration: 50 }),
            withTiming(6, { duration: 50 }),
            withTiming(0, { duration: 50 })
        );
    };

    useEffect(() => {
        if (reduceMotion) {
            emailFocusScale.value = 1;
            passwordFocusScale.value = 1;
            return;
        }
        emailFocusScale.value = withSpring(isEmailFocused ? 1.012 : 1, springSnappy);
        passwordFocusScale.value = withSpring(isPasswordFocused ? 1.012 : 1, springSnappy);
    }, [isEmailFocused, isPasswordFocused, reduceMotion, springSnappy]);

    const formShakeStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: reduceMotion ? 0 : shakeOffset.value }],
    }));

    const emailContainerAnimStyle = useAnimatedStyle(() => ({
        transform: [{ scale: reduceMotion ? 1 : emailFocusScale.value }],
    }));

    const passwordContainerAnimStyle = useAnimatedStyle(() => ({
        transform: [{ scale: reduceMotion ? 1 : passwordFocusScale.value }],
    }));

    const loginEndpoint = useMemo(() => `${API_BASE_URL}/auth/login`, []);

    useEffect(() => {
        if (lockoutSeconds <= 0) return;

        const timer = setInterval(() => {
            setLockoutSeconds(prev => {
                if (prev <= 1) {
                    setFailedAttempts(0);
                    setErrorMessage('');
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(timer);
    }, [lockoutSeconds]);

    useEffect(() => {
        const checkSession = async () => {
            const token = await AsyncStorage.getItem('token');
            const userId = await AsyncStorage.getItem('userId');
            if (token && userId) {
                console.log("[LoginScreen] Sesión previa detectada, navegando...");
                navigation.replace("Navigator", { userId, token });
            }
        };
        checkSession();
    }, []);

    const validateFields = (): boolean => {
        const errors: { email?: string; password?: string } = {};
        const emailErr = validarEmailCliente(email);
        if (emailErr) {
            errors.email = emailErr;
        }

        if (!password) {
            errors.password = 'Ingresa tu contraseña';
        }

        setFieldErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const loginMutation = useMutation({
        mutationFn: async () => {
            const cleanEmail = email.trim().toLowerCase();
            console.log("[Login] Intentando login en:", loginEndpoint);
            const response = await fetch(loginEndpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email: cleanEmail, password })
            });

            console.log("[Login] Respuesta recibida con status:", response.status);
            const payload = await response.json().catch(() => ({}));

            if (payload?.needsVerification) {
                return { needsVerification: true, email: cleanEmail };
            }

            if (!response.ok) {
                console.log("[Login] Error en respuesta:", payload);
                const apiError = payload?.error ?? payload?.message ?? 'Credenciales incorrectas o problema para iniciar sesión.';
                const err: any = new Error(apiError);
                err.field = payload?.field;
                err.status = response.status;
                err.retryAfterSeconds = payload?.retryAfterSeconds;
                err.locked = payload?.locked;
                throw err;
            }

            const name = getUserName(payload);
            const role = getUserRole(payload);
            const userId = getUserId(payload);
            const token = payload.token;

            if (!name || !role || !userId || !token) {
                throw new Error('El backend no devolvió nombre, rol o token del usuario.');
            }

            await AsyncStorage.setItem('token', token);
            await AsyncStorage.setItem('userId', String(userId));
            await AsyncStorage.setItem('userName', `${name}`);
            await AsyncStorage.setItem('userRole', String(role));

            return { needsVerification: false, name, role, userId, token };
        },
        onSuccess: (data: any) => {
            setFailedAttempts(0);
            setLockoutSeconds(0);
            if (data?.needsVerification) {
                navigation.navigate('VerificarEmail', {
                    email: data.email,
                    fromLogin: true,
                    password: password
                });
                return;
            }
            navigation.replace("Navigator", { userId: data.userId, token: data.token });
            setAuthenticatedUser({ name: data.name, role: data.role });
        },
        onError: (error: any) => {
            console.error("[Login] Error capturado:", error);
            const errorData = error?.message || '';
            const field = error?.field;

            if (errorData.includes('needsVerification') || errorData.includes('verificar')) {
                navigation.navigate('VerificarEmail', { 
                    email: email.trim().toLowerCase(),
                    fromLogin: true,
                    password: password
                });
                return;
            }

            if (error?.status === 429 || error?.locked) {
                const waitSecs = error?.retryAfterSeconds || 15;
                setLockoutSeconds(waitSecs);
                setFieldErrors({});
                setAuthenticatedUser(null);
                return;
            }

            const nextAttempts = failedAttempts + 1;
            setFailedAttempts(nextAttempts);

            if (nextAttempts >= 5) {
                setLockoutSeconds(15);
                setFieldErrors({});
                setAuthenticatedUser(null);
                return;
            }

            if (field === 'email') {
                setFieldErrors(prev => ({ ...prev, email: errorData }));
            } else if (field === 'password') {
                setFieldErrors(prev => ({ ...prev, password: 'Contraseña incorrecta' }));
            } else if (field === 'credentials') {
                setFieldErrors({
                    email: 'Correo o contraseña incorrectos',
                    password: 'Contraseña incorrecta'
                });
            }

            setAuthenticatedUser(null);
            setErrorMessage(errorData || 'Ocurrió un error de conexión.');
            triggerErrorShake();
        }
    });

    const handleLogin = () => {
        if (lockoutSeconds > 0) return;
        setErrorMessage('');
        if (!validateFields()) {
            triggerErrorShake();
            return;
        }
        loginMutation.mutate();
    };

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={[styles.container, { backgroundColor: colors.background }]}
        >
            <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between' }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                <Animated.View style={[styles.formContainer, formShakeStyle]}>
                    <FadeInView delay={20} translateY={14} scaleFrom={0.96} style={styles.headerContainer}>
                        <Image 
                            source={isDark ? require('../../assets/dark-theme-logo.png') : require('../../assets/light-theme-logo.png')}
                            style={styles.logo}
                            resizeMode="contain"
                            accessibilityLabel="Logo de UniRoomie"
                        />
                        <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">UniRoomie</Text>
                        <Text style={[styles.slogan, { color: colors.textSecondary }]}>Sin preocuparse de donde vivir</Text>
                    </FadeInView>

                    {/* Campo Correo Electrónico */}
                    <FadeInView delay={80} translateY={12} style={styles.fieldWrapper}>
                        <Animated.View style={[
                            styles.inputContainer,
                            {
                                backgroundColor: colors.cardBackground,
                                borderColor: fieldErrors.email
                                    ? colors.error
                                    : isEmailFocused
                                    ? colors.buttonMain
                                    : colors.border,
                                borderWidth: fieldErrors.email || isEmailFocused ? 2 : 1,
                                shadowColor: isEmailFocused ? colors.buttonMain : 'transparent',
                                shadowOpacity: isEmailFocused ? 0.14 : 0,
                                shadowRadius: 8,
                                shadowOffset: { width: 0, height: 2 },
                            },
                            emailContainerAnimStyle,
                        ]}>
                            <TextInput
                                style={[styles.inputField, { color: colors.textPrimary }]}
                                placeholder="Correo electrónico"
                                accessibilityLabel="Correo electrónico"
                                placeholderTextColor={colors.textSecondary}
                                keyboardType="email-address"
                                autoCapitalize="none"
                                autoCorrect={false}
                                maxLength={254}
                                value={email}
                                onChangeText={(text) => {
                                    setEmail(text);
                                    if (fieldErrors.email) {
                                        setFieldErrors(prev => ({ ...prev, email: undefined }));
                                    }
                                    if (errorMessage) setErrorMessage('');
                                }}
                                editable={!loginMutation.isPending && lockoutSeconds === 0}
                                onFocus={() => setIsEmailFocused(true)}
                                onBlur={() => {
                                    setIsEmailFocused(false);
                                    if (email.trim()) {
                                        const err = validarEmailCliente(email);
                                        if (err) setFieldErrors(prev => ({ ...prev, email: err }));
                                    }
                                }}
                            />
                            {fieldErrors.email && (
                                <View style={styles.eyeIconContainer}>
                                    <Ionicons name="alert-circle" size={20} color={colors.error} />
                                </View>
                            )}
                        </Animated.View>
                        {fieldErrors.email ? (
                            <FadeInView duration={160} translateY={4} style={styles.fieldErrorRow} accessibilityLiveRegion="polite">
                                <Ionicons name="information-circle-outline" size={15} color={colors.error} />
                                <Text style={[styles.fieldErrorText, { color: colors.error }]}>{fieldErrors.email}</Text>
                            </FadeInView>
                        ) : null}
                    </FadeInView>

                    {/* Campo Contraseña */}
                    <FadeInView delay={130} translateY={12} style={styles.fieldWrapper}>
                        <Animated.View style={[
                            styles.inputContainer, 
                            { 
                                backgroundColor: colors.cardBackground, 
                                borderColor: fieldErrors.password
                                    ? colors.error
                                    : isPasswordFocused
                                    ? colors.buttonMain
                                    : colors.border,
                                borderWidth: fieldErrors.password || isPasswordFocused ? 2 : 1,
                                shadowColor: isPasswordFocused ? colors.buttonMain : 'transparent',
                                shadowOpacity: isPasswordFocused ? 0.14 : 0,
                                shadowRadius: 8,
                                shadowOffset: { width: 0, height: 2 },
                            },
                            passwordContainerAnimStyle,
                        ]}>
                            <TextInput
                                style={[styles.inputField, { color: colors.textPrimary }]}
                                placeholderTextColor={colors.textSecondary}
                                placeholder="Contraseña"
                                accessibilityLabel="Contraseña"
                                secureTextEntry={!showPassword}
                                maxLength={128}
                                value={password}
                                onChangeText={(text) => {
                                    setPassword(text);
                                    if (fieldErrors.password) {
                                        setFieldErrors(prev => ({ ...prev, password: undefined }));
                                    }
                                    if (errorMessage) setErrorMessage('');
                                }}
                                editable={!loginMutation.isPending && lockoutSeconds === 0}
                                onFocus={() => setIsPasswordFocused(true)}
                                onBlur={() => {
                                    setIsPasswordFocused(false);
                                }}
                            />
                            <TouchableOpacity
                                onPress={() => setShowPassword(!showPassword)}
                                style={styles.eyeIconContainer}
                                accessibilityRole="button"
                                accessibilityLabel={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                            >
                                <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={22} color={fieldErrors.password ? colors.error : colors.textSecondary} />
                            </TouchableOpacity>
                        </Animated.View>
                        {fieldErrors.password ? (
                            <FadeInView duration={160} translateY={4} style={styles.fieldErrorRow} accessibilityLiveRegion="polite">
                                <Ionicons name="information-circle-outline" size={15} color={colors.error} />
                                <Text style={[styles.fieldErrorText, { color: colors.error }]}>{fieldErrors.password}</Text>
                            </FadeInView>
                        ) : null}
                    </FadeInView>

                    <FadeInView delay={180} translateY={12}>
                        <AnimatedPressable
                            style={[
                                styles.loginButton,
                                { backgroundColor: lockoutSeconds > 0 ? colors.textSecondary : colors.buttonMain }
                            ]}
                            onPress={handleLogin}
                            disabled={loginMutation.isPending || lockoutSeconds > 0}
                            accessibilityLabel="Iniciar sesión"
                        >
                            {loginMutation.isPending ? (
                                <ActivityIndicator color={colors.buttonText} />
                            ) : lockoutSeconds > 0 ? (
                                <Text style={[styles.loginButtonText, { color: colors.buttonText }]}>
                                    Bloqueado ({lockoutSeconds}s)
                                </Text>
                            ) : (
                                <Text style={[styles.loginButtonText, { color: colors.buttonText }]}>Iniciar sesión</Text>
                            )}
                        </AnimatedPressable>
                    </FadeInView>

                    {lockoutSeconds > 0 ? (
                        <FadeInView duration={180} translateY={6} style={[styles.errorContainer, { backgroundColor: colors.errorBackground, borderColor: colors.error }]} accessibilityLiveRegion="assertive">
                            <Ionicons name="lock-closed" size={20} color={colors.error} />
                            <Text style={[styles.errorTextUI, { color: colors.error }]}>
                                Demasiados intentos fallidos. Espera {lockoutSeconds} segundos para volver a intentar.
                            </Text>
                        </FadeInView>
                    ) : errorMessage ? (
                        <FadeInView duration={180} translateY={6} style={[styles.errorContainer, { backgroundColor: colors.errorBackground, borderColor: colors.error }]} accessibilityLiveRegion="assertive">
                            <Ionicons name="alert-circle" size={20} color={colors.error} />
                            <Text style={[styles.errorTextUI, { color: colors.error }]}>{errorMessage}</Text>
                        </FadeInView>
                    ) : null}

                    <FadeInView delay={220} translateY={8}>
                        <TouchableOpacity onPress={() => navigation.navigate('ForgotPassword')} accessibilityRole="button">
                            <Text style={[styles.forgotPasswordText, { color: colors.buttonMain }]}>¿Olvidaste tu contraseña?</Text>
                        </TouchableOpacity>
                    </FadeInView>
                </Animated.View>
                <FadeInView delay={260} translateY={8} style={styles.footerContainer}>
                    <Text style={[styles.footerText, { color: colors.textSecondary }]}>¿Eres nuevo aquí? </Text>
                    <TouchableOpacity onPress={() => navigation.navigate('Register')} accessibilityRole="button">
                        <Text style={[styles.registerText, { color: colors.buttonMain }]}>Regístrate</Text>
                    </TouchableOpacity>
                </FadeInView>
            </ScrollView>
            <View style={styles.bottomRightButtonContainer}>
                <ThemeToggleButton />
            </View>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'space-between',
        padding: 24,
    },
    bottomRightButtonContainer: {
        position: 'absolute',
        bottom: 40,
        right: 24,
        zIndex: 10,
    },
    headerContainer: {
        alignItems: 'center',
        marginBottom: 35,
    },
    logo: {
        width: 120,
        height: 120,
        marginBottom: 10,
    },
    title: {
        fontSize: 42,
        fontWeight: 'bold',
        color: palette.brandNavy,
        marginBottom: 8,
        textAlign: 'center',
    },
    slogan: {
        fontSize: 16,
        color: palette.gray500,
        textAlign: 'center',
    },
    formContainer: {
        flex: 1,
        justifyContent: 'center',
    },
    fieldWrapper: {
        marginBottom: 16,
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: palette.white,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: palette.gray300,
    },
    inputField: {
        flex: 1,
        padding: 16,
        fontSize: 16,
        color: palette.black
    },
    eyeIconContainer: {
        paddingHorizontal: 16,
        paddingVertical: 14,
        justifyContent: 'center',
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
    loginButton: {
        backgroundColor: palette.brandOrange,
        padding: 16,
        borderRadius: 12,
        alignItems: 'center',
        marginTop: 8,
    },
    loginButtonText: {
        color: palette.white,
        fontSize: 18,
        fontWeight: 'bold',
    },
    errorContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: palette.errorSoft,
        padding: 14,
        borderRadius: 12,
        marginTop: 16,
        borderWidth: 1,
        borderColor: palette.errorSoftStrong,
    },
    errorTextUI: {
        color: palette.error,
        marginLeft: 8,
        fontSize: 15,
        flex: 1,
    },
    forgotPasswordText: {
        color: palette.brandOrange,
        textAlign: 'center',
        marginTop: 20,
        fontSize: 14,
    },
    footerContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginBottom: 40,
        padding: 10,
    },
    footerText: {
        color: palette.gray500,
        fontSize: 15,
    },
    registerText: {
        color: palette.brandOrange,
        fontSize: 15,
        fontWeight: 'bold',
    },
});
