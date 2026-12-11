import { type Page, expect, test } from "@playwright/test";
import { ahoraBogota, crearCategoria, crearSesion, crearSubcategoria, registrarMovimientos } from "./helpers";

// FR-035 y SC-011: diseño adaptable desde 360 px de ancho, sin desplazamiento horizontal y con
// controles de al menos 44 px de alto.
test.use({ viewport: { width: 360, height: 740 } });

async function revisar(page: Page, ruta: string) {
	await page.goto(ruta);
	await expect(page.locator("main").first()).toBeVisible();
	const medidas = await page.evaluate(() => {
		const raiz = document.documentElement;
		const bajos: string[] = [];
		for (const el of document.querySelectorAll<HTMLElement>("main button, main select, main input:not([type=hidden]):not([type=radio]):not([type=checkbox]), header button, header summary")) {
			const caja = el.getBoundingClientRect();
			if (caja.width > 0 && caja.height > 0 && caja.height < 43.5) {
				bajos.push(`${el.tagName.toLowerCase()}[${el.getAttribute("name") ?? el.textContent?.trim().slice(0, 20)}] ${Math.round(caja.height)}px`);
			}
		}
		return { ancho: raiz.scrollWidth, visible: raiz.clientWidth, bajos };
	});
	expect(medidas.ancho, `${ruta}: desplazamiento horizontal`).toBeLessThanOrEqual(medidas.visible);
	expect(medidas.bajos, `${ruta}: controles de menos de 44 px`).toEqual([]);
}

test("ninguna pantalla se desborda a 360 px y los controles miden al menos 44 px", async ({ page }) => {
	test.setTimeout(150_000);
	await revisar(page, "/login");
	await revisar(page, "/register");

	await crearSesion(page, "layout");
	await crearCategoria(page, { nombre: "Comida", tipo: "Gasto", logo: "Comida", limite: "100" });
	await crearCategoria(page, { nombre: "Salario", tipo: "Ingreso", logo: "Dinero" });
	await crearSubcategoria(page, "Comida", "Almuerzos");
	await registrarMovimientos(page, "gasto", [
		{ categoria: "Comida", subcategoria: "Almuerzos", descripcion: "Almuerzo con una descripción bastante larga para probar el ajuste", valor: "150", metodo: "Transferencia bancaria", fecha: `${ahoraBogota().slice(0, 7)}-02T12:00` },
	]);

	await page.goto("/categories");
	const rutaCategoria = await page.getByRole("link", { name: /Comida/ }).first().getAttribute("href");
	await page.goto("/expenses");
	const rutaGasto = await page.getByRole("link", { name: /Almuerzo con una descripción/ }).getAttribute("href");

	for (const ruta of [
		"/",
		"/categories",
		"/categories/new",
		rutaCategoria!,
		`${rutaCategoria}/subcategories/new`,
		"/incomes",
		"/incomes/new",
		"/expenses",
		"/expenses/new",
		rutaGasto!,
		"/budget",
	]) {
		await revisar(page, ruta);
	}
});

test("solo con teclado: el orden de foco sigue el formulario y los errores llevan el foco al primer campo inválido", async ({ page }) => {
	await page.goto("/login");
	await expect(page.getByLabel(/Email/)).toBeVisible();
	// Esperar a que React hidrate: el envío con Enter solo valida en el cliente después.
	await expect(async () => {
		await page.getByLabel(/Email/).focus();
		await page.keyboard.press("Enter");
		await expect(page.getByLabel(/Email/)).toBeFocused({ timeout: 1000 });
		await expect(page.getByText("El email es obligatorio.").filter({ visible: true })).toBeVisible({ timeout: 1000 });
	}).toPass({ timeout: 15_000 });
	await expect(page.getByLabel(/Email/)).toHaveAttribute("aria-invalid", "true");

	await page.getByLabel(/Email/).fill("alguien@example.test");
	await page.keyboard.press("Tab");
	await expect(page.getByLabel(/Clave/)).toBeFocused();
	await page.keyboard.press("Tab");
	await expect(page.getByRole("button", { name: "Ingresar" })).toBeFocused();
});
