import { ROUTES } from "@/constants";
import { SalariesPage } from "../pages";
import SalaryDetailsRedirect from "../pages/SalaryDetailsRedirect";

const salaryRoutes = [
  {
    path: ROUTES.SALARIES,
    element: <SalariesPage />,
  },
  {
    path: ROUTES.SALARY_DETAILS(":salaryId"),
    element: <SalaryDetailsRedirect />,
  },
];

export default salaryRoutes;
