import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

const escapeCsvCell = (value) => {
  const text = value === null || value === undefined ? "" : String(value);
  const neutralized =
    /^[=+\-@\t\r]/.test(text) && !/^-\d+(\.\d+)?$/.test(text) ? `'${text}` : text;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
};

const triggerCsvDownload = (csvContent, fileName) => {
  if (typeof window === "undefined") return;
  const blob = new Blob(["\uFEFF", csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const exportTransactionsToCsv = (
  transactions,
  fileName = "spendwise-transactions.csv"
) => {
  const headers = [
    "Date",
    "Title",
    "Type",
    "Category",
    "Payment Method",
    "Home Amount",
    "Home Currency",
    "Original Amount",
    "Original Currency",
    "Notes",
  ];

  const rows = (transactions || []).map((tx) => {
    const parsedDate = tx.date ? new Date(tx.date) : null;
    const dateStr =
      parsedDate && !Number.isNaN(parsedDate.getTime())
        ? parsedDate.toISOString().slice(0, 10)
        : "";
    const signedHome =
      tx.type === "expense" ? -Math.abs(Number(tx.amount) || 0) : Math.abs(Number(tx.amount) || 0);
    const origRaw = Number(tx.originalAmount ?? tx.amount) || 0;
    const signedOrig = tx.type === "expense" ? -Math.abs(origRaw) : Math.abs(origRaw);

    return [
      dateStr,
      tx.title || "",
      tx.type || "",
      tx.category?.name || "Uncategorized",
      tx.paymentMethod || "",
      signedHome.toFixed(2),
      tx.homeCurrency || "INR",
      signedOrig.toFixed(2),
      tx.originalCurrency || tx.homeCurrency || "INR",
      tx.notes || "",
    ];
  });

  const csvLines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(","));
  triggerCsvDownload(csvLines.join("\r\n"), fileName);
};

export const exportAnalyticsToCsv = (
  overview,
  periodLabel = "report",
  fileName = `spendwise-analytics-${periodLabel}.csv`
) => {
  const lines = [];

  lines.push(["Section", "Period / Category", "Income", "Expenses", "Net / Share %", "Tx Count"]);

  for (const pt of overview?.monthlySeries || []) {
    lines.push([
      "Monthly Trend",
      pt.month || pt.label || "",
      Number(pt.income || 0).toFixed(2),
      Number(pt.expenses || 0).toFixed(2),
      Number(pt.net || 0).toFixed(2),
      "",
    ]);
  }

  for (const cat of overview?.categoryBreakdown || []) {
    lines.push([
      "Category Expense",
      cat.name || "Uncategorized",
      "",
      Number(cat.total || 0).toFixed(2),
      `${Number(cat.sharePct || 0).toFixed(1)}%`,
      cat.count ?? "",
    ]);
  }

  const csvContent = lines.map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
  triggerCsvDownload(csvContent, fileName);
};

export const downloadReportPdf = ({
  title,
  subtitle = "",
  fileName = "spendwise-report.pdf",
  summaryItems = [],
  headers = [],
  rows = [],
}) => {
  const sanitizePdfText = (val) => String(val ?? "").replace(/₹/g, "INR ");

  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 68, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(sanitizePdfText(title), 36, 30);

  doc.setTextColor(148, 163, 184);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(sanitizePdfText(subtitle), 36, 48);

  let cursorY = 88;

  if (summaryItems.length > 0) {
    const gap = 12;
    const usableWidth = pageWidth - 72 - gap * (summaryItems.length - 1);
    const cardWidth = usableWidth / summaryItems.length;

    summaryItems.forEach((item, idx) => {
      const x = 36 + idx * (cardWidth + gap);
      doc.setDrawColor(226, 232, 240);
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(x, cursorY, cardWidth, 48, 6, 6, "FD");

      doc.setTextColor(100, 116, 139);
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.text(sanitizePdfText(item.label).toUpperCase(), x + 10, cursorY + 16);

      doc.setTextColor(15, 23, 42);
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text(sanitizePdfText(item.value), x + 10, cursorY + 34);
    });

    cursorY += 66;
  }

  autoTable(doc, {
    startY: cursorY,
    head: [headers.map(sanitizePdfText)],
    body: rows.map((row) => row.map(sanitizePdfText)),
    margin: { left: 36, right: 36 },
    styles: {
      fontSize: 9,
      cellPadding: 6,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [16, 185, 129],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  doc.save(fileName);
};