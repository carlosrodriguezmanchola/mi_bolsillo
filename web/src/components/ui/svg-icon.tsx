/** Forma de una definición de ícono de Font Awesome: [ancho, alto, _, _, trazo]. */
export type IconDefinition = {
	icon: readonly [number, number, unknown, unknown, string | readonly string[]];
};

/**
 * Dibuja un ícono como SVG en línea desde el servidor: no necesita JavaScript de cliente.
 * Decorativo por defecto; con `title` queda anunciado a los lectores de pantalla.
 */
export function SvgIcon({
	icon,
	title,
	className = "size-4",
}: {
	icon: IconDefinition;
	title?: string;
	className?: string;
}) {
	const [width, height, , , path] = icon.icon;
	const paths = typeof path === "string" ? [path] : path;
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			viewBox={`0 0 ${width} ${height}`}
			fill="currentColor"
			className={className}
			role={title ? "img" : undefined}
			aria-label={title}
			aria-hidden={title ? undefined : true}
			focusable="false"
		>
			{paths.map((d) => (
				<path key={d} d={d} />
			))}
		</svg>
	);
}
