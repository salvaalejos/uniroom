import { useInfiniteQuery } from '@tanstack/react-query';
import { obtenerHistorialPagos, type PaginatedResult } from '../../../services/api';
import { queryKeys } from '../../../query/keys';

export const HISTORIAL_PAGE_SIZE = 10;

type HistorialPage = PaginatedResult<any> & { transacciones: any[] };

export function useHistorialPagos() {
    return useInfiniteQuery({
        queryKey: queryKeys.pagos.historial(),
        initialPageParam: 1,
        queryFn: async ({ pageParam }) => {
            const response = (await obtenerHistorialPagos(pageParam, HISTORIAL_PAGE_SIZE)) as HistorialPage;
            return {
                ...response,
                items: response.transacciones ?? [],
            };
        },
        getNextPageParam: (lastPage) => (lastPage.hasMore ? lastPage.nextPage : undefined),
    });
}
