import { formatDayLabel } from "@/lib/format/day";
import type { TimelineDay } from "@/lib/timeline/build-timeline";
import { MovementRow } from "./movement-row";

/**
 * Los días del mes con movimientos (y hoy, siempre), cada uno con su encabezado y sus
 * movimientos por hora. Hoy lleva `id="today"` para situar la vista; todos dejan un margen
 * superior para que la barra de totales fija no tape el encabezado.
 */
export function Timeline({ days, icons }: { days: TimelineDay[]; icons: Record<number, string> }) {
	return (
		<div className="flex flex-col gap-8">
			{days.map((day) => {
				const headingId = day.isToday ? "today-heading" : `day-${day.day}`;
				return (
					<section
						key={day.day}
						id={day.isToday ? "today" : undefined}
						aria-labelledby={headingId}
						className="flex scroll-mt-40 flex-col gap-3"
					>
						<h2
							id={headingId}
							// Hoy recibe el foco al pulsar «Ir a hoy»; el anillo de foco global (globals.css) lo marca.
							tabIndex={day.isToday ? -1 : undefined}
							className="text-lg font-semibold"
						>
							{formatDayLabel(day.day, day.isToday)}
						</h2>
						{day.movements.length > 0 ? (
							<ul className="flex flex-col gap-3">
								{day.movements.map((movement) => (
									<MovementRow key={`${movement.kind}-${movement.id}`} movement={movement} icons={icons} />
								))}
							</ul>
						) : (
							// Solo hoy puede llegar sin movimientos; los demás días vacíos no existen.
							<p className="text-text-muted">Hoy no tienes movimientos.</p>
						)}
					</section>
				);
			})}
		</div>
	);
}
