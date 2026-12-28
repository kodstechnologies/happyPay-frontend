import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import {
  AlignmentType,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";

export interface ExportTableOptions {
  /** Report title shown at the top of the file */
  title: string;
  /** Base file name (extension added automatically) */
  fileName: string;
  /** Column headers */
  columns: string[];
  /** Row values, one array per row matching `columns` order */
  rows: string[][];
}

const sanitizeFileName = (name: string) =>
  name.replace(/[^a-zA-Z0-9-_ ]/g, "").trim().replace(/\s+/g, "_") || "export";

const downloadBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const exportTableToPdf = ({ title, fileName, columns, rows }: ExportTableOptions) => {
  const doc = new jsPDF({ orientation: "landscape" });
  doc.setFontSize(14);
  doc.text(title, 14, 15);
  doc.setFontSize(9);
  doc.text(`Generated on: ${new Date().toLocaleString("en-IN")}`, 14, 21);

  autoTable(doc, {
    head: [columns],
    body: rows,
    startY: 26,
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [124, 58, 237], textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [245, 243, 255] },
  });

  doc.save(`${sanitizeFileName(fileName)}.pdf`);
};

export const exportTableToExcel = ({ title, fileName, columns, rows }: ExportTableOptions) => {
  const worksheet = XLSX.utils.aoa_to_sheet([[title], [], columns, ...rows]);
  worksheet["!cols"] = columns.map(() => ({ wch: 20 }));
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Report");
  XLSX.writeFile(workbook, `${sanitizeFileName(fileName)}.xlsx`);
};

export const exportTableToWord = async ({ title, fileName, columns, rows }: ExportTableOptions) => {
  const headerRow = new TableRow({
    tableHeader: true,
    children: columns.map(
      (col) =>
        new TableCell({
          shading: { fill: "7C3AED" },
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({ text: col, bold: true, color: "FFFFFF", size: 18 }),
              ],
            }),
          ],
        })
    ),
  });

  const bodyRows = rows.map(
    (row) =>
      new TableRow({
        children: row.map(
          (cell) =>
            new TableCell({
              children: [
                new Paragraph({
                  children: [new TextRun({ text: cell, size: 18 })],
                }),
              ],
            })
        ),
      })
  );

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: title, bold: true, size: 32 })],
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: `Generated on: ${new Date().toLocaleString("en-IN")}`,
                italics: true,
                size: 18,
                color: "666666",
              }),
            ],
          }),
          new Paragraph({ children: [] }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [headerRow, ...bodyRows],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  downloadBlob(blob, `${sanitizeFileName(fileName)}.docx`);
};

export const exportTableToCsv = ({ title, fileName, columns, rows }: ExportTableOptions) => {
  const escape = (value: string) => `"${String(value).replace(/"/g, '""')}"`;
  const csv = [
    escape(title),
    "",
    columns.map(escape).join(","),
    ...rows.map((row) => row.map(escape).join(",")),
  ].join("\r\n");
  downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8;" }), `${sanitizeFileName(fileName)}.csv`);
};

export type ExportFormat = "pdf" | "excel" | "word" | "csv";

export const runTableExport = async (format: ExportFormat, options: ExportTableOptions) => {
  switch (format) {
    case "pdf":
      exportTableToPdf(options);
      break;
    case "excel":
      exportTableToExcel(options);
      break;
    case "word":
      await exportTableToWord(options);
      break;
    case "csv":
      exportTableToCsv(options);
      break;
  }
};
