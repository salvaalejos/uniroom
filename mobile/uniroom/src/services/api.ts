import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../config';

const API_URL = API_BASE_URL;

async function getToken() {
  return await AsyncStorage.getItem('token');
}

export type PaginatedResult<T> = {
  items: T[];
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
  nextPage: number | null;
};

export async function apiRequest<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = await getToken();
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Error en la petición');
  }
  return response.json();
}

const authOptions = (token?: string): RequestInit =>
  token ? { headers: { Authorization: `Bearer ${token}` } } : {};

export const obtenerPerfil = (userId: string, token?: string) =>
  apiRequest(`/users/${userId}`, authOptions(token));

export const obtenerTarjetas = async (token?: string) => {
  const data = await apiRequest<{ cards?: any[] }>('/payments/cards', authOptions(token));
  return data.cards || [];
};

export const eliminarTarjeta = (cardId: string, token?: string) =>
  apiRequest(`/payments/cards/${cardId}`, {
    method: 'DELETE',
    ...authOptions(token),
  });

export const obtenerTransacciones = async (userId: string, token?: string) => {
  const data = await apiRequest<any>(`/users/${userId}/transactions`, authOptions(token));
  return Array.isArray(data) ? data : data.transacciones || [];
};

export const solicitarCita = (id_inmueble: number, fecha_hora: string) =>
  apiRequest('/citas/solicitar', {
    method: 'POST',
    body: JSON.stringify({ id_inmueble, fecha_hora }),
  });

export const obtenerMisCitas = () => apiRequest('/citas/mis-citas');

export const cancelarCita = (id: string) =>
  apiRequest(`/citas/${id}/cancelar`, {
    method: 'DELETE',
  });

export const cancelarCitaPorInmueble = (id_inmueble: number) =>
  apiRequest(`/citas/inmueble/${id_inmueble}/cancelar`, {
    method: 'DELETE',
  });

export const actualizarEstadoCita = (id: string, estado: string, motivo_rechazo?: string, nueva_fecha_hora?: string) =>
  apiRequest(`/citas/${id}/estado`, {
    method: 'PATCH',
    body: JSON.stringify({ estado, motivo_rechazo, nueva_fecha_hora }),
  });

export const decisionRenta = (id: string, decision: 'APROBAR' | 'RECHAZAR') =>
  apiRequest(`/citas/${id}/decision-renta`, {
    method: 'PUT',
    body: JSON.stringify({ decision }),
  });

export const decidirRenta = (id: string, decision: 'APROBAR' | 'RECHAZAR' | 'APROBADO' | 'RECHAZADO') =>
  decisionRenta(id, decision === 'APROBADO' ? 'APROBAR' : decision === 'RECHAZADO' ? 'RECHAZAR' : decision);

export const marcarCitaRealizada = (id: string) =>
  apiRequest(`/citas/${id}/realizada`, {
    method: 'PATCH',
    body: JSON.stringify({}),
  });

export const obtenerHistorialPagos = (page?: number, limit?: number) => {
  if (page === undefined && limit === undefined) {
    return apiRequest('/payments/history');
  }
  const params = new URLSearchParams();
  if (page !== undefined) params.append('page', String(page));
  if (limit !== undefined) params.append('limit', String(limit));
  return apiRequest(`/payments/history?${params.toString()}`);
};

export const obtenerRentaActual = (userId: string) =>
  apiRequest(`/users/${userId}/renta-actual`);

export const cancelarRenta = (userId: string) =>
  apiRequest(`/users/${userId}/cancelar-renta`, {
    method: 'DELETE',
  });

export const crearCalificacion = (data: { id_inmueble: number; calificacion: number; comentario?: string }) =>
  apiRequest('/calificaciones', {
    method: 'POST',
    body: JSON.stringify(data),
  });

export const crearCalificacionEstudiante = (data: { id_estudiante: string; calificacion: number; comentario?: string }) =>
  apiRequest('/calificaciones/estudiantes', {
    method: 'POST',
    body: JSON.stringify(data),
  });

