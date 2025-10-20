// src/utils/exporters.js
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";  // ✅ use a função diretamente

export function exportToCSV(filename, rows, headers) {
  const csv = [
    headers.map(h => `"${h}"`).join(","),
    ...rows.map(r => r.map(c => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")),
  ].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportTableToPDF({ filename, title, head, body, orientation = "landscape" }) {
  const doc = new jsPDF({ orientation });
  doc.setFontSize(14);
  doc.text(title || "Relatório", 14, 18);

  // ✅ chama a função autoTable com o doc
  autoTable(doc, {
    head: [head],
    body,
    startY: 24,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [139, 92, 246] },
  });

  doc.save(filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
}
