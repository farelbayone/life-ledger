/** Client-side only: extracts text lines from a PDF. The file never leaves the browser. */
export async function extractPdfLines(file: File): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const lines: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const content = await (await doc.getPage(p)).getTextContent();
    const byY = new Map<number, { x: number; s: string }[]>();
    for (const it of content.items) {
      if (!("str" in it) || !it.str.trim()) continue;
      const y = Math.round(it.transform[5]);
      byY.set(y, [...(byY.get(y) ?? []), { x: it.transform[4], s: it.str }]);
    }
    [...byY.entries()].sort((a, b) => b[0] - a[0]).forEach(([, xs]) => lines.push(xs.sort((a, b) => a.x - b.x).map((i) => i.s).join(" ")));
  }
  return lines;
}
