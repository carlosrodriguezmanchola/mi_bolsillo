import { type Page, expect } from "@playwright/test";

export const CLAVE = "ClaveSegura123";

/** Crea una cuenta nueva (email único por llamada) e inicia sesión. Devuelve el email. */
export async function crearSesion(page: Page, prefijo: string): Promise<string> {
	const email = `e2e-${prefijo}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
	await page.goto("/register");
	await page.getByLabel(/Nombre/).filter({ visible: true }).fill("Persona de prueba");
	await page.getByLabel(/Email/).filter({ visible: true }).fill(email);
	await page.getByLabel(/Clave/).filter({ visible: true }).fill(CLAVE);
	await page.getByRole("button", { name: "Crear cuenta" }).click();
	await expect(page).toHaveURL(/\/login\?registered=1/);
	await page.getByLabel(/Email/).filter({ visible: true }).fill(email);
	await page.getByLabel(/Clave/).filter({ visible: true }).fill(CLAVE);
	await page.getByRole("button", { name: "Ingresar" }).click();
	await expect(page).toHaveURL(/\/$/);
	return email;
}

/** Crea una categoría desde su formulario (el tipo y el logo se eligen por su nombre visible). */
export async function crearCategoria(
	page: Page,
	datos: { nombre: string; tipo: "Ingreso" | "Gasto"; logo: string; limite?: string },
	/** `false` cuando se espera que el servidor rechace la categoría (por ejemplo, nombre repetido). */
	esperarGuardado = true,
) {
	await page.goto("/categories/new");
	await page.getByLabel(/Nombre/).filter({ visible: true }).fill(datos.nombre);
	await page.getByRole("radio", { name: datos.tipo, exact: true }).check();
	await page.getByRole("radio", { name: datos.logo, exact: true }).click();
	if (datos.limite) await page.getByLabel(/Límite de presupuesto/).filter({ visible: true }).fill(datos.limite);
	await page.getByRole("button", { name: "Guardar" }).click();
	if (esperarGuardado) await expect(page).toHaveURL(/\/categories\?created=1/);
}

/** Crea una subcategoría (sin logo) dentro de una categoría ya existente. */
export async function crearSubcategoria(page: Page, categoria: string, nombre: string) {
	await page.goto("/categories");
	await page.getByRole("link", { name: new RegExp(categoria) }).first().click();
	await expect(page).toHaveURL(/\/categories\/\d+$/);
	await page.getByRole("link", { name: "Nueva subcategoría" }).click();
	await expect(page).toHaveURL(/\/subcategories\/new/);
	await page.getByLabel(/Nombre/).filter({ visible: true }).fill(nombre);
	await page.getByRole("button", { name: "Guardar" }).click();
	await expect(page).toHaveURL(/created=1/);
}

/** Fecha y hora actuales de America/Bogota como `AAAA-MM-DDTHH:mm`. */
export function ahoraBogota(): string {
	const partes = Object.fromEntries(
		new Intl.DateTimeFormat("en-US", {
			timeZone: "America/Bogota",
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			hour: "2-digit",
			minute: "2-digit",
			hourCycle: "h23",
		})
			.formatToParts(new Date())
			.map((p) => [p.type, p.value]),
	);
	return `${partes.year}-${partes.month}-${partes.day}T${partes.hour}:${partes.minute}`;
}

/** Mes `AAAA-MM` desplazado `delta` meses (negativo = hacia atrás). */
export function desplazarMes(mes: string, delta: number): string {
	const [anio, numero] = mes.split("-").map(Number);
	const indice = anio * 12 + (numero - 1) + delta;
	return `${Math.floor(indice / 12)}-${String((indice % 12) + 1).padStart(2, "0")}`;
}

/**
 * Elige una categoría en un formulario de movimiento y espera a que React la haya tomado
 * (la subcategoría se habilita). Un cambio hecho antes de hidratar se pierde, por eso se reintenta.
 */
export async function elegirCategoriaEnFormulario(page: Page, nombre: string) {
	await expect(async () => {
		await page.getByLabel(/^Categoría/).selectOption({ label: nombre });
		await expect(page.getByLabel(/^Subcategoría/)).toBeEnabled({ timeout: 1000 });
	}).toPass({ timeout: 15_000 });
}

export interface DatosMovimiento {
	categoria: string;
	subcategoria?: string;
	descripcion: string;
	valor: string;
	metodo: string;
	fecha: string;
}

/** Registra uno o varios movimientos seguidos con el formulario («Registrar otro» entre ellos). */
export async function registrarMovimientos(page: Page, tipo: "gasto" | "ingreso", lista: DatosMovimiento[]) {
	const plural = tipo === "gasto" ? "expenses" : "incomes";
	const boton = tipo === "gasto" ? "Agregar gasto" : "Agregar ingreso";
	const confirmacion = tipo === "gasto" ? "Gasto registrado" : "Ingreso registrado";
	const metodo = tipo === "gasto" ? /Método de pago/ : /Método de recepción/;
	await page.goto(`/${plural}/new`);
	for (const [indice, datos] of lista.entries()) {
		if (indice > 0) await page.getByRole("button", { name: "Registrar otro" }).click();
		await elegirCategoriaEnFormulario(page, datos.categoria);
		if (datos.subcategoria) await page.getByLabel(/^Subcategoría/).selectOption({ label: datos.subcategoria });
		await page.getByLabel(/Descripción/).fill(datos.descripcion);
		await page.getByLabel(/^Valor/).fill(datos.valor);
		await page.getByLabel(/Fecha y hora/).fill(datos.fecha);
		await page.getByLabel(metodo).fill(datos.metodo);
		await page.getByRole("button", { name: boton }).click();
		await expect(page.getByText(confirmacion).filter({ visible: true })).toBeVisible();
	}
}

export interface DiasDelMes {
	/** Hoy en Bogotá, `AAAA-MM-DD`. */
	hoy: string;
	mes: string;
	primero: string;
	ultimo: string;
	/** Un día antes de hoy; no existe si hoy es el primer día del mes. */
	anterior?: string;
	/** Un día después de hoy; no existe si hoy es el último día del mes. */
	posterior?: string;
}

/**
 * Elige los días de las pruebas **relativos a hoy y al mes**, nunca con fechas fijas ni
 * suponiendo que hoy está a mitad de mes: así las pruebas no fallan el primer o el último día del
 * mes (cuando no hay día anterior o posterior) ni al cambiar de mes.
 */
export function diasDelMes(ahora: string = ahoraBogota()): DiasDelMes {
	const mes = ahora.slice(0, 7);
	const hoyNumero = Number(ahora.slice(8, 10));
	const [anio, numero] = mes.split("-").map(Number);
	const ultimoNumero = new Date(Date.UTC(anio, numero, 0)).getUTCDate();
	const dia = (n: number) => `${mes}-${String(n).padStart(2, "0")}`;
	return {
		hoy: dia(hoyNumero),
		mes,
		primero: dia(1),
		ultimo: dia(ultimoNumero),
		anterior: hoyNumero > 1 ? dia(hoyNumero - 1) : undefined,
		posterior: hoyNumero < ultimoNumero ? dia(hoyNumero + 1) : undefined,
	};
}

/** `fechaHora("2026-12-11", "08:00")` → `2026-12-11T08:00`. */
export function fechaHora(dia: string, hora: string): string {
	return `${dia}T${hora}`;
}
