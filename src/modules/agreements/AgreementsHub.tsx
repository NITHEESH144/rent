import { useEffect, useMemo, useState } from 'react';
import { FileText, ScrollText } from 'lucide-react';
import { AgreementDocument } from '../../types/agreements';
import { agreementService } from '../../services/agreementService';
import { RentalAgreementWizard } from './RentalAgreementWizard';
import { LeaseAgreementWizard } from './LeaseAgreementWizard';
import { buildLeaseAgreementHtml, buildRentalAgreementHtml, printAgreementHtml } from '../../lib/agreementContent';
import { downloadLeaseAgreementPdf, downloadRentalAgreementPdf } from '../../lib/agreementPdf';
import { Property } from '../../types';
import { RentalRequest } from '../../types';

type View =
  | 'hub'
  | 'rental-new'
  | 'lease-new'
  | 'rental-edit'
  | 'lease-edit';

type Props = {
  role: 'owner' | 'tenant';
  userId: string;
  properties: Property[];
  ownerRequests?: RentalRequest[];
  tenantRequests?: RentalRequest[];
  propertyTitleById: Map<string, string>;
  onToast: (msg: string) => void;
};

export function AgreementsHub({
  role,
  userId,
  properties,
  ownerRequests = [],
  tenantRequests = [],
  propertyTitleById,
  onToast
}: Props) {
  const [agreements, setAgreements] = useState<AgreementDocument[]>([]);
  const [view, setView] = useState<View>('hub');
  const [activeDoc, setActiveDoc] = useState<AgreementDocument | null>(null);
  const [selectedPropertyId, setSelectedPropertyId] = useState('');

  useEffect(() => {
    if (role === 'owner') {
      return agreementService.subscribeOwnerAgreements(userId, setAgreements);
    }
    return agreementService.subscribeTenantAgreements(userId, setAgreements);
  }, [role, userId]);

  const acceptedTenants = useMemo(() => {
    const reqs = role === 'owner' ? ownerRequests : [];
    return reqs
      .filter(r => r.status === 'accepted')
      .map(r => ({
        tenantId: r.tenantId,
        label: `${propertyTitleById.get(r.propertyId) ?? 'Property'} — Tenant ${r.tenantId.slice(0, 8)}…`,
        email: ''
      }));
  }, [role, ownerRequests, propertyTitleById]);

  const propertyTitle =
    activeDoc?.propertyTitle ||
    propertyTitleById.get(selectedPropertyId) ||
    properties.find(p => p.id === selectedPropertyId)?.title ||
    'Property';

  const openDoc = (doc: AgreementDocument) => {
    setActiveDoc(doc);
    setView(doc.type === 'rental' ? 'rental-edit' : 'lease-edit');
  };

  const statusLabel = (s: AgreementDocument['status']) => {
    if (s === 'owner_draft') return 'Draft';
    if (s === 'pending_tenant') return 'Awaiting tenant';
    return 'Completed';
  };

  if (view === 'rental-new' || (view === 'rental-edit' && activeDoc)) {
    return (
      <RentalAgreementWizard
        role={role}
        userId={userId}
        document={view === 'rental-edit' ? activeDoc : null}
        propertyTitle={propertyTitle}
        propertyId={activeDoc?.propertyId ?? (selectedPropertyId || null)}
        acceptedTenants={acceptedTenants}
        onClose={() => { setView('hub'); setActiveDoc(null); }}
        onToast={onToast}
      />
    );
  }

  if (view === 'lease-new' || (view === 'lease-edit' && activeDoc)) {
    return (
      <LeaseAgreementWizard
        role={role}
        userId={userId}
        document={view === 'lease-edit' ? activeDoc : null}
        propertyTitle={propertyTitle}
        propertyId={activeDoc?.propertyId ?? (selectedPropertyId || null)}
        acceptedTenants={acceptedTenants}
        onClose={() => { setView('hub'); setActiveDoc(null); }}
        onToast={onToast}
      />
    );
  }

  return (
    <div className="dash-card tab-content">
      <div className="dash-card-header">
        <h2>Agreements</h2>
      </div>

      {role === 'owner' && (
        <>
          <p className="muted small">Generate rental or lease agreements, fill your details, and send to the tenant to complete.</p>
          <div className="field" style={{ maxWidth: 400, marginBottom: '1rem' }}>
            <span className="label">Link to property (optional)</span>
            <select value={selectedPropertyId} onChange={e => setSelectedPropertyId(e.target.value)}>
              <option value="">General / no property</option>
              {properties.map(p => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
          </div>
          <div className="agreement-type-grid">
            <button
              type="button"
              className="agreement-type-card"
              onClick={() => { setActiveDoc(null); setView('rental-new'); }}
            >
              <FileText size={32} color="#10b981" />
              <div className="item-title">Rental agreement</div>
              <p className="muted small">Leave & licence / monthly rent — 8 steps</p>
            </button>
            <button
              type="button"
              className="agreement-type-card"
              onClick={() => { setActiveDoc(null); setView('lease-new'); }}
            >
              <ScrollText size={32} color="#0284c7" />
              <div className="item-title">Lease deed</div>
              <p className="muted small">Long-term lease — numbered clauses, witnesses</p>
            </button>
          </div>
        </>
      )}

      {role === 'tenant' && (
        <p className="muted small">Complete agreements sent by your landlord and download the signed PDF.</p>
      )}

      <h3 style={{ marginTop: '1.5rem', fontSize: '1rem', fontWeight: 700 }}>
        {role === 'owner' ? 'Your agreements' : 'Agreements for you'}
      </h3>
      {agreements.length === 0 ? (
        <p className="muted small">No agreements yet.</p>
      ) : (
        <ul className="list">
          {agreements.map(doc => (
            <li key={doc.id} className="list-item stack small-gap" style={{ alignItems: 'flex-start' }}>
              <div className="row-actions full-width space-between">
                <div>
                  <div className="item-title">
                    {doc.type === 'rental' ? 'Rental' : 'Lease'} — {doc.propertyTitle || 'Agreement'}
                  </div>
                  <div className="item-sub">{statusLabel(doc.status)}</div>
                </div>
                <span className={`status-pill ${doc.status === 'completed' ? 'success' : 'neutral'}`}>
                  {doc.status === 'completed' ? 'Ready' : doc.status === 'pending_tenant' ? 'Action needed' : 'Draft'}
                </span>
              </div>
              <div className="row-actions wrap">
                {role === 'tenant' && doc.status === 'pending_tenant' && (
                  <button type="button" className="btn btn-primary small" onClick={() => openDoc(doc)}>
                    Fill my details
                  </button>
                )}
                {role === 'owner' && doc.status === 'owner_draft' && (
                  <button type="button" className="btn btn-ghost small" onClick={() => openDoc(doc)}>
                    Continue editing
                  </button>
                )}
                {doc.status === 'completed' && doc.rentalData && (
                  <>
                    <button
                      type="button"
                      className="btn btn-ghost small"
                      onClick={() => printAgreementHtml(buildRentalAgreementHtml(doc.rentalData!, doc.propertyTitle))}
                    >
                      Print
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary small"
                      onClick={() => downloadRentalAgreementPdf(doc.rentalData!, doc.propertyTitle)}
                    >
                      Download PDF
                    </button>
                  </>
                )}
                {doc.status === 'completed' && doc.leaseData && (
                  <>
                    <button
                      type="button"
                      className="btn btn-ghost small"
                      onClick={() => printAgreementHtml(buildLeaseAgreementHtml(doc.leaseData!, doc.propertyTitle))}
                    >
                      Print
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary small"
                      onClick={() => downloadLeaseAgreementPdf(doc.leaseData!, doc.propertyTitle)}
                    >
                      Download PDF
                    </button>
                  </>
                )}
                {role === 'tenant' && doc.status === 'completed' && (
                  <button type="button" className="btn btn-ghost small" onClick={() => openDoc(doc)}>
                    View
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
