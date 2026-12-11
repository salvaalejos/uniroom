import { palette } from '../theme/palette';
// ─ Importes ─
import { View, Text, TextInput, Image, StyleSheet, ScrollView, TouchableOpacity, Dimensions, Alert } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useState, useRef, useEffect } from "react"
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons"
import { useNavigation } from "@react-navigation/native"
import { useVideoPlayer, VideoView } from "expo-video"
import { useTheme } from "../context/ThemeContext"
import AgendarCita from "./AgendarCita"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { API_BASE_URL } from "../config"
import { getMediaUri } from "../utils/getMediaUri"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { queryKeys } from "../query/keys"
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
} from "react-native-reanimated"
import { obtenerInmueble, cancelarCita, cancelarCitaPorInmueble } from "../services/api"
import { RatingStars } from "../components/RatingStars"
import { SectionHeader } from "../components/SectionHeader"
import { ConfirmModal } from "../components/ConfirmModal"
import { useMotionConfig } from "../hooks/useMotionConfig"
import { FadeInView } from "../components/motion/FadeInView"
import { AnimatedPressable } from "../components/motion/AnimatedPressable"

// ─ Constantes ─
const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get('window')

// Foto del anfitrion provisional
const ANFITRION = require("../default_images/anfi.jpg")
const DEFAULT_HOUSE = require("../default_images/fachada.jpg")

