import { type Page, expect, test } from "@playwright/test";
import {
	CLAVE,
	crearCategoria,
	crearSesion,
	desplazarMes,
	diasDelMes,
	fechaHora,
	registrarMovimientos,
} from "./helpers";

// Historias de la página de inicio (spec 004): la línea de tiempo del mes. Corren contra la web y
// el backend reales (quickstart.md). Cada prueba crea su propia cuenta, así que no dependen entre sí.

const DIAS = diasDelMes();

async function prepararCategorias(page: Page) {
	await crearCategoria(page, { nombre: "Salario", tipo: "Ingreso", logo: "Dinero" });
	await crearCategoria(page, { nombre: "Comida", tipo: "Gasto", logo: "Comida" });
}

/** Descripciones de los movimientos de un día, en el orden en que se muestran. */
async function descripcionesDeHoy(page: Page): Promise<string[]> {
	return page.locator("#today ul > li").evaluateAll((filas) =>
		filas.map((fila) => fila.querySelector("a > span:nth-of-type(2) > span")?.textContent ?? ""),
	);
}

test("la página de inicio ya no tiene el título ni las tarjetas y conserva el menú", async ({ page }) => {
	await crearSesion(page, "home-sin-tarjetas");

	await expect(page.getByRole("heading", { name: "¿Qué quieres hacer?" })).toHaveCount(0);
	await expect(page.getByText("Organiza tus categorías y subcategorías.")).toHaveCount(0);
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Movimientos de");
	const menu = page.getByRole("navigation", { name: "Principal" });
	for (const enlace of ["Categorías", "Ingresos", "Gastos", "Presupuesto"]) {
		await expect(menu.getByRole("link", { name: enlace })).toBeVisible();
	}
});

test("muestra los totales y el saldo del mes y el día de hoy con sus movimientos por hora", async ({ page }) => {
	await crearSesion(page, "home-totales");
	await prepararCategorias(page);
	await registrarMovimientos(page, "ingreso", [
		{ categoria: "Salario", descripcion: "Nómina", valor: "3000000", metodo: "Transferencia", fecha: fechaHora(DIAS.hoy, "08:00") },
	]);
	await registrarMovimientos(page, "gasto", [
		// Se registran fuera de orden a propósito: la línea de tiempo los ordena por hora.
		{ categoria: "Comida", descripcion: "Cena", valor: "49500.50", metodo: "Efectivo", fecha: fechaHora(DIAS.hoy, "19:45") },
		{ categoria: "Comida", descripcion: "Almuerzo", valor: "1250500", metodo: "Tarjeta", fecha: fechaHora(DIAS.hoy, "12:30") },
	]);
	// Un movimiento con fecha futura dentro del mes (cuando hoy no es el último día): cuenta en los totales.
	if (DIAS.posterior) {
		await registrarMovimientos(page, "ingreso", [
			{ categoria: "Salario", descripcion: "Bono", valor: "100", metodo: "Efectivo", fecha: fechaHora(DIAS.posterior, "09:00") },
		]);
	}

	await page.goto("/");
	const resumen = page.getByRole("region", { name: "Resumen del mes" });
	await expect(resumen).toContainText(DIAS.posterior ? "3.000.100,00" : "3.000.000,00");
	await expect(resumen).toContainText("1.300.000,50");
	await expect(resumen).toContainText(DIAS.posterior ? "1.700.099,50" : "1.699.999,50");

	// Hoy a la vista sin desplazarse y con sus tres movimientos en orden de hora.
	await expect(page.getByRole("heading", { name: /^Hoy · / })).toBeInViewport();
	expect(await descripcionesDeHoy(page)).toEqual(["Nómina", "Almuerzo", "Cena"]);
	const filas = page.locator("#today ul > li");
	await expect(filas.nth(0)).toContainText("Ingreso");
	await expect(filas.nth(0)).toContainText("Salario");
	await expect(filas.nth(0)).toContainText("3.000.000,00");
	await expect(filas.nth(0)).toContainText("8:00 a. m.");
	await expect(filas.nth(1)).toContainText("Gasto");
	await expect(filas.nth(1)).toContainText("1.250.500,00");
	await expect(filas.nth(1)).toContainText("12:30 p. m.");
	await expect(filas.nth(2)).toContainText("7:45 p. m.");
});

