import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useNavigate } from 'react-router-dom';
import { db } from '../../firebase';
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where
} from 'firebase/firestore';
import { BackButton } from '../../components/common/BackButton';

async function uploadToCloudinary(file: File) {
  const url = `https://api.cloudinary.com/v1_1/${import.meta.env.VITE_CLOUDINARY_CLOUD_NAME}/image/upload`;
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'rentora_preset');
  
  const res = await fetch(url, { method: 'POST', body: formData });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    console.error('Cloudinary Error:', errorData);
    throw new Error(errorData.error?.message || 'Image upload failed');
  }
  const data = await res.json();
  return data.secure_url;
}

export function MaintenancePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isTenant = user?.role === 'tenant';
  const isOwner = user?.role === 'owner';
  const [issueTitle, setIssueTitle] = useState('');
  const [issueDesc, setIssueDesc] = useState('');
  const [type, setType] = useState('plumbing');
  const [sent, setSent] = useState(false);
  const [tickets, setTickets] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [properties, setProperties] = useState<any[]>([]);
  const [propertyId, setPropertyId] = useState('');
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!user) return;
    const q = isTenant
      ? query(collection(db, 'maintenance_requests'), where('tenantId', '==', user.firebaseUser.uid))
      : isOwner
      ? query(collection(db, 'maintenance_requests'), where('ownerId', '==', user.firebaseUser.uid))
      : null;
    if (!q) return;
    const unsub = onSnapshot(q, snap => {
      const list: any[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      setTickets(list);
    });
    return () => unsub();
  }, [user, isOwner, isTenant]);

  useEffect(() => {
    if (!user || !isTenant) return;
    const unsub = onSnapshot(collection(db, 'properties'), snap => {
      const list: any[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      setProperties(list);
    });
    return () => unsub();
  }, [user, isTenant]);

  if (!user || (!isTenant && !isOwner)) return <div className="full-center"><h2>Access Denied</h2></div>;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError(null);
      const selected = properties.find(p => p.id === propertyId);
      if (!selected?.ownerId) {
        setError('Select a valid property.');
        return;
      }

      setUploading(true);
      let imageUrls: string[] = [];
      if (imageFiles.length > 0) {
        try {
          imageUrls = await Promise.all(imageFiles.map(file => uploadToCloudinary(file)));
        } catch (err) {
          setError('Could not upload images.');
          setUploading(false);
          return;
        }
      }

      await addDoc(collection(db, 'maintenance_requests'), {
        tenantId: user.firebaseUser.uid,
        ownerId: selected?.ownerId ?? '',
        propertyId: propertyId || '',
        title: issueTitle,
        description: issueDesc,
        type,
        status: 'open',
        imageUrls,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setSent(true);
      setIssueTitle('');
      setIssueDesc('');
      setPropertyId('');
      setImageFiles([]);
      setUploading(false);
    } catch (err) {
      console.error(err);
      setError((err as Error).message || 'Could not submit ticket.');
      setUploading(false);
    }
  };

  const updateStatus = async (id: string, status: 'assigned' | 'resolved') => {
    try {
      await updateDoc(doc(db, 'maintenance_requests', id), {
        status,
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      setError('Could not update ticket status.');
    }
  };

  return (
    <div className="page">
      <header className="nav">
        <div className="logo" onClick={() => navigate('/dashboard')} style={{ cursor: 'pointer' }}>Rentora</div>
      </header>
      <main className="dash-main" style={{ maxWidth: '600px', margin: '0 auto' }}>
        <BackButton fallback="/dashboard" label="Back to Dashboard" style={{ marginBottom: '1rem' }} />
        <div className="dash-card">
          <div className="dash-card-header">
            <h3>Raise Maintenance Ticket</h3>
          </div>
          {isTenant && sent ? (
            <div style={{ color: '#22c55e', padding: '1rem', border: '1px solid #22c55e', borderRadius: '0.5rem', marginTop: '1rem' }}>
              ✓ Your ticket has been sent to the property owner. You will be notified of any status updates.
              <button className="btn btn-ghost" style={{ marginTop: '1rem' }} onClick={() => navigate('/dashboard')}>Return to Dashboard</button>
            </div>
          ) : isTenant ? (
            <form onSubmit={handleSubmit} className="auth-form" style={{ marginTop: '1.5rem' }}>
              <div className="field">
                <label>Property</label>
                <select value={propertyId} onChange={e => setPropertyId(e.target.value)} required>
                  <option value="">Select property</option>
                  {properties.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.title ?? p.id} - {p.city ?? ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Issue Type</label>
                <select value={type} onChange={e => setType(e.target.value)}>
                  <option value="plumbing">Plumbing</option>
                  <option value="electrical">Electrical</option>
                  <option value="hvac">HVAC / AC</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="field">
                <label>Issue Title</label>
                <input type="text" required value={issueTitle} onChange={e => setIssueTitle(e.target.value)} />
              </div>
              <div className="field">
                <label>Description</label>
                <textarea className="textarea" required rows={4} value={issueDesc} onChange={e => setIssueDesc(e.target.value)}></textarea>
              </div>
              <div className="field">
                <label>Add Pictures (Optional)</label>
                <input 
                  type="file" 
                  multiple
                  accept="image/*,.heic,.heif,.avif,.webp" 
                  onChange={e => {
                    const files = Array.from(e.target.files || []);
                    setImageFiles(prev => [...prev, ...files]);
                  }} 
                />
              </div>
              {imageFiles.length > 0 && (
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                  {imageFiles.map((f, i) => (
                    <div key={i} style={{ position: 'relative' }}>
                      <img 
                        src={URL.createObjectURL(f)} 
                        alt="Preview" 
                        style={{ height: '60px', width: '60px', objectFit: 'cover', borderRadius: '4px' }} 
                      />
                      <button 
                        type="button" 
                        onClick={() => setImageFiles(prev => prev.filter((_, idx) => idx !== i))}
                        style={{ position: 'absolute', top: '-5px', right: '-5px', background: '#ef4444', color: '#fff', border: 'none', borderRadius: '50%', width: '20px', height: '20px', cursor: 'pointer', fontSize: '12px' }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <button type="submit" className="btn btn-primary" disabled={uploading}>
                {uploading ? 'Submitting...' : 'Submit Ticket'}
              </button>
            </form>
          ) : (
            <div className="list" style={{ marginTop: '1rem' }}>
              {tickets.length === 0 ? (
                <p className="muted">No maintenance tickets.</p>
              ) : (
                tickets.map(t => (
                  <div key={t.id} className="list-item">
                    <div>
                      <div className="item-title">{t.title}</div>
                      <div className="item-sub">{t.type} · {t.status}</div>
                      {t.ownerReply ? (
                        <div className="item-sub">Owner reply: {t.ownerReply}</div>
                      ) : null}
                      {t.imageUrls && t.imageUrls.length > 0 && (
                        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', overflowX: 'auto' }}>
                          {t.imageUrls.map((url: string, i: number) => (
                            <a key={i} href={url} target="_blank" rel="noreferrer">
                              <img src={url} alt="Issue" style={{ height: '60px', width: '60px', objectFit: 'cover', borderRadius: '4px' }} />
                            </a>
                          ))}
                        </div>
                      )}
                      {t.imageUrl && (
                        <div style={{ marginTop: '0.5rem' }}>
                          <a href={t.imageUrl} target="_blank" rel="noreferrer">
                            <img src={t.imageUrl} alt="Issue" style={{ height: '80px', width: '80px', objectFit: 'cover', borderRadius: '4px' }} />
                          </a>
                        </div>
                      )}
                    </div>
                    <div className="row-actions">
                      <button className="btn btn-ghost small" onClick={() => updateStatus(t.id, 'assigned')}>
                        Assign
                      </button>
                      <button className="btn btn-ghost small" onClick={() => updateStatus(t.id, 'resolved')}>
                        Resolve
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
          {error && <p className="error">{error}</p>}
        </div>
      </main>
    </div>
  );
}
