import { Navigate } from "react-router-dom";
import { ROUTES } from "@/constants";
import {
  ExpensesPage,
  EditExpensePage,
  ExpenseDetailsPage,
  ExpenseCategoriesPage,
} from "../pages";

// Static routes (/create, /categories) MUST precede /:expenseId
const expenseRoutes = [
  {
    path: ROUTES.EXPENSES,
    element: <ExpensesPage />,
  },
  {
    path: ROUTES.EXPENSE_CREATE,
    element: <Navigate to={`${ROUTES.EXPENSES}?record=1`} replace />,
  },
  {
    path: ROUTES.EXPENSE_CATEGORIES,
    element: <ExpenseCategoriesPage />,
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