test.describe("con otra zona horaria en el navegador", () => {
	test.use({ timezoneId: "Asia/Tokyo" });

	test("un movimiento a las 23:59 conserva su hora y su día", async ({ page }) => {
		await crearSesion(page, "home-2359");
		await prepararCategorias(page);
		await registrarMovimientos(page, "gasto", [
			{ categoria: "Comida", descripcion: "Cena tardía", valor: "10", metodo: "Efectivo", fecha: fechaHora(DIAS.hoy, "23:59") },
		]);

		await page.goto("/");
		await expect(page.locator("#today")).toContainText("Cena tardía");
		await expect(page.locator("#today")).toContainText("11:59 p. m.");
	});
});

test("las 12:00 del día son 12:00 p. m. y las 00:00 son 12:00 a. m., y quedan en su día y en orden", async ({ page }) => {
	await crearSesion(page, "home-mediodia");
	await prepararCategorias(page);
	await registrarMovimientos(page, "gasto", [
		{ categoria: "Comida", descripcion: "Mediodía", valor: "10", metodo: "Efectivo", fecha: fechaHora(DIAS.hoy, "12:00") },
		{ categoria: "Comida", descripcion: "Medianoche", valor: "20", metodo: "Efectivo", fecha: fechaHora(DIAS.hoy, "00:00") },
		{ categoria: "Comida", descripcion: "Una de la tarde", valor: "30", metodo: "Efectivo", fecha: fechaHora(DIAS.hoy, "13:05") },
	]);

	await page.goto("/");
	// Orden real por hora: 12:00 a. m. (00:00), 12:00 p. m. y 1:05 p. m.
	expect(await descripcionesDeHoy(page)).toEqual(["Medianoche", "Mediodía", "Una de la tarde"]);
	const filas = page.locator("#today ul > li");
	await expect(filas.nth(0)).toContainText("12:00 a. m.");
	await expect(filas.nth(1)).toContainText("12:00 p. m.");
	await expect(filas.nth(2)).toContainText("1:05 p. m.");
});

test("con la misma hora, el movimiento registrado antes va primero (el ingreso, si se registraron a la vez)", async ({
	page,
}) => {
	await crearSesion(page, "home-desempate");
	await prepararCategorias(page);
	const fecha = fechaHora(DIAS.hoy, "10:00");
	const gasto = (descripcion: string) => ({ categoria: "Comida", descripcion, valor: "5", metodo: "Efectivo", fecha });
	const ingreso = (descripcion: string) => ({ categoria: "Salario", descripcion, valor: "5", metodo: "Efectivo", fecha });

	// Se registra primero el gasto y, más de un segundo después, el ingreso.
	await registrarMovimientos(page, "gasto", [gasto("Gasto A")]);
	await page.waitForTimeout(1500);
	await registrarMovimientos(page, "ingreso", [ingreso("Ingreso A")]);
	// Dos gastos a la misma hora: primero el registrado antes.
	await registrarMovimientos(page, "gasto", [gasto("Gasto B")]);
	await page.waitForTimeout(1500);
	await registrarMovimientos(page, "gasto", [gasto("Gasto C")]);

	await page.goto("/");
	const orden = await descripcionesDeHoy(page);
	expect([...orden].sort()).toEqual(["Gasto A", "Gasto B", "Gasto C", "Ingreso A"]);
	// Gasto A (registrado antes que Ingreso A) va antes que Ingreso A; B antes que C.
	expect(orden.indexOf("Gasto A")).toBeLessThan(orden.indexOf("Ingreso A"));
	expect(orden.indexOf("Gasto B")).toBeLessThan(orden.indexOf("Gasto C"));

	// El orden no cambia al recargar.
	await page.reload();
	expect(await descripcionesDeHoy(page)).toEqual(orden);
});

