import { jsPDF } from 'jspdf';
import { GroceryItem, MeasurementSystem, Recipe } from '../types';
import {
  convertIngredientForSystem,
  convertTemperaturesInText,
  formatAmount,
  formatDuration,
} from './measurements';

function sanitizePdfText(input: string): string {
  return (input || '')
    .replace(/½/g, '1/2')
    .replace(/¼/g, '1/4')
    .replace(/¾/g, '3/4')
    .replace(/⅓/g, '1/3')
    .replace(/⅔/g, '2/3')
    .replace(/⅛/g, '1/8')
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/•/g, '-')
    // Keep printable Latin-1 characters (includes Italian accented vowels and °)
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function slugifyFilename(title: string): string {
  return (
    title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'ricetta'
  );
}

async function loadImageForPdf(
  src?: string
): Promise<{ dataUrl: string; width: number; height: number } | null> {
  if (!src) return null;
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Image load failed'));
      img.src = src;
    });
    const maxW = 900;
    const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return { dataUrl: canvas.toDataURL('image/jpeg', 0.86), width: w, height: h };
  } catch {
    return null;
  }
}

function addFooters(doc: jsPDF) {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const dateStr = new Date().toLocaleDateString('it-IT');

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(232, 226, 217);
    doc.setLineWidth(0.3);
    doc.line(16, pageHeight - 14, pageWidth - 16, pageHeight - 14);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(120, 114, 108);
    doc.text(`Ricetta di Le ricette di Barbara  -  ${dateStr}`, 16, pageHeight - 9);
    doc.text(`Pagina ${i} di ${totalPages}`, pageWidth - 16, pageHeight - 9, {
      align: 'right',
    });
  }
}

