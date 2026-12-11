import { palette } from '../theme/palette';
import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Modal, Dimensions, Platform } from 'react-native';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../context/ThemeContext';
import { useMotionConfig } from '../hooks/useMotionConfig';
import { AnimatedPressable } from '../components/motion/AnimatedPressable';
import { useWebModalA11y } from '../accessibility/useWebModalA11y';
import {
    filtrosInmuebleDefaultValues,
    filtrosInmuebleSchema,
    type FiltrosInmuebleFormValues,
} from '../forms/schemas/filtrosInmueble';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const SERVICIOS_ICONS: Record<string, string> = {
    "WiFi": "wifi",
    "Agua": "water",
    "Luz": "lightning-bolt",
    "Gas": "fire",
    "Lavadora": "washing-machine",
    "Estacionamiento": "car",
    "Amueblado": "bed"
};

const RESTRICCIONES_ICONS: Record<string, string> = {
    "No mascotas": "paw-off",
    "No fumar": "smoking-off",
    "No fiestas": "glass-wine",
    "Solo estudiantes": "school",
    "No visitas": "account-cancel"
};

const SERVICIOS_DISPONIBLES = Object.keys(SERVICIOS_ICONS);
const RESTRICCIONES_LISTA = Object.keys(RESTRICCIONES_ICONS);

const getInitialValues = (initialFilters?: any): FiltrosInmuebleFormValues => ({
    precioMax: initialFilters?.precioMax === 99999
        ? ''
        : initialFilters?.precioMax != null
            ? String(initialFilters.precioMax)
            : '',
    distanciaChip: initialFilters?.distanciaMax || 5,
    distanciaManual: '',
    servicios: initialFilters?.servicios ? [...initialFilters.servicios] : [],
    restricciones: initialFilters?.restricciones ? [...initialFilters.restricciones] : [],
    calificacionMin: initialFilters?.calificacionMin || 0,
});

