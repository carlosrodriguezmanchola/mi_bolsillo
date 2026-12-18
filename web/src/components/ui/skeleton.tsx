function Bar({ className }: { className: string }) {
	return <div className={`animate-pulse rounded-md bg-surface-muted ${className}`} />;
}

/** Esqueleto de una lista para `loading.tsx` o el `fallback` de `<Suspense>`. */
export function ListSkeleton({ rows = 6 }: { rows?: number }) {
	return (
		<div role="status" className="flex flex-col gap-3">
			<span className="sr-only">Cargando…</span>
			{Array.from({ length: rows }, (_, index) => (
				<Bar key={index} className="h-14 w-full" />
			))}
		</div>
	);
}

/** Esqueleto de un formulario. */
export function FormSkeleton({ fields = 4 }: { fields?: number }) {
	return (
		<div role="status" className="flex max-w-xl flex-col gap-5">
			<span className="sr-only">Cargando…</span>
			{Array.from({ length: fields }, (_, index) => (
				<div key={index} className="flex flex-col gap-2">
					<Bar className="h-4 w-32" />
					<Bar className="h-11 w-full" />
				</div>
			))}
			<Bar className="h-11 w-32" />
		</div>
	);
}
