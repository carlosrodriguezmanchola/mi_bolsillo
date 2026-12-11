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
