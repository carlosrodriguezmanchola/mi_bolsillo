import type { components } from "@api-client/schema";
import Link from "next/link";
import { CategoryIcon } from "@/components/ui/category-icon";
import { formatDateTime } from "@/lib/format/datetime";
import { formatMoney } from "@/lib/format/money";
import { formatMonthLabel } from "@/lib/format/month";

type Item = components["schemas"]["IncomeResponse"] | components["schemas"]["ExpenseResponse"];

const TEXT = {
	income: { base: "/incomes", empty: "ingresos", create: "Registrar ingreso" },
	expense: { base: "/expenses", empty: "gastos", create: "Registrar gasto" },
} as const;

const methodOf = (item: Item) => ("receiptMethod" in item ? item.receiptMethod : item.paymentMethod);

/**
 * Lista del historial de un mes, tal como la entrega la API (del más reciente al más antiguo).
 * La fecha se muestra cortando el texto, sin pasar por `Date`. La lista no ofrece borrar; el
 * borrado está en el detalle del movimiento.
 */
export function TransactionList({
	kind,
	items,
	icons,
	month,
	totalElements,
}: {
	kind: "income" | "expense";
	items: Item[];
	/** Ícono de cada categoría por id: el movimiento solo trae el nombre. */
	icons: Record<number, string>;
	month: string;
	totalElements: number;
}) {
	const text = TEXT[kind];

	if (totalElements === 0) {
		return (
			<section className="flex flex-col items-start gap-3 rounded-md border border-border bg-surface p-6">
				<p>
					No hay {text.empty} en {formatMonthLabel(month)}.
				</p>
				<Link
					href={`${text.base}/new`}
					className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 py-2 font-medium text-on-primary"
				>
					{text.create}
				</Link>
			</section>
		);
	}
	// Una página fuera de rango llega vacía: la explica la paginación.
	if (items.length === 0) return null;

	return (
		<ul className="flex flex-col gap-3">
			{items.map((item) => (
				<li key={item.id}>
					<Link
						href={`${text.base}/${item.id}`}
						className="flex min-h-14 flex-col gap-2 rounded-md border border-border bg-surface p-4 hover:bg-primary-surface sm:flex-row sm:items-center sm:gap-4"
					>
						<CategoryIcon id={icons[item.category.id] ?? ""} className="size-6 shrink-0" />
						<span className="flex flex-1 flex-col">
							<span className="font-medium">{item.description}</span>
							<span className="text-sm text-text-muted">
								{item.category.name}
								{item.subcategory ? ` / ${item.subcategory.name}` : ""} · {methodOf(item)}
							</span>
						</span>
						<span className="flex flex-col sm:items-end">
							<span className="font-semibold">{formatMoney(item.amount)}</span>
							<span className="text-sm text-text-muted">{formatDateTime(item.transactionDate)}</span>
						</span>
					</Link>
				</li>
			))}
		</ul>
	);
}
