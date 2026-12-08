import { palette } from '../theme/palette';
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Modal, Dimensions, Platform } from 'react-native';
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

export default function FiltrosModal({ visible, onApply, onClose, initialFilters }: any) {
    const [precioMax, setPrecioMax] = useState('');
    const [distanciaChip, setDistanciaChip] = useState(5);
    const [distanciaManual, setDistanciaManual] = useState('');
    const [servicios, setServicios] = useState<string[]>([]);
    const [restricciones, setRestricciones] = useState<string[]>([]);
    const [estrellasMin, setEstrellasMin] = useState(0);
    const [isPrecioFocused, setIsPrecioFocused] = useState(false);
    const [isDistanciaFocused, setIsDistanciaFocused] = useState(false);

    const { colors, isDark } = useTheme();
    const { reduceMotion, springSmooth, timingFast } = useMotionConfig();

    const overlayOpacity = useSharedValue(0);
    const sheetTranslateY = useSharedValue(reduceMotion ? 0 : SCREEN_HEIGHT * 0.25);

    useEffect(() => {
        if (visible && initialFilters) {
            setPrecioMax(initialFilters.precioMax === 99999 ? '' : initialFilters.precioMax?.toString() || '');
            setDistanciaChip(initialFilters.distanciaMax || 5);
            setServicios(initialFilters.servicios || []);
            setRestricciones(initialFilters.restricciones || []);
            setEstrellasMin(initialFilters.calificacionMin || 0);
        } else if (visible && !initialFilters) {
            setPrecioMax('');
            setDistanciaChip(5);
            setDistanciaManual('');
            setServicios([]);
            setRestricciones([]);
            setEstrellasMin(0);
        }

        if (visible) {
            overlayOpacity.value = withTiming(1, timingFast);
            sheetTranslateY.value = reduceMotion ? 0 : withSpring(0, springSmooth);
        } else {
            overlayOpacity.value = 0;
            sheetTranslateY.value = reduceMotion ? 0 : SCREEN_HEIGHT * 0.25;
        }
    }, [visible, initialFilters, reduceMotion, springSmooth, timingFast]);

    const overlayAnimatedStyle = useAnimatedStyle(() => ({
        opacity: overlayOpacity.value,
    }));

    const sheetAnimatedStyle = useAnimatedStyle(() => ({
        transform: [{ translateY: reduceMotion ? 0 : sheetTranslateY.value }],
    }));

    const handleApply = () => {
        const distFinal = distanciaManual !== '' ? parseFloat(distanciaManual) : distanciaChip;
        onApply({
            precioMax: precioMax ? parseInt(precioMax) : 99999,
            distanciaMax: distFinal,
            servicios,
            restricciones,
            calificacionMin: estrellasMin,
        });
    };

    const toggleServicio = (s: string) => {
        setServicios(prev => prev.includes(s) ? prev.filter(i => i !== s) : [...prev, s]);
    };

    const toggleRestriccion = (r: string) => {
        setRestricciones(prev => prev.includes(r) ? prev.filter(i => i !== r) : [...prev, r]);
    };

    return (
        <Modal visible={visible} animationType="none" transparent={true} onRequestClose={onClose}>
            <Animated.View
                style={[styles.overlay, overlayAnimatedStyle]}
                accessibilityViewIsModal={true}
            >
                <Animated.View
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
                        <View
                            style={[
                                styles.inputContainer,
                                {
                                    backgroundColor: colors.cardBackground,
                                    borderColor: isPrecioFocused ? colors.buttonMain : colors.border,
                                    borderWidth: isPrecioFocused ? 2 : 1,
                                },
                            ]}
                        >
                            <Text style={[styles.currencySymbol, { color: colors.textSecondary }]}>$</Text>
                            <TextInput
                                style={[styles.input, { color: colors.textPrimary }]}
                                placeholder="Ej: 4500"
                                accessibilityLabel="Precio máximo en pesos mexicanos"
                                placeholderTextColor={colors.textSecondary}
                                keyboardType="numeric"
                                value={precioMax}
                                onChangeText={setPrecioMax}
                                onFocus={() => setIsPrecioFocused(true)}
                                onBlur={() => setIsPrecioFocused(false)}
                            />
                        </View>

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
                                                setDistanciaChip(5);
                                            } else {
                                                setDistanciaChip(d);
                                                setDistanciaManual('');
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
                            <TextInput
                                style={[
                                    styles.inputManual,
                                    {
                                        backgroundColor: colors.cardBackground,
                                        color: colors.textPrimary,
                                        borderColor: isDistanciaFocused || distanciaManual !== '' ? colors.buttonMain : colors.border,
                                        borderWidth: isDistanciaFocused ? 2 : 1,
                                    },
                                ]}
                                placeholder="1.5 km"
                                accessibilityLabel="Distancia personalizada en kilómetros"
                                placeholderTextColor={colors.textSecondary}
                                keyboardType="numeric"
                                value={distanciaManual}
                                onChangeText={setDistanciaManual}
                                onFocus={() => setIsDistanciaFocused(true)}
                                onBlur={() => setIsDistanciaFocused(false)}
                            />
                        </View>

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
                                        onPress={() => setEstrellasMin(prev => prev === s ? 0 : s)}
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
