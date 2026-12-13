import { useState } from 'react';
import { AgreementDocument, LeaseAgreementFormData, emptyLeaseForm } from '../../types/agreements';
import { agreementService } from '../../services/agreementService';
import { Field, PartyFields, StepProgress, TextArea, TextInput } from '../../components/agreements/formFields';
import { buildLeaseAgreementHtml, printAgreementHtml } from '../../lib/agreementContent';
import { downloadLeaseAgreementPdf } from '../../lib/agreementPdf';
import { BackButton } from '../../components/common/BackButton';

const STEPS = [
  'Parties',
  'Property',
  'Duration',
  'Financials',
  'Use & Maintenance',
  'Restrictions',
  'Termination',
  'Disputes',
  'Preview'
];

type Props = {
  role: 'owner' | 'tenant';
  userId: string;
  document: AgreementDocument | null;
  propertyTitle: string;
  propertyId?: string | null;
  acceptedTenants: { tenantId: string; label: string; email?: string }[];
  onClose: () => void;
  onToast: (msg: string) => void;
};

export function LeaseAgreementWizard({
  role,
  userId,
  document: initialDoc,
  propertyTitle,
  propertyId = null,
  acceptedTenants,
  onClose,
  onToast
}: Props) {
  const [step, setStep] = useState(0);
  const [data, setData] = useState<LeaseAgreementFormData>(initialDoc?.leaseData ?? emptyLeaseForm());
  const [docId, setDocId] = useState(initialDoc?.id ?? '');
  const [selectedTenant, setSelectedTenant] = useState(initialDoc?.tenantId ?? '');
  const [saving, setSaving] = useState(false);

  const isOwner = role === 'owner';
  const isTenant = role === 'tenant';
  const canEditOwnerSections = isOwner && (!initialDoc || initialDoc.status === 'owner_draft');
  const canEditTenantParty = isTenant && initialDoc?.status === 'pending_tenant';
  const isCompleted = initialDoc?.status === 'completed';
  const showPreview = step === STEPS.length - 1;

  const persist = async () => {
    if (!docId && isOwner) {
      const id = await agreementService.createAgreement({
        type: 'lease',
        ownerId: userId,
        propertyId: initialDoc?.propertyId ?? propertyId,
        propertyTitle,
        leaseData: data
      });
      setDocId(id);
      return id;
    }
    if (docId) await agreementService.updateAgreement(docId, { leaseData: data });
    return docId;
  };

  const handleSendToTenant = async () => {
    if (!selectedTenant) {
      onToast('Select a tenant from your accepted rental requests.');
      return;
    }
    setSaving(true);
    try {
      const id = docId || (await persist());
      const tenant = acceptedTenants.find(t => t.tenantId === selectedTenant);
      await agreementService.sendToTenant(id, selectedTenant, tenant?.email);
      onToast('Lease deed sent to tenant.');
      onClose();
    } catch {
      onToast('Could not send agreement.');
    } finally {
      setSaving(false);
    }
  };

  const handleTenantSubmit = async () => {
    if (!data.lessee.name || !data.lessee.contact) {
      onToast('Please fill your name and contact details.');
      return;
    }
    setSaving(true);
    try {
      await persist();
      if (docId) await agreementService.markCompleted(docId);
      onToast('Lease agreement completed.');
      onClose();
    } catch {
      onToast('Could not save.');
    } finally {
      setSaving(false);
    }
  };

  const renderStep = () => {
    if (showPreview) {
      const html = buildLeaseAgreementHtml(data, propertyTitle);
      return (
        <div className="stack small-gap">
          <div className="agreement-preview-frame" dangerouslySetInnerHTML={{ __html: html.replace(/<\/?html[^>]*>|<\/?head[^>]*>|<\/?body[^>]*>/gi, '') }} />
          <div className="row-actions wrap">
            <button type="button" className="btn btn-ghost" onClick={() => printAgreementHtml(html)}>Print</button>
            <button type="button" className="btn btn-primary" onClick={() => downloadLeaseAgreementPdf(data, propertyTitle)}>Download PDF</button>
          </div>
        </div>
      );
    }

    if (isTenant && step === 0) {
      return (
        <PartyFields
          title="Lessee details (you)"
          party={data.lessee}
          onChange={lessee => setData({ ...data, lessee })}
        />
      );
    }

    switch (step) {
      case 0:
        return (
          <div className="stack small-gap">
            <PartyFields title="Lessor details" party={data.lessor} onChange={lessor => setData({ ...data, lessor })} disabled={!canEditOwnerSections} />
            <PartyFields title="Lessee details" party={data.lessee} onChange={lessee => setData({ ...data, lessee })} disabled={isOwner && canEditOwnerSections} />
            {isOwner && acceptedTenants.length > 0 && (
              <Field label="Send to tenant">
                <select value={selectedTenant} onChange={e => setSelectedTenant(e.target.value)}>
                  <option value="">Select accepted tenant</option>
                  {acceptedTenants.map(t => (
                    <option key={t.tenantId} value={t.tenantId}>{t.label}</option>
                  ))}
                </select>
              </Field>
            )}
          </div>
        );
      case 1:
        return (
          <div className="stack small-gap">
            <Field label="Property address"><TextArea value={data.propertyAddress} onChange={v => setData({ ...data, propertyAddress: v })} disabled={!canEditOwnerSections} /></Field>
            <div className="field-row">
              <Field label="Area (sq. ft.)"><TextInput value={data.propertyArea} onChange={v => setData({ ...data, propertyArea: v })} disabled={!canEditOwnerSections} /></Field>
              <Field label="Floor"><TextInput value={data.floor} onChange={v => setData({ ...data, floor: v })} disabled={!canEditOwnerSections} /></Field>
            </div>
            <Field label="Property type"><TextInput value={data.propertyType} onChange={v => setData({ ...data, propertyType: v })} disabled={!canEditOwnerSections} /></Field>
          </div>
        );
      case 2:
        return (
          <div className="stack small-gap">
            <div className="field-row">
              <Field label="Start date"><TextInput type="date" value={data.startDate} onChange={v => setData({ ...data, startDate: v })} disabled={!canEditOwnerSections} /></Field>
              <Field label="End date"><TextInput type="date" value={data.endDate} onChange={v => setData({ ...data, endDate: v })} disabled={!canEditOwnerSections} /></Field>
            </div>
            <Field label="Lock-in period"><TextInput value={data.lockInPeriod} onChange={v => setData({ ...data, lockInPeriod: v })} disabled={!canEditOwnerSections} /></Field>
          </div>
        );
      case 3:
        return (
          <div className="stack small-gap">
            <Field label="Lease amount (₹)"><TextInput value={data.leaseAmount} onChange={v => setData({ ...data, leaseAmount: v })} disabled={!canEditOwnerSections} /></Field>
            <Field label="Deposit (₹)"><TextInput value={data.deposit} onChange={v => setData({ ...data, deposit: v })} disabled={!canEditOwnerSections} /></Field>
            <Field label="Advance (₹)"><TextInput value={data.advance} onChange={v => setData({ ...data, advance: v })} disabled={!canEditOwnerSections} /></Field>
            <Field label="Escalation (%)"><TextInput value={data.escalationPercent} onChange={v => setData({ ...data, escalationPercent: v })} disabled={!canEditOwnerSections} /></Field>
            <Field label="Due date (day)"><TextInput value={data.dueDate} onChange={v => setData({ ...data, dueDate: v })} disabled={!canEditOwnerSections} /></Field>
            <Field label="Late fee"><TextInput value={data.lateFee} onChange={v => setData({ ...data, lateFee: v })} disabled={!canEditOwnerSections} /></Field>
          </div>
        );
      case 4:
        return (
          <div className="stack small-gap">
            <Field label="Permitted use"><TextArea value={data.permittedUse} onChange={v => setData({ ...data, permittedUse: v })} disabled={!canEditOwnerSections} /></Field>
            <Field label="Maintenance terms"><TextArea value={data.maintenanceTerms} onChange={v => setData({ ...data, maintenanceTerms: v })} disabled={!canEditOwnerSections} /></Field>
          </div>
        );
      case 5:
        return (
          <div className="stack small-gap">
            <Field label="Subletting"><TextInput value={data.subletting} onChange={v => setData({ ...data, subletting: v })} disabled={!canEditOwnerSections} /></Field>
            <Field label="Alterations"><TextInput value={data.alterations} onChange={v => setData({ ...data, alterations: v })} disabled={!canEditOwnerSections} /></Field>
          </div>
        );
      case 6:
        return (
          <div className="stack small-gap">
            <Field label="Notice period"><TextInput value={data.noticePeriod} onChange={v => setData({ ...data, noticePeriod: v })} disabled={!canEditOwnerSections} /></Field>
            <Field label="Breach conditions"><TextArea value={data.breachConditions} onChange={v => setData({ ...data, breachConditions: v })} disabled={!canEditOwnerSections} /></Field>
            <Field label="Early exit fee"><TextArea value={data.earlyExitFee} onChange={v => setData({ ...data, earlyExitFee: v })} disabled={!canEditOwnerSections} /></Field>
          </div>
        );
      case 7:
        return (
          <div className="stack small-gap">
            <Field label="Jurisdiction"><TextInput value={data.jurisdiction} onChange={v => setData({ ...data, jurisdiction: v })} disabled={!canEditOwnerSections} /></Field>
            <Field label="Arbitration"><TextArea value={data.arbitration} onChange={v => setData({ ...data, arbitration: v })} disabled={!canEditOwnerSections} /></Field>
            <div className="field-row">
              <Field label="Place"><TextInput value={data.executionPlace} onChange={v => setData({ ...data, executionPlace: v })} disabled={!canEditOwnerSections && !canEditTenantParty} /></Field>
              <Field label="Date"><TextInput type="date" value={data.executionDate} onChange={v => setData({ ...data, executionDate: v })} disabled={!canEditOwnerSections && !canEditTenantParty} /></Field>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  if (isTenant) {
    return (
      <div className="dash-card tab-content">
        <div className="dash-card-header">
          <BackButton label="Back" onBack={onClose} />
          <h2>Complete lease deed</h2>
        </div>
        <StepProgress steps={['Your details', 'Preview & PDF']} current={showPreview ? 1 : 0} />
        {renderStep()}
        <div className="row-actions mt-2">
          {showPreview && (
            <>
              {!isCompleted && (
                <button type="button" className="btn btn-primary" onClick={handleTenantSubmit} disabled={saving}>
                  {saving ? 'Saving…' : 'Submit & finish'}
                </button>
              )}
            </>
          )}
          {!showPreview && (
            <button type="button" className="btn btn-primary" onClick={async () => { setSaving(true); await persist(); setStep(STEPS.length - 1); setSaving(false); }} disabled={saving}>
              Preview agreement
            </button>
          )}
          {showPreview && step > 0 && (
            <button type="button" className="btn btn-ghost" onClick={() => setStep(0)}>Edit details</button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="dash-card tab-content">
      <div className="dash-card-header">
        <BackButton label="Back" onBack={onClose} />
        <h2>Lease agreement generator</h2>
      </div>
      <p className="muted small">Print-ready deed with numbered clauses, witness blocks, and stamp duty note.</p>
      <StepProgress steps={STEPS} current={step} />
      {renderStep()}
      <div className="row-actions mt-2">
        {step > 0 && <button type="button" className="btn btn-ghost" onClick={() => setStep(s => s - 1)}>Previous</button>}
        {step < STEPS.length - 1 && (
          <button type="button" className="btn btn-primary" onClick={async () => { setSaving(true); await persist(); setStep(s => s + 1); setSaving(false); }} disabled={saving}>
            {saving ? 'Saving…' : 'Next'}
          </button>
        )}
        {showPreview && (
          <>
            <button type="button" className="btn btn-ghost" onClick={() => printAgreementHtml(buildLeaseAgreementHtml(data, propertyTitle))}>Print</button>
            <button type="button" className="btn btn-ghost" onClick={() => downloadLeaseAgreementPdf(data, propertyTitle)}>Download PDF</button>
            <button type="button" className="btn btn-primary" onClick={handleSendToTenant} disabled={saving}>
              {saving ? 'Sending…' : 'Send to tenant'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
