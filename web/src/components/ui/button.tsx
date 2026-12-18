import type { ButtonHTMLAttributes } from "react";

const variants = {
	primary: "bg-primary text-on-primary hover:bg-primary-hover",
	secondary: "border border-border bg-surface text-text hover:bg-primary-surface",
	danger: "bg-alert-strong text-on-primary hover:bg-alert-strong-hover",
} as const;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
	variant?: keyof typeof variants;
	/** Mientras se envía: deshabilita el botón y evita el doble envío. */
	pending?: boolean;
	pendingLabel?: string;
}

export function Button({
	variant = "primary",
	pending = false,
	pendingLabel,
	disabled,
	className = "",
	children,
	type = "button",
	...rest
}: ButtonProps) {
	return (
		<button
			type={type}
			disabled={disabled || pending}
			aria-busy={pending || undefined}
			className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-4 py-2 text-base font-medium disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-text-disabled ${variants[variant]} ${className}`}
			{...rest}
		>
			{pending && pendingLabel ? pendingLabel : children}
		</button>
	);
}
