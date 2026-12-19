import React from "react";
import {
  Receipt,
  Building2,
  Users,
  Zap,
  Wifi,
  Wrench,
  Truck,
  Package,
  Sparkles,
  Coffee,
  Landmark,
  ShieldCheck,
  Megaphone,
  FileText,
} from "lucide-react";

const ICON_MAP = {
  receipt: Receipt,
  building: Building2,
  users: Users,
  zap: Zap,
  wifi: Wifi,
  wrench: Wrench,
  truck: Truck,
  package: Package,
  sparkles: Sparkles,
  coffee: Coffee,
  landmark: Landmark,
  shield: ShieldCheck,
  megaphone: Megaphone,
  "file-text": FileText,
};

export const ExpenseCategoryIcon = ({ iconKey = "receipt", className = "size-4" }) => {
  const Icon = ICON_MAP[iconKey] || Receipt;
  return <Icon className={className} />;
};

export default ExpenseCategoryIcon;
