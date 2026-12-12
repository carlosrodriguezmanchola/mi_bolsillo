import { type Page, expect, test } from "@playwright/test";
import { ahoraBogota, crearCategoria, crearSesion, crearSubcategoria, desplazarMes, registrarMovimientos } from "./helpers";

// Escenarios de eliminar un ingreso o un gasto (spec 005): confirmación, cancelar, aviso,
// recálculo del presupuesto, "no encontrado" y doble envío.
test.describe.configure({ mode: "serial" });

const MES = ahoraBogota().slice(0, 7);
const ANTERIOR = desplazarMes(MES, -1);
const dia = (mes: string, d: number, hora = "10:00") => `${mes}-${String(d).padStart(2, "0")}T${hora}`;
const fila = (page: Page, categoria: string) =>
	page.getByRole("article").filter({ has: page.getByRole("heading", { name: categoria }) });
const item = (page: Page, texto: string) => page.getByRole("listitem").filter({ hasText: texto });

async function abrirDetalle(page: Page, lista: "expenses" | "incomes", descripcion: string, mes = MES) {
	await page.goto(`/${lista}?month=${mes}`);
	await page.getByRole("link", { name: new RegExp(descripcion) }).first().click();
	await expect(page).toHaveURL(new RegExp(`/${lista}/\\d+$`));
}

test("gasto: confirmación con sus datos, cancelar no cambia nada, eliminar recalcula presupuesto y vuelve a la lista del mes", async ({ page }) => {
	test.setTimeout(180_000);
	await crearSesion(page, "del-gasto");
	await crearCategoria(page, { nombre: "Comida", tipo: "Gasto", logo: "Comida", limite: "100" });
	await crearSubcategoria(page, "Comida", "Almuerzos");
	await registrarMovimientos(page, "gasto", [
		{ categoria: "Comida", descripcion: "Mercado", valor: "50", metodo: "Efectivo", fecha: dia(MES, 2) },
		{ categoria: "Comida", subcategoria: "Almuerzos", descripcion: "Duplicado", valor: "60", metodo: "Efectivo", fecha: dia(MES, 3, "14:30") },
		{ categoria: "Comida", descripcion: "Mercado viejo", valor: "30", metodo: "Efectivo", fecha: dia(ANTERIOR, 15) },
	]);

	// Antes de eliminar: 110 de 100, presupuesto superado.
	await page.goto("/budget");
	await expect(fila(page, "Comida")).toContainText("110 %");
	await expect(fila(page, "Comida").getByRole("alert")).toBeVisible();

	// Detalle del gasto del mes anterior para comprobar que se vuelve a SU mes: se hace al final.
	await abrirDetalle(page, "expenses", "Duplicado");
	const urlDetalle = page.url();

	// La confirmación dice qué se elimina y que no se puede deshacer.
	await page.getByRole("button", { name: "Eliminar gasto" }).click();
	const dialogo = page.getByRole("dialog", { name: "¿Eliminar este gasto?" });
	await expect(dialogo).toBeVisible();
	await expect(dialogo).toContainText("Duplicado");
	await expect(dialogo).toContainText("60,00");
	await expect(dialogo).toContainText(new RegExp(`03/${MES.slice(5)}/${MES.slice(0, 4)} 2:30 p\\. m\\.`));
	await expect(dialogo).toContainText("Esta acción no se puede deshacer.");
	// El foco inicial es la opción segura.
	await expect(dialogo.getByRole("button", { name: "Cancelar" })).toBeFocused();

	// Cancelar (botón, Escape y clic fuera) no cambia nada.
	await dialogo.getByRole("button", { name: "Cancelar" }).click();
	await expect(dialogo).toBeHidden();
	await page.getByRole("button", { name: "Eliminar gasto" }).click();
	await page.keyboard.press("Escape");
	await expect(dialogo).toBeHidden();
	await page.getByRole("button", { name: "Eliminar gasto" }).click();
	await page.mouse.click(5, 5);
	await expect(dialogo).toBeHidden();
	expect(page.url()).toBe(urlDetalle);
	await page.goto("/budget");
	await expect(fila(page, "Comida")).toContainText("110 %");

	// Eliminar: vuelve a la lista del mes del gasto con el aviso, sin el gasto.
	await page.goto(urlDetalle);
	await page.getByRole("button", { name: "Eliminar gasto" }).click();
	await page.getByRole("dialog").getByRole("button", { name: "Eliminar", exact: true }).click();
	await expect(page).toHaveURL(new RegExp(`/expenses\\?month=${MES}`));
	await expect(page.getByText("Gasto eliminado.").filter({ visible: true })).toBeVisible();
	await expect(item(page, "Duplicado")).toHaveCount(0);
	await expect(item(page, "Mercado")).toHaveCount(1);

	// El aviso no vuelve al recargar (se quitó ?deleted de la dirección).
	await expect(page).not.toHaveURL(/deleted=/);
	await page.reload();
	await expect(page.getByText("Gasto eliminado.")).toHaveCount(0);

	// "Atrás" no regresa al detalle eliminado (se reemplazó en el historial).
	await page.goBack();
	await expect(page).not.toHaveURL(urlDetalle);

	// El presupuesto se recalcula sin ese valor y la alerta desaparece.
	await page.goto("/budget");
	await expect(fila(page, "Comida")).toContainText("50 %");
	await expect(fila(page, "Comida").getByRole("alert")).toHaveCount(0);

	// El detalle eliminado ya no existe; la categoría y la subcategoría siguen.
	await page.goto(urlDetalle);
	await expect(page.getByRole("heading", { name: "No encontrado" })).toBeVisible();
	await page.goto("/categories");
	await expect(page.getByText("Comida").filter({ visible: true }).first()).toBeVisible();

	// Un gasto de otro mes vuelve a la lista de SU mes, no a la del mes actual.
	await abrirDetalle(page, "expenses", "Mercado viejo", ANTERIOR);
	await page.getByRole("button", { name: "Eliminar gasto" }).click();
	await page.getByRole("dialog").getByRole("button", { name: "Eliminar", exact: true }).click();
	await expect(page).toHaveURL(new RegExp(`/expenses\\?month=${ANTERIOR}`));
	await expect(page.getByText("Gasto eliminado.").filter({ visible: true })).toBeVisible();
});

