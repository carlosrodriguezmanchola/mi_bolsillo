import { type Page, expect, test } from "@playwright/test";
import { crearCategoria, crearSesion, desplazarMes, diasDelMes, fechaHora, registrarMovimientos } from "./helpers";

// Saldo del mes y saldo acumulado de la página de inicio (spec 004, historia 5). Corren contra la
// web y el backend reales (quickstart.md); cada prueba crea su propia cuenta.

const DIAS = diasDelMes();
const ANTERIOR = desplazarMes(DIAS.mes, -1);
const POSTERIOR = desplazarMes(DIAS.mes, 1);
// «Hace más de 5 años»: el acumulado ya no tiene tope de años.
const HACE_6_ANIOS = `${Number(DIAS.mes.slice(0, 4)) - 6}-03`;

async function prepararCategorias(page: Page) {
	await crearCategoria(page, { nombre: "Salario", tipo: "Ingreso", logo: "Dinero" });
	await crearCategoria(page, { nombre: "Comida", tipo: "Gasto", logo: "Comida" });
}

const ingreso = (descripcion: string, valor: string, fecha: string) => ({
	categoria: "Salario",
	descripcion,
	valor,
	metodo: "Efectivo",
	fecha,
});
const gasto = (descripcion: string, valor: string, fecha: string) => ({
	categoria: "Comida",
	descripcion,
	valor,
	metodo: "Efectivo",
	fecha,
});

test("el saldo del mes es ingresos menos gastos y es negativo con signo menos si los gastos superan a los ingresos", async ({
	page,
}) => {
	await crearSesion(page, "balance-mes");
	await prepararCategorias(page);
	await registrarMovimientos(page, "ingreso", [ingreso("Sueldo", "100", fechaHora(DIAS.hoy, "08:00"))]);
	await registrarMovimientos(page, "gasto", [gasto("Compra", "250.5", fechaHora(DIAS.hoy, "09:00"))]);

	await page.goto("/");
	const resumen = page.getByRole("region", { name: "Resumen del mes" });
	await expect(resumen).toContainText("Saldo del mes");
	await expect(resumen).toContainText("-150,50");
});

test("el acumulado suma todo el historial hasta el final del mes y alternar no hace consultas", async ({ page }) => {
	test.setTimeout(240_000);
	await crearSesion(page, "balance-acumulado");
	await prepararCategorias(page);
	await registrarMovimientos(page, "ingreso", [
		ingreso("Mes actual", "1000", fechaHora(DIAS.hoy, "08:00")),
		ingreso("Mes anterior", "500", fechaHora(`${ANTERIOR}-10`, "08:00")),
		ingreso("Hace seis años", "10", fechaHora(`${HACE_6_ANIOS}-10`, "08:00")),
		// Un mes posterior al actual: no se cuenta.
		ingreso("Mes posterior", "99999", fechaHora(`${POSTERIOR}-05`, "08:00")),
	]);
	await registrarMovimientos(page, "gasto", [
		gasto("Gasto actual", "400", fechaHora(DIAS.hoy, "09:00")),
		gasto("Gasto anterior", "100", fechaHora(`${ANTERIOR}-12`, "09:00")),
	]);

	await page.goto("/");
	const resumen = page.getByRole("region", { name: "Resumen del mes" });
	// Del mes: 1.000 − 400 = 600.
	await expect(resumen).toContainText("600,00");

	const solicitudes: string[] = [];
	page.on("request", (solicitud) => solicitudes.push(solicitud.url()));

	// Acumulado: 600 + (500 + 10 − 100) = 1.010; el ingreso del mes posterior no cuenta.
	await resumen.getByRole("button", { name: "Acumulado" }).click();
	await expect(resumen).toContainText("Saldo acumulado");
	await expect(resumen).toContainText("1.010,00");
	await expect(resumen).not.toContainText("100.999");
	// Los totales del mes no cambian al alternar.
	await expect(resumen).toContainText("1.000,00");
	await expect(resumen).toContainText("400,00");

	await resumen.getByRole("button", { name: "Saldo del mes" }).click();
	await expect(resumen).toContainText("600,00");
	expect(solicitudes).toEqual([]);
});

test("sin movimientos de meses anteriores el acumulado es igual al saldo del mes", async ({ page }) => {
	await crearSesion(page, "balance-igual");
	await prepararCategorias(page);
	await registrarMovimientos(page, "ingreso", [ingreso("Sueldo", "300", fechaHora(DIAS.hoy, "08:00"))]);
	await registrarMovimientos(page, "gasto", [gasto("Compra", "120", fechaHora(DIAS.hoy, "09:00"))]);

	await page.goto("/");
	const resumen = page.getByRole("region", { name: "Resumen del mes" });
	await expect(resumen).toContainText("180,00");
	await resumen.getByRole("button", { name: "Acumulado" }).click();
	await expect(resumen.locator("dd").nth(2)).toHaveText("180,00");
});

test("tras modificar un movimiento y volver, abre en «Saldo del mes» y el acumulado muestra el valor actualizado", async ({
	page,
}) => {
	test.setTimeout(180_000);
	await crearSesion(page, "balance-volver");
	await prepararCategorias(page);
	await registrarMovimientos(page, "ingreso", [
		ingreso("Para editar", "100", fechaHora(DIAS.hoy, "08:00")),
		ingreso("Mes anterior", "50", fechaHora(`${ANTERIOR}-10`, "08:00")),
	]);

	await page.goto("/");
	const resumen = page.getByRole("region", { name: "Resumen del mes" });
	await resumen.getByRole("button", { name: "Acumulado" }).click();
	await expect(resumen).toContainText("150,00");

	await page.getByRole("link", { name: /Para editar/ }).click();
	await page.getByLabel(/^Valor/).fill("200");
	await page.getByRole("button", { name: "Guardar cambios" }).click();
	await expect(page.getByText("Cambios guardados").filter({ visible: true })).toBeVisible();
	await page.getByRole("link", { name: "Mi Bolsillo" }).click();

	await expect(resumen).toContainText("Saldo del mes");
	await expect(resumen.getByRole("button", { name: "Saldo del mes" })).toHaveAttribute("aria-pressed", "true");
	await resumen.getByRole("button", { name: "Acumulado" }).click();
	await expect(resumen).toContainText("250,00");
});
