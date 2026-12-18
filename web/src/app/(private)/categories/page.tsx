import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { CategoryIcon } from "@/components/ui/category-icon";
import { formatMoney } from "@/lib/format/money";
import { parseType } from "@/lib/format/params";
import { getCategories, unwrap } from "@/lib/api/reads";

export const metadata: Metadata = { title: "Categorías" };

const filters = [
	{ label: "Todas", type: null, href: "/categories" },
	{ label: "Ingresos", type: "INCOME", href: "/categories?type=INCOME" },
	{ label: "Gastos", type: "EXPENSE", href: "/categories?type=EXPENSE" },
] as const;

const createLink =
	"inline-flex min-h-11 items-center rounded-md bg-primary px-4 py-2 font-medium text-on-primary";

export default async function CategoriesPage({ searchParams }: PageProps<"/categories">) {
	const params = await searchParams;
	const type = parseType(params.type);
	const categories = unwrap(await getCategories(type));

	return (
		<main className="flex flex-col gap-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h1 className="text-2xl font-semibold">Categorías</h1>
				<Link href="/categories/new" className={createLink}>
					Crear categoría
				</Link>
			</div>

			{params.created === "1" ? (
				<Alert variant="success" dismissible>
					Categoría guardada.
				</Alert>
			) : null}

			<nav aria-label="Filtrar por tipo" className="flex flex-wrap gap-2">
				{filters.map((filter) => (
					<Link
						key={filter.label}
						href={filter.href}
						aria-current={filter.type === type ? "page" : undefined}
						className={`inline-flex min-h-11 items-center rounded-md border px-4 py-2 ${filter.type === type ? "border-primary bg-primary-surface font-semibold" : "border-border bg-surface"}`}
					>
						{filter.label}
					</Link>
				))}
			</nav>

			{categories.length === 0 ? (
				<section className="flex flex-col items-start gap-3 rounded-md border border-border bg-surface p-6">
					<p>
						{type === null
							? "Aún no tienes categorías. Crea la primera para empezar a registrar tus ingresos y gastos."
							: "No tienes categorías de este tipo."}
					</p>
					<Link href="/categories/new" className={createLink}>
						Crear categoría
					</Link>
				</section>
			) : (
				<ul className="flex flex-col gap-3">
					{categories.map((category) => (
						<li key={category.id}>
							<Link
								href={`/categories/${category.id}`}
								className="flex min-h-14 items-center gap-4 rounded-md border border-border bg-surface p-4 hover:bg-primary-surface"
							>
								<CategoryIcon id={category.icon} className="size-6 shrink-0" />
								<span className="flex-1 font-medium">{category.name}</span>
								<span className="text-sm text-text-muted">
									{category.type === "INCOME" ? "Ingreso" : "Gasto"}
									{category.budgetLimit !== null ? ` · Límite ${formatMoney(category.budgetLimit)}` : ""}
								</span>
							</Link>
						</li>
					))}
				</ul>
			)}
		</main>
	);
}