test("con la misma hora registrados al revés, el ingreso va primero", async ({ page }) => {
	await crearSesion(page, "home-desempate-2");
	await prepararCategorias(page);
	const fecha = fechaHora(DIAS.hoy, "10:00");
	await registrarMovimientos(page, "ingreso", [
		{ categoria: "Salario", descripcion: "Ingreso primero", valor: "5", metodo: "Efectivo", fecha },
	]);
	await page.waitForTimeout(1500);
	await registrarMovimientos(page, "gasto", [
		{ categoria: "Comida", descripcion: "Gasto después", valor: "5", metodo: "Efectivo", fecha },
	]);

	await page.goto("/");
	expect(await descripcionesDeHoy(page)).toEqual(["Ingreso primero", "Gasto después"]);
});

test("otra cuenta no ve los movimientos de la primera, ni con atrás y adelante tras cerrar sesión", async ({
	browser,
	page,
}) => {
	const unica = `Secreto-${Date.now()}`;
	await crearSesion(page, "home-aislamiento-a");
	await prepararCategorias(page);
	await registrarMovimientos(page, "gasto", [
		{ categoria: "Comida", descripcion: unica, valor: "77777.77", metodo: "Efectivo", fecha: fechaHora(DIAS.hoy, "11:11") },
	]);
	await page.goto("/");
	await expect(page.locator("#today")).toContainText(unica);

	// La cuenta B se crea en otro contexto para no tocar la sesión de A.
	const contextoB = await browser.newContext();
	const paginaB = await contextoB.newPage();
	const emailB = await crearSesion(paginaB, "home-aislamiento-b");
	await contextoB.close();

	const sinRastro = async () => {
		const html = await page.content();
		expect(html).not.toContain(unica);
		expect(html).not.toContain("77.777,77");
	};

	// Navegación dentro de la aplicación: cerrar sesión, entrar como B y usar atrás y adelante.
	await page.getByRole("navigation", { name: "Principal" }).getByRole("button", { name: "Cerrar sesión" }).click();
	await expect(page).toHaveURL(/\/login/);
	await page.getByLabel(/Email/).filter({ visible: true }).fill(emailB);
	await page.getByLabel(/Clave/).filter({ visible: true }).fill(CLAVE);
	await page.getByRole("button", { name: "Ingresar" }).click();
	await expect(page).toHaveURL(/\/$/);
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Movimientos de");
	await sinRastro();

	for (const paso of ["atrás", "adelante", "atrás", "adelante"] as const) {
		if (paso === "atrás") await page.goBack();
		else await page.goForward();
		await page.waitForLoadState("domcontentloaded");
		await sinRastro();
	}
	await page.goto("/");
	await sinRastro();
});

// ---------------------------------------------------------------------------------------------
// Historia 2: recorrer los días del mes y volver a hoy
// ---------------------------------------------------------------------------------------------