export const obtenerMisInmuebles = (userId: string, page = 1, limit = 10) =>
  apiRequest<PaginatedResult<any>>(
    `/inmuebles?arrendadorId=${encodeURIComponent(userId)}&page=${page}&limit=${limit}`,
  );

export const obtenerNotificaciones = (userId: string, page = 1, limit = 20) =>
  apiRequest<PaginatedResult<any>>(
    `/api/notificaciones/${encodeURIComponent(userId)}?page=${page}&limit=${limit}`,
  );

export const obtenerNoLeidas = async (userId: string) => {
  const data = await apiRequest<any>(`/api/notificaciones/${encodeURIComponent(userId)}`);
  return Array.isArray(data) ? data : data.items || [];
};

export const obtenerContactosNotificacion = (userId: string) =>
  apiRequest(`/api/notificaciones/contactos/${encodeURIComponent(userId)}`);

export const marcarNotificacionVista = (id: string) =>
  apiRequest(`/api/notificaciones/${id}/visto`, { method: 'PATCH' });

export const crearNotificacion = (data: {
  usuario_id: string;
  titulo: string;
  mensaje: string;
  tipo?: string;
  relacionado_a?: string;
  remitente_nombre?: string;
}) =>
  apiRequest('/api/notificaciones', {
    method: 'POST',
    body: JSON.stringify(data),
  });

export const eliminarNotificacionesVistas = (userId: string) =>
  apiRequest(`/api/notificaciones/${encodeURIComponent(userId)}/todas`, { method: 'DELETE' });

export const ocultarCitasFinalizadas = () =>
  apiRequest('/citas/ocultar-todas', { method: 'PATCH' });

export const eliminarNotificacion = (id: string) =>
  apiRequest(`/api/notificaciones/${id}`, { method: 'DELETE' });

export const marcarTodasNotificacionesVistas = (userId: string) =>
  apiRequest(`/api/notificaciones/marcar-todo-leido/${encodeURIComponent(userId)}`, { method: 'POST' });

export const eliminarInmuebleApi = (id: number) =>
  apiRequest(`/inmuebles/${id}`, {
    method: 'DELETE',
  });

export const obtenerInmueble = (id: number) =>
  apiRequest(`/inmuebles/${id}`);

export const solicitarRecuperacionPassword = (email: string) =>
  apiRequest('/auth/forgot-password-otp', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });

export const crearTokenTarjetaMP = async (publicKey: string, data: Record<string, unknown>) => {
  const response = await fetch(
    `https://api.mercadopago.com/v1/card_tokens?public_key=${encodeURIComponent(publicKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  );
  const tokenData = await response.json();
  if (!response.ok) {
    throw new Error(tokenData.message || 'Error validando la tarjeta con Mercado Pago.');
  }
  return tokenData;
};

export const procesarPago = (data: Record<string, unknown>, token?: string) =>
  apiRequest('/payments/process', {
    method: 'POST',
    body: JSON.stringify(data),
    ...authOptions(token),
  });

export const obtenerInmueblesMapa = (filtrosActivos: any) => {
  let url = '/inmuebles';
  if (filtrosActivos) {
    const params = new URLSearchParams();
    if (filtrosActivos.precioMax && filtrosActivos.precioMax < 99999) params.append('precioMax', filtrosActivos.precioMax.toString());
    if (filtrosActivos.distanciaMax) params.append('distanciaMax', filtrosActivos.distanciaMax.toString());
    if (filtrosActivos.servicios?.length > 0) params.append('servicios', filtrosActivos.servicios.join(','));
    if (filtrosActivos.restricciones?.length > 0) params.append('restricciones', filtrosActivos.restricciones.join(','));
    if (filtrosActivos.calificacionMin > 0) params.append('calificacionMin', filtrosActivos.calificacionMin.toString());
    const queryString = params.toString();
    if (queryString) url += `?${queryString}`;
  }
  return apiRequest(url);
};
