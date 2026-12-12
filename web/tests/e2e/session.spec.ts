import { type BrowserContext, type Page, expect, test } from "@playwright/test";

// Escenarios 1 a 10 de la historia 1 (spec.md). Corren contra la web y el backend reales
// (quickstart.md). El email es único por ejecución: no se borra nada de la base.
const marca = Date.now();
const email = `e2e-${marca}@example.test`;
const otroEmail = `e2e-otro-${marca}@example.test`;
const clave = "ClaveSegura123";

async function registrar(page: Page, correo: string) {
	await page.goto("/register");
	await page.getByLabel(/Nombre/).filter({ visible: true }).fill("Persona de prueba");
	await page.getByLabel(/Email/).filter({ visible: true }).fill(correo);
	await page.getByLabel(/Clave/).filter({ visible: true }).fill(clave);
	await page.getByRole("button", { name: "Crear cuenta" }).click();
}

async function iniciarSesion(page: Page, correo: string, password = clave) {
	await page.getByLabel(/Email/).filter({ visible: true }).fill(correo);
	await page.getByLabel(/Clave/).filter({ visible: true }).fill(password);
	await page.getByRole("button", { name: "Ingresar" }).click();
}

const nombresDeCookies = async (context: BrowserContext) => (await context.cookies()).map((c) => c.name);

test.describe.configure({ mode: "serial" });

test("registro, email repetido y login incorrecto", async ({ page }) => {
	await registrar(page, email);
	await expect(page).toHaveURL(/\/login\?registered=1/);
	await expect(page.getByText(/cuenta fue creada/i).filter({ visible: true })).toBeVisible();

	// Email repetido: el mensaje es el de la API.
	await registrar(page, email);
	await expect(page.getByText("El email ya está registrado.").filter({ visible: true })).toBeVisible();
	await expect(page).toHaveURL(/\/register/);

	// Credenciales incorrectas: mensaje de la API y sin sesión.
	await page.goto("/login");
	await iniciarSesion(page, email, "ClaveEquivocada1");
	await expect(page.getByText("Email o clave incorrectos.").filter({ visible: true })).toBeVisible();
	await expect(page).toHaveURL(/\/login/);
});

test("sin sesión una pantalla privada lleva a login y vuelve a ella", async ({ page, context }) => {
	await page.goto("/expenses");
	await expect(page).toHaveURL(/\/login\?next=%2Fexpenses/);

	await iniciarSesion(page, email);
	await expect(page).toHaveURL(/\/expenses$/);

	// Cookies HttpOnly: no son visibles desde JavaScript.
	const cookies = await context.cookies();
	for (const nombre of ["mb_access", "mb_refresh"]) {
		expect(cookies.find((c) => c.name === nombre)?.httpOnly).toBe(true);
	}
	expect(await page.evaluate(() => document.cookie)).not.toContain("mb_");
});

test("con sesión, login y registro llevan a la pantalla principal, con el menú y sin las tarjetas", async ({ page }) => {
	await page.goto("/login");
	await iniciarSesion(page, email);
	await expect(page).toHaveURL(/\/$/);
	for (const enlace of ["Categorías", "Ingresos", "Gastos", "Presupuesto"]) {
		await expect(page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: enlace })).toBeVisible();
	}
	// La pantalla principal ya no es un menú de tarjetas: muestra los movimientos del mes (spec 004).
	await expect(page.getByRole("heading", { name: "¿Qué quieres hacer?" })).toHaveCount(0);
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Movimientos de");

	await page.goto("/login");
	await expect(page).toHaveURL(/\/$/);
	await page.goto("/register");
	await expect(page).toHaveURL(/\/$/);
});

test("la sesión persiste al cerrar y reabrir el navegador y se renueva sin el acceso", async ({ browser, page }) => {
	await page.goto("/login");
	await iniciarSesion(page, email);
	await expect(page).toHaveURL(/\/$/);

	// «Cerrar y reabrir»: se guarda el estado y se abre un contexto nuevo con él.
	const estado = await page.context().storageState();
	const reabierto = await browser.newContext({ storageState: estado });
	const pagina = await reabierto.newPage();
	await pagina.goto("/expenses");
	await expect(pagina).toHaveURL(/\/expenses$/);

	// Se borra solo mb_access: el proxy lo renueva sin pedir la clave.
	await reabierto.clearCookies({ name: "mb_access" });
	await pagina.goto("/incomes");
	await expect(pagina).toHaveURL(/\/incomes$/);
	expect(await nombresDeCookies(reabierto)).toContain("mb_access");
	await reabierto.close();
});

test("una renovación que ya no es posible lleva a iniciar sesión con aviso", async ({ page, context }) => {
	await page.goto("/login");
	await iniciarSesion(page, email);
	await expect(page).toHaveURL(/\/$/);

	await context.clearCookies({ name: "mb_access" });
	await context.addCookies([
		{ name: "mb_refresh", value: "token.invalido.caducado", domain: new URL(page.url()).hostname, path: "/", httpOnly: true, sameSite: "Lax" },
	]);
	await page.goto("/budget");
	await expect(page).toHaveURL(/\/login\?reason=expired&next=%2Fbudget/);
	await expect(page.getByText(/vuelve a iniciar sesión/i).filter({ visible: true })).toBeVisible();
});

test("cerrar sesión borra ambas cookies y cierra las pantallas privadas; otra cuenta no ve datos de la anterior", async ({ page, context }) => {
	await page.goto("/login");
	await iniciarSesion(page, email);
	await expect(page).toHaveURL(/\/$/);

	await page.getByRole("button", { name: "Cerrar sesión" }).click();
	await expect(page).toHaveURL(/\/login/);
	const nombres = await nombresDeCookies(context);
	expect(nombres).not.toContain("mb_access");
	expect(nombres).not.toContain("mb_refresh");

	await page.goto("/expenses");
	await expect(page).toHaveURL(/\/login\?next=%2Fexpenses/);

	// SC-010: otra cuenta en el mismo contexto no ve rastros de la anterior ni en la caché de rutas.
	await registrar(page, otroEmail);
	await expect(page).toHaveURL(/\/login\?registered=1/);
	await iniciarSesion(page, otroEmail);
	await expect(page).toHaveURL(/\/$/);
	for (const ruta of ["/categories", "/expenses", "/incomes", "/budget"]) {
		await page.goto(ruta);
		await expect(page.locator("body")).not.toContainText(email);
	}
	await page.goBack();
	await expect(page.locator("body")).not.toContainText(email);
});
