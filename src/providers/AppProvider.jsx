import { ThemeProvider } from "./ThemeProvider";
import { ReduxProvider } from "./ReduxProvider";
import { ToastProvider } from "./ToastProvider";

export const AppProvider = ({ children }) => {
  return (
    <ThemeProvider>
      <ReduxProvider>
        <ToastProvider>{children}</ToastProvider>
      </ReduxProvider>
    </ThemeProvider>
  );
};
