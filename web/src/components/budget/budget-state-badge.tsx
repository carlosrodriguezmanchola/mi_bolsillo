import { faCircleCheck } from "@fortawesome/free-solid-svg-icons/faCircleCheck";
import { faCircleExclamation } from "@fortawesome/free-solid-svg-icons/faCircleExclamation";
import { faTriangleExclamation } from "@fortawesome/free-solid-svg-icons/faTriangleExclamation";
import { SvgIcon } from "@/components/ui/svg-icon";
import type { BudgetState } from "@/lib/budget/state";

const base = "inline-flex w-fit items-center gap-1.5 rounded-md px-2 py-0.5 text-sm";

/**
 * «Superado» y «por superarse» comparten el color de alerta, pero se distinguen sin leer: el
 * primero va relleno, en negrita y con ícono de alerta; el segundo con contorno, peso normal e
 * ícono de advertencia. El estado nunca va solo en color: siempre hay ícono y texto.
 * El de «superado» no lleva rol porque el aviso «Presupuesto superado» (`role="alert"`) ya se anuncia.
 */
const estados = {
	exceeded: {
		icon: faCircleExclamation,
		label: "Superado",
		role: undefined,
		style: `${base} bg-alert-strong font-bold text-on-primary`,
	},
	near: {
		icon: faTriangleExclamation,
		label: "Por superarse",
		role: "status",
		style: `${base} border-2 border-alert-strong bg-surface text-alert-strong`,
	},
	within: {
		icon: faCircleCheck,
		label: "Dentro del límite",
		role: "status",
		style: `${base} border border-positive-strong bg-surface text-positive-strong`,
	},
} as const;

export function BudgetStateBadge({ state }: { state: BudgetState }) {
	if (state === "none") return null;
	const { icon, label, role, style } = estados[state];
	return (
		<span role={role} className={style}>
			<SvgIcon icon={icon} className="size-4 shrink-0" />
			{label}
		</span>
	);
}
