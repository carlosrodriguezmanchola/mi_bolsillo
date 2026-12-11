import { type Page, expect } from "@playwright/test";

export const CLAVE = "ClaveSegura123";

/** Crea una cuenta nueva (email único por llamada) e inicia sesión. Devuelve el email. */
export async function crearSesion(page: Page, prefijo: string): Promise<string> {
	const email = `e2e-${prefijo}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
	await page.goto("/register");
	await page.getByLabel(/Nombre/).fill("Persona de prueba");
	await page.getByLabel(/Email/).fill(email);
	await page.getByLabel(/Clave/).fill(CLAVE);
	await page.getByRole("button", { name: "Crear cuenta" }).click();
	await expect(page).toHaveURL(/\/login\?registered=1/);
	await page.getByLabel(/Email/).fill(email);
	await page.getByLabel(/Clave/).fill(CLAVE);
	await page.getByRole("button", { name: "Ingresar" }).click();
	await expect(page).toHaveURL(/\/$/);
	return email;
}
