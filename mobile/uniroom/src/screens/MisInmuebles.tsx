import { palette } from '../theme/palette';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native'
import { useState, useEffect, useMemo, useCallback } from 'react'

import { MaterialCommunityIcons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useTheme } from '../context/ThemeContext'
import { API_BASE_URL as API_URL } from '../config'
import { Inmueble } from '../types/properties'
import { useMisInmuebles } from '../features/inmuebles/hooks/useMisInmuebles'
import { useEliminarInmueble } from '../features/inmuebles/hooks/useEliminarInmueble'
import { InmuebleCard } from '../components/InmuebleCard'
import { ConfirmModal } from '../components/ConfirmModal'
import { FadeInView } from '../components/motion/FadeInView'
import { AnimatedPressable } from '../components/motion/AnimatedPressable'
import { DataStateView } from '../components/DataStateView'

const DEFAULT_IMAGE = require("../default_images/fachada.jpg");

const mapInmueble = (item: any): Inmueble => ({
    id_inmueble: item.id_inmueble,
    titulo: item.titulo,
    ubicacion: "Morelia, Michoacán",
    descripcion: item.descripcion || "Sin descripción",
    precio: parseFloat(item.precio_mensual),
    estado: item.estado === "DISPONIBLE" ? "publicado" : "pendiente",
    foto: item.imagenes && item.imagenes.length > 0
        ? { uri: `${API_URL}${item.imagenes[0].imagen}` }
        : DEFAULT_IMAGE,
    rawData: item
});

// ---- Componente Inicial ----

