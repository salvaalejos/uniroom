import { useQuery } from '@tanstack/react-query';
import { obtenerInmueblesMapa } from '../../../services/api';
import { queryKeys, type InmuebleFiltros } from '../../../query/keys';

export function useInmueblesMapa(filtros?: InmuebleFiltros | null) {
    return useQuery({
        queryKey: queryKeys.inmuebles.mapa(filtros),
        queryFn: () => obtenerInmueblesMapa(filtros),
        select: (data: any) => (
            Array.isArray(data) ? data : data?.inmuebles ?? data?.items ?? []
        ),
    });
}
