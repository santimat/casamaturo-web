# Casa Maturo · Web

Sitio web y panel de administración de **Casa Maturo Bicicletas**. Incluye el catálogo público interactivo, la ficha técnica de cada modelo, consultas directas por WhatsApp y un panel privado para gestionar el inventario de bicicletas e imágenes.

## Stack

- **Framework:** [Astro 7](https://astro.build) (páginas públicas estáticas + rutas SSR con `@astrojs/vercel`)
- **Estilos:** [Tailwind CSS v4](https://tailwindcss.com) (`@tailwindcss/vite`) + fuentes `@fontsource-variable/space-grotesk` e `@fontsource-variable/inter`
- **Validación y HTTP:** Zod v4 + Axios
- **Runtime:** Node.js `>= 22.23.4` · gestor de paquetes `pnpm`

## Funcionalidades

### Sitio público (estático)
- **Inicio (`/`):** hero con secuencia interactiva de rotación por scroll (`BikeScrollSequence`), acceso directo a pedidos personalizados por WhatsApp y catálogo completo.
- **Catálogo:** búsqueda por texto, filtros por categoría y talle, ordenamiento por precio, paginación incremental, caché en `sessionStorage` para respuestas de la API e imágenes, y botón **Solicitar bicicleta** por WhatsApp cuando una búsqueda no arroja resultados.
- **Detalle de bicicleta (`/bicicleta?slug=...`):** galería de imágenes, ficha técnica, talles, colores disponibles, modelos relacionados y consultas directas por WhatsApp.

### Panel de administración (SSR + Middleware)
- **Autenticación (`/acceso`):** inicio de sesión contra `casa-maturo-api` (`POST /auth/login`), persistiendo el token en una cookie `HttpOnly` (`cm_admin_session`) sin exponerlo al navegador.
- **Protección de rutas (`src/middleware.ts`):**
  - Bloquea `/admin` y redirige a `/acceso` si no hay sesión válida.
  - Redirige `/acceso` a `/admin` si el usuario ya está autenticado.
- **CRUD de bicicletas (`/admin`):**
  - Listado paginado con búsqueda, filtros (categoría, estado activa/inactiva, orden) y toggle rápido de visibilidad.
  - Creación, edición y eliminación de modelos con precios formateados en tiempo real en formato argentino (`es-AR`).
  - Gestión de colores y stock por variante.
  - Galería de hasta 5 fotos con preview, eliminación en hover, reordenamiento por drag & drop (la primera es la portada), validación de formatos (JPG, PNG, WebP, AVIF, HEIC, GIF) y compresión automática en cliente para fotos pesadas (> 3,5 MB) antes de enviarlas al backend (Backblaze B2).

## Estructura del proyecto

```text
src/
├── assets/          # Íconos SVG y frames de la secuencia de scroll
├── components/      # Hero, BikeScrollSequence, Catalogo, CatalogCard, SiteFooter, etc.
├── layouts/         # Layout base (Base.astro)
├── lib/             # adminAuth, bikeFormat, whatsapp, configAxios, apiError, imageCache
├── middleware.ts    # Protección de /admin y redirección de /acceso
├── pages/
│   ├── index.astro              # Landing + catálogo público (estático)
│   ├── bicicleta.astro          # Ficha de detalle (estático)
│   ├── acceso.astro             # Login de administración (SSR)
│   ├── admin/index.astro        # Panel CRUD de bicicletas (SSR)
│   └── api/
│       ├── auth/                # login.ts, logout.ts (manejo de cookie HttpOnly)
│       └── admin/bikes/         # Proxy autenticado: index.ts, [id].ts, images.ts
├── schemas/         # Schemas Zod para filtros y bicicletas
├── services/        # Cliente de API pública con caché
└── styles/          # Tokens de diseño y estilos globales (global.css)
```

## Variables de entorno

Copiá `.env.example` a `.env` y completá los valores:

```env
# URL base del backend (casa-maturo-api), sin barra final
PUBLIC_API_URL=http://localhost:3001

# Número de WhatsApp para consultas (opcional; por defecto 5492346303743)
PUBLIC_WHATSAPP_NUMBER=5492346303743
```

## Desarrollo local

```bash
# Instalar dependencias
pnpm install

# Levantar servidor de desarrollo (http://localhost:4321)
pnpm dev

# Compilar para producción
pnpm build

# Previsualizar el build localmente
pnpm preview
```

## Deploy en Vercel

1. Conectá el repositorio en Vercel (el proyecto usa el adapter `@astrojs/vercel` configurado en `astro.config.mjs`).
2. Configurá **Node.js 22.x** en *Project Settings → Build & Deployment*.
3. Cargá las variables de entorno en Vercel:
   - `PUBLIC_API_URL`: URL pública de `casa-maturo-api` (ej. Railway).
   - `PUBLIC_WHATSAPP_NUMBER` *(opcional)*: número de WhatsApp en formato internacional sin símbolos.
4. Asegurate de incluir el dominio final de Vercel en `CORS_ORIGINS` del backend (`casa-maturo-api`).
