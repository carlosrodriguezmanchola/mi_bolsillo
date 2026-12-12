import { type Page, expect, test } from "@playwright/test";
import { crearCategoria, crearSesion, crearSubcategoria, elegirCategoriaEnFormulario } from "./helpers";

// Escenarios 1 a 10 de la historia 3 (spec.md): registrar ingresos y gastos.
test.describe.configure({ mode: "serial" });

const visible = (page: Page, texto: string | RegExp) => page.getByText(texto).filter({ visible: true });

async function rellenar(
	page: Page,
	datos: { descripcion?: string; valor?: string; metodo?: string; fecha?: string },
	tipo: "gasto" | "ingreso" = "gasto",
) {
	const metodo = tipo === "gasto" ? /Método de pago/ : /Método de recepción/;
	if (datos.descripcion !== undefined) await page.getByLabel(/Descripción/).fill(datos.descripcion);
	if (datos.valor !== undefined) await page.getByLabel(/^Valor/).fill(datos.valor);
	if (datos.fecha !== undefined) await page.getByLabel(/Fecha y hora/).fill(datos.fecha);
	if (datos.metodo !== undefined) await page.getByLabel(metodo).fill(datos.metodo);
}

/** Minutos desde una fecha `AAAA-MM-DDTHH:mm` leída como hora local cualquiera. */
const minutos = (valor: string) => {
	const [f, h] = valor.split("T");
	const [y, m, d] = f.split("-").map(Number);
	const [hh, mm] = h.split(":").map(Number);
	return Date.UTC(y, m - 1, d, hh, mm) / 60000;
};

