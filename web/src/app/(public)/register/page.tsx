import type { Metadata } from "next";
import { RegisterForm } from "@/components/forms/register-form";

export const metadata: Metadata = { title: "Crear cuenta" };

export default function RegisterPage() {
	return (
		<main className="mx-auto flex w-full flex-1 flex-col items-center justify-center p-6">
			<RegisterForm />
		</main>
	);
}
