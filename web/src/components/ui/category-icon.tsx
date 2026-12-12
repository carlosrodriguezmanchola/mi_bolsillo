import { getIcon } from "@/lib/icons/catalog";
import { IconGlyph } from "./icon-glyph";

/**
 * Logo de una categoría o subcategoría. Componente de servidor: se dibuja como SVG en línea,
 * sin JavaScript de cliente. Un id que no está en el catálogo (o `null`) muestra el ícono de
 * reemplazo sin alterar el valor guardado.
 */
export function CategoryIcon({ id, className }: { id: string | null | undefined; className?: string }) {
	return <IconGlyph entry={getIcon(id)} className={className} />;
}
