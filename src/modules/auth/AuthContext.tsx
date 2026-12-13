import {
  ReactNode,
  createContext,
  useContext,
  useEffect,
  useState
} from 'react';
import {
  User,
  onAuthStateChanged,
  signOut as firebaseSignOut
} from 'firebase/auth';
import { auth, db } from '../../firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { sendLoginNotificationEmail } from '../../services/emailService';

const loginEmailSentKey = (uid: string) => `rentora_login_email_${uid}`;

type Role = 'owner' | 'tenant' | 'admin';

interface AppUser {
  firebaseUser: User;
  role: Role;
  photoURL?: string | null;
  phoneNumber?: string | null;
  isVerified?: boolean;
  governmentIdUrl?: string | null;
}

interface AuthContextValue {
  user: AppUser | null;
  loading: boolean;
  setRoleForCurrentUser: (role: Role) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async firebaseUser => {
      if (!firebaseUser) {
        setUser(null);
        setLoading(false);
        return;
      }

      const docRef = doc(db, 'users', firebaseUser.uid);
      const snap = await getDoc(docRef);
      const data = snap.data() as {
        role?: Role;
        photoURL?: string;
        phoneNumber?: string;
        isVerified?: boolean;
        governmentIdUrl?: string;
      } | undefined;
      
      let role: Role = data?.role ?? 'tenant';
      if (firebaseUser.email === 'admin@rentora.com') {
        role = 'admin';
        // Ensure Firestore is updated so the role persists correctly
        if (data?.role !== 'admin') {
          setDoc(docRef, { role: 'admin', email: firebaseUser.email }, { merge: true }).catch(console.error);
        }
      }
      
      const photoURL = data?.photoURL ?? firebaseUser.photoURL;
      const phoneNumber = data?.phoneNumber ?? firebaseUser.phoneNumber;
      const isVerified = data?.isVerified ?? false;
      const governmentIdUrl = data?.governmentIdUrl ?? null;

      // Capture geolocation if available
      if ('geolocation' in navigator) {
        navigator.geolocation.getCurrentPosition(
          async (position) => {
            const { latitude, longitude } = position.coords;
            try {
              await setDoc(docRef, {
                location: {
                  latitude,
                  longitude,
                  timestamp: serverTimestamp()
                }
              }, { merge: true });
              console.log('Location saved successfully');
            } catch (err) {
              console.error('Failed to save location to Firestore:', err);
            }
          },
          (error) => {
            console.warn('Geolocation permission denied or error:', error.message);
          }
        );
      }

      setUser({ 
        firebaseUser, 
        role,
        photoURL,
        phoneNumber,
        isVerified,
        governmentIdUrl
      });
      setLoading(false);

      // Automated login email — once per browser session
      if (firebaseUser.email && !sessionStorage.getItem(loginEmailSentKey(firebaseUser.uid))) {
        sendLoginNotificationEmail({
          email: firebaseUser.email,
          displayName: firebaseUser.displayName,
          role
        })
          .then(result => {
            if (result.ok) {
              sessionStorage.setItem(loginEmailSentKey(firebaseUser.uid), '1');
            }
          })
          .catch(console.error);
      }
    });

    return () => unsub();
  }, []);

  const setRoleForCurrentUser = async (role: Role) => {
    if (!auth.currentUser) return;
    const docRef = doc(db, 'users', auth.currentUser.uid);
    
    // Capture geolocation if available when submitting role
    let locationData = {};
    if ('geolocation' in navigator) {
      try {
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject);
        });
        locationData = {
          location: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            timestamp: serverTimestamp()
          }
        };
      } catch (error) {
         console.warn('Geolocation permission denied or error during setRole:', error);
      }
    }

    await setDoc(
      docRef,
      {
        role,
        email: auth.currentUser.email,
        displayName: auth.currentUser.displayName ?? null,
        ...locationData
      },
      { merge: true }
    );
    setUser(prev => (prev ? { ...prev, role } : prev));
  };

  const signOut = async () => {
    const uid = auth.currentUser?.uid;
    await firebaseSignOut(auth);
    if (uid) sessionStorage.removeItem(loginEmailSentKey(uid));
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        setRoleForCurrentUser,
        signOut
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}

