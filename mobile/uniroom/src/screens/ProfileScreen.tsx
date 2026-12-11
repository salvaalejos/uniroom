import { palette } from '../theme/palette';
import React, { useState, useEffect } from 'react';
import {
    StyleSheet,
    View,
    Text,
    Image,
    ScrollView,
    TouchableOpacity,
    SafeAreaView,
    Alert,
    ActivityIndicator,
    Modal,
    FlatList
} from 'react-native';
import { Ionicons, MaterialCommunityIcons, FontAwesome } from '@expo/vector-icons';
import { CommonActions } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';
import ThemeToggleButton from '../components/ThemeToggleButton';
import { API_BASE_URL } from '../config';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FadeInView } from '../components/motion/FadeInView';
import { AnimatedPressable } from '../components/motion/AnimatedPressable';
import { usePerfil } from '../features/perfil/hooks/usePerfil';
import { queryKeys } from '../query/keys';
import { obtenerTarjetas, eliminarTarjeta, obtenerTransacciones } from '../services/api';
import { announceError, announceSuccess } from '../accessibility/announce';

export default function ProfileScreen({ navigation, route }: any) {
    const [showTransactions, setShowTransactions] = useState(false);
    const [showLogoutModal, setShowLogoutModal] = useState(false);

    const { colors, isDark, toggleTheme } = useTheme();
    const queryClient = useQueryClient();

    const userId = route.params?.userId;
    const token = route.params?.token;
    console.log(userId)

    useEffect(() => {
        const parent = navigation.getParent()
        if (parent) parent.setOptions({ headerShown: false });
        return () => {
            if (parent) parent.setOptions({ headerShown: true });
        }
    }, [navigation])

    useEffect(() => {
        const unsubscribe = navigation.addListener('focus', () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.perfil.detail(userId) });
            queryClient.invalidateQueries({ queryKey: queryKeys.pagos.cards(userId) });
        });
        return unsubscribe;
    }, [navigation, userId, queryClient])

    const { data: userData, isLoading, error: profileError } = usePerfil(userId, token);

    useEffect(() => {
        if (profileError) {
            Alert.alert(
                "Error",
                (profileError as Error).message || "No se pudo cargar la información del perfil."
            );
        }
    }, [profileError]);

    const { data: savedCards = [] } = useQuery({
        queryKey: queryKeys.pagos.cards(userId),
        queryFn: () => obtenerTarjetas(token),
        enabled: !!userId,
    });

    const deleteCardMutation = useMutation({
        mutationFn: (cardId: string) => eliminarTarjeta(cardId, token),
        onMutate: async (cardId: string) => {
            const cardsKey = queryKeys.pagos.cards(userId);
            await queryClient.cancelQueries({ queryKey: cardsKey });
            const previousCards = queryClient.getQueryData<any[]>(cardsKey);
            queryClient.setQueryData<any[]>(cardsKey, (cards = []) =>
                cards.filter((card) => card.id !== cardId),
            );
            return { previousCards };
        },
        onError: (_error, _cardId, context) => {
            if (context?.previousCards) {
                queryClient.setQueryData(
                    queryKeys.pagos.cards(userId),
                    context.previousCards,
                );
            }
            announceError("No se pudo eliminar la tarjeta.");
            Alert.alert("Error", "No se pudo eliminar la tarjeta");
        },
        onSuccess: () => {
            announceSuccess("Tarjeta eliminada correctamente.");
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.pagos.cards(userId) });
        },
    });

    const deleteCard = (cardId: string) => {
        Alert.alert("Eliminar tarjeta", "¿Deseas eliminar esta tarjeta guardada?", [
            { text: "Cancelar", style: "cancel" },
            { text: "Eliminar", style: "destructive", onPress: () => deleteCardMutation.mutate(cardId) }
        ]);
    };

    const getCardIcon = (pmId: string) => {
        if (pmId === 'visa') return 'cc-visa';
        if (pmId === 'master') return 'cc-mastercard';
        if (pmId === 'amex') return 'cc-amex';
        return 'credit-card';
    };

    const handleLogout = async () => {
        try {
            console.log("[Profile] Cerrando sesión y limpiando storage...");
            await AsyncStorage.removeItem('token');
            await AsyncStorage.removeItem('userId');
            setShowLogoutModal(false);
            
            navigation.dispatch(
                CommonActions.reset({
                    index: 0,
                    routes: [{ name: 'Login' }],
                })
            );
        } catch (error) {
            console.error("[Profile] Error al cerrar sesión:", error);
            Alert.alert("Error", "No se pudo cerrar la sesión correctamente.");
        }
    }

    const { data: transactions = [], isFetching: loadingTransactions } = useQuery({
        queryKey: queryKeys.pagos.transacciones(userId),
        queryFn: () => obtenerTransacciones(userId, token),
        enabled: !!userId && showTransactions,
        staleTime: 0
    });

    if (isLoading) {
        return (
            <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.buttonMain} />
                <Text style={{ marginTop: 10, color: colors.textPrimary }}>Cargando UniRoomie...</Text>
            </View>
        );
    }

    if (!userData) return null;

    const imagenPerfil = userData.foto 
        ? { uri: `${API_BASE_URL}${userData.foto}` } 
        : require("../default_images/profile_photo.jpg");

    console.log("USER DATA RECIBIDO DE LA API:", JSON.stringify(userData, null, 2));

    const InfoRow = ({ icon, label, value }: any) => (
        <View style={styles.infoRow}>
            <View style={[styles.iconContainer, { backgroundColor: colors.background }]}>
                <MaterialCommunityIcons name={icon} size={24} color={colors.buttonMain} />
            </View>
            <View style={styles.textContainer}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
                <Text style={[styles.value, { color: colors.textPrimary }]}>{value}</Text>
            </View>
        </View>
    );

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <ScrollView contentContainerStyle={styles.scrollContent}>
                {/* Header con Foto y Rating */}
                <FadeInView delay={20} translateY={12} scaleFrom={0.96} style={styles.header}>
                    <Image source={imagenPerfil} style={[styles.profilePic, { borderColor: colors.cardBackground }]} accessibilityLabel="Foto de perfil" />
                    <Text style={[styles.userName, { color: colors.textPrimary }]} accessibilityRole="header">{userData.nombre + " " + userData.apellidos}</Text>
                    <View style={[styles.ratingBadge, { backgroundColor: isDark ? colors.cardBackground : palette.brandNavy }]} accessible={true} accessibilityLabel={`Calificación de usuario: ${userData.rating > 0 ? userData.rating : 0} estrellas`}>
                        <Text style={styles.ratingText}>{userData.rating > 0 ? userData.rating : "0"}</Text>
                        <Ionicons name="star" size={16} color={palette.gold} />
                    </View>
                </FadeInView>

                {/* Contenedor de Información */}
                <FadeInView delay={80} translateY={12} style={[styles.card, { backgroundColor: colors.cardBackground }]}>
                    <InfoRow 
                        icon="account-outline" 
                        label="Rol" 
                        value={userData.rol === 'ESTUDIANTE' ? 'Estudiante' : 'Arrendador'} 
                    />
                    <InfoRow 
                        icon="gender-transgender" 
                        label="Género" 
                        value={userData.genero === 'MASCULINO' ? 'Hombre' : userData.genero === 'FEMENINO' ? 'Mujer' : 'No Binario'} 
                    />
                    <InfoRow 
                        icon="email-outline" 
                        label="Correo Electrónico" 
                        value={userData.email} 
                    />
                    <InfoRow 
                        icon="phone-outline" 
                        label="Teléfono" 
                        value={userData.numero_contacto} 
                    />
                </FadeInView>

                <FadeInView delay={130} translateY={10} style={{ width: '100%', alignItems: 'center' }}>
                    <AnimatedPressable 
                        style={[styles.editButton, { backgroundColor: colors.buttonMain }]}
                        onPress={() => navigation.navigate('EditProfile', { userId, token, userData })}
                        accessibilityLabel="Editar Perfil"
                    >
                        <MaterialCommunityIcons name="account-edit-outline" size={24} color={colors.buttonText} />
                        <Text style={[styles.editButtonText, { color: colors.buttonText }]}>Editar Perfil</Text>
                    </AnimatedPressable>
                    <AnimatedPressable 
                        style={[styles.editButton, { backgroundColor: colors.buttonMain }]}
                        onPress={toggleTheme}
                        accessibilityRole="switch"
                        accessibilityState={{ checked: isDark }}
                        accessibilityLabel={isDark ? "Cambiar a Modo Claro" : "Cambiar a Modo Oscuro"}
                    >
                        <MaterialCommunityIcons name={isDark ? "white-balance-sunny" : "moon-waning-crescent"} size={24} color={colors.buttonText} />
                        <Text style={[styles.editButtonText, { color: colors.buttonText }]}>
                            {isDark ? "Cambiar a Modo Claro" : "Cambiar a Modo Oscuro"}
                        </Text>
                    </AnimatedPressable>
                    {userData.rol === 'ARRENDADOR' ? (
                        <AnimatedPressable 
                            style={[styles.editButton, { backgroundColor: colors.buttonMain }]}
                            onPress={() => navigation.navigate('HistorialPagosArrendador')}
                            accessibilityLabel="Historial de Ingresos"
                        >
                            <MaterialCommunityIcons name="cash-multiple" size={24} color={colors.buttonText} />
                            <Text style={[styles.editButtonText, { color: colors.buttonText }]}>Historial de Ingresos</Text>
                        </AnimatedPressable>
                    ) : (
                        <AnimatedPressable 
                            style={[styles.editButton, { backgroundColor: colors.buttonMain }]}
                            onPress={() => setShowTransactions(true)}
                            accessibilityLabel="Historial de Pagos"
                        >
                            <MaterialCommunityIcons name="text-box-check-outline" size={24} color={colors.buttonText} />
                            <Text style={[styles.editButtonText, { color: colors.buttonText }]}>Historial de Pagos</Text>
                        </AnimatedPressable>
                    )}
                </FadeInView>
                
                {/* Mis Tarjetas (solo estudiantes) */}
                {userData.rol === 'ESTUDIANTE' && savedCards.length > 0 && (
                    <FadeInView delay={180} translateY={10} style={[styles.card, { backgroundColor: colors.cardBackground, marginTop: 16 }]}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                            <MaterialCommunityIcons name="credit-card-multiple-outline" size={22} color={colors.textPrimary} />
                            <Text style={{ fontSize: 17, fontWeight: '700', color: colors.textPrimary, marginLeft: 8 }}>Mis Tarjetas</Text>
                        </View>
                        {savedCards.map((card: any) => (
                            <View key={card.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border || palette.gray200 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                                    <FontAwesome name={getCardIcon(card.payment_method?.id) as any} size={24} color={colors.textSecondary} />
                                    <View style={{ marginLeft: 12 }}>
                                        <Text style={{ fontSize: 15, fontWeight: '600', color: colors.textPrimary, letterSpacing: 1 }}>•••• {card.last_four_digits}</Text>
                                        <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                                            {card.cardholder?.name || 'Titular'} · Exp. {String(card.expiration_month).padStart(2, '0')}/{card.expiration_year}
                                        </Text>
                                    </View>
                                </View>
                                <TouchableOpacity onPress={() => deleteCard(card.id)} style={{ padding: 8 }} accessibilityRole="button" accessibilityLabel={`Eliminar tarjeta terminada en ${card.last_four_digits}`}>
                                    <MaterialCommunityIcons name="trash-can-outline" size={18} color={palette.error} />
                                </TouchableOpacity>
                            </View>
                        ))}
                    </FadeInView>
                )}

                <FadeInView delay={220} translateY={10} style={{ width: '100%', alignItems: 'center' }}>
                    <AnimatedPressable 
                        style={[styles.final_button, { backgroundColor: colors.buttonMain }]}
                        onPress={() => setShowLogoutModal(true)}
                        accessibilityLabel="Cerrar Sesión"
                    >
                        <MaterialCommunityIcons name="logout" size={24} color={colors.buttonText} />
                        <Text style={[styles.editButtonText, { color: colors.buttonText }]}>Cerrar Sesión</Text>
                    </AnimatedPressable>
                </FadeInView>
            </ScrollView>

            {/* Modal de Historial de Transacciones */}
            <Modal
                visible={showTransactions}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setShowTransactions(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { backgroundColor: colors.background }]} accessibilityViewIsModal>
                        <View style={styles.modalHeader}>
                            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Historial de Pagos</Text>
                            <TouchableOpacity
                                onPress={() => setShowTransactions(false)}
                                accessibilityRole="button"
                                accessibilityLabel="Cerrar historial de pagos"
                            >
                                <MaterialCommunityIcons name="close" size={24} color={colors.textPrimary} />
                            </TouchableOpacity>
                        </View>
                        
                        {loadingTransactions ? (
                            <ActivityIndicator size="large" color={colors.buttonMain} style={{ margin: 20 }} />
                        ) : transactions.length === 0 ? (
                            <Text style={[styles.noTransactionsText, { color: colors.textSecondary }]}>No tienes transacciones registradas.</Text>
                        ) : (
                            <FlatList
                                data={transactions}
                                keyExtractor={(item) => item.id_transaccion}
                                showsVerticalScrollIndicator={false}
                                renderItem={({ item }) => (
                                    <View style={[styles.transactionCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                                        <View style={styles.transactionHeader}>
                                            <Text style={[styles.transactionDate, { color: colors.textSecondary }]}>
                                                {new Date(item.fecha_creacion).toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' })}
                                            </Text>
                                            <View style={[
                                                styles.statusBadge, 
                                                { backgroundColor: item.estado === 'approved' ? colors.successBackground : colors.errorBackground }
                                            ]}>
                                                <Text style={[
                                                    styles.statusText,
                                                    { color: item.estado === 'approved' ? colors.success : colors.error }
                                                ]}>
                                                    {item.estado === 'approved' ? 'Aprobado' : item.estado}
                                                </Text>
                                            </View>
                                        </View>
                                        <Text style={[styles.transactionAmount, { color: colors.textPrimary }]}>${parseFloat(item.monto).toFixed(2)} MXN</Text>
                                        <Text style={[styles.transactionDesc, { color: colors.textPrimary }]}>{item.descripcion}</Text>
                                        {item.payment_id && (
                                            <Text style={[styles.transactionId, { color: colors.textSecondary }]}>MP ID: {item.payment_id}</Text>
                                        )}
                                    </View>
                                )}
                            />
                        )}
                    </View>
                </View>
            </Modal>

            {/* Modal de Confirmación de Cerrar Sesión */}
            <Modal
                visible={showLogoutModal}
                transparent
                animationType="fade"
                onRequestClose={() => setShowLogoutModal(false)}
            >
                <View style={styles.logoutOverlay}>
                    <View style={[styles.logoutCard, { backgroundColor: colors.cardBackground }]} accessibilityViewIsModal>
                        <MaterialCommunityIcons name="alert-circle-outline" size={56} color={colors.buttonMain} style={{ marginBottom: 16 }} />
                        <Text style={[styles.logoutTitle, { color: colors.textPrimary }]}>¿Cerrar sesión?</Text>
                        <Text style={[styles.logoutMessage, { color: colors.textSecondary }]}>
                            ¿Estás seguro de que deseas cerrar sesión? Tendrás que iniciar sesión nuevamente para acceder a tu cuenta.
                        </Text>
                        <View style={styles.logoutButtons}>
                            <TouchableOpacity 
                                style={[styles.logoutBtn, styles.logoutBtnCancel, { backgroundColor: colors.background, borderColor: colors.border }]}
                                onPress={() => setShowLogoutModal(false)}
                                accessibilityRole="button"
                                accessibilityLabel="Cancelar cierre de sesión"
                            >
                                <Text style={[styles.logoutBtnCancelText, { color: colors.textPrimary }]}>Cancelar</Text>
                            </TouchableOpacity>
                            <TouchableOpacity 
                                style={[styles.logoutBtn, styles.logoutBtnConfirm, { backgroundColor: colors.error }]}
                                onPress={handleLogout}
                                accessibilityRole="button"
                                accessibilityLabel="Confirmar cierre de sesión"
                            >
                                <Text style={styles.logoutBtnConfirmText}>Cerrar sesión</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    scrollContent: {
        padding: 20,
        alignItems: 'center',
    },
    header: {
        alignItems: 'center',
        marginBottom: 30,
        marginTop: 50,
    },
    profilePic: {
        width: 150,
        height: 150,
        borderRadius: 100,
        borderWidth: 4,
        borderColor: palette.white,
        marginBottom: 15,
    },
    userName: {
        fontSize: 24,
        fontWeight: 'bold',
        color: palette.brandNavy,
    },
    ratingBadge: {
        flexDirection: 'row',
        backgroundColor: palette.brandNavy,
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 20,
        alignItems: 'center',
        marginTop: 8,
    },
    ratingText: {
        color: palette.white,
        marginLeft: 0,
        marginRight: 5,
        fontWeight: 'bold',
    },
    card: {
        backgroundColor: palette.white,
        width: '100%',
        borderRadius: 20,
        padding: 20,
        shadowColor: palette.black,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: 5,
        marginBottom: 30,
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 20,
    },
    iconContainer: {
        width: 45,
        height: 45,
        backgroundColor: palette.brandBeige,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 15,
    },
    textContainer: {
        flex: 1,
    },
    label: {
        fontSize: 12,
        color: palette.gray500,
        textTransform: 'uppercase',
        letterSpacing: 1,
    },
    value: {
        fontSize: 16,
        color: palette.brandNavy,
        fontWeight: '600',
    },
    editButton: {
        backgroundColor: palette.brandOrange,
        flexDirection: 'row',
        width: '100%',
        padding: 16,
        borderRadius: 15,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
    },
    final_button: {
        backgroundColor: palette.brandOrange,
        flexDirection: 'row',
        width: '100%',
        padding: 16,
        borderRadius: 15,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 80,
        
    },
    editButtonText: {
        color: palette.white,
        fontSize: 18,
        fontWeight: 'bold',
        marginLeft: 10,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: palette.overlay,
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: palette.white,
        borderTopLeftRadius: 25,
        borderTopRightRadius: 25,
        height: '70%',
        padding: 20,
        paddingBottom: 40,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    modalTitle: {
        fontSize: 22,
        fontWeight: 'bold',
        color: palette.brandNavy,
    },
    noTransactionsText: {
        textAlign: 'center',
        color: palette.gray500,
        marginTop: 30,
        fontSize: 16,
    },
    transactionCard: {
        backgroundColor: palette.gray50,
        padding: 15,
        borderRadius: 12,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: palette.gray100,
    },
    transactionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    transactionDate: {
        color: palette.gray500,
        fontSize: 14,
        textTransform: 'capitalize',
    },
    statusBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
    },
    statusText: {
        fontSize: 12,
        fontWeight: 'bold',
        textTransform: 'uppercase',
    },
    transactionAmount: {
        fontSize: 20,
        fontWeight: 'bold',
        color: palette.brandNavy,
        marginBottom: 5,
    },
    transactionDesc: {
        fontSize: 14,
        color: palette.gray900,
        marginBottom: 5,
    },
    transactionId: {
        fontSize: 12,
        color: palette.gray500,
    },
    logoutOverlay: {
        flex: 1,
        backgroundColor: palette.overlay,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    logoutCard: {
        backgroundColor: palette.white,
        borderRadius: 24,
        padding: 32,
        alignItems: 'center',
        width: '100%',
        shadowColor: palette.black,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.2,
        shadowRadius: 20,
        elevation: 10,
    },
    logoutTitle: {
        fontSize: 22,
        fontWeight: 'bold',
        color: palette.brandNavy,
        marginBottom: 8,
    },
    logoutMessage: {
        fontSize: 15,
        color: palette.gray600,
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: 24,
    },
    logoutButtons: {
        flexDirection: 'row',
        gap: 12,
        width: '100%',
    },
    logoutBtn: {
        flex: 1,
        padding: 14,
        borderRadius: 12,
        alignItems: 'center',
    },
    logoutBtnCancel: {
        backgroundColor: palette.gray100,
        borderWidth: 1,
        borderColor: palette.brandBeige,
    },
    logoutBtnCancelText: {
        color: palette.brandNavy,
        fontWeight: '600',
        fontSize: 16,
    },
    logoutBtnConfirm: {
        backgroundColor: palette.brandOrange,
    },
    logoutBtnConfirmText: {
        color: palette.white,
        fontWeight: 'bold',
        fontSize: 16,
    },
});