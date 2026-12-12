# Guía de validación (Fase 1): Pantallas de la web

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

Guía para levantar la web contra el backend real y comprobar de punta a punta cada historia.
No contiene código de implementación; las rutas están en [contracts/routes.md](contracts/routes.md)
y las acciones en [contracts/actions.md](contracts/actions.md).

> En esta máquina PowerShell tiene los scripts deshabilitados: `npm` puede fallar por
> `npm.ps1`. Usa Git Bash (`npm …`) o PowerShell con `npm.cmd …`.

## Requisitos

- Node.js 24 y npm 11 (versiones con las que se investigó el plan).
- JDK 25 y PostgreSQL 18 local, para el backend (ver `backend-mi-bolsillo/CLAUDE.md`).
- La base `mi_bolsillo` creada a mano y vacía; el backend crea sus tablas al arrancar
  (`ddl-auto=update`). **No se crea ninguna otra base** (decisión del proyecto: una sola base
  para desarrollo y pruebas). No leas ni imprimas `backend-mi-bolsillo/.env`: tiene secretos.

## 1. Levantar el backend

El backend lee `backend-mi-bolsillo/.env` (plantilla: `.env.example`) con `DB_NAME`,
`DB_USERNAME`, `DB_PASSWORD`, `SERVER_PORT` y `JWT_SECRET`.

```bash
cd backend-mi-bolsillo
export JAVA_HOME="$USERPROFILE/.jdks/temurin-25.0.5.1"   # solo si java -version no es 25
./mvnw spring-boot:run
```

Comprueba que responde: `curl -i http://localhost:8080/api/v1/categories` debe dar `401` con
cuerpo `application/problem+json` (la API está viva y es privada).

## 2. Generar el cliente de la API y preparar la web

```bash
cd packages/api-client && npm install && npm run generate    # escribe src/schema.d.ts desde contracts/openapi.yaml
cd ../../web && npm install
cp .env.example .env                                         # API_BASE_URL=http://localhost:8080 (o la URL de producción)
npm run typecheck                                            # tsc --noEmit: compila contra el contrato
npm run dev                                                  # http://localhost:3000
```

`API_BASE_URL` es solo el origen del backend (por ejemplo `http://localhost:8080`, sin barra final
ni `/api/v1`; en producción, la URL real). Las rutas como `/api/v1/auth/register` van en el código.
Si falta, la web no arranca y el error nombra la variable. Es una variable **solo de servidor** (sin prefijo `NEXT_PUBLIC_`): el navegador
nunca conoce la dirección del backend. Si el puerto de `SERVER_PORT` no es 8080, cámbiala.

## 3. Escenarios de validación por historia

Usa un navegador con las herramientas de desarrollo abiertas (pestaña Aplicación → Cookies).

**Historia 1 — sesión (SC-001, SC-004, SC-005)**

1. Abre `http://localhost:3000/expenses` sin sesión → te lleva a `/login?next=%2Fexpenses`.
2. En `/register` crea una cuenta con un email nuevo → llegas a `/login` con un aviso de cuenta
   creada. Repite el mismo email → ves "El email ya está registrado." junto al formulario.
3. Inicia sesión → llegas a `/expenses` (el `next`). Verifica en Cookies: `mb_access` y
   `mb_refresh` son `HttpOnly`; `document.cookie` en la consola no las muestra.
4. Cierra y vuelve a abrir el navegador → sigues dentro (FR-005b).
5. Borra a mano solo `mb_access` y recarga o envía un formulario → la pantalla funciona y
   aparece un `mb_access` nuevo; un formulario a medias no se pierde.
6. Borra `mb_refresh` y recarga → vas a `/login`.
7. Con sesión, abre `/login` → te redirige a `/`. "Cerrar sesión" borra ambas cookies.

**Historia 2 — categorías (SC-003)**

1. Crea una categoría de gasto "Comida" con ícono `utensils` y límite 100. Intenta repetirla →
   mensaje de nombre duplicado de la API.
2. En el detalle crea la subcategoría "Almuerzos" (con y sin logo) y modifícala; quita el límite
   de la categoría y confirma en la lista que desapareció.
3. Crea una categoría de ingreso: el campo de límite no aparece.

**Historia 3 — registrar (SC-002, SC-007, SC-009)**

1. En `/incomes/new` registra un ingreso: solo se ofrecen categorías de ingreso; la fecha viene
   rellena con la hora de Bogotá; al guardar ves la confirmación con el mes.
2. En `/expenses/new` registra un gasto de 90 en "Comida" y luego uno de 20 → el segundo
   guarda y muestra la alerta de presupuesto con lo gastado, el límite y el porcentaje.