function ahoraBogota(): string {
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

test("sin categorías del tipo, el formulario explica que primero se crea una y lleva a Categorías", async ({ page }) => {
	await crearSesion(page, "tx-vacio");

	await page.goto("/expenses/new");
	await expect(visible(page, /primero necesitas una categoría de gasto/)).toBeVisible();
	await expect(page.getByLabel(/Descripción/)).toHaveCount(0);
	await page.getByRole("link", { name: "Ir a Categorías" }).click();
	await expect(page).toHaveURL(/\/categories\/new$/);

	await page.goto("/incomes/new");
	await expect(visible(page, /primero necesitas una categoría de ingreso/)).toBeVisible();
});

test("ingreso y gasto completos, categorías del tipo, subcategoría, fecha de Bogotá y alerta de presupuesto", async ({ page }) => {
	await crearSesion(page, "tx-flujo");
	await crearCategoria(page, { nombre: "Salario", tipo: "Ingreso", logo: "Dinero" });
	await crearCategoria(page, { nombre: "Comida", tipo: "Gasto", logo: "Comida", limite: "100" });
	await crearCategoria(page, { nombre: "Transporte", tipo: "Gasto", logo: "Bus" });
	await crearSubcategoria(page, "Comida", "Almuerzos");

	// 4. Cada formulario ofrece solo las categorías de su tipo.
	await page.goto("/incomes/new");
	await expect(page.getByRole("heading", { name: "Registrar ingresos" })).toBeVisible();
	const deIngreso = await page.getByLabel(/^Categoría/).locator("option").allTextContents();
	expect(deIngreso).toEqual(["Elige una categoría", "Salario"]);

	// 5. La fecha y hora vienen con el momento actual de Bogotá.
	const fecha = await page.getByLabel(/Fecha y hora/).inputValue();
	expect(fecha).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
	expect(Math.abs(minutos(fecha) - minutos(ahoraBogota()))).toBeLessThanOrEqual(3);

	// 1. Registrar un ingreso completo.
	await page.getByLabel(/^Categoría/).selectOption({ label: "Salario" });
	await rellenar(page, { descripcion: "Quincena", valor: "1000000", metodo: "Transferencia" }, "ingreso");
	await page.getByRole("button", { name: "Agregar ingreso" }).click();
	await expect(visible(page, "Ingreso registrado")).toBeVisible();
	await expect(page.getByTestId("budget-consumption")).toHaveCount(0);

	// 2 y 4. Gasto: solo categorías de gasto; la subcategoría es la de la categoría elegida.
	await page.goto("/expenses/new");
	const deGasto = await page.getByLabel(/^Categoría/).locator("option").allTextContents();
	expect(deGasto).toEqual(["Elige una categoría", "Comida", "Transporte"]);
	await page.getByLabel(/^Categoría/).selectOption({ label: "Comida" });
	await expect(page.getByLabel(/^Subcategoría/).locator("option", { hasText: "Almuerzos" })).toHaveCount(1);
	await page.getByLabel(/^Subcategoría/).selectOption({ label: "Almuerzos" });

	// Al cambiar de categoría la subcategoría se quita y se avisa.
	await page.getByLabel(/^Categoría/).selectOption({ label: "Transporte" });
	await expect(visible(page, "La subcategoría se quitó porque pertenece a otra categoría.")).toBeVisible();
	await expect(page.getByLabel(/^Subcategoría/).locator("option", { hasText: "Almuerzos" })).toHaveCount(0);

	// 8. Gasto de 90 con límite 100: sin alerta, con el porcentaje.
	await page.getByLabel(/^Categoría/).selectOption({ label: "Comida" });
	await page.getByLabel(/^Subcategoría/).selectOption({ label: "Almuerzos" });
	await rellenar(page, { descripcion: "Almuerzo grande", valor: "90", metodo: "Efectivo" });
	await page.getByRole("button", { name: "Agregar gasto" }).click();
	await expect(visible(page, "Gasto registrado")).toBeVisible();
	await expect(page.getByTestId("budget-consumption")).toContainText("90 %");
	await expect(page.getByTestId("budget-consumption").getByRole("alert")).toHaveCount(0);

	// 7. Un segundo gasto de 20 supera el límite: el gasto se guarda y aparece la alerta de la API.
	await page.getByRole("button", { name: "Registrar otro" }).click();
	await page.getByLabel(/^Categoría/).selectOption({ label: "Comida" });
	await rellenar(page, { descripcion: "Postre", valor: "20", metodo: "Efectivo" });
	await page.getByRole("button", { name: "Agregar gasto" }).click();
	await expect(visible(page, "Gasto registrado")).toBeVisible();
	await expect(page.getByTestId("budget-consumption").getByRole("alert")).toContainText("Superaste el presupuesto de esta categoría en este mes.");
	await expect(page.getByTestId("budget-consumption")).toContainText("110 %");
	await expect(page.getByTestId("budget-consumption")).toContainText("110,00");
});

test("errores en español junto a cada campo y sin guardar nada", async ({ page }) => {
	await crearSesion(page, "tx-err");
	await crearCategoria(page, { nombre: "Comida", tipo: "Gasto", logo: "Comida" });

	await page.goto("/expenses/new");
	await page.getByLabel(/Fecha y hora/).fill("");
	await page.getByRole("button", { name: "Agregar gasto" }).click();
	for (const mensaje of [
		"Elige una categoría.",
		"La descripción es obligatoria.",
		"El valor es obligatorio.",
		"El método de pago es obligatorio.",
		"La fecha y hora son obligatorias.",
	]) {
		await expect(visible(page, mensaje)).toBeVisible();
	}

	await page.getByLabel(/^Categoría/).selectOption({ label: "Comida" });
	await rellenar(page, { descripcion: "Café", metodo: "Efectivo", fecha: "2026-12-02T10:00" });
	for (const [valor, mensaje] of [
		["0", "El valor debe ser mayor que cero."],
		["-5", "El valor debe ser mayor que cero."],
		["1,234", "El valor puede tener como máximo 2 decimales."],
		["12.345", "El valor puede tener como máximo 2 decimales."],
	]) {
		await page.getByLabel(/^Valor/).fill(valor);
		await page.getByRole("button", { name: "Agregar gasto" }).click();
		await expect(visible(page, mensaje)).toBeVisible();
	}
	await expect(visible(page, "Gasto registrado")).toHaveCount(0);
});

test("un error de reglas de la API se muestra y conserva lo escrito; si falla la carga de subcategorías se puede seguir", async ({ page }) => {
	await crearSesion(page, "tx-api");
	await crearCategoria(page, { nombre: "Comida", tipo: "Gasto", logo: "Comida" });

	await page.goto("/expenses/new");
	// Elegir una categoría real y esperar a que la subcategoría se habilite prueba que React ya
	// hidrató; tocar el DOM antes provocaría un error de hidratación ajeno a la aplicación.
	await page.getByLabel(/^Categoría/).selectOption({ label: "Comida" });
	await expect(page.getByLabel(/^Subcategoría/)).toBeEnabled();
	// Una categoría que el servidor no conoce: se añade a la lista para provocar el rechazo.
	await page.getByLabel(/^Categoría/).evaluate((select: HTMLSelectElement) => {
		select.add(new Option("Categoría fantasma", "999999"));
	});
	await page.getByLabel(/^Categoría/).selectOption({ label: "Categoría fantasma" });
	await rellenar(page, { descripcion: "Algo", valor: "15", metodo: "Nequi" });
	await page.getByRole("button", { name: "Agregar gasto" }).click();

	// 10. El mensaje es el que devuelve la API y el formulario conserva lo escrito.
	await expect(page.getByRole("alert").filter({ hasText: /\S/ }).first()).toBeVisible();
	await expect(visible(page, "Gasto registrado")).toHaveCount(0);
	await expect(page.getByLabel(/Descripción/)).toHaveValue("Algo");
	await expect(page.getByLabel(/^Valor/)).toHaveValue("15");
	await expect(page.getByLabel(/Método de pago/)).toHaveValue("Nequi");

	// El backend no responde al pedir las subcategorías: mensaje en español y el formulario sigue usable.
	await page.route("**/api/categories/*/subcategories", (route) =>
		route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ detail: "No pudimos comunicarnos con el servidor. Inténtalo de nuevo." }) }),
	);
	await page.goto("/expenses/new");
	await page.getByLabel(/^Categoría/).selectOption({ label: "Comida" });
	await expect(visible(page, /No pudimos comunicarnos con el servidor/)).toBeVisible();
	await rellenar(page, { descripcion: "Pan", valor: "3", metodo: "Efectivo" });
	await page.getByRole("button", { name: "Agregar gasto" }).click();
	await expect(visible(page, "Gasto registrado")).toBeVisible();
});

