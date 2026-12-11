export type InmuebleFiltros = {
    precioMax?: number;
    distanciaMax?: number;
    servicios?: string[];
    restricciones?: string[];
    calificacionMin?: number;
};

export const queryKeys = {
    perfil: {
        detail: (userId: string) => ['perfil', userId] as const,
    },
    inmuebles: {
        all: ['inmuebles'] as const,
        list: (filtros?: InmuebleFiltros | null) => ['inmuebles', 'list', filtros ?? null] as const,
        mapa: (filtros?: InmuebleFiltros | null) => ['inmuebles', 'mapa', filtros ?? null] as const,
        detail: (id: number) => ['inmuebles', 'detail', id] as const,
        permiso: (id: number) => ['inmuebles', 'permiso', id] as const,
        mis: (userId: string, limit = 10) => ['inmuebles', 'mis', userId, limit] as const,
    },
    rentas: {
        actual: (userId: string) => ['rentas', 'actual', userId] as const,
    },
    citas: {
        list: (userId?: string) => ['citas', 'list', userId ?? 'me'] as const,
    },
    notificaciones: {
        all: ['notificaciones'] as const,
        infinite: (userId: string) => ['notificaciones', 'infinite', userId] as const,
        unread: (userId: string) => ['notificaciones', 'unread', userId] as const,
        contactos: (userId: string) => ['notificaciones', 'contactos', userId] as const,
    },
    pagos: {
        historial: (userId?: string) => ['pagos', 'historial', userId ?? 'me'] as const,
        cards: (userId: string) => ['pagos', 'cards', userId] as const,
        transacciones: (userId: string) => ['pagos', 'transacciones', userId] as const,
    },
    calificaciones: {
        inmueble: (idInmueble: number) => ['calificaciones', 'inmueble', idInmueble] as const,
    },
};
