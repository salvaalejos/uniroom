import { useQuery } from '@tanstack/react-query';
import { obtenerMisCitas } from '../../../services/api';
import { queryKeys } from '../../../query/keys';

type CitaOrdenable = {
    fecha_hora?: string | null;
};

export function useMisCitas(userId?: string | null) {
    return useQuery({
        queryKey: queryKeys.citas.list(userId ?? undefined),
        queryFn: obtenerMisCitas,
        select: (citas: CitaOrdenable[]) =>
            [...citas].sort((a, b) => {
                const fechaA = a.fecha_hora ? new Date(a.fecha_hora).getTime() : 0;
                const fechaB = b.fecha_hora ? new Date(b.fecha_hora).getTime() : 0;
                return fechaA - fechaB;
            }),
    });
}
