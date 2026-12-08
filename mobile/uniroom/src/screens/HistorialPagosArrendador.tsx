import { palette } from '../theme/palette';
import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { obtenerHistorialPagos } from '../services/api';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';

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

export default function HistorialPagosArrendador({ navigation }: any) {
  const [transacciones, setTransacciones] = useState<Transaccion[]>([]);
  const [loading, setLoading] = useState(true);
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  useEffect(() => {
    cargarHistorial();
  }, []);

  const cargarHistorial = async () => {
    try {
      const response = await obtenerHistorialPagos();
      setTransacciones(response.transacciones || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'TRANSFERIDO': return palette.success;
      case 'PENDIENTE': return palette.warningStrong;
      default: return palette.gray500;
    }
  };

  if (loading) return <ActivityIndicator style={{ marginTop: 50 }} />;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Historial de Ingresos</Text>
      </View>
      
      <FlatList
        data={transacciones}
        keyExtractor={(item) => item.id_transaccion.toString()}
        contentContainerStyle={{ padding: 16 }}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.property}>{item.inmueble?.titulo || 'Renta'}</Text>
              <Text style={styles.date}>{new Date(item.fecha_creacion).toLocaleDateString()}</Text>
            </View>
            <View style={styles.cardBody}>
              <View>
                <Text style={styles.label}>Inquilino:</Text>
                <Text style={styles.value}>{item.usuario?.nombre} {item.usuario?.apellidos}</Text>
              </View>
              <View style={styles.amountContainer}>
                <Text style={[styles.amount, { color: colors.success }]}>${(item.monto - (item.comision_plataforma || 0)).toLocaleString('es-MX')} MXN</Text>
              </View>
            </View>
            <View style={styles.cardFooter}>
              <View style={styles.statusBadge}>
                <View style={[styles.statusDot, { backgroundColor: getStatusColor(item.estado_pago_arrendador) }]} />
                <Text style={[styles.statusText, { color: colors.textPrimary }]}>{item.estado_pago_arrendador}</Text>
              </View>
              {item.comision_plataforma > 0 && (
                <Text style={styles.feeText}>Comisión Uniroom: ${item.comision_plataforma.toFixed(2)}</Text>
              )}
            </View>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No tienes ingresos registrados aún.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, elevation: 2, borderBottomWidth: 1 },
  backBtn: { padding: 8, marginRight: 8 },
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
