"use client";

import { useEffect, useState } from "react";
import { getExpenses, saveExpenses } from "../lib/storage";
import type { Expense } from "../types/expense";
import { CategoryChart } from "./CategoryChart";
import { ExpenseForm } from "./ExpenseForm";
import { ExpenseList } from "./ExpenseList";
import { ReceiptScanner } from "./ReceiptScanner";
import { StatementImporter } from "./StatementImporter";
import { SummaryCards } from "./SummaryCards";

export function Dashboard() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setExpenses(getExpenses());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) {
      saveExpenses(expenses);
    }
  }, [expenses, loaded]);

  function handleAdd(data: Omit<Expense, "id">) {
    const expense: Expense = {
      ...data,
      id: crypto.randomUUID(),
    };
    setExpenses((prev) => [expense, ...prev]);
  }

  function handleAddMany(items: Omit<Expense, "id">[]) {
    const newExpenses = items.map((data) => ({
      ...data,
      id: crypto.randomUUID(),
    }));
    setExpenses((prev) => [...newExpenses, ...prev]);
  }

  function handleDelete(id: string) {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
  }

  if (!loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-zinc-500">Cargando...</p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Mis Finanzas</h1>
        <p className="mt-1 text-zinc-500 dark:text-zinc-400">
          Registra y visualiza tus gastos personales
        </p>
      </header>

      <div className="flex flex-col gap-6">
        <SummaryCards expenses={expenses} />
        <ReceiptScanner onAdd={handleAdd} />
        <StatementImporter onAddMany={handleAddMany} />
        <ExpenseForm onAdd={handleAdd} />
        <CategoryChart expenses={expenses} />
        <ExpenseList expenses={expenses} onDelete={handleDelete} />
      </div>
    </div>
  );
}
