import { FormEvent, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider
} from 'firebase/auth';
import { Link, useNavigate } from 'react-router-dom';
import { auth, db } from '../../firebase';
import { doc, setDoc } from 'firebase/firestore';
import { useAuth } from './AuthContext';

type Mode = 'login' | 'register';
type Role = 'owner' | 'tenant' | 'admin';

export function AuthPage() {
  const [mode, setMode] = useState<Mode>('login');
  const [role, setRole] = useState<Role>('tenant');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { setRoleForCurrentUser } = useAuth();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (mode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        const user = cred.user;
        
        // Secret Admin Check
        let finalRole = role;
        if (email === 'admin@rentora.com' && password === 'admin12345') {
          finalRole = 'admin';
        }

        await setDoc(doc(db, 'users', user.uid), {
          email: user.email,
          role: finalRole
        });
        await setRoleForCurrentUser(finalRole);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
        // Role is fetched from Firestore in AuthContext, so we don't need setRoleForCurrentUser(role) here
        // unless we want to force the selected UI role, but better to let Firestore decide.
      }
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message ?? 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setError(null);
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      const user = cred.user;
      
      // Check if user document already exists, if not, create it
      const docRef = doc(db, 'users', user.uid);
      const docSnap = await (await import('firebase/firestore')).getDoc(docRef);
      
      if (!docSnap.exists()) {
        await setDoc(docRef, {
          email: user.email,
          role: role // Use currently selected role as default for new google signups
        });
        await setRoleForCurrentUser(role);
      } else {
         // Existing user - might need to re-sync context
         // context handles it automatically on auth state changed, so just navigating is fine
      }
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message ?? 'Google Sign-In failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <header className="nav">
        <Link to="/" className="logo">
          Rentora
        </Link>
      </header>
      <main className="auth-main">
        <div className="auth-content-wrapper">
          <div className="auth-card glass-card">
            <div className="auth-toggle">
              <button
                type="button"
                className={mode === 'login' ? 'toggle active' : 'toggle'}
                onClick={() => setMode('login')}
              >
                Login
              </button>
              <button
                type="button"
                className={mode === 'register' ? 'toggle active' : 'toggle'}
                onClick={() => setMode('register')}
              >
                Create account
              </button>
            </div>

            <h1>{mode === 'login' ? 'Welcome back' : 'Create your Rentora account'}</h1>
            <p className="subtitle">
              {mode === 'login'
                ? 'Sign in to access your dashboard.'
                : 'Sign up and choose whether you are an owner or a tenant.'}
            </p>

            <form onSubmit={handleSubmit} className="auth-form">
              <div className="field">
                <label>Sign in as</label>
                <div className="role-row">
                  <button
                    type="button"
                    className={role === 'owner' ? 'pill-option active' : 'pill-option'}
                    onClick={() => setRole('owner')}
                  >
                    Owner
                  </button>
                  <button
                    type="button"
                    className={role === 'tenant' ? 'pill-option active' : 'pill-option'}
                    onClick={() => setRole('tenant')}
                  >
                    Tenant
                  </button>
                </div>
              </div>

              <div className="field">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  placeholder="you@example.com"
                />
              </div>

              <div className="field">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  minLength={6}
                  placeholder="At least 6 characters"
                />
              </div>

              {error && <div className="error">{error}</div>}

              <button className="btn btn-primary full" type="submit" disabled={loading}>
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Login'
                  : 'Create account'}
              </button>
              <div className="text-center mt-1 mb-1" style={{ color: '#9ca3af', fontSize: '0.8rem', fontWeight: 600 }}>OR</div>
              <button 
                className="btn btn-ghost full" 
                type="button" 
                onClick={handleGoogleAuth} 
                disabled={loading}
              >
                <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/smartlock/google.svg" alt="Google" style={{ width: '18px' }} />
                Sign in with Google
              </button>
            </form>
          </div>

          <div className="auth-info-section">
            <div className="info-box glass-card">
              <h3>For owners</h3>
              <p>See all your units, occupancy and rent in one place. No more spreadsheets or scattered messages.</p>
              <ul>
                <li>Portfolio-level rent snapshot</li>
                <li>Vacancy and occupancy overview</li>
                <li>Space to plug in maintenance and history</li>
              </ul>
            </div>
            <div className="info-box glass-card">
              <h3>For tenants</h3>
              <p>Always know how much you pay, what is due and where to raise an issue when something breaks.</p>
              <ul>
                <li>Clear monthly rent amount</li>
                <li>Simple status for paid vs pending</li>
                <li>Shortcut to payment and complaints (future)</li>
              </ul>
            </div>

          </div>
        </div>
      </main>
    </div>
  );
}

