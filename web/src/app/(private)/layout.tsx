import Link from "next/link";
import { Suspense } from "react";
import { logoutAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { ListSkeleton } from "@/components/ui/skeleton";

const links = [
	{ href: "/categories", label: "Categorías" },
	{ href: "/incomes", label: "Ingresos" },
	{ href: "/expenses", label: "Gastos" },
	{ href: "/budget", label: "Presupuesto" },
] as const;

const linkClass =
	"inline-flex min-h-11 items-center rounded-md px-3 py-2 font-medium hover:bg-primary-surface";

function Navigation({ className }: { className: string }) {
	return (
		<nav aria-label="Principal" className={className}>
			{links.map(({ href, label }) => (
				<Link key={href} href={href} className={linkClass}>
					{label}
				</Link>
			))}
			<form action={logoutAction}>
				<Button type="submit" variant="secondary">
					Cerrar sesión
				</Button>
			</form>
		</nav>
	);
}

// Cáscara estática: no lee cookies ni cabeceras. La sesión se comprueba en cada página y
// acción (requireSession), y el menú no contiene datos del usuario.
export default function PrivateLayout({ children }: LayoutProps<"/">) {
	return (
		<div className="flex flex-1 flex-col">
			<header className="border-b border-border bg-surface">
				<div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
					<Link href="/" className="text-lg font-semibold">
						Mi Bolsillo
					</Link>
					{/* Anchos angostos: menú que se abre y se cierra sin JavaScript. */}
					<details className="w-full md:hidden">
						<summary className="inline-flex min-h-11 cursor-pointer items-center rounded-md px-3 font-medium hover:bg-primary-surface">
							Menú
						</summary>
						<Navigation className="mt-2 flex flex-col items-start gap-1" />
					</details>
					<Navigation className="hidden items-center gap-1 md:flex" />
				</div>
			</header>
			<div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
				<Suspense fallback={<ListSkeleton rows={4} />}>{children}</Suspense>
			</div>
		</div>
	);
}