test("un movimiento a las 23:59 del último día del mes queda en ese mes aunque cambie la zona horaria del navegador", async ({ browser }) => {
	const contexto = await browser.newContext({ timezoneId: "Asia/Tokyo" });
	const page = await contexto.newPage();
	await crearSesion(page, "tx-mes");
	await crearCategoria(page, { nombre: "Comida", tipo: "Gasto", logo: "Comida" });

	await page.goto("/expenses/new");
	await page.getByLabel(/^Categoría/).selectOption({ label: "Comida" });
	await rellenar(page, { descripcion: "Cena de fin de mes", valor: "50", metodo: "Efectivo", fecha: "2026-11-30T23:59" });
	await page.getByRole("button", { name: "Agregar gasto" }).click();
	await expect(visible(page, "Gasto registrado")).toBeVisible();
	await expect(visible(page, /30\/11\/2026 11:59 p\. m\./)).toBeVisible();
	await expect(page.getByRole("link", { name: /noviembre de 2026/ })).toHaveAttribute("href", "/expenses?month=2026-11");
	await contexto.close();
});

test("un doble clic en «Agregar» no registra el gasto dos veces", async ({ page }) => {
	await crearSesion(page, "tx-doble");
	await crearCategoria(page, { nombre: "Comida", tipo: "Gasto", logo: "Comida" });

	await page.goto("/expenses/new");
	await elegirCategoriaEnFormulario(page, "Comida");
	await rellenar(page, { descripcion: "Gasto de doble clic", valor: "10", metodo: "Efectivo" });
	await page.getByRole("button", { name: "Agregar gasto" }).dblclick();
	await expect(visible(page, "Gasto registrado")).toBeVisible();

	await page.goto("/expenses");
	await expect(page.getByRole("listitem").filter({ hasText: "Gasto de doble clic" })).toHaveCount(1);
	await expect(visible(page, /1 registro\b/)).toBeVisible();
});
