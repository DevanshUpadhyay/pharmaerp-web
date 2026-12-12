import { useCallback, useEffect, useRef, useState } from "react";
import interCompanyService from "../services/interCompanyService";

const extractDigits = (val) => String(val || "").replace(/\D/g, "");

export const hasSearchableIdentifier = ({ phone, gstin } = {}) => {
  const digits = extractDigits(phone);
  const cleanGst = String(gstin || "").trim().toUpperCase();
  return digits.length >= 10 || cleanGst.length === 15;
};

export const checkInterCompanyHandshakeGate = async ({ phone, gstin } = {}) => {
  if (!hasSearchableIdentifier({ phone, gstin })) return null;
  try {
    const res = await interCompanyService.lookupPartner({
      phone: extractDigits(phone).slice(-10) || undefined,
      gstin: String(gstin || "").trim().toUpperCase() || undefined,
    });
    const data = res?.data?.data || res?.data || null;
    if (data?.found && data?.connectionStatus !== "ACCEPTED") {
      return data;
    }
    return null;
  } catch {
    return null;
  }
};

export const useInterCompanyLookup = ({ phone, gstin, enabled = true } = {}) => {
  const [lookupResult, setLookupResult] = useState(null);
  const [isChecking, setIsChecking] = useState(false);

  const runLookup = useCallback(async () => {
    if (!enabled || !hasSearchableIdentifier({ phone, gstin })) {
      setLookupResult(null);
      return null;
    }

    setIsChecking(true);
    try {
      const res = await interCompanyService.lookupPartner({
        phone: extractDigits(phone).slice(-10) || undefined,
        gstin: String(gstin || "").trim().toUpperCase() || undefined,
      });
      const data = res?.data?.data || res?.data || null;
      setLookupResult(data);
      return data;
    } catch {
      setLookupResult(null);
      return null;
    } finally {
      setIsChecking(false);
    }
  }, [enabled, phone, gstin]);

  useEffect(() => {
    if (!enabled || !hasSearchableIdentifier({ phone, gstin })) {
      setLookupResult(null);
      return;
    }
    const timer = setTimeout(() => {
      runLookup();
    }, 300);
    return () => clearTimeout(timer);
  }, [enabled, phone, gstin, runLookup]);

  useEffect(() => {
    const onUpdated = () => {
      runLookup();
    };
    window.addEventListener("intercompany:updated", onUpdated);
    return () => window.removeEventListener("intercompany:updated", onUpdated);
  }, [runLookup]);

  return { lookupResult, isChecking, refreshLookup: runLookup };
};

export const useAutoInterCompanyPrompt = ({
  lookupResult,
  enabled = true,
  phone = "",
  gstin = "",
  onMatch,
} = {}) => {
  const lastPromptPartnerRef = useRef("");
  const onMatchRef = useRef(onMatch);
  onMatchRef.current = onMatch;

  useEffect(() => {
    if (!enabled || !hasSearchableIdentifier({ phone, gstin })) {
      lastPromptPartnerRef.current = "";
      return;
    }

    if (!lookupResult?.found) {
      return;
    }

    if (lookupResult.connectionStatus === "ACCEPTED") {
      lastPromptPartnerRef.current = "";
      return;
    }

    const partnerId = String(lookupResult.partner?._id || lookupResult.partner?.id || "");
    if (!partnerId || lastPromptPartnerRef.current === partnerId) {
      return;
    }

    lastPromptPartnerRef.current = partnerId;
    onMatchRef.current?.(lookupResult);
  }, [enabled, lookupResult, phone, gstin]);

  const resetAutoPrompt = useCallback(() => {
    lastPromptPartnerRef.current = "";
  }, []);

  return { resetAutoPrompt };
};

export default useInterCompanyLookup;
