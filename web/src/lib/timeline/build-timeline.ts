import type { components } from "@api-client/schema";
import { formatTime } from "@/lib/format/datetime";

type IncomeResponse = components["schemas"]["IncomeResponse"];
type ExpenseResponse = components["schemas"]["ExpenseResponse"];

/** Un ingreso o un gasto listo para mostrarse en la línea de tiempo. */
export interface Movement {
	kind: "income" | "expense";
	/** Identificador dentro de su tipo: un ingreso y un gasto pueden tener el mismo. */
	id: number;
	description: string;
	categoryId: number;
	categoryName: string;
	/** Solo para mostrarlo con `formatMoney`; la web no suma dinero. */
	amount: number;
	/** `AAAA-MM-DDTHH:mm:ss`, sin zona: nunca pasa por `Date`. */
	transactionDate: string;
	/** Momento del registro; `null` en los movimientos anteriores a ese dato. Solo desempata. */
	createdAt: string | null;
	/** `AAAA-MM-DD`. */
	day: string;
	/** Hora de 12 horas (`7:45 p. m.`), solo para mostrar: el orden sale de `transactionDate`. */
	time: string;
	href: string;
}

export interface TimelineDay {
	/** `AAAA-MM-DD`. */
	day: string;
	isToday: boolean;
	/** Vacío solo en el día de hoy cuando no tiene movimientos. */
	movements: Movement[];
}

export interface Timeline {
	days: TimelineDay[];
	/** El mes no tiene ningún movimiento. */
	isEmpty: boolean;
}

function toMovement(kind: "income" | "expense", item: IncomeResponse | ExpenseResponse): Movement {
	return {
		kind,
		id: item.id,
		description: item.description,
		categoryId: item.category.id,
		categoryName: item.category.name,
		amount: item.amount,
		transactionDate: item.transactionDate,
		createdAt: item.createdAt ?? null,
		day: item.transactionDate.slice(0, 10),
		time: formatTime(item.transactionDate),
		href: `${kind === "income" ? "/incomes" : "/expenses"}/${item.id}`,
	};
}

function compareText(a: string, b: string): number {
	return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Orden total de un día (FR-024): fecha y hora del movimiento, luego el momento de registro (el
 * nulo cuenta como el más antiguo), luego ingreso antes que gasto y por último el id menor. Las
 * fechas son texto `AAAA-MM-DDTHH:mm:ss`, que ordena igual que el tiempo.
 */
function compareMovements(a: Movement, b: Movement): number {
	return (
		compareText(a.transactionDate, b.transactionDate) ||
		compareText(a.createdAt ?? "", b.createdAt ?? "") ||
		(a.kind === b.kind ? 0 : a.kind === "income" ? -1 : 1) ||
		a.id - b.id
	);
}

/**
 * Agrupa los ingresos y gastos de un mes por día para la línea de tiempo. Un día aparece solo si
 * tiene movimientos, salvo hoy, que aparece siempre. Un movimiento de otro mes se descarta. No
 * suma dinero.
 *
 * @param month `AAAA-MM`
 * @param today `AAAA-MM-DD`, el día de hoy en Bogotá
 */
export function buildTimeline(
	incomes: IncomeResponse[],
	expenses: ExpenseResponse[],
	{ month, today }: { month: string; today: string },
): Timeline {
	const movements = [
		...incomes.map((item) => toMovement("income", item)),
		...expenses.map((item) => toMovement("expense", item)),
	]
		.filter((movement) => movement.day.startsWith(`${month}-`))
		.sort(compareMovements);

	const byDay = new Map<string, Movement[]>();
	for (const movement of movements) {
		const list = byDay.get(movement.day);
		if (list) list.push(movement);
		else byDay.set(movement.day, [movement]);
	}
	if (!byDay.has(today)) byDay.set(today, []);

	const days = [...byDay.keys()].sort(compareText).map((day) => ({
		day,
		isToday: day === today,
		movements: byDay.get(day) ?? [],
	}));
	return { days, isEmpty: movements.length === 0 };
}