3. Registra uno a las 23:59 del último día de un mes → aparece en ese mes y con esa hora, aunque
   el navegador esté en otra zona horaria (cámbiala en las herramientas de desarrollo).
4. Deja un campo obligatorio vacío, escribe `0` o `-5` en el valor, `1,234` y `12.345` → mensajes
   en español junto al campo (no los del navegador).

**Historia 4 — historial y edición**

1. En `/expenses` ves el mes actual, de lo más reciente a lo más antiguo. Cambia de mes con el
   selector y con los enlaces; la URL cambia (`?month=`).
2. Con más de 20 movimientos en un mes (créalos con un guion o a mano) navega con
   Anterior/Siguiente; abre `?page=999` → ves "No hay registros en esta página".
3. Abre un movimiento, cambia su categoría → la subcategoría se vacía con aviso; guarda. Cambia
   la fecha a otro mes → desaparece del mes actual y aparece en el nuevo.
4. Abre `/expenses/999999` → "No encontrado". Comprueba que no hay ningún botón de borrar.

**Historia 5 — presupuesto**

1. En `/budget` ves cada categoría de gasto con lo gastado; "Comida" muestra límite, porcentaje
   (puede pasar de 100) y la alerta; una categoría sin límite muestra solo lo gastado.
2. Cambia de mes → las cifras se recalculan.

**Transversales**

- Detén el backend y envía un formulario → mensaje genérico en español, el formulario conserva
  lo escrito, "Reintentar" funciona al volver a levantarlo (FR-032).
- Pulsa dos veces "Guardar" → se crea un solo registro (FR-033).
- Recorre cada pantalla solo con teclado y con la ventana a 360 px de ancho (SC-011).
- Inicia sesión con otra cuenta en el mismo navegador → no queda rastro de la anterior (SC-010).

## 4. Pruebas automáticas

```bash
cd web
npm run lint          # ESLint (incluye la regla contra importar íconos desde la raíz del paquete)
npm run typecheck     # tsc --noEmit
npm test              # Vitest: unitarias, de componentes y de contrato
npm run build         # next build: valida Cache Components y la navegación instantánea
cd ../packages/api-client && npm run check   # regenera el esquema y falla si difiere del versionado
```

**Extremo a extremo (Playwright)** — con el backend levantado y la web en `localhost:3000`:

```bash
cd web
npm run e2e
```

- Cada ejecución crea su usuario con un email único (`e2e-<marca de tiempo>@example.test`), así
  que no se necesita una base nueva ni se borra nada.
- Para no mezclar los datos de las pruebas con los de desarrollo, arranca el backend con la
  variable de entorno `DB_NAME` apuntando al esquema aparte, creado antes a mano con
  `CREATE SCHEMA pruebas;` (el mismo que usan las pruebas del backend), por ejemplo
  `DB_NAME="mi_bolsillo?currentSchema=pruebas"` en el entorno del proceso (sin editar `.env`).
  Con `ddl-auto=update` el backend crea ahí sus tablas. Verifica que el proceso toma esa
  variable en lugar de la del `.env` antes de confiar en este aislamiento.
- No ejecutes `./mvnw test` mientras corre el E2E con ese esquema: las pruebas del backend usan
  `create-drop` sobre el mismo esquema `pruebas` y borrarían las tablas del E2E.
- **Nunca** apuntes nada con `create-drop` al esquema `public` (las pruebas del backend ya
  usan `TEST_DB_NAME=mi_bolsillo?currentSchema=pruebas`; comprueba que `currentSchema` sigue ahí
  antes de ejecutarlas).

## Cómo medir SC-001 a SC-003

Medición manual con una persona que no haya visto la aplicación (mínimo 3), con cronómetro desde
que abre la pantalla de partida hasta ver la confirmación, y con las categorías ya creadas cuando
el escenario lo supone:

| Criterio | Tarea cronometrada | Umbral |
|---|---|---|
| SC-001 | Registrarse, iniciar sesión y ver la pantalla principal | menos de 2 min, sin ayuda |
| SC-002 | Registrar un ingreso o un gasto completo | menos de 1 min |
| SC-003 | Crear una categoría con una subcategoría | menos de 2 min |

Se cumple si la persona lo logra en el umbral sin ayudas externas. Los resultados se anotan en
`checklists/ux-security.md` (notas) o en el PR; no son una prueba automática.

## Resultado esperado

Los cinco recorridos completos sin errores; `lint`, `typecheck`, `test` y `build` en verde;
`npm run check` sin diferencias; Playwright con todos los escenarios de aceptación en verde.
