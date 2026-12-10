import { useQuery } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { obtenerRentaActual } from '../../../services/api';
import { queryKeys } from '../../../query/keys';

export function useRentaActual(userId?: string | null) {
    return useQuery({
        queryKey: queryKeys.rentas.actual(userId ?? 'anonimo'),
        enabled: Boolean(userId),
        queryFn: async () => {
            let currentUserId = userId;
            if (!currentUserId) {
                currentUserId = await AsyncStorage.getItem('userId');
            }
            if (!currentUserId) return null;
            const data = await obtenerRentaActual(currentUserId);
            return data.rentaActual;
        },
    });
}
