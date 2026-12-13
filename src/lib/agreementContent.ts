import { LeaseAgreementFormData, RentalAgreementFormData } from '../types/agreements';

const STAMP_DUTY_NOTE = `
<p class="stamp-note"><strong>Stamp Duty & Registration (India):</strong> This agreement is subject to applicable stamp duty under the Indian Stamp Act, 1899 (as amended by respective State Stamp Acts). For residential leave and licence / tenancy in most states, stamp duty is typically payable on the average annual rent or as per state-specific e-Stamp schedules. Lease deeds for terms exceeding 11 months generally require registration under the Registration Act, 1908. Parties are advised to consult a local advocate and use the state e-Stamp / SHCIL portal before execution. Unstamped or under-stamped instruments may be inadmissible as evidence and attract penalties.</p>
`;

const partyBlock = (label: string, p: { name: string; contact: string; idType: string; idNumber: string; address: string }) => `
  <p><strong>${label}:</strong> ${p.name || '________________'}</p>
  <p>Contact: ${p.contact || '—'} | ${p.idType || 'ID'}: ${p.idNumber || '—'}</p>
  <p>Address: ${p.address || '—'}</p>
`;

export function buildRentalAgreementHtml(data: RentalAgreementFormData, propertyTitle?: string): string {
  return `
<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Rental Agreement</title>
<style>
  body { font-family: 'Times New Roman', Georgia, serif; font-size: 11pt; line-height: 1.55; color: #111; max-width: 800px; margin: 24px auto; padding: 0 24px; }
  h1 { text-align: center; font-size: 16pt; text-transform: uppercase; margin-bottom: 8px; }
  h2 { font-size: 12pt; margin-top: 20px; border-bottom: 1px solid #ccc; padding-bottom: 4px; }
  .meta { text-align: center; font-size: 10pt; color: #444; margin-bottom: 24px; }
  p { margin: 8px 0; text-align: justify; }
  .sign-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 48px; margin-top: 48px; }
  .sign-line { border-top: 1px solid #000; margin-top: 48px; padding-top: 6px; font-size: 10pt; }
  .stamp-note { background: #fffbeb; border: 1px solid #f59e0b; padding: 12px; font-size: 9.5pt; margin-top: 24px; }
  @media print { body { margin: 0; } }
</style></head><body>
  <h1>Leave and Licence / Rental Agreement</h1>
  <p class="meta">Property: ${propertyTitle || data.propertyAddress || 'As described below'} | Executed at: ${data.executionPlace || '_______________'} on ${data.executionDate || '_______________'}</p>

  <h2>1. Parties</h2>
  ${partyBlock('Landlord / Licensor', data.landlord)}
  ${partyBlock('Tenant / Licensee', data.tenant)}

  <h2>2. Property Description</h2>
  <p>The premises situated at <strong>${data.propertyAddress || '—'}</strong>, type: ${data.propertyType || '—'}, super built-up / carpet area: ${data.area || '—'} sq. ft., furnishing: ${data.furnishing || '—'}.</p>
  <p><strong>Inventory / Fixtures:</strong> ${data.inventory || 'As per annexure / handover memo at possession.'}</p>

  <h2>3. Term of Tenancy</h2>
  <p>Commencement: <strong>${data.startDate || '—'}</strong> | Expiry: <strong>${data.endDate || '—'}</strong> | Type: ${data.tenancyType || 'Monthly'} tenancy.</p>
  <p>Lock-in period: ${data.lockInMonths || '—'} months. Renewal: ${data.renewalTerms || '—'}.</p>

  <h2>4. Rent & Financial Terms</h2>
  <p>Monthly rent: <strong>₹ ${data.rentAmount || '—'}</strong>, payable on or before the <strong>${data.rentDueDate || '—'}</strong> day of each month.</p>
  <p>Security deposit: ₹ ${data.deposit || '—'}. Late payment charge: ${data.lateFee || '—'}. Annual escalation: ${data.escalationPercent || '—'}% (unless otherwise agreed in writing).</p>

  <h2>5. Utilities & Maintenance</h2>
  <p>Electricity: ${data.electricity || '—'}. Water: ${data.water || '—'}. Gas: ${data.gas || '—'}.</p>
  <p>Maintenance: ${data.maintenanceResponsibility || '—'}. ${data.otherUtilities ? `Other: ${data.otherUtilities}` : ''}</p>

  <h2>6. House Rules</h2>
  <p>Pets: ${data.pets || '—'}. Smoking: ${data.smoking || '—'}. Subletting: ${data.subletting || '—'}. Parking: ${data.parking || '—'}.</p>

  <h2>7. Termination</h2>
  <p>Notice period: ${data.noticePeriod || '—'}. Early vacation / exit penalty: ${data.earlyExitPenalty || '—'}.</p>
  <p>Upon termination, the Tenant shall hand over peaceful vacant possession; deposit shall be refunded after deduction of lawful dues within 15–30 days as per local practice.</p>

  <h2>8. General</h2>
  <p>This agreement is governed by the laws of India. Disputes shall be subject to courts at the place of the property. The Tenant shall use the premises for residential purposes only and comply with society bye-laws.</p>

  ${STAMP_DUTY_NOTE}

  <div class="sign-grid">
    <div><div class="sign-line">Landlord / Licensor<br/>Signature & Date</div></div>
    <div><div class="sign-line">Tenant / Licensee<br/>Signature & Date</div></div>
  </div>
  <p style="margin-top:32px;font-size:10pt;">Witness 1: _________________________ &nbsp;&nbsp; Witness 2: _________________________</p>
</body></html>`;
}

