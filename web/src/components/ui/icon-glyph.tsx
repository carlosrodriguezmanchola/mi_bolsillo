import type { IconEntry } from "@/lib/icons/catalog";

/**
 * Dibuja el trazo de un ícono del catálogo. Presentacional y sin estado: lo usan el componente
 * de servidor `CategoryIcon` y el selector de íconos (cliente). Decorativo: el nombre accesible
 * lo da el texto que lo acompaña.
 */
export function IconGlyph({ entry, className = "size-5" }: { entry: IconEntry; className?: string }) {
	const { width, height, path } = entry.definition;
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			viewBox={`0 0 ${width} ${height}`}
			fill="currentColor"
			className={className}
			aria-hidden="true"
			focusable="false"
		>
			<path d={path} />
		</svg>
	);
}
