import type { Expense } from "../types/expense";

const currencyFormatter = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
});

type SummaryCardsProps = {
  expenses: Expense[];
};

export function SummaryCards({ expenses }: SummaryCardsProps) {
  const total = expenses.reduce((sum, e) => sum + e.amount, 0);
  const count = expenses.length;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Total gastado</p>
        <p className="mt-1 text-2xl font-semibold">{currencyFormatter.format(total)}</p>
      </div>
      <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Cantidad de gastos</p>
        <p className="mt-1 text-2xl font-semibold">{count}</p>
      </div>
    </div>
  );
}

export { currencyFormatter };
