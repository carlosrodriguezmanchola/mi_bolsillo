import { type Page, expect, test } from "@playwright/test";
import { crearSesion } from "./helpers";

// Escenarios 1 a 10 de la historia 2 (spec.md): categorías y subcategorías.
test.describe.configure({ mode: "serial" });

async function crearCategoria(page: Page, datos: { nombre: string; tipo: "Ingreso" | "Gasto"; logo: string; limite?: string }) {
	await page.goto("/categories/new");
	await page.getByLabel(/Nombre/).fill(datos.nombre);
	await page.getByRole("radio", { name: datos.tipo, exact: true }).check();
	await page.getByRole("radio", { name: datos.logo }).click();
	if (datos.limite) await page.getByLabel(/Límite de presupuesto/).fill(datos.limite);
	await page.getByRole("button", { name: "Guardar" }).click();
}

test("estado vacío, crear con logo y límite, filtro por tipo y nombre repetido", async ({ page }) => {
	await crearSesion(page, "cat");

	// 1. Estado vacío que invita a crear la primera.
	await page.goto("/categories");
	await expect(page.getByText(/Aún no tienes categorías/)).toBeVisible();
	await expect(page.getByRole("link", { name: "Crear categoría" }).first()).toBeVisible();

	// 4. Con tipo ingreso no se ofrece el límite.
	await page.goto("/categories/new");
	await page.getByRole("radio", { name: "Ingreso", exact: true }).check();
	await expect(page.getByLabel(/Límite de presupuesto/)).toHaveCount(0);

	// 5. Sin nombre ni logo: errores en español junto al campo y no se guarda nada.
	await page.getByRole("button", { name: "Guardar" }).click();
	await expect(page.getByText("El nombre es obligatorio.")).toBeVisible();
	await expect(page.getByText("Elige un logo.")).toBeVisible();

	// 2 y 3. Crear una de ingreso y una de gasto con límite.
	await crearCategoria(page, { nombre: "Salario", tipo: "Ingreso", logo: "Dinero" });
	await expect(page).toHaveURL(/\/categories\?created=1/);
	await crearCategoria(page, { nombre: "Comida", tipo: "Gasto", logo: "Comida", limite: "250000" });
	await expect(page).toHaveURL(/\/categories\?created=1/);
	await expect(page.getByText("Salario")).toBeVisible();
	const fila = page.getByRole("listitem").filter({ hasText: "Comida" });
	await expect(fila).toContainText("250.000,00");

	// 6. Nombre repetido (sin distinguir mayúsculas ni espacios extremos): mensaje de la API.
	await crearCategoria(page, { nombre: "  comida ", tipo: "Gasto", logo: "Pizza" });
	await expect(page.getByText(/ya existe/i)).toBeVisible();
	await expect(page).toHaveURL(/\/categories\/new/);

	// 10. Filtro por tipo.
	await page.goto("/categories?type=INCOME");
	await expect(page.getByText("Salario")).toBeVisible();
	await expect(page.getByText("Comida")).toHaveCount(0);
	await page.goto("/categories?type=EXPENSE");
	await expect(page.getByText("Comida")).toBeVisible();
	await expect(page.getByText("Salario")).toHaveCount(0);
});

test("modificar y quitar el límite; subcategorías: crear, repetir, quitar logo", async ({ page }) => {
	await crearSesion(page, "sub");
	await crearCategoria(page, { nombre: "Comida", tipo: "Gasto", logo: "Comida", limite: "100000" });
	await page.goto("/categories");
	await page.getByRole("link", { name: /Comida/ }).first().click();

	// 7. El tipo se muestra pero no se edita; se cambia el nombre y se quita el límite.
	await expect(page.getByRole("radio", { name: "Ingreso", exact: true })).toHaveCount(0);
	await page.getByLabel(/Nombre/).fill("Alimentación");
	await page.getByLabel(/Límite de presupuesto/).fill("");
	await page.getByRole("button", { name: "Guardar" }).click();
	await expect(page.getByText(/Guardado/)).toBeVisible();
	await page.goto("/categories");
	const fila = page.getByRole("listitem").filter({ hasText: "Alimentación" });
	await expect(fila).toBeVisible();
	await expect(fila).not.toContainText("100.000");

	// 8. Subcategorías con logo opcional.
	await page.getByRole("link", { name: /Alimentación/ }).first().click();
	await page.getByRole("link", { name: "Nueva subcategoría" }).click();
	await page.getByLabel(/Nombre/).fill("Almuerzos");
	await page.getByRole("radio", { name: "Pizza" }).click();
	await page.getByRole("button", { name: "Guardar" }).click();
	await expect(page.getByText("Almuerzos")).toBeVisible();

	// 9. Nombre repetido dentro de la categoría: mensaje de la API.
	await page.getByRole("link", { name: "Nueva subcategoría" }).click();
	await page.getByLabel(/Nombre/).fill("almuerzos");
	await page.getByRole("button", { name: "Guardar" }).click();
	await expect(page.getByText(/ya existe/i)).toBeVisible();

	// 8. Quitar el logo de una subcategoría existente.
	await page.goBack();
	await page.getByRole("link", { name: "Almuerzos" }).click();
	await page.getByRole("radio", { name: "Sin logo" }).click();
	await page.getByRole("button", { name: "Guardar" }).click();
	await expect(page.getByText(/Guardado/)).toBeVisible();
});
