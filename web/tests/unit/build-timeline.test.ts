import type { components } from "@api-client/schema";
import { describe, expect, it } from "vitest";
import { buildTimeline } from "@/lib/timeline/build-timeline";

type Income = components["schemas"]["IncomeResponse"];
type Expense = components["schemas"]["ExpenseResponse"];

const CTX = { month: "2026-12", today: "2026-12-11" };

function income(id: number, transactionDate: string, extra: Partial<Income> = {}): Income {
	return {
		id,
		category: { id: 1, name: "Salario" },
		subcategory: null,
		description: `Ingreso ${id}`,
		amount: 100,
		receiptMethod: "Efectivo",
		transactionDate,
		createdAt: null,
		...extra,
	};
}

function expense(id: number, transactionDate: string, extra: Partial<Expense> = {}): Expense {
	return {
		id,
		category: { id: 2, name: "Comida" },
		subcategory: null,
		description: `Gasto ${id}`,
		amount: 50,
		paymentMethod: "Efectivo",
		transactionDate,
		createdAt: null,
		budget: null,
		...extra,
	};
}

const ids = (days: ReturnType<typeof buildTimeline>["days"], day: string) =>
	days.find((d) => d.day === day)?.movements.map((m) => `${m.kind[0]}${m.id}`);

describe("buildTimeline", () => {
	it("agrupa por día y ordena los días de menor a mayor", () => {
		const { days } = buildTimeline(
			[income(1, "2026-12-20T08:00:00"), income(2, "2026-12-03T08:00:00")],
			[expense(1, "2026-12-11T08:00:00")],
			CTX,
		);
		expect(days.map((d) => d.day)).toEqual(["2026-12-03", "2026-12-11", "2026-12-20"]);
	});

	it("dentro del día ordena por hora, de la más temprana a la más tardía", () => {
		const { days } = buildTimeline(
			[income(1, "2026-12-05T18:30:00")],
			[expense(1, "2026-12-05T07:15:00"), expense(2, "2026-12-05T12:00:00")],
			CTX,
		);
		expect(ids(days, "2026-12-05")).toEqual(["e1", "e2", "i1"]);
	});

	it("con la misma hora desempata por la fecha de registro, de la más antigua a la más reciente", () => {
		const { days } = buildTimeline(
			[income(1, "2026-12-05T10:00:00", { createdAt: "2026-12-05T10:00:09" })],
			[expense(1, "2026-12-05T10:00:00", { createdAt: "2026-12-05T10:00:02" })],
			CTX,
		);
		expect(ids(days, "2026-12-05")).toEqual(["e1", "i1"]);
	});

	it("con la misma hora y el mismo registro pone el ingreso antes que el gasto", () => {
		const same = "2026-12-05T10:00:00";
		const { days } = buildTimeline(
			[income(7, "2026-12-05T10:00:00", { createdAt: same })],
			[expense(3, "2026-12-05T10:00:00", { createdAt: same })],
			CTX,
		);
		expect(ids(days, "2026-12-05")).toEqual(["i7", "e3"]);
	});

	it("del mismo tipo y el mismo registro pone primero el id menor", () => {
		const { days } = buildTimeline(
			[],
			[expense(9, "2026-12-05T10:00:00"), expense(4, "2026-12-05T10:00:00")],
			CTX,
		);
		expect(ids(days, "2026-12-05")).toEqual(["e4", "e9"]);
	});

	it("una fecha de registro nula cuenta como la más antigua y no rompe el orden", () => {
		const { days } = buildTimeline(
			[income(1, "2026-12-05T10:00:00", { createdAt: "2026-12-05T10:00:01" })],
			[expense(1, "2026-12-05T10:00:00", { createdAt: null })],
			CTX,
		);
		expect(ids(days, "2026-12-05")).toEqual(["e1", "i1"]);
	});

	it("23:59:59 y 00:00:00 quedan en su propio día", () => {
		const { days } = buildTimeline(
			[income(1, "2026-12-05T23:59:59"), income(2, "2026-12-06T00:00:00")],
			[],
			CTX,
		);
		expect(ids(days, "2026-12-05")).toEqual(["i1"]);
		expect(ids(days, "2026-12-06")).toEqual(["i2"]);
	});

	it("hoy sin movimientos aparece igual, entre sus vecinos y con la lista vacía", () => {
		const { days } = buildTimeline([income(1, "2026-12-03T08:00:00")], [expense(1, "2026-12-20T08:00:00")], CTX);
		expect(days.map((d) => d.day)).toEqual(["2026-12-03", "2026-12-11", "2026-12-20"]);
		expect(days[1]).toMatchObject({ day: "2026-12-11", isToday: true, movements: [] });
	});

	it("no crea los demás días sin movimientos", () => {
		const { days } = buildTimeline([income(1, "2026-12-03T08:00:00")], [], CTX);
		expect(days.map((d) => d.day)).toEqual(["2026-12-03", "2026-12-11"]);
	});

	it("un mes sin movimientos deja solo el día de hoy y se marca vacío", () => {
		const result = buildTimeline([], [], CTX);
		expect(result.isEmpty).toBe(true);
		expect(result.days).toEqual([{ day: "2026-12-11", isToday: true, movements: [] }]);
	});

	it("un mes con movimientos no está vacío", () => {
		expect(buildTimeline([income(1, "2026-12-03T08:00:00")], [], CTX).isEmpty).toBe(false);
	});

	it("descarta un movimiento que no es del mes pedido", () => {
		const { days, isEmpty } = buildTimeline(
			[income(1, "2026-11-30T23:59:59"), income(2, "2027-01-01T00:00:00")],
			[],
			CTX,
		);
		expect(days.map((d) => d.day)).toEqual(["2026-12-11"]);
		expect(isEmpty).toBe(true);
	});

	it("una fecha futura del mes cae en un día posterior y una hora posterior de hoy cae en hoy", () => {
		const { days } = buildTimeline(
			[income(1, "2026-12-11T23:00:00"), income(2, "2026-12-28T09:00:00")],
			[],
			CTX,
		);
		expect(ids(days, "2026-12-11")).toEqual(["i1"]);
		expect(ids(days, "2026-12-28")).toEqual(["i2"]);
	});

	it("solo el día de hoy tiene isToday", () => {
		const { days } = buildTimeline([income(1, "2026-12-03T08:00:00")], [], CTX);
		expect(days.map((d) => d.isToday)).toEqual([false, true]);
	});

	it("rellena los campos de cada movimiento", () => {
		const { days } = buildTimeline(
			[income(5, "2026-12-03T09:05:00", { category: { id: 8, name: "Salario" }, amount: 1500.5 })],
			[expense(6, "2026-12-03T22:10:00")],
			CTX,
		);
		expect(days[0]?.movements[0]).toMatchObject({
			kind: "income",
			id: 5,
			description: "Ingreso 5",
			categoryId: 8,
			categoryName: "Salario",
			amount: 1500.5,
			transactionDate: "2026-12-03T09:05:00",
			day: "2026-12-03",
			time: "9:05 a. m.",
			href: "/incomes/5",
		});
		expect(days[0]?.movements[1]).toMatchObject({ kind: "expense", time: "10:10 p. m.", href: "/expenses/6" });
	});

	it("da el mismo resultado con la entrada en cualquier orden", () => {
		const incomes = [income(1, "2026-12-05T10:00:00"), income(2, "2026-12-05T10:00:00"), income(3, "2026-12-02T01:00:00")];
		const expenses = [expense(1, "2026-12-05T10:00:00"), expense(2, "2026-12-05T09:00:00")];
		const a = buildTimeline(incomes, expenses, CTX);
		const b = buildTimeline([...incomes].reverse(), [...expenses].reverse(), CTX);
		expect(b).toEqual(a);
	});

	it("el orden sale de la fecha y no del texto de la hora en 12 horas", () => {
		const { days } = buildTimeline(
			[income(1, "2026-12-05T11:30:00"), income(2, "2026-12-05T13:15:00"), income(3, "2026-12-05T00:20:00")],
			[expense(1, "2026-12-05T12:05:00")],
			CTX,
		);
		// 12:20 a. m., 11:30 a. m., 12:05 p. m. y 1:15 p. m.: ordenados por hora real.
		expect(ids(days, "2026-12-05")).toEqual(["i3", "i1", "e1", "i2"]);
		expect(days.find((d) => d.day === "2026-12-05")?.movements.map((m) => m.time)).toEqual([
			"12:20 a. m.",
			"11:30 a. m.",
			"12:05 p. m.",
			"1:15 p. m.",
		]);
	});
});