test("recorre los días con movimientos hacia arriba y hacia abajo y vuelve a hoy", async ({ page }) => {
	test.setTimeout(240_000);
	await crearSesion(page, "home-recorrido");
	await prepararCategorias(page);

	// Muchos movimientos antes y después de hoy para que hoy deje de verse al desplazarse. Solo se
	// usan los extremos del mes que no son hoy, así la prueba vale cualquier día del mes.
	const antes = DIAS.primero !== DIAS.hoy ? DIAS.primero : null;
	const despues = DIAS.ultimo !== DIAS.hoy ? DIAS.ultimo : null;
	const lista = (dia: string, prefijo: string) =>
		Array.from({ length: 12 }, (_, i) => ({
			categoria: "Comida",
			descripcion: `${prefijo} ${String(i + 1).padStart(2, "0")}`,
			valor: "1",
			metodo: "Efectivo",
			fecha: fechaHora(dia, `${String(8 + i).padStart(2, "0")}:00`),
		}));
	const gastos = [
		...(antes ? lista(antes, "Antes") : []),
		{ categoria: "Comida", descripcion: "Hoy A", valor: "1", metodo: "Efectivo", fecha: fechaHora(DIAS.hoy, "09:00") },
		...(despues ? lista(despues, "Después") : []),
		// Un movimiento del mes anterior: no debe aparecer nunca.
		{ categoria: "Comida", descripcion: "Mes anterior", valor: "1", metodo: "Efectivo", fecha: fechaHora(`${desplazarMes(DIAS.mes, -1)}-15`, "10:00") },
	];
	await registrarMovimientos(page, "gasto", gastos);

	await page.goto("/");
	const hoy = page.getByRole("heading", { name: /^Hoy · / });
	const ir = page.getByRole("button", { name: "Ir a hoy" });
	await expect(hoy).toBeInViewport();
	await expect(ir).toHaveCount(0);

	// Sin días vacíos ni de otros meses: un encabezado por día con movimientos más hoy.
	const dias = 1 + (antes ? 1 : 0) + (despues ? 1 : 0);
	await expect(page.locator("main h2")).toHaveCount(dias);
	await expect(page.getByText("Mes anterior")).toHaveCount(0);

	if (antes) {
		await page.evaluate(() => window.scrollTo(0, 0));
		await expect(page.locator(`#day-${antes}`)).toBeInViewport();
		await expect(page.getByText("Antes 01")).toBeVisible();
		await expect(ir).toBeVisible();

		// Tab llega al botón.
		await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
		let enfocado = false;
		for (let i = 0; i < 150 && !enfocado; i++) {
			await page.keyboard.press("Tab");
			enfocado = await ir.evaluate((el) => el === document.activeElement);
		}
		expect(enfocado).toBe(true);

		await ir.click();
		await expect(hoy).toBeInViewport();
		await expect(hoy).toBeFocused();
		await expect(ir).toHaveCount(0);
	}

	if (despues) {
		await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
		await expect(page.getByText("Después 12")).toBeInViewport();
		await expect(ir).toBeVisible();
		await ir.click();
		await expect(hoy).toBeInViewport();
		await expect(hoy).toBeFocused();
	}
});

// ---------------------------------------------------------------------------------------------
// Historia 3: entender los días y los meses sin movimientos
// ---------------------------------------------------------------------------------------------

test("un mes sin movimientos lo dice, con los totales en cero y hoy con su propio aviso", async ({ page }) => {
	await crearSesion(page, "home-mes-vacio");

	await expect(page.getByText("Este mes aún no tienes movimientos.")).toBeVisible();
	const resumen = page.getByRole("region", { name: "Resumen del mes" });
	await expect(resumen.getByText("0,00", { exact: true })).toHaveCount(3);
	await expect(page.getByRole("heading", { name: /^Hoy · / })).toBeVisible();
	await expect(page.getByText("Hoy no tienes movimientos.")).toBeVisible();
});

test("hoy aparece con su aviso aunque haya movimientos en otros días, y los demás días vacíos no", async ({ page }) => {
	await crearSesion(page, "home-hoy-vacio");
	await prepararCategorias(page);
	const otroDia = DIAS.anterior ?? DIAS.posterior;
	if (!otroDia) test.skip(true, "el mes tiene un solo día");
	await registrarMovimientos(page, "gasto", [
		{ categoria: "Comida", descripcion: "Otro día", valor: "3", metodo: "Efectivo", fecha: fechaHora(otroDia as string, "10:00") },
	]);

	await page.goto("/");
	await expect(page.getByText("Hoy no tienes movimientos.")).toBeVisible();
	await expect(page.getByText("Este mes aún no tienes movimientos.")).toHaveCount(0);
	// Dos días: el del movimiento y hoy; ningún otro.
	await expect(page.locator("main h2")).toHaveCount(2);
	const encabezados = await page.locator("main h2").allTextContents();
	expect(encabezados.findIndex((t) => t.startsWith("Hoy · "))).toBe(DIAS.anterior ? 1 : 0);
});