test("ingreso: confirmación, eliminar quita el ingreso de la lista y del saldo, y la categoría sigue", async ({ page }) => {
	test.setTimeout(150_000);
	await crearSesion(page, "del-ingreso");
	await crearCategoria(page, { nombre: "Salario", tipo: "Ingreso", logo: "Dinero" });
	await registrarMovimientos(page, "ingreso", [
		{ categoria: "Salario", descripcion: "Quincena", valor: "1000", metodo: "Transferencia", fecha: dia(MES, 2) },
		{ categoria: "Salario", descripcion: "Ingreso repetido", valor: "400", metodo: "Efectivo", fecha: dia(MES, 3) },
	]);

	await abrirDetalle(page, "incomes", "Ingreso repetido");
	await page.getByRole("button", { name: "Eliminar ingreso" }).click();
	const dialogo = page.getByRole("dialog", { name: "¿Eliminar este ingreso?" });
	await expect(dialogo).toContainText("Ingreso repetido");
	await expect(dialogo).toContainText("400,00");
	await expect(dialogo).toContainText("Esta acción no se puede deshacer.");
	// Un ingreso no tiene presupuesto: no se menciona.
	await expect(dialogo).not.toContainText("presupuesto");
	await dialogo.getByRole("button", { name: "Eliminar", exact: true }).click();

	await expect(page).toHaveURL(new RegExp(`/incomes\\?month=${MES}`));
	await expect(page.getByText("Ingreso eliminado.").filter({ visible: true })).toBeVisible();
	await expect(item(page, "Ingreso repetido")).toHaveCount(0);
	await expect(item(page, "Quincena")).toHaveCount(1);

	// El saldo del mes ya no suma el ingreso eliminado.
	await page.goto("/");
	await expect(page.getByText("1.000,00").filter({ visible: true }).first()).toBeVisible();
	await expect(page.getByText("1.400,00")).toHaveCount(0);

	// La categoría sigue disponible para registrar otro ingreso.
	await page.goto("/incomes/new");
	await expect(page.getByLabel(/^Categoría/).locator("option", { hasText: "Salario" })).toHaveCount(1);
});

test("no encontrado: registro eliminado en otra pestaña, ajeno y doble envío", async ({ browser, page }) => {
	test.setTimeout(180_000);
	await crearSesion(page, "del-404");
	await crearCategoria(page, { nombre: "Comida", tipo: "Gasto", logo: "Comida" });
	await registrarMovimientos(page, "gasto", [
		{ categoria: "Comida", descripcion: "Fantasma", valor: "10", metodo: "Efectivo", fecha: dia(MES, 2) },
	]);

	// Se abre el detalle en dos pestañas de la misma sesión.
	await abrirDetalle(page, "expenses", "Fantasma");
	const urlDetalle = page.url();
	const otra = await page.context().newPage();
	await otra.goto(urlDetalle);

	// En la primera se elimina de verdad.
	await page.getByRole("button", { name: "Eliminar gasto" }).click();
	await page.getByRole("dialog").getByRole("button", { name: "Eliminar", exact: true }).click();
	await expect(page.getByText("Gasto eliminado.").filter({ visible: true })).toBeVisible();

	// En la segunda, que ya no se actualizó, un mensaje claro y un enlace a la lista del mes.
	await otra.getByRole("button", { name: "Eliminar gasto" }).click();
	await otra.getByRole("dialog").getByRole("button", { name: "Eliminar", exact: true }).click();
	const aviso = otra.getByRole("alert").filter({ hasText: "Este gasto ya no existe" });
	await expect(aviso).toBeVisible();
	await expect(aviso.getByRole("link", { name: /Volver a los gastos de/ })).toHaveAttribute("href", new RegExp(`/expenses\\?month=${MES}`));
	await otra.close();

	// Una cuenta distinta recibe el mismo "no encontrado" para un registro ajeno.
	const contexto = await browser.newContext();
	const ajena = await contexto.newPage();
	await crearSesion(ajena, "del-404-ajeno");
	await crearCategoria(ajena, { nombre: "Comida", tipo: "Gasto", logo: "Comida" });
	await registrarMovimientos(ajena, "gasto", [
		{ categoria: "Comida", descripcion: "Mío", valor: "10", metodo: "Efectivo", fecha: dia(MES, 2) },
	]);
	await abrirDetalle(ajena, "expenses", "Mío");
	await ajena.getByRole("button", { name: "Eliminar gasto" }).click();
	// Doble clic rápido: una sola eliminación, sin error del servidor y con el aviso de eliminado.
	const confirmar = ajena.getByRole("dialog").getByRole("button", { name: "Eliminar", exact: true });
	await confirmar.dblclick();
	await expect(ajena).toHaveURL(new RegExp(`/expenses\\?month=${MES}`));
	await expect(ajena.getByText("Gasto eliminado.").filter({ visible: true })).toBeVisible();
	// Ningún aviso de error (el anunciador de rutas de Next también usa role="alert", por eso se filtra por texto).
	await expect(ajena.getByRole("alert").filter({ hasText: /ya no existe|No pudimos|Error/ })).toHaveCount(0);
	await contexto.close();
});
