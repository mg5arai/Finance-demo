"use client";

import { CATEGORIES, getCategoryById } from "../lib/categories";
import type { CategoryId, Expense } from "../types/expense";
import { currencyFormatter } from "./SummaryCards";

type CategoryChartProps = {
  expenses: Expense[];
};

type CategoryTotal = {
  categoryId: CategoryId;
  total: number;
  percentage: number;
};

function buildCategoryTotals(expenses: Expense[]): CategoryTotal[] {
  const totals = new Map<CategoryId, number>();

  for (const expense of expenses) {
    totals.set(expense.category, (totals.get(expense.category) ?? 0) + expense.amount);
  }

  const grandTotal = expenses.reduce((sum, e) => sum + e.amount, 0);
  if (grandTotal === 0) return [];

  return CATEGORIES.filter((cat) => totals.has(cat.id)).map((cat) => {
    const total = totals.get(cat.id) ?? 0;
    return {
      categoryId: cat.id,
      total,
      percentage: (total / grandTotal) * 100,
    };
  });
}

function buildConicGradient(totals: CategoryTotal[]): string {
  let current = 0;
  const stops: string[] = [];

  for (const item of totals) {
    const cat = getCategoryById(item.categoryId);
    const start = current;
    const end = current + item.percentage;
    stops.push(`${cat.color} ${start}% ${end}%`);
    current = end;
  }

  return `conic-gradient(${stops.join(", ")})`;
}

export function CategoryChart({ expenses }: CategoryChartProps) {
  const totals = buildCategoryTotals(expenses);

  if (totals.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
        <h2 className="mb-2 text-lg font-semibold">Gastos por categoría</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Agrega gastos para ver el gráfico.
        </p>
      </div>
    );
  }

  const gradient = buildConicGradient(totals);

  return (
    <div className="w-full min-w-0 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
      <h2 className="mb-4 text-lg font-semibold">Gastos por categoría</h2>
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
        <div
          className="relative h-36 w-36 shrink-0 rounded-full sm:h-40 sm:w-40"
          style={{ background: gradient }}
        >
          <div className="absolute inset-4 rounded-full bg-white dark:bg-zinc-950" />
        </div>
        <ul className="flex w-full min-w-0 flex-1 flex-col gap-2">
          {totals.map((item) => {
            const cat = getCategoryById(item.categoryId);
            return (
              <li
                key={item.categoryId}
                className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-1 text-sm sm:gap-x-3"
              >
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: cat.color }}
                />
                <span className="min-w-0 truncate">
                  {cat.label}{" "}
                  <span className="text-zinc-400">({item.percentage.toFixed(0)}%)</span>
                </span>
                <span className="shrink-0 font-medium">
                  {currencyFormatter.format(item.total)}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
