"use client";

import { useLayoutEffect, useState } from "react";
import { formatBalance } from "@/lib/format/balance";

interface BalanceSummaryProps {
	/** `AAAA-MM`; identifica el mes que resume la barra. */
	month: string;
	incomeTotal: number;
	expenseTotal: number;
	monthBalance: number;
	/** Ingresos menos gastos de todo el historial hasta el final del mes. */
	accumulatedBalance: number;
}

type Kind = "month" | "accumulated";

const OPTIONS: { kind: Kind; label: string }[] = [
	{ kind: "month", label: "Saldo del mes" },
	{ kind: "accumulated", label: "Acumulado" },
];

const buttonClass = (active: boolean) =>
	`min-h-11 rounded-md border px-3 text-sm font-medium ${
		active ? "border-primary bg-primary text-on-primary" : "border-border bg-surface hover:bg-primary-surface"
	}`;

/**
 * Barra fija con los totales del mes y un saldo que se puede alternar entre el del mes y el
 * acumulado. Los cinco valores llegan calculados por el servidor con la página: aquí solo se da
 * formato y se elige cuál ver, sin consultas, sin carga y sin errores propios. No suma ni resta.
 */
export function BalanceSummary({ incomeTotal, expenseTotal, monthBalance, accumulatedBalance }: BalanceSummaryProps) {
	const [kind, setKind] = useState<Kind>("month");

	// Next oculta la página con Activity en vez de desmontarla: al ocultarse se vuelve al saldo del
	// mes, así que quien regresa de un detalle siempre ve «Saldo del mes» (research R7).
	useLayoutEffect(() => {
		return () => setKind("month");
	}, []);

	const accumulated = kind === "accumulated";
	return (
		<section
			aria-label="Resumen del mes"
			className="sticky top-0 z-10 -mx-4 border-b border-border bg-bg px-4 py-3"
		>
			<dl className="grid grid-cols-1 gap-x-6 gap-y-2 min-[420px]:grid-cols-3">
				<div className="flex flex-col">
					<dt className="text-sm text-text-muted">Ingresos</dt>
					<dd className="break-words font-semibold text-positive-strong">{formatBalance(incomeTotal)}</dd>
				</div>
				<div className="flex flex-col">
					<dt className="text-sm text-text-muted">Gastos</dt>
					<dd className="break-words font-semibold text-text">{formatBalance(expenseTotal)}</dd>
				</div>
				<div className="flex flex-col">
					<dt className="text-sm text-text-muted">{accumulated ? "Saldo acumulado" : "Saldo del mes"}</dt>
					<dd className="break-words font-semibold">
						{formatBalance(accumulated ? accumulatedBalance : monthBalance)}
					</dd>
				</div>
			</dl>
			<div role="group" aria-label="Tipo de saldo" className="mt-3 flex flex-wrap gap-2">
				{OPTIONS.map(({ kind: optionKind, label }) => (
					<button
						key={optionKind}
						type="button"
						aria-pressed={kind === optionKind}
						onClick={() => setKind(optionKind)}
						className={buttonClass(kind === optionKind)}
					>
						{label}
					</button>
				))}
			</div>
		</section>
	);
}