export default function FiltrosModal({ visible, onApply, onClose, initialFilters }: any) {
    const [isPrecioFocused, setIsPrecioFocused] = useState(false);
    const [isDistanciaFocused, setIsDistanciaFocused] = useState(false);
    const precioInputRef = useRef<TextInput>(null);
    const distanciaInputRef = useRef<TextInput>(null);
    const modalRef = useRef<View | null>(null);

    useWebModalA11y(visible, onClose, modalRef);

    const { colors, isDark } = useTheme();
    const { reduceMotion, springSmooth, timingFast } = useMotionConfig();

    const {
        control,
        formState: { errors },
        handleSubmit,
        reset,
        setValue,
    } = useForm<FiltrosInmuebleFormValues>({
        resolver: zodResolver(filtrosInmuebleSchema),
        defaultValues: filtrosInmuebleDefaultValues,
        mode: 'onSubmit',
    });

    const distanciaChip = useWatch({ control, name: 'distanciaChip' }) ?? 5;
    const distanciaManual = useWatch({ control, name: 'distanciaManual' }) ?? '';
    const servicios = useWatch({ control, name: 'servicios' }) ?? [];
    const restricciones = useWatch({ control, name: 'restricciones' }) ?? [];
    const estrellasMin = useWatch({ control, name: 'calificacionMin' }) ?? 0;

    const overlayOpacity = useSharedValue(0);
    const sheetTranslateY = useSharedValue(reduceMotion ? 0 : SCREEN_HEIGHT * 0.25);

    useEffect(() => {
        if (visible) {
            reset(getInitialValues(initialFilters));
            overlayOpacity.value = withTiming(1, timingFast);
            sheetTranslateY.value = reduceMotion ? 0 : withSpring(0, springSmooth);
        } else {
            overlayOpacity.value = 0;
            sheetTranslateY.value = reduceMotion ? 0 : SCREEN_HEIGHT * 0.25;
        }
    }, [visible, initialFilters, reduceMotion, springSmooth, timingFast, reset]);

    const overlayAnimatedStyle = useAnimatedStyle(() => ({
        opacity: overlayOpacity.value,
    }));

    const sheetAnimatedStyle = useAnimatedStyle(() => ({
        transform: [{ translateY: reduceMotion ? 0 : sheetTranslateY.value }],
    }));

    const handleApply = handleSubmit(
        (values) => {
            const distFinal = values.distanciaManual !== ''
                ? parseFloat(values.distanciaManual)
                : values.distanciaChip;
            onApply({
                precioMax: values.precioMax !== '' ? parseInt(values.precioMax, 10) : 99999,
                distanciaMax: distFinal,
                servicios: values.servicios,
                restricciones: values.restricciones,
                calificacionMin: values.calificacionMin,
            });
        },
        (formErrors) => {
            if (formErrors.precioMax) {
                precioInputRef.current?.focus();
            } else if (formErrors.distanciaManual) {
                distanciaInputRef.current?.focus();
            }
        },
    );

    const toggleServicio = (servicio: string) => {
        const next = servicios.includes(servicio)
            ? servicios.filter((item) => item !== servicio)
            : [...servicios, servicio];
        setValue('servicios', next, { shouldDirty: true, shouldValidate: true });
    };

    const toggleRestriccion = (restriccion: string) => {
        const next = restricciones.includes(restriccion)
            ? restricciones.filter((item) => item !== restriccion)
            : [...restricciones, restriccion];
        setValue('restricciones', next, { shouldDirty: true, shouldValidate: true });
    };

    return (
        <Modal visible={visible} animationType="none" transparent={true} onRequestClose={onClose}>
            <Animated.View
                style={[styles.overlay, overlayAnimatedStyle]}
                accessibilityViewIsModal={true}
            >
                <Animated.View
                    ref={modalRef as any}
                    style={[
                        styles.container,
                        { backgroundColor: colors.background },
                        sheetAnimatedStyle,
                    ]}
                >
                    {/* Barra de arrastre visual */}
                    <View style={[styles.dragPill, { backgroundColor: isDark ? palette.gray700 : palette.gray300 }]} />

                    <View style={styles.header}>
                        <Text style={[styles.titulo, { color: colors.textPrimary }]} accessibilityRole="header">
                            Filtros UniRoomie
                        </Text>
                        <AnimatedPressable
                            onPress={onClose}
                            style={styles.btnClose}
                            accessibilityLabel="Cerrar filtros"
                        >
                            <MaterialCommunityIcons name="close" size={24} color={colors.textSecondary} />
                        </AnimatedPressable>
                    </View>

                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                        {/* Precio Máximo */}
                        <Text style={[styles.label, { color: colors.textPrimary }]}>Precio Máximo (MXN)</Text>
                        <Controller
                            control={control}
                            name="precioMax"
                            render={({ field: { onBlur, onChange, value } }) => (
                                <View
                                    style={[
                                        styles.inputContainer,
                                        {
                                            backgroundColor: colors.cardBackground,
                                            borderColor: errors.precioMax
                                                ? colors.error
                                                : isPrecioFocused
                                                    ? colors.buttonMain
                                                    : colors.border,
                                            borderWidth: isPrecioFocused ? 2 : 1,
                                        },
                                    ]}
                                >
                                    <Text style={[styles.currencySymbol, { color: colors.textSecondary }]}>$</Text>
                                    <TextInput
                                        ref={precioInputRef}
                                        style={[styles.input, { color: colors.textPrimary }]}
                                        placeholder="Ej: 4500"
                                        accessibilityLabel="Precio máximo en pesos mexicanos"
                                        placeholderTextColor={colors.textSecondary}
                                        keyboardType="numeric"
                                        value={value}
                                        onChangeText={onChange}
                                        onFocus={() => setIsPrecioFocused(true)}
                                        onBlur={() => {
                                            setIsPrecioFocused(false);
                                            onBlur();
                                        }}
                                    />
                                </View>
                            )}
                        />
                        {errors.precioMax?.message ? (
                            <Text
                                style={[styles.errorText, { color: colors.error }]}
                                accessibilityLiveRegion="polite"
                            >
                                {errors.precioMax.message}
                            </Text>
                        ) : null}

                        {/* Distancia */}
                        <Text style={[styles.label, { color: colors.textPrimary }]}>Distancia máxima al Tec</Text>
                        <View style={styles.grid}>
                            {[1, 2, 3, 5].map(d => {
                                const activo = distanciaChip === d && distanciaManual === '';
                                return (
                                    <AnimatedPressable
                                        key={d}
                                        scaleTo={0.94}
                                        accessibilityRole="button"
                                        accessibilityState={{ selected: activo }}
                                        accessibilityLabel={`Distancia máxima ${d} kilómetros`}
                                        style={[
                                            styles.chip,
                                            { backgroundColor: colors.cardBackground, borderColor: colors.border },
                                            activo && { backgroundColor: colors.buttonMain, borderColor: colors.buttonMain },
                                        ]}
                                        onPress={() => {
                                            if (activo) {
                                                setValue('distanciaChip', 5, { shouldDirty: true });
                                            } else {
                                                setValue('distanciaChip', d, { shouldDirty: true });
                                                setValue('distanciaManual', '', { shouldDirty: true });
                                            }
                                        }}
                                    >
                                        <Text style={[styles.chipText, { color: colors.textSecondary }, activo && styles.whiteText]}>
                                            {d} km
                                        </Text>
                                    </AnimatedPressable>
                                );
                            })}
                        </View>

                        <View style={styles.manualContainer}>
                            <Text style={[styles.manualLabel, { color: colors.textSecondary }]}>O escribe km:</Text>
                            <Controller
                                control={control}
                                name="distanciaManual"
                                render={({ field: { onBlur, onChange, value } }) => (
                                    <TextInput
                                        ref={distanciaInputRef}
                                        style={[
                                            styles.inputManual,
                                            {
                                                backgroundColor: colors.cardBackground,
                                                color: colors.textPrimary,
                                                borderColor: errors.distanciaManual
                                                    ? colors.error
                                                    : isDistanciaFocused || value !== ''
                                                        ? colors.buttonMain
                                                        : colors.border,
                                                borderWidth: isDistanciaFocused ? 2 : 1,
                                            },
                                        ]}
                                        placeholder="1.5 km"
                                        accessibilityLabel="Distancia personalizada en kilómetros"
                                        placeholderTextColor={colors.textSecondary}
                                        keyboardType="numeric"
                                        value={value}
                                        onChangeText={onChange}
                                        onFocus={() => setIsDistanciaFocused(true)}
                                        onBlur={() => {
                                            setIsDistanciaFocused(false);
                                            onBlur();
                                        }}
                                    />
                                )}
                            />
                        </View>
                        {errors.distanciaManual?.message ? (
                            <Text
                                style={[styles.errorText, { color: colors.error }]}
                                accessibilityLiveRegion="polite"
                            >
                                {errors.distanciaManual.message}
                            </Text>
                        ) : null}

                        {/* Calificación Mínima */}
                        <Text style={[styles.label, { color: colors.textPrimary }]}>Calificación mínima</Text>
                        <View style={styles.grid}>
                            {[1, 2, 3, 4, 5].map(s => {
                                const activo = estrellasMin === s;
                                return (
                                    <AnimatedPressable
                                        key={s}
                                        scaleTo={0.94}
                                        accessibilityRole="button"
                                        accessibilityState={{ selected: activo }}
                                        accessibilityLabel={`Mínimo ${s} estrellas`}
                                        style={[
                                            styles.chip,
                                            { backgroundColor: colors.cardBackground, borderColor: colors.border },
                                            activo && { backgroundColor: colors.buttonMain, borderColor: colors.buttonMain },
                                        ]}
                                        onPress={() => setValue(
                                            'calificacionMin',
                                            estrellasMin === s ? 0 : s,
                                            { shouldDirty: true, shouldValidate: true },
                                        )}
                                    >
                                        <View style={styles.starContainer}>
                                            <Text style={[styles.chipText, { color: colors.textSecondary }, activo && styles.whiteText]}>
                                                {s}
                                            </Text>
                                            <MaterialCommunityIcons name="star" size={14} color={activo ? palette.white : palette.warningStrong} />
                                        </View>
                                    </AnimatedPressable>
                                );
                            })}
                        </View>

                        {/* Servicios / Amenidades */}
                        <Text style={[styles.label, { color: colors.textPrimary }]}>Servicios incluidos</Text>
                        <View style={styles.cardsGrid}>
                            {SERVICIOS_DISPONIBLES.map(s => {
                                const activo = servicios.includes(s);
                                return (
                                    <AnimatedPressable
                                        key={s}
                                        scaleTo={0.94}
                                        accessibilityRole="checkbox"
                                        accessibilityState={{ checked: activo }}
                                        accessibilityLabel={`Servicio ${s}`}
                                        style={[
                                            styles.cardUI,
                                            { backgroundColor: isDark ? colors.cardBackground : palette.white, borderColor: colors.border },
                                            activo && { borderColor: colors.buttonMain, backgroundColor: isDark ? colors.cardBackground : palette.infoSoft },
                                        ]}
                                        onPress={() => toggleServicio(s)}
                                    >
                                        <MaterialCommunityIcons
                                            name={(SERVICIOS_ICONS[s] || "check-circle") as any}
                                            size={28}
                                            color={activo ? colors.buttonMain : colors.textSecondary}
                                        />
                                        <Text style={[styles.cardUITexto, { color: colors.textSecondary }, activo && { color: colors.buttonMain }]}>
                                            {s}
                                        </Text>
                                    </AnimatedPressable>
                                );
                            })}
                        </View>

                        {/* Restricciones */}
                        <Text style={[styles.label, { color: colors.textPrimary }]}>Restricciones</Text>
                        <View style={styles.cardsGrid}>
                            {RESTRICCIONES_LISTA.map(r => {
                                const activo = restricciones.includes(r);
                                return (
                                    <AnimatedPressable
                                        key={r}
                                        scaleTo={0.94}
                                        accessibilityRole="checkbox"
                                        accessibilityState={{ checked: activo }}
                                        accessibilityLabel={`Restricción ${r}`}
                                        style={[
                                            styles.cardUI,
                                            { backgroundColor: isDark ? colors.cardBackground : palette.white, borderColor: colors.border },
                                            activo && { borderColor: palette.error, backgroundColor: isDark ? colors.cardBackground : palette.errorSoft },
                                        ]}
                                        onPress={() => toggleRestriccion(r)}
                                    >
                                        <MaterialCommunityIcons
                                            name={(RESTRICCIONES_ICONS[r] || "cancel") as any}
                                            size={28}
                                            color={activo ? palette.error : colors.textSecondary}
                                        />
                                        <Text style={[styles.cardUITexto, { color: colors.textSecondary }, activo && { color: palette.error }]}>
                                            {r}
                                        </Text>
                                    </AnimatedPressable>
                                );
                            })}
                        </View>
                    </ScrollView>

                    <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.background }]}>
                        <AnimatedPressable
                            style={[styles.btnAplicar, { backgroundColor: colors.buttonMain }]}
                            onPress={handleApply}
                            accessibilityLabel="Aplicar Filtros"
                        >
                            <Text style={styles.btnText}>Aplicar Filtros</Text>
                        </AnimatedPressable>
                    </View>
                </Animated.View>
            </Animated.View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: palette.overlay, justifyContent: 'flex-end' },
    container: { borderTopLeftRadius: 28, borderTopRightRadius: 28, height: '90%', paddingBottom: Platform.OS === 'ios' ? 40 : 20 },
    dragPill: { width: 36, height: 5, borderRadius: 2.5, alignSelf: 'center', marginTop: 12 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingTop: 16, paddingBottom: 12 },
    titulo: { fontSize: 22, fontWeight: 'bold' },
    btnClose: { padding: 4, borderRadius: 12 },
    scrollContent: { paddingHorizontal: 24, paddingBottom: 100 },
    label: { fontWeight: 'bold', fontSize: 16, marginTop: 24, marginBottom: 12 },
    inputContainer: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, borderWidth: 1, paddingHorizontal: 16, height: 54 },
    currencySymbol: { fontSize: 18, fontWeight: 'bold', marginRight: 6 },
    input: { flex: 1, fontSize: 16 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    chip: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1.5 },
    chipText: { fontWeight: '600' },
    whiteText: { color: palette.white },
    starContainer: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    manualContainer: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
    manualLabel: { fontSize: 14, fontWeight: '500' },
    inputManual: { width: 100, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, textAlign: 'center', fontSize: 14, fontWeight: '600' },
    errorText: { fontSize: 12, marginTop: 6 },
    cardsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
        marginTop: 4,
    },
    cardUI: {
        width: (SCREEN_WIDTH - 48 - 24) / 3,
        height: 90,
        borderRadius: 16,
        borderWidth: 1.5,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 6,
    },
    cardUITexto: {
        fontSize: 11,
        fontWeight: 'bold',
        marginTop: 6,
        textAlign: 'center',
    },
    footer: { paddingHorizontal: 24, paddingTop: 16, borderTopWidth: 1 },
    btnAplicar: { padding: 16, borderRadius: 14, alignItems: 'center' },
    btnText: { color: palette.white, fontSize: 16, fontWeight: 'bold' },
});
