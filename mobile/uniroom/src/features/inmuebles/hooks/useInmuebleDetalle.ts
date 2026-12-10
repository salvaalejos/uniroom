import { useQuery } from '@tanstack/react-query';
import { obtenerInmueble } from '../../../services/api';
import { queryKeys } from '../../../query/keys';

export function useInmuebleDetalle(idInmueble?: number | null) {
    return useQuery({
        queryKey: queryKeys.inmuebles.detail(idInmueble ?? 0),
        enabled: Boolean(idInmueble),
        queryFn: () => obtenerInmueble(idInmueble as number),
    });
}
