import { palette } from '../theme/palette';
// MapScreen.tsx
import { View, StyleSheet, TouchableOpacity, Text, Dimensions, ActivityIndicator, StatusBar } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useState, useEffect, useRef, useMemo } from "react";
import Mapbox from "@rnmapbox/maps";
import * as Location from "expo-location";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withRepeat,
  withTiming,
  cancelAnimation,
} from "react-native-reanimated";

// Componentes extra
import FiltrosModal from "./FiltrosModal";
import { useInmueblesMapa } from '../features/inmuebles/hooks/useInmueblesMapa';
import { useMotionConfig } from '../hooks/useMotionConfig';
import { AnimatedPressable } from '../components/motion/AnimatedPressable';
import { FadeInView } from '../components/motion/FadeInView';

const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN;
if (MAPBOX_TOKEN) {
  Mapbox.setAccessToken(MAPBOX_TOKEN);
}

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTheme } from '../context/ThemeContext';
import { API_BASE_URL } from '../config';

const { width, height } = Dimensions.get('window');

// Ubicación del Tec de Morelia
const TEC_ITM = {
  latitude: 19.721869,
  longitude: -101.185483,
};

// Fórmula de Haversine (De la rama de Said)
const getDistancia = (lat2: number, lon2: number) => {
  const R = 6371;
  const dLat = (lat2 - TEC_ITM.latitude) * Math.PI / 180;
  const dLon = (lon2 - TEC_ITM.longitude) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(TEC_ITM.latitude * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
            Math.sin(dLon/2) * Math.sin(dLon/2);
  return (R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))).toFixed(1);
};

const transformInmuebles = (data: any) => {
  if (!data || data.error || !Array.isArray(data)) return [];
  return data.map((item: any) => {
    const total = item.calificaciones?.reduce((acc: number, c: any) => acc + c.calificacion, 0) || 0;
    const media = item.imagenes?.map((img: any) => {
      const isVideo = img.imagen.match(/\.(mp4|mov|avi|wmv)$/i);
      return { tipo: isVideo ? "video" : "imagen", src: { uri: img.imagen.startsWith('http') ? img.imagen : `${API_BASE_URL}${img.imagen}` } };
    }) || [];
    let fotoUrl = item.arrendador?.foto;
    if (fotoUrl && !fotoUrl.startsWith('http')) fotoUrl = `${API_BASE_URL}${fotoUrl}`;
    return {
      ...item,
      anfitrion: item.arrendador ? `${item.arrendador.nombre} ${item.arrendador.apellidos}` : "Anónimo",
      fotoAnfitrion: fotoUrl ? { uri: fotoUrl } : null,
      contacto: item.arrendador?.numero_contacto || "Sin contacto",
      ubicacion: `Morelia, Mich. (a ${getDistancia(Number(item.direccion_latitud), Number(item.direccion_longitud))} km)`,
      media,
      promedio: item.calificaciones?.length > 0 ? total / item.calificaciones.length : 0,
      calificacion: item.calificaciones?.length > 0 ? (total / item.calificaciones.length).toFixed(1) : "0",
      opiniones: item.calificaciones?.length || 0,
      distancia: parseFloat(getDistancia(Number(item.direccion_latitud), Number(item.direccion_longitud)))
    };
  });
};

