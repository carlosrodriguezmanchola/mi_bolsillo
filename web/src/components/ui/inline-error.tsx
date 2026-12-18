import { faCircleExclamation } from "@fortawesome/free-solid-svg-icons/faCircleExclamation";
import type { ReactNode } from "react";
import { SvgIcon } from "./svg-icon";

/**
 * Mensaje de error de un campo: ícono y texto en la variante accesible de la alerta. El error
 * nunca se comunica solo con color. Lleva `role="alert"` para que se anuncie al aparecer; el `id`
 * lo usa el control con `aria-describedby`.
 */
export function InlineError({ id, children }: { id?: string; children: ReactNode }) {
	return (
		<p id={id} role="alert" className="flex items-start gap-1.5 text-sm font-medium text-alert-strong">
			<SvgIcon icon={faCircleExclamation} className="mt-0.5 size-4 shrink-0" />
			<span>{children}</span>
		</p>
	);
}
