import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Pruebas de la paleta (spec 006). La única definición de los colores es el bloque
 * `@theme static` de `src/app/globals.css`; aquí se comprueba que tiene los valores de la
 * presentación, que cada par texto/fondo permitido cumple su contraste WCAG 2.1 y (más abajo)
 * que ningún archivo de `src` escribe un color por su cuenta.
 */

const RAIZ_WEB = path.resolve(__dirname, "../..");
const RUTA_CSS = path.join(RAIZ_WEB, "src/app/globals.css");

export const css = readFileSync(RUTA_CSS, "utf8");

/** Bloque `@theme static { ... }` de `globals.css`, sin las llaves exteriores. */
function bloqueTema(fuente: string): string {
	const inicio = fuente.indexOf("@theme static");
	if (inicio === -1) return "";
	const abre = fuente.indexOf("{", inicio);
	let profundidad = 0;
	for (let i = abre; i < fuente.length; i++) {
		if (fuente[i] === "{") profundidad++;
		if (fuente[i] === "}") {
			profundidad--;
			if (profundidad === 0) return fuente.slice(abre + 1, i);
		}
	}
	return "";
}

/** Tokens `--color-*` del tema, con las referencias `var(--color-x)` ya resueltas. */
function leerTokens(fuente: string): Record<string, string> {
	const crudos: Record<string, string> = {};
	for (const m of bloqueTema(fuente).matchAll(/--color-([a-z0-9-]+)\s*:\s*([^;]+);/g)) {
		if (m[1] !== "*") crudos[m[1]] = m[2].trim();
	}
	const resueltos: Record<string, string> = {};
	for (const [nombre, valor] of Object.entries(crudos)) {
		const ref = /^var\(--color-([a-z0-9-]+)\)$/.exec(valor);
		resueltos[nombre] = ref ? (crudos[ref[1]] ?? valor) : valor;
	}
	return resueltos;
}

export const tokens = leerTokens(css);

