import { describe, expect, it } from "vitest";
import { FALLBACK_ICON_ID, getIcon, hasIcon, iconCatalog } from "@/lib/icons/catalog";

describe("catálogo de íconos", () => {
	it("tiene entre 50 y 70 entradas", () => {
		expect(iconCatalog.length).toBeGreaterThanOrEqual(50);
		expect(iconCatalog.length).toBeLessThanOrEqual(70);
	});

	it("cada id cumple ^[a-z0-9-]{1,64}$ y es único", () => {
		const ids = iconCatalog.map((entry) => entry.id);
		for (const id of ids) expect(id).toMatch(/^[a-z0-9-]{1,64}$/);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it("cada ícono tiene nombre en español y trazo", () => {
		for (const entry of iconCatalog) {
			expect(entry.label.trim()).not.toBe("");
			expect(entry.definition.path.length).toBeGreaterThan(0);
			expect(entry.definition.width).toBeGreaterThan(0);
			expect(entry.definition.height).toBeGreaterThan(0);
		}
	});

	it("existe el ícono de reemplazo circle-question", () => {
		expect(FALLBACK_ICON_ID).toBe("circle-question");
		expect(hasIcon("circle-question")).toBe(true);
	});

	it("getIcon devuelve el de reemplazo para un id desconocido, vacío o nulo, sin lanzar", () => {
		expect(getIcon("no-existe").id).toBe("circle-question");
		expect(getIcon("").id).toBe("circle-question");
		expect(getIcon(null).id).toBe("circle-question");
		expect(getIcon("utensils").id).toBe("utensils");
	});
});
