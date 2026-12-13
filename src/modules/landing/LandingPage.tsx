import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../auth/AuthContext';
import { CheckCircle2, ShieldCheck, Smartphone, Zap, ArrowRight, Building2, Users } from 'lucide-react';

type Status = 'vacant' | 'occupied';
type Property = { ownerId?: string; rentAmount?: number; status?: Status };

export function LandingPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<{
    total: number;
    occupied: number;
    vacant: number;
    monthlyInflow: number;
  } | null>(null);

  const statsScopeLabel = useMemo(() => {
    if (!user) return null;
    return user.role === 'owner' ? 'Your portfolio' : 'All properties';
  }, [user]);

  useEffect(() => {
    if (!user) {
      setStats(null);
      return;
    }

    const base = collection(db, 'properties');
    const q =
      user.role === 'owner'
        ? query(base, where('ownerId', '==', user.firebaseUser.uid))
        : query(base);

    const unsub = onSnapshot(q, snap => {
      let total = 0;
      let occupied = 0;
      let vacant = 0;
      let monthlyInflow = 0;

      snap.forEach(d => {
        const data = d.data() as Property;
        total += 1;
        const status: Status = data.status ?? 'vacant';
        if (status === 'occupied') {
          occupied += 1;
          monthlyInflow += Number(data.rentAmount ?? 0);
        } else {
          vacant += 1;
        }
      });

      setStats({ total, occupied, vacant, monthlyInflow });
    });

    return () => unsub();
  }, [user]);

  return (
    <div className="page" style={{ background: 'linear-gradient(180deg, #f8fafc 0%, #ffffff 100%)' }}>
      <header className="nav">
        <div className="logo">Rentora</div>
        <div className="nav-actions">
          {!user ? (
            <>
              <Link to="/auth" className="btn btn-ghost">
                Sign in
              </Link>
              <Link to="/auth" className="btn btn-primary">
                Get started
              </Link>
            </>
          ) : (
            <Link to="/dashboard" className="btn btn-primary">
              Go to Dashboard <ArrowRight size={16} />
            </Link>
          )}
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="hero" style={{ paddingTop: '6rem', paddingBottom: '6rem' }}>
          <div className="hero-text">
            <div className="pill mb-1" style={{ width: 'fit-content', background: 'var(--light-green)', color: 'var(--dark-green)', border: 'none' }}>
              Modern Property Management
            </div>
            <h1 style={{ fontWeight: 900, letterSpacing: '-0.02em' }}>
              The smartest way to <span style={{ color: 'var(--primary-green)' }}>manage</span> your rentals.
            </h1>
            <p className="mt-1">
              Rentora simplifies the relationship between owners and tenants. 
              Track payments, manage maintenance, and keep communication clear — all in one beautiful interface.
            </p>
            <div className="hero-actions mt-2">
              <Link to="/auth" className="btn btn-primary" style={{ padding: '1rem 2rem', fontSize: '1.05rem' }}>
                Start Managing Free
              </Link>
              <Link to="/auth" className="btn btn-ghost" style={{ padding: '1rem 2rem', fontSize: '1.05rem' }}>
                Browse Properties
              </Link>
            </div>
            <div className="hero-meta mt-2" style={{ opacity: 0.7 }}>
              <span style={{ background: 'transparent', padding: 0 }}>✓ No credit card required</span>
              <span style={{ background: 'transparent', padding: 0 }}>✓ Unlimited properties</span>
            </div>
          </div>

          <div className="hero-card glass-card" style={{ padding: '2.5rem', position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: '-20px', right: '-20px', width: '100px', height: '100px', background: 'var(--primary-green)', filter: 'blur(60px)', opacity: 0.2 }}></div>
            <div className="card-header">
              <span className="pill">
                {statsScopeLabel ? `${statsScopeLabel} snapshot` : 'Live Platform Stats'}
              </span>
              <div className="row-actions">
                <span className="dot" />
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary-green)' }}>LIVE</span>
              </div>
            </div>
            <div className="card-grid">
              <div className="card-tile">
                <div className="label">Active Properties</div>
                <div className="value">{stats ? stats.total : '1,240+'}</div>
              </div>
              <div className="card-tile">
                <div className="label">Occupancy Rate</div>
                <div className="value">{stats ? `${((stats.occupied / stats.total) * 100).toFixed(1)}%` : '94.2%'}</div>
              </div>
              <div className="card-tile">
                <div className="label">Monthly Volume</div>
                <div className="value accent">
                  {stats ? `₹ ${stats.monthlyInflow.toLocaleString()}` : '₹ 8.4M+'}
                </div>
              </div>
              <div className="card-tile">
                <div className="label">Available Units</div>
                <div className="value warning">{stats ? stats.vacant : '72'}</div>
              </div>
            </div>
            {!user && (
              <div className="mt-1 p-1" style={{ background: 'rgba(16, 185, 129, 0.05)', borderRadius: '1rem', textAlign: 'center' }}>
                <p className="muted small" style={{ margin: 0, fontWeight: 500 }}>
                  Join 500+ owners managing their portfolio on Rentora.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Feature Highlights */}
        <section className="landing-section" style={{ padding: '6rem 2.5rem', background: '#ffffff' }}>
          <div className="text-center mb-2">
            <h2 style={{ fontSize: '2.5rem', fontWeight: 800 }}>Everything you need to <span style={{ color: 'var(--primary-green)' }}>thrive</span>.</h2>
            <p className="muted" style={{ maxWidth: '600px', margin: '1rem auto' }}>
              Built for modern landlords and busy tenants. Rentora handles the heavy lifting so you don't have to.
            </p>
          </div>

          <div className="auth-info-section mt-2">
            <div className="info-box glass-card" style={{ background: 'white', border: '1px solid var(--border-color)' }}>
              <div style={{ background: 'var(--light-green)', width: '48px', height: '48px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.5rem' }}>
                <Building2 color="var(--dark-green)" size={24} />
              </div>
              <h3>For Property Owners</h3>
              <p>Take full control of your portfolio with real-time analytics and automated tracking.</p>
              <ul className="stack small-gap">
                <li><CheckCircle2 size={16} /> Instant Rent Snapshots</li>
                <li><CheckCircle2 size={16} /> Digital Lease Management</li>
                <li><CheckCircle2 size={16} /> Occupancy Optimization</li>
              </ul>
            </div>

            <div className="info-box glass-card" style={{ background: 'white', border: '1px solid var(--border-color)' }}>
              <div style={{ background: 'rgba(59, 130, 246, 0.1)', width: '48px', height: '48px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.5rem' }}>
                <Users color="#3b82f6" size={24} />
              </div>
              <h3>For Tenants</h3>
              <p>Experience a seamless rental journey with transparent payments and easy communication.</p>
              <ul className="stack small-gap">
                <li><CheckCircle2 size={16} /> One-Click Rent Payments</li>
                <li><CheckCircle2 size={16} /> Digital Repair Requests</li>
                <li><CheckCircle2 size={16} /> Clear Payment History</li>
              </ul>
            </div>

            <div className="info-box glass-card" style={{ background: 'white', border: '1px solid var(--border-color)' }}>
              <div style={{ background: 'rgba(139, 92, 246, 0.1)', width: '48px', height: '48px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.5rem' }}>
                <Zap color="#8b5cf6" size={24} />
              </div>
              <h3>Enterprise Ready</h3>
              <p>Scale your property management business with advanced tools and cloud-first technology.</p>
              <ul className="stack small-gap">
                <li><CheckCircle2 size={16} /> Role-Based Access</li>
                <li><CheckCircle2 size={16} /> Real-time Cloud Sync</li>
                <li><CheckCircle2 size={16} /> Advanced Security</li>
              </ul>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section style={{ padding: '6rem 2.5rem' }}>
          <div className="glass-card" style={{ background: 'var(--text-main)', color: 'white', textAlign: 'center', padding: '4rem 2rem' }}>
            <h2 style={{ fontSize: '2.5rem', fontWeight: 800, marginBottom: '1rem' }}>Ready to transform your rental experience?</h2>
            <p style={{ opacity: 0.8, maxWidth: '600px', margin: '0 auto 2rem' }}>
              Join thousands of users who have already switched to Rentora for a cleaner, more efficient way to manage properties.
            </p>
            <Link to="/auth" className="btn btn-primary" style={{ padding: '1.25rem 2.5rem', fontSize: '1.1rem' }}>
              Get Started Now — It's Free
            </Link>
          </div>
        </section>
      </main>

      <footer style={{ padding: '4rem 2.5rem', borderTop: '1px solid var(--border-color)', textAlign: 'center' }}>
        <div className="logo" style={{ marginBottom: '1rem' }}>Rentora</div>
        <p className="muted small">© 2026 Rentora Technologies Inc. All rights reserved.</p>
      </footer>
    </div>
  );
}

