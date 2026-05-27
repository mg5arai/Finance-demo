import type { CategoryId } from "../types/expense";

export type ReceiptItem = {
  name: string;
  quantity: number;
  unitPrice: number | null;
  total: number;
};

export type ParsedReceipt = {
  amount: number;
  description: string;
  category: CategoryId;
  date: string;
  items: ReceiptItem[];
};

export type SplitMode = "full" | "equal" | "items";

const VALID_CATEGORIES: CategoryId[] = [
  "comida",
  "transporte",
  "entretenimiento",
  "servicios",
  "otros",
];

export function isValidCategory(value: string): value is CategoryId {
  return VALID_CATEGORIES.includes(value as CategoryId);
}

function parseItem(value: unknown): ReceiptItem | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const name = typeof record.name === "string" ? record.name.trim() : "";
  const total = Number(record.total);
  const quantity = Number(record.quantity ?? 1);
  const unitPriceRaw = record.unitPrice;
  const unitPrice =
    unitPriceRaw === null || unitPriceRaw === undefined
      ? null
      : Number(unitPriceRaw);

  if (!name || isNaN(total) || total <= 0) return null;
  if (isNaN(quantity) || quantity <= 0) return null;

  return {
    name,
    quantity,
    unitPrice: unitPrice !== null && !isNaN(unitPrice) ? unitPrice : null,
    total,
  };
}

export function parseReceiptResponse(data: unknown): ParsedReceipt | null {
  if (!data || typeof data !== "object") return null;

  const record = data as Record<string, unknown>;
  const amount = Number(record.amount);
  const description =
    typeof record.description === "string" ? record.description.trim() : "";
  const category = record.category;
  const date = typeof record.date === "string" ? record.date : "";

  if (!amount || isNaN(amount) || amount <= 0) return null;
  if (!description) return null;
  if (typeof category !== "string" || !isValidCategory(category)) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;

  const rawItems = Array.isArray(record.items) ? record.items : [];
  const items = rawItems
    .map(parseItem)
    .filter((item): item is ReceiptItem => item !== null);

  return { amount, description, category, date, items };
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function calculatePersonalAmount(
  total: number,
  items: ReceiptItem[],
  mode: SplitMode,
  peopleCount: number,
  selectedIndices: number[],
): number {
  if (mode === "full") return roundMoney(total);
  if (mode === "equal") {
    return roundMoney(total / Math.max(peopleCount, 1));
  }

  if (selectedIndices.length === 0) return 0;

  const selectedTotal = selectedIndices.reduce(
    (sum, index) => sum + (items[index]?.total ?? 0),
    0,
  );
  const itemsSum = items.reduce((sum, item) => sum + item.total, 0);
  const difference = total - itemsSum;

  if (difference > 0 && itemsSum > 0) {
    const proportion = selectedTotal / itemsSum;
    return roundMoney(selectedTotal + difference * proportion);
  }

  return roundMoney(selectedTotal);
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(amount);
}
