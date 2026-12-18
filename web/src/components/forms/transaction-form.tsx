"use client";

import type { components } from "@api-client/schema";
import Link from "next/link";
import { type ChangeEvent, useActionState, useId, useRef, useState } from "react";
import { createExpenseAction, updateExpenseAction } from "@/actions/expenses";
import { createIncomeAction, updateIncomeAction } from "@/actions/incomes";
import { BudgetConsumption } from "@/components/budget/budget-consumption";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, controlClass } from "@/components/ui/field";
import { type FormState, initialFormState } from "@/lib/api/form-state";
import type { TransactionValues } from "@/lib/api/transaction-form";
import { formatDateTime } from "@/lib/format/datetime";
import { formatMoney } from "@/lib/format/money";
import { formatMonthLabel } from "@/lib/format/month";
import { parseId } from "@/lib/format/params";
import type { FieldErrors } from "@/lib/validation/core";
import { type TransactionKind, validateTransaction } from "@/lib/validation/transaction";
import { useFocusFirstInvalid } from "./use-focus-first-invalid";

type Saved = components["schemas"]["IncomeResponse"] | components["schemas"]["ExpenseResponse"];
type NamedOption = { id: number; name: string };

const TEXT = {
	income: {
		title: "Registrar ingresos",
		editTitle: "Modificar ingreso",
		submit: "Agregar ingreso",
		pending: "Agregando…",
		saved: "Ingreso registrado",
		method: "Método de recepción",
		history: "/incomes",
	},
	expense: {
		title: "Registrar gastos",
		editTitle: "Modificar gasto",
		submit: "Agregar gasto",
		pending: "Agregando…",
		saved: "Gasto registrado",
		method: "Método de pago",
		history: "/expenses",
	},
} as const;

const SUBCATEGORY_REMOVED = "La subcategoría se quitó porque pertenece a otra categoría.";
const LOAD_FAILED = "No pudimos cargar las subcategorías. Puedes registrar sin subcategoría.";

type Props = {
	kind: TransactionKind;
	/** Solo `{ id, name }`: lo único que el formulario necesita. */
	categories: NamedOption[];
} & (
	| {
			mode?: "create";
			/** `AAAA-MM-DDTHH:mm` en America/Bogota, calculado en el servidor. */
			defaultDateTime: string;
	  }
	| {
			mode: "edit";
			/** Identificador del movimiento que se modifica. */
			transactionId: number;
			/** Valores actuales del movimiento (la fecha conserva sus segundos). */
			initial: TransactionValues;
			/** Subcategorías de la categoría actual, para no pedirlas al abrir. */
			initialSubcategories: NamedOption[];
	  }
);

/** «Registrar otro» vuelve a montar el formulario para empezar con el estado limpio. */
export function TransactionForm(props: Props) {
	const [round, setRound] = useState(0);
	return <TransactionFormBody key={round} {...props} onAnother={() => setRound((n) => n + 1)} />;
}

/** Acción de servidor según el tipo y el modo; en edición lleva ya enlazado el identificador. */
function pickAction(props: Props) {
	type Action = (
		previous: FormState<TransactionValues, Saved>,
		formData: FormData,
	) => Promise<FormState<TransactionValues, Saved>>;
	if (props.mode === "edit") {
		const bound =
			props.kind === "income"
				? updateIncomeAction.bind(null, props.transactionId)
				: updateExpenseAction.bind(null, props.transactionId);
		return bound as Action;
	}
	return (props.kind === "income" ? createIncomeAction : createExpenseAction) as Action;
}

async function loadSubcategories(categoryId: number): Promise<NamedOption[]> {
	const response = await fetch(`/api/categories/${categoryId}/subcategories`, { cache: "no-store" });
	if (!response.ok) {
		let detail = LOAD_FAILED;
		try {
			const body = (await response.json()) as { detail?: unknown };
			if (typeof body.detail === "string") detail = body.detail;
		} catch {
			// Respuesta sin JSON: se usa el mensaje genérico.
		}
		throw new Error(detail);
	}
	return (await response.json()) as NamedOption[];
}

