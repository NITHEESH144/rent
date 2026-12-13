import { jsPDF } from 'jspdf';
import { LeaseAgreementFormData, RentalAgreementFormData } from '../types/agreements';
import { buildLeaseAgreementHtml, buildRentalAgreementHtml } from './agreementContent';

function stripHtml(html: string): string {
  const div = document.createElement('div');
  div.innerHTML = html;
  return (div.textContent || div.innerText || '').replace(/\s+/g, ' ').trim();
}

function addWrappedText(doc: jsPDF, text: string, x: number, y: number, maxWidth: number, lineHeight: number): number {
  const lines = doc.splitTextToSize(text, maxWidth);
  lines.forEach((line: string) => {
    if (y > 275) {
      doc.addPage();
      y = 20;
    }
    doc.text(line, x, y);
    y += lineHeight;
  });
  return y;
}

export function downloadRentalAgreementPdf(data: RentalAgreementFormData, propertyTitle?: string) {
  const html = buildRentalAgreementHtml(data, propertyTitle);
  const plain = stripHtml(html);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setFont('times', 'normal');
  doc.setFontSize(11);
  let y = 20;
  doc.setFont('times', 'bold');
  doc.setFontSize(14);
  doc.text('LEAVE AND LICENCE / RENTAL AGREEMENT', 105, y, { align: 'center' });
  y += 12;
  doc.setFont('times', 'normal');
  doc.setFontSize(10);
  y = addWrappedText(doc, plain, 15, y, 180, 5);
  doc.save(`Rental-Agreement-${data.tenant.name || 'draft'}.pdf`);
}

export function downloadLeaseAgreementPdf(data: LeaseAgreementFormData, propertyTitle?: string) {
  const html = buildLeaseAgreementHtml(data, propertyTitle);
  const plain = stripHtml(html);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setFont('times', 'normal');
  doc.setFontSize(11);
  let y = 20;
  doc.setFont('times', 'bold');
  doc.setFontSize(14);
  doc.text('DEED OF LEASE', 105, y, { align: 'center' });
  y += 12;
  doc.setFont('times', 'normal');
  doc.setFontSize(10);
  y = addWrappedText(doc, plain, 15, y, 180, 5);
  doc.save(`Lease-Deed-${data.lessee.name || 'draft'}.pdf`);
}
