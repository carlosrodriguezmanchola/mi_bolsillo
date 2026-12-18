"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { DeleteResult } from "@/lib/api/delete-result";
import { formatDateTime } from "@/lib/format/datetime";
import { formatMonthLabel } from "@/lib/format/month";
import { formatMoney } from "@/lib/format/money";

const TEXT = {
	income: { noun: "ingreso", open: "Eliminar ingreso", title: "¿Eliminar este ingreso?", back: "ingresos" },
	expense: { noun: "gasto", open: "Eliminar gasto", title: "¿Eliminar este gasto?", back: "gastos" },
} as const;

const NETWORK_ERROR = "No pudimos comunicarnos con el servidor. Inténtalo de nuevo.";

/**
 * Botón "Eliminar" del detalle de un ingreso o de un gasto, con su confirmación. Muestra los datos
 * **guardados** del movimiento (no lo que haya escrito sin guardar en el formulario). La acción
 * ya viene enlazada con el identificador y el mes: si elimina, redirige a la lista y no devuelve
 * nada; si no, devuelve un `DeleteResult` que se muestra dentro de la confirmación.
 *
 * Un "no encontrado" tiene dos lecturas. En el primer intento significa que el movimiento ya no
 * existe (lo borró otra pestaña o dispositivo, o es ajeno): se explica con un enlace a la lista. Si
 * antes hubo un intento que terminó en error o sin respuesta, ese intento pudo haber borrado en el
 * servidor, así que el "no encontrado" del reintento cuenta como eliminado (FR-015).
 */
export function DeleteTransaction({
	kind,
	summary,
	action,
	listHref,
}: {
	kind: "income" | "expense";
	summary: { description: string; amount: number; transactionDate: string };
	action: () => Promise<DeleteResult | undefined>;
	/** Lista del tipo de movimiento en el mes del movimiento, para volver a ella. */
	listHref: string;
}) {
	const router = useRouter();
	const text = TEXT[kind];
	const [open, setOpen] = useState(false);
	const [pending, startTransition] = useTransition();
	const [result, setResult] = useState<DeleteResult | null>(null);
	// Rechaza un segundo envío mientras hay uno en curso (doble clic).
	const sending = useRef(false);
	// Un intento anterior terminó en error o sin respuesta: pudo haber borrado en el servidor.
	const mayHaveDeleted = useRef(false);

	function close() {
		setOpen(false);
		setResult(null);
	}

	function confirm() {
		if (sending.current) return;
		sending.current = true;
		setResult(null);
		startTransition(async () => {
			try {
				const outcome = (await action()) ?? null;
				if (outcome?.status === "not-found" && mayHaveDeleted.current) {
					// El reintento no encontró el registro porque el intento anterior sí lo borró.
					router.replace(`${listHref}&deleted=1`);
					return;
				}
				mayHaveDeleted.current = outcome?.status === "error";
				setResult(outcome);
			} catch {
				// La petición a la acción no llegó o falló antes de responder.
				mayHaveDeleted.current = true;
				setResult({ status: "error", message: NETWORK_ERROR });
			} finally {
				sending.current = false;
			}
		});
	}

	return (
		<section className="flex w-full max-w-xl flex-col items-start gap-3 border-t border-border pt-6">
			<p className="text-sm text-text-muted">Eliminar es permanente: no se puede deshacer.</p>
			<Button type="button" variant="danger" onClick={() => setOpen(true)}>
				{text.open}
			</Button>
			<ConfirmDialog
				open={open}
				title={text.title}
				confirmLabel="Eliminar"
				pendingLabel="Eliminando…"
				pending={pending}
				onConfirm={confirm}
				onCancel={close}
			>
				<p className="font-medium">{summary.description}</p>
				<p>
					{formatMoney(summary.amount)} · {formatDateTime(summary.transactionDate)}
				</p>
				<p>Esta acción no se puede deshacer.</p>
				{kind === "expense" ? (
					<p>El consumo del presupuesto de su categoría se recalculará sin este valor.</p>
				) : null}
				{result?.status === "not-found" ? (
					<Alert variant="warning">
						<p>{`Este ${text.noun} ya no existe. Puede que se haya eliminado desde otra pestaña o dispositivo.`}</p>
						<Link href={listHref} className="font-medium underline">
							{`Volver a los ${text.back} de ${formatMonthLabel(summary.transactionDate.slice(0, 7))}`}
						</Link>
					</Alert>
				) : null}
				{result?.status === "error" ? <Alert variant="error">{result.message}</Alert> : null}
			</ConfirmDialog>
		</section>
	);
}
