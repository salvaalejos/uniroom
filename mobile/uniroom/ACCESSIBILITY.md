# Accesibilidad — UniRoom Mobile

Este documento describe las medidas de accesibilidad implementadas en la app móvil, las pruebas realizadas y las limitaciones conocidas.

## Implementación

### Componentes y navegación
- Roles accesibles (`button`, `radio`, `header`, `link`) en acciones, selectores de género/tarjeta/horarios y encabezados.
- `accessibilityLabel` descriptivo en botones con iconos, tarjetas de inmuebles, fotos de perfil y códigos OTP.
- `accessibilityState` (`disabled`, `busy`, `selected`) en botones de envío, pestañas, chips y opciones.
- Elementos decorativos (iconos, imágenes de fondo) marcados con `accessible={false}` o `accessibilityIgnoresInvertColors`.
- Área táctil mínima de 48 px mediante `minTouchTarget` en `src/ui/tokens.ts` y `hitSlop` en botones pequeños.

### Formularios
- `react-hook-form` + `zod` en Login, Registro, Verificar correo, Olvidé mi contraseña, Restablecer contraseña, Editar perfil, Pago, Agendar cita, Calificación de renta, Calificación de estudiante, Nuevo reporte, Publicación/edición de inmueble y Filtros del mapa.
- Mensajes de error asociados a cada campo con `accessibilityLiveRegion` en contenedores de error.
- Foco automático al primer campo inválido tras enviar (`focus()` sobre refs).
- Botones de envío bloqueados con estado `busy` mientras la petición está pendiente.
- Etiquetas explícitas en campos OTP, tarjeta, CVC, titular, asunto y mensaje.

### Anuncios dinámicos
- `src/accessibility/announce.ts` envuelve `AccessibilityInfo.announceForAccessibility` con fallback para web.
- `LiveAnnouncer` montado en `App.tsx` para anunciar éxito/error de mutaciones optimistas (eliminar inmueble, cancelar renta, citas, calificaciones).
- Regiones `polite`/`assertive` en errores y confirmaciones de pago, perfil y reportes.

### Movimiento reducido
- `src/hooks/useMotionConfig.ts` consulta `AccessibilityInfo.isReduceMotionEnabled`, `useReducedMotion` de Reanimated y `prefers-reduced-motion` en web.
- Componentes animados (`InmuebleCard`, `RatingStars`, `ConfirmModal`, `FadeInView`, `AnimatedPressable`, pantallas de inicio/mapa) desactivan o reducen animaciones cuando el usuario lo solicita.
- `MapWebScreen` usa `useReducedMotion` de Framer Motion.

### Contraste y tipografía
- Colores desde tokens/tema (`src/ui/tokens.ts`, `src/theme/palette.ts`) con variantes claro/oscuro.
- Textos principales y secundarios usan colores de contraste definidos por tema; no se introducen colores hardcodeados en los formularios migrados.

## Pruebas realizadas

### Estáticas
- `npx tsc --noEmit` en `mobile/uniroom` sin errores tras la migración de formularios y componentes.
- Revisión de que las acciones principales (`TouchableOpacity`/`Pressable`) incluyen rol, etiqueta y estado.

### Manuales recomendadas (pendientes de ejecutar en dispositivo)
- TalkBack (Android): navegación por lector de pantalla en Login, Registro, Home, Notificaciones, Editar perfil, Pago, Calendario y modales de calificación.
- VoiceOver (iOS): verificación de etiquetas, estados y anuncios en los mismos flujos.
- Teclado en web: tabulación por formularios, activación con Enter/Espacio, foco visible en tarjetas y modales.
- `prefers-reduced-motion` en web y ajuste "Reducir movimiento" en iOS/Android: confirmar la ausencia de animaciones de entrada y pulsación.
- Lectura de errores: confirmar que los mensajes de validación y los errores de servidor se anuncian sin mover el foco fuera del formulario.

## Limitaciones conocidas

- No se ejecutaron pruebas manuales con lector de pantalla ni pruebas automatizadas de accesibilidad en este entorno; las pruebas manuales de la sección anterior quedan pendientes.
- No se ejecutan pruebas automatizadas de accesibilidad (por ejemplo, `eslint-plugin-react-native-a11y` o Appium); la verificación es manual.
- `Upload_Renta.tsx` y `FiltrosModal.tsx` usan RHF/Zod y enfocan el primer campo inválido al enviar; la validación de medios, mapa y horarios conserva sus reglas de negocio.
- El tamaño de texto sigue escalando con la configuración del sistema, pero algunos estilos usan tamaños fijos y pueden truncarse en tamaños de fuente muy grandes.
- Los modales nativos de `react-native` no usan el elemento HTML `<dialog>`; `useWebModalA11y` implementa cierre con Escape, foco inicial, trampa de Tab y restauración del foco en web, y `accessibilityViewIsModal` delimita el contexto en iOS. Se aplica en los modales de notificaciones, `ConfirmModal`, `FiltrosModal` y la galería de `HomeScreen`.
- No se ejecutaron pruebas manuales con lector de pantalla en una matriz de dispositivos; quedan pendientes.
- No se garantiza contraste AA en todos los estados hover/pressed de web; los colores base sí fueron revisados.