function TransactionFormBody({ onAnother, ...props }: Props & { onAnother: () => void }) {
	const { kind, categories } = props;
	const editing = props.mode === "edit";
	const text = TEXT[kind];
	const uid = useId();
	const initialValues: TransactionValues =
		props.mode === "edit"
			? props.initial
			: {
					categoryId: "",
					subcategoryId: "",
					description: "",
					amount: "",
					method: "",
					transactionDate: props.defaultDateTime,
				};
	const [state, formAction, pending] = useActionState(
		pickAction(props),
		initialFormState<TransactionValues, Saved>(initialValues),
	);
	const [localErrors, setLocalErrors] = useState<FieldErrors>({});
	const formRef = useRef<HTMLFormElement>(null);
	useFocusFirstInvalid(formRef, localErrors, state);

	// Categoría y subcategoría son controladas: su valor depende una de otra.
	const [categoryId, setCategoryId] = useState(state.values.categoryId);
	const [subcategoryId, setSubcategoryId] = useState(state.values.subcategoryId);
	const [subcategories, setSubcategories] = useState<NamedOption[]>(
		props.mode === "edit" ? props.initialSubcategories : [],
	);
	const [loading, setLoading] = useState(false);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [removedNotice, setRemovedNotice] = useState(false);
	// Lo ya cargado por categoría, para no repetir la consulta al volver a una categoría vista.
	// En edición ya se conocen las de la categoría actual.
	const [cache] = useState(() => {
		const known = new Map<number, NamedOption[]>();
		const current = parseId(initialValues.categoryId);
		if (props.mode === "edit" && current !== null) known.set(current, props.initialSubcategories);
		return known;
	});
	const latest = useRef<number | null>(null);

	// La carga ocurre en el manejador del evento, no en un efecto (rerender-move-effect-to-event).
	function onCategoryChange(event: ChangeEvent<HTMLSelectElement>) {
		const next = event.target.value;
		setCategoryId(next);
		setRemovedNotice(subcategoryId !== "");
		setSubcategoryId("");
		setLoadError(null);

		const id = parseId(next);
		latest.current = id;
		if (id === null) {
			setSubcategories([]);
			setLoading(false);
			return;
		}
		const known = cache.get(id);
		if (known) {
			setSubcategories(known);
			setLoading(false);
			return;
		}
		setSubcategories([]);
		setLoading(true);
		loadSubcategories(id)
			.then((loaded) => {
				cache.set(id, loaded);
				if (latest.current === id) setSubcategories(loaded);
			})
			.catch((error: unknown) => {
				if (latest.current === id) setLoadError(error instanceof Error ? error.message : LOAD_FAILED);
			})
			.finally(() => {
				if (latest.current === id) setLoading(false);
			});
	}

	const hasLocalErrors = Object.keys(localErrors).length > 0;
	const errorOf = (field: string) => (hasLocalErrors ? localErrors[field] : state.fieldErrors[field]);

	const savedMonth = state.result ? state.result.transactionDate.slice(0, 7) : null;

	// Al crear, la confirmación reemplaza al formulario; al modificar se muestra encima de él.
	if (!editing && state.status === "success" && state.result && savedMonth) {
		const month = savedMonth;
		const { result } = state;
		return (
			<div className="flex w-full max-w-xl flex-col gap-5">
				<h1 className="text-2xl font-semibold">{text.title}</h1>
				<Alert variant="success" title={text.saved}>
					<p>
						{result.description} · {formatMoney(result.amount)} · {result.category.name}
						{result.subcategory ? ` / ${result.subcategory.name}` : ""}
					</p>
					<p>{formatDateTime(result.transactionDate)}</p>
				</Alert>
				{state.budget ? <BudgetConsumption budget={state.budget} /> : null}
				<div className="flex flex-wrap gap-3">
					<Button type="button" onClick={onAnother}>
						Registrar otro
					</Button>
					<Link
						href={`${text.history}?month=${month}`}
						className="inline-flex min-h-11 items-center rounded-md border border-border px-4 py-2 font-medium hover:bg-primary-surface"
					>
						Ver el historial de {formatMonthLabel(month)}
					</Link>
				</div>
			</div>
		);
	}

	return (
		<form
			ref={formRef}
			action={formAction}
			noValidate
			onSubmit={(event) => {
				const data = new FormData(event.currentTarget);
				const field = (name: string) => String(data.get(name) ?? "");
				const { errors } = validateTransaction(kind, {
					categoryId: field("categoryId"),
					subcategoryId: field("subcategoryId"),
					description: field("description"),
					amount: field("amount"),
					method: field("method"),
					transactionDate: field("transactionDate"),
				});
				setLocalErrors(errors);
				if (Object.keys(errors).length > 0) event.preventDefault();
			}}
			className="flex w-full max-w-xl flex-col gap-5"
		>
			{editing ? (
				<Link href={text.history} className="w-fit text-sm font-medium text-primary underline">
					← Volver al historial
				</Link>
			) : null}
			<h1 className="text-2xl font-semibold">{editing ? text.editTitle : text.title}</h1>

			{editing && state.status === "success" && state.result && savedMonth ? (
				<div className="flex flex-col gap-3">
					<Alert variant="success" title="Cambios guardados">
						<p>
							El historial de {formatMonthLabel(savedMonth)} ya muestra el cambio.{" "}
							<Link href={`${text.history}?month=${savedMonth}`} className="font-medium underline">
								Ver el historial de {formatMonthLabel(savedMonth)}
							</Link>
						</p>
					</Alert>
					{state.budget ? <BudgetConsumption budget={state.budget} /> : null}
				</div>
			) : null}

			{state.formError ? <Alert variant="error">{state.formError}</Alert> : null}

			<Field id={`${uid}-categoryId`} label="Categoría" error={errorOf("categoryId")} required>
				{(control) => (
					<select
						{...control}
						name="categoryId"
						value={categoryId}
						onChange={onCategoryChange}
						className={controlClass}
					>
						<option value="">Elige una categoría</option>
						{categories.map((category) => (
							<option key={category.id} value={category.id}>
								{category.name}
							</option>
						))}
					</select>
				)}
			</Field>

			<Field
				id={`${uid}-subcategoryId`}
				label="Subcategoría"
				error={errorOf("subcategoryId")}
				hint={loading ? "Cargando subcategorías…" : (loadError ?? undefined)}
			>
				{(control) => (
					<select
						{...control}
						name="subcategoryId"
						value={subcategoryId}
						onChange={(event) => {
							setSubcategoryId(event.target.value);
							setRemovedNotice(false);
						}}
						disabled={categoryId === ""}
						className={controlClass}
					>
						<option value="">Sin subcategoría</option>
						{subcategories.map((subcategory) => (
							<option key={subcategory.id} value={subcategory.id}>
								{subcategory.name}
							</option>
						))}
					</select>
				)}
			</Field>
			{removedNotice ? (
				<p role="status" className="-mt-3 text-sm text-text-muted">
					{SUBCATEGORY_REMOVED}
				</p>
			) : null}

			<Field id={`${uid}-description`} label="Descripción" error={errorOf("description")} required>
				{(control) => (
					<input
						{...control}
						name="description"
						type="text"
						defaultValue={state.values.description}
						className={controlClass}
					/>
				)}
			</Field>

			<Field
				id={`${uid}-amount`}
				label="Valor"
				hint="Usa punto o coma para los decimales, sin separador de miles."
				error={errorOf("amount")}
				required
			>
				{(control) => (
					<input
						{...control}
						name="amount"
						type="text"
						inputMode="decimal"
						defaultValue={state.values.amount}
						className={controlClass}
					/>
				)}
			</Field>

			<Field id={`${uid}-transactionDate`} label="Fecha y hora" error={errorOf("transactionDate")} required>
				{(control) => (
					<input
						{...control}
						name="transactionDate"
						type="datetime-local"
						defaultValue={state.values.transactionDate}
						className={controlClass}
					/>
				)}
			</Field>

			<Field id={`${uid}-method`} label={text.method} error={errorOf("method")} required>
				{(control) => (
					<>
						<input
							{...control}
							name="method"
							type="text"
							list={`${uid}-methods`}
							defaultValue={state.values.method}
							className={controlClass}
						/>
						<datalist id={`${uid}-methods`}>
							<option value="Efectivo" />
							<option value="Transferencia" />
						</datalist>
					</>
				)}
			</Field>

			<Button type="submit" pending={pending} pendingLabel={editing ? "Guardando…" : text.pending}>
				{editing ? "Guardar cambios" : text.submit}
			</Button>
		</form>
	);
}
