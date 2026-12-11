import { palette } from '../theme/palette';
import React, { useCallback, useMemo } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator, TouchableOpacity, RefreshControl } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useHistorialPagos } from '../features/pagos/hooks/useHistorialPagos';
import { DataStateView } from '../components/DataStateView';

type Transaccion = {
  id_transaccion: number;
  monto: number;
  estado: string;
  descripcion: string;
  fecha_creacion: string;
  comision_plataforma: number;
  estado_pago_arrendador: string;
  inmueble: { titulo: string };
  usuario: { nombre: string; apellidos: string };
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'TRANSFERIDO': return palette.success;
    case 'PENDIENTE': return palette.warningStrong;
    default: return palette.gray500;
  }
};

type TransaccionCardProps = {
  transaccion: Transaccion;
  colors: any;
};

const TransaccionCard = React.memo(({ transaccion, colors }: TransaccionCardProps) => (
  <View style={[styles.card, { backgroundColor: colors.cardBackground }]}>
    <View style={styles.cardHeader}>
      <Text style={[styles.property, { color: colors.textPrimary }]}>{transaccion.inmueble?.titulo || 'Renta'}</Text>
      <Text style={[styles.date, { color: colors.textSecondary }]}>{new Date(transaccion.fecha_creacion).toLocaleDateString()}</Text>
    </View>
    <View style={styles.cardBody}>
      <View>
        <Text style={[styles.label, { color: colors.textSecondary }]}>Inquilino:</Text>
        <Text style={[styles.value, { color: colors.textPrimary }]}>{transaccion.usuario?.nombre} {transaccion.usuario?.apellidos}</Text>
      </View>
      <View style={styles.amountContainer}>
        <Text style={[styles.amount, { color: colors.success }]}>${(transaccion.monto - (transaccion.comision_plataforma || 0)).toLocaleString('es-MX')} MXN</Text>
      </View>
    </View>
    <View style={styles.cardFooter}>
      <View style={styles.statusBadge}>
        <View style={[styles.statusDot, { backgroundColor: getStatusColor(transaccion.estado_pago_arrendador) }]} />
        <Text style={[styles.statusText, { color: colors.textPrimary }]}>{transaccion.estado_pago_arrendador}</Text>
      </View>
      {transaccion.comision_plataforma > 0 && (
        <Text style={[styles.feeText, { color: colors.textSecondary }]}>Comisión Uniroom: ${transaccion.comision_plataforma.toFixed(2)}</Text>
      )}
    </View>
  </View>
));

TransaccionCard.displayName = 'TransaccionCard';

export default function HistorialPagosArrendador({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const historialQuery = useHistorialPagos();

  const transacciones = useMemo(
    () => (historialQuery.data?.pages ?? []).flatMap((page) => page.items) as Transaccion[],
    [historialQuery.data],
  );

  const cargarMas = useCallback(() => {
    if (historialQuery.hasNextPage && !historialQuery.isFetchingNextPage) {
      void historialQuery.fetchNextPage();
    }
  }, [historialQuery.hasNextPage, historialQuery.isFetchingNextPage, historialQuery.fetchNextPage]);

  if (historialQuery.isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <DataStateView variant="loading" title="Cargando historial" message="Estamos reuniendo tus ingresos." />
      </View>
    );
  }

  if (historialQuery.isError && transacciones.length === 0) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <DataStateView
          variant="error"
          title="No se pudo cargar el historial"
          message="Revisa tu conexión e inténtalo de nuevo."
          onRetry={() => { void historialQuery.refetch(); }}
        />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Regresar"
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">Historial de Ingresos</Text>
      </View>

      <FlatList
        data={transacciones}
        keyExtractor={(item) => item.id_transaccion.toString()}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        removeClippedSubviews={true}
        contentContainerStyle={{ padding: 16 }}
        onEndReached={cargarMas}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl
            refreshing={historialQuery.isRefetching && !historialQuery.isFetchingNextPage}
            onRefresh={() => { void historialQuery.refetch(); }}
            colors={[colors.buttonMain]}
            tintColor={colors.buttonMain}
          />
        }
        renderItem={({ item }) => <TransaccionCard transaccion={item} colors={colors} />}
        ListFooterComponent={
          historialQuery.isFetchingNextPage ? (
            <ActivityIndicator style={{ marginVertical: 16 }} color={colors.buttonMain} />
          ) : null
        }
        ListEmptyComponent={<DataStateView variant="empty" compact title="Sin ingresos" message="Aún no tienes ingresos registrados." />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, elevation: 2, borderBottomWidth: 1 },
  backBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  title: { fontSize: 22, fontWeight: 'bold' },
  card: { borderRadius: 12, padding: 16, marginBottom: 12, elevation: 2, shadowOpacity: 0.1, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  property: { fontSize: 16, fontWeight: 'bold', flex: 1 },
  date: { fontSize: 12 },
  cardBody: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  label: { fontSize: 12 },
  value: { fontSize: 14, fontWeight: '500' },
  amountContainer: { alignItems: 'flex-end' },
  amount: { fontSize: 18, fontWeight: 'bold' },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, paddingTop: 12 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  statusText: { fontSize: 12, fontWeight: '600' },
  feeText: { fontSize: 12 },
  empty: { textAlign: 'center', marginTop: 40, fontSize: 16 },
});
