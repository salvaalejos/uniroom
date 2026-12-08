# UniRoomie UI Layer (Fase 1)

## Qué vino directo de `uniroomie-design-system@0.1.1`

- `uniroomieTokens`: importado en `src/ui/tokens.ts`. De aquí se reutilizan las escalas de `spacing`, `radius` y la referencia tipográfica.
- El contrato de props de los componentes base (`variant`, `size`, `loading`, `disabled`, `label`, `error`, `helperText`, `success`, `inputSize`, `options`, `checked`, `defaultChecked`, `onChange`, `items`, `activeItem`, `onNavigate`, `title`, `description`, `action`) se replica en los adaptadores.

## Qué NO se pudo importar directo y por qué

La versión `0.1.1` está compilada únicamente para DOM/Web:
- Renderiza elementos HTML (`button`, `div`, `input`, `label`, `select`, `nav`, `section`, `a`).
- Depende de `react-dom`, clases CSS y `style.css`.
- No incluye declaraciones de tipos en `dist/types/index.d.ts`, aunque `package.json` las declara (se añadió `src/types/uniroomie-design-system.d.ts` para tipar los tokens).

Renderizar esos componentes en React Native/Metro provocaría un crash. Por eso se crearon adaptadores nativos delgados que conservan la API pública de la librería y las dimensiones del sistema de diseño.

## Adaptadores nativos (`src/ui/`)

| Adaptador | Componente de la librería | Notas |
|---|---|---|
| `Button` | `Button` | Variantes `primary`/`secondary` (+ `ghost`/`danger`), tamaños 32/40/48 px, `loading`. |
| `Input` | `Input` | `TextInput` nativo con label, helper, error, success e `inputSize`. |
| `Card` | `Card` | Variantes `default`, `outlined`, `elevated`. |
| `Checkbox` | `Checkbox` | Controlado/no controlado. |
| `RadioButton` | `RadioButton` | Basado en `Pressable`, `checked`, `value`, `onChange`. |
| `Toggle` | `Toggle` | Switch nativo controlado/no controlado. |
| `Dropdown` | `Dropdown` | Selector nativo en modal (no existe `<select>` en RN). |
| `Navbar` | `Navbar` | Variantes `light`/`dark`. |
| `AnimatedPressable` | — | Envuelve `Button` cuando recibe `variant`; conserva animación y foco. |
| `UniRoomieLogo` | — | Logotipo de marca con área de respeto basada en la puerta del isotipo, ancho mínimo 40 px, nombre y slogan siempre presentes. |

## Tokens de marca

La paleta oficial del Manual de Marca (`#FC5D1F`, `#1A2530`, `#F5D0B5`, `#F5EFEB`) se define en `src/ui/tokens.ts` y `src/theme/colors.ts`. Los valores cromáticos genéricos de `uniroomieTokens.colors` (`#ff5a1f`, etc.) se sustituyen por la paleta oficial; las escalas de espaciado, radios y jerarquía tipográfica sí provienen de la librería.