export default function MapScreen({ route, navigation }: any) {
  const insets = useSafeAreaInsets();
  const [filtrosActivos, setFiltrosActivos] = useState<any>(null);
  const [mapaListo, setMapaListo] = useState(false);
  const [modalFiltros, setModalFiltros] = useState(false);
  const [activeFilters, setActiveFilters] = useState<any>(null);
  const cameraRef = useRef<Mapbox.Camera>(null);
  const { colors, isDark } = useTheme();
  const { reduceMotion, springBouncy, springSnappy } = useMotionConfig();

  const liveDotScale = useSharedValue(1);
  const liveDotOpacity = useSharedValue(1);
  const countBadgeScale = useSharedValue(1);
  const filterBadgeScale = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(liveDotScale);
      cancelAnimation(liveDotOpacity);
      liveDotScale.value = 1;
      liveDotOpacity.value = 1;
      return;
    }
    liveDotScale.value = withRepeat(
      withSequence(
        withTiming(1.3, { duration: 900 }),
        withTiming(1, { duration: 900 })
      ),
      -1,
      true
    );
    liveDotOpacity.value = withRepeat(
      withSequence(
        withTiming(0.65, { duration: 900 }),
        withTiming(1, { duration: 900 })
      ),
      -1,
      true
    );
    return () => {
      cancelAnimation(liveDotScale);
      cancelAnimation(liveDotOpacity);
    };
  }, [reduceMotion]);

  useEffect(() => {
    Location.requestForegroundPermissionsAsync().then(({ status }) => {
      if (status !== "granted") {
        console.log("Permiso de ubicación denegado");
      }
    });
  }, []);

  const {
    data: rawInmuebles = [],
    isLoading: cargando,
    isError: errorInmuebles,
    refetch: refetchInmuebles,
  } = useInmueblesMapa(filtrosActivos);
  const inmuebles = useMemo(
    () => transformInmuebles(Array.isArray(rawInmuebles) ? rawInmuebles : []),
    [rawInmuebles]
  );

  useEffect(() => {
    if (mapaListo && cameraRef.current) {
      console.log("[Map] Reposicionando cámara después de filtrar");
      const timer = setTimeout(() => {
        cameraRef.current?.setCamera({
          centerCoordinate: [TEC_ITM.longitude, TEC_ITM.latitude],
          zoomLevel: 14.5,
          animationDuration: 1000,
          animationMode: 'flyTo',
        });
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [mapaListo, inmuebles]);

  const filtrarInmuebles = (datos: any) => {
    setActiveFilters(datos);
    setModalFiltros(false);
    setFiltrosActivos(datos);
  };

  const limpiarFiltros = () => {
    setActiveFilters(null);
    setFiltrosActivos(null);
  };

  const centrarEnTec = () => {
    cameraRef.current?.setCamera({
      centerCoordinate: [TEC_ITM.longitude, TEC_ITM.latitude],
      zoomLevel: 15,
      animationDuration: 700,
      animationMode: 'flyTo',
    });
  };

  const filterSummary = useMemo(() => {
    if (!activeFilters) return { count: 0, label: "Precio · Distancia al Tec · Servicios" };
    let count = 0;
    const parts: string[] = [];

    if (activeFilters.precioMax && activeFilters.precioMax < 99999) {
      count++;
      parts.push(`Hasta $${Number(activeFilters.precioMax).toLocaleString('es-MX')}`);
    }
    if (activeFilters.distanciaMax && activeFilters.distanciaMax !== 5) {
      count++;
      parts.push(`≤ ${activeFilters.distanciaMax} km`);
    }
    if (activeFilters.calificacionMin && activeFilters.calificacionMin > 0) {
      count++;
      parts.push(`${activeFilters.calificacionMin}★+`);
    }
    if (activeFilters.servicios?.length > 0) {
      count += activeFilters.servicios.length;
      parts.push(`${activeFilters.servicios.length} serv.`);
    }
    if (activeFilters.restricciones?.length > 0) {
      count += activeFilters.restricciones.length;
      parts.push(`${activeFilters.restricciones.length} regl.`);
    }

    return {
      count,
      label: parts.length > 0 ? parts.join(" · ") : "Precio · Distancia al Tec · Servicios",
    };
  }, [activeFilters]);

  const abrirDetalle = (inmueble: any) => {
    AsyncStorage.getItem('token').then(token => {
        navigation.navigate("InmuebleScreen", { inmueble, token });
    });
  };

  useEffect(() => {
    if (reduceMotion) {
      countBadgeScale.value = 1;
      return;
    }
    countBadgeScale.value = withSequence(
      withSpring(1.1, springSnappy),
      withSpring(1, springBouncy)
    );
  }, [inmuebles.length, reduceMotion, springSnappy, springBouncy]);

  useEffect(() => {
    if (reduceMotion || filterSummary.count === 0) {
      filterBadgeScale.value = 1;
      return;
    }
    filterBadgeScale.value = withSequence(
      withSpring(1.2, springSnappy),
      withSpring(1, springBouncy)
    );
  }, [filterSummary.count, reduceMotion, springSnappy, springBouncy]);

  const liveDotAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: reduceMotion ? 1 : liveDotScale.value }],
    opacity: reduceMotion ? 1 : liveDotOpacity.value,
  }));

  const countBadgeAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: reduceMotion ? 1 : countBadgeScale.value }],
  }));

  const filterBadgeAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: reduceMotion ? 1 : filterBadgeScale.value }],
  }));

  if (cargando) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.buttonMain} />
        <Text style={[styles.textoCarga, { color: colors.textSecondary }]}>Cargando mapa e inmuebles...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={colors.cardBackground} />

      {errorInmuebles ? (
        <View
          style={[styles.mapErrorBanner, { backgroundColor: colors.cardBackground, borderColor: colors.error }]}
          accessibilityLiveRegion="assertive"
        >
          <MaterialCommunityIcons name="wifi-off" size={20} color={colors.error} />
          <Text style={[styles.mapErrorText, { color: colors.textPrimary }]}>
            No se pudieron cargar los inmuebles.
          </Text>
          <TouchableOpacity
            onPress={() => { void refetchInmuebles(); }}
            accessibilityRole="button"
            accessibilityLabel="Reintentar cargar inmuebles"
          >
            <Text style={[styles.mapErrorAction, { color: colors.buttonMain }]}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Navbar Superior Mejorada para Estudiante */}
      <FadeInView
        delay={20}
        translateY={-8}
        style={[
          styles.navbarContainer,
          {
            paddingTop: insets.top + 8,
            backgroundColor: colors.cardBackground,
            borderBottomColor: colors.border,
          },
        ]}
      >
        {/* Fila superior: Marca, ubicación y acciones rápidas */}
        <View style={styles.navbarTopRow}>
          <View style={styles.brandRow}>
            <View style={[styles.brandBadge, { backgroundColor: isDark ? colors.backgroundSecondary : palette.brandBeige }]}>
              <MaterialCommunityIcons name="home-map-marker" size={22} color={colors.buttonMain} />
            </View>
            <View>
              <Text style={[styles.headerTitulo, { color: colors.textPrimary }]} accessibilityRole="header">UniRoomie</Text>
              <View style={styles.locationRow}>
                <MaterialCommunityIcons name="map-marker-radius" size={13} color={palette.brandOrange} />
                <Text style={[styles.headerSubtitulo, { color: colors.textSecondary }]}>
                  Morelia, Mich. · Zona ITM
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.topRightActions}>
            <Animated.View
              style={[
                styles.countBadge,
                { backgroundColor: isDark ? colors.backgroundSecondary : palette.infoSoft, borderColor: isDark ? colors.border : palette.blueSoft },
                countBadgeAnimatedStyle,
              ]}
              accessible={true}
              accessibilityLabel={`${inmuebles.length} ${inmuebles.length === 1 ? "opción disponible" : "opciones disponibles"}`}
            >
              <Animated.View style={[styles.liveDot, liveDotAnimatedStyle]} />
              <Text style={[styles.countBadgeText, { color: colors.buttonMain }]}>
                {inmuebles.length} {inmuebles.length === 1 ? "opción" : "opciones"}
              </Text>
            </Animated.View>

            <AnimatedPressable
              style={[styles.campusBtn, { backgroundColor: isDark ? colors.backgroundSecondary : palette.infoSoft, borderColor: isDark ? colors.border : palette.brandBeige }]}
              onPress={centrarEnTec}
              accessibilityLabel="Centrar mapa en campus ITM"
            >
              <MaterialCommunityIcons name="school-outline" size={19} color={colors.buttonMain} />
            </AnimatedPressable>
          </View>
        </View>

        {/* Barra interactiva de búsqueda y filtros */}
        <View style={styles.searchBarRow}>
          <AnimatedPressable
            testID="filterButton"
            style={[
              styles.searchBar,
              {
                backgroundColor: isDark ? colors.backgroundSecondary : palette.gray50,
                borderColor: filterSummary.count > 0 ? colors.buttonMain : (isDark ? colors.border : palette.gray200),
              },
            ]}
            onPress={() => setModalFiltros(true)}
            scaleTo={0.985}
            accessibilityLabel={`Abrir filtros de búsqueda. ${filterSummary.count > 0 ? `${filterSummary.count} filtros aplicados: ${filterSummary.label}` : filterSummary.label}`}
          >
            <View style={[styles.searchIconBox, { backgroundColor: isDark ? colors.cardBackground : palette.brandBeige }]}>
              <MaterialCommunityIcons name="magnify" size={18} color={colors.buttonMain} />
            </View>

            <View style={styles.searchTextContainer}>
              <Text style={[styles.searchTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                {filterSummary.count > 0 ? "Filtros aplicados" : "Explorar alojamientos cercanos"}
              </Text>
              <Text
                style={[
                  styles.searchSubtitle,
                  { color: filterSummary.count > 0 ? colors.buttonMain : colors.textSecondary },
                ]}
                numberOfLines={1}
              >
                {filterSummary.label}
              </Text>
            </View>

            {filterSummary.count > 0 && (
              <TouchableOpacity
                onPress={limpiarFiltros}
                style={styles.clearFiltersBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Limpiar filtros aplicados"
              >
                <MaterialCommunityIcons name="close-circle" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            )}

            <View style={[styles.tuneBtn, { backgroundColor: colors.buttonMain }]}>
              <MaterialCommunityIcons name="tune-variant" size={16} color={palette.white} />
              {filterSummary.count > 0 && (
                <Animated.View style={[styles.filterCountBadge, filterBadgeAnimatedStyle]}>
                  <Text style={styles.filterCountText}>{filterSummary.count}</Text>
                </Animated.View>
              )}
            </View>
          </AnimatedPressable>
        </View>
      </FadeInView>

      <Mapbox.MapView
        style={styles.map}
        styleURL={isDark ? "mapbox://styles/mapbox/dark-v11" : "mapbox://styles/mapbox/streets-v12"}
        logoEnabled={false}
        attributionEnabled={false}
        onDidFinishLoadingMap={() => setMapaListo(true)}
      >
        <Mapbox.Camera ref={cameraRef} />

        <Mapbox.PointAnnotation id="escuela" coordinate={[TEC_ITM.longitude, TEC_ITM.latitude]}>
          <View style={[styles.marcadorEscuela, { backgroundColor: colors.cardBackground, borderColor: colors.error }]}>
            <Text style={styles.emojiEscuela}>🏫</Text>
          </View>
        </Mapbox.PointAnnotation>

        {inmuebles.map((prop) => (
          <Mapbox.PointAnnotation
            key={`prop-${prop.id_inmueble}`}
            id={`prop-${prop.id_inmueble}`}
            coordinate={[Number(prop.direccion_longitud), Number(prop.direccion_latitud)]}
            onSelected={() => abrirDetalle(prop)}
          >
            <View style={[styles.pin, { backgroundColor: colors.buttonMain, borderColor: isDark ? colors.border : palette.white }]}>
              <Text style={[styles.pinText, { color: colors.buttonText || palette.white }]}>
                ${Number(prop.precio_mensual).toLocaleString('es-MX')}
              </Text>
            </View>
          </Mapbox.PointAnnotation>
        ))}
      </Mapbox.MapView>

      <FiltrosModal visible={modalFiltros} onClose={() => setModalFiltros(false)} onApply={filtrarInmuebles} initialFilters={activeFilters} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  navbarContainer: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    borderBottomWidth: 1,
    shadowColor: palette.brandNavy,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 6,
    zIndex: 10,
  },
  navbarTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  brandBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitulo: {
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: -0.4,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    marginTop: 1,
  },
  headerSubtitulo: {
    fontSize: 12,
    fontWeight: "600",
  },
  topRightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  countBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: palette.success,
  },
  countBadgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  campusBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  searchBarRow: {
    width: "100%",
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  searchIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  searchTextContainer: {
    flex: 1,
    marginHorizontal: 10,
  },
  searchTitle: {
    fontSize: 13,
    fontWeight: "700",
  },
  searchSubtitle: {
    fontSize: 11,
    fontWeight: "600",
    marginTop: 1,
  },
  clearFiltersBtn: {
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  tuneBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  filterCountBadge: {
    position: "absolute",
    top: -5,
    right: -5,
    backgroundColor: palette.error,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: palette.white,
  },
  filterCountText: {
    color: palette.white,
    fontSize: 9,
    fontWeight: "800",
  },
  map: { flex: 1, width: '100%', height: '100%' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  mapErrorBanner: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: 96,
    zIndex: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    elevation: 6,
  },
  mapErrorText: { flex: 1, fontSize: 13, fontWeight: '600' },
  mapErrorAction: { fontSize: 13, fontWeight: '700' },
  textoCarga: { marginTop: 15, fontSize: 16, fontWeight: '500' },
  pin: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1.5, shadowColor: palette.black, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 3, elevation: 5 },
  pinText: { fontWeight: 'bold', fontSize: 13 },
  marcadorEscuela: { padding: 6, borderRadius: 20, borderWidth: 2, shadowColor: palette.black, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 3, elevation: 5 },
  emojiEscuela: { fontSize: 22 }
});