// ---------------------------------------------------------------------------------------------
// Historia 4: abrir un movimiento para consultarlo o modificarlo
// ---------------------------------------------------------------------------------------------

test("cada movimiento lleva a su detalle y la página refleja lo modificado al volver", async ({ page }) => {
	test.setTimeout(180_000);
	await crearSesion(page, "home-detalle");
	await prepararCategorias(page);
	await registrarMovimientos(page, "ingreso", [
		{ categoria: "Salario", descripcion: "Ingreso detalle", valor: "100", metodo: "Efectivo", fecha: fechaHora(DIAS.hoy, "09:00") },
	]);
	await registrarMovimientos(page, "gasto", [
		{ categoria: "Comida", descripcion: "Gasto detalle", valor: "40", metodo: "Efectivo", fecha: fechaHora(DIAS.hoy, "10:00") },
	]);

	const resumen = page.getByRole("region", { name: "Resumen del mes" });
	const abrir = async (descripcion: string) => {
		await page.goto("/");
		await page.getByRole("link", { name: new RegExp(descripcion) }).click();
	};

	// Un ingreso lleva a /incomes/{id} y un gasto a /expenses/{id}.
	await abrir("Gasto detalle");
	await expect(page).toHaveURL(/\/expenses\/\d+$/);
	await abrir("Ingreso detalle");
	await expect(page).toHaveURL(/\/incomes\/\d+$/);

	// Modificar el valor del ingreso y volver con el menú: valor, totales y saldo nuevos, y hoy a la vista.
	await page.getByLabel(/^Valor/).fill("250");
	await page.getByRole("button", { name: "Guardar cambios" }).click();
	await expect(page.getByText("Cambios guardados").filter({ visible: true })).toBeVisible();
	await page.getByRole("link", { name: "Mi Bolsillo" }).click();
	await expect(page).toHaveURL(/\/$/);
	await expect(resumen).toContainText("250,00");
	await expect(resumen).toContainText("210,00");
	await expect(page.getByRole("link", { name: /Ingreso detalle/ })).toContainText("250,00");
	await expect(page.getByRole("heading", { name: /^Hoy · / })).toBeInViewport();

	// Lo mismo al volver con «atrás» del navegador.
	await page.getByRole("link", { name: /Ingreso detalle/ }).click();
	await expect(page).toHaveURL(/\/incomes\/\d+$/);
	await page.goBack();
	await expect(page).toHaveURL(/\/$/);
	await expect(resumen).toContainText("210,00");
	await expect(page.getByRole("heading", { name: /^Hoy · / })).toBeInViewport();

	// Cambiar la fecha del gasto al mes anterior: sale de la línea de tiempo y de los totales.
	await abrir("Gasto detalle");
	await page.getByLabel(/Fecha y hora/).fill(fechaHora(`${desplazarMes(DIAS.mes, -1)}-15`, "10:00"));
	await page.getByRole("button", { name: "Guardar cambios" }).click();
	await expect(page.getByText("Cambios guardados").filter({ visible: true })).toBeVisible();
	await page.getByRole("link", { name: "Mi Bolsillo" }).click();
	await expect(page.getByRole("link", { name: /Gasto detalle/ })).toHaveCount(0);
	await expect(resumen).toContainText("250,00");

	// Registrar un movimiento con fecha de hoy: aparece en hoy y los totales lo incluyen.
	await registrarMovimientos(page, "gasto", [
		{ categoria: "Comida", descripcion: "Nuevo hoy", valor: "10", metodo: "Efectivo", fecha: fechaHora(DIAS.hoy, "11:00") },
	]);
	await page.getByRole("link", { name: "Mi Bolsillo" }).click();
	await expect(page.locator("#today").getByRole("link", { name: /Nuevo hoy/ })).toBeVisible();
	await expect(resumen).toContainText("240,00");
});
