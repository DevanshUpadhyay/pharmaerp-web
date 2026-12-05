import { useMemo } from "react";
import { NavLink } from "react-router-dom";
import {
  FiHome,
  FiFileText,
  FiShoppingCart,
  FiBarChart2,
  FiMoreHorizontal,
  FiMapPin,
  FiClock,
  FiBriefcase,
  FiCreditCard,
} from "react-icons/fi";
import { ROUTES } from "@/constants";
import { useSetupStatus } from "@/features/setup/hooks/useSetupStatus";
import { useNavigationPipeline } from "@/contexts/NavigationPipelineContext";
import { usePermission } from "@/hooks";

const AppMobileBottomNav = () => {
  const { isSetupComplete, companyCompleted, branchCompleted } = useSetupStatus();
  const { isStoreLevel } = useNavigationPipeline();
  const { can, canAny, canWorkLevel, isOwner, isLoaded } = usePermission();

  const setupNavItems = useMemo(() => {
    const items = [
      { label: "Setup", path: ROUTES.SETUP_CENTER, icon: <FiHome />, end: true },
      {
        label: "Companies",
        path: companyCompleted ? ROUTES.COMPANIES : ROUTES.CREATE_COMPANY,
        icon: <FiBriefcase />,
        permission: "company:view",
      },
      {
        label: "Stores",
        path: branchCompleted ? ROUTES.BRANCHES : ROUTES.CREATE_BRANCH,
        icon: <FiMapPin />,
        permission: "branch:view",
      },
      { label: "Settings", path: ROUTES.SETTINGS, icon: <FiMoreHorizontal /> },
    ];
    if (!isLoaded || isOwner) return items;
    return items.filter((item) => !item.permission || can(item.permission));
  }, [companyCompleted, branchCompleted, isLoaded, isOwner, can]);

  const contextNavItems = useMemo(() => {
    const items = isStoreLevel
      ? [
          {
            label: "Store",
            path: ROUTES.STORE_DASHBOARD,
            icon: <FiHome />,
            end: true,
            level: "store",
          },
          {
            label: "POS",
            path: ROUTES.SALES,
            icon: <FiShoppingCart />,
            permissions: ["pos:view", "sale:create", "bill:create"],
            level: "store",
          },
          {
            label: "Invoices",
            path: ROUTES.BILLING,
            icon: <FiFileText />,
            permissions: ["bill:view", "sale:view"],
            level: "store",
          },
          {
            label: "Shifts",
            path: ROUTES.SHIFTS,
            icon: <FiClock />,
            permission: "shift:view",
            level: "store",
          },
          { label: "Settings", path: ROUTES.SETTINGS, icon: <FiMoreHorizontal /> },
        ]
      : [
          {
            label: "Business",
            path: ROUTES.BUSINESS_DASHBOARD,
            icon: <FiHome />,
            end: true,
            level: "business",
          },
          {
            label: "Stores",
            path: ROUTES.BRANCHES,
            icon: <FiMapPin />,
            permission: "branch:view",
            level: "business",
          },
          {
            label: "Finance",
            path: ROUTES.FINANCE,
            icon: <FiCreditCard />,
            permissions: ["account:view", "ledger:view", "bank-account:view"],
            level: "business",
          },
          {
            label: "Reports",
            path: ROUTES.REPORTS,
            icon: <FiBarChart2 />,
            permission: "report:view",
            level: "business",
          },
          { label: "Settings", path: ROUTES.SETTINGS, icon: <FiMoreHorizontal /> },
        ];

    if (!isLoaded || isOwner) return items;

    return items.filter((item) => {
      if (item.level && !canWorkLevel(item.level)) return false;
      if (item.permissions?.length && !canAny(item.permissions)) return false;
      if (item.permission && !can(item.permission)) return false;
      return true;
    });
  }, [isStoreLevel, isLoaded, isOwner, canWorkLevel, can, canAny]);

  const navItems = isSetupComplete ? contextNavItems : setupNavItems;
  const gridColsClass =
    navItems.length <= 2
      ? "grid-cols-2"
      : navItems.length === 3
        ? "grid-cols-3"
        : navItems.length === 4
          ? "grid-cols-4"
          : "grid-cols-5";

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-surface/95 px-2 pb-[env(safe-area-inset-bottom)] shadow-lg backdrop-blur-md">
      <div className={`mx-auto grid h-[64px] max-w-md items-center ${gridColsClass}`}>
        {navItems.map((item) => (
          <NavLink
            key={item.label}
            to={item.path}
            end={item.end}
            className={({ isActive }) =>
              [
                "flex h-full flex-col items-center justify-center gap-1 rounded-xl px-1 text-[11px] font-semibold transition",
                isActive
                  ? "text-primary font-bold"
                  : "text-text-muted hover:text-primary",
              ].join(" ")
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={[
                    "flex h-8 w-8 items-center justify-center rounded-xl text-[20px] transition",
                    isActive ? "bg-primary-soft text-primary" : "",
                  ].join(" ")}
                >
                  {item.icon}
                </span>
                <span className="leading-none">{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
};

export default AppMobileBottomNav;
