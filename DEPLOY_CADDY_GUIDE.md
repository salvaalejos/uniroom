# Guía de Despliegue en Producción (Servidor `165.227.200.92` + Caddy + Supabase)

Esta guía explica paso a paso cómo desplegar el backend de **UniRoom** en tu servidor con IP pública `165.227.200.92` usando **Caddy** y **Docker Compose** (o PM2/Systemd), **sin tocar los puertos por defecto (`80`/`443`) ni el `8080`**.

---

## Arquitectura de Puertos

Para no interferir con tus otros proyectos en `:80`, `:443` ni `:8080`, usamos el puerto público **`:4000`** en Caddy:

- **Puerto público `4000` (Caddy)**: Único puerto expuesto al exterior (`http://165.227.200.92:4000`).
  - Redirige `/socket.io/*` automáticamente al servidor WebSocket interno (`127.0.0.1:3001`).
  - Redirige todo el resto del tráfico HTTP y archivos estáticos (`/public/*`) a la API de Elysia (`127.0.0.1:3000`).
- **Puertos internos `127.0.0.1:3000` y `127.0.0.1:3001`**: Escuchan únicamente en `localhost` dentro del servidor para que no sean accesibles directamente desde fuera sin pasar por Caddy.

---

## Paso 1: Subir el código al servidor (`165.227.200.92`)

Conéctate por SSH a tu servidor:

```bash
ssh root@165.227.200.92
```

Clona o actualiza tu repositorio en el servidor (por ejemplo en `/var/www/uniroom` o `~/uniroom`):

```bash
git clone <URL_DE_TU_REPO> /var/www/uniroom
cd /var/www/uniroom
```

Crea o verifica el archivo `/var/www/uniroom/backend/app/.env` con tus credenciales de **Supabase** (que ya están sincronizadas):

```ini
DATABASE_URL="postgresql://postgres.<PROJECT_REF>:<TU_PASSWORD>@aws-1-us-west-2.pooler.supabase.com:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres.<PROJECT_REF>:<TU_PASSWORD>@aws-1-us-west-2.pooler.supabase.com:5432/postgres"

JWT_SECRET="<TU_JWT_SECRET>"
MP_ACCESS_TOKEN="<TU_MP_ACCESS_TOKEN>"
RESEND_API_KEY="<TU_RESEND_API_KEY>"

MP_APP_ID="<TU_MP_APP_ID>"
MP_CLIENT_SECRET="<TU_MP_CLIENT_SECRET>"
MP_REDIRECT_URI="http://165.227.200.92:4000/users/oauth/callback"

PORT=3000
WS_PORT=3001
```

---

## Paso 2: Levantar el Backend

Tienes dos opciones para correr el backend en el servidor:

### Opción A: Con Docker Compose (Recomendado)
Desde la raíz del proyecto (`/var/www/uniroom`):

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

Verifica que esté corriendo:
```bash
docker logs -f uniroom_backend_prod
```

*(Nota: Si los puertos internos `3000` o `3001` ya estuvieran ocupados internamente en tu VPS por otro contenedor, puedes cambiarlos en `docker-compose.prod.yml` a `127.0.0.1:3100:3000` y `127.0.0.1:3101:3001` y apuntar Caddy a `3100`/`3101`).*

### Opción B: Directamente con Bun + PM2 (Sin Docker)
Si prefieres correrlo directamente con Bun en el host:

```bash
cd /var/www/uniroom/backend/app
bun install
bunx prisma generate
pm2 start "bun run src/index.ts" --name uniroom-backend
pm2 save
```

---

## Paso 3: Configurar Caddy (`/etc/caddy/Caddyfile`)

Abre tu archivo de configuración de Caddy en el servidor:

```bash
sudo nano /etc/caddy/Caddyfile
```

Agrega el siguiente bloque al final de tu `Caddyfile` (sin modificar tus bloques actuales de `:80`, `:443` ni `:8080`):

```caddyfile
:4000 {
    # Incrementar límite de subida para fotos y videos de inmuebles
    request_body {
        max_size 50MB
    }

    # Redirigir conexiones de Socket.IO al servidor WebSocket (puerto 3001)
    @socketio {
        path /socket.io/*
    }
    reverse_proxy @socketio 127.0.0.1:3001

    # Redirigir peticiones REST y archivos estáticos (/public/*) a Elysia (puerto 3000)
    reverse_proxy 127.0.0.1:3000
}
```

Valida y recarga Caddy sin tirar tus otros servicios:

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

---

## Paso 4: Abrir el puerto `4000` en el Firewall

Si usas `ufw` en tu servidor Ubuntu/Debian (o el firewall de DigitalOcean):

```bash
sudo ufw allow 4000/tcp
sudo ufw status
```

---

## Paso 5: Probar la conexión

Desde tu computadora o desde el mismo servidor, verifica que Caddy responda a través del puerto `4000`:

```bash
curl http://165.227.200.92:4000/
# Debería responder: Hello Elysia

curl http://165.227.200.92:4000/inmuebles
# Debería responder: [] (o la lista de inmuebles en Supabase)
```

---

## Configuración lista en la App Móvil (`mobile/uniroom`)

Ya quedaron listos:
- `mobile/uniroom/.env`:
  ```ini
  EXPO_PUBLIC_API_URL=http://165.227.200.92:4000
  EXPO_PUBLIC_WS_URL=http://165.227.200.92:4000
  ```
- `mobile/uniroom/src/config.ts`: Configurado para apuntar por defecto a `http://165.227.200.92:4000` tanto para la API REST como para el WebSocket (`Socket.IO` usa automáticamente la ruta `/socket.io/` que Caddy enruta al puerto `3001`).

> **Importante**: Al reiniciar Expo después de cambios en `.env`, ejecuta `npx expo start -c` para limpiar la caché de variables de entorno.
