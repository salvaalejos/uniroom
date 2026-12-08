import { palette } from '../theme/palette';
import { View, StyleSheet, Pressable, ActivityIndicator, Alert, Platform, Text } from "react-native"
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs"
import { useNavigationState } from "@react-navigation/native";
import { useEffect, useState } from "react"
import { NavigationContainer } from '@react-navigation/native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withTiming,
    withSequence,
} from "react-native-reanimated";
import MapScreen from "./MapScreen"
import MapRouteScreen from "./MapRouteScreen"
import CalendarScreen from "./CalendarScreen"
import { ComponentType } from "react"
import HomeScreen from './HomeScreen'
import Themes from "./Themes"
import ProfileScreen from "./ProfileScreen"
import EditProfileScreen from "./EditProfileScreen"
import { useTheme } from "../context/ThemeContext"
import { getFocusedRouteNameFromRoute } from '@react-navigation/native';
import NotificationScreen from "./NotificationScreen";
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useNotifications } from "../context/NotificationContext";
import { useIsFocused } from "@react-navigation/native"
import { useMotionConfig } from "../hooks/useMotionConfig"
import Settings from "./Settings"
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createStackNavigator } from "@react-navigation/stack"
import AsyncStorage from "@react-native-async-storage/async-storage";
// agendar cita de vivienda
import AgendarCita from "./AgendarCita";
// Para crear inmuebles sjkfhdsf
import MisInmuebles from "./MisInmuebles"
import Upload_Renta from "./Upload_Renta"
import HousingMapScreen from "./HousingMapScreen";
import HistorialPagosArrendador from "./HistorialPagosArrendador";
import { API_BASE_URL } from '../config';

const InmuebleStack = createStackNavigator()

const InmuebleStackScreen = () => {
    return (
        <InmuebleStack.Navigator screenOptions={{ headerShown: false }}>
            <InmuebleStack.Screen name="MisInmuebles" component={MisInmuebles} />
            <InmuebleStack.Screen name="SubirInmueble" component={Upload_Renta} />
        </InmuebleStack.Navigator>
    )
}

// hay un desmadre dnfdjf xdxdxd

const CitaStack = createStackNavigator()

const CitaStackScreen = ({ route }: any) => {
    const userId = route.params?.userId;
    const token = route.params?.token;
    return (
        <CitaStack.Navigator screenOptions={{ headerShown: false }}>
            <CitaStack.Screen name="MapScreen" component={MapScreen} initialParams={{ userId, token }} />
            <CitaStack.Screen name="AgendarCita" component={AgendarCita} initialParams={{ userId, token }}/>
        </CitaStack.Navigator>
    )
}

const Stack = createNativeStackNavigator()

const Profile_Menu = ({ route }: any) => {
    const userId = route.params?.userId;
    const token = route.params?.token;
    const { colors } = useTheme();
    return (
            <Stack.Navigator initialRouteName="ProfileScreen"
            screenOptions={{
                headerShown: false,
                headerStyle: { backgroundColor: colors.background },
                headerTintColor: colors.textPrimary,
            }}>
                <Stack.Screen
                name="ProfileScreen"
                component={ProfileScreen}
                initialParams={{ userId: userId, token: token }}
                options={{
                    title: "Mi Perfil"
                }}
                >
                </Stack.Screen>
                <Stack.Screen
                name="Themes"
                component={Themes}
                options={{presentation: "modal", title: "Temas", headerShown: true, headerLeft: () => null}}>
                </Stack.Screen>
                <Stack.Screen
                name="Profile_Info"
                component={ProfileScreen}
                options={{presentation: "modal", title: "Tus Datos", headerShown: true}}>

                </Stack.Screen>
                <Stack.Screen
                name="EditProfile"
                component={EditProfileScreen}
                options={{presentation: "modal", title: "Editar Perfil", headerShown: true}}>
                </Stack.Screen>
                <Stack.Screen
                name="HistorialPagosArrendador"
                component={HistorialPagosArrendador}
                options={{presentation: "modal", title: "Historial de Ingresos", headerShown: false}}>
                </Stack.Screen>
            </Stack.Navigator>
        )
}

const StudentTabs = [
    {route : 'Inmuebles', label: 'Inmuebles', activeIcon: "map-search", inActiveIcon: "map-search-outline", component: CitaStackScreen},
    {route : 'Rutas Cercanas', label: 'Rutas Cercanas', activeIcon: "car", inActiveIcon: "car-outline", component: MapRouteScreen},
    {route : 'Tu inmueble', label: 'Tu inmueble', activeIcon: "home", inActiveIcon: "home-outline", component: HomeScreen},
    {route : 'Notificaciones', label: 'Notificaciones', activeIcon: 'bell', inActiveIcon: "bell-outline", component: NotificationScreen},
    {route : 'ProfileTab', label: 'Tu Perfil', activeIcon: "account", inActiveIcon: "account-outline", component: Profile_Menu}
]

