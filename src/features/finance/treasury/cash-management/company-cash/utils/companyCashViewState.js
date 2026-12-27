export const deriveCompanyCashViewState = ({
  companyId,
  overview,
  fetchStatus,
  error,
}) => {
  if (!companyId) {
    return { isLoading: false, isInitialized: false, hasError: false, companyCash: null };
  }
  const isLoading = fetchStatus === "loading";
  const hasError = fetchStatus === "error" && Boolean(error);
  const isInitialized = Boolean(overview?.isInitialized && overview?.companyCash);
  return {
    isLoading,
    isInitialized,
    hasError,
    companyCash: overview?.companyCash || null,
  };
};
