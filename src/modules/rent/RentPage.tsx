import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../auth/AuthContext';
import { BackButton } from '../../components/common/BackButton';

interface Property {
  id: string;
  ownerId?: string;
  title: string;
  city: string;
  purpose?: 'rent' | 'lease' | 'both';
  rentAmount: number;
  depositAmount?: number;
  leaseAmount?: number;
  leaseDepositAmount?: number;
  status: 'vacant' | 'occupied';
  ownerPhone?: string;
}

async function uploadToCloudinary(file: File) {
  const url = `https://api.cloudinary.com/v1_1/${import.meta.env.VITE_CLOUDINARY_CLOUD_NAME}/image/upload`;
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'rentora_preset');
  
  const res = await fetch(url, { method: 'POST', body: formData });
  if (!res.ok) throw new Error('Upload failed');
  const data = await res.json();
  return data.secure_url;
}

export function RentPage() {
  const { propertyId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const queryParams = new URLSearchParams(window.location.search);
  const agreementType = queryParams.get('type') || 'lease'; // 'rent' or 'lease'
  
  const [property, setProperty] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [renting, setRenting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [leaseMonths, setLeaseMonths] = useState(agreementType === 'rent' ? '6' : '11');
  const [kycFiles, setKycFiles] = useState<Record<string, File>>({});
  const [agreementFile, setAgreementFile] = useState<File | null>(null);
  const [uploadingDocs, setUploadingDocs] = useState(false);

  useEffect(() => {
    async function fetchProperty() {
      if (!propertyId) return;
      try {
        const snap = await getDoc(doc(db, 'properties', propertyId));
        if (snap.exists()) {
          setProperty({ id: snap.id, ...snap.data() } as Property);
        } else {
          setError('Property not found.');
        }
      } catch (err) {
        setError('Failed to load property details.');
      } finally {
        setLoading(false);
      }
    }
    fetchProperty();
  }, [propertyId]);

  const handleRent = async () => {
    if (!property || !user) return;
    setRenting(true);
    setError(null);
    try {
      if (property.status === 'occupied') {
        setError('This property is already occupied.');
        setRenting(false);
        return;
      }

      setUploadingDocs(true);
      const uploadedDocs: Record<string, string> = {};
      
      // Upload KYC files
      for (const [key, file] of Object.entries(kycFiles)) {
        uploadedDocs[key] = await uploadToCloudinary(file);
      }
      
      let agreementUrl = '';
      if (agreementFile) {
        agreementUrl = await uploadToCloudinary(agreementFile);
      }

      const leaseStartDate = new Date();
      const leaseEndDate = new Date();
      leaseEndDate.setMonth(leaseEndDate.getMonth() + parseInt(leaseMonths));

      // 1. Send an official "Renting Request" message to the owner
      await addDoc(collection(db, 'messages'), {
        propertyId: property.id,
        ownerId: property.ownerId,
        tenantId: user.firebaseUser.uid,
        senderId: user.firebaseUser.uid,
        body: `${agreementType === 'rent' ? 'RENTAL' : 'LEASE'} REQUEST: The tenant has initiated the ${agreementType === 'rent' ? 'renting' : 'leasing'} process for ${leaseMonths} months.`,
        createdAt: serverTimestamp(),
        read: false
      });

      // 2. Create a rental request record
      await addDoc(collection(db, 'rental_requests'), {
        propertyId: property.id,
        ownerId: property.ownerId ?? null,
        tenantId: user.firebaseUser.uid,
        status: 'pending',
        agreementType: agreementType, // 'rent' or 'lease'
        leaseStartDate: serverTimestamp(),
        leaseEndDate: leaseEndDate,
        kycDocs: uploadedDocs,
        agreementUrl: agreementUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      setSuccessMessage('Rental request submitted with documents! The owner has been notified.');
      setTimeout(() => navigate('/dashboard'), 3000);
    } catch (err) {
      setError('Could not process rental request. Please check your network and files.');
    } finally {
      setRenting(false);
      setUploadingDocs(false);
    }
  };

  if (loading) {
    return (
      <div className="page full-center">
        <div className="spinner" />
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="page full-center">
        <div className="dash-card">
          <h2>Error</h2>
          <p className="muted">{error}</p>
          <button className="btn outline" onClick={() => navigate('/dashboard')}>Back to Dashboard</button>
        </div>
      </div>
    );
  }

  if (property.status === 'occupied') {
    return (
      <div className="page full-center">
        <div className="dash-card">
          <h2>Property unavailable</h2>
          <p className="muted">
            {property.title} is currently occupied and is not open for new rental or lease applications.
          </p>
          <button className="btn btn-primary" onClick={() => navigate('/dashboard')}>Back to Dashboard</button>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <header className="nav">
        <div className="logo" onClick={() => navigate('/dashboard')} style={{ cursor: 'pointer' }}>Rentora</div>
        <div className="nav-actions">
          <BackButton fallback="/dashboard" label="Back" />
        </div>
      </header>

      <main className="dash-main flex-center">
        <div className="dash-card" style={{ maxWidth: '600px', width: '100%', margin: '2rem auto' }}>
          <div className="dash-card-header">
            <h2>{agreementType === 'rent' ? 'Rent Property (Short Term)' : 'Lease Property (Long Term)'}</h2>
          </div>
          <div className="dialog-body stack">
            {successMessage ? (
              <div className="status-pill success" style={{ padding: '1rem', textAlign: 'center' }}>
                {successMessage}
              </div>
            ) : (
              <>
                <p className="muted">You are about to initiate the {agreementType === 'rent' ? 'monthly rental' : 'long-term lease'} process for the following property. Please review the terms.</p>
                
                <div className="summary-row" style={{ marginTop: '1rem', padding: '1rem', borderRadius: '8px' }}>
                  <div className="stack small-gap">
                    <div className="item-title">{property.title}</div>
                    <div className="item-sub">{property.city}</div>
                    
                    <div className="summary-row" style={{ marginTop: '1rem' }}>
                      <div className="summary-item">
                        <div className="label">{agreementType === 'rent' ? 'Monthly Rent' : 'Lease Value'}</div>
                        <div className="value">
                          ₹ {agreementType === 'rent' 
                            ? property.rentAmount.toLocaleString() 
                            : (property.leaseAmount || 500000).toLocaleString()}
                        </div>
                      </div>
                      <div className="summary-item">
                        <div className="label">Security Deposit</div>
                        <div className="value">
                          ₹ {agreementType === 'rent' 
                            ? (property.depositAmount || 0).toLocaleString() 
                            : (property.leaseDepositAmount || 0).toLocaleString()}
                        </div>
                      </div>
                    </div>
 
                    <div className="stack small-gap mt-2">
                      <div className="field">
                        <label>{agreementType === 'rent' ? 'Rental Duration' : 'Lease Duration'}</label>
                        <select value={leaseMonths} onChange={e => setLeaseMonths(e.target.value)}>
                          {agreementType === 'rent' ? (
                            <>
                              <option value="1">1 Month</option>
                              <option value="3">3 Months</option>
                              <option value="6">6 Months</option>
                            </>
                          ) : (
                            <>
                              <option value="11">11 Months</option>
                              <option value="12">12 Months</option>
                              <option value="24">24 Months</option>
                            </>
                          )}
                        </select>
                      </div>
                      <div className="field">
                        <label>ID Proof (Aadhaar/PAN)</label>
                        <input type="file" onChange={e => setKycFiles(prev => ({ ...prev, idProof: e.target.files?.[0] as File }))} />
                      </div>
                      <div className="field">
                        <label>Rental Agreement (Optional)</label>
                        <input type="file" onChange={e => setAgreementFile(e.target.files?.[0] as File)} />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="actions-row" style={{ marginTop: '2rem', justifyContent: 'flex-end' }}>
                  <button className="btn btn-ghost" onClick={() => navigate('/dashboard')} disabled={renting}>
                    Cancel
                  </button>
                  <button className="btn primary" onClick={handleRent} disabled={renting}>
                    {renting ? 'Processing...' : (agreementType === 'rent' ? 'Confirm & Rent Property' : 'Confirm & Lease Property')}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
