import React from "react";
import { ROUTES } from "@/constants";
import {
  ExpensesPage,
  CreateExpensePage,
  EditExpensePage,
  ExpenseDetailsPage,
  ExpenseCategoriesPage,
  ExpenseLedgerPage,
} from "../pages";

// Static routes (/create, /categories, /ledger) MUST precede /:expenseId
const expenseRoutes = [
  {
    path: ROUTES.EXPENSES,
    element: <ExpensesPage />,
  },
  {
    path: ROUTES.EXPENSE_CREATE,
    element: <CreateExpensePage />,
  },
  {
    path: ROUTES.EXPENSE_CATEGORIES,
    element: <ExpenseCategoriesPage />,
  },
  {
    path: ROUTES.EXPENSE_LEDGER,
    element: <ExpenseLedgerPage />,
  },
  {
    path: ROUTES.EXPENSE_DETAILS(),
    element: <ExpenseDetailsPage />,
  },
  {
    path: ROUTES.EXPENSE_EDIT(),
    element: <EditExpensePage />,
  },
];

export default expenseRoutes;
