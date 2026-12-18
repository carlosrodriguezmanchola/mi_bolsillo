import Link from "next/link";
import { CategoryIcon } from "@/components/ui/category-icon";
import { formatMoney } from "@/lib/format/money";
import type { Movement } from "@/lib/timeline/build-timeline";

const KIND = {
	income: { label: "Ingreso", tone: "bg-positive-surface text-positive-strong" },
	expense: { label: "Gasto", tone: "border border-border text-text" },
} as const;

/**
 * Un movimiento de la línea de tiempo. Toda la fila es un enlace a su detalle. El tipo se dice
 * con texto («Ingreso» / «Gasto»), no solo con color.
 */
export function MovementRow({ movement, icons }: { movement: Movement; icons: Record<number, string> }) {
	const kind = KIND[movement.kind];
	return (
		<li>
			<Link
				href={movement.href}
				className="flex min-h-14 flex-col gap-2 rounded-md border border-border bg-surface p-4 hover:bg-primary-surface sm:flex-row sm:items-center sm:gap-4"
			>
				<CategoryIcon id={icons[movement.categoryId] ?? ""} className="size-6 shrink-0" />
				<span className="flex min-w-0 flex-1 flex-col">
					<span className="break-words font-medium">{movement.description}</span>
					<span className="break-words text-sm text-text-muted">{movement.categoryName}</span>
				</span>
				<span className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:flex-col sm:items-end sm:gap-0">
					<span className={`rounded-md px-2 py-0.5 text-sm font-medium ${kind.tone}`}>{kind.label}</span>
					<span className="font-semibold">{formatMoney(movement.amount)}</span>
					<span className="text-sm text-text-muted">{movement.time}</span>
				</span>
			</Link>
		</li>
	);
}
