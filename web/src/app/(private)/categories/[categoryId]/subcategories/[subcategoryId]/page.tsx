import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SubcategoryForm } from "@/components/forms/subcategory-form";
import { getCategory, getSubcategory, unwrap } from "@/lib/api/reads";
import { parseId } from "@/lib/format/params";

export const metadata: Metadata = { title: "Subcategoría" };

export default async function SubcategoryPage({
	params,
}: PageProps<"/categories/[categoryId]/subcategories/[subcategoryId]">) {
	const { categoryId: rawCategoryId, subcategoryId: rawSubcategoryId } = await params;
	const categoryId = parseId(rawCategoryId) ?? notFound();
	const subcategoryId = parseId(rawSubcategoryId) ?? notFound();

	const [categoryResult, subcategoryResult] = await Promise.all([
		getCategory(categoryId),
		getSubcategory(categoryId, subcategoryId),
	]);
	const category = unwrap(categoryResult);
	const subcategory = unwrap(subcategoryResult);

	return (
		<main className="flex flex-col gap-6">
			<h1 className="text-2xl font-semibold">{subcategory.name}</h1>
			<p>
				Categoría:{" "}
				<Link href={`/categories/${category.id}`} className="font-medium text-primary underline">
					{category.name}
				</Link>
			</p>
			<SubcategoryForm
				mode="edit"
				categoryId={category.id}
				subcategoryId={subcategory.id}
				initial={{ name: subcategory.name, icon: subcategory.icon }}
			/>
		</main>
	);
}
