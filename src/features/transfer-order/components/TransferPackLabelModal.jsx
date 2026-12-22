// src/features/transfer-order/components/TransferPackLabelModal.jsx

import { useState, useMemo } from "react";
import {
  Package,
  Printer,
  Plus,
  Minus,
  Boxes,
  Truck,
  Building2,
  ArrowRight,
  Layers,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalBody,
  UIModalFooter,
  UIButton,
  UIBadge,
  UITabs,
  UICheckbox,
  UIInput,
  uiToast,
} from "@/components/ui";
import {
  GroupByDropdown,
  TRANSFER_GROUP_BY_OPTIONS,
} from "@/components/common";
import {
  PACK_GROUP_LABELS,
  resolveSafePackGroupBy,
  buildTransferBoxes,
} from "../utils/packingUtils";
import { cn } from "@/lib/utils";

const PACK_GROUP_OPTIONS = TRANSFER_GROUP_BY_OPTIONS.filter(
  (opt) => opt.value !== "none" && opt.value !== "product"
);

const escapeHtml = (val) =>
  String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const CODE39_PATTERNS = {
  "0": "000110100",
  "1": "100100001",
  "2": "001100001",
  "3": "101100000",
  "4": "000110001",
  "5": "100110000",
  "6": "001110000",
  "7": "000100101",
  "8": "100100100",
  "9": "001100100",
  A: "100001001",
  B: "001001001",
  C: "101001000",
  D: "000011001",
  E: "100011000",
  F: "001011000",
  G: "000001101",
  H: "100001100",
  I: "001001100",
  J: "000011100",
  K: "100000011",
  L: "001000011",
  M: "101000010",
  N: "000010011",
  O: "100010010",
  P: "001010010",
  Q: "000000111",
  R: "100000110",
  S: "001000110",
  T: "000010110",
  U: "110000001",
  V: "011000001",
  W: "111000000",
  X: "010010001",
  Y: "110010000",
  Z: "011010000",
  "-": "010000101",
  ".": "110000100",
  " ": "011000100",
  "*": "010010100",
  $: "010101000",
  "/": "010100010",
  "+": "010001010",
  "%": "000101010",
};

const computeCode39Layout = (text) => {
  const clean =
    String(text)
      .toUpperCase()
      .replace(/[^A-Z0-9\-. $/+%]/g, "") || "TR-PKG";
  const fullText = `*${clean}*`;

  const bars = [];
  let x = 10;
  const narrow = 2;
  const wide = 5;
  const height = 40;

  for (let i = 0; i < fullText.length; i++) {
    const pattern = CODE39_PATTERNS[fullText[i]] || CODE39_PATTERNS["-"];
    for (let p = 0; p < pattern.length; p++) {
      const isBar = p % 2 === 0;
      const w = pattern[p] === "1" ? wide : narrow;
      if (isBar) {
        bars.push({ x, width: w, height });
      }
      x += w;
    }
    x += narrow;
  }

  return { fullText, bars, totalWidth: x + 10, height };
};

const generateBarcodeSvg = (text) => {
  const { fullText, bars, totalWidth, height } = computeCode39Layout(text);
  const rects = bars
    .map(
      (b) =>
        `<rect x="${b.x}" y="0" width="${b.width}" height="${b.height}" fill="#000" />`
    )
    .join("");
  return `<svg viewBox="0 0 ${totalWidth} ${height + 14}" width="100%" height="48" xmlns="http://www.w3.org/2000/svg">
    ${rects}
    <text x="${totalWidth / 2}" y="${height + 11}" font-family="monospace" font-size="10" font-weight="bold" text-anchor="middle" fill="#000">${escapeHtml(fullText)}</text>
  </svg>`;
};

const Code39BarcodePreview = ({ text }) => {
  const { fullText, bars, totalWidth, height } = useMemo(
    () => computeCode39Layout(text),
    [text]
  );

  return (
    <svg
      viewBox={`0 0 ${totalWidth} ${height + 14}`}
      className="w-full h-12"
      aria-label={`Barcode ${fullText}`}
    >
      {bars.map((b, idx) => (
        <rect
          key={idx}
          x={b.x}
          y={0}
          width={b.width}
          height={b.height}
          fill="#000"
        />
      ))}
      <text
        x={totalWidth / 2}
        y={height + 11}
        fontFamily="monospace"
        fontSize="10"
        fontWeight="bold"
        textAnchor="middle"
        fill="#000"
      >
        {fullText}
      </text>
    </svg>
  );
};

const formatBranchAddress = (branch) => {
  if (!branch?.address) return "";
  if (typeof branch.address === "string") return branch.address;
  return [
    branch.address.street || branch.address.addressLine1,
    branch.address.city,
    branch.address.state,
  ]
    .filter(Boolean)
    .join(", ");
};

