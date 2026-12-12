import Link from "next/link";

// Igual para un recurso ajeno que para uno inexistente: no revela si existe (FR-027).
export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">No encontrado</h1>
      <p className="text-muted">No encontramos lo que buscas.</p>
      <Link
        href="/"
        className="inline-flex min-h-11 w-fit items-center rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground"
      >
        Volver al inicio
      </Link>
    </main>
  );
}
