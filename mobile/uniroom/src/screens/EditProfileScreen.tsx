import { palette } from '../theme/palette';
import React, { useState, useMemo } from 'react';
import * as ImagePicker from 'expo-image-picker';
import {
    StyleSheet, Text, View, TextInput, TouchableOpacity,
    KeyboardAvoidingView, Platform, ScrollView, Image, Pressable,
    ActivityIndicator, Alert, Modal, Linking
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';
import { API_BASE_URL } from '../config';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
    validarNombreCompletoCliente,
    validarTelefonoCliente,
    validarPasswordCliente,
    evaluarPassword,
} from '../utils/validation';

type ProfileFieldErrors = {
    fullName?: string;
    phone?: string;
    password?: string;
    gender?: string;
};

export default function EditProfileScreen({ navigation, route }: any) {
    const userToEdit = route.params?.userData;
    const token = route.params?.token;

    const [fullName, setFullName] = useState(userToEdit ? `${userToEdit.nombre} ${userToEdit.apellidos}` : '');
    const [phone, setPhone] = useState(userToEdit?.numero_contacto || '');
    const email = userToEdit?.email || '';
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [focusedField, setFocusedField] = useState<string | null>(null);
    const [gender, setGender] = useState<string | null>(
        userToEdit?.genero === 'MASCULINO' ? 'man' : 
        userToEdit?.genero === 'FEMENINO' ? 'woman' : 
        userToEdit?.genero ? 'non-binary' : null
    );
    const [picture, setPicture] = useState(userToEdit?.foto ? `${API_BASE_URL}${userToEdit.foto}` : "");
    const [errorMessage, setErrorMessage] = useState('');
    const [fieldErrors, setFieldErrors] = useState<ProfileFieldErrors>({});
    const [modalVisible, setModalVisible] = useState(false);
    const [modalConfig, setModalConfig] = useState({ title: '', message: '', isEmailChange: false });
    const { colors, isDark } = useTheme();
    const [mpLinked, setMpLinked] = useState(
        !!userToEdit?.mp_vendedor_id && !String(userToEdit?.mp_vendedor_id).startsWith('SIM_')
    );
    const [linkingMP, setLinkingMP] = useState(false);
    const queryClient = useQueryClient();

    const passwordChecks = useMemo(() => evaluarPassword(password), [password]);

    const clearFieldError = (field: keyof ProfileFieldErrors) => {
        if (fieldErrors[field]) {
            setFieldErrors(prev => ({ ...prev, [field]: undefined }));
        }
        if (errorMessage) setErrorMessage('');
    };

    const handleLinkMercadoPago = async () => {
        setLinkingMP(true);
        try {
            const authToken = token || (await AsyncStorage.getItem('token'));
            const response = await fetch(`${API_BASE_URL}/users/oauth/url`, {
                headers: { 'Authorization': `Bearer ${authToken}` }
            });
            const data = await response.json();
            if (data.url) {
                await Linking.openURL(data.url);
            } else {
                Alert.alert('Error', 'No se pudo obtener la URL de vinculación de Mercado Pago.');
            }
        } catch (error) {
            Alert.alert('Error', 'No se pudo conectar con el servidor.');
        } finally {
            setLinkingMP(false);
        }
    };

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

    const handleUpdate = async () => {
        setErrorMessage('');
        const errors: ProfileFieldErrors = {};

        const nameErr = validarNombreCompletoCliente(fullName);
        if (nameErr) errors.fullName = nameErr;

        const phoneErr = validarTelefonoCliente(phone);
        if (phoneErr) errors.phone = phoneErr;

        if (password.trim().length > 0) {
            const passErr = validarPasswordCliente(password, { email, fullName });
            if (passErr) errors.password = passErr;
        }

        if (!gender) {
            errors.gender = 'Selecciona el género con el que te identificas';
        }

        setFieldErrors(errors);
        if (Object.keys(errors).length > 0) {
            setErrorMessage('Por favor corrige los campos marcados en rojo.');
            return;
        }

        const cleanFullName = fullName.trim().replace(/\s+/g, ' ');
        const cleanPhone = phone.trim();
        const fullNameParts = cleanFullName.split(' ').filter(Boolean);
        const nombre = fullNameParts[0];
        const apellidos = fullNameParts.slice(1).join(' ');

        let backendGender = 'OTRO';
        if (gender === 'man') backendGender = 'MASCULINO';
        else if (gender === 'woman') backendGender = 'FEMENINO';

        const formData = new FormData();
        formData.append('nombre', nombre);
        formData.append('apellidos', apellidos);
        formData.append('numero_contacto', cleanPhone);
        formData.append('genero', backendGender);
        
        if (password.trim() !== '') {
            formData.append('password', password);
        }

        if (picture && !picture.startsWith(API_BASE_URL)) {
            if (Platform.OS === 'web') {
                const response = await fetch(picture);
                const blob = await response.blob();
                const fileType = blob.type.split('/')[1] || 'jpg';
                formData.append('foto', blob, `profile_${Date.now()}.${fileType}`); 
            } else {
                const uriParts = picture.split('.');
                const fileType = uriParts[uriParts.length - 1] || 'jpg';
                formData.append('foto', {
                    uri: Platform.OS === 'android' ? picture : picture.replace('file://', ''),
                    name: `profile_${Date.now()}.${fileType}`,
                    type: `image/${fileType === 'jpg' ? 'jpeg' : fileType}`,
                } as any);
            }
        }

        updateProfileMutation.mutate(formData);
    };

    const updateProfileMutation = useMutation({
        mutationFn: async (formData: FormData) => {
            const authToken = token || (await AsyncStorage.getItem('token'));
            const response = await fetch(`${API_BASE_URL}/users/${userToEdit.id_usuario}`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${authToken}`
                },
                body: formData
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                let errorMsg = data?.error ?? data?.message ?? data?.summary;
                if (typeof errorMsg === 'object') errorMsg = JSON.stringify(errorMsg);
                const err: any = new Error(errorMsg ?? 'No se pudo actualizar el perfil');
                err.field = data?.field;
                throw err;
            }
            return data;
        },
        onSuccess: (data) => {
            queryClient.invalidateQueries({ queryKey: ['profile', userToEdit.id_usuario] });
            
            if (data.emailChanged) {
                setModalConfig({
                    title: "¡Correo Actualizado!",
                    message: "Has cambiado tu correo electrónico. Por seguridad, la sesión se cerrará y deberás verificar tu nuevo correo iniciando sesión nuevamente.",
                    isEmailChange: true
                });
                setModalVisible(true);
            } else {
                setModalConfig({
                    title: "¡Perfil Actualizado!",
                    message: "Tus datos se han guardado correctamente.",
                    isEmailChange: false
                });
                setModalVisible(true);
            }
        },
        onError: (error: any) => {
            const msg = error?.message ?? 'Ocurrió un error de conexión';
            const field = error?.field as keyof ProfileFieldErrors | undefined;
            if (field) {
                setFieldErrors(prev => ({ ...prev, [field]: msg }));
            }
            setErrorMessage(msg);
        }
    });

    const handleModalClose = async () => {
        setModalVisible(false);
        if (modalConfig.isEmailChange) {
            await AsyncStorage.removeItem('token');
            await AsyncStorage.removeItem('userId');
            navigation.reset({
                index: 0,
                routes: [{ name: 'Login' }],
            });
        } else {
            navigation.goBack();
        }
    };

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
        <KeyboardAvoidingView behavior={Platform.OS === 'android' ? 'padding' : 'height'} style={[styles.container, { backgroundColor: colors.background }]}>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.scrollContent, { backgroundColor: colors.background }]}>
                <View style={styles.title_container}>
                    <Text style={[styles.title, { color: colors.textPrimary }]}>Editar Perfil</Text>
                    <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Actualiza tu información</Text>
                </View>

                <View style={styles.headerContainer}>
                    <Pressable onPress={selectPic} style={{justifyContent: "center", alignItems: "center"}}>
                        {picture ? (
                            <View style={styles.pictureContainer}>
                                <Image style={[styles.profile_picture, { borderColor: colors.border, backgroundColor: colors.cardBackground }]} source={{uri: picture}} />
                                <View style={styles.cameraOverlay}>
                                    <MaterialCommunityIcons name='camera' size={32} color={palette.white} />
                                </View>
                            </View>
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
                                borderColor: fieldErrors.fullName
                                    ? colors.error
                                    : focusedField === 'fullName'
                                    ? colors.buttonMain
                                    : colors.border,
                                borderWidth: fieldErrors.fullName || focusedField === 'fullName' ? 1.5 : 1,
                            }
                        ]}>
                            <TextInput
                                style={[styles.inputField, { color: colors.textPrimary }]}
                                placeholder="Nombre completo"
                                placeholderTextColor={colors.textSecondary}
                                autoCapitalize="words"
                                maxLength={100}
                                value={fullName}
                                onChangeText={(text) => {
                                    setFullName(text);
                                    clearFieldError('fullName');
                                }}
                                onFocus={() => setFocusedField('fullName')}
                                onBlur={() => {
                                    setFocusedField(null);
                                    const err = validarNombreCompletoCliente(fullName);
                                    if (err) setFieldErrors(prev => ({ ...prev, fullName: err }));
                                }}
                            />
                        </View>
                        {renderFieldError(fieldErrors.fullName)}
                    </View>

                    {/* Teléfono */}
                    <View style={styles.fieldWrapper}>
                        <View style={[
                            styles.inputContainer,
                            {
                                backgroundColor: colors.cardBackground,
                                borderColor: fieldErrors.phone
                                    ? colors.error
                                    : focusedField === 'phone'
                                    ? colors.buttonMain
                                    : colors.border,
                                borderWidth: fieldErrors.phone || focusedField === 'phone' ? 1.5 : 1,
                            }
                        ]}>
                            <TextInput
                                style={[styles.inputField, { color: colors.textPrimary }]}
                                placeholder="Número de teléfono (10 dígitos)"
                                placeholderTextColor={colors.textSecondary}
                                keyboardType="number-pad"
                                maxLength={10}
                                value={phone}
                                onChangeText={(text) => {
                                    setPhone(text.replace(/\D/g, '').slice(0, 10));
                                    clearFieldError('phone');
                                }}
                                onFocus={() => setFocusedField('phone')}
                                onBlur={() => {
                                    setFocusedField(null);
                                    const err = validarTelefonoCliente(phone);
                                    if (err) setFieldErrors(prev => ({ ...prev, phone: err }));
                                }}
                            />
                        </View>
                        {renderFieldError(fieldErrors.phone)}
                    </View>

                    {/* Correo (Solo lectura) */}
                    <View style={styles.fieldWrapper}>
                        <View style={[
                            styles.inputContainer,
                            { backgroundColor: isDark ? colors.backgroundSecondary : palette.gray100, borderColor: colors.border }
                        ]}>
                            <TextInput
                                style={[styles.inputField, { color: colors.textSecondary }]}
                                placeholder="Correo electrónico"
                                placeholderTextColor={colors.textSecondary}
                                keyboardType="email-address"
                                autoCapitalize="none"
                                value={email}
                                editable={false}
                            />
                            <View style={styles.eyeIconContainer}>
                                <Ionicons name="lock-closed-outline" size={18} color={colors.textSecondary} />
                            </View>
                        </View>
                    </View>

                    {/* Nueva Contraseña Opcional */}
                    <View style={styles.fieldWrapper}>
                        <View style={[
                            styles.inputContainer,
                            {
                                backgroundColor: colors.cardBackground,
                                borderColor: fieldErrors.password
                                    ? colors.error
                                    : focusedField === 'password'
                                    ? colors.buttonMain
                                    : colors.border,
                                borderWidth: fieldErrors.password || focusedField === 'password' ? 1.5 : 1,
                            }
                        ]}>
                            <TextInput
                                style={[styles.inputField, { color: colors.textPrimary }]}
                                placeholder="Nueva contraseña (opcional)"
                                placeholderTextColor={colors.textSecondary}
                                secureTextEntry={!showPassword}
                                maxLength={128}
                                value={password}
                                onChangeText={(text) => {
                                    setPassword(text);
                                    clearFieldError('password');
                                }}
                                onFocus={() => setFocusedField('password')}
                                onBlur={() => {
                                    setFocusedField(null);
                                    if (password.trim()) {
                                        const err = validarPasswordCliente(password, { email, fullName });
                                        if (err) setFieldErrors(prev => ({ ...prev, password: err }));
                                    }
                                }}
                            />
                            <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeIconContainer}>
                                <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={22} color={fieldErrors.password ? colors.error : colors.textSecondary} />
                            </TouchableOpacity>
                        </View>
                        {renderFieldError(fieldErrors.password)}

                        {(focusedField === 'password' && password.length > 0) && (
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

                    <View style={styles.fieldWrapper}>
                        <Text style={[styles.roleLabel, { color: colors.textPrimary }]}>¿Con qué género te identificas?</Text>
                        <View style={styles.roleContainer}>
                            <TouchableOpacity
                                style={[
                                    styles.genderCard,
                                    { backgroundColor: colors.cardBackground, borderColor: fieldErrors.gender ? colors.error : colors.border },
                                    gender === 'man' && [styles.genderCardActive, { borderColor: colors.accent, backgroundColor: isDark ? colors.backgroundSecondary : palette.infoSoft }]
                                ]}
                                onPress={() => {
                                    setGender('man');
                                    clearFieldError('gender');
                                }}
                            >
                                <MaterialCommunityIcons name='human-male' size={32} color={gender === 'man' ? colors.accent : colors.textSecondary} />
                                <Text style={[styles.roleText, { color: colors.textSecondary }, gender === 'man' && [styles.roleTextActive, { color: colors.accent }]]}>Hombre</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[
                                    styles.genderCard,
                                    { backgroundColor: colors.cardBackground, borderColor: fieldErrors.gender ? colors.error : colors.border },
                                    gender === 'woman' && [styles.genderCardActive, { borderColor: colors.accent, backgroundColor: isDark ? colors.backgroundSecondary : palette.infoSoft }]
                                ]}
                                onPress={() => {
                                    setGender('woman');
                                    clearFieldError('gender');
                                }}
                            >
                                <MaterialCommunityIcons name='human-female' size={32} color={gender === 'woman' ? colors.accent : colors.textSecondary} />
                                <Text style={[styles.roleText, { color: colors.textSecondary }, gender === 'woman' && [styles.roleTextActive, { color: colors.accent }]]}>Mujer</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[
                                    styles.genderCard,
                                    { backgroundColor: colors.cardBackground, borderColor: fieldErrors.gender ? colors.error : colors.border },
                                    gender === 'non-binary' && [styles.genderCardActive, { borderColor: colors.accent, backgroundColor: isDark ? colors.backgroundSecondary : palette.infoSoft }]
                                ]}
                                onPress={() => {
                                    setGender('non-binary');
                                    clearFieldError('gender');
                                }}
                            >
                                <MaterialCommunityIcons name='human-non-binary' size={32} color={gender === 'non-binary' ? colors.accent : colors.textSecondary} />
                                <Text style={[styles.roleText, { color: colors.textSecondary }, gender === 'non-binary' && [styles.roleTextActive, { color: colors.accent }]]}>No Binario</Text>
                            </TouchableOpacity>
                        </View>
                        {renderFieldError(fieldErrors.gender)}
                    </View>

                    {/* Sección de Mercado Pago (solo arrendadores) */}
                    {userToEdit?.rol === 'ARRENDADOR' && (
                        <View style={[styles.mpSection, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                            <View style={styles.mpHeader}>
                                <MaterialCommunityIcons name="credit-card-check-outline" size={24} color={mpLinked ? palette.success : colors.textSecondary} />
                                <Text style={[styles.mpTitle, { color: colors.textPrimary }]}>Mercado Pago</Text>
                            </View>
                            {mpLinked ? (
                                <View style={styles.mpLinkedContainer}>
                                    <View style={[styles.mpStatusBadge, { backgroundColor: palette.successSoft }]}>
                                        <MaterialCommunityIcons name="check-circle" size={16} color={palette.success} />
                                        <Text style={styles.mpStatusText}>Cuenta vinculada</Text>
                                    </View>
                                    <Text style={[styles.mpDescription, { color: colors.textSecondary }]}>Tu cuenta de Mercado Pago está conectada. Los pagos de renta llegarán directamente a tu saldo.</Text>
                                </View>
                            ) : (
                                <View>
                                    <Text style={[styles.mpDescription, { color: colors.textSecondary }]}>Vincula tu cuenta de Mercado Pago para recibir los pagos de tus inquilinos automáticamente.</Text>
                                    <TouchableOpacity
                                        style={[styles.mpLinkButton, linkingMP && { opacity: 0.7 }]}
                                        onPress={handleLinkMercadoPago}
                                        disabled={linkingMP}
                                    >
                                        {linkingMP ? (
                                            <ActivityIndicator color={palette.white} />
                                        ) : (
                                            <>
                                                <MaterialCommunityIcons name="link-variant" size={20} color={palette.white} />
                                                <Text style={styles.mpLinkButtonText}>Vincular Mercado Pago</Text>
                                            </>
                                        )}
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>
                    )}

                    <TouchableOpacity 
                        style={[styles.registerButton, { backgroundColor: colors.buttonMain }, updateProfileMutation.isPending && styles.registerButtonDisabled]} 
                        onPress={handleUpdate}
                        disabled={updateProfileMutation.isPending}
                    >
                        {updateProfileMutation.isPending ? (
                            <ActivityIndicator color={colors.buttonText} />
                        ) : (
                            <Text style={[styles.registerButtonText, { color: colors.buttonText }]}>Guardar Cambios</Text>
                        )}
                    </TouchableOpacity>
                </View>
            </ScrollView>

            <Modal transparent visible={modalVisible} animationType="fade">
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                        <View style={[styles.modalIconContainer, { backgroundColor: modalConfig.isEmailChange ? palette.warningSoft : palette.successSoft }]}>
                            <Ionicons 
                                name={modalConfig.isEmailChange ? 'mail-unread' : 'checkmark-circle'} 
                                size={44} 
                                color={modalConfig.isEmailChange ? palette.warningStrong : palette.successBright} 
                            />
                        </View>
                        <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>{modalConfig.title}</Text>
                        <Text style={[styles.modalMessage, { color: colors.textSecondary }]}>{modalConfig.message}</Text>
                        <TouchableOpacity style={[styles.modalButton, { backgroundColor: colors.buttonMain }]} onPress={handleModalClose}>
                            <Text style={styles.modalButtonText}>Entendido</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: palette.gray100 },
    scrollContent: { padding: 24, paddingBottom: 60, flexGrow: 1, justifyContent: 'center', backgroundColor: palette.brandBeige },
    title_container: { marginTop: 20, alignItems: "center" },
    title: { fontSize: 32, fontWeight: 'bold', color: palette.brandNavy, padding: 0 },
    subtitle: { fontSize: 16, color: palette.gray500, marginTop: 5, padding: 5 },
    headerContainer: { marginTop: 30, marginBottom: 24, alignItems: "center" },
    profile_placeholder: {
        height: 140, width: 140, borderRadius: 100, backgroundColor: palette.infoSoft,
        borderColor: palette.brandOrange, borderWidth: 2, borderStyle: 'dashed',
        justifyContent: 'center', alignItems: 'center',
    },
    profile_picture: {
        backgroundColor: palette.white, height: 140, width: 140, borderRadius: 100,
        borderColor: palette.gray300, borderWidth: 2, padding: 5
    },
    pictureContainer: { position: 'relative', height: 140, width: 140, borderRadius: 100, overflow: 'hidden' },
    cameraOverlay: { 
        position: 'absolute', bottom: 0, left: 0, right: 0, 
        backgroundColor: palette.overlay, height: 40, 
        justifyContent: 'center', alignItems: 'center' 
    },
    addPhotoText: { color: palette.brandOrange, fontSize: 14, fontWeight: 'bold', marginTop: 5 },
    errorContainer: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: palette.errorSoft,
        padding: 16, borderRadius: 12, marginBottom: 20, borderWidth: 1, borderColor: palette.errorSoftStrong,
    },
    errorTextUI: { color: palette.error, marginLeft: 8, fontSize: 15, flex: 1 },
    formContainer: { marginBottom: 20 },
    fieldWrapper: { marginBottom: 16 },
    inputContainer: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: palette.white,
        borderRadius: 12, borderWidth: 1, borderColor: palette.gray300,
    },
    inputField: {
        flex: 1, padding: 16, fontSize: 16, color: palette.brandNavy
    },
    eyeIconContainer: {
        paddingHorizontal: 16, paddingVertical: 14, justifyContent: 'center',
    },
    fieldErrorRow: {
        flexDirection: 'row', alignItems: 'center', marginTop: 6, paddingHorizontal: 4,
    },
    fieldErrorText: {
        fontSize: 13, marginLeft: 5, flex: 1,
    },
    passwordChecklist: {
        marginTop: 8, padding: 12, borderRadius: 10, borderWidth: 1,
    },
    checklistTitle: {
        fontSize: 13, fontWeight: '600', marginBottom: 6,
    },
    checkItemRow: {
        flexDirection: 'row', alignItems: 'center', marginVertical: 2,
    },
    checkItemText: {
        fontSize: 12, marginLeft: 6,
    },
    roleLabel: {
        fontSize: 16, fontWeight: 'bold', color: palette.brandNavy, marginTop: 6,
        marginBottom: 12, textAlign: 'center',
    },
    roleContainer: { flexDirection: 'row', justifyContent: 'space-between' },
    genderCard: {
        flex: 1, backgroundColor: palette.white, padding: 20, borderRadius: 12,
        borderWidth: 2, borderColor: palette.gray300, alignItems: 'center', marginHorizontal: 5,
    },
    genderCardActive: { borderColor: palette.brandOrange, backgroundColor: palette.infoSoft },
    roleText: { marginTop: 8, fontSize: 14, color: palette.gray500, fontWeight: '600', textAlign: 'center' },
    roleTextActive: { color: palette.brandOrange },
    registerButton: { backgroundColor: palette.brandOrange, padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 8 },
    registerButtonDisabled: { opacity: 0.7 },
    registerButtonText: { color: palette.white, fontSize: 18, fontWeight: 'bold' },
    modalOverlay: { flex: 1, backgroundColor: palette.overlay, justifyContent: 'center', alignItems: 'center' },
    modalContent: { width: '85%', padding: 25, borderRadius: 20, alignItems: 'center', borderWidth: 1, elevation: 10, shadowColor: palette.black, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 5 },
    modalIconContainer: { width: 80, height: 80, borderRadius: 40, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
    modalTitle: { fontSize: 22, fontWeight: 'bold', marginBottom: 10, textAlign: 'center' },
    modalMessage: { fontSize: 15, textAlign: 'center', marginBottom: 25, lineHeight: 22 },
    modalButton: { width: '100%', paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
    modalButtonText: { color: palette.white, fontSize: 16, fontWeight: 'bold' },
    mpSection: {
        borderWidth: 1, borderRadius: 12, padding: 16, marginBottom: 24,
    },
    mpHeader: {
        flexDirection: 'row', alignItems: 'center', marginBottom: 12,
    },
    mpTitle: {
        fontSize: 18, fontWeight: 'bold', marginLeft: 8,
    },
    mpLinkedContainer: {},
    mpStatusBadge: {
        flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start',
        paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, marginBottom: 8,
    },
    mpStatusText: {
        fontSize: 13, fontWeight: '600', color: palette.success, marginLeft: 6,
    },
    mpDescription: {
        fontSize: 14, lineHeight: 20, marginBottom: 12,
    },
    mpLinkButton: {
        backgroundColor: palette.mercadoPago, flexDirection: 'row', alignItems: 'center',
        justifyContent: 'center', padding: 14, borderRadius: 12,
    },
    mpLinkButtonText: {
        color: palette.white, fontWeight: 'bold', fontSize: 16, marginLeft: 8,
    },
});
