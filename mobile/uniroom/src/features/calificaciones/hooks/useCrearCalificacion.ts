import { useMutation, useQueryClient } from '@tanstack/react-query';
import { crearCalificacion, crearCalificacionEstudiante } from '../../../services/api';
import { queryKeys } from '../../../query/keys';
import { announceError, announceSuccess } from '../../../accessibility/announce';

export type CalificacionInmuebleInput = {
    id_inmueble: number;
    calificacion: number;
    comentario?: string;
};

export function useCrearCalificacion() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (data: CalificacionInmuebleInput) => crearCalificacion(data),
        onMutate: async (data) => {
            const detailKey = queryKeys.inmuebles.detail(data.id_inmueble);
            await queryClient.cancelQueries({ queryKey: detailKey });
            const previous = queryClient.getQueryData<any>(detailKey);

            if (previous) {
                queryClient.setQueryData(detailKey, {
                    ...previous,
                    calificaciones: [
                        ...(previous.calificaciones ?? []),
                        {
                            id_calificacion: `optimista-${Date.now()}`,
                            calificacion: data.calificacion,
                            descripcion: data.comentario ?? null,
                            estudiante: null,
                            optimista: true,
                        },
                    ],
                });
            }

            return { previous, detailKey };
        },
        onError: (error, _data, context) => {
            if (context?.previous) {
                queryClient.setQueryData(context.detailKey, context.previous);
            }
            const message = error instanceof Error ? error.message : 'No se pudo enviar la calificación.';
            announceError(message);
        },
        onSuccess: () => {
            announceSuccess('¡Gracias por tu calificación!');
        },
        onSettled: (_data, _error, variables) => {
            queryClient.invalidateQueries({ queryKey: queryKeys.inmuebles.detail(variables.id_inmueble) });
            queryClient.invalidateQueries({ queryKey: ['inmuebles', 'mapa'] });
            queryClient.invalidateQueries({ queryKey: ['inmuebles', 'list'] });
        },
    });
}

export function useCrearCalificacionEstudiante() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (data: { id_estudiante: string; calificacion: number; comentario?: string }) =>
            crearCalificacionEstudiante(data),
        onSuccess: () => {
            announceSuccess('Estudiante calificado correctamente.');
            queryClient.invalidateQueries({ queryKey: ['perfil'] });
        },
        onError: (error) => {
            const message = error instanceof Error ? error.message : 'No se pudo calificar al estudiante.';
            announceError(message);
        },
    });
}
