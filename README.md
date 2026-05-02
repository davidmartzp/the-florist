# The Florist

Monorepo simple con:

- `Backend/`: API interna en Express + MySQL.
- `Frontend/`: panel administrativo en Angular.

## Scripts desde la raíz

```bash
npm run dev
npm run dev:backend
npm run dev:frontend
npm run build
npm run test
npm run db:init
npm run db:seed
npm run db:reset
```

### Qué hace cada uno

- `npm run dev`: levanta backend y frontend al tiempo.
- `npm run dev:backend`: levanta solo el backend.
- `npm run dev:frontend`: levanta solo Angular.
- `npm run build`: compila el frontend.
- `npm run test`: corre la validación actual del backend, chequeo sintáctico y build del frontend.
- `npm run db:init`: aplica el esquema MySQL.
- `npm run db:seed`: rellena la base con datos demo de floristería.
- `npm run db:reset`: reaplica esquema y luego ejecuta el seed.

## Seed demo

El seed carga datos realistas para una floristería:

- usuarios internos con permisos
- categorías, tags y catálogos
- métodos de envío
- productos con IVA, sin IVA y relaciones múltiples
- histórico de precios
- órdenes con distintos estados

`npm run db:seed` limpia primero los datos de negocio y luego vuelve a cargar la muestra.

### Credenciales demo

- `admin@floreriacolon.local` / `Floreria123!`
- `ventas@floreriacolon.local` / `Ventas123!`
- `catalogo@floreriacolon.local` / `Catalogo123!`
- `operaciones@floreriacolon.local` / `Operaciones123!`
