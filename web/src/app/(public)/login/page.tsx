import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/forms/login-form";
import { FormSkeleton } from "@/components/ui/skeleton";
import { safeNext } from "@/lib/session/safe-next";

export const metadata: Metadata = { title: "Iniciar sesión" };

// `searchParams` es dinámico: se lee dentro de <Suspense> para que el resto sea estático.
async function LoginContent({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
	const params = await searchParams;
	const next = safeNext(typeof params.next === "string" ? params.next : undefined);
	return (
		<LoginForm
			next={next}
			registered={params.registered === "1"}
			expired={params.reason === "expired"}
		/>
	);
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
	return (
		<main className="mx-auto flex w-full flex-1 flex-col items-center justify-center p-6">
			<Suspense fallback={<FormSkeleton fields={2} />}>
				<LoginContent searchParams={searchParams} />
			</Suspense>
		</main>
	);
}
