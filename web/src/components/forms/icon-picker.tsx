"use client";

import { type KeyboardEvent, useId, useRef, useState } from "react";
import { IconGlyph } from "@/components/ui/icon-glyph";
import { controlClass } from "@/components/ui/field";
import { InlineError } from "@/components/ui/inline-error";
import { type IconEntry, iconCatalog } from "@/lib/icons/catalog";

type Option = { id: string; label: string; entry: IconEntry | null };

const NONE: Option = { id: "", label: "Sin logo", entry: null };

/** Minúsculas y sin tildes, para que "cafe" encuentre "Café". */
const normalize = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

const allOptions: Option[] = iconCatalog.map((entry) => ({ id: entry.id, label: entry.label, entry }));

/**
 * Selector de logo: una rejilla de botones con rol `radio` (un `radiogroup`) que se recorre con
 * las flechas, con búsqueda por nombre. Guarda el id elegido en un campo oculto; `optional`
 * añade la opción "Sin logo" (valor vacío).
 */
export function IconPicker({
	name,
	label,
	defaultValue,
	optional = false,
	error,
}: {
	name: string;
	label: string;
	defaultValue: string;
	optional?: boolean;
	error?: string | null;
}) {
	const uid = useId();
	const [value, setValue] = useState(defaultValue);
	const [query, setQuery] = useState("");
	const buttons = useRef(new Map<string, HTMLButtonElement>());

	const needle = normalize(query.trim());
	const matches = allOptions.filter((option) => normalize(option.label).includes(needle));
	const options = optional && needle === "" ? [NONE, ...matches] : matches;

	// Un solo radio entra en el orden de tabulación: el elegido o, si no hay, el primero.
	const tabStop = options.some((option) => option.id === value && (optional || option.id !== ""))
		? value
		: (options[0]?.id ?? "");

	const errorId = error ? `${uid}-error` : undefined;

	function select(option: Option) {
		setValue(option.id);
		buttons.current.get(option.id)?.focus();
	}

	function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
		const last = options.length - 1;
		const target =
			event.key === "ArrowRight" || event.key === "ArrowDown"
				? Math.min(index + 1, last)
				: event.key === "ArrowLeft" || event.key === "ArrowUp"
					? Math.max(index - 1, 0)
					: event.key === "Home"
						? 0
						: event.key === "End"
							? last
							: null;
		if (target === null) return;
		event.preventDefault();
		select(options[target]);
	}

	return (
		<div className="flex flex-col gap-2">
			<input type="hidden" name={name} value={value} />
			<input
				type="search"
				aria-label="Buscar logo"
				placeholder="Buscar logo…"
				value={query}
				onChange={(event) => setQuery(event.target.value)}
				className={controlClass}
			/>
			<div
				role="radiogroup"
				aria-label={label}
				aria-invalid={error ? true : undefined}
				aria-describedby={errorId}
				tabIndex={-1}
				className="grid max-h-56 grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2 overflow-y-auto rounded-md border border-border bg-surface p-2"
			>
				{options.length === 0 ? <p className="col-span-full text-sm text-text-muted">No hay logos con ese nombre.</p> : null}
				{options.map((option, index) => {
					const checked = option.id === value && (optional || option.id !== "");
					return (
						<button
							key={option.id || "none"}
							ref={(node) => {
								if (node) buttons.current.set(option.id, node);
								else buttons.current.delete(option.id);
							}}
							type="button"
							role="radio"
							aria-checked={checked}
							aria-label={option.label}
							tabIndex={option.id === tabStop ? 0 : -1}
							onClick={() => setValue(option.id)}
							onKeyDown={(event) => onKeyDown(event, index)}
							className={`flex min-h-11 flex-col items-center justify-center gap-1 rounded-md border p-2 text-xs ${checked ? "border-primary bg-primary-surface font-semibold" : "border-border bg-surface"}`}
						>
							{option.entry ? <IconGlyph entry={option.entry} /> : <span aria-hidden="true">∅</span>}
							<span aria-hidden="true">{option.label}</span>
						</button>
					);
				})}
			</div>
			{error ? (
				<InlineError id={errorId}>{error}</InlineError>
			) : null}
		</div>
	);
}