async function renderRecipePages(
  doc: jsPDF,
  recipe: Recipe,
  servings: number,
  system: MeasurementSystem,
  isFirstPage: boolean
) {
  if (!isFirstPage) doc.addPage();

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const maxY = pageHeight - 20;

  let y = 0;

  const ensureSpace = (needed: number) => {
    if (y + needed > maxY) {
      doc.addPage();
      y = 18;
    }
  };

  // Top Brand Bar
  doc.setFillColor(26, 23, 30);
  doc.rect(0, 0, pageWidth, 16, 'F');
  doc.setFillColor(217, 93, 57);
  doc.rect(0, 16, pageWidth, 1.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text('LE RICETTE DI BARBARA', margin, 10.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(210, 204, 198);
  doc.text('Scheda Ricetta', pageWidth - margin, 10.5, { align: 'right' });

  y = 26;

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(26, 23, 30);
  const titleLines = doc.splitTextToSize(sanitizePdfText(recipe.title), contentWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 8 + 2;

  // Description
  if (recipe.description) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(10);
    doc.setTextColor(108, 102, 96);
    const descLines = doc.splitTextToSize(sanitizePdfText(recipe.description), contentWidth);
    doc.text(descLines, margin, y);
    y += descLines.length * 4.8 + 3;
  }

  // Source URL if present
  if (recipe.sourceUrl) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(217, 93, 57);
    const srcText = sanitizePdfText(`Fonte: ${recipe.sourceName || recipe.sourceUrl}`);
    doc.text(srcText, margin, y);
    y += 5;
  }

  // Optional Hero Photo + Metadata side-by-side or stacked
  const imgData = await loadImageForPdf(recipe.image);
  const metaItems = [
    `Preparazione: ${formatDuration(recipe.prepMinutes)}`,
    `Cottura: ${formatDuration(recipe.cookMinutes)}`,
    `Totale: ${formatDuration(recipe.totalMinutes)}`,
    `Porzioni: ${servings}`,
    `Misure: Metriche (g, ml, °C)`,
  ];

  if (imgData) {
    const targetH = 48;
    const aspect = imgData.width / imgData.height;
    const targetW = Math.min(72, targetH * aspect);
    const actualH = targetW / aspect;

    doc.addImage(imgData.dataUrl, 'JPEG', margin, y, targetW, Math.min(54, actualH));

    // Metadata box to the right of image
    const boxX = margin + targetW + 6;
    const boxW = contentWidth - targetW - 6;
    const boxH = Math.min(54, Math.max(actualH, 42));
    doc.setFillColor(248, 245, 240);
    doc.setDrawColor(232, 226, 217);
    doc.roundedRect(boxX, y, boxW, boxH, 3, 3, 'FD');

    let my = y + 7;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(217, 93, 57);
    doc.text('INFORMAZIONI', boxX + 4, my);
    my += 5.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(40, 36, 44);
    for (const line of metaItems) {
      const wrapped = doc.splitTextToSize(sanitizePdfText(line), boxW - 8);
      if (my + wrapped.length * 4.4 <= y + boxH - 2) {
        doc.text(wrapped, boxX + 4, my);
        my += wrapped.length * 4.6 + 1;
      }
    }

    y += Math.max(Math.min(54, actualH), boxH) + 8;
  } else {
    doc.setFillColor(248, 245, 240);
    doc.setDrawColor(232, 226, 217);
    doc.roundedRect(margin, y, contentWidth, 18, 3, 3, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(40, 36, 44);
    doc.text(sanitizePdfText(metaItems.slice(0, 4).join('   |   ')), margin + 4, y + 10);
    y += 24;
  }

  // INGREDIENTS SECTION
  const multiplier = servings / Math.max(1, recipe.servings);

  ensureSpace(16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(26, 23, 30);
  doc.text('Ingredienti', margin, y);
  doc.setDrawColor(217, 93, 57);
  doc.setLineWidth(0.6);
  doc.line(margin, y + 2, margin + 28, y + 2);
  y += 8;

  for (const sec of recipe.ingredientSections) {
    if (sec.title) {
      ensureSpace(9);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(217, 93, 57);
      doc.text(sanitizePdfText(sec.title.toUpperCase()), margin, y);
      y += 5.5;
    }
    for (const ing of sec.ingredients) {
      const scaled = ing.amount !== null ? ing.amount * multiplier : null;
      const conv = convertIngredientForSystem(scaled, ing.unit, system, ing.name);
      const qtyStr = [formatAmount(conv.amount), conv.unit].filter(Boolean).join(' ');
      const fullLine = sanitizePdfText(
        `${qtyStr ? qtyStr + ' ' : ''}${ing.name}${ing.note ? ', ' + ing.note : ''}`
      );
      const wrapped = doc.splitTextToSize(fullLine, contentWidth - 7);
      ensureSpace(wrapped.length * 4.8 + 2);

      // Small checkbox square
      doc.setDrawColor(160, 154, 148);
      doc.setLineWidth(0.3);
      doc.rect(margin, y - 3.1, 3.2, 3.2);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(26, 23, 30);
      doc.text(wrapped, margin + 6, y);
      y += wrapped.length * 4.8 + 1.8;
    }
    y += 2;
  }

  y += 3;

  // INSTRUCTIONS SECTION
  ensureSpace(18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(26, 23, 30);
  doc.text('Preparazione', margin, y);
  doc.setDrawColor(217, 93, 57);
  doc.setLineWidth(0.6);
  doc.line(margin, y + 2, margin + 32, y + 2);
  y += 8;

  for (const sec of recipe.instructionSections) {
    if (sec.title) {
      ensureSpace(9);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(217, 93, 57);
      doc.text(sanitizePdfText(sec.title.toUpperCase()), margin, y);
      y += 5.5;
    }
    sec.steps.forEach((step, idx) => {
      const stepText = sanitizePdfText(convertTemperaturesInText(step.text, system));
      const wrapped = doc.splitTextToSize(stepText, contentWidth - 10);
      ensureSpace(wrapped.length * 5 + 4);

      // Number circle
      doc.setFillColor(243, 239, 232);
      doc.circle(margin + 3.2, y - 1.2, 3.2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(217, 93, 57);
      doc.text(String(idx + 1), margin + 3.2, y - 0.1, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(26, 23, 30);
      doc.text(wrapped, margin + 9.5, y);
      y += wrapped.length * 5 + 3.5;
    });
    y += 2;
  }

  // PERSONAL NOTES
  if (recipe.notes && recipe.notes.trim()) {
    const noteLines = doc.splitTextToSize(sanitizePdfText(recipe.notes), contentWidth - 8);
    const boxH = noteLines.length * 4.8 + 11;
    ensureSpace(boxH + 4);
    doc.setFillColor(253, 240, 236);
    doc.setDrawColor(235, 198, 186);
    doc.roundedRect(margin, y, contentWidth, boxH, 3, 3, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(217, 93, 57);
    doc.text('Le tue note', margin + 4, y + 6.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(40, 36, 44);
    doc.text(noteLines, margin + 4, y + 12);
    y += boxH + 4;
  }
}

export async function exportRecipeToPdf(
  recipe: Recipe,
  servings: number,
  system: MeasurementSystem
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  await renderRecipePages(doc, recipe, servings, system, true);
  addFooters(doc);
  doc.save(`${slugifyFilename(recipe.title)}.pdf`);
}

export async function exportCookbookToPdf(
  cookbookTitle: string,
  recipes: Recipe[],
  system: MeasurementSystem
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 16;

  // Cover page
  doc.setFillColor(26, 23, 30);
  doc.rect(0, 0, pageWidth, 85, 'F');
  doc.setFillColor(217, 93, 57);
  doc.rect(0, 85, pageWidth, 2.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(217, 93, 57);
  doc.text('RICETTARIO — LE RICETTE DI BARBARA', margin, 30);

  doc.setFontSize(26);
  doc.setTextColor(255, 255, 255);
  const titleLines = doc.splitTextToSize(sanitizePdfText(cookbookTitle), pageWidth - margin * 2);
  doc.text(titleLines, margin, 46);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(200, 195, 190);
  doc.text(
    `${recipes.length} ${recipes.length === 1 ? 'ricetta' : 'ricette'}  -  Esportato il ${new Date().toLocaleDateString('it-IT')}`,
    margin,
    74
  );

  // Table of contents
  let y = 104;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(26, 23, 30);
  doc.text('Indice delle ricette', margin, y);
  y += 9;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  recipes.forEach((r, idx) => {
    if (y > 272) return;
    doc.setTextColor(26, 23, 30);
    doc.text(sanitizePdfText(`${idx + 1}. ${r.title}`), margin, y);
    doc.setTextColor(120, 114, 108);
    doc.text(formatDuration(r.totalMinutes), pageWidth - margin, y, { align: 'right' });
    y += 7;
  });

  for (const r of recipes) {
    await renderRecipePages(doc, r, r.servings, system, false);
  }

  addFooters(doc);
  doc.save(`ricettario-${slugifyFilename(cookbookTitle)}.pdf`);
}

export function exportGroceriesToPdf(
  groups: { label: string; items: GroceryItem[] }[]
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const maxY = pageHeight - 20;

  doc.setFillColor(26, 23, 30);
  doc.rect(0, 0, pageWidth, 20, 'F');
  doc.setFillColor(217, 93, 57);
  doc.rect(0, 20, pageWidth, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text('Lista della spesa - Le ricette di Barbara', margin, 13);

  let y = 32;
  const ensureSpace = (needed: number) => {
    if (y + needed > maxY) {
      doc.addPage();
      y = 18;
    }
  };

  for (const g of groups) {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(217, 93, 57);
    doc.text(sanitizePdfText(g.label.toUpperCase()), margin, y);
    y += 6.5;

    for (const item of g.items) {
      const qty = [formatAmount(item.amount), item.unit].filter(Boolean).join(' ');
      const line = sanitizePdfText(
        `${qty ? qty + ' ' : ''}${item.name}${item.note ? ' (' + item.note + ')' : ''}`
      );
      const wrapped = doc.splitTextToSize(line, contentWidth - 8);
      ensureSpace(wrapped.length * 5 + 2);

      doc.setDrawColor(140, 134, 128);
      doc.setLineWidth(0.35);
      doc.rect(margin, y - 3.2, 3.5, 3.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(26, 23, 30);
      doc.text(wrapped, margin + 6.5, y);
      y += wrapped.length * 5 + 2;
    }
    y += 4;
  }

  addFooters(doc);
  doc.save(`lista-della-spesa-${new Date().toISOString().slice(0, 10)}.pdf`);
}
