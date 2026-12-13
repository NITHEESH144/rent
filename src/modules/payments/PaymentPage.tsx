import { useMemo, useState, useEffect } from 'react';
import { useAuth } from '../auth/AuthContext';
import { db } from '../../firebase';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { BackButton } from '../../components/common/BackButton';

export function PaymentPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'card' | 'upi' | 'bank'>('card');
  const [activeLease, setActiveLease] = useState<{ propertyId: string; ownerId: string } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const paymentRef = useMemo(
    () => `PAY-${Date.now().toString(36).toUpperCase()}`,
    []
  );

  useEffect(() => {
    if (!user || user.role !== 'tenant') return;
    async function fetchLease() {
      const { getDocs, collection, query, where } = await import('firebase/firestore');
      const q = query(
        collection(db, 'rental_requests'),
        where('tenantId', '==', user?.firebaseUser.uid),
        where('status', '==', 'accepted')
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        const data = snap.docs[0].data();
        setActiveLease({
          propertyId: data.propertyId,
          ownerId: data.ownerId
        });
      }
    }
    fetchLease();
  }, [user]);

  if (!user || user.role !== 'tenant') return <div className="full-center"><h2>Access Denied</h2></div>;

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!numeric || numeric <= 0) {
      setError('Enter a valid amount.');
      return;
    }
    if (!activeLease) {
      setError('No active lease found. Please ensure your rental request is accepted first.');
      return;
    }

    setError(null);
    setIsProcessing(true);
    try {
      await addDoc(collection(db, 'payments'), {
        tenantId: user.firebaseUser.uid,
        ownerId: activeLease.ownerId,
        propertyId: activeLease.propertyId,
        amount: numeric,
        currency: 'INR',
        method,
        status: 'paid', // Mark as paid for demo purposes
        month: new Date().toLocaleString('default', { month: 'long', year: 'numeric' }),
        reference: paymentRef,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setSuccess(true);
    } catch (err) {
      console.error(err);
      setError('Payment failed. Please try again.');
    } finally {
      setIsProcessing(false);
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
            <h3>Pay Rent Securely</h3>
          </div>
          {success ? (
            <div style={{ color: '#22c55e', padding: '1rem', border: '1px solid #22c55e', borderRadius: '0.5rem', marginTop: '1rem' }}>
              ✓ Payment of ₹{amount} was successful. Reference: {paymentRef}
              <button className="btn btn-ghost" style={{ marginTop: '1rem' }} onClick={() => navigate('/dashboard')}>Return to Dashboard</button>
            </div>
          ) : (
            <form onSubmit={handlePayment} className="auth-form" style={{ marginTop: '1.5rem' }}>
              <div className="field">
                <label>Amount (INR)</label>
                <input type="number" required value={amount} onChange={e => setAmount(e.target.value)} placeholder="e.g. 1500" />
              </div>
              <div className="field">
                <label>Payment Method</label>
                <select
                  value={method}
                  onChange={e => setMethod(e.target.value as 'card' | 'upi' | 'bank')}
                  style={{ padding: '0.6rem', borderRadius: '0.7rem', background: '#0f172a', color: '#fff' }}
                >
                  <option value="card">Card</option>
                  <option value="upi">UPI</option>
                  <option value="bank">Net Banking</option>
                </select>
              </div>
              <div className="field">
                <label>Card Details (Mocked)</label>
                <input type="text" placeholder="**** **** **** 4242" disabled />
              </div>
              {error && <p className="error">{error}</p>}
              <button type="submit" className="btn btn-primary" disabled={isProcessing}>
                {isProcessing ? 'Processing...' : `Pay ₹${amount || '0'}`}
              </button>
              <div className="muted small" style={{ textAlign: 'center', marginTop: '0.8rem' }}>
                Gateway-ready transaction record is saved to Firestore.
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
