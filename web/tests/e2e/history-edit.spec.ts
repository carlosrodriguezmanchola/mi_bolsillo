import { expect, test } from "@playwright/test";
import {
	ahoraBogota,
	crearCategoria,
	crearSesion,
	crearSubcategoria,
	desplazarMes,
	elegirCategoriaEnFormulario,
	registrarMovimientos,
} from "./helpers";

// Escenarios 1 a 10 de la historia 4 (spec.md): historial de un mes y modificación.
test.describe.configure({ mode: "serial" });

const MES = ahoraBogota().slice(0, 7);
const ANTERIOR = desplazarMes(MES, -1);
const dia = (mes: string, d: number, hora = "10:00") => `${mes}-${String(d).padStart(2, "0")}T${hora}`;
const visible = (page: import("@playwright/test").Page, texto: string | RegExp) =>
	page.getByText(texto).filter({ visible: true });

test("historial: orden, contenido, cambio de mes, paginación, página fuera de rango, mes vacío y sin borrar desde la lista", async ({ page }) => {
	test.setTimeout(240_000);
	await crearSesion(page, "hist");
	await crearCategoria(page, { nombre: "Comida", tipo: "Gasto", logo: "Comida" });
	await crearSubcategoria(page, "Comida", "Almuerzos");

	// 22 gastos en el mes actual (2 páginas de 20) y 1 en el mes anterior.
	const gastos = Array.from({ length: 22 }, (_, i) => ({
		categoria: "Comida",
		subcategoria: i === 21 ? "Almuerzos" : undefined,
		descripcion: `Gasto ${String(i + 1).padStart(2, "0")}`,
		valor: "1",
		metodo: "Efectivo",
		fecha: dia(MES, i + 1),
	}));
	gastos.push({ categoria: "Comida", subcategoria: undefined, descripcion: "Gasto viejo", valor: "45000,5", metodo: "Nequi", fecha: dia(ANTERIOR, 15, "09:30") });
	await registrarMovimientos(page, "gasto", gastos);

	// 1. Mes actual por defecto, del más reciente al más antiguo, con todos los datos de cada elemento.
	await page.goto("/expenses");
	await expect(page.getByRole("heading", { name: "Mis gastos" })).toBeVisible();
	await expect(page.getByText("Mostrando").filter({ visible: true })).toContainText(/\d{4}/);
	const elementos = page.getByRole("listitem").filter({ has: page.getByRole("link", { name: /Gasto \d\d/ }) });
	await expect(elementos).toHaveCount(20);
	await expect(elementos.nth(0)).toContainText("Gasto 22");
	await expect(elementos.nth(1)).toContainText("Gasto 21");
	await expect(elementos.nth(0)).toContainText("Comida / Almuerzos");
	await expect(elementos.nth(0)).toContainText("Efectivo");
	await expect(elementos.nth(0)).toContainText("1,00");
	await expect(elementos.nth(0)).toContainText(new RegExp(`22/${MES.slice(5)}/${MES.slice(0, 4)} 10:00 a\\. m\\.`));

	// 3. Paginación: sabe en qué página está y cuántas hay.
	await expect(visible(page, "Página 1 de 2")).toBeVisible();
	await expect(visible(page, /22 registros/)).toBeVisible();
	await page.getByRole("link", { name: /Siguiente/ }).click();
	await expect(page).toHaveURL(/page=2/);
	await expect(visible(page, "Página 2 de 2")).toBeVisible();
	await expect(visible(page, "Gasto 02")).toBeVisible();
	await expect(visible(page, "Gasto 01")).toBeVisible();
	await expect(page.getByRole("link", { name: /Siguiente/ })).toHaveCount(0);
	await page.getByRole("link", { name: /Anterior/ }).click();
	await expect(visible(page, "Página 1 de 2")).toBeVisible();
	// SC-008: escribir el número de página lleva directo a ella.
	await page.getByLabel("Ir a la página").fill("2");
	await page.getByRole("button", { name: "Ir" }).click();
	await expect(page).toHaveURL(/page=2/);
	await expect(visible(page, "Página 2 de 2")).toBeVisible();

	// Página fuera de rango: aviso distinto del mes vacío, con enlace a la primera.
	await page.goto("/expenses?page=999");
	await expect(visible(page, "No hay registros en esta página.")).toBeVisible();
	await page.getByRole("link", { name: /primera página/i }).click();
	await expect(visible(page, "Página 1 de 2")).toBeVisible();

	// 2. Cambio de mes con el selector: la URL lleva ?month= y se vuelve a la primera página.
	await page.goto("/expenses?page=2");
	await page.getByLabel("Mes", { exact: true }).selectOption(ANTERIOR);
	await page.getByRole("button", { name: "Ver" }).click();
	await expect(page).toHaveURL(new RegExp(`month=${ANTERIOR}`));
	await expect(page).not.toHaveURL(/page=/);
	await expect(visible(page, "Gasto viejo")).toBeVisible();
	await expect(page.getByRole("listitem").filter({ hasText: "Gasto 22" })).toHaveCount(0);
	await expect(page.getByRole("listitem").filter({ hasText: "Gasto viejo" })).toContainText("45.000,50");
	await expect(page.getByRole("listitem").filter({ hasText: "Gasto viejo" })).toContainText(new RegExp(`15/${ANTERIOR.slice(5)}/${ANTERIOR.slice(0, 4)} 9:30 a\\. m\\.`));
	await page.getByRole("link", { name: /Mes siguiente/ }).click();
	await expect(page).toHaveURL(new RegExp(`month=${MES}`));

	// 4. Un mes sin movimientos invita a registrar uno.
	await page.goto("/expenses?month=2020-01");
	await expect(visible(page, /No hay gastos en enero de 2020/)).toBeVisible();
	await expect(page.getByRole("link", { name: "Registrar gasto" }).first()).toBeVisible();

	// 10. La lista no ofrece borrar: eliminar se hace solo desde el detalle (spec 005).
	await page.goto("/expenses");
	await expect(page.getByRole("button", { name: /eliminar|borrar|quitar/i })).toHaveCount(0);
	await expect(page.getByRole("link", { name: /eliminar|borrar/i })).toHaveCount(0);

	// 9. Un identificador que no existe muestra «No encontrado».
	await page.goto("/expenses/999999");
	await expect(page.getByRole("heading", { name: "No encontrado" })).toBeVisible();
});

