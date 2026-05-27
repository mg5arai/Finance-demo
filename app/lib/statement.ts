import type { CategoryId } from "../types/expense";
import { isValidCategory } from "./receipt";

export type StatementTransaction = {
  date: string;
  description: string;
  amount: number;
  category: CategoryId;
};

export type ParsedStatement = {
  bankName: string;
  periodStart: string;
  periodEnd: string;
  transactions: StatementTransaction[];
};

function parseTransaction(value: unknown): StatementTransaction | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const date = typeof record.date === "string" ? record.date : "";
  const description =
    typeof record.description === "string" ? record.description.trim() : "";
  const amount = Number(record.amount);
  const category = record.category;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (!description) return null;
  if (!amount || isNaN(amount) || amount <= 0) return null;
  if (typeof category !== "string" || !isValidCategory(category)) return null;

  return { date, description, amount, category };
}

export function parseStatementResponse(data: unknown): ParsedStatement | null {
  if (!data || typeof data !== "object") return null;

  const record = data as Record<string, unknown>;
  const bankName =
    typeof record.bankName === "string" ? record.bankName.trim() : "Banco";
  const periodStart =
    typeof record.periodStart === "string" ? record.periodStart : "";
  const periodEnd =
    typeof record.periodEnd === "string" ? record.periodEnd : "";

  const rawTransactions = Array.isArray(record.transactions)
    ? record.transactions
    : [];
  const transactions = rawTransactions
    .map(parseTransaction)
    .filter((tx): tx is StatementTransaction => tx !== null);

  if (transactions.length === 0) return null;

  return {
    bankName,
    periodStart: /^\d{4}-\d{2}-\d{2}$/.test(periodStart) ? periodStart : "",
    periodEnd: /^\d{4}-\d{2}-\d{2}$/.test(periodEnd) ? periodEnd : "",
    transactions,
  };
}
