export interface BudgetState {
  used: number;
  limit: number;
}

export function canSpend(budget: BudgetState, amount = 1): boolean {
  return budget.used + amount <= budget.limit;
}

export function spend(budget: BudgetState, amount = 1): BudgetState {
  if (!canSpend(budget, amount)) return budget;
  return { ...budget, used: budget.used + amount };
}
