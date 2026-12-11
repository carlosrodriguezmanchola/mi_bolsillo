import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SubcategoryForm } from "@/components/forms/subcategory-form";
import { getCategory, unwrap } from "@/lib/api/reads";
import { parseId } from "@/lib/format/params";

export const metadata: Metadata = { title: "Nueva subcategoría" };

export default async function NewSubcategoryPage({
	params,
}: PageProps<"/categories/[categoryId]/subcategories/new">) {
	const categoryId = parseId((await params).categoryId) ?? notFound();
	const category = unwrap(await getCategory(categoryId));

	return (
		<main className="flex flex-col gap-6">
			<h1 className="text-2xl font-semibold">Nueva subcategoría</h1>
			<p>
				Categoría:{" "}
				<Link href={`/categories/${category.id}`} className="font-medium text-primary underline">
					{category.name}
				</Link>
			</p>
			<SubcategoryForm mode="create" categoryId={category.id} />
		</main>
	);
}
