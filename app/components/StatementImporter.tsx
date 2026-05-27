"use client";

import { useMemo, useRef, useState } from "react";
import { CATEGORIES, getCategoryById } from "../lib/categories";
import { formatCurrency } from "../lib/receipt";
import type { ParsedStatement, StatementTransaction } from "../lib/statement";
import type { CategoryId, Expense } from "../types/expense";

type StatementImporterProps = {
  onAddMany: (expenses: Omit<Expense, "id">[]) => void;
};

type ImportState = "idle" | "scanning" | "preview" | "error";

type EditableTransaction = StatementTransaction & { selected: boolean };

export function StatementImporter({ onAddMany }: StatementImporterProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<ImportState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [statement, setStatement] = useState<ParsedStatement | null>(null);
  const [transactions, setTransactions] = useState<EditableTransaction[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);

  const selectedCount = useMemo(
    () => transactions.filter((tx) => tx.selected).length,
    [transactions],
  );

  const selectedTotal = useMemo(
    () =>
      transactions
        .filter((tx) => tx.selected)
        .reduce((sum, tx) => sum + tx.amount, 0),
    [transactions],
  );

  function reset() {
    setState("idle");
    setError(null);
    setStatement(null);
    setTransactions([]);
    setFileName(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setState("scanning");
    setFileName(file.name);

    const formData = new FormData();
    formData.append("statement", file);

    try {
      const res = await fetch("/api/statement", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as ParsedStatement | { error: string };

      if (!res.ok) {
        const message =
          "error" in data
            ? data.error
            : "No se pudo analizar el estado de cuenta";
        setError(message);
        setState("error");
        return;
      }

      const parsed = data as ParsedStatement;
      setStatement(parsed);
      setTransactions(
        parsed.transactions.map((tx) => ({ ...tx, selected: true })),
      );
      setState("preview");
    } catch {
      setError("Error de conexión al analizar el PDF");
      setState("error");
    }
  }

  function handleImport() {
    const toImport = transactions
      .filter((tx) => tx.selected)
      .map(({ date, description, amount, category }) => ({
        date,
        description,
        amount,
        category,
      }));

    if (toImport.length === 0) return;
    onAddMany(toImport);
    reset();
  }

  function toggleAll(selected: boolean) {
    setTransactions((prev) => prev.map((tx) => ({ ...tx, selected })));
  }

  function toggleOne(index: number) {
    setTransactions((prev) =>
      prev.map((tx, i) =>
        i === index ? { ...tx, selected: !tx.selected } : tx,
      ),
    );
  }

  function updateTransaction(
    index: number,
    field: keyof StatementTransaction,
    value: string,
  ) {
    setTransactions((prev) =>
      prev.map((tx, i) => {
        if (i !== index) return tx;
        if (field === "amount") {
          const parsed = parseFloat(value);
          return {
            ...tx,
            amount: isNaN(parsed) ? tx.amount : parsed,
          };
        }
        if (field === "category") {
          return { ...tx, category: value as CategoryId };
        }
        return { ...tx, [field]: value };
      }),
    );
  }

  const periodLabel =
    statement?.periodStart && statement?.periodEnd
      ? `${statement.periodStart} — ${statement.periodEnd}`
      : statement?.periodStart || statement?.periodEnd || null;

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Estado de cuenta (PDF)</h2>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
            Sube tu estado de cuenta y Gemini extraerá los gastos automáticamente
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
          <PdfIcon />
          PDF · Gemini
        </span>
      </div>

      {state === "idle" || state === "error" ? (
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-zinc-200 px-6 py-10 transition-colors hover:border-blue-400 hover:bg-blue-50/50 dark:border-zinc-700 dark:hover:border-blue-600 dark:hover:bg-blue-950/20">
          <PdfIcon large />
          <span className="mt-3 text-sm font-medium">
            Haz clic para subir un estado de cuenta en PDF
          </span>
          <span className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Máx. 20 MB · tarjeta de crédito o cuenta de débito
          </span>
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>
      ) : null}

      {state === "scanning" ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-zinc-200 py-12 dark:border-zinc-700">
          <PdfIcon large />
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Analizando {fileName ?? "PDF"} con Gemini...
          </p>
        </div>
      ) : null}

      {state === "preview" && statement ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg bg-zinc-50 px-4 py-3 dark:bg-zinc-900">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                {statement.bankName}
              </p>
              {periodLabel ? (
                <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-300">
                  Periodo: {periodLabel}
                </p>
              ) : null}
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                {fileName}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {transactions.length} transacciones detectadas
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => toggleAll(true)}
                className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
              >
                Seleccionar todo
              </button>
              <button
                type="button"
                onClick={() => toggleAll(false)}
                className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
              >
                Deseleccionar todo
              </button>
            </div>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {selectedCount} seleccionada{selectedCount === 1 ? "" : "s"}
            </p>
          </div>

          <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-xs font-medium uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                  <th className="w-10 px-3 py-2.5" />
                  <th className="px-3 py-2.5">Fecha</th>
                  <th className="px-3 py-2.5">Descripción</th>
                  <th className="px-3 py-2.5">Categoría</th>
                  <th className="px-3 py-2.5 text-right">Monto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {transactions.map((tx, index) => (
                  <tr
                    key={`${tx.date}-${tx.description}-${index}`}
                    className={
                      tx.selected
                        ? "bg-white dark:bg-zinc-950"
                        : "bg-zinc-50/80 opacity-60 dark:bg-zinc-900/50"
                    }
                  >
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        checked={tx.selected}
                        onChange={() => toggleOne(index)}
                        className="h-4 w-4 rounded border-zinc-300 accent-blue-600"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="date"
                        value={tx.date}
                        onChange={(e) =>
                          updateTransaction(index, "date", e.target.value)
                        }
                        className="w-full min-w-[7rem] rounded border border-transparent bg-transparent px-1 py-0.5 text-sm hover:border-zinc-200 focus:border-zinc-300 dark:hover:border-zinc-700 dark:focus:border-zinc-600"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={tx.description}
                        onChange={(e) =>
                          updateTransaction(
                            index,
                            "description",
                            e.target.value,
                          )
                        }
                        className="w-full min-w-[10rem] rounded border border-transparent bg-transparent px-1 py-0.5 text-sm hover:border-zinc-200 focus:border-zinc-300 dark:hover:border-zinc-700 dark:focus:border-zinc-600"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <select
                        value={tx.category}
                        onChange={(e) =>
                          updateTransaction(index, "category", e.target.value)
                        }
                        className="w-full min-w-[8rem] rounded border border-transparent bg-transparent px-1 py-0.5 text-sm hover:border-zinc-200 focus:border-zinc-300 dark:hover:border-zinc-700 dark:focus:border-zinc-600"
                      >
                        {CATEGORIES.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.label}
                          </option>
                        ))}
                      </select>
                      <span
                        className="mt-1 inline-block h-1.5 w-8 rounded-full"
                        style={{
                          backgroundColor: getCategoryById(tx.category).color,
                        }}
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={tx.amount}
                        onChange={(e) =>
                          updateTransaction(index, "amount", e.target.value)
                        }
                        className="w-24 rounded border border-transparent bg-transparent px-1 py-0.5 text-right text-sm tabular-nums hover:border-zinc-200 focus:border-zinc-300 dark:hover:border-zinc-700 dark:focus:border-zinc-600"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Total a importar ({selectedCount})
              </p>
              <p className="text-xl font-bold tabular-nums text-blue-700 dark:text-blue-300">
                {formatCurrency(selectedTotal)}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleImport}
                disabled={selectedCount === 0}
                className="rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Importar {selectedCount} gasto{selectedCount === 1 ? "" : "s"}
              </button>
              <button
                type="button"
                onClick={reset}
                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {error ? (
        <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>
      ) : null}
    </section>
  );
}

function PdfIcon({ large }: { large?: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className={large ? "h-10 w-10 text-blue-500" : "h-3.5 w-3.5"}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125V5.625a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z"
      />
    </svg>
  );
}
