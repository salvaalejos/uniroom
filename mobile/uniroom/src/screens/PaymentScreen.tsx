import { palette } from '../theme/palette';
import React, { useState, useEffect, useRef } from 'react';
import { 
    View, Text, TextInput, TouchableOpacity, StyleSheet, 
    ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, Switch 
} from 'react-native';
import { MaterialCommunityIcons, FontAwesome, Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';
import { API_BASE_URL } from '../config';
import { SavedCard } from '../types/payments';
import { Controller, useForm, useWatch } from 'react-hook-form';
import type { FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { paymentSchema, type PaymentFormValues } from '../forms/schemas/payment';

const MP_PUBLIC_KEY = process.env.EXPO_PUBLIC_MP_PUBLIC_KEY || "TEST-PUBLIC-KEY-REEMPLAZAR";

export default function PaymentScreen({ navigation, route }: any) {
    const insets = useSafeAreaInsets();
    const { colors, isDark } = useTheme();
    
    const routeToken = route.params?.token;
    const tipoPago = route.params?.tipo || 'renta';
    const id_inmueble = route.params?.id_inmueble;
    const precio_mensual = route.params?.precio_mensual || route.params?.monto || 0;
    const titulo_inmueble = route.params?.titulo_inmueble || route.params?.titulo || 'Inmueble';
    
    const esRenta = tipoPago === 'renta' || !!id_inmueble;
    
    const [saveCard, setSaveCard] = useState(false);
    
    const [isLoading, setIsLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [successMessage, setSuccessMessage] = useState('');

    // Tarjetas guardadas
    const [savedCards, setSavedCards] = useState<SavedCard[]>([]);
    const [selectedCard, setSelectedCard] = useState<SavedCard | null>(null);
    const [loadingCards, setLoadingCards] = useState(true);

    const cardNumberInputRef = useRef<TextInput>(null);
    const expirationInputRef = useRef<TextInput>(null);
    const cvcInputRef = useRef<TextInput>(null);
    const cardholderInputRef = useRef<TextInput>(null);

    const {
        control,
        handleSubmit,
        setValue,
        setError,
        clearErrors,
        formState: { errors },
    } = useForm<PaymentFormValues>({
        resolver: zodResolver(paymentSchema),
        mode: 'onSubmit',
        defaultValues: {
            useNewCard: false,
            cardNumber: '',
            expiration: '',
            cvc: '',
            cardholderName: '',
        },
    });

    const values = useWatch({ control });
    const cardNumber = values.cardNumber ?? '';
    const expiration = values.expiration ?? '';
    const cvc = values.cvc ?? '';
    const cardholderName = values.cardholderName ?? '';
    const useNewCard = values.useNewCard ?? false;

    useEffect(() => {
        loadSavedCards();
    }, []);

    const getAuthToken = async () => {
        return routeToken || (await AsyncStorage.getItem('token')) || '';
    };

    const loadSavedCards = async () => {
        try {
            setLoadingCards(true);
            const authToken = await getAuthToken();
            const response = await fetch(`${API_BASE_URL}/payments/cards`, {
                headers: { 'Authorization': `Bearer ${authToken}` }
            });
            const data = await response.json();
            if (data.cards && data.cards.length > 0) {
                setSavedCards(data.cards);
                setSelectedCard(data.cards[0]);
                setValue('useNewCard', false);
            } else {
                setValue('useNewCard', true);
            }
        } catch (error) {
            console.log("Error cargando tarjetas:", error);
            setValue('useNewCard', true);
        } finally {
            setLoadingCards(false);
        }
    };

    const deleteCard = async (cardId: string) => {
        Alert.alert(
            "Eliminar tarjeta",
            "¿Estás seguro de que quieres eliminar esta tarjeta guardada?",
            [
                { text: "Cancelar", style: "cancel" },
                { 
                    text: "Eliminar", 
                    style: "destructive",
                    onPress: async () => {
                        try {
                            const authToken = await getAuthToken();
                            await fetch(`${API_BASE_URL}/payments/cards/${cardId}`, {
                                method: 'DELETE',
                                headers: { 'Authorization': `Bearer ${authToken}` }
                            });
                            setSavedCards(prev => prev.filter(c => c.id !== cardId));
                            if (selectedCard?.id === cardId) {
                                setSelectedCard(null);
                                setValue('useNewCard', true);
                            }
                        } catch (error) {
                            Alert.alert("Error", "No se pudo eliminar la tarjeta");
                        }
                    }
                }
            ]
        );
    };

    const handleCardNumberChange = (text: string) => {
        const cleaned = text.replace(/\D/g, '');
        let formatted = cleaned;
        if (cleaned.length > 0) {
            formatted = cleaned.match(/.{1,4}/g)?.join(' ') || cleaned;
        }
        setValue('cardNumber', formatted.substring(0, 19), { shouldDirty: true });
        clearErrors('cardNumber');
    };

    const handleExpirationChange = (text: string) => {
        const cleaned = text.replace(/\D/g, '');
        const formatted = cleaned.length >= 3
            ? `${cleaned.substring(0, 2)}/${cleaned.substring(2, 4)}`
            : cleaned;
        setValue('expiration', formatted, { shouldDirty: true });
        clearErrors('expiration');
    };

    const getPaymentMethodId = (number: string) => {
        const cleanNumber = number.replace(/\D/g, '');
        if (/^4/.test(cleanNumber)) return "visa";
        if (/^5[1-5]/.test(cleanNumber)) return "master";
        if (/^3[47]/.test(cleanNumber)) return "amex";
        return "visa";
    };

    const getCardTypeForUI = () => {
        const cleanNumber = cardNumber.replace(/\D/g, '');
        if (cleanNumber.length === 0) return "unknown";
        if (/^4/.test(cleanNumber)) return "visa";
        if (/^5[1-5]/.test(cleanNumber)) return "master";
        if (/^3[47]/.test(cleanNumber)) return "amex";
        return "unknown";
    };

    const getCardIcon = (pmId: string) => {
        if (pmId === 'visa') return 'cc-visa';
        if (pmId === 'master') return 'cc-mastercard';
        if (pmId === 'amex') return 'cc-amex';
        return 'credit-card';
    };

    const cardType = getCardTypeForUI();
    
    const cardStyles = {
        visa: { backgroundColor: palette.visa, icon: 'cc-visa' },
        master: { backgroundColor: palette.mastercard, icon: 'cc-mastercard' },
        amex: { backgroundColor: palette.amex, icon: 'cc-amex' },
        unknown: { backgroundColor: isDark ? colors.backgroundSecondary : palette.brandNavy, icon: 'credit-card-outline' }
    };
    
    const currentCardStyle = cardStyles[cardType as keyof typeof cardStyles];

    const onSubmit = async (values: PaymentFormValues) => {
        setErrorMessage('');
        setSuccessMessage('');

        if (!values.useNewCard && !selectedCard) {
            setErrorMessage("Selecciona una tarjeta para pagar.");
            return;
        }

        setIsLoading(true);

        try {
            let cardToken: string;
            let paymentMethodId: string;
            let issuerId: string | undefined;

            if (values.useNewCard) {
                const expirationMonth = values.expiration.split('/')[0];
                const expirationYear = "20" + values.expiration.split('/')[1];

                const tokenResponse = await fetch(`https://api.mercadopago.com/v1/card_tokens?public_key=${MP_PUBLIC_KEY}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        card_number: values.cardNumber.replace(/\s/g, ''),
                        expiration_month: parseInt(expirationMonth, 10),
                        expiration_year: parseInt(expirationYear, 10),
                        security_code: values.cvc,
                        cardholder: { name: values.cardholderName.trim() }
                    })
                });

                const tokenData = await tokenResponse.json();
                if (!tokenResponse.ok) {
                    throw new Error(tokenData.message || "Error validando la tarjeta con Mercado Pago. Revisa los datos.");
                }

                cardToken = tokenData.id;
                paymentMethodId = getPaymentMethodId(values.cardNumber);
                issuerId = tokenData.issuer_id ? String(tokenData.issuer_id) : undefined;
            } else {
                const tokenResponse = await fetch(`https://api.mercadopago.com/v1/card_tokens?public_key=${MP_PUBLIC_KEY}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        card_id: selectedCard!.id,
                        security_code: values.cvc
                    })
                });

                const tokenData = await tokenResponse.json();
                if (!tokenResponse.ok) {
                    throw new Error(tokenData.message || "Error al procesar la tarjeta guardada con Mercado Pago.");
                }

                cardToken = tokenData.id;
                paymentMethodId = selectedCard!.payment_method.id;
                issuerId = selectedCard!.issuer?.id?.toString() || undefined;
            }

            const authToken = await getAuthToken();

            const backendResponse = await fetch(`${API_BASE_URL}/payments/process`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${authToken}`
                },
                body: JSON.stringify({
                    token: cardToken,
                    payment_method_id: paymentMethodId,
                    id_inmueble: Number(id_inmueble),
                    installments: 1,
                    saveCard: values.useNewCard ? saveCard : false,
                    issuer_id: issuerId
                })
            });

            const backendData = await backendResponse.json();

            if (!backendResponse.ok) {
                throw new Error(backendData.error || backendData.detail || "Error al procesar el pago");
            }

            setSuccessMessage(`¡Has pagado la renta de ${titulo_inmueble} exitosamente!`);
            
            setTimeout(() => {
                navigation.goBack();
            }, 2000);

        } catch (error: any) {
            setErrorMessage(error.message || "Ocurrió un error");
        } finally {
            setIsLoading(false);
        }
    };

    const onInvalid = (formErrors: FieldErrors<PaymentFormValues>) => {
        if (formErrors.cardNumber) cardNumberInputRef.current?.focus();
        else if (formErrors.expiration) expirationInputRef.current?.focus();
        else if (formErrors.cvc) cvcInputRef.current?.focus();
        else if (formErrors.cardholderName) cardholderInputRef.current?.focus();
        setErrorMessage("Por favor revisa los datos de la tarjeta marcados en rojo.");
    };

    const processPayment = handleSubmit(onSubmit, onInvalid);

    const renderFieldError = (err?: string) => {
        if (!err) return null;
        return (
            <View style={styles.fieldErrorRow}>
                <Ionicons name="alert-circle" size={14} color={colors.error} />
                <Text style={[styles.fieldErrorText, { color: colors.error }]}>{err}</Text>
            </View>
        );
    };

    if (loadingCards) {
        return (
            <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
                <ActivityIndicator size="large" color={colors.buttonMain} />
                <Text style={{ marginTop: 12, color: colors.textSecondary }}>Cargando métodos de pago...</Text>
            </View>
        );
    }

    return (
        <KeyboardAvoidingView 
            style={[styles.container, { paddingTop: insets.top, backgroundColor: colors.background }]} 
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
                
                <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Volver" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <MaterialCommunityIcons name="chevron-left" size={28} color={colors.textPrimary} accessible={false} />
                </TouchableOpacity>

                <Text style={[styles.title, { color: colors.textPrimary }]}>{esRenta ? 'Pago de Renta' : 'Tarifa de Servicio'}</Text>
                <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                    {esRenta
                        ? `Completa el pago para rentar ${titulo_inmueble}.`
                        : 'Completa el pago seguro para acceder a la información de contacto.'}
                </Text>

                {errorMessage ? (
                    <View style={[styles.errorContainer, { backgroundColor: isDark ? palette.darkErrorSurfaceAlt : palette.errorSoft, borderColor: isDark ? palette.darkErrorBorder : palette.errorSoftStrong }]} accessibilityLiveRegion="assertive">
                        <MaterialCommunityIcons name="alert-circle" size={20} color={palette.error} accessible={false} />
                        <Text style={styles.errorTextUI}>{errorMessage}</Text>
                    </View>
                ) : null}

                {successMessage ? (
                    <View style={[styles.successContainer, { backgroundColor: isDark ? palette.darkSuccessSurface : palette.successSoft, borderColor: isDark ? palette.darkSuccessBorder : palette.successSoft }]} accessibilityLiveRegion="polite">
                        <MaterialCommunityIcons name="check-circle" size={24} color={palette.success} accessible={false} />
                        <View style={styles.successTextContainer}>
                            <Text style={styles.successTitle}>¡Pago Exitoso!</Text>
                            <Text style={[styles.successTextUI, { color: colors.textPrimary }]}>{successMessage}</Text>
                        </View>
                    </View>
                ) : null}

                <View style={[styles.amountContainer, { backgroundColor: isDark ? colors.backgroundSecondary : palette.brandBeige }]}>
                    <Text style={[styles.amountLabel, { color: colors.textPrimary }]}>{esRenta ? 'Renta mensual' : 'Total a pagar'}</Text>
                    <Text style={[styles.amountValue, { color: colors.buttonMain }]}>${Number(precio_mensual).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN</Text>
                </View>

                {/* Tarjetas Guardadas */}
                {savedCards.length > 0 && (
                    <View style={styles.savedCardsSection}>
                        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Tarjetas Guardadas</Text>
                        {savedCards.map((card) => (
                            <TouchableOpacity
                                key={card.id}
                                style={[
                                    styles.savedCardItem,
                                    { backgroundColor: colors.cardBackground, borderColor: colors.border },
                                    !useNewCard && selectedCard?.id === card.id && [styles.savedCardItemSelected, { borderColor: colors.buttonMain, backgroundColor: isDark ? colors.backgroundSecondary : colors.accentSoft }]
                                ]}
                                onPress={() => {
                                    setSelectedCard(card);
                                    setValue('useNewCard', false);
                                    setValue('cvc', '');
                                    clearErrors();
                                }}
                                accessibilityRole="radio"
                                accessibilityLabel={`Tarjeta terminación ${card.last_four_digits}`}
                                accessibilityState={{ selected: !useNewCard && selectedCard?.id === card.id }}
                            >
                                <View style={styles.savedCardLeft}>
                                    <FontAwesome 
                                        name={getCardIcon(card.payment_method.id) as any} 
                                        size={28} 
                                        color={!useNewCard && selectedCard?.id === card.id ? colors.buttonMain : colors.textSecondary} 
                                    />
                                    <View style={styles.savedCardInfo}>
                                        <Text style={[styles.savedCardNumber, { color: colors.textPrimary }]}>
                                            •••• •••• •••• {card.last_four_digits}
                                        </Text>
                                        <Text style={[styles.savedCardExpiry, { color: colors.textSecondary }]}>
                                            {card.cardholder?.name || 'Titular'} · Exp. {String(card.expiration_month).padStart(2, '0')}/{card.expiration_year}
                                        </Text>
                                    </View>
                                </View>
                                <View style={styles.savedCardRight}>
                                    {!useNewCard && selectedCard?.id === card.id && (
                                        <MaterialCommunityIcons name="check-circle" size={22} color={colors.buttonMain} />
                                    )}
                                    <TouchableOpacity onPress={() => deleteCard(card.id)} style={styles.deleteCardBtn} accessibilityRole="button" accessibilityLabel={`Eliminar tarjeta terminación ${card.last_four_digits}`}>
                                        <MaterialCommunityIcons name="trash-can-outline" size={18} color={colors.error} accessible={false} />
                                    </TouchableOpacity>
                                </View>
                            </TouchableOpacity>
                        ))}

                        {!useNewCard && selectedCard && (
                            <View style={styles.cvcSavedContainer}>
                                <Text style={[styles.label, { color: colors.textPrimary }]}>Código de seguridad (CVC)</Text>
                                <Controller
                                    control={control}
                                    name="cvc"
                                    render={({ field: { value, onChange } }) => (
                                        <>
                                            <TextInput 
                                                ref={cvcInputRef}
                                                style={[
                                                    styles.input,
                                                    {
                                                        width: 140,
                                                        backgroundColor: colors.cardBackground,
                                                        color: colors.textPrimary,
                                                        borderColor: errors.cvc ? colors.error : colors.border,
                                                        borderWidth: errors.cvc ? 1.5 : 1,
                                                    }
                                                ]}
                                                keyboardType="number-pad"
                                                placeholder="CVC"
                                                placeholderTextColor={colors.textSecondary}
                                                secureTextEntry
                                                maxLength={4}
                                                value={value}
                                                onChangeText={(t) => {
                                                    onChange(t.replace(/\D/g, ''));
                                                    clearErrors('cvc');
                                                }}
                                                accessibilityLabel="Código de seguridad de la tarjeta"
                                            />
                                            {renderFieldError(errors.cvc?.message)}
                                        </>
                                    )}
                                />
                            </View>
                        )}

                        <TouchableOpacity 
                            style={[styles.newCardButton, { borderColor: colors.border },
                                useNewCard && [styles.newCardButtonActive, { borderColor: colors.buttonMain, backgroundColor: isDark ? colors.backgroundSecondary : colors.accentSoft }]]}
                            onPress={() => {
                                setValue('useNewCard', true);
                                setSelectedCard(null);
                                setValue('cvc', '');
                                clearErrors();
                            }}
                            accessibilityRole="radio"
                            accessibilityLabel="Usar tarjeta nueva"
                            accessibilityState={{ selected: useNewCard }}
                        >
                            <MaterialCommunityIcons 
                                name="credit-card-plus-outline" 
                                size={20} 
                                color={useNewCard ? colors.buttonMain : colors.textSecondary} 
                                accessible={false}
                            />
                            <Text style={[styles.newCardButtonText, { color: colors.textSecondary }, useNewCard && { color: colors.buttonMain }]}>
                                Usar tarjeta nueva
                            </Text>
                        </TouchableOpacity>
                    </View>
                )}

                {useNewCard && (
                    <>
                        {savedCards.length > 0 && (
                            <Text style={[styles.sectionTitle, { marginBottom: 16, color: colors.textPrimary }]}>Nueva Tarjeta</Text>
                        )}

                        <View style={[styles.cardVisual, { backgroundColor: currentCardStyle.backgroundColor }]}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                <MaterialCommunityIcons name="credit-card-chip-outline" size={32} color={palette.brandBeige} />
                                {cardType !== 'unknown' && (
                                    <FontAwesome name={currentCardStyle.icon as any} size={32} color={palette.white} />
                                )}
                                {cardType === 'unknown' && (
                                    <MaterialCommunityIcons name="credit-card-outline" size={32} color={palette.whiteSoft} />
                                )}
                            </View>
                            <Text style={styles.cardVisualNumber}>{cardNumber || '**** **** **** ****'}</Text>
                            <View style={styles.cardVisualFooter}>
                                <View>
                                    <Text style={styles.cardVisualLabel}>Titular</Text>
                                    <Text style={styles.cardVisualText}>{cardholderName || 'Nombre Completo'}</Text>
                                </View>
                                <View>
                                    <Text style={styles.cardVisualLabel}>Expira</Text>
                                    <Text style={styles.cardVisualText}>{expiration || 'MM/YY'}</Text>
                                </View>
                            </View>
                        </View>

                        <View style={styles.form}>
                            <View style={styles.inputGroup}>
                                <Text style={[styles.label, { color: colors.textPrimary }]}>Número de Tarjeta</Text>
                                <Controller
                                    control={control}
                                    name="cardNumber"
                                    render={({ field: { value } }) => (
                                        <TextInput 
                                            ref={cardNumberInputRef}
                                            style={[
                                                styles.input,
                                                {
                                                    backgroundColor: colors.cardBackground,
                                                    borderColor: errors.cardNumber ? colors.error : colors.border,
                                                    borderWidth: errors.cardNumber ? 1.5 : 1,
                                                    color: colors.textPrimary
                                                }
                                            ]}
                                            keyboardType="number-pad"
                                            placeholder="0000 0000 0000 0000"
                                            placeholderTextColor={colors.textSecondary}
                                            maxLength={19}
                                            value={value}
                                            onChangeText={handleCardNumberChange}
                                            accessibilityLabel="Número de tarjeta"
                                        />
                                    )}
                                />
                                {renderFieldError(errors.cardNumber?.message)}
                            </View>

                            <View style={styles.row}>
                                <View style={[styles.inputGroup, { flex: 1, marginRight: 10 }]}>
                                    <Text style={[styles.label, { color: colors.textPrimary }]}>Expiración</Text>
                                    <Controller
                                        control={control}
                                        name="expiration"
                                        render={({ field: { value } }) => (
                                            <TextInput 
                                                ref={expirationInputRef}
                                                style={[
                                                    styles.input,
                                                    {
                                                        backgroundColor: colors.cardBackground,
                                                        borderColor: errors.expiration ? colors.error : colors.border,
                                                        borderWidth: errors.expiration ? 1.5 : 1,
                                                        color: colors.textPrimary
                                                    }
                                                ]}
                                                keyboardType="number-pad"
                                                placeholder="MM/YY"
                                                placeholderTextColor={colors.textSecondary}
                                                maxLength={5}
                                                value={value}
                                                onChangeText={handleExpirationChange}
                                                accessibilityLabel="Fecha de expiración"
                                            />
                                        )}
                                    />
                                    {renderFieldError(errors.expiration?.message)}
                                </View>
                                <View style={[styles.inputGroup, { flex: 1, marginLeft: 10 }]}>
                                    <Text style={[styles.label, { color: colors.textPrimary }]}>CVC</Text>
                                    <Controller
                                        control={control}
                                        name="cvc"
                                        render={({ field: { value, onChange } }) => (
                                            <TextInput 
                                                ref={cvcInputRef}
                                                style={[
                                                    styles.input,
                                                    {
                                                        backgroundColor: colors.cardBackground,
                                                        borderColor: errors.cvc ? colors.error : colors.border,
                                                        borderWidth: errors.cvc ? 1.5 : 1,
                                                        color: colors.textPrimary
                                                    }
                                                ]}
                                                keyboardType="number-pad"
                                                placeholder="123"
                                                placeholderTextColor={colors.textSecondary}
                                                secureTextEntry
                                                maxLength={4}
                                                value={value}
                                                onChangeText={(t) => {
                                                    onChange(t.replace(/\D/g, ''));
                                                    clearErrors('cvc');
                                                }}
                                                accessibilityLabel="Código de seguridad"
                                            />
                                        )}
                                    />
                                    {renderFieldError(errors.cvc?.message)}
                                </View>
                            </View>

                            <View style={styles.inputGroup}>
                                <Text style={[styles.label, { color: colors.textPrimary }]}>Nombre del Titular</Text>
                                <Controller
                                    control={control}
                                    name="cardholderName"
                                    render={({ field: { value, onChange } }) => (
                                        <TextInput 
                                            ref={cardholderInputRef}
                                            style={[
                                                styles.input,
                                                {
                                                    backgroundColor: colors.cardBackground,
                                                    borderColor: errors.cardholderName ? colors.error : colors.border,
                                                    borderWidth: errors.cardholderName ? 1.5 : 1,
                                                    color: colors.textPrimary
                                                }
                                            ]}
                                            placeholder="Nombre y apellido como aparece en la tarjeta"
                                            placeholderTextColor={colors.textSecondary}
                                            autoCapitalize="words"
                                            maxLength={100}
                                            value={value}
                                            onChangeText={(t) => {
                                                onChange(t);
                                                clearErrors('cardholderName');
                                            }}
                                            accessibilityLabel="Nombre del titular de la tarjeta"
                                        />
                                    )}
                                />
                                {renderFieldError(errors.cardholderName?.message)}
                            </View>

                            <View style={[styles.switchContainer, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                                <View>
                                    <Text style={[styles.switchLabel, { color: colors.textPrimary }]}>Guardar tarjeta</Text>
                                    <Text style={[styles.switchSubLabel, { color: colors.textSecondary }]}>Para pagos futuros de manera segura</Text>
                                </View>
                                <Switch
                                    trackColor={{ false: colors.disabled, true: colors.buttonMain }}
                                    thumbColor={saveCard ? colors.white : colors.backgroundSecondary}
                                    onValueChange={setSaveCard}
                                    value={saveCard}
                                    accessibilityLabel="Guardar tarjeta para pagos futuros"
                                />
                            </View>
                        </View>
                    </>
                )}

                <TouchableOpacity 
                    style={[styles.payButton, { backgroundColor: colors.buttonMain }, isLoading && { opacity: 0.7 }]} 
                    onPress={processPayment}
                    disabled={isLoading}
                    accessibilityRole="button"
                    accessibilityLabel={esRenta ? 'Pagar renta de forma segura' : 'Pagar de forma segura'}
                    accessibilityState={{ disabled: isLoading, busy: isLoading }}
                >
                    {isLoading ? (
                        <ActivityIndicator color={colors.buttonText} />
                    ) : (
                        <Text style={[styles.payButtonText, { color: colors.buttonText }]}>
                            {esRenta ? 'Pagar Renta de Forma Segura' : 'Pagar de Forma Segura'}
                        </Text>
                    )}
                </TouchableOpacity>
                <View style={styles.secureBadge}>
                    <MaterialCommunityIcons name="lock" size={14} color={colors.textSecondary} />
                    <Text style={[styles.secureText, { color: colors.textSecondary }]}>Pagos protegidos por Mercado Pago</Text>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    scroll: { padding: 24 },
    backButton: { marginBottom: 20 },
    title: { fontSize: 28, fontWeight: 'bold', marginBottom: 8 },
    subtitle: { fontSize: 15, marginBottom: 24, lineHeight: 22 },
    amountContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderRadius: 16, marginBottom: 24 },
    amountLabel: { fontSize: 16, fontWeight: '600' },
    amountValue: { fontSize: 24, fontWeight: 'bold' },
    savedCardsSection: { marginBottom: 24 },
    sectionTitle: { fontSize: 17, fontWeight: '700', marginBottom: 12 },
    savedCardItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 2, borderColor: palette.gray200, borderRadius: 12, padding: 16, marginBottom: 10 },
    savedCardItemSelected: { borderColor: palette.brandOrange, backgroundColor: palette.infoSoft },
    savedCardLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
    savedCardInfo: { marginLeft: 14, flex: 1 },
    savedCardNumber: { fontSize: 16, fontWeight: '600', letterSpacing: 1 },
    savedCardExpiry: { fontSize: 13, color: palette.gray500, marginTop: 3 },
    savedCardRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    deleteCardBtn: { padding: 6 },
    cvcSavedContainer: { marginTop: 8, marginBottom: 12 },
    newCardButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 14, borderRadius: 12, borderWidth: 2, borderColor: palette.gray200, borderStyle: 'dashed', marginTop: 6 },
    newCardButtonActive: { borderColor: palette.brandOrange, backgroundColor: palette.infoSoft },
    newCardButtonText: { fontSize: 15, fontWeight: '600', color: palette.gray500, marginLeft: 8 },
    cardVisual: { borderRadius: 16, padding: 24, height: 200, justifyContent: 'space-between', marginBottom: 24, shadowColor: palette.black, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.2, shadowRadius: 15, elevation: 8 },
    cardVisualNumber: { color: palette.white, fontSize: 22, letterSpacing: 2, fontWeight: '600' },
    cardVisualFooter: { flexDirection: 'row', justifyContent: 'space-between' },
    cardVisualLabel: { color: palette.whiteOverlay, fontSize: 10, textTransform: 'uppercase', marginBottom: 4 },
    cardVisualText: { color: palette.white, fontSize: 14, fontWeight: '500' },
    form: { marginBottom: 24 },
    row: { flexDirection: 'row', justifyContent: 'space-between' },
    inputGroup: { marginBottom: 16 },
    label: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
    input: { borderWidth: 1, borderRadius: 12, padding: 16, fontSize: 16 },
    fieldErrorRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6, paddingHorizontal: 2 },
    fieldErrorText: { fontSize: 12, marginLeft: 4, flex: 1 },
    switchContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, padding: 16, borderRadius: 12, borderWidth: 1 },
    switchLabel: { fontSize: 15, fontWeight: '600' },
    switchSubLabel: { fontSize: 12, color: palette.gray500, marginTop: 4 },
    payButton: { padding: 18, borderRadius: 12, alignItems: 'center', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 },
    payButtonText: { color: palette.white, fontSize: 18, fontWeight: 'bold' },
    secureBadge: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 16, marginBottom: 40 },
    secureText: { fontSize: 12, marginLeft: 6 },
    errorContainer: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 12, marginBottom: 20, borderWidth: 1 },
    errorTextUI: { color: palette.error, marginLeft: 8, fontSize: 15, flex: 1 },
    successContainer: { flexDirection: 'row', padding: 20, borderRadius: 12, marginBottom: 20, borderWidth: 1, alignItems: 'flex-start' },
    successTextContainer: { marginLeft: 12, flex: 1 },
    successTitle: { color: palette.success, fontSize: 18, fontWeight: 'bold', marginBottom: 4 },
    successTextUI: { fontSize: 15, marginBottom: 16, lineHeight: 22 }
});
