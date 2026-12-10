import { palette } from '../theme/palette';
import React, { useMemo, useRef, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import {
    StyleSheet,
    Text,
    View,
    TextInput,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    Image,
    Pressable,
    ActivityIndicator,
    Alert
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { API_BASE_URL } from '../config';
import { useMutation } from '@tanstack/react-query';
import { Controller, useForm, useWatch } from 'react-hook-form';
import type { FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerSchema, type RegisterFormValues } from '../forms/schemas/register';
import { evaluarPassword } from '../utils/validation';

export default function RegisterScreen({ navigation, route }: any) {
    const userToEdit = route.params?.userToEdit;
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [picture, setPicture] = useState(userToEdit?.picture || "");
    const [focusedField, setFocusedField] = useState<string | null>(null);

    const [errorMessage, setErrorMessage] = useState('');

    const fullNameInputRef = useRef<TextInput>(null);
    const emailInputRef = useRef<TextInput>(null);
    const phoneInputRef = useRef<TextInput>(null);
    const passwordInputRef = useRef<TextInput>(null);
    const confirmPasswordInputRef = useRef<TextInput>(null);

    const { colors, isDark } = useTheme();

    const {
        control,
        handleSubmit,
        setError,
        clearErrors,
        setValue,
        getValues,
        formState: { errors },
    } = useForm<RegisterFormValues>({
        resolver: zodResolver(registerSchema),
        mode: 'onBlur',
        defaultValues: {
            fullName: userToEdit?.fullName || '',
            email: userToEdit?.email || '',
            phone: userToEdit?.phone || '',
            password: '',
            confirmPassword: '',
            role: userToEdit?.role || '',
            gender: userToEdit?.gender || '',
        },
    });

    const password = useWatch({ control, name: 'password' });
    const role = useWatch({ control, name: 'role' });
    const gender = useWatch({ control, name: 'gender' });
    const passwordChecks = useMemo(() => evaluarPassword(password), [password]);

    const selectPic = async () => {
        Alert.alert(
            "Foto de perfil",
            "¿De dónde quieres obtener la foto?",
            [
                {
                    text: "Cámara",
                    onPress: async () => {
                        const { status } = await ImagePicker.requestCameraPermissionsAsync();
                        if (status !== 'granted') {
                            Alert.alert("Permiso denegado", "Se necesita acceso a la cámara");
                            return;
                        }
                        let fotito = await ImagePicker.launchCameraAsync({
                            mediaTypes: ['images'],
                            allowsEditing: true,
                            aspect: [4, 4],
                            quality: 0.85
                        });
                        if (!fotito.canceled) {
                            setPicture(fotito.assets[0].uri);
                        }
                    }
                },
                {
                    text: "Galería",
                    onPress: async () => {
                        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
                        if (status !== 'granted') {
                            Alert.alert("Permiso denegado", "Se necesita acceso a la galería");
                            return;
                        }
                        let fotito = await ImagePicker.launchImageLibraryAsync({
                            mediaTypes: ['images'],
                            allowsEditing: true,
                            aspect: [4, 4],
                            quality: 0.85
                        });
                        if (!fotito.canceled) {
                            setPicture(fotito.assets[0].uri);
                        }
                    }
                },
                {
                    text: "Cancelar",
                    style: "cancel"
                }
            ]
        );
    };

    const registerMutation = useMutation({
        mutationFn: async (formData: FormData) => {
            const response = await fetch(`${API_BASE_URL}/auth/register`, {
                method: 'POST',
                body: formData
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                let errorMsg = data?.error ?? data?.message ?? data?.summary;
                if (typeof errorMsg === 'object') errorMsg = JSON.stringify(errorMsg);
                const err: any = new Error(errorMsg ?? 'No se pudo completar el registro');
                err.field = data?.field;
                throw err;
            }

            return data;
        },
        onSuccess: (data) => {
            const values = getValues();
            if (data.pendingVerification === false) {
                Alert.alert("¡Éxito!", "Tu cuenta ha sido creada. Ahora puedes iniciar sesión.");
                navigation.navigate('Login');
            } else {
                navigation.navigate('VerificarEmail', {
                    email: values.email.trim().toLowerCase(),
                    password: values.password,
                    fromLogin: false
                });
            }
        },
        onError: (error: any) => {
            const msg = error?.message ?? 'Ocurrió un error de conexión';
            const field = error?.field as keyof RegisterFormValues | undefined;
            if (field && field in getValues()) {
                setError(field, { type: 'server', message: msg });
            }
            setErrorMessage(msg);
        }
    });

    const onSubmit = (values: RegisterFormValues) => {
        setErrorMessage('');

        const cleanFullName = values.fullName.trim().replace(/\s+/g, ' ');
        const fullNameParts = cleanFullName.split(/\s+/).filter(Boolean);
        const [nombre, ...apellidosParts] = fullNameParts;
        const apellidos = apellidosParts.join(' ');
        const backendRole = values.role === 'student' ? 'ESTUDIANTE' : 'ARRENDADOR';

        let backendGender = 'OTRO';
        if (values.gender === 'man') backendGender = 'MASCULINO';
        else if (values.gender === 'woman') backendGender = 'FEMENINO';

        const formData = new FormData();
        formData.append('email', values.email.trim().toLowerCase());
        formData.append('password', values.password);
        formData.append('nombre', nombre);
        formData.append('apellidos', apellidos);
        formData.append('rol', backendRole);
        formData.append('numero_contacto', values.phone.trim());
        formData.append('genero', backendGender);

        if (picture && picture.includes(':/')) {
            if (Platform.OS === 'web') {
                fetch(picture)
                    .then((response) => response.blob())
                    .then((blob) => {
                        const fileType = blob.type.split('/')[1] || 'jpg';
                        formData.append('foto', blob, `profile_${Date.now()}.${fileType}`);
                        registerMutation.mutate(formData);
                    })
                    .catch(() => {
                        registerMutation.mutate(formData);
                    });
                return;
            }

            const uriParts = picture.split('.');
            const fileType = uriParts[uriParts.length - 1] || 'jpg';
            formData.append('foto', {
                uri: Platform.OS === 'android' ? picture : picture.replace('file://', ''),
                name: `profile_${Date.now()}.${fileType}`,
                type: `image/${fileType === 'jpg' ? 'jpeg' : fileType}`,
            } as any);
        }

        registerMutation.mutate(formData);
    };

    const onInvalid = (formErrors: FieldErrors<RegisterFormValues>) => {
        setErrorMessage('Por favor corrige los campos marcados en rojo para continuar.');
        if (formErrors.fullName) {
            fullNameInputRef.current?.focus();
        } else if (formErrors.email) {
            emailInputRef.current?.focus();
        } else if (formErrors.phone) {
            phoneInputRef.current?.focus();
        } else if (formErrors.password) {
            passwordInputRef.current?.focus();
        } else if (formErrors.confirmPassword) {
            confirmPasswordInputRef.current?.focus();
        }
    };

    const handleRegister = handleSubmit(onSubmit, onInvalid);

    const renderFieldError = (err?: string) => {
        if (!err) return null;
        return (
            <View style={styles.fieldErrorRow}>
                <Ionicons name="alert-circle" size={15} color={colors.error} />
                <Text style={[styles.fieldErrorText, { color: colors.error }]}>{err}</Text>
            </View>
        );
    };

    const renderCheckItem = (passed: boolean, label: string) => (
        <View style={styles.checkItemRow}>
            <Ionicons
                name={passed ? "checkmark-circle" : "ellipse-outline"}
                size={15}
                color={passed ? palette.success : colors.textSecondary}
            />
            <Text style={[styles.checkItemText, { color: passed ? palette.success : colors.textSecondary }]}>
                {label}
            </Text>
        </View>
    );

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
            style={[styles.container, { backgroundColor: colors.background }]}>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scrollContent, { backgroundColor: colors.background }]}>
                <View style={styles.title_container}>
                    <Text style={[styles.title, { color: colors.textPrimary }]}>Crea tu cuenta</Text>
                    <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Únete a UniRoomie</Text>
                </View>

                <View style={styles.headerContainer}>
                    <Pressable
                        onPress={selectPic}
                        style={{justifyContent: "center", alignItems: "center"}}
                        accessibilityRole="button"
                        accessibilityLabel={picture ? "Cambiar foto de perfil" : "Subir foto de perfil"}
                    >
                        {picture ? (
                            <Image
                                id='foto_de_perfil'
                                style={[styles.profile_picture, { borderColor: colors.border, backgroundColor: colors.cardBackground }]}
                                source={{uri: picture}} 
                            />
                        ) : (
                            <View style={[styles.profile_placeholder, { backgroundColor: isDark ? colors.cardBackground : palette.infoSoft, borderColor: colors.accent }]}>
                                <MaterialCommunityIcons name='camera-plus' size={40} color={colors.accent} />
                                <Text style={[styles.addPhotoText, { color: colors.accent }]}>Subir foto</Text>
                            </View>
                        )}
                    </Pressable>
                </View>

                {errorMessage ? (
                    <View style={[styles.errorContainer, { backgroundColor: colors.errorBackground, borderColor: colors.error }]}>
                        <Ionicons name="alert-circle" size={20} color={colors.error} />
                        <Text style={[styles.errorTextUI, { color: colors.error }]}>{errorMessage}</Text>
                    </View>
                ) : null}

                <View style={styles.formContainer}>
                    {/* Nombre Completo */}
                    <View style={styles.fieldWrapper}>
                        <View style={[
                            styles.inputContainer,
                            {
                                backgroundColor: colors.cardBackground,
                                borderColor: errors.fullName
                                    ? colors.error
                                    : focusedField === 'name'
                                    ? colors.buttonMain
                                    : colors.border,
                                borderWidth: errors.fullName || focusedField === 'name' ? 1.5 : 1
                            }
                        ]}>
                            <Controller
                                control={control}
                                name="fullName"
                                render={({ field: { onChange, onBlur, value } }) => (
                                    <TextInput
                                        ref={fullNameInputRef}
                                        style={[styles.inputField, { color: colors.textPrimary }]}
                                        placeholder="Nombre completo (nombre y apellidos)"
                                        placeholderTextColor={colors.textSecondary}
                                        autoCapitalize="words"
                                        maxLength={100}
                                        value={value}
                                        onChangeText={(text) => {
                                            onChange(text);
                                            if (errorMessage) setErrorMessage('');
                                        }}
                                        onFocus={() => setFocusedField('name')}
                                        onBlur={() => {
                                            setFocusedField(null);
                                            onBlur();
                                        }}
                                        editable={!registerMutation.isPending}
                                        accessibilityLabel="Nombre completo"
                                        accessibilityState={{ disabled: registerMutation.isPending }}
                                    />
                                )}
                            />
                            {errors.fullName && (
                                <View style={styles.eyeIconContainer}>
                                    <Ionicons name="alert-circle" size={20} color={colors.error} accessible={false} />
                                </View>
                            )}
                        </View>
                        {renderFieldError(errors.fullName?.message)}
                    </View>

                    {/* Correo Electrónico */}
                    <View style={styles.fieldWrapper}>
                        <View style={[
                            styles.inputContainer,
                            {
                                backgroundColor: colors.cardBackground,
                                borderColor: errors.email
                                    ? colors.error
                                    : focusedField === 'email'
                                    ? colors.buttonMain
                                    : colors.border,
                                borderWidth: errors.email || focusedField === 'email' ? 1.5 : 1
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
                                        onChangeText={(text) => {
                                            onChange(text);
                                            if (errorMessage) setErrorMessage('');
                                        }}
                                        onFocus={() => setFocusedField('email')}
                                        onBlur={() => {
                                            setFocusedField(null);
                                            onBlur();
                                        }}
                                        editable={!registerMutation.isPending}
                                        accessibilityLabel="Correo electrónico"
                                        accessibilityState={{ disabled: registerMutation.isPending }}
                                    />
                                )}
                            />
                            {errors.email && (
                                <View style={styles.eyeIconContainer}>
                                    <Ionicons name="alert-circle" size={20} color={colors.error} accessible={false} />
                                </View>
                            )}
                        </View>
                        {renderFieldError(errors.email?.message)}
                    </View>

                    {/* Teléfono */}
                    <View style={styles.fieldWrapper}>
                        <View style={[
                            styles.inputContainer,
                            {
                                backgroundColor: colors.cardBackground,
                                borderColor: errors.phone
                                    ? colors.error
                                    : focusedField === 'phone'
                                    ? colors.buttonMain
                                    : colors.border,
                                borderWidth: errors.phone || focusedField === 'phone' ? 1.5 : 1
                            }
                        ]}>
                            <Controller
                                control={control}
                                name="phone"
                                render={({ field: { onChange, onBlur, value } }) => (
                                    <TextInput
                                        ref={phoneInputRef}
                                        style={[styles.inputField, { color: colors.textPrimary }]}
                                        placeholder="Número de teléfono (10 dígitos)"
                                        placeholderTextColor={colors.textSecondary}
                                        keyboardType="number-pad"
                                        maxLength={10}
                                        value={value}
                                        onChangeText={(text) => {
                                            onChange(text.replace(/\D/g, '').slice(0, 10));
                                            if (errorMessage) setErrorMessage('');
                                        }}
                                        onFocus={() => setFocusedField('phone')}
                                        onBlur={() => {
                                            setFocusedField(null);
                                            onBlur();
                                        }}
                                        editable={!registerMutation.isPending}
                                        accessibilityLabel="Número de teléfono"
                                        accessibilityState={{ disabled: registerMutation.isPending }}
                                    />
                                )}
                            />
                            {errors.phone && (
                                <View style={styles.eyeIconContainer}>
                                    <Ionicons name="alert-circle" size={20} color={colors.error} accessible={false} />
                                </View>
                            )}
                        </View>
                        {renderFieldError(errors.phone?.message)}
                    </View>

                    {/* Contraseña */}
                    <View style={styles.fieldWrapper}>
                        <View style={[
                            styles.inputContainer, 
                            { 
                                backgroundColor: colors.cardBackground, 
                                borderColor: errors.password
                                    ? colors.error
                                    : focusedField === 'password'
                                    ? colors.buttonMain
                                    : colors.border,
                                borderWidth: errors.password || focusedField === 'password' ? 1.5 : 1
                            }
                        ]}>
                            <Controller
                                control={control}
                                name="password"
                                render={({ field: { onChange, onBlur, value } }) => (
                                    <TextInput
                                        ref={passwordInputRef}
                                        style={[styles.inputField, { color: colors.textPrimary }]}
                                        placeholder="Contraseña segura"
                                        placeholderTextColor={colors.textSecondary}
                                        secureTextEntry={!showPassword}
                                        maxLength={128}
                                        value={value}
                                        onChangeText={(text) => {
                                            onChange(text);
                                            if (errorMessage) setErrorMessage('');
                                        }}
                                        onFocus={() => setFocusedField('password')}
                                        onBlur={() => {
                                            setFocusedField(null);
                                            onBlur();
                                        }}
                                        editable={!registerMutation.isPending}
                                        accessibilityLabel="Contraseña"
                                        accessibilityState={{ disabled: registerMutation.isPending }}
                                    />
                                )}
                            />
                            <TouchableOpacity
                                onPress={() => setShowPassword(!showPassword)}
                                style={styles.eyeIconContainer}
                                accessibilityRole="button"
                                accessibilityLabel={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                            >
                                <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={22} color={errors.password ? colors.error : colors.textSecondary} accessible={false} />
                            </TouchableOpacity>
                        </View>
                        {renderFieldError(errors.password?.message)}

                        {(focusedField === 'password' || password.length > 0) && (
                            <View style={[styles.passwordChecklist, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                                <Text style={[styles.checklistTitle, { color: colors.textPrimary }]}>Requisitos de seguridad:</Text>
                                {renderCheckItem(passwordChecks.minLength, "Mínimo 8 caracteres")}
                                {renderCheckItem(passwordChecks.hasUppercase, "Al menos una letra mayúscula (A-Z)")}
                                {renderCheckItem(passwordChecks.hasLowercase, "Al menos una letra minúscula (a-z)")}
                                {renderCheckItem(passwordChecks.hasNumber, "Al menos un número (0-9)")}
                                {renderCheckItem(passwordChecks.hasSpecial, "Al menos un símbolo (!@#$%&*)")}
                            </View>
                        )}
                    </View>

                    {/* Confirmar Contraseña */}
                    <View style={styles.fieldWrapper}>
                        <View style={[
                            styles.inputContainer, 
                            { 
                                backgroundColor: colors.cardBackground, 
                                borderColor: errors.confirmPassword
                                    ? colors.error
                                    : focusedField === 'confirmPassword'
                                    ? colors.buttonMain
                                    : colors.border,
                                borderWidth: errors.confirmPassword || focusedField === 'confirmPassword' ? 1.5 : 1
                            }
                        ]}>
                            <Controller
                                control={control}
                                name="confirmPassword"
                                render={({ field: { onChange, onBlur, value } }) => (
                                    <TextInput
                                        ref={confirmPasswordInputRef}
                                        style={[styles.inputField, { color: colors.textPrimary }]}
                                        placeholder="Confirmar contraseña"
                                        placeholderTextColor={colors.textSecondary}
                                        secureTextEntry={!showConfirmPassword}
                                        maxLength={128}
                                        value={value}
                                        onChangeText={(text) => {
                                            onChange(text);
                                            if (errorMessage) setErrorMessage('');
                                        }}
                                        onFocus={() => setFocusedField('confirmPassword')}
                                        onBlur={() => {
                                            setFocusedField(null);
                                            onBlur();
                                        }}
                                        editable={!registerMutation.isPending}
                                        accessibilityLabel="Confirmar contraseña"
                                        accessibilityState={{ disabled: registerMutation.isPending }}
                                    />
                                )}
                            />
                            <TouchableOpacity
                                onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                                style={styles.eyeIconContainer}
                                accessibilityRole="button"
                                accessibilityLabel={showConfirmPassword ? "Ocultar confirmación de contraseña" : "Mostrar confirmación de contraseña"}
                            >
                                <Ionicons name={showConfirmPassword ? "eye-off-outline" : "eye-outline"} size={22} color={errors.confirmPassword ? colors.error : colors.textSecondary} accessible={false} />
                            </TouchableOpacity>
                        </View>
                        {renderFieldError(errors.confirmPassword?.message)}
                    </View>

                    {/* Selección de Rol */}
                    <View style={styles.fieldWrapper}>
                        <Text style={[styles.roleLabel, { color: colors.textPrimary }]}>¿Cómo usarás la app?</Text>
                        <View style={styles.roleContainer}>
                            <TouchableOpacity
                                style={[
                                    styles.roleCard,
                                    { backgroundColor: colors.cardBackground, borderColor: errors.role ? colors.error : colors.border },
                                    role === 'student' && [styles.roleCardActive, { borderColor: colors.accent, backgroundColor: isDark ? colors.backgroundSecondary : palette.infoSoft }]
                                ]}
                                onPress={() => {
                                    setValue('role', 'student', { shouldValidate: true, shouldDirty: true });
                                    clearErrors('role');
                                }}
                                accessibilityRole="button"
                                accessibilityState={{ selected: role === 'student' }}
                            >
                                <Ionicons
                                    name="school-outline"
                                    size={32}
                                    color={role === 'student' ? colors.accent : errors.role ? colors.error : colors.textSecondary}
                                />
                                <Text style={[
                                    styles.roleText,
                                    { color: colors.textSecondary },
                                    role === 'student' && [styles.roleTextActive, { color: colors.accent }]
                                ]}>Estudiante</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[
                                    styles.roleCard,
                                    { backgroundColor: colors.cardBackground, borderColor: errors.role ? colors.error : colors.border },
                                    role === 'landlord' && [styles.roleCardActive, { borderColor: colors.accent, backgroundColor: isDark ? colors.backgroundSecondary : palette.infoSoft }]
                                ]}
                                onPress={() => {
                                    setValue('role', 'landlord', { shouldValidate: true, shouldDirty: true });
                                    clearErrors('role');
                                }}
                                accessibilityRole="button"
                                accessibilityState={{ selected: role === 'landlord' }}
                            >
                                <Ionicons
                                    name="home-outline"
                                    size={32}
                                    color={role === 'landlord' ? colors.accent : errors.role ? colors.error : colors.textSecondary}
                                />
                                <Text style={[
                                    styles.roleText,
                                    { color: colors.textSecondary },
                                    role === 'landlord' && [styles.roleTextActive, { color: colors.accent }]
                                ]}>Arrendador</Text>
                            </TouchableOpacity>
                        </View>
                        {renderFieldError(errors.role?.message)}
                    </View>

                    {/* Selección de Género */}
                    <View style={styles.fieldWrapper}>
                        <Text style={[styles.roleLabel, { color: colors.textPrimary }]}>¿Con qué género te identificas?</Text>
                        <View id='seleccion_de_genero' style={styles.roleContainer}>
                            <TouchableOpacity
                                id='man_button'
                                style={[
                                    styles.genderCard,
                                    { backgroundColor: colors.cardBackground, borderColor: errors.gender ? colors.error : colors.border },
                                    gender === 'man' && [styles.genderCardActive, { borderColor: colors.accent, backgroundColor: isDark ? colors.backgroundSecondary : palette.infoSoft }]
                                ]}
                                onPress={() => {
                                    setValue('gender', 'man', { shouldValidate: true, shouldDirty: true });
                                    clearErrors('gender');
                                }}
                                accessibilityRole="button"
                                accessibilityState={{ selected: gender === 'man' }}
                            >
                                <MaterialCommunityIcons 
                                    name='human-male'
                                    size={32}
                                    color={gender === 'man' ? colors.accent : errors.gender ? colors.error : colors.textSecondary}
                                />
                                <Text 
                                    numberOfLines={1}
                                    adjustsFontSizeToFit
                                    style={[
                                        styles.genderText,
                                        { color: colors.textSecondary },
                                        gender === 'man' && [styles.genderTextActive, { color: colors.accent }]
                                    ]}
                                >Hombre</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                id='woman_button'
                                style={[
                                    styles.genderCard,
                                    { backgroundColor: colors.cardBackground, borderColor: errors.gender ? colors.error : colors.border },
                                    gender === 'woman' && [styles.genderCardActive, { borderColor: colors.accent, backgroundColor: isDark ? colors.backgroundSecondary : palette.infoSoft }]
                                ]}
                                onPress={() => {
                                    setValue('gender', 'woman', { shouldValidate: true, shouldDirty: true });
                                    clearErrors('gender');
                                }}
                                accessibilityRole="button"
                                accessibilityState={{ selected: gender === 'woman' }}
                            >
                                <MaterialCommunityIcons 
                                    name='human-female'
                                    size={32}
                                    color={gender === 'woman' ? colors.accent : errors.gender ? colors.error : colors.textSecondary}
                                />
                                <Text 
                                    numberOfLines={1}
                                    adjustsFontSizeToFit
                                    style={[
                                        styles.genderText,
                                        { color: colors.textSecondary },
                                        gender === 'woman' && [styles.genderTextActive, { color: colors.accent }]
                                    ]}
                                >Mujer</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                id='helicopter_button'
                                style={[
                                    styles.genderCard,
                                    { backgroundColor: colors.cardBackground, borderColor: errors.gender ? colors.error : colors.border },
                                    gender === 'non-binary' && [styles.genderCardActive, { borderColor: colors.accent, backgroundColor: isDark ? colors.backgroundSecondary : palette.infoSoft }]
                                ]}
                                onPress={() => {
                                    setValue('gender', 'non-binary', { shouldValidate: true, shouldDirty: true });
                                    clearErrors('gender');
                                }}
                                accessibilityRole="button"
                                accessibilityState={{ selected: gender === 'non-binary' }}
                            >
                                <MaterialCommunityIcons 
                                    name='human-non-binary'
                                    size={32}
                                    color={gender === 'non-binary' ? colors.accent : errors.gender ? colors.error : colors.textSecondary}
                                />
                                <Text 
                                    numberOfLines={1}
                                    adjustsFontSizeToFit
                                    style={[
                                        styles.genderText,
                                        { color: colors.textSecondary },
                                        gender === 'non-binary' && [styles.genderTextActive, { color: colors.accent }]
                                    ]}
                                >No Binario</Text>
                            </TouchableOpacity>
                        </View>
                        {renderFieldError(errors.gender?.message)}
                    </View>

                    {/* Botón Continuar */}
                    <TouchableOpacity 
                        style={[styles.registerButton, { backgroundColor: colors.buttonMain }, registerMutation.isPending && styles.registerButtonDisabled]} 
                        onPress={handleRegister}
                        disabled={registerMutation.isPending}
                        accessibilityRole="button"
                        accessibilityLabel="Continuar con el registro"
                        accessibilityState={{ disabled: registerMutation.isPending, busy: registerMutation.isPending }}
                    >
                        {registerMutation.isPending ? (
                            <ActivityIndicator color={colors.buttonText} />
                        ) : (
                            <Text style={[styles.registerButtonText, { color: colors.buttonText }]}>Continuar</Text>
                        )}
                    </TouchableOpacity>
                </View>

                <View style={styles.footerContainer}>
                    <Text style={[styles.footerText, { color: colors.textSecondary }]}>¿Ya tienes cuenta? </Text>
                    <TouchableOpacity onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Iniciar sesión">
                        <Text style={[styles.loginText, { color: colors.buttonMain }]}>Iniciar sesión</Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: palette.gray100,
    },
    profile_placeholder: {
        height: 140,
        width: 140,
        borderRadius: 100,
        backgroundColor: palette.infoSoft,
        borderColor: palette.brandOrange,
        borderWidth: 2,
        borderStyle: 'dashed',
        justifyContent: 'center',
        alignItems: 'center',
    },
    addPhotoText: {
        color: palette.brandOrange,
        fontSize: 14,
        fontWeight: 'bold',
        marginTop: 5,
    },
    profile_picture: {
        backgroundColor: palette.white,
        height: 140,
        width: 140,
        borderRadius: 100,
        borderColor: palette.gray300,
        borderWidth: 2,
        padding: 5
    },
    scrollContent: {
        padding: 24,
        flexGrow: 1,
        justifyContent: 'center',
        backgroundColor: palette.brandBeige
    },
    headerContainer: {
        marginTop: 30,
        marginBottom: 24,
        alignItems: "center"
    },
    title: {
        fontSize: 32,
        fontWeight: 'bold',
        color: palette.brandNavy,
        padding: 0
    },
    subtitle: {
        fontSize: 16,
        color: palette.gray500,
        marginTop: 5,
        padding: 5
    },
    errorContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: palette.errorSoft,
        padding: 16,
        borderRadius: 12,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: palette.errorSoftStrong,
    },
    errorTextUI: {
        color: palette.error,
        marginLeft: 8,
        fontSize: 15,
        flex: 1,
    },
    formContainer: {
        marginBottom: 20,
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
        color: palette.brandNavy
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
    passwordChecklist: {
        marginTop: 8,
        padding: 12,
        borderRadius: 10,
        borderWidth: 1,
    },
    checklistTitle: {
        fontSize: 13,
        fontWeight: '600',
        marginBottom: 6,
    },
    checkItemRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginVertical: 2,
    },
    checkItemText: {
        fontSize: 12,
        marginLeft: 6,
    },
    roleLabel: {
        fontSize: 16,
        fontWeight: 'bold',
        color: palette.brandNavy,
        marginTop: 6,
        marginBottom: 12,
        textAlign: 'center',
    },
    roleContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    roleCard: {
        flex: 1,
        backgroundColor: palette.white,
        padding: 20,
        borderRadius: 12,
        borderWidth: 2,
        borderColor: palette.gray300,
        alignItems: 'center',
        marginHorizontal: 5,
    },
    roleCardActive: {
        borderColor: palette.brandOrange,
        backgroundColor: palette.infoSoft,
    },
    roleText: {
        marginTop: 8,
        fontSize: 16,
        color: palette.gray500,
        fontWeight: '600',
    },
    roleTextActive: {
        color: palette.brandOrange,
    },
    registerButton: {
        backgroundColor: palette.brandOrange,
        padding: 16,
        borderRadius: 12,
        alignItems: 'center',
        marginTop: 8,
    },
    registerButtonDisabled: {
        opacity: 0.7,
    },
    registerButtonText: {
        color: palette.white,
        fontSize: 18,
        fontWeight: 'bold',
    },
    footerContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginTop: 20,
        marginBottom: 40,
        padding: 10
    },
    footerText: {
        color: palette.gray500,
        fontSize: 15,
    },
    loginText: {
        color: palette.brandOrange,
        fontSize: 15,
        fontWeight: 'bold',
    },
    genderCard: {
        flex: 1,
        backgroundColor: palette.white,
        paddingVertical: 14,
        paddingHorizontal: 8,
        borderRadius: 12,
        borderWidth: 2,
        borderColor: palette.gray300,
        alignItems: 'center',
        marginHorizontal: 5,
        justifyContent: 'center',
    },
    genderCardActive: {
        borderColor: palette.brandOrange,
        backgroundColor: palette.infoSoft,
    },
    genderText: {
        marginTop: 8,
        fontSize: 13,
        color: palette.gray500,
        fontWeight: '600',
        textAlign: 'center',
    },
    genderTextActive: {
        color: palette.brandOrange,
    },
    title_container: {
        marginTop: 20,
        alignItems: "center"
    }
});
