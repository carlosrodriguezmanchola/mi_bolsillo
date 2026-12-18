import { type Page, expect, test } from "@playwright/test";
import { ahoraBogota, crearCategoria, crearSesion, registrarMovimientos } from "./helpers";

// Spec 006: identidad visual unificada. Se leen los estilos calculados, no las clases.
const FONDO = "rgb(244, 244, 240)";
const SUPERFICIE = "rgb(255, 255, 255)";
const PRIMARIO = "rgb(30, 122, 140)";
const TEXTO = "rgb(43, 47, 54)";
const ALERTA_FUERTE = "rgb(184, 74, 11)";
const BLANCO = "rgb(255, 255, 255)";

const estilo = (page: Page, selector: string, propiedad: string) =>
	page.locator(selector).first().evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), propiedad);

async function revisarPublica(page: Page, ruta: string) {
	await page.goto(ruta);
	await expect(page.locator("h1").first()).toBeVisible();
	expect(await estilo(page, "body", "background-color"), `${ruta}: fondo`).toBe(FONDO);
	expect(await estilo(page, "h1", "color"), `${ruta}: título`).toBe(TEXTO);
}

test("login y registro usan el fondo y el texto de la paleta", async ({ page }) => {
	await revisarPublica(page, "/login");
	await revisarPublica(page, "/register");
});

test("con el sistema en modo oscuro la aplicación se ve igual: un solo tema", async ({ page }) => {
	await page.emulateMedia({ colorScheme: "dark" });
	await revisarPublica(page, "/login");
	await revisarPublica(page, "/register");
	expect(await estilo(page, "html", "color-scheme")).toBe("light");
});

test("pantallas privadas: fondo de la paleta, botón primario teal y fila de movimiento blanca con gasto neutro", async ({ page }) => {
	test.setTimeout(120_000);
	await crearSesion(page, "identidad");
	await crearCategoria(page, { nombre: "Salario", tipo: "Ingreso", logo: "Dinero" });
	await crearCategoria(page, { nombre: "Comida", tipo: "Gasto", logo: "Comida" });
	const hoy = ahoraBogota();
	await registrarMovimientos(page, "gasto", [{ categoria: "Comida", descripcion: "Mercado", valor: "100", metodo: "Efectivo", fecha: hoy }]);
	await registrarMovimientos(page, "ingreso", [{ categoria: "Salario", descripcion: "Pago", valor: "500", metodo: "Banco", fecha: hoy }]);

	await page.goto("/categories");
	expect(await estilo(page, "body", "background-color")).toBe(FONDO);
	const nueva = page.getByRole("link", { name: "Crear categoría" }).first();
	await expect(nueva).toBeVisible();
	expect(await nueva.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(PRIMARIO);
	expect(await nueva.evaluate((el) => getComputedStyle(el).color)).toBe(BLANCO);
	// El encabezado es una superficie blanca.
	expect(await estilo(page, "header", "background-color")).toBe(SUPERFICIE);

	// Inicio: la fila de un gasto es una tarjeta blanca, y "Gasto" no usa el color de alerta.
	await page.goto("/");
	const fila = page.getByRole("link", { name: /Mercado/ }).first();
	await expect(fila).toBeVisible();
	expect(await fila.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(SUPERFICIE);
	const insignia = fila.getByText("Gasto", { exact: true });
	expect(await insignia.evaluate((el) => getComputedStyle(el).color)).toBe(TEXTO);
	expect(await insignia.evaluate((el) => getComputedStyle(el).color)).not.toBe(ALERTA_FUERTE);
	// El total de gastos del resumen también va en color de texto normal.
	const gastos = page.getByRole("region", { name: "Resumen del mes" }).locator("dt", { hasText: "Gastos" }).locator("xpath=following-sibling::dd[1]");
	expect(await gastos.evaluate((el) => getComputedStyle(el).color)).toBe(TEXTO);
});

test("formularios: foco teal, errores con ícono y texto en alerta accesible", async ({ page }) => {
	await page.goto("/login");
	// El foco con teclado se ve en teal, de 3 px.
	await page.keyboard.press("Tab");
	const enfocado = page.locator(":focus-visible").first();
	await expect(enfocado).toBeVisible();
	expect(await enfocado.evaluate((el) => getComputedStyle(el).outlineColor)).toBe(PRIMARIO);
	expect(await enfocado.evaluate((el) => getComputedStyle(el).outlineWidth)).toBe("3px");

	// Enviar vacío: cada error lleva ícono, texto y la variante accesible de la alerta.
	await page.getByRole("button", { name: "Ingresar" }).click();
	const errores = page.getByRole("alert").filter({ visible: true });
	await expect(errores.first()).toBeVisible();
	const primero = errores.first();
	expect(await primero.locator("svg").count()).toBeGreaterThan(0);
	expect(((await primero.textContent()) ?? "").trim().length).toBeGreaterThan(0);
	expect(await primero.evaluate((el) => getComputedStyle(el).color)).toBe(ALERTA_FUERTE);
	const invalido = page.locator("[aria-invalid='true']").first();
	expect(await invalido.evaluate((el) => getComputedStyle(el).borderTopColor)).toBe(ALERTA_FUERTE);
});

test("diálogo de eliminar: acción destructiva en alerta con texto blanco y «Cancelar» neutro", async ({ page }) => {
	test.setTimeout(120_000);
	await crearSesion(page, "identidad-dialogo");
	await crearCategoria(page, { nombre: "Comida", tipo: "Gasto", logo: "Comida" });
	await registrarMovimientos(page, "gasto", [{ categoria: "Comida", descripcion: "Duplicado", valor: "60", metodo: "Efectivo", fecha: ahoraBogota() }]);
	await page.goto("/expenses");
	await page.getByRole("link", { name: /Duplicado/ }).first().click();
	await expect(page).toHaveURL(/\/expenses\/\d+$/);
	await page.getByRole("button", { name: "Eliminar gasto" }).click();
	const dialogo = page.getByRole("dialog", { name: "¿Eliminar este gasto?" });
	await expect(dialogo).toBeVisible();
	const eliminar = dialogo.getByRole("button", { name: "Eliminar", exact: false }).last();
	expect(await eliminar.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(ALERTA_FUERTE);
	expect(await eliminar.evaluate((el) => getComputedStyle(el).color)).toBe(BLANCO);
	const cancelar = dialogo.getByRole("button", { name: "Cancelar" });
	expect(await cancelar.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(SUPERFICIE);
	expect(await cancelar.evaluate((el) => getComputedStyle(el).color)).toBe(TEXTO);
});
