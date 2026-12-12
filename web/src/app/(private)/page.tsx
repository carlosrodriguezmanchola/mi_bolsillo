import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Inicio" };

const sections = [
	{ href: "/categories", title: "Categorías", text: "Organiza tus categorías y subcategorías." },
	{ href: "/incomes", title: "Ingresos", text: "Registra y consulta lo que recibes." },
	{ href: "/expenses", title: "Gastos", text: "Registra y consulta lo que gastas." },
	{ href: "/budget", title: "Presupuesto", text: "Mira cuánto llevas gastado por categoría." },
] as const;

// Pantalla principal: solo el menú de navegación, sin datos del usuario (decisión de
// /speckit-clarify), por eso es estática y no consulta nada.
export default function HomePage() {
	return (
		<main className="flex flex-col gap-6">
			<h1 className="text-2xl font-semibold">¿Qué quieres hacer?</h1>
			<ul className="grid gap-4 sm:grid-cols-2">
				{sections.map(({ href, title, text }) => (
					<li key={href}>
						<Link
							href={href}
							className="flex min-h-11 flex-col gap-1 rounded-md border border-border p-4 hover:bg-surface"
						>
							<span className="text-lg font-semibold">{title}</span>
							<span className="text-muted">{text}</span>
						</Link>
					</li>
				))}
			</ul>
		</main>
	);
}
