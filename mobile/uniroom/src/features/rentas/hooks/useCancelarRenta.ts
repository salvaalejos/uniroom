import { useMutation, useQueryClient } from '@tanstack/react-query';
import { cancelarRenta } from '../../../services/api';
import { queryKeys } from '../../../query/keys';
import { announceError, announceSuccess } from '../../../accessibility/announce';

export function useCancelarRenta(userId?: string | null) {
    const queryClient = useQueryClient();
    const key = queryKeys.rentas.actual(userId ?? 'anonimo');

    return useMutation({
        mutationFn: () => cancelarRenta(userId as string),
        onMutate: async () => {
            await queryClient.cancelQueries({ queryKey: key });
            const previous = queryClient.getQueryData(key);
            queryClient.setQueryData(key, null);
            return { previous };
        },
        onError: (error, _variables, context) => {
            if (context) {
                queryClient.setQueryData(key, context.previous);
            }
            const message = error instanceof Error ? error.message : 'No se pudo cancelar el contrato.';
            announceError(message);
        },
        onSuccess: () => {
            announceSuccess('Contrato cancelado. El inmueble quedó disponible nuevamente.');
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: ['rentas', 'actual'] });
            queryClient.invalidateQueries({ queryKey: queryKeys.inmuebles.all });
        },
    });
}
