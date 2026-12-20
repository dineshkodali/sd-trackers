/**
 * Word and Excel files shown and edited inside the app (no download needed).
 * - Excel: read with SheetJS into plain cell text, edited as a grid, written back as .xlsx.
 * - Word: read with mammoth into simple HTML (sanitised), edited in place, written back as a simple .docx
 *   (headings, paragraphs, bold / italic, lists). Pictures and complex layout are simplified when saved.
 */

export type OfficeKind = 'excel' | 'word';

export function officeKindOf(name?: string, mime?: string): OfficeKind | null {
  const ext = (name || '').split('.').pop()?.toLowerCase() || '';
  const m = (mime || '').toLowerCase();
  if (['xlsx', 'xls', 'csv'].includes(ext) || m.includes('spreadsheet') || m.includes('ms-excel') || m === 'text/csv') return 'excel';
  if (ext === 'docx' || m.includes('wordprocessingml')) return 'word';
  return null;
}

export interface SheetGrid { name: string; rows: string[][] }

const cellText = (v: unknown) => (v === null || v === undefined ? '' : String(v));

export async function readWorkbook(bytes: ArrayBuffer): Promise<SheetGrid[]> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(bytes, { type: 'array', cellDates: true });
  return wb.SheetNames.map(name => {
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, raw: false, defval: '' }) as unknown[][];
    const rows = aoa.map(r => r.map(cellText));
    const width = rows.reduce((m, r) => Math.max(m, r.length), 0);
    return { name, rows: rows.map(r => Array.from({ length: width }, (_, i) => r[i] ?? '')) };
  });
}

export async function writeWorkbook(sheets: SheetGrid[]): Promise<Blob> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  sheets.forEach(s => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(s.rows), s.name.slice(0, 31) || 'Sheet'));
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

const ALLOWED_TAGS = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'STRONG', 'B', 'EM', 'I', 'U', 'BR', 'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'SPAN', 'DIV', 'A']);

/** Keeps only plain formatting tags: no script, no styles, no event handlers, no pictures, no unsafe links. */
export function sanitizeWordHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const walk = (node: Element) => {
    Array.from(node.children).forEach(child => {
      if (!ALLOWED_TAGS.has(child.tagName)) { child.remove(); return; }
      Array.from(child.attributes).forEach(a => {
        const keep = child.tagName === 'A' && a.name === 'href' && /^(https?:|mailto:)/i.test(a.value.trim());
        if (!keep) child.removeAttribute(a.name);
      });
      walk(child);
    });
  };
  walk(doc.body);
  return doc.body.innerHTML;
}

export async function readWordAsHtml(bytes: ArrayBuffer): Promise<string> {
  const mammoth = await import('mammoth');
  const res = await mammoth.convertToHtml({ arrayBuffer: bytes });
  return sanitizeWordHtml(res.value);
}

/** Writes the edited HTML back to a .docx (headings, paragraphs, bold / italic / underline, bullet and numbered lists). */
export async function writeWordFromHtml(html: string): Promise<Blob> {
  const { Document, Packer, Paragraph, TextRun, HeadingLevel } = await import('docx');
  const root = new DOMParser().parseFromString(`<body>${sanitizeWordHtml(html)}</body>`, 'text/html').body;

  const runsOf = (el: Node, fmt: { bold?: boolean; italics?: boolean; underline?: boolean } = {}): InstanceType<typeof TextRun>[] => {
    const out: InstanceType<typeof TextRun>[] = [];
    el.childNodes.forEach(n => {
      if (n.nodeType === Node.TEXT_NODE) {
        if (n.textContent) out.push(new TextRun({ text: n.textContent, bold: fmt.bold, italics: fmt.italics, underline: fmt.underline ? {} : undefined }));
      } else if (n.nodeType === Node.ELEMENT_NODE) {
        const e = n as Element;
        if (e.tagName === 'BR') { out.push(new TextRun({ break: 1 })); return; }
        out.push(...runsOf(e, {
          bold: fmt.bold || e.tagName === 'STRONG' || e.tagName === 'B',
          italics: fmt.italics || e.tagName === 'EM' || e.tagName === 'I',
          underline: fmt.underline || e.tagName === 'U'
        }));
      }
    });
    return out;
  };
  const HEADINGS: Record<string, (typeof HeadingLevel)[keyof typeof HeadingLevel]> = {
    H1: HeadingLevel.HEADING_1, H2: HeadingLevel.HEADING_2, H3: HeadingLevel.HEADING_3,
    H4: HeadingLevel.HEADING_4, H5: HeadingLevel.HEADING_5, H6: HeadingLevel.HEADING_6
  };

  const paragraphs: InstanceType<typeof Paragraph>[] = [];
  const block = (el: Element, listKind?: 'ul' | 'ol', index = 0) => {
    const tag = el.tagName;
    if (tag === 'UL' || tag === 'OL') {
      Array.from(el.children).forEach((li, i) => block(li, tag === 'UL' ? 'ul' : 'ol', i));
    } else if (tag === 'TABLE') {
      el.querySelectorAll('tr').forEach(tr => {
        const cells = Array.from(tr.children).map(c => (c.textContent || '').trim());
        paragraphs.push(new Paragraph({ children: [new TextRun({ text: cells.join('   |   ') })] }));
      });
    } else if (tag === 'LI') {
      const prefix = listKind === 'ol' ? `${index + 1}. ` : '• ';
      paragraphs.push(new Paragraph({ children: [new TextRun({ text: prefix }), ...runsOf(el)], indent: { left: 360 } }));
    } else if (HEADINGS[tag]) {
      paragraphs.push(new Paragraph({ heading: HEADINGS[tag], children: runsOf(el) }));
    } else if (tag === 'DIV' && Array.from(el.children).some(c => ALLOWED_TAGS.has(c.tagName) && ['P', 'UL', 'OL', 'TABLE', 'DIV'].includes(c.tagName))) {
      Array.from(el.children).forEach(c => block(c));
    } else {
      paragraphs.push(new Paragraph({ children: runsOf(el) }));
    }
  };
  Array.from(root.children).forEach(c => block(c));
  if (paragraphs.length === 0) paragraphs.push(new Paragraph({ children: [new TextRun({ text: root.textContent || '' })] }));

  const doc = new Document({ sections: [{ children: paragraphs }] });
  return Packer.toBlob(doc);
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}
