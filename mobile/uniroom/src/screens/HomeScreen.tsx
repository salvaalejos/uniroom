import { palette } from '../theme/palette';
import { View, Text, Image, TouchableOpacity, StyleSheet, ScrollView, Modal, Dimensions, ActivityIndicator, TextInput } from "react-native"
import { useState, useRef, useEffect, useCallback } from "react"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons"
import { useTheme } from "../context/ThemeContext"
import { useCustomAlert } from "../context/AlertContext"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { obtenerRentaActual, cancelarRenta, crearCalificacion } from "../services/api"
import { socketService } from "../services/websocketService"
import { API_BASE_URL } from "../config"
import { getMediaUri } from "../utils/getMediaUri"
import { GaleriaVideoItem } from "../components/GaleriaVideoItem"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withRepeat,
    withSequence,
    withTiming,
    cancelAnimation,
} from "react-native-reanimated"
import { ConfirmModal } from "../components/ConfirmModal"
import { RatingStars } from "../components/RatingStars"
import { SectionHeader } from "../components/SectionHeader"
import { useMotionConfig } from "../hooks/useMotionConfig"
import { FadeInView } from "../components/motion/FadeInView"
import { AnimatedPressable } from "../components/motion/AnimatedPressable"

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get("window")
const ANFITRION = require("../default_images/anfi.jpg")