export const TransferPackLabelModal = ({
  isOpen,
  onClose,
  items = [],
  activeGroupBy = "none",
  originBranch = null,
  originCompany = null,
  destinationBranch = null,
  transferNo = "",
  isScrapOrder = false,
  remarks = "",
  initialPackingDetails = null,
  onPackingChange,
  onDispatch,
  isSubmitting = false,
  dispatchLabel,
  canDispatch = true,
}) => {
  const defaultPackGroup = resolveSafePackGroupBy(
    initialPackingDetails?.groupBy || activeGroupBy
  );

  const [overridePackingMode, setOverridePackingMode] = useState(null);
  const [overrideGroupBy, setOverrideGroupBy] = useState(null);
  const [overrideBoxCount, setOverrideBoxCount] = useState(null);
  const [overrideMasterLabel, setOverrideMasterLabel] = useState(null);
  const [printFormat, setPrintFormat] = useState("THERMAL_4X6");
  const [overrideCourierName, setOverrideCourierName] = useState(null);
  const [overrideNotes, setOverrideNotes] = useState(null);
  const [activePreviewIndex, setActivePreviewIndex] = useState(0);

  const packingMode =
    overridePackingMode ?? (initialPackingDetails?.packingMode || "GROUPED");
  const packGroupBy = overrideGroupBy ?? defaultPackGroup;
  const boxCount = overrideBoxCount ?? (initialPackingDetails?.boxCount || 1);
  const includeMasterLabel =
    overrideMasterLabel ??
    (initialPackingDetails?.includeMasterLabel !== undefined
      ? Boolean(initialPackingDetails.includeMasterLabel)
      : true);
  const courierName =
    overrideCourierName ?? (initialPackingDetails?.courierName || "");
  const packageNotes =
    overrideNotes ?? (initialPackingDetails?.packageNotes || remarks || "");

  const emitPackingUpdate = () => {
    if (!onPackingChange) return;
    onPackingChange({
      packingMode,
      groupBy: packGroupBy,
      boxCount,
      includeMasterLabel,
      courierName,
      packageNotes,
    });
  };

  const resetOverrides = () => {
    setOverridePackingMode(null);
    setOverrideGroupBy(null);
    setOverrideBoxCount(null);
    setOverrideMasterLabel(null);
    setOverrideCourierName(null);
    setOverrideNotes(null);
    setActivePreviewIndex(0);
  };

  const handleClose = () => {
    if (isSubmitting) return;
    emitPackingUpdate();
    resetOverrides();
    onClose?.();
  };

  const handleDispatchClick = () => {
    if (!onDispatch || isSubmitting) return;
    const currentPacking = {
      packingMode,
      groupBy: packGroupBy,
      boxCount,
      includeMasterLabel,
      courierName,
      packageNotes,
    };
    onPackingChange?.(currentPacking);
    onDispatch(currentPacking);
  };

  const totalBatches = items.length;
  const totalUnits = useMemo(
    () => items.reduce((sum, i) => sum + (Number(i.transferQty) || 0), 0),
    [items]
  );

  const isGroupedMode = packingMode === "GROUPED";
  const boxesToPrint = useMemo(() => {
    if (
      initialPackingDetails?.boxes?.length > 0 &&
      overridePackingMode === null &&
      overrideGroupBy === null &&
      overrideBoxCount === null
    ) {
      return initialPackingDetails.boxes.map((b, idx) => ({
        boxNumber: b.boxNumber || idx + 1,
        key: b.key || `saved-box-${idx + 1}`,
        title: b.title || `Box ${idx + 1}`,
        subtitle: b.subtitle || "",
        itemCount: Number(b.itemCount) || 0,
        totalQty: Number(b.totalQty) || 0,
      }));
    }
    return buildTransferBoxes({
      items,
      packingMode,
      groupBy: packGroupBy,
      boxCount,
    });
  }, [
    initialPackingDetails,
    overridePackingMode,
    overrideGroupBy,
    overrideBoxCount,
    items,
    packingMode,
    packGroupBy,
    boxCount,
  ]);

  const showMasterLabel = includeMasterLabel && boxesToPrint.length > 0;
  const totalPrintableLabels =
    boxesToPrint.length + (showMasterLabel ? 1 : 0);

  const previewSlides = useMemo(() => {
    const slides = [];
    if (showMasterLabel) {
      slides.push({
        id: "MASTER",
        tabLabel: "Master",
        type: "MASTER",
      });
    }
    boxesToPrint.forEach((box) => {
      slides.push({
        id: `BOX-${box.boxNumber}`,
        tabLabel: `Box ${box.boxNumber}`,
        type: "BOX",
        box,
      });
    });
    return slides;
  }, [showMasterLabel, boxesToPrint]);

  const safePreviewIdx =
    activePreviewIndex < previewSlides.length ? activePreviewIndex : 0;
  const currentSlide = previewSlides[safePreviewIdx] || previewSlides[0] || null;

  const refCode = transferNo || "TR-DRAFT";
  const formattedDate = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const originName = originBranch?.name || "Active Facility";
  const originCode = originBranch?.branchCode || originBranch?.code || "";
  const originCompanyName =
    originCompany?.name || originCompany?.legalName || "Origin Company";
  const originAddr = formatBranchAddress(originBranch);
  const destName = destinationBranch?.name || "Destination Branch (Unselected)";
  const destCode = destinationBranch?.branchCode || destinationBranch?.code || "";
  const destAddr = formatBranchAddress(destinationBranch);

  const handlePrintLabels = () => {
    if (items.length === 0 && boxesToPrint.length === 0) {
      uiToast.error("No staged batches to pack.");
      return;
    }
    emitPackingUpdate();

    const printWin = window.open("", "_blank", "width=900,height=760");
    if (!printWin) {
      uiToast.error("Please allow popups to print box labels.");
      return;
    }

    const isThermal = printFormat === "THERMAL_4X6";

    const routeGridHtml = `
      <div class="routing-grid">
        <div class="route-block from-block">
          <span class="block-tag">FROM (ORIGIN BRANCH)</span>
          <div class="company-sub">${escapeHtml(originCompanyName)}</div>
          <div class="facility-name">${escapeHtml(originName)}</div>
          ${originAddr ? `<div class="facility-address">${escapeHtml(originAddr)}</div>` : ""}
          ${originCode ? `<div class="tax-line">Code: <strong>${escapeHtml(originCode)}</strong></div>` : ""}
        </div>
        <div class="route-block to-block">
          <span class="block-tag">TO (TARGET BRANCH)</span>
          <div class="company-sub">${escapeHtml(originCompanyName)}</div>
          <div class="facility-name">${escapeHtml(destName)}</div>
          ${destAddr ? `<div class="facility-address">${escapeHtml(destAddr)}</div>` : ""}
          ${destCode ? `<div class="tax-line">Code: <strong>${escapeHtml(destCode)}</strong></div>` : ""}
        </div>
      </div>
    `;

    let labelsHtml = "";

    if (showMasterLabel) {
      const masterBarcode = generateBarcodeSvg(`${refCode}-MASTER`);
      labelsHtml += `
        <div class="label-box ${isThermal ? "thermal-label" : "a4-label"}">
          <div>
            <div class="header-strip">
              <div>
                <span class="subhead">${isScrapOrder ? "QUARANTINED SCRAP TRANSFER" : "INTER-BRANCH STOCK TRANSFER"}</span>
                <h1 class="main-title">MASTER CARTON DISPATCH LABEL</h1>
              </div>
              <div class="box-badge master-badge">
                <span class="box-lbl">CARTON</span>
                <span class="box-num">MASTER</span>
              </div>
            </div>

            <div class="ref-bar">
              <div><span class="k">TRANSFER REF:</span> <span class="v mono">${escapeHtml(refCode)}</span></div>
              <div><span class="k">DATE:</span> <span class="v">${escapeHtml(formattedDate)}</span></div>
              <div><span class="k">PACKED BY:</span> <span class="v">${escapeHtml(isGroupedMode ? (PACK_GROUP_LABELS[packGroupBy] || "Group") : "Consolidated")}</span></div>
            </div>

            ${routeGridHtml}

            <div class="manifest-box">
              <div class="manifest-title">INNER BOXES PACKED (${boxesToPrint.length} BOXES):</div>
              <table class="manifest-table">
                <thead>
                  <tr>
                    <th style="width:16%;">BOX</th>
                    <th style="width:52%;">${escapeHtml(isGroupedMode ? (PACK_GROUP_LABELS[packGroupBy] || "GROUP").toUpperCase() : "CARTON")}</th>
                    <th style="width:16%; text-align:center;">BATCHES</th>
                    <th style="width:16%; text-align:right;">UNITS</th>
                  </tr>
                </thead>
                <tbody>
                  ${boxesToPrint
                    .map(
                      (b) => `
                    <tr>
                      <td class="mono" style="font-weight:800;">BOX ${b.boxNumber}</td>
                      <td>
                        <strong>${escapeHtml(b.title)}</strong>
                        ${b.subtitle ? `<div class="muted-sub">${escapeHtml(b.subtitle)}</div>` : ""}
                      </td>
                      <td class="mono" style="text-align:center; font-weight:700;">${b.itemCount}</td>
                      <td class="mono" style="text-align:right; font-weight:800;">${b.totalQty}</td>
                    </tr>
                  `
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <div class="cargo-summary">
              <div class="cargo-stat"><span class="stat-num">${boxesToPrint.length}</span><span class="stat-lbl">Inner Boxes</span></div>
              <div class="cargo-stat"><span class="stat-num">${totalBatches}</span><span class="stat-lbl">Total Batches</span></div>
              <div class="cargo-stat"><span class="stat-num">${totalUnits}</span><span class="stat-lbl">Total Units</span></div>
            </div>
            ${
              courierName || packageNotes
                ? `<div class="notes-strip">${courierName ? `<strong>Courier:</strong> ${escapeHtml(courierName)} &nbsp;|&nbsp; ` : ""}${packageNotes ? `<strong>Notes:</strong> ${escapeHtml(packageNotes)}` : ""}</div>`
                : ""
            }
            <div class="barcode-wrap">${masterBarcode}</div>
          </div>
        </div>
      `;
    }

    boxesToPrint.forEach((box) => {
      const boxBarcode = generateBarcodeSvg(`${refCode}-B${box.boxNumber}`);
      const groupHeading = isGroupedMode
        ? `BOX GROUP (${(PACK_GROUP_LABELS[packGroupBy] || "GROUP").toUpperCase()})`
        : "PACKING MODE";

      labelsHtml += `
        <div class="label-box ${isThermal ? "thermal-label" : "a4-label"}">
          <div>
            <div class="header-strip">
              <div>
                <span class="subhead">${isScrapOrder ? "QUARANTINED SCRAP TRANSFER" : "INTER-BRANCH STOCK TRANSFER"}</span>
                <h1 class="main-title">${isScrapOrder ? "SCRAP TRANSFER BOX LABEL" : "TRANSFER BOX DISPATCH LABEL"}</h1>
              </div>
              <div class="box-badge">
                <span class="box-lbl">BOX</span>
                <span class="box-num">${box.boxNumber} OF ${boxesToPrint.length}</span>
              </div>
            </div>

            <div class="ref-bar">
              <div><span class="k">TRANSFER REF:</span> <span class="v mono">${escapeHtml(refCode)}</span></div>
              <div><span class="k">DATE:</span> <span class="v">${escapeHtml(formattedDate)}</span></div>
              <div><span class="k">TYPE:</span> <span class="v">${isScrapOrder ? "SCRAP BIN" : "STANDARD"}</span></div>
            </div>

            <div class="group-highlight">
              <span class="group-tag">${escapeHtml(groupHeading)}:</span>
              <div class="group-name">${escapeHtml(box.title)}</div>
              ${box.subtitle ? `<div class="group-sub">${escapeHtml(box.subtitle)}</div>` : ""}
            </div>

            ${routeGridHtml}
          </div>

          <div>
            <div class="cargo-summary">
              <div class="cargo-stat"><span class="stat-num">${box.itemCount}</span><span class="stat-lbl">Batches</span></div>
              <div class="cargo-stat"><span class="stat-num">${box.totalQty}</span><span class="stat-lbl">Total Qty</span></div>
              <div class="cargo-stat"><span class="stat-num">BOX ${box.boxNumber}/${boxesToPrint.length}</span><span class="stat-lbl">Carton</span></div>
            </div>
            ${
              courierName || packageNotes
                ? `<div class="notes-strip">${courierName ? `<strong>Courier:</strong> ${escapeHtml(courierName)} &nbsp;|&nbsp; ` : ""}${packageNotes ? `<strong>Notes:</strong> ${escapeHtml(packageNotes)}` : ""}</div>`
                : ""
            }
            <div class="barcode-wrap">${boxBarcode}</div>
          </div>
        </div>
      `;
    });

    printWin.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Transfer Pack Labels - ${escapeHtml(refCode)}</title>
          <style>
            * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            body { margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #fff; color: #000; }
            @page { ${isThermal ? "size: 4in 6in; margin: 0;" : "size: A4 portrait; margin: 10mm;"} }
            .label-box {
              border: 2.5px solid #000;
              background: #fff;
              display: flex;
              flex-direction: column;
              justify-content: space-between;
              ${
                isThermal
                  ? "width: 3.85in; min-height: 5.85in; margin: 0.075in auto; page-break-after: always; padding: 10px;"
                  : "width: 100%; max-width: 185mm; margin: 0 auto 14mm auto; padding: 14px; page-break-inside: avoid; border-radius: 4px;"
              }
            }
            .header-strip { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #000; padding-bottom: 5px; margin-bottom: 6px; gap: 8px; }
            .subhead { font-size: 7.5px; font-weight: 800; letter-spacing: 0.08em; color: #444; text-transform: uppercase; display: block; }
            .main-title { margin: 0; font-size: 13px; font-weight: 900; letter-spacing: -0.02em; }
            .box-badge { background: #000; color: #fff; padding: 4px 8px; border-radius: 4px; text-align: center; shrink: 0; }
            .master-badge { background: #1e293b; }
            .box-lbl { display: block; font-size: 7px; font-weight: 700; letter-spacing: 0.1em; opacity: 0.8; }
            .box-num { display: block; font-size: 11px; font-weight: 900; font-family: monospace; }
            .ref-bar { display: flex; justify-content: space-between; gap: 8px; font-size: 8.5px; padding: 4px 6px; background: #f3f4f6; border: 1px solid #d1d5db; border-radius: 3px; margin-bottom: 6px; }
            .ref-bar .k { color: #555; font-weight: 700; }
            .ref-bar .v { font-weight: 800; }
            .mono { font-family: monospace; }
            .group-highlight { border: 1.5px solid #000; background: #f8fafc; padding: 5px 7px; border-radius: 4px; margin-bottom: 6px; }
            .group-tag { font-size: 7px; font-weight: 800; letter-spacing: 0.06em; color: #475569; display: block; }
            .group-name { font-size: 12px; font-weight: 900; margin-top: 1px; }
            .group-sub { font-size: 8px; color: #334155; margin-top: 1px; font-family: monospace; }
            .routing-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 6px; }
            .route-block { border: 1px solid #94a3b8; border-radius: 4px; padding: 5px 6px; }
            .to-block { border: 1.5px solid #000; background: #f8fafc; }
            .block-tag { font-size: 7px; font-weight: 800; color: #475569; display: block; }
            .company-sub { font-size: 7.5px; color: #64748b; font-weight: 700; margin-top: 1px; }
            .facility-name { font-size: 10.5px; font-weight: 900; margin-top: 1px; }
            .facility-address { font-size: 7.5px; color: #334155; margin-top: 1px; }
            .tax-line { font-size: 7.5px; margin-top: 2px; font-family: monospace; }
            .manifest-box { border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 6px; margin-bottom: 6px; }
            .manifest-title { font-size: 7.5px; font-weight: 800; letter-spacing: 0.04em; margin-bottom: 3px; color: #1e293b; }
            .manifest-table { width: 100%; border-collapse: collapse; font-size: 8.5px; }
            .manifest-table th { text-align: left; font-size: 7px; border-bottom: 1px solid #94a3b8; padding: 2px 3px; color: #475569; }
            .manifest-table td { border-bottom: 1px dashed #e2e8f0; padding: 2.5px 3px; vertical-align: top; }
            .manifest-table tr:last-child td { border-bottom: none; }
            .muted-sub { font-size: 7px; color: #475569; }
            .cargo-summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; border-top: 1.5px solid #000; border-bottom: 1.5px solid #000; padding: 4px 0; margin: 4px 0; text-align: center; }
            .stat-num { display: block; font-size: 11px; font-weight: 900; font-family: monospace; }
            .stat-lbl { display: block; font-size: 7px; font-weight: 700; text-transform: uppercase; color: #475569; }
            .notes-strip { font-size: 8px; padding: 3px 5px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 3px; margin-bottom: 4px; }
            .barcode-wrap { text-align: center; padding-top: 2px; }
          </style>
        </head>
        <body>
          ${labelsHtml}
          <script>
            window.onload = function() { setTimeout(function() { window.print(); }, 250); };
          </script>
        </body>
      </html>
    `);
    printWin.document.close();
  };

  return (
    <UIModal
      isOpen={isOpen}
      onClose={handleClose}
      size="2xl"
      closeOnBackdrop={!isSubmitting}
      closeOnEsc={!isSubmitting}
    >
      <UIModalHeader>
        <div className="flex items-center gap-2.5">
          <div className="size-9 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0">
            <Package className="size-4.5" />
          </div>
          <div>
            <UIModalTitle className="flex items-center gap-2">
              <span>Pack Boxes & Generate Labels</span>
              <UIBadge variant="soft" color="primary" size="xs">
                {totalPrintableLabels}{" "}
                {totalPrintableLabels === 1 ? "Label" : "Labels"} Ready
              </UIBadge>
            </UIModalTitle>
            <UIModalDescription>
              Pack staged batches into boxes by Supplier or active Group By, or
              consolidate into sequential cartons.
            </UIModalDescription>
          </div>
        </div>
      </UIModalHeader>

      <UIModalBody className="p-4 sm:p-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* ── LEFT: PACKING CONFIGURATION & BOX LIST ───────────────────── */}
          <div className="lg:col-span-6 space-y-4">
            {/* Packing Mode Tabs */}
            <div className="space-y-1.5">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted block">
                Packing Basis
              </span>
              <UITabs
                tabs={[
                  {
                    id: "GROUPED",
                    label: "Pack by Group",
                    icon: <Layers className="size-3.5" />,
                  },
                  {
                    id: "CONSOLIDATED",
                    label: "Single / Seq. Boxes",
                    icon: <Boxes className="size-3.5" />,
                  },
                ]}
                activeTab={packingMode}
                onChange={(val) => {
                  setOverridePackingMode(val);
                  setActivePreviewIndex(0);
                }}
                variant="segmented"
                size="sm"
                fullWidth
              />
            </div>

            {isGroupedMode ? (
              <div className="rounded-xl border border-border bg-surface-alt/40 p-3 space-y-2.5">
                <div className="space-y-1">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted block">
                    Generate 1 Box Label Per
                  </span>
                  <GroupByDropdown
                    value={packGroupBy}
                    onChange={(val) => {
                      setOverrideGroupBy(val || "supplier");
                      setActivePreviewIndex(0);
                    }}
                    options={PACK_GROUP_OPTIONS}
                    size="sm"
                    className="w-full"
                  />
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-surface-alt/40 p-3 flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-text block">
                    Number of Boxes
                  </span>
                  <span className="text-[11px] text-text-muted">
                    Prints sequential Box 1..N of N labels
                  </span>
                </div>
                <div className="inline-flex items-center gap-1 bg-surface rounded-lg border border-border p-1">
                  <button
                    type="button"
                    onClick={() =>
                      setOverrideBoxCount(Math.max(1, boxCount - 1))
                    }
                    disabled={boxCount <= 1}
                    aria-label="Decrease box count"
                    className="size-7 rounded flex items-center justify-center hover:bg-surface-hover text-text-muted hover:text-text cursor-pointer disabled:opacity-30"
                  >
                    <Minus className="size-3.5" />
                  </button>
                  <span className="w-8 text-center font-mono font-bold text-sm text-text">
                    {boxCount}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setOverrideBoxCount(Math.min(50, boxCount + 1))
                    }
                    aria-label="Increase box count"
                    className="size-7 rounded flex items-center justify-center hover:bg-surface-hover text-text-muted hover:text-text cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-border bg-surface-alt/30 px-3 py-2.5">
              <UICheckbox
                checked={includeMasterLabel}
                onChange={(e) => {
                  const next =
                    typeof e === "boolean" ? e : Boolean(e?.target?.checked);
                  setOverrideMasterLabel(next);
                  setActivePreviewIndex(0);
                }}
                label="Include Outer Master Carton Label"
                description={`Prints 1 Master Manifest label + ${boxesToPrint.length} ${
                  boxesToPrint.length === 1 ? "box label" : "box labels"
                }`}
                size="sm"
                color="primary"
              />
            </div>

            {/* Print Format + Optional Courier */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted block">
                  Label Format
                </span>
                <UITabs
                  tabs={[
                    { id: "THERMAL_4X6", label: "Thermal 4×6\"" },
                    { id: "A4_SHEET", label: "A4 Sheet" },
                  ]}
                  activeTab={printFormat}
                  onChange={setPrintFormat}
                  variant="segmented"
                  size="xs"
                  fullWidth
                />
              </div>

              <div className="space-y-1">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted block">
                  Courier / Transport (Optional)
                </span>
                <UIInput
                  type="text"
                  size="sm"
                  value={courierName}
                  onChange={(e) => setOverrideCourierName(e.target.value)}
                  placeholder="e.g. Company Van / BlueDart"
                />
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted block">
                Carton / Packing Notes
              </span>
              <UIInput
                type="text"
                size="sm"
                value={packageNotes}
                onChange={(e) => setOverrideNotes(e.target.value)}
                placeholder="Fragile / Cold chain / Return carton note..."
              />
            </div>

            {/* Generated Boxes Breakdown */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted">
                  Box Allocation ({boxesToPrint.length}{" "}
                  {boxesToPrint.length === 1 ? "Box" : "Boxes"})
                </span>
                <span className="text-[11px] font-mono text-text-muted">
                  {totalBatches} batches · {totalUnits} units
                </span>
              </div>
              <div className="rounded-xl border border-border divide-y divide-border/60 max-h-48 overflow-y-auto bg-surface">
                {showMasterLabel && (
                  <button
                    type="button"
                    onClick={() => setActivePreviewIndex(0)}
                    className={cn(
                      "w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer",
                      safePreviewIdx === 0
                        ? "bg-primary-soft/60"
                        : "hover:bg-surface-hover/60"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-text text-bg">
                          MASTER
                        </span>
                        <span className="font-bold text-xs text-text truncate">
                          Outer Master Carton Label
                        </span>
                      </div>
                      <span className="text-[10.5px] text-text-muted block truncate mt-0.5">
                        Covers {boxesToPrint.length} inner{" "}
                        {boxesToPrint.length === 1 ? "box" : "boxes"}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-primary shrink-0">
                      {totalBatches}B · {totalUnits}U
                    </span>
                  </button>
                )}
                {boxesToPrint.map((box, idx) => {
                  const targetSlideIdx = showMasterLabel ? idx + 1 : idx;
                  const isActive = safePreviewIdx === targetSlideIdx;
                  return (
                    <button
                      key={box.key}
                      type="button"
                      onClick={() => setActivePreviewIndex(targetSlideIdx)}
                      className={cn(
                        "w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer",
                        isActive
                          ? "bg-primary-soft/60"
                          : "hover:bg-surface-hover/60"
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-surface-alt border border-border text-text">
                            BOX {box.boxNumber}
                          </span>
                          <span className="font-bold text-xs text-text truncate">
                            {box.title}
                          </span>
                        </div>
                        {box.subtitle && (
                          <span className="text-[10.5px] text-text-muted block truncate mt-0.5">
                            {box.subtitle}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[11px] font-bold text-primary shrink-0">
                        {box.itemCount}B · {box.totalQty}U
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ── RIGHT: LIVE LABEL PREVIEW ────────────────────────────────── */}
          <div className="lg:col-span-6 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted">
                Live Label Preview
              </span>
              <div className="flex items-center gap-1 flex-wrap">
                {previewSlides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setActivePreviewIndex(idx)}
                    className={cn(
                      "px-2 py-0.5 rounded-md text-[10.5px] font-bold transition-colors cursor-pointer border",
                      safePreviewIdx === idx
                        ? "bg-primary text-primary-contrast border-primary"
                        : "bg-surface-alt text-text-muted border-border hover:text-text"
                    )}
                  >
                    {slide.tabLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* Simulated Thermal / Shipping Label Card */}
            {currentSlide && (
              <div className="rounded-xl border-2 border-neutral-900 dark:border-neutral-300 bg-white text-neutral-900 p-3.5 shadow-sm space-y-2.5 text-xs">
                {/* Header */}
                <div className="flex items-center justify-between border-b-2 border-neutral-900 pb-2 gap-2">
                  <div className="min-w-0">
                    <span className="text-[9px] font-extrabold tracking-widest uppercase text-neutral-500 block">
                      {isScrapOrder
                        ? "Quarantined Scrap Transfer"
                        : "Inter-Branch Stock Transfer"}
                    </span>
                    <h4 className="text-sm font-black tracking-tight text-neutral-900 truncate">
                      {currentSlide.type === "MASTER"
                        ? "MASTER CARTON DISPATCH LABEL"
                        : "TRANSFER BOX DISPATCH LABEL"}
                    </h4>
                  </div>
                  <div className="bg-neutral-900 text-white px-2.5 py-1 rounded text-center shrink-0">
                    <span className="block text-[8px] font-bold tracking-widest opacity-80">
                      {currentSlide.type === "MASTER" ? "CARTON" : "BOX"}
                    </span>
                    <span className="block text-[11px] font-mono font-black">
                      {currentSlide.type === "MASTER"
                        ? "MASTER"
                        : `${currentSlide.box.boxNumber} OF ${boxesToPrint.length}`}
                    </span>
                  </div>
                </div>

                {/* Ref Bar */}
                <div className="flex items-center justify-between bg-neutral-100 border border-neutral-300 rounded px-2 py-1 text-[10px]">
                  <span>
                    REF: <strong className="font-mono">{refCode}</strong>
                  </span>
                  <span>
                    DATE: <strong>{formattedDate}</strong>
                  </span>
                  <span>
                    {currentSlide.type === "MASTER"
                      ? `BOXES: ${boxesToPrint.length}`
                      : isScrapOrder
                      ? "SCRAP BIN"
                      : "STANDARD"}
                  </span>
                </div>

                {/* Box Group Highlight */}
                {currentSlide.type === "BOX" && (
                  <div className="border border-neutral-900 bg-neutral-50 rounded px-2.5 py-1.5">
                    <span className="text-[8.5px] font-extrabold uppercase tracking-wider text-neutral-500 block">
                      {isGroupedMode
                        ? `Box Group (${PACK_GROUP_LABELS[packGroupBy] || "Group"})`
                        : "Consolidated Packing"}
                    </span>
                    <div className="font-black text-xs text-neutral-900 truncate">
                      {currentSlide.box.title}
                    </div>
                    {currentSlide.box.subtitle && (
                      <div className="text-[10px] font-mono text-neutral-600 truncate">
                        {currentSlide.box.subtitle}
                      </div>
                    )}
                  </div>
                )}

                {/* From -> To */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="border border-neutral-300 rounded p-2">
                    <span className="text-[8.5px] font-bold text-neutral-500 uppercase flex items-center gap-1">
                      <Building2 className="size-2.5" /> From
                    </span>
                    <div className="font-bold text-[11px] text-neutral-900 truncate mt-0.5">
                      {originName}
                    </div>
                    {originAddr && (
                      <div className="text-[9.5px] text-neutral-600 line-clamp-2 mt-0.5">
                        {originAddr}
                      </div>
                    )}
                    {originCode && (
                      <div className="text-[9.5px] font-mono text-neutral-600">
                        {originCode}
                      </div>
                    )}
                  </div>
                  <div className="border border-neutral-900 bg-neutral-50 rounded p-2">
                    <span className="text-[8.5px] font-bold text-neutral-500 uppercase flex items-center gap-1">
                      <Truck className="size-2.5" /> To
                    </span>
                    <div className="font-black text-[11px] text-neutral-900 truncate mt-0.5">
                      {destName}
                    </div>
                    {destAddr && (
                      <div className="text-[9.5px] text-neutral-600 line-clamp-2 mt-0.5">
                        {destAddr}
                      </div>
                    )}
                    {destCode && (
                      <div className="text-[9.5px] font-mono text-neutral-600">
                        {destCode}
                      </div>
                    )}
                  </div>
                </div>

                {/* Inner Box Summary / Cargo Qty */}
                {currentSlide.type === "MASTER" ? (
                  <div className="border border-neutral-300 rounded p-2 max-h-36 overflow-y-auto">
                    <table className="w-full text-[10px] border-collapse">
                      <thead>
                        <tr className="border-b border-neutral-300 text-neutral-500 text-left">
                          <th className="py-0.5">BOX</th>
                          <th className="py-0.5">GROUP</th>
                          <th className="py-0.5 text-right">QTY</th>
                        </tr>
                      </thead>
                      <tbody>
                        {boxesToPrint.map((b) => (
                          <tr
                            key={b.key}
                            className="border-b border-dashed border-neutral-200 last:border-0"
                          >
                            <td className="py-1 font-mono font-bold">
                              B{b.boxNumber}
                            </td>
                            <td className="py-1 font-semibold truncate max-w-[160px]">
                              {b.title}
                            </td>
                            <td className="py-1 font-mono font-bold text-right">
                              {b.totalQty}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 border-y border-neutral-900 py-2 text-center">
                    <div>
                      <span className="block text-sm font-black font-mono text-neutral-900">
                        {currentSlide.box.itemCount}
                      </span>
                      <span className="block text-[9px] font-bold uppercase text-neutral-500">
                        Batches
                      </span>
                    </div>
                    <div>
                      <span className="block text-sm font-black font-mono text-neutral-900">
                        {currentSlide.box.totalQty}
                      </span>
                      <span className="block text-[9px] font-bold uppercase text-neutral-500">
                        Total Qty
                      </span>
                    </div>
                    <div>
                      <span className="block text-sm font-black font-mono text-neutral-900">
                        BOX {currentSlide.box.boxNumber}/{boxesToPrint.length}
                      </span>
                      <span className="block text-[9px] font-bold uppercase text-neutral-500">
                        Carton
                      </span>
                    </div>
                  </div>
                )}

                {/* Barcode Strip */}
                <div className="pt-1 border-t border-neutral-300">
                  <Code39BarcodePreview
                    text={
                      currentSlide.type === "MASTER"
                        ? `${refCode}-MASTER`
                        : `${refCode}-B${currentSlide.box.boxNumber}`
                    }
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </UIModalBody>

      <UIModalFooter className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 text-xs text-text-muted">
          <ArrowRight className="size-3.5 text-primary" />
          <span>
            {originName} →{" "}
            <strong className={destinationBranch ? "text-text" : "text-warning"}>
              {destName}
            </strong>
          </span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <UIButton
            type="button"
            variant="ghost"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            Close
          </UIButton>
          <UIButton
            type="button"
            variant={onDispatch ? "outline" : "primary"}
            onClick={handlePrintLabels}
            disabled={boxesToPrint.length === 0 || isSubmitting}
            startIcon={<Printer className="size-4" />}
          >
            Print {totalPrintableLabels}{" "}
            {totalPrintableLabels === 1 ? "Label" : "Labels"}
          </UIButton>
          {onDispatch && (
            <UIButton
              type="button"
              variant={isScrapOrder ? "danger" : "primary"}
              onClick={handleDispatchClick}
              isLoading={isSubmitting}
              disabled={!canDispatch || boxesToPrint.length === 0 || isSubmitting}
              startIcon={
                !isSubmitting ? <ArrowRight className="size-4" /> : undefined
              }
              className="font-bold shadow-xs"
            >
              {!canDispatch && !isSubmitting
                ? "Select Destination Branch"
                : dispatchLabel ||
                  (isScrapOrder
                    ? `Dispatch Scrap Transfer · ${totalUnits} Units`
                    : `Dispatch Transfer Order · ${totalUnits} Units`)}
            </UIButton>
          )}
        </div>
      </UIModalFooter>
    </UIModal>
  );
};

export default TransferPackLabelModal;
