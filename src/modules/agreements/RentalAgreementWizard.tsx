import { useState } from 'react';
import { AgreementDocument, RentalAgreementFormData, emptyRentalForm } from '../../types/agreements';
import { agreementService } from '../../services/agreementService';
import { Field, PartyFields, StepProgress, TextArea, TextInput } from '../../components/agreements/formFields';
import { buildRentalAgreementHtml, printAgreementHtml } from '../../lib/agreementContent';
import { downloadRentalAgreementPdf } from '../../lib/agreementPdf';
import { BackButton } from '../../components/common/BackButton';

const STEPS = [
  'Parties',
  'Property',
  'Tenancy',
  'Financials',
  'Utilities',
  'Rules',
  'Termination',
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

export function RentalAgreementWizard({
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
  const [data, setData] = useState<RentalAgreementFormData>(
    initialDoc?.rentalData ?? emptyRentalForm()
  );
  const [docId, setDocId] = useState(initialDoc?.id ?? '');
  const [selectedTenant, setSelectedTenant] = useState(initialDoc?.tenantId ?? '');
  const [saving, setSaving] = useState(false);

  const isOwner = role === 'owner';
  const isTenant = role === 'tenant';
  const canEditOwnerSections = isOwner && (!initialDoc || initialDoc.status === 'owner_draft');
  const canEditTenantParty = isTenant && initialDoc?.status === 'pending_tenant';
  const isCompleted = initialDoc?.status === 'completed';
  const showPreview = step === STEPS.length - 1;

  const persist = async (patch?: Partial<RentalAgreementFormData>) => {
    const merged = { ...data, ...patch };
    setData(merged);
    if (!docId && isOwner) {
      const id = await agreementService.createAgreement({
        type: 'rental',
        ownerId: userId,
        propertyId: initialDoc?.propertyId ?? propertyId,
        propertyTitle,
        rentalData: merged
      });
      setDocId(id);
      return id;
    }
    if (docId) {
      await agreementService.updateAgreement(docId, { rentalData: merged });
    }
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
      onToast('Agreement sent to tenant for their details.');
      onClose();
    } catch {
      onToast('Could not send agreement.');
    } finally {
      setSaving(false);
    }
  };

  const handleTenantSubmit = async () => {
    if (!data.tenant.name || !data.tenant.contact) {
      onToast('Please fill your name and contact details.');
      return;
    }
    setSaving(true);
    try {
      await persist();
      if (docId) await agreementService.markCompleted(docId);
      onToast('Agreement completed. You can download the PDF.');
      onClose();
    } catch {
      onToast('Could not save agreement.');
    } finally {
      setSaving(false);
    }
  };

  const renderStep = () => {
    if (showPreview) {
      const html = buildRentalAgreementHtml(data, propertyTitle);
      return (
        <div className="stack small-gap">
          <div
            className="agreement-preview-frame"
            dangerouslySetInnerHTML={{ __html: html.replace(/<\/?html[^>]*>|<\/?head[^>]*>|<\/?body[^>]*>/gi, '') }}
          />
          <div className="row-actions wrap">
            <button type="button" className="btn btn-ghost" onClick={() => printAgreementHtml(html)}>
              Print
            </button>
            <button type="button" className="btn btn-primary" onClick={() => downloadRentalAgreementPdf(data, propertyTitle)}>
              Download PDF
            </button>
          </div>
        </div>
      );
    }

    if (isTenant && step === 0) {
      return (
        <PartyFields
          title="Tenant / Licensee details (you)"
          party={data.tenant}
          onChange={tenant => setData({ ...data, tenant })}
        />
      );
    }

    switch (step) {
      case 0:
        return (
          <div className="stack small-gap">
            <PartyFields
              title="Landlord details (you)"
              party={data.landlord}
              onChange={landlord => setData({ ...data, landlord })}
              disabled={!canEditOwnerSections}
            />
            <PartyFields
              title="Tenant details (tenant will complete after you send)"
              party={data.tenant}
              onChange={tenant => setData({ ...data, tenant })}
              disabled={canEditOwnerSections}
            />
            {isOwner && canEditOwnerSections && acceptedTenants.length > 0 && (
              <Field label="Send to tenant (after completing wizard)">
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
            <Field label="Property address">
              <TextArea value={data.propertyAddress} onChange={v => setData({ ...data, propertyAddress: v })} disabled={!canEditOwnerSections} />
            </Field>
            <div className="field-row">
              <Field label="Property type">
                <TextInput value={data.propertyType} onChange={v => setData({ ...data, propertyType: v })} disabled={!canEditOwnerSections} />
              </Field>
              <Field label="Area (sq. ft.)">
                <TextInput value={data.area} onChange={v => setData({ ...data, area: v })} disabled={!canEditOwnerSections} />
              </Field>
            </div>
            <Field label="Furnishing">
              <select value={data.furnishing} onChange={e => setData({ ...data, furnishing: e.target.value })} disabled={!canEditOwnerSections}>
                <option>Unfurnished</option>
                <option>Semi-furnished</option>
                <option>Fully furnished</option>
              </select>
            </Field>
            <Field label="Inventory list">
              <TextArea value={data.inventory} onChange={v => setData({ ...data, inventory: v })} disabled={!canEditOwnerSections} placeholder="Furniture, appliances, keys…" />
            </Field>
          </div>
        );
      case 2:
        return (
          <div className="stack small-gap">
            <div className="field-row">
              <Field label="Start date">
                <TextInput type="date" value={data.startDate} onChange={v => setData({ ...data, startDate: v })} disabled={!canEditOwnerSections} />
              </Field>
              <Field label="End date">
                <TextInput type="date" value={data.endDate} onChange={v => setData({ ...data, endDate: v })} disabled={!canEditOwnerSections} />
              </Field>
            </div>
            <Field label="Tenancy type">
              <select value={data.tenancyType} onChange={e => setData({ ...data, tenancyType: e.target.value })} disabled={!canEditOwnerSections}>
                <option>Monthly</option>
                <option>Yearly</option>
                <option>Leave & Licence (11 months)</option>
              </select>
            </Field>
            <Field label="Lock-in (months)">
              <TextInput value={data.lockInMonths} onChange={v => setData({ ...data, lockInMonths: v })} disabled={!canEditOwnerSections} />
            </Field>
            <Field label="Renewal terms">
              <TextArea value={data.renewalTerms} onChange={v => setData({ ...data, renewalTerms: v })} disabled={!canEditOwnerSections} />
            </Field>
          </div>
        );
      case 3:
        return (
          <div className="stack small-gap">
            <Field label="Monthly rent (₹)">
              <TextInput value={data.rentAmount} onChange={v => setData({ ...data, rentAmount: v })} disabled={!canEditOwnerSections} />
            </Field>
            <Field label="Rent due date (day of month)">
              <TextInput value={data.rentDueDate} onChange={v => setData({ ...data, rentDueDate: v })} disabled={!canEditOwnerSections} />
            </Field>
            <Field label="Security deposit (₹)">
              <TextInput value={data.deposit} onChange={v => setData({ ...data, deposit: v })} disabled={!canEditOwnerSections} />
            </Field>
            <Field label="Late fee">
              <TextInput value={data.lateFee} onChange={v => setData({ ...data, lateFee: v })} disabled={!canEditOwnerSections} />
            </Field>
            <Field label="Annual escalation (%)">
              <TextInput value={data.escalationPercent} onChange={v => setData({ ...data, escalationPercent: v })} disabled={!canEditOwnerSections} />
            </Field>
          </div>
        );
      case 4:
        return (
          <div className="stack small-gap">
            <Field label="Electricity">
              <TextInput value={data.electricity} onChange={v => setData({ ...data, electricity: v })} disabled={!canEditOwnerSections} />
            </Field>
            <Field label="Water">
              <TextInput value={data.water} onChange={v => setData({ ...data, water: v })} disabled={!canEditOwnerSections} />
            </Field>
            <Field label="Gas">
              <TextInput value={data.gas} onChange={v => setData({ ...data, gas: v })} disabled={!canEditOwnerSections} />
            </Field>
            <Field label="Maintenance responsibility">
              <TextArea value={data.maintenanceResponsibility} onChange={v => setData({ ...data, maintenanceResponsibility: v })} disabled={!canEditOwnerSections} />
            </Field>
            <Field label="Other utilities">
              <TextInput value={data.otherUtilities} onChange={v => setData({ ...data, otherUtilities: v })} disabled={!canEditOwnerSections} />
            </Field>
          </div>
        );
      case 5:
        return (
          <div className="stack small-gap">
            <Field label="Pets">
              <TextInput value={data.pets} onChange={v => setData({ ...data, pets: v })} disabled={!canEditOwnerSections} />
            </Field>
            <Field label="Smoking">
              <TextInput value={data.smoking} onChange={v => setData({ ...data, smoking: v })} disabled={!canEditOwnerSections} />
            </Field>
            <Field label="Subletting">
              <TextInput value={data.subletting} onChange={v => setData({ ...data, subletting: v })} disabled={!canEditOwnerSections} />
            </Field>
            <Field label="Parking">
              <TextInput value={data.parking} onChange={v => setData({ ...data, parking: v })} disabled={!canEditOwnerSections} />
            </Field>
          </div>
        );
      case 6:
        return (
          <div className="stack small-gap">
            <Field label="Notice period">
              <TextInput value={data.noticePeriod} onChange={v => setData({ ...data, noticePeriod: v })} disabled={!canEditOwnerSections} />
            </Field>
            <Field label="Early exit penalty">
              <TextArea value={data.earlyExitPenalty} onChange={v => setData({ ...data, earlyExitPenalty: v })} disabled={!canEditOwnerSections} />
            </Field>
            <div className="field-row">
              <Field label="Place of execution">
                <TextInput value={data.executionPlace} onChange={v => setData({ ...data, executionPlace: v })} disabled={!canEditOwnerSections && !canEditTenantParty} />
              </Field>
              <Field label="Date">
                <TextInput type="date" value={data.executionDate} onChange={v => setData({ ...data, executionDate: v })} disabled={!canEditOwnerSections && !canEditTenantParty} />
              </Field>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  const displayStepIndex = isTenant ? (step === 0 ? 0 : 1) : step;

  const goNext = async () => {
    if (isOwner && step < STEPS.length - 1) {
      setSaving(true);
      try {
        await persist();
        setStep(s => s + 1);
      } finally {
        setSaving(false);
      }
    } else if (isTenant && step === 0) {
      setStep(STEPS.length - 1);
    }
  };

  const goBack = () => {
    if (isTenant && step === STEPS.length - 1) setStep(0);
    else setStep(s => Math.max(0, s - 1));
  };

  if (isTenant) {
    return (
      <div className="dash-card tab-content">
        <div className="dash-card-header">
          <BackButton label="Back" onBack={onClose} />
          <h2>Complete rental agreement</h2>
        </div>
        <StepProgress steps={['Your details', 'Preview & PDF']} current={displayStepIndex} />
        {renderStep()}
        <div className="row-actions mt-2">
          {step > 0 && step < STEPS.length - 1 && (
            <button type="button" className="btn btn-ghost" onClick={goBack}>Previous</button>
          )}
          {step === 0 && (
            <button type="button" className="btn btn-primary" onClick={goNext} disabled={saving}>
              Continue to preview
            </button>
          )}
          {showPreview && !isCompleted && (
            <button type="button" className="btn btn-primary" onClick={handleTenantSubmit} disabled={saving}>
              {saving ? 'Saving…' : 'Submit & finish'}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="dash-card tab-content">
      <div className="dash-card-header">
        <BackButton label="Back" onBack={onClose} />
        <h2>Rental agreement generator</h2>
      </div>
      <p className="muted small">Fill landlord and property terms, then send to your tenant to complete their section.</p>
      <StepProgress steps={STEPS} current={step} />
      {renderStep()}
      <div className="row-actions mt-2">
        {step > 0 && (
          <button type="button" className="btn btn-ghost" onClick={goBack}>Previous</button>
        )}
        {step < STEPS.length - 1 && (
          <button type="button" className="btn btn-primary" onClick={goNext} disabled={saving}>
            {saving ? 'Saving…' : 'Next'}
          </button>
        )}
        {showPreview && (
          <>
            <button type="button" className="btn btn-ghost" onClick={() => printAgreementHtml(buildRentalAgreementHtml(data, propertyTitle))}>
              Print
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => downloadRentalAgreementPdf(data, propertyTitle)}>
              Download PDF
            </button>
            <button type="button" className="btn btn-primary" onClick={handleSendToTenant} disabled={saving}>
              {saving ? 'Sending…' : 'Send to tenant'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