// ─ Componente ─
const InmuebleScreen = ({ visible: propVisible, onClose: propOnClose, inmueble: propInmueble, token: propToken, route }: any) => {

    const navigation = useNavigation<any>()
    const { colors, isDark } = useTheme()
    const queryClient = useQueryClient()

    // Obtener parámetros de navegación o de props
    const inmueble = route?.params?.inmueble || propInmueble
    const token = route?.params?.token || propToken
    const visible = route?.params ? true : propVisible
    const onClose = route?.params ? () => navigation.goBack() : propOnClose

    const insets = useSafeAreaInsets()
    const scrollRef = useRef<ScrollView>(null)

    const [favorito, setFavorito] = useState(false)
    const [imagenActual, setImagenActual] = useState(0)
    const [verComentarios, setVerComentarios] = useState(false)
    const [modalTarifaVisible, setModalTarifaVisible] = useState(false)
    const [modalRentarVisible, setModalRentarVisible] = useState(false)
    const [modalCancelarCitaVisible, setModalCancelarCitaVisible] = useState(false)

    const { reduceMotion, springBouncy } = useMotionConfig()
    const chevronRot = useSharedValue(0)

    useEffect(() => {
        chevronRot.value = reduceMotion ? (verComentarios ? 180 : 0) : withSpring(verComentarios ? 180 : 0, springBouncy)
    }, [verComentarios, reduceMotion, springBouncy])

    const chevronAnimatedStyle = useAnimatedStyle(() => ({
        transform: [{ rotate: `${chevronRot.value}deg` }],
    }))

    const { data: permisoData, refetch: refetchPermiso } = useQuery({
        queryKey: queryKeys.inmuebles.permiso(inmueble?.id_inmueble ?? 0),
        queryFn: () => obtenerInmueble(inmueble!.id_inmueble),
        enabled: !!inmueble?.id_inmueble,
        staleTime: 0,
        refetchOnMount: 'always',
    })

    const puedeRentar = permisoData?.puede_rentar ?? inmueble?.puede_rentar ?? false
    const yaEstáRentando = permisoData?.usuario_actualmente_rentando ?? inmueble?.usuario_actualmente_rentando ?? false
    const tieneCitaPendiente = permisoData?.tiene_cita_pendiente ?? inmueble?.tiene_cita_pendiente ?? false
    const estadoCitaActual = permisoData?.estado_cita_actual ?? inmueble?.estado_cita_actual ?? null
    const idCitaPendiente = permisoData?.id_cita_pendiente ?? inmueble?.id_cita_pendiente ?? null
    const esCitaCancelable = tieneCitaPendiente && (!estadoCitaActual || estadoCitaActual === "PENDIENTE")

    const cancelarCitaMutation = useMutation({
        mutationFn: async () => {
            if (idCitaPendiente) {
                await cancelarCita(idCitaPendiente)
            } else {
                await cancelarCitaPorInmueble(inmueble.id_inmueble)
            }
        },
        onSuccess: async () => {
            setModalCancelarCitaVisible(false)
            await refetchPermiso()
            queryClient.invalidateQueries({ queryKey: queryKeys.inmuebles.permiso(inmueble.id_inmueble) })
            queryClient.invalidateQueries({ queryKey: queryKeys.inmuebles.all })
            Alert.alert(
                "Solicitud cancelada",
                "Tu solicitud de cita pendiente fue cancelada. Ya puedes agendar una nueva visita si lo deseas."
            )
        },
        onError: (error: any) => {
            setModalCancelarCitaVisible(false)
            Alert.alert("Error", error.message || "No se pudo cancelar la solicitud de cita.")
        },
    })
    const cancelandoCita = cancelarCitaMutation.isPending

    const handleCancelarCitaPendiente = () => {
        if (cancelandoCita || !inmueble?.id_inmueble) return
        cancelarCitaMutation.mutate()
    }

    const textoCitaPendiente =
        estadoCitaActual === "ACEPTADA" || estadoCitaActual === "REAGENDADA"
            ? "Cita ya agendada"
            : estadoCitaActual === "REALIZADA"
            ? "En espera de decisión"
            : "Cita pendiente de aprobar"

    // Normalizar media (soporta tanto formato de MapScreen como objeto crudo del backend)
    const mediaList: any[] = inmueble?.media
        ? inmueble.media
        : inmueble?.imagenes && inmueble.imagenes.length > 0
            ? inmueble.imagenes.map((img: any) => {
                  const srcStr = typeof img === "string" ? img : img.imagen
                  const isVid = /\.(mp4|mov|avi|wmv)$/i.test(srcStr || "")
                  const fullUri = srcStr?.startsWith("http") ? srcStr : `${API_BASE_URL}${srcStr}`
                  return {
                      tipo: isVid ? "video" : "imagen",
                      src: isVid ? fullUri : { uri: fullUri }
                  }
              })
            : [{ tipo: "imagen", src: DEFAULT_HOUSE }]

    const esVideo = mediaList?.[imagenActual]?.tipo === "video"
    const videoSource = esVideo ? mediaList?.[imagenActual]?.src : null

    const player = useVideoPlayer(videoSource, player => {
        if (player && videoSource && visible) {
            player.loop = true
        }
    })

    useEffect(() => {
        if (!visible && player) {
            try {
                player.pause()
            } catch (e) {
                // Ignorar error al limpiar
            }
        }
    }, [visible, player])

    useEffect(() => {
        if (!visible) return

        if (esVideo && player && videoSource) {
            try {
                player.play()
            } catch (e) {
                console.log("Error al reproducir video:", e)
            }
        } else if (player) {
            try {
                player.pause()
            } catch (e) {
                // Ignorar
            }
        }

        return () => {
            if (player) {
                try {
                    player.pause()
                } catch (e) {
                    // Ignorar
                }
            }
        }
    }, [imagenActual, esVideo, player, videoSource, visible])

    if (!inmueble) return null

    const calificaciones = inmueble.calificaciones || permisoData?.calificaciones || []
    const ratingPromedio = calificaciones.length > 0
        ? (calificaciones.reduce((sum: number, c: any) => sum + c.calificacion, 0) / calificaciones.length)
        : 0
    const totalOpiniones = calificaciones.length
    const reseñasConComentario = calificaciones.filter((c: any) => c.descripcion && c.descripcion.trim().length > 0)

    const anfitrionNombre = inmueble.anfitrion || (inmueble.arrendador ? `${inmueble.arrendador.nombre} ${inmueble.arrendador.apellidos}` : "Arrendador UniRoom")
    const anfitrionFoto = inmueble.fotoAnfitrion || (inmueble.arrendador?.foto ? getMediaUri(inmueble.arrendador.foto) : ANFITRION)
    const ubicacionTexto = inmueble.ubicacion || "Morelia, Michoacán"

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Botones estáticos superiores */}
            <AnimatedPressable
                style={[styles.btnCerrar, { top: insets.top + 16, backgroundColor: colors.background }]}
                onPress={onClose}
                accessibilityLabel="Volver al mapa"
            >
                <MaterialCommunityIcons name="chevron-left" size={28} color={colors.textPrimary}/>
            </AnimatedPressable>

            <ScrollView bounces={false} showsVerticalScrollIndicator={false}>
                {/* Galeria */}
                <View style={styles.galeriaContainer}>
                    <ScrollView
                        ref={scrollRef}
                        horizontal
                        pagingEnabled
                        showsHorizontalScrollIndicator={false}
                        onMomentumScrollEnd={(e) => {
                            const index = Math.round(e.nativeEvent.contentOffset.x / e.nativeEvent.layoutMeasurement.width)
                            setImagenActual(index)
                        }}
                    >
                        {mediaList.map((item: any, i: number) => (
                            item.tipo === "imagen" ? (
                                <Image key={i} source={item.src} style={styles.imagenPrincipal}/>
                            ) : (
                                <VideoView
                                    key={i}
                                    player={player}
                                    style={styles.imagenPrincipal}
                                    nativeControls
                                    contentFit="cover"
                                />
                            )
                        ))}
                    </ScrollView>

                    {/* Miniaturas */}
                    <View style={[styles.miniaturas, { backgroundColor: colors.backgroundSecondary }]}>
                        {mediaList.map((item: any, i: number) => (
                            <TouchableOpacity key={i} onPress={() => {
                                setImagenActual(i)
                                scrollRef.current?.scrollTo({ x: i * SCREEN_WIDTH, animated: true })
                            }}>
                                {item.tipo === "imagen" ? (
                                    <Image source={item.src} style={[styles.miniatura, imagenActual === i && [styles.miniaturaActiva, { borderColor: colors.buttonMain }]]}/>
                                ) : (
                                    <View style={[styles.miniatura, styles.miniaturaVideo, imagenActual === i && [styles.miniaturaActiva, { borderColor: colors.buttonMain }]]}>
                                        <MaterialCommunityIcons name="play-circle" size={28} color={palette.white}/>
                                    </View>
                                )}
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                {/* Informacion Principal */}
                <FadeInView delay={40} translateY={12} style={styles.info}>

                    {/* Titulo y calificaciones */}
                    <Text style={[styles.titulo, { color: colors.textPrimary }]} accessibilityRole="header">{inmueble.titulo}</Text>

                    {totalOpiniones > 0 ? (
                        <View style={styles.calificacionContainer}>
                            <View style={styles.calificacionItem}>
                                <Text style={[styles.calificacionNumero, { color: colors.textPrimary }]}>{ratingPromedio.toFixed(1)}</Text>
                                    <RatingStars rating={ratingPromedio} />
                            </View>

                            <View style={styles.calificacionItem}>
                                <Text style={[styles.calificacionNumero, { color: colors.textPrimary }]}>{totalOpiniones}</Text>
                                <Text style={[styles.opinionesLabel, { color: colors.textSecondary }]}>opiniones</Text>
                            </View>
                        </View>
                    ) : (
                        <View style={styles.sinReseñas}>
                            <MaterialCommunityIcons name="star-outline" size={20} color={colors.textSecondary} />
                            <Text style={[styles.sinReseñasTxt, { color: colors.textSecondary }]}>Aún no hay reseñas</Text>
                        </View>
                    )}

                    <View style={[styles.divider, { backgroundColor: colors.border }]}/>

                    {/* Anfitrion */}
                    <View style={styles.anfitrionRow}>
                        <Image source={anfitrionFoto} style={styles.avatarImagen}/>
                        <View>
                            <Text style={[styles.anfitrionLabel, { color: colors.textSecondary }]}>Anfitrión</Text>
                            <Text style={[styles.anfitrionNombre, { color: colors.textPrimary }]}>{anfitrionNombre}</Text>
                        </View>
                    </View>

                    <View style={[styles.divider, { backgroundColor: colors.border }]}/>

                    {/* Ubicacion */}
                    <View style={styles.seccion}>
                        <MaterialCommunityIcons name="map-marker" size={18} color={colors.buttonMain} />
                        <Text style={[styles.seccionTexto, { color: colors.textPrimary }]}>{ubicacionTexto}</Text>
                    </View>

                    <View style={[styles.divider, { backgroundColor: colors.border }]}/>

                    {/* Descripción */}
                    <Text style={[styles.descripcion, { color: colors.textSecondary }]}>{inmueble.descripcion}</Text>

                    <View style={[styles.divider, { backgroundColor: colors.border }]}/>

                    {/* Servicios */}
                    <SectionHeader title="Servicios incluidos" />
                    <View style={styles.tags}>
                        {inmueble.servicios?.map((s: any, i: number) => (
                            <View key={i} style={[styles.tag, { backgroundColor: isDark ? colors.backgroundSecondary : palette.infoSoft }]}>
                                <Text style={[styles.tagTexto, { color: colors.buttonMain }]}>{typeof s === 'object' ? s.nombre : s}</Text>
                            </View>
                        ))}
                    </View>

                    <View style={[styles.divider, { backgroundColor: colors.border }]}/>

                    {/* Reglas */}
                    <SectionHeader title="Reglas de la casa" />
                    <View style={styles.tags}>
                        {inmueble.restricciones?.map((r: any, i: number) => (
                            <View key={i} style={[styles.tag, styles.tagRegla, { backgroundColor: isDark ? palette.darkErrorSurfaceAlt : palette.errorSoft }]}>
                                <Text style={[styles.tagTexto, styles.tagTextoRegla, { color: palette.error }]}>{typeof r === 'object' ? r.nombre : r}</Text>
                            </View>
                        ))}
                    </View>

                    <View style={[styles.divider, { backgroundColor: colors.border }]}/>

                    {/* Reseñas de usuarios */}
                    <View style={[styles.comentarioEncabezado, { backgroundColor: isDark ? colors.backgroundSecondary : palette.gray100, borderLeftColor: colors.buttonMain }]}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                            <MaterialCommunityIcons name="star" size={18} color={palette.warningStrong} />
                            <View>
                                <Text style={[styles.comentarioEncabezadoTexto, { color: isDark ? colors.textPrimary : palette.darkInfoSurface }]}>Reseñas del público</Text>
                                <Text style={{ fontSize: 12, color: colors.buttonMain }}>{totalOpiniones} opiniones</Text>
                            </View>
                        </View>
                        {reseñasConComentario.length > 0 && (
                            <AnimatedPressable
                                onPress={() => setVerComentarios(!verComentarios)}
                                accessibilityRole="button"
                                accessibilityState={{ expanded: verComentarios }}
                                accessibilityLabel={verComentarios ? "Ocultar reseñas" : "Ver reseñas"}
                            >
                                <Animated.View style={chevronAnimatedStyle}>
                                    <MaterialCommunityIcons
                                        name="chevron-down"
                                        size={24}
                                        color={colors.buttonMain}
                                    />
                                </Animated.View>
                            </AnimatedPressable>
                        )}
                    </View>

                    {reseñasConComentario.length === 0 ? (
                        <Text style={{ color: colors.textSecondary, textAlign: "center", marginBottom: 20 }}>
                            Aún no hay reseñas para este lugar.
                        </Text>
                    ) : verComentarios ? (
                        reseñasConComentario.map((c: any, i: number) => {
                            const studentName = c.estudiante 
                                ? `${c.estudiante.nombre} ${c.estudiante.apellidos}`.trim() 
                                : "Usuario UniRoom";
                            
                            const studentPhoto = c.estudiante?.foto 
                                ? (c.estudiante.foto.startsWith("http") ? { uri: c.estudiante.foto } : { uri: `${API_BASE_URL}${c.estudiante.foto}` })
                                : null;

                            return (
                                <FadeInView key={i} delay={i * 45} translateY={8} style={styles.comentario}>
                                    {studentPhoto ? (
                                        <Image source={studentPhoto} style={styles.comentarioAvatar}/>
                                    ) : (
                                        <View style={[styles.comentarioAvatar, { backgroundColor: colors.buttonMain, justifyContent: 'center', alignItems: 'center' }]}>
                                            <Text style={{ color: palette.white, fontSize: 14, fontWeight: 'bold' }}>{studentName.charAt(0)}</Text>
                                        </View>
                                    )}
                                    <View style={{flex: 1}}>
                                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                                            <View>
                                                <Text style={[styles.comentarioAutor, { color: colors.textPrimary }]}>{studentName}</Text>
                                                <View style={{ flexDirection: "row", gap: 2 }}>
                                                    {[1, 2, 3, 4, 5].map((star) => (
                                                        <MaterialCommunityIcons
                                                            key={star}
                                                            name={star <= c.calificacion ? "star" : "star-outline"}
                                                            size={14}
                                                            color={palette.warningStrong}
                                                        />
                                                    ))}
                                                </View>
                                            </View>
                                        </View>
                                        <Text style={[styles.comentarioTexto, { color: colors.textSecondary }]}>{c.descripcion}</Text>
                                    </View>
                                </FadeInView>
                            );
                        })
                    ) : (
                        <Text style={{ color: colors.textSecondary, textAlign: "center", marginBottom: 20, fontSize: 13 }}>
                            Toca la flecha para ver las reseñas.
                        </Text>
                    )}

                </FadeInView>
            </ScrollView>

            <View style={[styles.footer, { backgroundColor: colors.background, borderTopColor: colors.border }]}>
                <View>
                    <Text style={[styles.footerPrecio, { color: colors.textPrimary }]}>${(Number(inmueble.precio_mensual) || Number(inmueble.precio) || 0).toLocaleString('es-MX')}</Text>
                    <Text style={[styles.footerMes, { color: colors.textSecondary }]}>/ mes</Text>
                </View>

                {yaEstáRentando ? (
                    <View style={[styles.btnRentarDisabled, { backgroundColor: isDark ? colors.backgroundSecondary : palette.infoSoft }]}>
                        <MaterialCommunityIcons name="lock" size={18} color={palette.gray400}/>
                        <Text style={[styles.btnRentarDisabledTexto, { color: palette.gray400 }]}>Ya tienes una renta activa</Text>
                    </View>
                ) : puedeRentar ? (
                    <AnimatedPressable
                        style={[styles.btnContacto, { backgroundColor: colors.buttonMain }]}
                        onPress={() => setModalRentarVisible(true)}
                        accessibilityLabel="Rentar inmueble"
                    >
                        <MaterialCommunityIcons name="key" size={18} color={palette.white}/>
                        <Text style={styles.btnContactoTexto}>Rentar</Text>
                    </AnimatedPressable>
                ) : esCitaCancelable ? (
                    <AnimatedPressable
                        style={[
                            styles.btnCancelarCita,
                            {
                                backgroundColor: isDark ? palette.darkErrorSurfaceAlt : palette.errorSoft,
                                borderColor: isDark ? palette.error : palette.errorSoftStrong,
                            },
                        ]}
                        onPress={() => setModalCancelarCitaVisible(true)}
                        accessibilityLabel="Cita pendiente, cancelar solicitud"
                    >
                        <MaterialCommunityIcons name="calendar-remove" size={18} color={palette.error}/>
                        <View>
                            <Text style={styles.btnCancelarCitaSub}>Cita pendiente</Text>
                            <Text style={styles.btnCancelarCitaTexto}>Cancelar solicitud</Text>
                        </View>
                    </AnimatedPressable>
                ) : tieneCitaPendiente ? (
                    <View style={[styles.btnRentarDisabled, { backgroundColor: isDark ? colors.backgroundSecondary : palette.infoSoft }]}>
                        <MaterialCommunityIcons name="clock-outline" size={18} color={palette.gray500}/>
                        <Text style={[styles.btnRentarDisabledTexto, { color: colors.textSecondary }]}>{textoCitaPendiente}</Text>
                    </View>
                ) : (
                    <AnimatedPressable
                        style={[styles.btnContacto, { backgroundColor: colors.buttonMain }]}
                        accessibilityLabel="Agendar Cita"
                        onPress={async () => {
                            const authToken = token || (await AsyncStorage.getItem("token"))
                            onClose()
                            navigation.navigate("Navigator", {
                                screen: "Inmuebles",
                                params: {
                                    screen: "AgendarCita",
                                    params: { inmueble, token: authToken }
                                }
                            })
                        }}
                    >
                        <MaterialCommunityIcons name="calendar" size={18} color={palette.white}/>
                        <Text style={styles.btnContactoTexto}>Agendar Cita</Text>
                    </AnimatedPressable>
                )}
            </View>

            <ConfirmModal
                visible={modalRentarVisible}
                title="Confirmar Renta"
                description={`Estás a punto de rentar ${inmueble?.titulo} por $${(Number(inmueble?.precio_mensual) || Number(inmueble?.precio) || 0).toLocaleString('es-MX')} MXN al mes. ¿Deseas proceder al pago?`}
                icon="key-variant"
                primaryButtonText="Proceder al Pago"
                onPrimaryPress={async () => {
                    const authToken = token || (await AsyncStorage.getItem("token"))
                    setModalRentarVisible(false)
                    navigation.navigate("PaymentScreen", {
                        token: authToken,
                        monto: Number(inmueble?.precio_mensual) || Number(inmueble?.precio) || 0,
                        tipo: "renta",
                        id_inmueble: inmueble?.id_inmueble,
                        titulo_inmueble: inmueble?.titulo,
                    })
                }}
                secondaryButtonText="Cancelar"
                onSecondaryPress={() => setModalRentarVisible(false)}
            />

            <ConfirmModal
                visible={modalCancelarCitaVisible}
                title="¿Cancelar solicitud de cita?"
                description={`Tu solicitud de visita para ${inmueble?.titulo || "este inmueble"} aún está pendiente de aprobación o rechazo por el arrendador. ¿Deseas cancelarla?`}
                icon="calendar-remove"
                primaryButtonText={cancelandoCita ? "Cancelando..." : "Sí, cancelar cita"}
                onPrimaryPress={handleCancelarCitaPendiente}
                secondaryButtonText="Conservar cita"
                onSecondaryPress={() => {
                    if (!cancelandoCita) setModalCancelarCitaVisible(false)
                }}
            />

            <ConfirmModal
                visible={modalTarifaVisible}
                title="Tarifa de Contacto"
                description="Para proteger a nuestra comunidad y garantizar un servicio de calidad, cobramos una pequeña tarifa de $50 MXN para contactar a este arrendador."
                icon="shield-check"
                primaryButtonText="Entendido, proceder al pago"
                onPrimaryPress={async () => {
                    const authToken = token || (await AsyncStorage.getItem("token"))
                    setModalTarifaVisible(false)
                    navigation.navigate("PaymentScreen", { token: authToken })
                }}
                secondaryButtonText="Cancelar"
                onSecondaryPress={() => setModalTarifaVisible(false)}
            />
        </View>
    )
}

export default InmuebleScreen

const styles = StyleSheet.create({
    container: { flex: 1 },
    galeriaContainer: { position: "relative" },
    imagenPrincipal: { width: SCREEN_WIDTH, height: SCREEN_HEIGHT * 0.38, resizeMode: "cover" },
    btnCerrar: { position: "absolute", left: 16, borderRadius: 20, padding: 6, elevation: 5, zIndex: 10, shadowColor: palette.black, shadowOpacity: 0.2, shadowRadius: 4 },
    miniaturas: { flexDirection: "row", gap: 8, padding: 12 },
    miniatura: { width: 60, height: 50, borderRadius: 8, opacity: 0.6 },
    miniaturaVideo: { backgroundColor: palette.brandNavy, justifyContent: "center", alignItems: "center" },
    miniaturaActiva: { opacity: 1, borderWidth: 2, borderRadius: 8 },
    info: { padding: 20 },
    titulo: { fontSize: 22, fontWeight: "800", marginBottom: 8 },
    calificacionContainer: { flexDirection: "row", justifyContent: "space-around", alignItems: "center", paddingVertical: 8 },
    calificacionItem: { alignItems: "center", gap: 4 },
    calificacionNumero: { fontSize: 26, fontWeight: "800" },
    estrellas: { flexDirection: "row", gap: 2 },
    opinionesLabel: { fontSize: 14 },
    sinReseñas: { flexDirection: "row", alignItems: "center", gap: 6, justifyContent: "center", paddingVertical: 8 },
    sinReseñasTxt: { fontSize: 14 },
    divider: { height: 1, marginVertical: 16 },
    anfitrionRow: { flexDirection: "row", alignItems: "center", gap: 12 },
    avatarImagen: { width: 48, height: 48, borderRadius: 24 },
    anfitrionLabel: { fontSize: 12 },
    anfitrionNombre: { fontSize: 16, fontWeight: "700" },
    seccion: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
    seccionTexto: { flex: 1, fontSize: 14, lineHeight: 20 },
    descripcion: { fontSize: 14, lineHeight: 22 },
    subtitulo: { fontSize: 16, fontWeight: "700", marginBottom: 10 },
    tags: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    tag: { borderRadius: 20, paddingVertical: 6, paddingHorizontal: 14 },
    tagTexto: { fontSize: 13, fontWeight: "600" },
    tagRegla: { },
    tagTextoRegla: { },
    comentarioEncabezado: { borderLeftWidth: 2, paddingVertical: 10, paddingHorizontal: 14, flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
    comentarioEncabezadoTexto: { fontSize: 15, fontWeight: "600" },
    comentario: { flexDirection: "row", gap: 10, marginBottom: 20, alignItems: "flex-start" },
    comentarioAvatar: { width: 36, height: 36, borderRadius: 18 },
    comentarioAutor: { fontSize: 15, fontWeight: "700" },
    comentarioTexto: { fontSize: 14, marginTop: 2 },
    footer: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, borderTopWidth: 1 },
    footerPrecio: { fontSize: 20, fontWeight: "800" },
    footerMes: { fontSize: 12 },
    btnContacto: { flexDirection: "row", borderRadius: 24, paddingVertical: 12, paddingHorizontal: 24, alignItems: "center", gap: 8 },
    btnContactoTexto: { color: palette.white, fontWeight: "700", fontSize: 15 },
    btnCancelarCita: { flexDirection: "row", borderRadius: 20, paddingVertical: 9, paddingHorizontal: 16, alignItems: "center", gap: 8, borderWidth: 1.2 },
    btnCancelarCitaSub: { color: palette.error, fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.4 },
    btnCancelarCitaTexto: { color: palette.error, fontWeight: "800", fontSize: 13.5 },
    btnRentarDisabled: { flexDirection: "row", borderRadius: 24, paddingVertical: 12, paddingHorizontal: 16, alignItems: "center", gap: 8 },
    btnRentarDisabledTexto: { fontWeight: "600", fontSize: 13 },
})
