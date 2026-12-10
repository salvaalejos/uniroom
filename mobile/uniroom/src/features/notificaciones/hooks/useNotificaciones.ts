import { useInfiniteQuery } from '@tanstack/react-query';
import { obtenerNotificaciones } from '../../../services/api';
import { queryKeys } from '../../../query/keys';

export const NOTIFICACIONES_PAGE_SIZE = 20;

export function useNotificaciones(userId?: string | null) {
    return useInfiniteQuery({
        queryKey: queryKeys.notificaciones.infinite(userId ?? 'anonimo'),
        enabled: Boolean(userId),
        initialPageParam: 1,
        queryFn: ({ pageParam }) =>
            obtenerNotificaciones(userId as string, pageParam, NOTIFICACIONES_PAGE_SIZE),
        getNextPageParam: (lastPage) => (lastPage.hasMore ? lastPage.nextPage : undefined),
    });
}
