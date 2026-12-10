import { useInfiniteQuery } from '@tanstack/react-query';
import { obtenerMisInmuebles } from '../../../services/api';
import { queryKeys } from '../../../query/keys';

export const MIS_INMUEBLES_PAGE_SIZE = 8;

export function useMisInmuebles(userId?: string | null) {
    return useInfiniteQuery({
        queryKey: queryKeys.inmuebles.mis(userId ?? 'anonimo', MIS_INMUEBLES_PAGE_SIZE),
        enabled: Boolean(userId),
        initialPageParam: 1,
        queryFn: ({ pageParam }) =>
            obtenerMisInmuebles(userId as string, pageParam, MIS_INMUEBLES_PAGE_SIZE),
        getNextPageParam: (lastPage) => (lastPage.hasMore ? lastPage.nextPage : undefined),
    });
}
