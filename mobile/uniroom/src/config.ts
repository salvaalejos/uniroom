/**
 * Configuración centralizada de URLs del backend.
 *
 * Si se definen EXPO_PUBLIC_API_URL y EXPO_PUBLIC_WS_URL en mobile/uniroom/.env,
 * se utilizan para conectar con el backend desplegado en el servidor (165.227.200.92:4000 vía Caddy).
 * En caso contrario, detecta automáticamente la IP local de Expo para desarrollo local.
 */
import Constants from 'expo-constants';

const LOCAL_HOST_IP = '192.168.100.97';
export const PROD_SERVER_URL = 'http://165.227.200.92:4000';

function buildLocalUrl(port: number): string {
  const hostUri = Constants.expoConfig?.hostUri?.split(':').shift();
  const host = hostUri || LOCAL_HOST_IP;
  return `http://${host}:${port}`;
}

export const API_BASE_URL: string = (
  process.env.EXPO_PUBLIC_API_URL ||
  PROD_SERVER_URL ||
  buildLocalUrl(3000)
).replace(/\/$/, '');

export const WS_URL: string = (
  process.env.EXPO_PUBLIC_WS_URL ||
  PROD_SERVER_URL ||
  buildLocalUrl(3001)
).replace(/\/$/, '');