const LandlordTabs = [
    {route : 'MisInmuebles', label: 'Mis Inmuebles', activeIcon: "home-city", inActiveIcon: "home-city-outline", component: InmuebleStackScreen},
    {route : 'Notificaciones', label: 'Notificaciones', activeIcon: 'bell', inActiveIcon: "bell-outline", component: NotificationScreen},
    {route : 'ProfileTab', label: 'Tu Perfil', activeIcon: "account", inActiveIcon: "account-outline", component: Profile_Menu}
]

const TabButton = (props: any) => {
    const { item, onPress } = props;
    const { colors } = useTheme();
    const { unreadCount } = useNotifications();
    const { reduceMotion, springSmooth, springBouncy, springSnappy, timingFast } = useMotionConfig();
    const [isFocusedRing, setIsFocusedRing] = useState(false);

    const activeRouteName = useNavigationState((state) => {
        if (!state) return '';
        return state.routeNames[state.index];
    });
    const focused = activeRouteName === item.route;

    const translateY = useSharedValue(focused ? -14 : 6);
    const scale = useSharedValue(focused ? 1.1 : 1);
    const circleScale = useSharedValue(focused ? 1 : 0);
    const labelScale = useSharedValue(focused ? 1 : 0);
    const labelOpacity = useSharedValue(focused ? 1 : 0);
    const badgeScale = useSharedValue(1);

    useEffect(() => {
        if (reduceMotion) {
            translateY.value = focused ? -8 : 0;
            scale.value = 1;
            circleScale.value = focused ? 1 : 0;
            labelScale.value = focused ? 1 : 0;
            labelOpacity.value = focused ? 1 : 0;
            return;
        }

        if (focused) {
            translateY.value = withSpring(-14, springBouncy);
            scale.value = withSpring(1.1, springSmooth);
            circleScale.value = withSpring(1, springBouncy);
            labelScale.value = withSpring(1, springSmooth);
            labelOpacity.value = withTiming(1, timingFast);
        } else {
            translateY.value = withSpring(6, springSmooth);
            scale.value = withSpring(1, springSmooth);
            circleScale.value = withTiming(0, timingFast);
            labelScale.value = withTiming(0, timingFast);
            labelOpacity.value = withTiming(0, timingFast);
        }
    }, [focused, reduceMotion, springSmooth, springBouncy, timingFast]);

    useEffect(() => {
        if (item.route === 'Notificaciones' && unreadCount > 0 && !reduceMotion) {
            badgeScale.value = withSequence(
                withSpring(1.25, springSnappy),
                withSpring(1, springBouncy)
            );
        }
    }, [unreadCount, item.route, reduceMotion, springSnappy, springBouncy]);

    const containerAnimatedStyle = useAnimatedStyle(() => ({
        transform: [
            { translateY: translateY.value },
            { scale: reduceMotion ? 1 : scale.value },
        ],
    }));

    const circleAnimatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: circleScale.value }],
        opacity: circleScale.value,
    }));

    const labelAnimatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: reduceMotion ? 1 : labelScale.value }],
        opacity: labelOpacity.value,
    }));

    const badgeAnimatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: reduceMotion ? 1 : badgeScale.value }],
    }));

    const badgeAnnouncement =
        item.route === 'Notificaciones' && unreadCount > 0
            ? `, ${unreadCount} notificaciones sin leer`
            : '';

    return (
        <Pressable
            accessible={true}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={`${item.label}${badgeAnnouncement}`}
            onPress={onPress}
            onPressIn={() => {
                if (!reduceMotion) {
                    scale.value = withSpring(0.93, springSnappy);
                }
            }}
            onPressOut={() => {
                if (!reduceMotion) {
                    scale.value = withSpring(focused ? 1.1 : 1, springSmooth);
                }
            }}
            onFocus={() => setIsFocusedRing(true)}
            onBlur={() => setIsFocusedRing(false)}
            style={[
                { flex: 1, alignItems: "center", justifyContent: "center" },
                isFocusedRing && {
                    borderWidth: 2,
                    borderColor: colors.accent,
                    borderRadius: 14,
                    ...(Platform.OS === 'web'
                        ? ({ outlineColor: colors.accent, outlineStyle: 'solid', outlineWidth: 2 } as any)
                        : {}),
                },
            ]}
        >
            <Animated.View
                style={[{ flex: 1, alignItems: "center", justifyContent: "center" }, containerAnimatedStyle]}
            >
                <View
                    style={{
                        width: 46,
                        height: 46,
                        borderRadius: 23,
                        borderWidth: 4,
                        borderColor: colors.background,
                        backgroundColor: colors.background,
                        justifyContent: "center",
                        alignItems: "center",
                    }}
                >
                    <Animated.View
                        style={[
                            {
                                ...StyleSheet.absoluteFillObject,
                                backgroundColor: colors.buttonMain,
                                borderRadius: 23,
                            },
                            circleAnimatedStyle,
                        ]}
                    />
                    <View>
                        <MaterialCommunityIcons
                            name={focused ? item.activeIcon : item.inActiveIcon}
                            size={24}
                            color={focused ? colors.background : colors.buttonMain}
                        />

                        {/* BADGE DE NOTIFICACIONES */}
                        {item.route === 'Notificaciones' && unreadCount > 0 && (
                            <Animated.View
                                style={[
                                    {
                                        position: 'absolute',
                                        right: -8,
                                        top: -8,
                                        backgroundColor: palette.error,
                                        borderRadius: 10,
                                        minWidth: 18,
                                        height: 18,
                                        justifyContent: 'center',
                                        alignItems: 'center',
                                        borderWidth: 1.5,
                                        borderColor: colors.background,
                                        zIndex: 10,
                                    },
                                    badgeAnimatedStyle,
                                ]}
                            >
                                <Text style={{ color: 'white', fontSize: 9, fontWeight: 'bold' }}>
                                    {unreadCount > 99 ? '99+' : unreadCount}
                                </Text>
                            </Animated.View>
                        )}
                    </View>
                </View>
                <Animated.Text
                    style={[
                        { fontSize: 10, fontWeight: '700', color: colors.buttonMain, marginTop: 4 },
                        labelAnimatedStyle,
                    ]}
                >
                    {item.label}
                </Animated.Text>
            </Animated.View>
        </Pressable>
    );
};

