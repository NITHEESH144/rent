import { AgreementDocument } from '../../types/agreements';
import { buildLeaseAgreementHtml, buildRentalAgreementHtml, printAgreementHtml } from '../../lib/agreementContent';
import { downloadLeaseAgreementPdf, downloadRentalAgreementPdf } from '../../lib/agreementPdf';
import { RentalRequest } from '../../types';

type Props = {
  agreement: AgreementDocument | null;
  rentalRequest?: RentalRequest | null;
  propertyTitle: string;
  onClose: () => void;
  onOpenAgreementsTab?: () => void;
};

export function AgreementDetailsModal({
  agreement,
  rentalRequest,
  propertyTitle,
  onClose,
  onOpenAgreementsTab
}: Props) {
  const title = propertyTitle || agreement?.propertyTitle || 'Property';

  const previewHtml =
    agreement?.type === 'lease' && agreement.leaseData
      ? buildLeaseAgreementHtml(agreement.leaseData, title)
      : agreement?.type === 'rental' && agreement.rentalData
      ? buildRentalAgreementHtml(agreement.rentalData, title)
      : null;

  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" style={{ maxWidth: '720px', width: '95%' }} onClick={e => e.stopPropagation()}>
        <div className="dialog-header">
          <div>
            <div className="dialog-title">Agreement from owner</div>
            <div className="item-sub">{title}</div>
          </div>
          <button type="button" className="btn btn-ghost small" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="dialog-body stack small-gap">
          {agreement && (
            <div className="stack small-gap" style={{ background: '#f0f9ff', padding: '1rem', borderRadius: '8px' }}>
              <div className="item-title" style={{ color: '#0369a1' }}>
                {agreement.type === 'lease' ? 'Lease deed' : 'Rental agreement'} ·{' '}
                {agreement.status === 'pending_tenant'
                  ? 'Awaiting your signature / details'
                  : agreement.status === 'completed'
                  ? 'Completed'
                  : 'Draft'}
              </div>
              {agreement.status === 'pending_tenant' && onOpenAgreementsTab && (
                <button type="button" className="btn btn-primary small" onClick={onOpenAgreementsTab}>
                  Complete your section in Agreements
                </button>
              )}
            </div>
          )}

          {rentalRequest?.agreementUrl && (
            <div className="stack small-gap">
              <div className="item-title">Uploaded application agreement</div>
              <a
                href={rentalRequest.agreementUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost small"
                style={{ alignSelf: 'flex-start' }}
              >
                Open attached document
              </a>
            </div>
          )}

          {rentalRequest && (
            <div className="stack small-gap" style={{ fontSize: '0.9rem' }}>
              <div className="item-title">Application summary</div>
              <p style={{ margin: 0 }}>
                <strong>Type:</strong> {rentalRequest.agreementType === 'lease' ? 'Lease' : 'Rent'}
              </p>
              <p style={{ margin: 0 }}>
                <strong>Status:</strong> {rentalRequest.status}
              </p>
              {rentalRequest.kycDocs && Object.keys(rentalRequest.kycDocs).length > 0 && (
                <p style={{ margin: 0 }}>
                  <strong>KYC:</strong> Submitted ({Object.keys(rentalRequest.kycDocs).join(', ')})
                </p>
              )}
            </div>
          )}

          {previewHtml ? (
            <>
              <div className="item-title">Owner-filled agreement preview</div>
              <div
                className="agreement-preview-frame"
                style={{ maxHeight: '360px' }}
                dangerouslySetInnerHTML={{
                  __html: previewHtml.replace(/<\/?html[^>]*>|<\/?head[^>]*>|<\/?body[^>]*>/gi, '')
                }}
              />
              <div className="row-actions wrap">
                <button type="button" className="btn btn-ghost small" onClick={() => printAgreementHtml(previewHtml)}>
                  Print
                </button>
                {agreement?.type === 'lease' && agreement.leaseData && (
                  <button
                    type="button"
                    className="btn btn-primary small"
                    onClick={() => downloadLeaseAgreementPdf(agreement.leaseData!, title)}
                  >
                    Download PDF
                  </button>
                )}
                {agreement?.type === 'rental' && agreement.rentalData && (
                  <button
                    type="button"
                    className="btn btn-primary small"
                    onClick={() => downloadRentalAgreementPdf(agreement.rentalData!, title)}
                  >
                    Download PDF
                  </button>
                )}
              </div>
            </>
          ) : (
            !rentalRequest?.agreementUrl && (
              <p className="muted small">
                No formal agreement document from the owner yet. Ask your landlord to send one from the Agreements
                section.
              </p>
            )
          )}
        </div>
      </div>
    </div>
  );
}
