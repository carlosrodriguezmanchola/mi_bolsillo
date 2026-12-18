import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryForm } from "@/components/forms/category-form";
import { Alert } from "@/components/ui/alert";
import { CategoryIcon } from "@/components/ui/category-icon";
import { getCategory, getSubcategories, unwrap } from "@/lib/api/reads";
import { parseId } from "@/lib/format/params";

export const metadata: Metadata = { title: "Categoría" };

export default async function CategoryPage({ params, searchParams }: PageProps<"/categories/[categoryId]">) {
	const { categoryId: rawId } = await params;
	const categoryId = parseId(rawId) ?? notFound();
	const query = await searchParams;

	// Las dos lecturas son independientes: van en paralelo.
	const [categoryResult, subcategoriesResult] = await Promise.all([
		getCategory(categoryId),
		getSubcategories(categoryId),
	]);
	const category = unwrap(categoryResult);
	const subcategories = unwrap(subcategoriesResult);

	return (
		<main className="flex flex-col gap-8">
			<div className="flex items-center gap-3">
				<CategoryIcon id={category.icon} className="size-7" />
				<h1 className="text-2xl font-semibold">{category.name}</h1>
			</div>

			{query.created === "1" ? (
				<Alert variant="success" dismissible>
					Subcategoría guardada.
				</Alert>
			) : null}

			<CategoryForm
				mode="edit"
				categoryId={category.id}
				initial={{
					name: category.name,
					type: category.type,
					icon: category.icon,
					budgetLimit: category.budgetLimit,
				}}
			/>

			<section aria-labelledby="subcategories-title" className="flex flex-col gap-4">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<h2 id="subcategories-title" className="text-xl font-semibold">
						Subcategorías
					</h2>
					<Link
						href={`/categories/${category.id}/subcategories/new`}
						className="inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-4 py-2 font-medium hover:bg-primary-surface"
					>
						Nueva subcategoría
					</Link>
				</div>
				{subcategories.length === 0 ? (
					<p className="text-text-muted">Esta categoría aún no tiene subcategorías.</p>
				) : (
					<ul className="flex flex-col gap-2">
						{subcategories.map((subcategory) => (
							<li key={subcategory.id}>
								<Link
									href={`/categories/${category.id}/subcategories/${subcategory.id}`}
									className="flex min-h-11 items-center gap-3 rounded-md border border-border bg-surface px-4 py-2 hover:bg-primary-surface"
								>
									{subcategory.icon ? <CategoryIcon id={subcategory.icon} className="size-5 shrink-0" /> : null}
									<span>{subcategory.name}</span>
								</Link>
							</li>
						))}
					</ul>
				)}
			</section>
		</main>
	);
}
