import Link from "next/link";
import { formatMonthLabel } from "@/lib/format/month";
import { buildMonthOptions, nextMonth, previousMonth } from "@/lib/format/month-options";
import { controlClass } from "@/components/ui/field";

const linkClass =
	"inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-4 py-2 font-medium hover:bg-primary-surface";

/**
 * Selector de mes del historial. Es un formulario `GET` y enlaces: funciona sin JavaScript, el
 * mes queda en la URL y no lleva `page`, así que al cambiar de mes se vuelve a la primera página.
 */
export function MonthPicker({
	basePath,
	month,
	currentMonth,
}: {
	basePath: string;
	/** Mes que se está viendo (`AAAA-MM`). */
	month: string;
	/** Mes actual en Bogotá, para calcular el rango del selector. */
	currentMonth: string;
}) {
	const options = buildMonthOptions(currentMonth, month);

	return (
		<section aria-label="Período del historial" className="flex flex-col gap-3">
			<p>
				Mostrando <strong>{formatMonthLabel(month)}</strong>
			</p>
			<div className="flex flex-wrap items-end gap-3">
				<Link href={`${basePath}?month=${previousMonth(month)}`} className={linkClass}>
					← Mes anterior
				</Link>
				<form method="get" action={basePath} className="flex flex-wrap items-end gap-2">
					<div className="flex flex-col gap-1.5">
						<label htmlFor="month" className="text-sm font-medium">
							Mes
						</label>
						<select id="month" name="month" defaultValue={month} className={controlClass}>
							{options.map((option) => (
								<option key={option.value} value={option.value}>
									{option.label}
								</option>
							))}
						</select>
					</div>
					<button type="submit" className={linkClass}>
						Ver
					</button>
				</form>
				<Link href={`${basePath}?month=${nextMonth(month)}`} className={linkClass}>
					Mes siguiente →
				</Link>
			</div>
		</section>
	);
}