export function buildLeaseAgreementHtml(data: LeaseAgreementFormData, propertyTitle?: string): string {
  const clauses = [
    `This Deed of Lease ("Agreement") is made at ${data.executionPlace || '_______________'} on ${data.executionDate || '_______________'} between ${data.lessor.name || 'the Lessor'} ("Lessor") and ${data.lessee.name || 'the Lessee'} ("Lessee").`,
    `The Lessor is the absolute owner / authorised lessor of the premises described as: ${data.propertyAddress || '—'}, ${data.propertyType || ''}, Floor: ${data.floor || '—'}, Area: ${data.propertyArea || '—'} sq. ft. ("Demised Premises").`,
    `The Lessee shall use the Demised Premises only for: ${data.permittedUse || 'permitted use as stated'}.`,
    `Lease term shall commence on ${data.startDate || '—'} and expire on ${data.endDate || '—'}, subject to lock-in of ${data.lockInPeriod || '—'}.`,
    `Lease rent / consideration: ₹ ${data.leaseAmount || '—'} payable on or before the ${data.dueDate || '—'} day of each month / period. Security deposit: ₹ ${data.deposit || '—'}. Advance (if any): ₹ ${data.advance || '—'}.`,
    `Delayed payment shall attract: ${data.lateFee || 'statutory / agreed interest'}. Annual escalation: ${data.escalationPercent || '—'}% on expiry of each lease year unless otherwise agreed.`,
    `Maintenance: ${data.maintenanceTerms || '—'}.`,
    `Subletting / assignment: ${data.subletting || '—'}. Alterations: ${data.alterations || '—'}.`,
    `Termination: Either party may terminate with ${data.noticePeriod || '—'} prior written notice after lock-in, subject to breach provisions: ${data.breachConditions || '—'}. Early termination fee: ${data.earlyExitFee || '—'}.`,
    `Dispute resolution: ${data.arbitration || '—'}. Subject to jurisdiction of ${data.jurisdiction || 'courts at property location'}.`,
    `The Lessee shall comply with all municipal, society, and environmental laws. Indemnity, insurance, and force majeure shall be as per applicable Indian contract law.`,
    `This Lease constitutes the entire agreement. Amendments must be in writing signed by both parties.`
  ];

  const clauseHtml = clauses
    .map((c, i) => `<p><strong>${i + 1}.</strong> ${c}</p>`)
    .join('');

  return `
<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Lease Deed</title>
<style>
  body { font-family: 'Times New Roman', Georgia, serif; font-size: 11pt; line-height: 1.55; color: #111; max-width: 800px; margin: 24px auto; padding: 0 24px; }
  h1 { text-align: center; font-size: 16pt; text-transform: uppercase; }
  h2 { font-size: 12pt; margin-top: 20px; }
  p { margin: 10px 0; text-align: justify; }
  .sign-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 40px; }
  .sign-line { border-top: 1px solid #000; margin-top: 50px; padding-top: 6px; font-size: 10pt; }
  .stamp-note { background: #fffbeb; border: 1px solid #f59e0b; padding: 12px; font-size: 9.5pt; margin-top: 20px; }
  @media print { body { margin: 0; } }
</style></head><body>
  <h1>Deed of Lease</h1>
  <p style="text-align:center;font-size:10pt;">${propertyTitle ? `Property: ${propertyTitle}` : ''}</p>

  <h2>Schedule — Parties</h2>
  ${partyBlock('Lessor', data.lessor)}
  ${partyBlock('Lessee', data.lessee)}

  <h2>Articles</h2>
  ${clauseHtml}

  ${STAMP_DUTY_NOTE}

  <p>IN WITNESS WHEREOF the parties have executed this Deed on the date first above written.</p>
  <div class="sign-grid">
    <div><div class="sign-line">Lessor<br/>Signature & Date</div></div>
    <div><div class="sign-line">Lessee<br/>Signature & Date</div></div>
  </div>
  <p style="margin-top:28px;font-size:10pt;"><strong>Witness 1:</strong> Name _________________ Signature _________________</p>
  <p style="font-size:10pt;"><strong>Witness 2:</strong> Name _________________ Signature _________________</p>
  <p style="font-size:10pt;margin-top:16px;">Place: ${data.executionPlace || '_______________'} &nbsp; Date: ${data.executionDate || '_______________'}</p>
</body></html>`;
}

export function printAgreementHtml(html: string) {
  const w = window.open('', '_blank');
  if (!w) {
    alert('Please allow pop-ups to print the agreement.');
    return;
  }
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 400);
}