const HomeScreen = ({ navigation, route }: { navigation?: any; route?: any }) => {
    const insets = useSafeAreaInsets()
    const { colors, isDark } = useTheme()
    const { showAlert } = useCustomAlert()
    const { reduceMotion } = useMotionConfig()

    const activeDotScale = useSharedValue(1)

    useEffect(() => {
        if (reduceMotion) {
            cancelAnimation(activeDotScale)
            activeDotScale.value = 1
            return
        }
        activeDotScale.value = withRepeat(
            withSequence(
                withTiming(1.35, { duration: 850 }),
                withTiming(1, { duration: 850 })
            ),
            -1,
            true
        )
        return () => cancelAnimation(activeDotScale)
    }, [reduceMotion])

    const activeDotAnimatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: reduceMotion ? 1 : activeDotScale.value }],
    }))
    
    const userId = route?.params?.userId
    const token = route?.params?.token
    const queryClient = useQueryClient()

    const [imagenActual, setImagenActual] = useState(0)
    const [menuVisible, setMenuVisible] = useState(false)
    const [modalCancelarVisible, setModalCancelarVisible] = useState(false)
    const [galeriaVisible, setGaleriaVisible] = useState(false)
    const [mediaActual, setMediaActual] = useState(0)
    const [cancelando, setCancelando] = useState(false)
    const [modalCalificacionVisible, setModalCalificacionVisible] = useState(false)
    const [modalOmitirVisible, setModalOmitirVisible] = useState(false)
    const [rating, setRating] = useState(0)
    const [comentario, setComentario] = useState("")
    const [enviando, setEnviando] = useState(false)

    const { data: rentaActual, isLoading: cargando } = useQuery({
        queryKey: ['rentaActual', userId],
        queryFn: async () => {
            let currentUserId = userId
            if (!currentUserId) {
                currentUserId = await AsyncStorage.getItem('userId')
            }
            if (!currentUserId) return null
            const data = await obtenerRentaActual(currentUserId)
            return data.rentaActual
        },
        enabled: !!userId,
    })

    const media = rentaActual?.media || []

    const mutationCancelar = useMutation({
        mutationFn: () => cancelarRenta(userId),
        onMutate: () => setCancelando(true),
        onSuccess: () => {
            setModalCancelarVisible(false)
            setRating(0)
            setComentario("")
            setModalCalificacionVisible(true)
        },
        onError: (error: any) => {
            showAlert({ title: "Error", message: error.message, type: "error" })
        },
        onSettled: () => setCancelando(false),
    })

    const mutationCalificar = useMutation({
        mutationFn: (data: any) => crearCalificacion(data),
        onMutate: () => setEnviando(true),
        onSuccess: () => {
            setModalCalificacionVisible(false)
            setModalOmitirVisible(false)
            queryClient.invalidateQueries({ queryKey: ['rentaActual', userId] })
        },
        onError: (error: any) => {
            console.error("Error enviando calificación:", error)
            queryClient.invalidateQueries({ queryKey: ['rentaActual', userId] })
        },
        onSettled: () => setEnviando(false),
    })

    const galeriaScrollRef = useRef<ScrollView>(null)

    useEffect(() => {
        if (galeriaVisible) {
            setTimeout(() => {
                galeriaScrollRef.current?.scrollTo({ x: mediaActual * SCREEN_WIDTH, animated: false })
            }, 50)
        }
    }, [galeriaVisible])

    useEffect(() => {
        if (galeriaVisible) {
            galeriaScrollRef.current?.scrollTo({ x: mediaActual * SCREEN_WIDTH, animated: true })
        }
    }, [mediaActual])

    const refreshRenta = useCallback(() => {
        if (userId) queryClient.invalidateQueries({ queryKey: ['rentaActual', userId] })
    }, [userId, queryClient])

    useEffect(() => {
        const unsubscribe = navigation.addListener('focus', refreshRenta)
        socketService.on('renta_confirmada_estudiante', (data) => {
            console.log("Renta confirmada recibida vía WebSocket:", data)
            refreshRenta()
        })
        return () => {
            unsubscribe()
            socketService.off('renta_confirmada_estudiante')
        }
    }, [userId, navigation, refreshRenta])

    const handleCancelarRenta = () => {
        mutationCancelar.mutate()
    }

    const handleEnviarCalificacion = () => {
        if (rating === 0) {
            setEnviando(false)
            setModalCalificacionVisible(false)
            setModalOmitirVisible(false)
            queryClient.invalidateQueries({ queryKey: ['rentaActual', userId] })
            return
        }
        mutationCalificar.mutate({
            id_inmueble: rentaActual.id_inmueble,
            calificacion: rating,
            comentario: comentario || undefined,
        })
    }

    if (cargando) {
        return (
            <View style={[styles.container, { paddingTop: insets.top, justifyContent: "center", alignItems: "center", backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.buttonMain || palette.brandOrange} />
            </View>
        )
    }

    // Sin renta activa
    if (!rentaActual) {
        return (
            <View style={[styles.container, { paddingTop: insets.top, backgroundColor: colors.background }]}>
                <FadeInView delay={30} translateY={16} scaleFrom={0.96} style={styles.sinRentaContainer}>
                    <MaterialCommunityIcons name="home-outline" size={80} color={isDark ? palette.gray700 : palette.gray400} />
                    <Text style={[styles.sinRentaTitulo, { color: colors.textPrimary }]} accessibilityRole="header">No tienes una renta activa</Text>
                    <Text style={[styles.sinRentaSub, { color: colors.textSecondary }]}>Explora el mapa para encontrar tu próximo hogar</Text>
                    <AnimatedPressable
                        style={[styles.btnExplorar, { backgroundColor: colors.buttonMain }]}
                        onPress={() => navigation?.navigate?.("Navigator", { screen: "Inmuebles" })}
                        accessibilityLabel="Explorar inmuebles en el mapa"
                    >
                        <MaterialCommunityIcons name="map-search" size={20} color={palette.white} />
                        <Text style={styles.btnExplorarTexto}>Explorar inmuebles</Text>
                    </AnimatedPressable>
                </FadeInView>
            </View>
        )
    }

    return (
        <View style={[styles.container, { paddingTop: insets.top, backgroundColor: colors.background }]}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
                {/* Header con imagen de fondo */}
                <FadeInView delay={10} translateY={-10} style={styles.headerAzul}>
                    {media.length > 0 && (
                        <TouchableOpacity
                            style={{ position: "absolute", width: "100%", height: "100%" }}
                            onPress={() => { setMediaActual(0); setGaleriaVisible(true) }}
                            activeOpacity={0.9}
                            accessibilityRole="button"
                            accessibilityLabel="Ver galería de imágenes de tu renta actual"
                        >
                            <Image source={getMediaUri(media[0].src)} style={styles.headerImagen} />
                        </TouchableOpacity>
                    )}

                    <View style={styles.headerOverlay} pointerEvents="none" />
                    <View style={styles.headerContenido}>
                        <View style={styles.headerTopRow}>
                            <Text style={styles.headerLbl}>Mi renta actual</Text>
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                                <View style={styles.badge} accessible={true} accessibilityLabel="Estado de renta: Activa">
                                    <Animated.View style={[styles.badgeDot, activeDotAnimatedStyle]} />
                                    <Text style={styles.badgeTxt}>Activa</Text>
                                </View>
                                <TouchableOpacity
                                    onPress={() => setMenuVisible(!menuVisible)}
                                    accessibilityRole="button"
                                    accessibilityLabel="Opciones de contrato de renta"
                                >
                                    <MaterialCommunityIcons name="dots-vertical" size={25} color={palette.whiteFull} />
                                </TouchableOpacity>
                            </View>
                        </View>
                        <Text style={styles.headerTitulo} accessibilityRole="header">{rentaActual.titulo}</Text>
                        <Text style={styles.headerSub}>
                            ${rentaActual.precio_mensual.toLocaleString("es-MX")} / mes
                        </Text>
                    </View>

                    {/* Menú desplegable */}
                    {menuVisible && (
                        <FadeInView duration={160} translateY={-6} scaleFrom={0.95} style={[styles.menuDesplegable, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                            <TouchableOpacity
                                style={styles.menuItem}
                                accessibilityRole="button"
                                accessibilityLabel="Cancelar contrato de renta"
                                onPress={() => {
                                    setMenuVisible(false)
                                    setModalCancelarVisible(true)
                                }}
                            >
                                <MaterialCommunityIcons name="delete-outline" size={15} color={palette.error} />
                                <Text style={styles.menuItemTxt}>Cancelar contrato de renta</Text>
                            </TouchableOpacity>
                        </FadeInView>
                    )}
                </FadeInView>

                <View style={[styles.body, { backgroundColor: colors.background }]}>
                    {/* Miniaturas */}
                    {media.length > 1 && (
                        <FadeInView delay={60} translateY={12} style={styles.galeriaRow}>
                            {media.slice(1, 3).map((item: any, i: number) => (
                                <AnimatedPressable key={i} style={{ flex: 1 }} scaleTo={0.97} onPress={() => { setMediaActual(i + 1); setGaleriaVisible(true) }} accessibilityLabel={`Abrir multimedia ${i + 2}`}>
                                    {item.tipo === "imagen" ? (
                                        <Image source={getMediaUri(item.src)} style={styles.imgMiniatura} />
                                    ) : (
                                        <View style={[styles.imgMiniatura, styles.imgSmVideo]}>
                                            <MaterialCommunityIcons name="play-circle" size={22} color={palette.white} />
                                        </View>
                                    )}
                                </AnimatedPressable>
                            ))}
                        </FadeInView>
                    )}

                    {/* Contrato */}
                    <FadeInView delay={110} translateY={12} style={styles.cardVacio}>
                        <SectionHeader title="Contrato" isUppercase={true} />
                        <View style={styles.timeline}>
                            <View style={styles.tlItem}>
                                <View style={styles.tlLeft}>
                                    <View style={[styles.tlDot, { backgroundColor: colors.buttonMain }]} />
                                    <View style={[styles.tlLinea, { backgroundColor: isDark ? colors.border : palette.gray400 }]} />
                                </View>
                                <View style={styles.tlContent}>
                                    <Text style={[styles.tlLbl, { color: colors.textSecondary }]}>Inicio</Text>
                                    <Text style={[styles.tlVal, { color: colors.textPrimary }]}>{rentaActual.fecha_inicio_str}</Text>
                                </View>
                            </View>
                            <View style={styles.tlItem}>
                                <View style={styles.tlLeft}>
                                    <View style={[styles.tlDot, styles.tlDotFin, { borderColor: colors.buttonMain }]} />
                                </View>
                                <View style={styles.tlContent}>
                                    <Text style={[styles.tlLbl, { color: colors.textSecondary }]}>Fin</Text>
                                    <Text style={[styles.tlVal, { color: colors.textPrimary }]}>{rentaActual.fecha_fin_str}</Text>
                                    <View style={[styles.tlPill, { backgroundColor: isDark ? colors.backgroundSecondary : palette.infoSoft }]}>
                                        <MaterialCommunityIcons name="clock-outline" size={11} color={colors.buttonMain || palette.brandOrange} />
                                        <Text style={[styles.tlPillTxt, { color: colors.buttonMain || palette.brandOrange }]}>{rentaActual.dias_restantes} días restantes</Text>
                                    </View>
                                </View>
                            </View>
                        </View>
                    </FadeInView>

                    {/* Arrendador */}
                    <FadeInView delay={160} translateY={12} style={[styles.cardDouble, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                        <View style={{ flex: 1 }}>
                            <SectionHeader title="Arrendador" isUppercase={true} />
                            <View style={styles.arrenRow}>
                                {rentaActual.arrendador.foto ? (
                                    <Image
                                        source={{ uri: rentaActual.arrendador.foto.startsWith("http") ? rentaActual.arrendador.foto : `${API_BASE_URL}${rentaActual.arrendador.foto}` }}
                                        style={styles.avatar}
                                    />
                                ) : (
                                    <Image source={ANFITRION} style={styles.avatar} />
                                )}
                                <View>
                                    <Text style={[styles.arrenNombre, { color: colors.textPrimary }]}>{rentaActual.arrendador.nombre}</Text>
                                    <Text style={[styles.arrenSub, { color: colors.textSecondary }]}>Arrendador verificado</Text>
                                </View>
                            </View>
                        </View>
                        <View style={{ flex: 1, alignItems: "flex-end" }}>
                            <SectionHeader title="Contactar:" isUppercase={true} style={{ marginBottom: 4 }} />
                            <Text style={[styles.contactarVal, { color: colors.buttonMain || palette.brandOrange }]}>{rentaActual.arrendador.numero_contacto || "Sin teléfono"}</Text>
                        </View>
                    </FadeInView>

                    {/* Servicios */}
                    {rentaActual.servicios && rentaActual.servicios.length > 0 && (
                        <FadeInView delay={210} translateY={12} style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                            <SectionHeader title="Servicios incluidos" isUppercase={true} />
                            <View style={styles.chips}>
                                {rentaActual.servicios.map((s: any, i: number) => (
                                    <View key={i} style={[styles.chip, { backgroundColor: isDark ? colors.backgroundSecondary : palette.infoSoft }]}>
                                        <Text style={[styles.chipTxt, { color: colors.buttonMain || palette.brandOrange }]}>{typeof s === "object" ? s.nombre : s}</Text>
                                    </View>
                                ))}
                            </View>
                        </FadeInView>
                    )}

                    {/* Reglas */}
                    {rentaActual.restricciones && rentaActual.restricciones.length > 0 && (
                        <FadeInView delay={260} translateY={12} style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                            <SectionHeader title="Reglas de la vivienda" isUppercase={true} />
                            <View style={styles.chips}>
                                {rentaActual.restricciones.map((r: any, i: number) => (
                                    <View key={i} style={[styles.chip, styles.chipRegla, { backgroundColor: isDark ? palette.darkErrorSurfaceAlt : palette.errorSoft }]}>
                                        <Text style={[styles.chipTxt, styles.chipTxtRegla, { color: palette.error }]}>{typeof r === "object" ? r.nombre : r}</Text>
                                    </View>
                                ))}
                            </View>
                        </FadeInView>
                    )}
                </View>
            </ScrollView>

            {/* Galeria modal */}
            <Modal visible={galeriaVisible} transparent animationType="fade">
                <View style={{ flex: 1, backgroundColor: palette.overlayStrong, justifyContent: "center" }}>
                    <TouchableOpacity
                        onPress={() => setGaleriaVisible(false)}
                        style={{ position: "absolute", top: insets.top + 16, right: 16, zIndex: 10 }}
                    >
                        <MaterialCommunityIcons name="close" size={28} color={palette.white} />
                    </TouchableOpacity>
                    <Text style={{ color: palette.whiteOverlay, textAlign: "center",
                        position: "absolute", top: insets.top + 20, alignSelf: "center", fontSize: 13 }}>
                        {mediaActual + 1} / {media.length}
                    </Text>
                    <ScrollView
                        ref={galeriaScrollRef}
                        horizontal pagingEnabled showsHorizontalScrollIndicator={false}
                        onMomentumScrollEnd={(e) => {
                            const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH)
                            setMediaActual(idx)
                        }}
                    >
                        {media.map((item: any, i: number) => (
                            <View key={i} style={{ width: SCREEN_WIDTH, justifyContent: "center", alignItems: "center" }}>
                                {item.tipo === "imagen" ? (
                                    <Image source={getMediaUri(item.src)} style={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT * 0.6, resizeMode: "contain" }} />
                                ) : (
                                    <GaleriaVideoItem src={item.src} />
                                )}
                            </View>
                        ))}
                    </ScrollView>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}
                        style={{ position: "absolute", bottom: insets.bottom + 20 }}
                        contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
                    >
                        {media.map((item: any, i: number) => (
                            <TouchableOpacity key={i} onPress={() => setMediaActual(i)}>
                                {item.tipo === "imagen" ? (
                                    <Image source={getMediaUri(item.src)} style={{
                                        width: 56, height: 56, borderRadius: 8, resizeMode: "cover",
                                        borderWidth: mediaActual === i ? 2 : 0, borderColor: palette.white
                                    }} />
                                ) : (
                                    <View style={{ width: 56, height: 56, borderRadius: 8, backgroundColor: palette.brandNavy,
                                        justifyContent: "center", alignItems: "center",
                                        borderWidth: mediaActual === i ? 2 : 0, borderColor: palette.white }}>
                                        <MaterialCommunityIcons name="play-circle" size={20} color={palette.white} />
                                    </View>
                                )}
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                </View>
            </Modal>

            <ConfirmModal
                visible={modalCancelarVisible}
                title="¿Cancelar contrato?"
                description="Esta acción cancelará tu contrato activo. El inmueble quedará disponible nuevamente."
                icon="alert-circle-outline"
                iconColor={palette.white}
                iconBackgroundColor={colors.error || palette.error}
                primaryButtonText="Sí, cancelar contrato"
                primaryButtonColor={colors.error || palette.error}
                onPrimaryPress={handleCancelarRenta}
                isPrimaryLoading={cancelando}
                secondaryButtonText="Volver"
                onSecondaryPress={() => setModalCancelarVisible(false)}
            />

            {/* Modal calificación */}
            <Modal visible={modalCalificacionVisible} transparent animationType="fade">
                <View style={styles.ratingOverlay}>
                    <View style={[styles.ratingCard, { backgroundColor: colors.cardBackground }]}>
                        <TouchableOpacity
                            style={styles.ratingSkipBtn}
                            onPress={() => setModalOmitirVisible(true)}
                        >
                            <Text style={[styles.ratingSkipBtnText, { color: colors.buttonMain }]}>Omitir</Text>
                        </TouchableOpacity>

                        <Text style={[styles.ratingTitle, { color: colors.textPrimary }]}>¿Cómo calificas tu experiencia?</Text>

                        <RatingStars 
                            rating={rating} 
                            onChange={setRating} 
                            readonly={false} 
                            size={40} 
                        />

                        <TextInput
                            style={[styles.ratingInput, { backgroundColor: colors.backgroundSecondary, color: colors.textPrimary, borderColor: colors.border }]}
                            placeholder="Cuéntanos tu experiencia (opcional)"
                            placeholderTextColor={colors.textSecondary}
                            value={comentario}
                            onChangeText={setComentario}
                            multiline
                            numberOfLines={4}
                            textAlignVertical="top"
                        />

                        <TouchableOpacity
                            style={[styles.ratingSubmitBtn, { backgroundColor: colors.buttonMain }, enviando && { opacity: 0.7 }]}
                            onPress={handleEnviarCalificacion}
                            disabled={enviando}
                        >
                            {enviando ? (
                                <ActivityIndicator color={palette.white} />
                            ) : (
                                <Text style={styles.ratingSubmitBtnText}>Enviar calificación</Text>
                            )}
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            <ConfirmModal
                visible={modalOmitirVisible}
                title="¿Seguro que deseas omitir?"
                description="Tu opinión puede ayudar a más usuarios"
                icon="comment-text-outline"
                iconColor={colors.buttonMain}
                iconBackgroundColor="transparent"
                primaryButtonText="Continuar sin reseña"
                onPrimaryPress={() => {
                    setModalCalificacionVisible(false)
                    setModalOmitirVisible(false)
                    queryClient.invalidateQueries({ queryKey: ['rentaActual', userId] })
                }}
                secondaryButtonText="Volver"
                onSecondaryPress={() => setModalOmitirVisible(false)}
            />
        </View>
    )
}

export default HomeScreen

const styles = StyleSheet.create({
    container: { flex: 1 },
    sinRentaContainer: { flex: 1, justifyContent: "center", alignItems: "center", padding: 32 },
    sinRentaTitulo: { fontSize: 22, fontWeight: "800", marginTop: 16, textAlign: "center" },
    sinRentaSub: { fontSize: 15, marginTop: 8, textAlign: "center", marginBottom: 24 },
    btnExplorar: { flexDirection: "row", borderRadius: 24, paddingVertical: 14, paddingHorizontal: 28, alignItems: "center", gap: 10 },
    btnExplorarTexto: { color: palette.white, fontWeight: "700", fontSize: 16 },
    headerAzul: { height: SCREEN_HEIGHT * 0.35, backgroundColor: palette.brandOrange, overflow: "hidden", borderBottomLeftRadius: 28, borderBottomRightRadius: 28, elevation: 5, shadowColor: palette.black, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.1, shadowRadius: 12 },
    headerImagen: { position: "absolute", width: "100%", height: "100%", resizeMode: "cover" },
    headerOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: palette.brandNavy, opacity: 0.5 },
    headerContenido: { position: "absolute", bottom: 28, left: 20, right: 20 },
    headerTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
    headerLbl: { fontSize: 16, color: palette.whiteHigh, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase" },
    badge: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: palette.whiteSoftStrong, borderRadius: 20, paddingVertical: 3, paddingHorizontal: 9 },
    badgeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: palette.success },
    badgeTxt: { fontSize: 15, color: palette.white, fontWeight: "600" },
    headerTitulo: { fontSize: 25, fontWeight: "800", color: palette.white, marginBottom: 4 },
    headerSub: { fontSize: 15, color: palette.whiteHigh },
    menuDesplegable: { position: "absolute", top: 44, right: 16, borderRadius: 10, paddingVertical: 6, borderWidth: 0.5, zIndex: 100, shadowColor: palette.black, shadowOpacity: 0.1, shadowRadius: 8, elevation: 6 },
    menuItem: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10, paddingHorizontal: 14 },
    menuItemTxt: { fontSize: 14, color: palette.error, fontWeight: "600" },
    body: { marginTop: -15, paddingHorizontal: 16, paddingTop: 24, paddingBottom: 16, gap: 14 },
    galeriaRow: { flexDirection: "row", gap: 8 },
    imgMiniatura: { height: 160, width: "100%", borderRadius: 14, resizeMode: "cover" },
    imgSmVideo: { backgroundColor: palette.brandNavy, justifyContent: "center", alignItems: "center" },
    cardVacio: { paddingHorizontal: 4, paddingVertical: 8, gap: 10 },
    card: { borderRadius: 24, padding: 20, gap: 10, borderWidth: 1, borderColor: palette.overlayHairline, shadowColor: palette.black, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.08, shadowRadius: 16, elevation: 4 },
    cardDouble: { borderRadius: 24, padding: 20, borderWidth: 1, borderColor: palette.overlayHairline, flexDirection: "row", alignItems: "flex-start", gap: 14, shadowColor: palette.black, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.08, shadowRadius: 16, elevation: 4 },
    cardLbl: { fontSize: 13, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase", marginBottom: 8 },
    timeline: { gap: 0 },
    tlItem: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
    tlLeft: { alignItems: "center", width: 16, flexShrink: 0, marginTop: 2 },
    tlDot: { width: 10, height: 10, borderRadius: 5 },
    tlDotFin: { backgroundColor: "transparent", borderWidth: 2, borderBottomWidth: 2, borderTopWidth: 2, borderLeftWidth: 2, borderRightWidth: 2 },
    tlLinea: { width: 2, flex: 1, minHeight: 30 },
    tlContent: { paddingBottom: 14, flex: 1 },
    tlLbl: { fontSize: 11, fontWeight: "700", letterSpacing: 0.6, textTransform: "uppercase" },
    tlVal: { fontSize: 14, fontWeight: "700", marginTop: 2, textTransform: "capitalize" },
    tlPill: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 20, paddingVertical: 3, paddingHorizontal: 8, alignSelf: "flex-start", marginTop: 6 },
    tlPillTxt: { fontSize: 11, fontWeight: "700" },
    arrenRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    avatar: { width: 38, height: 38, borderRadius: 19 },
    arrenNombre: { fontSize: 14, fontWeight: "700" },
    arrenSub: { fontSize: 11 },
    contactarLbl: { marginBottom: 4 },
    contactarVal: { fontSize: 12, fontWeight: "600" },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: { borderRadius: 20, paddingVertical: 4, paddingHorizontal: 10 },
    chipTxt: { fontSize: 12, fontWeight: "600" },
    chipRegla: { },
    chipTxtRegla: { },
    ratingOverlay: { flex: 1, backgroundColor: palette.overlay, justifyContent: "center", alignItems: "center", padding: 24 },
    ratingCard: { borderRadius: 20, padding: 24, width: "90%", alignItems: "center", gap: 16 },
    ratingSkipBtn: { position: "absolute", top: 16, right: 16 },
    ratingSkipBtnText: { fontSize: 14, fontWeight: "600" },
    ratingTitle: { fontSize: 18, fontWeight: "800", textAlign: "center" },
    ratingInput: { borderRadius: 12, padding: 14, width: "100%", minHeight: 90, fontSize: 14, borderWidth: 1 },
    ratingSubmitBtn: { borderRadius: 12, paddingVertical: 14, paddingHorizontal: 32, width: "100%", alignItems: "center" },
    ratingSubmitBtnText: { fontSize: 15, fontWeight: "700", color: palette.white },
})
