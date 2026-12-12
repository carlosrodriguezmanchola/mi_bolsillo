"use client";

import { faCircleCheck } from "@fortawesome/free-solid-svg-icons/faCircleCheck";
import { faCircleExclamation } from "@fortawesome/free-solid-svg-icons/faCircleExclamation";
import { faCircleInfo } from "@fortawesome/free-solid-svg-icons/faCircleInfo";
import { faTriangleExclamation } from "@fortawesome/free-solid-svg-icons/faTriangleExclamation";
import { type ReactNode, useState } from "react";
import { SvgIcon } from "./svg-icon";

const variants = {
	error: { icon: faCircleExclamation, label: "Error", role: "alert", style: "border-danger bg-danger-surface text-danger" },
	warning: { icon: faTriangleExclamation, label: "Atención", role: "alert", style: "border-warning bg-warning-surface text-warning" },
	success: { icon: faCircleCheck, label: "Listo", role: "status", style: "border-success bg-success-surface text-success" },
	info: { icon: faCircleInfo, label: "Información", role: "status", style: "border-info bg-info-surface text-info" },
} as const;

/**
 * Aviso con ícono y texto (no depende solo del color). Los errores y las alertas usan
 * `role="alert"`; las confirmaciones, `role="status"`. No desaparece solo: se descarta con el
 * botón si `dismissible`.
 */
export function Alert({
	variant,
	title,
	dismissible = false,
	children,
}: {
	variant: keyof typeof variants;
	title?: string;
	dismissible?: boolean;
	children: ReactNode;
}) {
	const [open, setOpen] = useState(true);
	if (!open) return null;
	const { icon, label, role, style } = variants[variant];

	return (
		<div role={role} className={`flex items-start gap-3 rounded-md border p-3 ${style}`}>
			<SvgIcon icon={icon} className="mt-0.5 size-5 shrink-0" />
			<div className="flex-1 text-sm">
				<p className="font-semibold">{title ?? label}</p>
				<div className="text-foreground">{children}</div>
			</div>
			{dismissible ? (
				<button
					type="button"
					onClick={() => setOpen(false)}
					className="min-h-11 min-w-11 rounded-md px-2 text-sm font-medium underline"
				>
					Cerrar aviso
				</button>
			) : null}
		</div>
	);
}
