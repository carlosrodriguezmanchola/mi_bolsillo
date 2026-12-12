import "server-only";
import { connection } from "next/server";

// Creado una vez: America/Bogota es UTC−5 y no tiene horario de verano.
const formatter = new Intl.DateTimeFormat("en-US", {
	timeZone: "America/Bogota",
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
});

export interface BogotaNow {
	/** `AAAA-MM-DDTHH:mm`, sin zona horaria. */
	dateTime: string;
	/** `AAAA-MM`. */
	month: string;
}

/** Fecha y hora de America/Bogota para un instante dado (función pura). */
export function formatBogota(date: Date): BogotaNow {
	const parts: Record<string, string> = {};
	for (const part of formatter.formatToParts(date)) parts[part.type] = part.value;
	const month = `${parts.year}-${parts.month}`;
	return { dateTime: `${month}-${parts.day}T${parts.hour}:${parts.minute}`, month };
}

/** Ahora en Bogotá. Con Cache Components, leer la hora exige `connection()` antes. */
export async function getNowInBogota(): Promise<BogotaNow> {
	await connection();
	return formatBogota(new Date());
}
