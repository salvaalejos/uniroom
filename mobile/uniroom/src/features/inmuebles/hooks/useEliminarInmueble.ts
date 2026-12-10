import { useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { eliminarInmuebleApi, type PaginatedResult } from '../../../services/api';
import { queryKeys } from '../../../query/keys';
import { announceError, announceSuccess } from '../../../accessibility/announce';

type InmuebleRaw = { id_inmueble: number };

export function useEliminarInmueble(userId?: string | null) {
    const queryClient = useQueryClient();
    const listKey = ['inmuebles', 'mis', userId ?? 'anonimo'] as const;

    return useMutation({
        mutationFn: (id: number) => eliminarInmuebleApi(id),
        onMutate: async (id) => {
            await queryClient.cancelQueries({ queryKey: listKey });
            const previous = queryClient.getQueriesData<InfiniteData<PaginatedResult<InmuebleRaw>>>({
                queryKey: listKey,
            });

            queryClient.setQueriesData<InfiniteData<PaginatedResult<InmuebleRaw>>>(
                { queryKey: listKey },
                (current) => {
                    if (!current) return current;
                    return {
                        ...current,
                        pages: current.pages.map((page) => {
                            const items = page.items.filter((item) => item.id_inmueble !== id);
                            const removed = page.items.length - items.length;
                            return {
                                ...page,
                                items,
                                total: Math.max(0, page.total - removed),
                            };
                        }),
                    };
                },
            );

            return { previous };
        },
        onError: (_error, _id, context) => {
            if (context?.previous) {
                for (const [key, data] of context.previous) {
                    queryClient.setQueryData(key, data);
                }
            }
            announceError('No se pudo eliminar el inmueble. Intenta de nuevo.');
        },
        onSuccess: () => {
            announceSuccess('Inmueble eliminado correctamente.');
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.inmuebles.all });
        },
    });
}
