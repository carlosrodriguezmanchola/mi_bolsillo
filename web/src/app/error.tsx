"use client";

// Error inesperado de una pantalla. No muestra detalles técnicos ni de la respuesta de la API.
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">No pudimos cargar esta pantalla</h1>
      <p role="alert" className="text-muted">
        No pudimos comunicarnos con el servidor. Inténtalo de nuevo.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="inline-flex min-h-11 w-fit items-center rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground"
      >
        Reintentar
      </button>
    </main>
  );
}
