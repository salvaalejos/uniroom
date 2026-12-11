import { palette } from '../theme/palette';
import React, { useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator, TouchableOpacity, Alert, RefreshControl } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useMisCitas } from '../features/citas/hooks/useMisCitas';
import { useCancelarCita, useDecisionRenta } from '../features/citas/hooks/useCitasMutations';
import { DataStateView } from '../components/DataStateView';

type Cita = {
  id_cita: string;
  fecha_hora: string;
  estado: string;
  inmueble: { titulo: string };
  estudiante?: { nombre: string; apellidos: string };
  anfitrion?: { nombre: string; apellidos: string };
  estado_renta?: string;
};

type CitaCardProps = {
  cita: Cita;
  colors: any;
  procesando: boolean;
  onDecision: (id: string, decision: 'APROBADO' | 'RECHAZADO') => void;
  onCancelar: (id: string, titulo: string) => void;
};

const CitaCard = React.memo(({ cita, colors, procesando, onDecision, onCancelar }: CitaCardProps) => (
  <View style={[styles.card, { backgroundColor: colors.cardBackground }]}>
    <Text style={[styles.property, { color: colors.textPrimary }]}>{cita.inmueble.titulo}</Text>
    <Text style={[styles.date, { color: colors.textSecondary }]}>{new Date(cita.fecha_hora).toLocaleString()}</Text>
    <Text style={[styles.status, { color: cita.estado === 'ACEPTADA' ? palette.success : cita.estado === 'RECHAZADA' ? palette.errorStrong : palette.gold }]}>
      Estado: {cita.estado}
    </Text>
    {cita.estado_renta && (
      <Text style={[styles.statusRenta, { color: cita.estado_renta === 'APROBADO' ? colors.success : colors.error }]}>
        Renta: {cita.estado_renta}
      </Text>
    )}

    {!cita.estudiante && cita.estado === 'PENDIENTE' && (
      <View style={styles.actionsContainer}>
        <TouchableOpacity
          style={[styles.btnAction, styles.btnReject]}
          onPress={() => onCancelar(cita.id_cita, cita.inmueble.titulo)}
          disabled={procesando}
          accessibilityRole="button"
          accessibilityLabel={`Cancelar solicitud de cita para ${cita.inmueble.titulo}`}
          accessibilityState={{ disabled: procesando }}
        >
          <Text style={styles.btnActionText}>Cancelar solicitud de cita</Text>
        </TouchableOpacity>
      </View>
    )}

    {cita.estudiante && cita.estado === 'ACEPTADA' && !cita.estado_renta && (
      <View style={styles.actionsContainer}>
        <TouchableOpacity
          style={[styles.btnAction, styles.btnApprove]}
          onPress={() => onDecision(cita.id_cita, 'APROBADO')}
          disabled={procesando}
          accessibilityRole="button"
          accessibilityLabel={`Aprobar renta para ${cita.estudiante.nombre} ${cita.estudiante.apellidos}`}
          accessibilityState={{ disabled: procesando }}
        >
          <Text style={styles.btnActionText}>Aprobar Renta</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btnAction, styles.btnReject]}
          onPress={() => onDecision(cita.id_cita, 'RECHAZADO')}
          disabled={procesando}
          accessibilityRole="button"
          accessibilityLabel={`Rechazar renta para ${cita.estudiante.nombre} ${cita.estudiante.apellidos}`}
          accessibilityState={{ disabled: procesando }}
        >
          <Text style={styles.btnActionText}>Rechazar</Text>
        </TouchableOpacity>
      </View>
    )}
  </View>
));

CitaCard.displayName = 'CitaCard';

export default function CalendarScreen() {
  const { colors } = useTheme();
  const citasQuery = useMisCitas();
  const decisionMutation = useDecisionRenta();
  const cancelarMutation = useCancelarCita();
  const citas = (citasQuery.data ?? []) as Cita[];
  const procesando = decisionMutation.isPending || cancelarMutation.isPending;

  const handleDecisionRenta = useCallback((id_cita: string, decision: 'APROBADO' | 'RECHAZADO') => {
    decisionMutation.mutate(
      { citaId: id_cita, decision: decision === 'APROBADO' ? 'APROBAR' : 'RECHAZAR' },
      {
        onSuccess: () => {
          Alert.alert('Éxito', `Se ha ${decision.toLowerCase()} al estudiante para rentar.`);
        },
        onError: (error: any) => {
          Alert.alert('Error', error.message || 'No se pudo registrar la decisión');
        },
      },
    );
  }, [decisionMutation.mutate]);

  const handleCancelarCita = useCallback((id_cita: string, titulo: string) => {
    Alert.alert(
      '¿Cancelar solicitud de cita?',
      `Tu cita para visitar "${titulo}" aún está pendiente de aprobación o rechazo. ¿Deseas cancelarla?`,
      [
        { text: 'Conservar', style: 'cancel' },
        {
          text: 'Sí, cancelar',
          style: 'destructive',
          onPress: () => {
            cancelarMutation.mutate(id_cita, {
              onSuccess: () => {
                Alert.alert('Cita cancelada', 'Tu solicitud de cita pendiente fue cancelada correctamente.');
              },
              onError: (error: any) => {
                Alert.alert('Error', error.message || 'No se pudo cancelar la cita');
              },
            });
          },
        },
      ],
    );
  }, [cancelarMutation.mutate]);

  if (citasQuery.isLoading) return <DataStateView variant="loading" title="Cargando citas" message="Consultando tus visitas programadas." />;

  if (citasQuery.isError && citas.length === 0) {
    return (
      <DataStateView
        variant="error"
        title="No se pudieron cargar las citas"
        message="Revisa tu conexión e inténtalo de nuevo."
        onRetry={() => { void citasQuery.refetch(); }}
      />
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">Calendario de Citas</Text>
      <FlatList
        data={citas}
        keyExtractor={(item) => item.id_cita}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        removeClippedSubviews={true}
        renderItem={({ item }) => (
          <CitaCard
            cita={item}
            colors={colors}
            procesando={procesando}
            onDecision={handleDecisionRenta}
            onCancelar={handleCancelarCita}
          />
        )}
        refreshControl={
          <RefreshControl
            refreshing={citasQuery.isRefetching}
            onRefresh={() => { void citasQuery.refetch(); }}
            colors={[colors.buttonMain]}
            tintColor={colors.buttonMain}
          />
        }
        ListEmptyComponent={<DataStateView variant="empty" compact title="Sin citas" message="No hay citas programadas." />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 20, marginTop: 25 },
  title: { fontSize: 25, fontWeight: 'bold', marginBottom: 16 },
  card: { borderRadius: 12, padding: 16, marginBottom: 12, elevation: 2 },
  property: { fontSize: 18, fontWeight: '600', marginBottom: 4 },
  date: { fontSize: 14, marginBottom: 4 },
  status: { fontSize: 14, fontWeight: '500' },
  statusRenta: { fontSize: 14, fontWeight: 'bold', marginTop: 4 },
  empty: { textAlign: 'center', marginTop: 40 },
  actionsContainer: { flexDirection: 'row', gap: 10, marginTop: 12 },
  btnAction: { flex: 1, minHeight: 48, paddingHorizontal: 12, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  btnApprove: { backgroundColor: palette.success },
  btnReject: { backgroundColor: palette.errorStrong },
  btnActionText: { color: palette.white, fontWeight: '600', fontSize: 14, textAlign: 'center' }
});
