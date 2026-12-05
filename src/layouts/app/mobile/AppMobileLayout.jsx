import { useState } from "react";
import { useSetupStatus } from "@/features/setup/hooks/useSetupStatus";
import AppMobileHeader from "./AppMobileHeader";
import AppMobileSidebar from "./AppMobileSidebar";
import AppMobileBottomNav from "./AppMobileBottomNav";

const AppMobileLayout = ({ children }) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { isSetupComplete } = useSetupStatus();

  return (
    <div className="min-h-screen w-full bg-bg text-text flex flex-col">
      <AppMobileHeader onMenuClick={() => setDrawerOpen(true)} />

      <AppMobileSidebar
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />

      <main className="flex-1 w-full px-3 pt-4 pb-24">
        <div className="mx-auto w-full max-w-2xl">{children}</div>
      </main>

      {isSetupComplete && <AppMobileBottomNav />}
    </div>
  );
};

export default AppMobileLayout;
