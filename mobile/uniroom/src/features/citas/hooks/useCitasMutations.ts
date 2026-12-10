import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
    actualizarEstadoCita,
    cancelarCita,
    decidirRenta,
    marcarCitaRealizada,
} from '../../../services/api';
import { queryKeys } from '../../../query/keys';
import { announceError, announceSuccess } from '../../../accessibility/announce';

type CitaCache = Array<{ id_cita: string; estado: string } & Record<string, unknown>>;

function updateCitaEstado(
    queryClient: ReturnType<typeof useQueryClient>,
    citaId: string,
    estado: string,
) {
    queryClient.setQueriesData<CitaCache>({ queryKey: ['citas', 'list'] }, (current) => {
        if (!current) return current;
        return current.map((cita) =>
            cita.id_cita === citaId ? { ...cita, estado } : cita,
        );
    });
}

function removeCita(
    queryClient: ReturnType<typeof useQueryClient>,
    citaId: string,
) {
    queryClient.setQueriesData<CitaCache>({ queryKey: ['citas', 'list'] }, (current) => {
        if (!current) return current;
        return current.filter((cita) => cita.id_cita !== citaId);
    });
}

export function useDecisionRenta() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ citaId, decision }: { citaId: string; decision: 'APROBAR' | 'RECHAZAR' }) =>
            decidirRenta(citaId, decision),
        onMutate: async ({ citaId, decision }) => {
            await queryClient.cancelQueries({ queryKey: ['citas', 'list'] });
            const previous = queryClient.getQueriesData<CitaCache>({ queryKey: ['citas', 'list'] });
            updateCitaEstado(queryClient, citaId, decision === 'APROBAR' ? 'RENTA_APROBADA' : 'RENTA_RECHAZADA');
            return { previous };
        },
        onError: (error, _variables, context) => {
            if (context?.previous) {
                for (const [key, data] of context.previous) {
                    queryClient.setQueryData(key, data);
                }
            }
            const message = error instanceof Error ? error.message : 'No se pudo registrar la decisión.';
            announceError(message);
        },
        onSuccess: (_data, variables) => {
            announceSuccess(
                variables.decision === 'APROBAR'
                    ? 'Renta aprobada. Se notificó al estudiante.'
                    : 'Renta rechazada. Se notificó al estudiante.',
            );
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.citas.list() });
            queryClient.invalidateQueries({ queryKey: ['notificaciones'] });
            queryClient.invalidateQueries({ queryKey: queryKeys.inmuebles.all });
        },
    });
}

export function useCancelarCita() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (citaId: string) => cancelarCita(citaId),
        onMutate: async (citaId) => {
            await queryClient.cancelQueries({ queryKey: ['citas', 'list'] });
            const previous = queryClient.getQueriesData<CitaCache>({ queryKey: ['citas', 'list'] });
            removeCita(queryClient, citaId);
            return { previous };
        },
        onError: (error, _citaId, context) => {
            if (context?.previous) {
                for (const [key, data] of context.previous) {
                    queryClient.setQueryData(key, data);
                }
            }
            const message = error instanceof Error ? error.message : 'No se pudo cancelar la cita.';
            announceError(message);
        },
        onSuccess: () => {
            announceSuccess('Solicitud de cita cancelada.');
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.citas.list() });
            queryClient.invalidateQueries({ queryKey: ['notificaciones'] });
            queryClient.invalidateQueries({ queryKey: ['inmuebles', 'mapa'] });
        },
    });
}

export function useActualizarEstadoCita() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({
            citaId,
            estado,
            motivoRechazo,
        }: {
            citaId: string;
            estado: string;
            motivoRechazo?: string;
        }) => actualizarEstadoCita(citaId, estado, motivoRechazo),
        onMutate: async ({ citaId, estado }) => {
            await queryClient.cancelQueries({ queryKey: ['citas', 'list'] });
            const previous = queryClient.getQueriesData<CitaCache>({ queryKey: ['citas', 'list'] });
            updateCitaEstado(queryClient, citaId, estado);
            return { previous };
        },
        onError: (error, _variables, context) => {
            if (context?.previous) {
                for (const [key, data] of context.previous) {
                    queryClient.setQueryData(key, data);
                }
            }
            const message = error instanceof Error ? error.message : 'No se pudo actualizar la cita.';
            announceError(message);
        },
        onSuccess: () => {
            announceSuccess('Cita actualizada y solicitante notificado.');
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.citas.list() });
            queryClient.invalidateQueries({ queryKey: ['notificaciones'] });
        },
    });
}

export function useMarcarCitaRealizada() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (citaId: string) => marcarCitaRealizada(citaId),
        onMutate: async (citaId) => {
            await queryClient.cancelQueries({ queryKey: ['citas', 'list'] });
            const previous = queryClient.getQueriesData<CitaCache>({ queryKey: ['citas', 'list'] });
            updateCitaEstado(queryClient, citaId, 'REALIZADA');
            return { previous };
        },
        onError: (error, _citaId, context) => {
            if (context?.previous) {
                for (const [key, data] of context.previous) {
                    queryClient.setQueryData(key, data);
                }
            }
            const message = error instanceof Error ? error.message : 'No se pudo registrar la visita.';
            announceError(message);
        },
        onSuccess: () => {
            announceSuccess('Visita registrada. Ya puedes autorizar la renta.');
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.citas.list() });
            queryClient.invalidateQueries({ queryKey: ['notificaciones'] });
        },
    });
}
