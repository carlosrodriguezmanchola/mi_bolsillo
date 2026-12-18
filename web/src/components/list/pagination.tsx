import Link from "next/link";

const linkClass =
	"inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-4 py-2 font-medium hover:bg-primary-surface";
const disabledClass =
	"inline-flex min-h-11 items-center rounded-md border border-border px-4 py-2 font-medium bg-surface-muted text-text-disabled";

/** `page` es el índice desde 0 de la API; en la dirección las páginas se cuentan desde 1. */
function href(basePath: string, month: string, page: number): string {
	return page === 0 ? `${basePath}?month=${month}` : `${basePath}?month=${month}&page=${page + 1}`;
}

/**
 * Paginación del historial. `page` empieza en 0 (como la API). Los enlaces conservan el mes y,
 * como con cientos de movimientos Anterior/Siguiente no bastan, un formulario GET lleva a
 * cualquier página escribiendo su número (SC-008: en no más de 3 interacciones).
 * Un mes sin movimientos (`totalElements = 0`) no pinta nada: lo explica la lista. Una página
 * fuera de rango llega vacía de la API y se avisa aparte, con enlace a la primera.
 */
export function Pagination({
	basePath,
	month,
	page,
	totalPages,
	totalElements,
}: {
	basePath: string;
	month: string;
	page: number;
	totalPages: number;
	totalElements: number;
}) {
	if (totalElements === 0) return null;

	const total = `${totalElements} ${totalElements === 1 ? "registro" : "registros"}`;

	if (page >= totalPages) {
		return (
			<div className="flex flex-col items-start gap-3">
				<p>No hay registros en esta página.</p>
				<Link href={href(basePath, month, 0)} className={linkClass}>
					Ir a la primera página
				</Link>
			</div>
		);
	}

	return (
		<nav aria-label="Páginas del historial" className="flex flex-wrap items-center gap-3">
			{page > 0 ? (
				<Link href={href(basePath, month, page - 1)} className={linkClass}>
					← Anterior
				</Link>
			) : totalPages > 1 ? (
				<span aria-disabled="true" className={disabledClass}>
					<span>Anterior</span>
				</span>
			) : null}
			<p>
				<span>
					Página {page + 1} de {totalPages}
				</span>
				<span className="text-text-muted"> · {total}</span>
			</p>
			{page < totalPages - 1 ? (
				<Link href={href(basePath, month, page + 1)} className={linkClass}>
					Siguiente →
				</Link>
			) : totalPages > 1 ? (
				<span aria-disabled="true" className={disabledClass}>
					<span>Siguiente</span>
				</span>
			) : null}
			{totalPages > 1 ? (
				<form method="get" action={basePath} className="flex flex-wrap items-end gap-2">
					<input type="hidden" name="month" value={month} />
					<div className="flex flex-col gap-1.5">
						<label htmlFor="go-to-page" className="text-sm font-medium">
							Ir a la página
						</label>
						<input
							id="go-to-page"
							name="page"
							type="number"
							inputMode="numeric"
							min={1}
							max={totalPages}
							defaultValue={page + 1}
							className="min-h-11 w-28 rounded-md border border-border bg-surface px-3 py-2 text-base text-text"
						/>
					</div>
					<button type="submit" className={linkClass}>
						Ir
					</button>
				</form>
			) : null}
		</nav>
	);
}
