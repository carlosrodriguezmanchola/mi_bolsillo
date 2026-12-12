import type { Metadata } from "next";
import { CategoryForm } from "@/components/forms/category-form";

export const metadata: Metadata = { title: "Nueva categoría" };

export default function NewCategoryPage() {
	return (
		<main className="flex flex-col gap-6">
			<h1 className="text-2xl font-semibold">Nueva categoría</h1>
			<CategoryForm mode="create" />
		</main>
	);
}
