"use client";

import { getCategoryById } from "../lib/categories";
import type { Expense } from "../types/expense";
import { currencyFormatter } from "./SummaryCards";

type ExpenseListProps = {
  expenses: Expense[];
  onDelete: (id: string) => void;
};

function formatDate(dateStr: string): string {
  const [year, month, day] = dateStr.split("-");
  return `${day}/${month}/${year}`;
}

export function ExpenseList({ expenses, onDelete }: ExpenseListProps) {
  const sorted = [...expenses].sort((a, b) => b.date.localeCompare(a.date));

  if (sorted.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
        <h2 className="mb-2 text-lg font-semibold">Gastos</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          No hay gastos registrados. Agrega uno arriba.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <h2 className="border-b border-zinc-200 px-5 py-4 text-lg font-semibold dark:border-zinc-800">
        Gastos
      </h2>
      <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
        {sorted.map((expense) => {
          const cat = getCategoryById(expense.category);
          return (
            <li
              key={expense.id}
              className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block rounded-full px-2 py-0.5 text-xs font-medium text-white"
                    style={{ backgroundColor: cat.color }}
                  >
                    {cat.label}
                  </span>
                  <span className="text-sm text-zinc-500 dark:text-zinc-400">
                    {formatDate(expense.date)}
                  </span>
                </div>
                <span className="text-sm">
                  {expense.description || "Sin descripción"}
                </span>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-semibold">
                  {currencyFormatter.format(expense.amount)}
                </span>
                <button
                  type="button"
                  onClick={() => onDelete(expense.id)}
                  className="rounded-lg border border-zinc-200 px-3 py-1 text-sm text-red-600 transition-colors hover:bg-red-50 dark:border-zinc-700 dark:hover:bg-red-950"
                >
                  Eliminar
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
