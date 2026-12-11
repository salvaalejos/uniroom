import { useQuery } from '@tanstack/react-query';
import { obtenerPerfil } from '../../../services/api';
import { queryKeys } from '../../../query/keys';

export function usePerfil(userId?: string | null, token?: string) {
    return useQuery({
        queryKey: queryKeys.perfil.detail(userId ?? 'anonimo'),
        enabled: Boolean(userId),
        queryFn: () => obtenerPerfil(userId as string, token),
        select: (data: any) => ({ ...data, rating: Number(data?.rating) || 0 }),
    });
}
