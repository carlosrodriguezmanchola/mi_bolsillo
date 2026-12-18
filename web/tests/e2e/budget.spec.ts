import { type Page, expect, test } from "@playwright/test";
import { ahoraBogota, crearCategoria, crearSesion, desplazarMes, registrarMovimientos } from "./helpers";

// Escenarios 1 a 6 de la historia 5 (spec.md): gasto por categoría en un mes.
test.describe.configure({ mode: "serial" });

const MES = ahoraBogota().slice(0, 7);
const ANTERIOR = desplazarMes(MES, -1);
const dia = (mes: string, d: number) => `${mes}-${String(d).padStart(2, "0")}T10:00`;
const fila = (page: Page, categoria: string) =>
	page.getByRole("article").filter({ has: page.getByRole("heading", { name: categoria }) });

test("resumen del mes: lo gastado por categoría, límite sin superar, superado con alerta, sin límite y cambio de mes", async ({ page }) => {
	test.setTimeout(150_000);
	await crearSesion(page, "budget");
	await crearCategoria(page, { nombre: "Salario", tipo: "Ingreso", logo: "Dinero" });
	await crearCategoria(page, { nombre: "Comida", tipo: "Gasto", logo: "Comida", limite: "100" });
	await crearCategoria(page, { nombre: "Transporte", tipo: "Gasto", logo: "Bus", limite: "100" });
	await crearCategoria(page, { nombre: "Ocio", tipo: "Gasto", logo: "Pizza" });
	await crearCategoria(page, { nombre: "Hogar", tipo: "Gasto", logo: "Bus", limite: "100" });

	await registrarMovimientos(page, "gasto", [
		{ categoria: "Comida", descripcion: "Mercado", valor: "90", metodo: "Efectivo", fecha: dia(MES, 2) },
		{ categoria: "Transporte", descripcion: "Taxi", valor: "150", metodo: "Efectivo", fecha: dia(MES, 3) },
		{ categoria: "Ocio", descripcion: "Cine", valor: "20", metodo: "Efectivo", fecha: dia(MES, 4) },
		{ categoria: "Hogar", descripcion: "Escoba", valor: "40", metodo: "Efectivo", fecha: dia(MES, 4) },
		{ categoria: "Comida", descripcion: "Mercado viejo", valor: "10", metodo: "Efectivo", fecha: dia(ANTERIOR, 5) },
	]);

	// 1. Solo las categorías de gasto, con lo gastado en el mes actual.
	await page.goto("/budget");
	await expect(page.getByRole("heading", { name: "Presupuesto" })).toBeVisible();
	await expect(page.getByRole("article")).toHaveCount(4);
	await expect(page.getByRole("heading", { name: "Salario" })).toHaveCount(0);

	// 2. Con límite sin superar: gastado, límite y porcentaje, sin alerta.
	const comida = fila(page, "Comida");
	await expect(comida).toContainText("90,00");
	await expect(comida).toContainText("100,00");
	await expect(comida).toContainText("90 %");
	await expect(comida.getByRole("alert")).toHaveCount(0);
	// Spec 006: 90 % del límite está «por superarse» (80 % o más), sin ser un aviso de alerta.
	await expect(comida.getByText("Por superarse")).toBeVisible();

	// 3. Superado: el porcentaje pasa de 100 y se muestra la alerta de la API, solo en esa fila.
	const transporte = fila(page, "Transporte");
	await expect(transporte).toContainText("150,00");
	await expect(transporte).toContainText("150 %");
	await expect(transporte.getByRole("alert")).toContainText("Superaste el presupuesto de esta categoría en este mes.");
	await expect(transporte.getByText("Superado", { exact: true })).toBeVisible();

	// 4. Sin límite: solo lo gastado.
	const ocio = fila(page, "Ocio");
	await expect(ocio).toContainText("20,00");
	await expect(ocio).not.toContainText("Límite");
	await expect(ocio).not.toContainText("%");
	await expect(ocio.getByRole("alert")).toHaveCount(0);
	for (const texto of ["Superado", "Por superarse", "Dentro del límite"]) {
		await expect(ocio.getByText(texto, { exact: true })).toHaveCount(0);
	}

	// Spec 006: 40 % del límite está dentro del límite.
	const hogar = fila(page, "Hogar");
	await expect(hogar.getByText("Dentro del límite")).toBeVisible();
	await expect(hogar.getByRole("alert")).toHaveCount(0);

	// 5. Cambiar de mes recalcula los valores.
	await page.getByLabel("Mes", { exact: true }).selectOption(ANTERIOR);
	await page.getByRole("button", { name: "Ver" }).click();
	await expect(page).toHaveURL(new RegExp(`month=${ANTERIOR}`));
	await expect(fila(page, "Comida")).toContainText("10 %");
	await expect(fila(page, "Comida").getByText("Dentro del límite")).toBeVisible();
	await expect(fila(page, "Transporte")).toContainText("0 %");
	await expect(fila(page, "Transporte").getByRole("alert")).toHaveCount(0);
	await expect(fila(page, "Ocio")).toContainText("0,00");
});

test("sin categorías de gasto invita a crear una", async ({ page }) => {
	await crearSesion(page, "budget-vacio");
	await page.goto("/budget");
	await expect(page.getByText(/Aún no tienes categorías de gasto/).filter({ visible: true })).toBeVisible();
	await page.getByRole("link", { name: "Crear categoría" }).click();
	await expect(page).toHaveURL(/\/categories\/new$/);
});
