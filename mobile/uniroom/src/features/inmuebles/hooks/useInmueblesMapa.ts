import { useQuery } from '@tanstack/react-query';
import { obtenerInmueblesMapa } from '../../../services/api';
import { queryKeys, type InmuebleFiltros } from '../../../query/keys';

export function useInmueblesMapa(filtros?: InmuebleFiltros | null) {
    return useQuery({
        queryKey: queryKeys.inmuebles.mapa(filtros),
        queryFn: () => obtenerInmueblesMapa(filtros),
    });
}