test("detalle y modificación: valor, fecha, categoría, método, quitar subcategoría, cambio de mes y alerta de presupuesto", async ({ page }) => {
	test.setTimeout(180_000);
	await crearSesion(page, "edit");
	await crearCategoria(page, { nombre: "Comida", tipo: "Gasto", logo: "Comida" });
	await crearCategoria(page, { nombre: "Transporte", tipo: "Gasto", logo: "Bus" });
	await crearCategoria(page, { nombre: "Mercado", tipo: "Gasto", logo: "Comida", limite: "100" });
	await crearSubcategoria(page, "Comida", "Almuerzos");

	await registrarMovimientos(page, "gasto", [
		{ categoria: "Comida", subcategoria: "Almuerzos", descripcion: "Almuerzo base", valor: "20", metodo: "Efectivo", fecha: dia(MES, 3) },
		{ categoria: "Mercado", descripcion: "Mercado uno", valor: "60", metodo: "Efectivo", fecha: dia(MES, 4) },
		{ categoria: "Mercado", descripcion: "Mercado dos", valor: "30", metodo: "Efectivo", fecha: dia(MES, 5) },
	]);

	// 5. El detalle muestra todos los campos del movimiento.
	await page.goto("/expenses");
	await page.getByRole("link", { name: /Almuerzo base/ }).click();
	await expect(page).toHaveURL(/\/expenses\/\d+$/);
	await expect(page.getByRole("heading", { name: "Modificar gasto" })).toBeVisible();
	await expect(page.getByLabel(/Descripción/)).toHaveValue("Almuerzo base");
	await expect(page.getByLabel(/^Valor/)).toHaveValue("20");
	await expect(page.getByLabel(/Método de pago/)).toHaveValue("Efectivo");
	await expect(page.getByLabel(/Fecha y hora/)).toHaveValue(/^\d{4}-\d{2}-\d{2}T10:00(:00)?$/);
	await expect(page.getByLabel(/^Categoría/).locator("option:checked")).toHaveText("Comida");
	await expect(page.getByLabel(/^Subcategoría/).locator("option:checked")).toHaveText("Almuerzos");

	// 7. Quitar la subcategoría y cambiar de categoría.
	await expect(async () => {
		await page.getByLabel(/^Subcategoría/).selectOption({ label: "Sin subcategoría" });
		await expect(page.getByLabel(/^Subcategoría/).locator("option:checked")).toHaveText("Sin subcategoría", { timeout: 1000 });
	}).toPass({ timeout: 15_000 });

	// 6. Modificar valor, fecha (a otro mes), categoría y método.
	await elegirCategoriaEnFormulario(page, "Transporte");
	await page.getByLabel(/^Valor/).fill("12,5");
	await page.getByLabel(/Método de pago/).fill("Nequi");
	await page.getByLabel(/Fecha y hora/).fill(dia(ANTERIOR, 20, "08:15"));
	await page.getByRole("button", { name: "Guardar cambios" }).click();
	await expect(visible(page, "Cambios guardados")).toBeVisible();
	await page.getByRole("link", { name: /Ver el historial de/ }).first().click();
	await expect(page).toHaveURL(new RegExp(`/expenses\\?month=${ANTERIOR}`));

	// El cambio se ve en el mes de su nueva fecha, con los datos nuevos, y ya no está en el mes anterior.
	const fila = page.getByRole("listitem").filter({ hasText: "Almuerzo base" });
	await expect(fila).toContainText("Transporte");
	await expect(fila).not.toContainText("Almuerzos");
	await expect(fila).toContainText("12,50");
	await expect(fila).toContainText("Nequi");
	await expect(fila).toContainText(new RegExp(`20/${ANTERIOR.slice(5)}/${ANTERIOR.slice(0, 4)} 8:15 a\\. m\\.`));
	await page.goto("/expenses");
	await expect(page.getByRole("listitem").filter({ hasText: "Almuerzo base" })).toHaveCount(0);

	// 8. Modificar un gasto de una categoría con límite que deja el mes por encima: alerta de la API.
	await page.getByRole("link", { name: /Mercado dos/ }).click();
	await expect(page).toHaveURL(/\/expenses\/\d+$/);
	await expect(page.getByLabel(/Descripción/)).toHaveValue("Mercado dos");
	await page.getByLabel(/^Valor/).fill("50");
	await page.getByRole("button", { name: "Guardar cambios" }).click();
	await expect(visible(page, "Cambios guardados")).toBeVisible();
	await expect(page.getByTestId("budget-consumption").getByRole("alert")).toContainText("Superaste el presupuesto de esta categoría en este mes.");
	await expect(page.getByTestId("budget-consumption")).toContainText("110 %");
});
