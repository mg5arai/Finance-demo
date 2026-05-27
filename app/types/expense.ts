export type CategoryId =
  | "comida"
  | "transporte"
  | "entretenimiento"
  | "servicios"
  | "otros";

export type Expense = {
  id: string;
  amount: number;
  description: string;
  category: CategoryId;
  date: string;
};