const MisInmuebles = () => {
    const insets = useSafeAreaInsets()
    const navegacion = useNavigation<any>()

    const { colors, isDark } = useTheme()

    const [menuAbierto, setMenuAbierto] = useState<number | null>(null);
    const [confirmarId, setConfirmarId] = useState<number | null>(null);
    const [userId, setUserId] = useState<string | null>(null);

    useEffect(() => {
        AsyncStorage.getItem('userId').then(setUserId).catch(() => setUserId(null));
    }, []);

    const misInmueblesQuery = useMisInmuebles(userId);
    const mutationEliminar = useEliminarInmueble(userId);

    const inmuebles = useMemo(
        () => (misInmueblesQuery.data?.pages ?? []).flatMap((page) => page.items.map(mapInmueble)),
        [misInmueblesQuery.data],
    );
    const cargando = misInmueblesQuery.isLoading;

    useEffect(() => {
        const unsubscribe = navegacion.addListener('focus', () => {
            void misInmueblesQuery.refetch();
        });
        return unsubscribe;
    }, [navegacion, misInmueblesQuery.refetch]);

    const cargarMas = useCallback(() => {
        if (misInmueblesQuery.hasNextPage && !misInmueblesQuery.isFetchingNextPage) {
            void misInmueblesQuery.fetchNextPage();
        }
    }, [
        misInmueblesQuery.hasNextPage,
        misInmueblesQuery.isFetchingNextPage,
        misInmueblesQuery.fetchNextPage,
    ]);

    const eliminarInmueble = (id: number) => {
        setMenuAbierto(null)
        setConfirmarId(id)
    }

    const confirmarEliminar = () => {
        if (confirmarId !== null) {
            mutationEliminar.mutate(confirmarId, {
                onSuccess: () => setConfirmarId(null),
                onError: () => setConfirmarId(null),
            });
        }
    }

    // --- Editar vivienda

    const editarInmueble = (inmueble: Inmueble) => {
        setMenuAbierto(null)
        navegacion.navigate("Tu Primer Inmueble", { inmueble: inmueble })
    }

    // --- Crear vivienda

    const nuevoInmueble = () => {
        navegacion.navigate("Tu Primer Inmueble", { inmueble: null })
    }

    if (cargando) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background }]}>
                <DataStateView variant="loading" title="Cargando tus propiedades" message="Espera un momento mientras obtenemos tus inmuebles." />
            </View>
        );
    }

    if (misInmueblesQuery.isError && inmuebles.length === 0) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background }]}>
                <DataStateView
                    variant="error"
                    title="No se pudieron cargar tus inmuebles"
                    message="Revisa tu conexión e inténtalo de nuevo."
                    onRetry={() => { void misInmueblesQuery.refetch(); }}
                />
            </View>
        );
    }

    return (
        
        <View style={[styles.container, { paddingTop: insets.top, backgroundColor: colors.background }]}>
        
            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.cardBackground, borderBottomColor: colors.border }]}>

                <Text style={[styles.titulo, { color: colors.textPrimary }]}>
                    Mis inmuebles
                </Text>

            </View>

            <FlatList
                data={inmuebles}
                keyExtractor={(item) => String(item.id_inmueble)}
                showsVerticalScrollIndicator={false}
                initialNumToRender={8}
                maxToRenderPerBatch={8}
                windowSize={5}
                removeClippedSubviews={true}
                contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 170 }}
                onEndReached={cargarMas}
                onEndReachedThreshold={0.4}
                refreshControl={
                    <RefreshControl
                        refreshing={misInmueblesQuery.isRefetching && !misInmueblesQuery.isFetchingNextPage}
                        onRefresh={() => { void misInmueblesQuery.refetch(); }}
                        colors={[colors.buttonMain]}
                        tintColor={colors.buttonMain}
                    />
                }
                ListEmptyComponent={
                    <FadeInView delay={30} translateY={14} scaleFrom={0.96} style={styles.vacio}>
                        <MaterialCommunityIcons name="home-off" size={64} color={colors.textMuted} />
                        <Text style={[styles.vacioTexto, { color: colors.textSecondary }]}>
                            No tienes inmuebles publicados aún
                        </Text>
                        <AnimatedPressable style={styles.btnNuevoVacio} onPress={nuevoInmueble} accessibilityLabel="Agregar mi primer inmueble">
                            <Text style={styles.btnNuevoVacioTexto}>
                                Agregar mi primer inmueble
                            </Text>
                        </AnimatedPressable>
                    </FadeInView>
                }
                ListFooterComponent={
                    misInmueblesQuery.isFetchingNextPage ? (
                        <ActivityIndicator style={{ marginVertical: 16 }} color={colors.buttonMain} />
                    ) : null
                }
                renderItem={({ item: inmueble, index: idx }) => (
                    <View>
                        <InmuebleCard
                            inmueble={inmueble}
                            index={idx}
                            rightAction={
                                <TouchableOpacity
                                    style={styles.btnMenu}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Opciones para ${inmueble.titulo}`}
                                    onPress={() => setMenuAbierto(menuAbierto === inmueble.id_inmueble ? null : inmueble.id_inmueble)}
                                >
                                    <MaterialCommunityIcons name="dots-vertical" size={22} color={colors.textSecondary}/>
                                </TouchableOpacity>
                            }
                        />
                        {menuAbierto === inmueble.id_inmueble && (
                            <FadeInView duration={160} translateY={-6} scaleFrom={0.96} style={[styles.menuDesplegable, { backgroundColor: colors.cardBackground, shadowColor: isDark ? 'transparent' : palette.black, borderColor: colors.border, borderWidth: isDark ? 1 : 0 }]}>
                                <TouchableOpacity style={styles.menuItem} accessibilityRole="button" accessibilityLabel={`Editar ${inmueble.titulo}`} onPress={() => editarInmueble(inmueble)}>
                                    <MaterialCommunityIcons name="pencil" size={18} color={colors.buttonMain}/>
                                    <Text style={[styles.menuItemTexto, { color: colors.textPrimary }]}>
                                        Editar
                                    </Text>
                                </TouchableOpacity>
                                <View style={[styles.menuDivider, { backgroundColor: colors.border }]} />
                                <TouchableOpacity style={styles.menuItem} accessibilityRole="button" accessibilityLabel={`Eliminar ${inmueble.titulo}`} onPress={() => eliminarInmueble(inmueble.id_inmueble)}>
                                    <MaterialCommunityIcons name="trash-can" size={18} color={colors.error}/>
                                    <Text style={[styles.menuItemTexto, { color: colors.error }]}>
                                        Eliminar
                                    </Text>
                                </TouchableOpacity>
                            </FadeInView>
                        )}
                    </View>
                )}
            />

            {inmuebles.length > 0 && (
                <AnimatedPressable
                    style={[styles.btnFlotante, { bottom: insets.bottom + 90 }]}
                    onPress={nuevoInmueble}
                    scaleTo={0.92}
                    accessibilityLabel="Agregar nuevo inmueble"
                >
                    <MaterialCommunityIcons name="plus" size={26} color={palette.white}/>
                </AnimatedPressable>
            )}

            <ConfirmModal 
                visible={confirmarId !== null}
                title="Eliminar inmueble"
                description="¿Estás seguro? Esta acción no se puede deshacer."
                primaryButtonText="Eliminar"
                primaryButtonColor={colors.error}
                onPrimaryPress={confirmarEliminar}
                secondaryButtonText="Cancelar"
                onSecondaryPress={() => setConfirmarId(null)}
                buttonsLayout="row"
            />

        </View>
    )
}

export default MisInmuebles

// ---- Estilos ----

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: palette.gray100,
    },
    btnFlotante: {
        position: "absolute",
        right: 20,
        backgroundColor: palette.brandOrange,
        borderRadius: 30,
        width: 56,
        height: 56,
        justifyContent: "center",
        alignItems: "center",
        elevation: 6,
        shadowColor: palette.black,
        shadowOpacity: 0.2,
        shadowRadius: 8,
    },
    header: {
        marginTop: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 20,
        paddingVertical: 16,
        backgroundColor: palette.white,
        borderBottomWidth: 1,
        borderBottomColor: palette.gray200,
    },
    titulo: {
        fontSize: 25,
        fontWeight: "800",
        color: palette.brandNavy,
    },
    btnNuevo: {
        flexDirection: "row",
        backgroundColor: palette.brandOrange,
        borderRadius: 20,
        paddingVertical: 8,
        paddingHorizontal: 16,
        alignItems: "center",
        gap: 6,
    },
    btnNuevoTexto: {
        color: palette.white,
        fontWeight: "700",
        fontSize: 14,
    },
    card: {
        backgroundColor: palette.white,
        borderRadius: 14,
        overflow: "hidden",
        elevation: 2,
        shadowColor: palette.black,
        shadowOpacity: 0.08,
        shadowRadius: 6,
        position: "relative",
    },
    cardFoto: {
        width: "100%",
        height: 160,
        resizeMode: "cover",
    },
    cardInfo: {
        padding: 14,
        gap: 10,
    },
    cardInfoTop: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 8,
    },
    cardTitulo: {
        fontSize: 16,
        fontWeight: "700",
        color: palette.brandNavy,
    },
    cardUbicacionRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        marginTop: 10,
    },
    cardUbicacion: {
        fontSize: 12,
        color: palette.gray500,
        flex: 1,
    },
    cardDescripcion: {
        fontSize: 14,
        color: palette.gray500,
        marginTop: 10,
    },
    btnMenu: {
        padding: 4,
    },
    cardFooter: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    cardPrecio: {
        fontSize: 18,
        fontWeight: "800",
        color: palette.brandOrange,
    },
    cardMes: {
        fontSize: 12,
        fontWeight: "400",
        color: palette.gray500,
    },
    badge: {
        borderRadius: 12,
        paddingVertical: 4,
        paddingHorizontal: 10,
    },
    badgePublicado: {
        backgroundColor: palette.info,
        borderWidth: 1.5,
        borderColor: palette.info
    },
    badgePendiente: {
        backgroundColor: palette.white,
        borderWidth: 1.5,
        borderColor: palette.brandOrange
    },
    badgeTexto: {
        fontSize: 12,
        fontWeight: "700",
    },
    badgeTextoPublicado: {
        color: palette.white,
    },
    badgeTextoPendiente: {
        color: palette.brandOrange,
    },
    menuDesplegable: {
        position: "absolute",
        top: 8,
        right: 8,
        backgroundColor: palette.white,
        borderRadius: 10,
        elevation: 6,
        shadowColor: palette.black,
        shadowOpacity: 0.15,
        shadowRadius: 8,
        minWidth: 130,
        zIndex: 10,
        //alignSelf: "flex-end",
        //marginTop: 4,
    },
    menuItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        padding: 12,
    },
    menuDivider: {
        height: 1,
        backgroundColor: palette.gray200,
    },
    menuItemTexto: {
        fontSize: 14,
        fontWeight: "600",
        color: palette.brandNavy,
    },
    vacio: {
        alignItems: "center",
        marginTop: 80,
        gap: 12,
    },
    vacioTexto: {
        fontSize: 15,
        color: palette.gray400,
        textAlign: "center",
    },
    btnNuevoVacio: {
        backgroundColor: palette.brandOrange,
        borderRadius: 20,
        paddingVertical: 10,
        paddingHorizontal: 20,
        marginTop: 8,
    },
    btnNuevoVacioTexto: {
        color: palette.white,
        fontWeight: "700",
        fontSize: 14,
    },
});