function luminancia(hex: string): number {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contraste WCAG 2.1 entre dos colores `#RRGGBB`. */
export function contraste(a: string, b: string): number {
	const la = luminancia(a);
	const lb = luminancia(b);
	return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

describe("definición de la paleta (globals.css)", () => {
	it("los seis colores base tienen los valores de la presentación (FR-001)", () => {
		expect(tokens.bg?.toUpperCase()).toBe("#F4F4F0");
		expect(tokens.surface?.toUpperCase()).toBe("#FFFFFF");
		expect(tokens.primary?.toUpperCase()).toBe("#1E7A8C");
		expect(tokens.text?.toUpperCase()).toBe("#2B2F36");
		expect(tokens.positive?.toUpperCase()).toBe("#3BAA7A");
		expect(tokens.alert?.toUpperCase()).toBe("#F26B1D");
	});

	it("define todas las variantes del contrato de tokens (FR-002)", () => {
		const esperados: Record<string, string> = {
			"primary-hover": "#216B7B",
			"primary-surface": "#E9F2F4",
			"on-primary": "#FFFFFF",
			"positive-strong": "#2B7B58",
			"positive-surface": "#E7F5EF",
			"alert-strong": "#B84A0B",
			"alert-strong-hover": "#9C4514",
			"alert-surface": "#FDEDE4",
			"text-muted": "#676A6E",
			border: "#85888A",
			"surface-muted": "#E0E0DD",
			"text-disabled": "#909293",
			"chart-1": "#1E7A8C",
			"chart-2": "#245865",
			"chart-3": "#2B2F36",
			"chart-4": "#6B6D72",
		};
		for (const [nombre, valor] of Object.entries(esperados)) {
			expect(tokens[nombre]?.toUpperCase(), `--color-${nombre}`).toBe(valor);
		}
	});

	it("la paleta por defecto de Tailwind se elimina y no hay modo oscuro (FR-021)", () => {
		expect(bloqueTema(css)).toMatch(/--color-\*\s*:\s*initial/);
		expect(css).not.toMatch(/prefers-color-scheme/);
		expect(css).toMatch(/color-scheme\s*:\s*light/);
	});
});

describe("contraste de los pares permitidos (WCAG 2.1 AA)", () => {
	const t = (nombre: string) => tokens[nombre] as string;
	const fondos = ["bg", "surface", "primary-surface", "positive-surface", "alert-surface"];

	// [primer plano, fondo, mínimo]: 4,5 para texto y 3 para bordes, anillo, barras y gráficas.
	const pares: [string, string, number][] = [
		...fondos.map((f): [string, string, number] => ["text", f, 4.5]),
		...fondos.map((f): [string, string, number] => ["text-muted", f, 4.5]),
		["primary", "bg", 4.5],
		["primary", "surface", 4.5],
		["on-primary", "primary", 4.5],
		["on-primary", "primary-hover", 4.5],
		["on-primary", "alert-strong", 4.5],
		["on-primary", "alert-strong-hover", 4.5],
		["on-primary", "positive-strong", 4.5],
		["alert-strong", "bg", 4.5],
		["alert-strong", "surface", 4.5],
		["alert-strong", "alert-surface", 4.5],
		["positive-strong", "bg", 4.5],
		["positive-strong", "surface", 4.5],
		["positive-strong", "positive-surface", 4.5],
		["border", "bg", 3],
		["border", "surface", 3],
		["primary", "bg", 3],
		["primary", "surface", 3],
		["alert-strong", "surface", 3],
		["positive-strong", "surface", 3],
		["alert-strong", "surface-muted", 3],
		["positive-strong", "surface-muted", 3],
		["chart-1", "surface", 3],
		["chart-2", "surface", 3],
		["chart-3", "surface", 3],
		["chart-4", "surface", 3],
	];

	it.each(pares)("%s sobre %s llega a %s:1", (frente, fondo, minimo) => {
		expect(contraste(t(frente), t(fondo))).toBeGreaterThanOrEqual(minimo);
	});

	it("documenta lo que NO se permite: los colores base fallan como texto", () => {
		expect(contraste(t("positive"), t("bg"))).toBeLessThan(4.5);
		expect(contraste(t("alert"), t("bg"))).toBeLessThan(4.5);
		expect(contraste(t("text"), t("alert"))).toBeLessThan(4.5);
		expect(contraste(t("on-primary"), t("alert"))).toBeLessThan(4.5);
		// El teal sobre fondos tenues no llega a 4,5:1: ahí el texto es carbón.
		for (const f of ["primary-surface", "positive-surface", "alert-surface"]) {
			expect(contraste(t("primary"), t(f))).toBeLessThan(4.5);
		}
	});
});

// ---------------------------------------------------------------------------------------------
// Guarda: ningún archivo de `src` escribe un color por su cuenta (SC-001, FR-004, FR-021).
// ---------------------------------------------------------------------------------------------

import { readdirSync, statSync } from "node:fs";

function archivos(dir: string): string[] {
	return readdirSync(dir).flatMap((nombre) => {
		const ruta = path.join(dir, nombre);
		if (statSync(ruta).isDirectory()) return archivos(ruta);
		return /\.(ts|tsx|css)$/.test(nombre) ? [ruta] : [];
	});
}

/** Quita los comentarios (los de CSS y los de línea de TS) para no marcar texto explicativo. */
function sinComentarios(texto: string): string {
	return texto.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/(^|\s)\/\/[^\n]*/g, (m) => m.replace(/[^\n]/g, " "));
}

/** Contenido de `src` listo para revisar: el bloque `@theme static` se vacía (es la definición). */
function fuentes(): { archivo: string; lineas: string[] }[] {
	return archivos(path.join(RAIZ_WEB, "src")).map((ruta) => {
		let texto = readFileSync(ruta, "utf8");
		if (ruta === RUTA_CSS) {
			const bloque = bloqueTema(texto);
			texto = texto.replace(bloque, bloque.replace(/[^\n]/g, " "));
		}
		return { archivo: path.relative(RAIZ_WEB, ruta).replaceAll("\\", "/"), lineas: sinComentarios(texto).split("\n") };
	});
}

const COLORES_DE_TAILWIND =
	"red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone|black|white";
const PREFIJOS = "bg|text|border|ring|outline|fill|stroke|accent|from|via|to|divide|shadow|decoration|caret";

const reglas: { nombre: string; patron: RegExp }[] = [
	{ nombre: "color literal (#hex)", patron: /#[0-9a-fA-F]{3,8}\b/ },
	{ nombre: "color literal (rgb/hsl/oklch)", patron: /\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/ },
	{ nombre: "utilidad de color fuera de la paleta", patron: new RegExp(`(?<![\\w-])(?:${PREFIJOS})-(?:${COLORES_DE_TAILWIND})(?:-\\d{2,3})?(?![\\w-])`) },
	{ nombre: "nombre de utilidad viejo", patron: /(?<![\w-])(?:bg|text|border|ring|outline|fill|stroke|divide|shadow|placeholder:text)-(?:background|foreground|danger|warning|success|info|primary-foreground)(?:-surface)?(?![\w-])/ },
	{ nombre: "text-muted sin el prefijo text-", patron: /(?<![\w-])text-muted(?![\w-])/ },
	{ nombre: "variante dark: o modo oscuro", patron: /(?<![\w-])dark:|prefers-color-scheme/ },
];

describe("guarda de la paleta en web/src", () => {
	const todas = fuentes();

	it("hay archivos que revisar", () => {
		expect(todas.length).toBeGreaterThan(30);
	});

	it.each(reglas)("ningún archivo usa: $nombre", ({ patron }) => {
		const hallazgos: string[] = [];
		for (const { archivo, lineas } of todas) {
			lineas.forEach((linea, i) => {
				if (patron.test(linea)) hallazgos.push(`${archivo}:${i + 1}: ${linea.trim().slice(0, 120)}`);
			});
		}
		expect(hallazgos).toEqual([]);
	});

	it("todo var(--color-x) usado en el CSS existe en el tema", () => {
		const colgando: string[] = [];
		for (const { archivo, lineas } of todas.filter((f) => f.archivo.endsWith(".css"))) {
			lineas.forEach((linea, i) => {
				for (const m of linea.matchAll(/var\(--color-([a-z0-9-]+)\)/g)) {
					if (!(m[1] in tokens)) colgando.push(`${archivo}:${i + 1}: --color-${m[1]}`);
				}
			});
		}
		expect(colgando).toEqual([]);
	});
	it("todo token de la paleta tiene uso en src (no se acumulan colores sin dueño), salvo los de gráficas", () => {
		const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
		const sinUso: string[] = [];
		for (const nombre of Object.keys(tokens)) {
			if (nombre.startsWith("chart-")) continue; // reservados para las gráficas (FR-019)
			const utilidad = new RegExp(`(?<![\\w-])(?:${PREFIJOS})-${escape(nombre)}(?:/\\d+)?(?![\\w-])`);
			const variable = new RegExp(`var\\(--color-${escape(nombre)}\\)`);
			const usado = todas.some(({ lineas }) => lineas.some((l) => utilidad.test(l) || variable.test(l)));
			if (!usado) sinUso.push(nombre);
		}
		expect(sinUso).toEqual([]);
	});
});
