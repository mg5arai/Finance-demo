import type { CategoryId } from "../types/expense";

export type Category = {
  id: CategoryId;
  label: string;
  color: string;
};

export const CATEGORIES: Category[] = [
  { id: "comida", label: "Comida", color: "#22c55e" },
  { id: "transporte", label: "Transporte", color: "#3b82f6" },
  { id: "entretenimiento", label: "Entretenimiento", color: "#a855f7" },
  { id: "servicios", label: "Servicios", color: "#f97316" },
  { id: "otros", label: "Otros", color: "#71717a" },
];

export function getCategoryById(id: CategoryId): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}