const Tab = createBottomTabNavigator()

export default function NavigationMenu({ route }: any) {
    const [userData, setUserData] = useState<any>(null)
    const [isLoading, setIsLoading] = useState(true)
    const { colors } = useTheme();
    const [session, setSession] = useState<{userId: string | null, token: string | null}>({
        userId: route.params?.userId || null,
        token: route.params?.token || null
    })

    const getUserData = async (uid: string, tk: string) => {
            try {
                setIsLoading(true);
                const response = await fetch(`${API_BASE_URL}/users/${uid}`, {
                    headers: {
                        'Authorization': `Bearer ${tk}`
                    }
                });
                const contentType = response.headers.get('content-type') || '';
                const data = contentType.includes('application/json')
                    ? await response.json()
                    : { error: await response.text() };

                if (response.ok) {
                    setUserData(data);
                } else {
                    console.error("Error al cargar perfil:", data.error);
                }
            } catch (error) {
                console.error("Error en fetch:", error);
            } finally {
                setIsLoading(false);
            }
        };

    const { refreshUnreadCount } = useNotifications();

    useEffect(() => {
        const loadSession = async () => {
            let uid = session.userId;
            let tk = session.token;

            if (!uid || !tk) {
                uid = await AsyncStorage.getItem('userId');
                tk = await AsyncStorage.getItem('token');
                setSession({ userId: uid, token: tk });
            }

            if (uid && tk) {
                getUserData(uid, tk);
                refreshUnreadCount(); // Cargar contador inicial
            } else {
                setIsLoading(false);
            }
        };
        
        loadSession();
    }, [session.userId]);

    // Solo mostramos el spinner si NO tenemos datos del usuario aún.
    if (isLoading && !userData) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
                <ActivityIndicator size="large" color={colors.buttonMain} />
            </View>
        );
    }

    // Lógica de filtrado de pestañas
    const isLandlord = userData?.rol === "ARRENDADOR";
    const currentTabs = isLandlord ? LandlordTabs : StudentTabs;

    return (
        <Tab.Navigator
            screenOptions={{
                tabBarStyle: {
                    height: Platform.OS === 'ios' ? 84 : 76,
                    position: "absolute",
                    left: 1,
                    right: 1,
                    backgroundColor: colors.background,
                    borderTopWidth: 1,
                    borderTopColor: colors.border,
                    paddingBottom: Platform.OS === 'ios' ? 24 : 10,
                },
            }}
        >
            {currentTabs.map((item) => (
                <Tab.Screen
                    key={item.route}
                    name={item.route}
                    component={item.component}
                    initialParams={{ userId: session.userId, token: session.token }}
                    options={{
                        headerShown: false,
                        headerTitle: item.label,
                        headerStyle: { backgroundColor: colors.background },
                        headerTintColor: colors.textPrimary,
                        tabBarShowLabel: false,
                        tabBarButton: (props) => <TabButton {...props} item={item} />
                    }}
                />
            ))}
        </Tab.Navigator>
    )
}
