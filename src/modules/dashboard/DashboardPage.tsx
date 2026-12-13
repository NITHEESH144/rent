import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '../../firebase';
import { useAuth } from '../auth/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Home, Building2, MessageSquare, ClipboardList, Settings, Wrench, FileText, ScrollText } from 'lucide-react';
import { AgreementsHub } from '../agreements/AgreementsHub';

import { 
  Property, 
  RentalRequest, 
  Complaint, 
  BillingMethod, 
  BillingDetails, 
  ThreadSummary,
  Message as OwnerMessage,
  Payment,
  MaintenanceRequest,
  AppNotification
} from '../../types';
import { propertyService } from '../../services/propertyService';
import { messageService } from '../../services/messageService';
import { requestService, canTenantDeleteRequest, requestCreatedAtMs } from '../../services/requestService';
import { agreementService } from '../../services/agreementService';
import { AgreementDocument } from '../../types/agreements';
import { AgreementDetailsModal } from '../../components/agreements/AgreementDetailsModal';
import { paymentService } from '../../services/paymentService';
import { maintenanceService } from '../../services/maintenanceService';
import { notificationService } from '../../services/notificationService';
import { useProperties } from '../../hooks/useProperties';
import { useInbox } from '../../hooks/useInbox';
import { useDashboardStats } from '../../hooks/useDashboardStats';
import { PropertyListItem } from '../../components/dashboard/PropertyListItem';
import { StatusPill } from '../../components/common/StatusPill';
import { BackButton } from '../../components/common/BackButton';
import { AILeaseAssistant } from '../features/AILeaseAssistant';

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

function firestoreErrorHint(err: unknown): string {
  const code = (err as { code?: string })?.code;
  if (code === 'permission-denied') {
    return 'Firestore blocked delete (permission-denied). Publish firestore.rules in Firebase Console — project: ai-study-planner-321a1';
  }
  return (err as { message?: string })?.message ?? 'Unknown error';
}

function formatRequestDateTime(ts: unknown): string {
  if (!ts) return 'Date unknown';
  const d =
    typeof (ts as { toDate?: () => Date }).toDate === 'function'
      ? (ts as { toDate: () => Date }).toDate()
      : new Date(ts as string | number);
  if (Number.isNaN(d.getTime())) return 'Date unknown';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

export function DashboardPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const isOwner = user?.role === 'owner';
  const isTenant = user?.role === 'tenant';
  const [activeTab, setActiveTab] = useState<'home' | 'properties' | 'inbox' | 'requests' | 'settings' | 'lease' | 'agreements'>('home');
  
  const { properties, loading: loadingProperties } = useProperties(isOwner ? user?.firebaseUser.uid : undefined);
  
  const [monthCollected, setMonthCollected] = useState<number>(0);
  const [monthDue, setMonthDue] = useState<number>(0);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newRent, setNewRent] = useState('');
  const [newDeposit, setNewDeposit] = useState('');
  const [newPurpose, setNewPurpose] = useState<'rent' | 'lease' | 'both'>('rent');
  const [newLeaseAmount, setNewLeaseAmount] = useState('');
  const [newLeaseDeposit, setNewLeaseDeposit] = useState('');
  const [newMaintenanceFee, setNewMaintenanceFee] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newAmenities, setNewAmenities] = useState('');
  const [newImages, setNewImages] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [ownerEmail, setOwnerEmail] = useState<string | null>(null);
  const [messageText, setMessageText] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [messageSent, setMessageSent] = useState<string | null>(null);

  const [activeThread, setActiveThread] = useState<{
    propertyId: string;
    tenantId: string;
  } | null>(null);
  const [threadMessages, setThreadMessages] = useState<OwnerMessage[]>([]);
  const [tenantThreadMessages, setTenantThreadMessages] = useState<OwnerMessage[]>(
    []
  );
  const [tenantActiveThread, setTenantActiveThread] = useState<{
    propertyId: string;
    ownerId: string;
  } | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [replySent, setReplySent] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showInbox, setShowInbox] = useState(false);
  const [openOwnerThreadKey, setOpenOwnerThreadKey] = useState<string | null>(null);
  const [openTenantThreadKey, setOpenTenantThreadKey] = useState<string | null>(null);
  const [mediaProperty, setMediaProperty] = useState<Property | null>(null);
  const [uploading360, setUploading360] = useState(false);
  const [upload360Error, setUpload360Error] = useState<string | null>(null);
  const [ownerComplaints, setOwnerComplaints] = useState<Complaint[]>([]);
  const [ownerRentalRequests, setOwnerRentalRequests] = useState<RentalRequest[]>([]);
  const [tenantRentalRequests, setTenantRentalRequests] = useState<RentalRequest[]>([]);
  const [uploadingDocsFor, setUploadingDocsFor] = useState<string | null>(null);
  const [docsError, setDocsError] = useState<string | null>(null);
  const [showLocationPopup, setShowLocationPopup] = useState(false);
  const [counterpartLocations, setCounterpartLocations] = useState<Record<string, { lat: number, lng: number, time: string, role?: string }>>({});
  const [loadingLocations, setLoadingLocations] = useState(false);
  const [ownerBillingMethods, setOwnerBillingMethods] = useState<BillingMethod[]>([]);
  const [showBillingSettings, setShowBillingSettings] = useState(false);
  const [savingBilling, setSavingBilling] = useState(false);
  const [tenantPayModalData, setTenantPayModalData] = useState<{
    propertyId: string;
    propertyName: string;
    ownerId: string;
    amount: number;
    agreementType: string;
    requestId: string;
    isInitialDeposit?: boolean;
  } | null>(null);
  const [tenantPayAmount, setTenantPayAmount] = useState('');
  const [tenantPayMethod, setTenantPayMethod] = useState<'card' | 'upi' | 'bank'>('upi');
  const [tenantPayProcessing, setTenantPayProcessing] = useState(false);
  const [tenantPaySuccess, setTenantPaySuccess] = useState(false);
  const [tenantPayRef, setTenantPayRef] = useState('');
  const [tenantPayError, setTenantPayError] = useState<string | null>(null);
  const [billingError, setBillingError] = useState<string | null>(null);
  const [newBillingMethod, setNewBillingMethod] = useState<BillingDetails>({});
  const [showAddBilling, setShowAddBilling] = useState(false);
  const [showPaymentConfirmModal, setShowPaymentConfirmModal] = useState<RentalRequest | null>(null);
  const [confirmingPayment, setConfirmingPayment] = useState(false);
  const [confirmMethodId, setConfirmMethodId] = useState('');
  const [confirmTransactionId, setConfirmTransactionId] = useState('');
  const [confirmScreenshot, setConfirmScreenshot] = useState<File | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [reviewNoteByRequest, setReviewNoteByRequest] = useState<Record<string, string>>(
    {}
  );
  const [ownerBillingMethodsById, setOwnerBillingMethodsById] = useState<Record<string, BillingMethod[]>>(
    {}
  );
  const [complaintReplyById, setComplaintReplyById] = useState<Record<string, string>>({});
  const [selectedRequest, setSelectedRequest] = useState<RentalRequest | null>(null);
  const [selectedPaymentIds, setSelectedPaymentIds] = useState<Set<string>>(new Set());
  const [deletingPayments, setDeletingPayments] = useState(false);
  const [selectedRequestIds, setSelectedRequestIds] = useState<Set<string>>(new Set());
  const [deletingRequests, setDeletingRequests] = useState(false);
  const [tenantAgreements, setTenantAgreements] = useState<AgreementDocument[]>([]);
  const [agreementDetailView, setAgreementDetailView] = useState<{
    agreement: AgreementDocument | null;
    request: RentalRequest;
  } | null>(null);
  
  const myUid = useMemo(() => user?.firebaseUser.uid ?? null, [user]);
  const propertyTitleById = useMemo(() => {
    const map = new Map<string, string>();
    properties.forEach(p => map.set(p.id, p.title));
    return map;
  }, [properties]);

  const { threads, messages, unreadCount } = useInbox(
    user?.firebaseUser.uid,
    user?.role,
    propertyTitleById
  );
  const ownerThreads = threads;
  const tenantThreads = threads;
  const tenantInboxMessages = messages;

  const [payments, setPayments] = useState<Payment[]>([]);
  const [maintenanceRequests, setMaintenanceRequests] = useState<MaintenanceRequest[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [filterStatus, setFilterStatus] = useState<'all' | 'vacant' | 'occupied'>('all');
  const [filterPurpose, setFilterPurpose] = useState<'all' | 'rent' | 'lease'>('all');
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 1000000]);

  const stats = useDashboardStats(properties, payments);

  useEffect(() => {
    if (!user) return;
    let unsubP: () => void;
    let unsubM: () => void;
    let unsubN: () => void;

    if (user.role === 'owner') {
      unsubP = paymentService.subscribeToOwnerPayments(user.firebaseUser.uid, (list) => {
        setPayments([...list].sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)));
      });
      unsubM = maintenanceService.subscribeToOwnerMaintenance(user.firebaseUser.uid, (list) => {
        setMaintenanceRequests([...list].sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)));
      });
    } else {
      unsubP = paymentService.subscribeToTenantPayments(user.firebaseUser.uid, (list) => {
        setPayments([...list].sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)));
      });
      unsubM = maintenanceService.subscribeToTenantMaintenance(user.firebaseUser.uid, (list) => {
        setMaintenanceRequests([...list].sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)));
      });
    }
    unsubN = notificationService.subscribeToNotifications(user.firebaseUser.uid, (list) => {
      setNotifications([...list].sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)));
    });

    return () => {
      unsubP?.();
      unsubM?.();
      unsubN?.();
    };
  }, [user]);

  const filteredProperties = useMemo(() => {
    return properties.filter(p => {
      const matchesSearch = p.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                           p.city.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = filterStatus === 'all' || p.status === filterStatus;
      
      const isLease = p.purpose === 'lease';
      const isRent = p.purpose === 'rent' || !p.purpose;
      const isBoth = p.purpose === 'both';
      
      const matchesPurpose = 
        filterPurpose === 'all' || 
        (filterPurpose === 'rent' && (isRent || isBoth)) || 
        (filterPurpose === 'lease' && (isLease || isBoth));
        
      const propPrice = isLease ? (p.leaseAmount || 0) : p.rentAmount;
      const matchesPrice = isBoth 
        ? ((p.rentAmount >= priceRange[0] && p.rentAmount <= priceRange[1]) || ((p.leaseAmount || 0) >= priceRange[0] && (p.leaseAmount || 0) <= priceRange[1]))
        : (propPrice >= priceRange[0] && propPrice <= priceRange[1]);

      return matchesSearch && matchesStatus && matchesPurpose && matchesPrice;
    });
  }, [properties, searchTerm, filterStatus, filterPurpose, priceRange]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  // Data fetching is now handled by custom hooks useProperties and useInbox.

  useEffect(() => {
    if (!user || user.role !== 'owner') return;
    const q = query(
      collection(db, 'maintenance_requests'),
      where('ownerId', '==', user.firebaseUser.uid)
    );
    const unsub = onSnapshot(q, snap => {
      const list: Complaint[] = [];
      snap.forEach(d => {
        const data = d.data() as any;
        list.push({
          id: d.id,
          propertyId: data.propertyId,
          ownerId: data.ownerId,
          tenantId: data.tenantId,
          title: data.title ?? 'Complaint',
          description: data.description ?? '',
          status: data.status ?? 'open',
          ownerReply: data.ownerReply ?? ''
        });
      });
      setOwnerComplaints(list);
    });
    return () => unsub();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const q =
      user.role === 'owner'
        ? query(
            collection(db, 'rental_requests'),
            where('ownerId', '==', user.firebaseUser.uid)
          )
        : user.role === 'tenant'
        ? query(
            collection(db, 'rental_requests'),
            where('tenantId', '==', user.firebaseUser.uid)
          )
        : null;
    if (!q) return;
    const unsub = onSnapshot(q, snap => {
      const list: RentalRequest[] = [];
      snap.forEach(d => {
        const data = d.data() as any;
        list.push({
          id: d.id,
          propertyId: data.propertyId,
          ownerId: data.ownerId,
          tenantId: data.tenantId,
          status: data.status ?? 'pending',
          agreementType: data.agreementType,
          kycDocs: data.kycDocs,
          agreementUrl: data.agreementUrl,
          leaseStartDate: data.leaseStartDate,
          leaseEndDate: data.leaseEndDate,
          documents: data.documents ?? {},
          documentReviewStatus: data.documentReviewStatus ?? 'pending',
          documentReviewNote: data.documentReviewNote ?? '',
          advanceStatus: data.advanceStatus ?? 'none',
          advancePaymentDetails: data.advancePaymentDetails,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt
        });
      });
      if (user.role === 'owner') setOwnerRentalRequests(list);
      if (user.role === 'tenant') setTenantRentalRequests(list);
    });
    return () => unsub();
  }, [user]);

  useEffect(() => {
    if (!user || user.role !== 'tenant') return;
    return agreementService.subscribeTenantAgreements(user.firebaseUser.uid, setTenantAgreements);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    if (user.role !== 'owner') return;
    if (!activeThread) return;

    const q = query(
      collection(db, 'messages'),
      where('ownerId', '==', user.firebaseUser.uid),
      where('tenantId', '==', activeThread.tenantId),
      where('propertyId', '==', activeThread.propertyId)
    );

    const unsub = onSnapshot(q, snap => {
      const list: OwnerMessage[] = [];
      snap.forEach(docSnap => {
        const data = docSnap.data() as any;
        list.push({
          id: docSnap.id,
          propertyId: data.propertyId,
          tenantId: data.tenantId,
          ownerId: data.ownerId,
          body: data.body ?? '',
          senderId: data.senderId,
          read: Boolean(data.read),
          createdAt: data.createdAt
        });
      });
      list.sort((a, b) => {
        const aMs =
          (a.createdAt as any)?.toMillis?.() ??
          (typeof (a.createdAt as any) === 'number' ? (a.createdAt as any) : 0);
        const bMs =
          (b.createdAt as any)?.toMillis?.() ??
          (typeof (b.createdAt as any) === 'number' ? (b.createdAt as any) : 0);
        return aMs - bMs;
      });
      setThreadMessages(list);

      // Mark incoming as read when viewing thread
      list.forEach(m => {
        if (!m.read && m.senderId && m.senderId !== user.firebaseUser.uid) {
          updateDoc(doc(db, 'messages', m.id), { read: true }).catch(() => {});
        }
      });
    });

    return () => unsub();
  }, [user, activeThread]);

  useEffect(() => {
    if (!user) return;
    if (user.role !== 'tenant') return;
    
    // Listen to current active thread or selected property
    const propId = tenantActiveThread?.propertyId || selectedProperty?.id;
    const ownId = tenantActiveThread?.ownerId || selectedProperty?.ownerId;
    
    if (!propId || !ownId) {
      setTenantThreadMessages([]);
      return;
    }

    const q = query(
      collection(db, 'messages'),
      where('tenantId', '==', user.firebaseUser.uid),
      where('propertyId', '==', propId),
      where('ownerId', '==', ownId)
    );

    const unsub = onSnapshot(q, snap => {
      const list: OwnerMessage[] = [];
      snap.forEach(docSnap => {
        const data = docSnap.data() as any;
        list.push({
          id: docSnap.id,
          propertyId: data.propertyId,
          tenantId: data.tenantId,
          ownerId: data.ownerId,
          body: data.body ?? '',
          senderId: data.senderId,
          read: Boolean(data.read),
          createdAt: data.createdAt
        });
      });
      list.sort((a, b) => {
        const aMs =
          (a.createdAt as any)?.toMillis?.() ??
          (typeof (a.createdAt as any) === 'number' ? (a.createdAt as any) : 0);
        const bMs =
          (b.createdAt as any)?.toMillis?.() ??
          (typeof (b.createdAt as any) === 'number' ? (b.createdAt as any) : 0);
        return aMs - bMs;
      });
      setTenantThreadMessages(list);

      // Mark incoming as read when viewing thread
      list.forEach(m => {
        if (!m.read && m.senderId && m.senderId !== user.firebaseUser.uid) {
          updateDoc(doc(db, 'messages', m.id), { read: true }).catch(() => {});
        }
      });
    });

    return () => unsub();
  }, [user, selectedProperty, tenantActiveThread]);

  useEffect(() => {
    if (!user || user.role !== 'owner') return;
    getDoc(doc(db, 'users', user.firebaseUser.uid))
      .then(snap => {
        const data = snap.data() as any;
        if (data?.billingMethods) {
          setOwnerBillingMethods(data.billingMethods);
        }
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!isTenant || tenantRentalRequests.length === 0) return;
    const uniqueOwnerIds = Array.from(
      new Set(tenantRentalRequests.map(r => r.ownerId).filter(Boolean))
    );
    Promise.all(
      uniqueOwnerIds.map(async ownerId => {
        const snap = await getDoc(doc(db, 'users', ownerId));
        const data = snap.data() as any;
        return [ownerId, (data?.billingMethods ?? []) as BillingMethod[]] as const;
      })
    )
      .then(entries => {
        const map: Record<string, BillingMethod[]> = {};
        entries.forEach(([id, billing]) => {
          map[id] = billing;
        });
        setOwnerBillingMethodsById(map);
      })
      .catch(() => {});
  }, [isTenant, tenantRentalRequests]);

  const fetchCounterpartLocations = async () => {
    if (!user) return;
    setLoadingLocations(true);
    setShowLocationPopup(true);
    try {
      const locationData: Record<string, { lat: number, lng: number, time: string, role?: string }> = {};
      
      // Fetch current user's location first from Firestore
      const currentUserSnap = await getDoc(doc(db, 'users', user.firebaseUser.uid));
      if (currentUserSnap.exists()) {
          const data = currentUserSnap.data();
          if (data.location) {
             locationData[user.firebaseUser.uid] = {
                 lat: data.location.latitude,
                 lng: data.location.longitude,
                 time: data.location.timestamp ? new Date(data.location.timestamp.toMillis()).toLocaleString() : 'Unknown',
                 role: isOwner ? 'Owner (You)' : 'Tenant (You)'
             };
          }
      }

      if (isOwner) {
        // Fetch locations for all tenants across properties
        const tenantIds = new Set(ownerThreads.map(t => t.tenantId).filter(Boolean));
        for (const tid of tenantIds) {
           if (!tid) continue;
           const userSnap = await getDoc(doc(db, 'users', tid));
           if (userSnap.exists()) {
             const data = userSnap.data();
             if (data.location) {
               locationData[tid] = { 
                 lat: data.location.latitude, 
                 lng: data.location.longitude, 
                 time: data.location.timestamp ? new Date(data.location.timestamp.toMillis()).toLocaleString() : 'Unknown',
                 role: 'Tenant'
               };
             }
           }
        }
      } else if (isTenant) {
        // Fetch locations for all property owners
        const ownerIds = new Set(properties.map(p => p.ownerId).filter(Boolean));
        for (const oid of ownerIds) {
           if (!oid) continue;
           const userSnap = await getDoc(doc(db, 'users', oid));
           if (userSnap.exists()) {
             const data = userSnap.data();
             if (data.location) {
               locationData[oid] = { 
                 lat: data.location.latitude, 
                 lng: data.location.longitude, 
                 time: data.location.timestamp ? new Date(data.location.timestamp.toMillis()).toLocaleString() : 'Unknown',
                 role: 'Owner'
               };
             }
           }
        }
      }
      setCounterpartLocations(locationData);
    } catch (err) {
      console.error('Failed to load locations', err);
    } finally {
      setLoadingLocations(false);
    }
  };

  if (!user) return null;

  const openPropertyDetails = async (property: Property) => {
    if (!isTenant) return;
    setSelectedProperty(property);
    setOwnerEmail(null);
    setMessageText('');
    setMessageSent(null);
    setError(null);

    if (!property.ownerId) return;
    try {
      const ownerSnap = await getDoc(doc(db, 'users', property.ownerId));
      const data = ownerSnap.data() as { email?: string } | undefined;
      setOwnerEmail(data?.email ?? null);
    } catch {
      setOwnerEmail(null);
    }
  };

  const sendMessageToOwner = async (e: FormEvent) => {
    e.preventDefault();
    if (!isTenant || !selectedProperty) return;
    if (!selectedProperty.ownerId) {
      setError('This property is missing an owner. Cannot send message.');
      return;
    }
    const body = messageText.trim();
    if (!body) {
      setError('Please type a message first.');
      return;
    }

    try {
      setSendingMessage(true);
      setError(null);
      await addDoc(collection(db, 'messages'), {
        propertyId: selectedProperty.id,
        ownerId: selectedProperty.ownerId,
        tenantId: user.firebaseUser.uid,
        senderId: user.firebaseUser.uid,
        body,
        createdAt: serverTimestamp(),
        read: false
      });
      setMessageText('');
      setMessageSent('Message sent to owner.');
    } catch (err) {
      const msg =
        (err as { message?: string } | null | undefined)?.message ??
        'Could not send message. Please try again.';
      setError(msg);
    } finally {
      setSendingMessage(false);
    }
  };

  const toggleOccupancy = async (property: Property) => {
    if (!isOwner) return;
    try {
      setError(null);
      const nextStatus: Property['status'] =
        property.status === 'vacant' ? 'occupied' : 'vacant';
      await updateDoc(doc(db, 'properties', property.id), {
        status: nextStatus
      });
    } catch {
      setError('Could not update status. Please try again.');
    }
  };

  const markMessageRead = async (m: OwnerMessage) => {
    if (!isOwner) return;
    if (m.read) return;
    try {
      await updateDoc(doc(db, 'messages', m.id), { read: true });
    } catch {
      // non-blocking
    }
  };

  const openThread = async (m: OwnerMessage) => {
    if (!isOwner) return;
    if (!m.propertyId || !m.tenantId) return;
    setActiveThread({ propertyId: m.propertyId, tenantId: m.tenantId });
    setTenantActiveThread(null);
    setThreadMessages([]);
    setReplyText('');
    setReplyError(null);
    setReplySent(null);
    await markMessageRead(m);
  };

  const openOwnerThreadFromSummary = (t: ThreadSummary) => {
    if (!isOwner) return;
    if (!t.propertyId || !t.tenantId) return;
    if (openOwnerThreadKey === t.key) {
      setOpenOwnerThreadKey(null);
      setActiveThread(null);
      setThreadMessages([]);
      setReplyText('');
      setReplyError(null);
      setReplySent(null);
      return;
    }
    setOpenOwnerThreadKey(t.key);
    setOpenTenantThreadKey(null);
    setActiveThread({ propertyId: t.propertyId, tenantId: t.tenantId });
    setTenantActiveThread(null);
    setThreadMessages([]);
    setReplyText('');
    setReplyError(null);
    setReplySent(null);
  };

  const openTenantThread = async (t: ThreadSummary) => {
    if (!isTenant) return;
    if (!t.propertyId || !t.ownerId || !user) return;
    if (openTenantThreadKey === t.key) {
      setOpenTenantThreadKey(null);
      setTenantActiveThread(null);
      setReplyText('');
      setReplyError(null);
      setReplySent(null);
      return;
    }
    setOpenTenantThreadKey(t.key);
    setOpenOwnerThreadKey(null);
    setTenantActiveThread({ propertyId: t.propertyId, ownerId: t.ownerId });
    setActiveThread(null);
    setReplyText('');
    setReplyError(null);
    setReplySent(null);

    // mark unread incoming as read for this thread
    tenantInboxMessages.forEach(m => {
      if (
        m.propertyId === t.propertyId &&
        m.ownerId === t.ownerId &&
        !m.read &&
        m.senderId &&
        m.senderId !== user.firebaseUser.uid
      ) {
        updateDoc(doc(db, 'messages', m.id), { read: true }).catch(() => {});
      }
    });
  };

  const sendReplyToTenant = async (e: FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    if (!activeThread) return;
    const body = replyText.trim();
    if (!body) {
      setReplyError('Please type a reply first.');
      return;
    }

    try {
      setSendingReply(true);
      setReplyError(null);
      setReplySent(null);
      await addDoc(collection(db, 'messages'), {
        propertyId: activeThread.propertyId,
        ownerId: user.firebaseUser.uid,
        tenantId: activeThread.tenantId,
        senderId: user.firebaseUser.uid,
        body,
        createdAt: serverTimestamp(),
        read: false
      });
      setReplyText('');
      setReplySent('Reply sent.');
      
      // Mark all current thread messages as read
      threadMessages.forEach(m => {
        if (!m.read && m.senderId !== user.firebaseUser.uid) {
          updateDoc(doc(db, 'messages', m.id), { read: true }).catch(() => {});
        }
      });
    } catch (err) {
      const msg =
        (err as { message?: string } | null | undefined)?.message ??
        'Could not send reply. Please try again.';
      setReplyError(msg);
    } finally {
      setSendingReply(false);
    }
  };

  const sendReplyAsTenant = async (e: FormEvent) => {
    e.preventDefault();
    if (!isTenant) return;
    if (!tenantActiveThread || !user) return;
    const body = replyText.trim();
    if (!body) {
      setReplyError('Please type a reply first.');
      return;
    }

    try {
      setSendingReply(true);
      setReplyError(null);
      setReplySent(null);
      await addDoc(collection(db, 'messages'), {
        propertyId: tenantActiveThread.propertyId,
        ownerId: tenantActiveThread.ownerId,
        tenantId: user.firebaseUser.uid,
        senderId: user.firebaseUser.uid,
        body,
        createdAt: serverTimestamp(),
        read: false
      });
      setReplyText('');
      setReplySent('Reply sent.');
      
      // Mark all current thread messages as read
      tenantThreadMessages.forEach(m => {
        if (!m.read && m.senderId !== user.firebaseUser.uid) {
          updateDoc(doc(db, 'messages', m.id), { read: true }).catch(() => {});
        }
      });
    } catch (err) {
      const msg =
        (err as { message?: string } | null | undefined)?.message ??
        'Could not send reply. Please try again.';
      setReplyError(msg);
    } finally {
      setSendingReply(false);
    }
  };

  const handleUpload360 = async (files: FileList | null, property: Property) => {
    if (!files || files.length === 0) return;
    if (!isOwner) return;
    try {
      setUploading360(true);
      setUpload360Error(null);

      const urls = await Promise.all(
        Array.from(files).map(async file => {
          return await uploadToCloudinary(file);
        })
      );

      if (urls.length > 0) {
        await updateDoc(doc(db, 'properties', property.id), {
          images360: arrayUnion(...urls)
        });
      }
    } catch (err) {
      const msg =
        (err as { message?: string } | null | undefined)?.message ??
        'Could not upload images. Please try again.';
      setUpload360Error(msg);
    } finally {
      setUploading360(false);
    }
  };

  const handleDeleteImage = async (propertyId: string, url: string) => {
    try {
      await updateDoc(doc(db, 'properties', propertyId), {
        images360: arrayRemove(url)
      });
      setToast('Image removed.');
    } catch {
      setError('Could not remove image.');
    }
  };

  const handleRentalDecision = async (
    req: RentalRequest,
    decision: 'accepted' | 'rejected'
  ) => {
    if (!isOwner) return;
    try {
      await updateDoc(doc(db, 'rental_requests', req.id), {
        status: decision,
        updatedAt: serverTimestamp()
      });
      if (decision === 'accepted') {
        await updateDoc(doc(db, 'properties', req.propertyId), {
          status: 'occupied',
          currentTenantId: req.tenantId,
          updatedAt: serverTimestamp()
        });
        setToast('Rental request accepted. Tenant can now pay in Properties tab.');
      } else {
        setToast('Rental request rejected.');
      }
    } catch (err) {
      setError('Could not update rental request.');
    }
  };

  const handleUploadKycDocs = async (
    req: RentalRequest,
    files: { aadhaar?: File | null; voter?: File | null; pan?: File | null }
  ) => {
    if (!isTenant || !user) return;
    try {
      setDocsError(null);
      setUploadingDocsFor(req.id);
      const docs: Record<string, string> = {};
      const uploadOne = async (file: File) => {
        return await uploadToCloudinary(file);
      };

      const uploadTasks: Promise<void>[] = [];
      if (files.aadhaar) {
        uploadTasks.push(
          uploadOne(files.aadhaar).then(url => {
            docs.aadhaarUrl = url;
          })
        );
      }
      if (files.voter) {
        uploadTasks.push(
          uploadOne(files.voter).then(url => {
            docs.voterIdUrl = url;
          })
        );
      }
      if (files.pan) {
        uploadTasks.push(
          uploadOne(files.pan).then(url => {
            docs.panUrl = url;
          })
        );
      }
      await Promise.all(uploadTasks);

      await updateDoc(doc(db, 'rental_requests', req.id), {
        documents: {
          ...(req.documents ?? {}),
          ...docs
        },
        documentReviewStatus: 'pending',
        documentReviewNote: '',
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      setDocsError((err as Error).message || 'Could not upload documents.');
    } finally {
      setUploadingDocsFor(null);
    }
  };

  const handleMaintenanceReply = async (
    complaint: Complaint,
    nextStatus: 'assigned' | 'resolved'
  ) => {
    if (!isOwner) return;
    const ownerReply = (complaintReplyById[complaint.id] ?? complaint.ownerReply ?? '').trim();
    try {
      await updateDoc(doc(db, 'maintenance_requests', complaint.id), {
        status: nextStatus,
        ownerReply,
        updatedAt: serverTimestamp()
      });
      setToast('Maintenance response sent');
    } catch (err) {
      setError('Could not reply to maintenance issue.');
    }
  };

  const handleDocumentDecision = async (
    req: RentalRequest,
    decision: 'accepted' | 'rejected'
  ) => {
    if (!isOwner) return;
    const note = (reviewNoteByRequest[req.id] ?? '').trim();
    try {
      const updates: Record<string, unknown> = {
        documentReviewStatus: decision,
        documentReviewNote: note,
        updatedAt: serverTimestamp()
      };
      if (decision === 'accepted' && req.advanceStatus === 'submitted') {
        updates.advanceStatus = 'confirmed';
      }
      await updateDoc(doc(db, 'rental_requests', req.id), updates);
      setToast(
        decision === 'accepted'
          ? 'Documents verified successfully.'
          : 'Document verification rejected.'
      );
      setSelectedRequest(null);
    } catch (err) {
      setError('Could not update document review.');
    }
  };

  const handleConfirmAdvancePayment = async (req: RentalRequest) => {
    if (!isOwner) return;
    try {
      await updateDoc(doc(db, 'rental_requests', req.id), {
        advanceStatus: 'confirmed',
        updatedAt: serverTimestamp()
      });
      setToast('Payment confirmed. Property is now active for the tenant.');
      setSelectedRequest(null);
    } catch {
      setError('Could not confirm payment.');
    }
  };

  const addBillingMethod = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !isOwner) return;
    try {
      setSavingBilling(true);
      setBillingError(null);
      const methodId = Math.random().toString(36).substring(2, 9);
      const newMethod: BillingMethod = { ...newBillingMethod, id: methodId };
      const updatedMethods = [...ownerBillingMethods, newMethod];
      await updateDoc(doc(db, 'users', user.firebaseUser.uid), {
        billingMethods: updatedMethods,
        updatedAt: serverTimestamp()
      });
      setOwnerBillingMethods(updatedMethods);
      setNewBillingMethod({});
      setShowAddBilling(false);
      setToast('Billing method added');
    } catch (err) {
      setBillingError('Could not add billing method.');
    } finally {
      setSavingBilling(false);
    }
  };

  const deleteBillingMethod = async (methodId: string) => {
    if (!user || !isOwner) return;
    try {
      const updatedMethods = ownerBillingMethods.filter(m => m.id !== methodId);
      await updateDoc(doc(db, 'users', user.firebaseUser.uid), {
        billingMethods: updatedMethods,
        updatedAt: serverTimestamp()
      });
      setOwnerBillingMethods(updatedMethods);
      setToast('Billing method removed');
    } catch (err) {
      alert('Could not remove billing method.');
    }
  };

  const handleConfirmPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !isTenant || !showPaymentConfirmModal) return;
    if (!confirmMethodId || !confirmTransactionId) {
      setConfirmError('Please select a method and enter transaction ID.');
      return;
    }
    
    setConfirmingPayment(true);
    setConfirmError(null);
    try {
      let screenshotUrl = '';
      if (confirmScreenshot) {
        screenshotUrl = await uploadToCloudinary(confirmScreenshot);
      }
      
      await updateDoc(doc(db, 'rental_requests', showPaymentConfirmModal.id), {
        advanceStatus: 'submitted',
        advancePaymentDetails: {
          methodId: confirmMethodId,
          transactionId: confirmTransactionId,
          screenshotUrl,
          submittedAt: serverTimestamp()
        },
        updatedAt: serverTimestamp()
      });
      
      setShowPaymentConfirmModal(null);
      setConfirmMethodId('');
      setConfirmTransactionId('');
      setConfirmScreenshot(null);
      setToast('Payment confirmation submitted');
    } catch (err) {
      setConfirmError('Could not submit payment confirmation.');
    } finally {
      setConfirmingPayment(false);
    }
  };




  const handleAddProperty = async (e: FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;

    const rentNumber = newPurpose === 'lease' ? 0 : Number(newRent);
    const depositNumber = newPurpose === 'lease' ? 0 : Number(newDeposit);
    const leaseNumber = newPurpose === 'rent' ? 0 : Number(newLeaseAmount);
    const leaseDepositNumber = newPurpose === 'rent' ? 0 : Number(newLeaseDeposit);
    const maintenanceFeeNumber = Number(newMaintenanceFee);

    if (
      !newTitle.trim() ||
      !newCity.trim() ||
      (newPurpose !== 'lease' && (!rentNumber || rentNumber < 0)) ||
      (newPurpose !== 'lease' && depositNumber < 0) ||
      (newPurpose !== 'rent' && (!leaseNumber || leaseNumber < 0)) ||
      (newPurpose !== 'rent' && leaseDepositNumber < 0) ||
      maintenanceFeeNumber < 0
    ) {
      setError('Please fill all fields with valid values (Rent or Lease pricing is required).');
      return;
    }

    try {
      setSaving(true);
      setError(null);
      
      let uploadedUrls: string[] = [];
      if (newImages.length > 0) {
        uploadedUrls = await Promise.all(
          newImages.map(async file => {
            return await uploadToCloudinary(file);
          })
        );
      }

      await addDoc(collection(db, 'properties'), {
        ownerId: user.firebaseUser.uid,
        title: newTitle.trim(),
        city: newCity.trim(),
        purpose: newPurpose,
        rentAmount: rentNumber,
        depositAmount: depositNumber,
        leaseAmount: leaseNumber,
        leaseDepositAmount: leaseDepositNumber,
        maintenanceFee: maintenanceFeeNumber,
        ownerPhone: newPhone.trim(),
        status: 'vacant',
        description: newDescription.trim(),
        amenities: newAmenities.split(',').map(a => a.trim()).filter(Boolean),
        images360: uploadedUrls
      });
      setNewTitle('');
      setNewCity('');
      setNewRent('');
      setNewDeposit('');
      setNewPurpose('rent');
      setNewLeaseAmount('');
      setNewLeaseDeposit('');
      setNewMaintenanceFee('');
      setNewPhone('');
      setNewDescription('');
      setNewAmenities('');
      setNewImages([]);
      setShowAddForm(false);
    } catch (err) {
      setError('Could not save property. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const formatPaymentDateTime = (ts: unknown) => {
    if (!ts) return '—';
    const d =
      typeof (ts as { toDate?: () => Date }).toDate === 'function'
        ? (ts as { toDate: () => Date }).toDate()
        : new Date(ts as string | number);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  const togglePaymentSelection = (id: string) => {
    setSelectedPaymentIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllPayments = (ids: string[]) => {
    setSelectedPaymentIds(prev => {
      if (ids.length > 0 && ids.every(id => prev.has(id))) return new Set();
      return new Set(ids);
    });
  };

  const toggleRequestSelection = (id: string) => {
    setSelectedRequestIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllRequests = (ids: string[]) => {
    setSelectedRequestIds(prev => {
      if (ids.length > 0 && ids.every(id => prev.has(id))) return new Set();
      return new Set(ids);
    });
  };

  const releasePropertyIfNoActiveTenancy = async (propertyId: string, excludeRequestId: string) => {
    const stillActive = tenantRentalRequests.some(
      r =>
        r.id !== excludeRequestId &&
        r.propertyId === propertyId &&
        r.status === 'accepted'
    );
    if (!stillActive) {
      try {
        await updateDoc(doc(db, 'properties', propertyId), {
          status: 'vacant',
          currentTenantId: null,
          updatedAt: serverTimestamp()
        });
      } catch {
        /* property may already be vacant */
      }
    }
  };

  const handleDeleteRentalRequest = async (req: RentalRequest) => {
    if (!isTenant || !user) return;
    if (!canTenantDeleteRequest(req)) {
      setToast('Paid or completed requests cannot be deleted.');
      return;
    }
    const title = propertyTitleById.get(req.propertyId) ?? 'this property';
    if (!window.confirm(`Delete your rental request for ${title}?`)) return;
    setDeletingRequests(true);
    try {
      await requestService.deleteRequest(req.id);
      if (req.status === 'accepted') {
        await releasePropertyIfNoActiveTenancy(req.propertyId, req.id);
      }
      setSelectedRequestIds(prev => {
        const next = new Set(prev);
        next.delete(req.id);
        return next;
      });
      setToast('Rental request deleted.');
    } catch (err) {
      console.error('Delete rental request failed:', err);
      setToast(`Delete failed: ${firestoreErrorHint(err)}`);
    } finally {
      setDeletingRequests(false);
    }
  };

  const handleDeleteAllDuplicates = async () => {
    if (!isTenant) return;
    const deletable = tenantRentalRequests.filter(canTenantDeleteRequest);
    const byProperty = new Map<string, RentalRequest[]>();
    deletable.forEach(r => {
      const list = byProperty.get(r.propertyId) ?? [];
      list.push(r);
      byProperty.set(r.propertyId, list);
    });
    const toDelete: RentalRequest[] = [];
    byProperty.forEach(list => {
      if (list.length <= 1) return;
      const sorted = [...list].sort((a, b) => requestCreatedAtMs(b) - requestCreatedAtMs(a));
      toDelete.push(...sorted.slice(1));
    });
    if (toDelete.length === 0) {
      setToast('No duplicate requests to remove.');
      return;
    }
    if (!window.confirm(`Remove ${toDelete.length} duplicate request(s)? The newest request per property will be kept.`)) return;
    setDeletingRequests(true);
    try {
      for (const req of toDelete) {
        await requestService.deleteRequest(req.id);
        if (req.status === 'accepted') {
          await releasePropertyIfNoActiveTenancy(req.propertyId, req.id);
        }
      }
      setSelectedRequestIds(new Set());
      setToast(`Removed ${toDelete.length} duplicate request(s).`);
    } catch (err) {
      console.error('Delete duplicates failed:', err);
      setToast(`Delete failed: ${firestoreErrorHint(err)}`);
    } finally {
      setDeletingRequests(false);
    }
  };

  const handleDeleteSelectedRequests = async () => {
    const ids = Array.from(selectedRequestIds);
    const deletable = tenantRentalRequests.filter(r => ids.includes(r.id) && canTenantDeleteRequest(r));
    if (deletable.length === 0) {
      setToast('Select one or more requests to delete using the checkboxes.');
      return;
    }
    if (!window.confirm(`Delete ${deletable.length} selected request(s)?`)) return;
    setDeletingRequests(true);
    try {
      await requestService.deleteRequests(deletable.map(r => r.id));
      for (const req of deletable) {
        if (req.status === 'accepted') {
          await releasePropertyIfNoActiveTenancy(req.propertyId, req.id);
        }
      }
      setSelectedRequestIds(new Set());
      setToast(`Deleted ${deletable.length} request(s).`);
    } catch (err) {
      console.error('Bulk delete failed:', err);
      setToast(`Delete failed: ${firestoreErrorHint(err)}`);
    } finally {
      setDeletingRequests(false);
    }
  };

  const findOwnerAgreementForRequest = (r: RentalRequest) =>
    tenantAgreements.find(
      a =>
        a.propertyId === r.propertyId &&
        a.tenantId === r.tenantId &&
        (a.status === 'pending_tenant' || a.status === 'completed')
    );

  const handleDeleteSelectedPayments = async () => {
    if (selectedPaymentIds.size === 0) return;
    const count = selectedPaymentIds.size;
    if (!window.confirm(`Delete ${count} payment record(s)? This cannot be undone.`)) return;
    setDeletingPayments(true);
    try {
      await paymentService.deletePayments(Array.from(selectedPaymentIds));
      setSelectedPaymentIds(new Set());
      setToast(`Deleted ${count} payment record(s).`);
    } catch {
      setError('Could not delete selected payments.');
    } finally {
      setDeletingPayments(false);
    }
  };

  const handleTenantQuickPay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantPayModalData || !user) return;
    
    const numeric = Number(tenantPayAmount);
    if (!numeric || numeric <= 0) {
      setTenantPayError('Please enter a valid payment amount.');
      return;
    }
    
    setTenantPayError(null);
    setTenantPayProcessing(true);
    const reference = `PAY-${Date.now().toString(36).toUpperCase()}`;
    
    try {
      await addDoc(collection(db, 'payments'), {
        tenantId: user.firebaseUser.uid,
        ownerId: tenantPayModalData.ownerId,
        propertyId: tenantPayModalData.propertyId,
        amount: numeric,
        currency: 'INR',
        method: tenantPayMethod,
        status: 'paid',
        month: new Date().toLocaleString('default', { month: 'long', year: 'numeric' }),
        reference,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      if (tenantPayModalData.requestId) {
        const requestUpdate: Record<string, unknown> = {
          advancePaymentDetails: {
            methodId: tenantPayMethod,
            transactionId: reference,
            submittedAt: serverTimestamp()
          },
          updatedAt: serverTimestamp()
        };
        if (tenantPayModalData.isInitialDeposit) {
          requestUpdate.advanceStatus = 'confirmed';
        } else {
          requestUpdate.advanceStatus = 'submitted';
        }
        await updateDoc(doc(db, 'rental_requests', tenantPayModalData.requestId), requestUpdate);
      }
      
      setTenantPayRef(reference);
      setTenantPaySuccess(true);
      setToast(
        tenantPayModalData.isInitialDeposit
          ? `Payment of ₹${numeric.toLocaleString()} complete! Check Owned Properties in the Properties tab.`
          : `Payment of ₹${numeric.toLocaleString()} submitted successfully!`
      );
    } catch (err) {
      console.error(err);
      setTenantPayError('Payment submission failed. Please try again.');
    } finally {
      setTenantPayProcessing(false);
    }
  };

  return (
    <div className="page">
      {toast && <div className="toast">{toast}</div>}
      <header className="nav">
        <div className="logo">Rentora</div>
        <div className="nav-actions">
          <div style={{ position: 'relative' }}>
            <button 
              className="btn btn-ghost btn-circle"
              onClick={() => setShowInbox(!showInbox)}
            >
              🔔
              {notifications.some(n => !n.read) && <span className="unread-badge">!</span>}
            </button>
            {showInbox && (
              <div className="notification-dropdown">
                <div style={{ padding: '1rem', borderBottom: '1px solid var(--border-color)', fontWeight: 700 }}>
                  Notifications
                </div>
                {notifications.length === 0 ? (
                  <div className="muted small" style={{ padding: '2rem', textAlign: 'center' }}>No new alerts</div>
                ) : (
                  notifications.map(n => (
                    <div 
                      key={n.id} 
                      className={`notif-item ${n.read ? '' : 'unread'}`}
                      onClick={() => {
                        notificationService.markAsRead(n.id);
                        if (n.link) navigate(n.link);
                      }}
                    >
                      <div className="notif-title">{n.title}</div>
                      <div className="notif-body">{n.body}</div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
          <span className="chip">
            {isOwner && 'Owner Dashboard'}
            {isTenant && 'Tenant Portal'}
          </span>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => setShowSettingsModal(true)}
            title="Account"
          >
            ⚙️
          </button>
        </div>
      </header>

      

      <main className="dash-main">
        <section className="dash-header">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
            <BackButton
              fallback="/"
              label={activeTab === 'home' ? 'Back' : 'Back to Home'}
              onBack={
                activeTab !== 'home'
                  ? () => setActiveTab('home')
                  : undefined
              }
            />
            <div>
              <h1 style={{ margin: 0 }}>
                {isOwner
                  ? 'Owner Dashboard'
                  : isTenant
                  ? 'Tenant Dashboard'
                  : 'Dashboard'}
              </h1>
              <p className="subtitle" style={{ marginTop: '0.35rem', marginBottom: 0 }}>
                Welcome back, {user.firebaseUser.email?.split('@')[0]}
              </p>
            </div>
          </div>
        </section>

        <section className="dash-grid">
          {/* Left Column: Analytics & Property Lists */}
          <div className="dash-stack">
            {isOwner && activeTab === 'home' && (
              <div className="owner-home-row">
                <div className="owner-home-charts">
                  <div className="analytics-grid">
                    <div className="stat-card">
                      <div className="stat-label">Occupancy Rate</div>
                      <div className="stat-value">{stats.occupancyRate}%</div>
                      <div className="chart-bar-container">
                        <div className="chart-bar" style={{ height: '70%' }} data-value="Jan"></div>
                        <div className="chart-bar" style={{ height: '85%' }} data-value="Feb"></div>
                        <div className="chart-bar" style={{ height: '90%' }} data-value="Mar"></div>
                        <div className="chart-bar" style={{ height: stats.occupancyRate + '%' }} data-value="Apr"></div>
                      </div>
                    </div>
                    <div className="stat-card">
                      <div className="stat-label">Total Revenue</div>
                      <div className="stat-value accent">₹ {stats.totalRevenue.toLocaleString()}</div>
                      <div className="item-sub">↑ 12% from last month</div>
                    </div>
                    <div className="stat-card">
                      <div className="stat-label">Pending Rent</div>
                      <div className="stat-value warning">₹ {stats.pendingRent.toLocaleString()}</div>
                      <div className="item-sub" style={{ color: '#ef4444', fontWeight: 700 }}>⚠️ 3 Leases Expiring Soon</div>
                    </div>
                  </div>
                </div>
                <div className="owner-home-side">
                  <div className="dash-card tab-content" id="rent-occupancy">
                    <div className="dash-card-header">
                      <h2>Rent & occupancy</h2>
                    </div>
                    <div className="summary-row">
                      <div className="summary-item">
                        <div className="label">Occupancy Rate</div>
                        <div className="value">{stats.occupancyRate}%</div>
                      </div>
                      <div className="summary-item">
                        <div className="label">Total Revenue</div>
                        <div className="value accent">₹ {stats.totalRevenue.toLocaleString()}</div>
                      </div>
                    </div>
                    <div className="summary-row" style={{ marginTop: '1rem' }}>
                      <div className="summary-item">
                        <div className="label">Pending Rent</div>
                        <div className="value warning">₹ {stats.pendingRent.toLocaleString()}</div>
                      </div>
                      <div className="summary-item">
                        <div className="label">Properties</div>
                        <div className="value">{stats.totalProperties}</div>
                      </div>
                    </div>
                  </div>
                  <div className="dash-card tab-content" id="tenant-complaints">
                    <div className="dash-card-header">
                      <h2>Maintenance Requests</h2>
                    </div>
                    {maintenanceRequests.length === 0 ? (
                      <p className="muted small">All systems normal. No pending requests.</p>
                    ) : (
                      <ul className="list">
                        {maintenanceRequests.slice(0, 5).map(m => (
                          <li key={m.id} className="list-item stack small-gap" style={{ textAlign: 'left', alignItems: 'flex-start' }}>
                            <div className="row-actions full-width space-between">
                              <div className="item-title">{m.title}</div>
                              <StatusPill status={m.status} />
                            </div>
                            <div className="item-sub">{m.description}</div>
                            <div className="row-actions">
                              <button
                                className="btn btn-ghost small"
                                onClick={() => maintenanceService.updateStatus(m.id, 'in_progress')}
                                disabled={m.status === 'in_progress'}
                              >
                                Fixing
                              </button>
                              <button
                                className="btn btn-primary small"
                                onClick={() => maintenanceService.updateStatus(m.id, 'done')}
                              >
                                Resolve
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            )}

            {isTenant && activeTab === 'home' && (
              <div className="lease-card" style={{ background: '#f8fafc', border: '1px dashed var(--border-color)', padding: '1.5rem' }}>
                <div className="dialog-title" style={{ fontSize: '1.05rem', fontWeight: 700 }}>Welcome to your tenant portal</div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.5rem', marginBottom: 0 }}>
                  Browse properties on Home. Track applications, pay after owner approval, and view owned homes in <strong>Properties</strong>. Lease details are under <strong>Lease</strong>.
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="dash-stack" style={{ paddingBottom: "100px" }}>
          {/* Left: core list depending on role */}
          {((isOwner && (activeTab === 'home' || activeTab === 'properties')) || (isTenant && activeTab === 'home')) && (
          <div className="dash-card tab-content">
            <div className="dash-card-header">
              <h2>{isOwner ? 'Your properties' : 'Properties'}</h2>
              {isOwner && (
                <button
                  className="btn btn-ghost small"
                  onClick={() => {
                    setShowAddForm(prev => !prev);
                    setError(null);
                  }}
                >
                  {showAddForm ? 'Cancel' : 'Add property'}
                </button>
              )}
            </div>
            <div className="filter-bar stack small-gap mb-2">
              <div className="item-title">Search & Filters</div>
              <div className="row-actions wrap">
                <div className="field flex-1">
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    placeholder="Search city, area, or title..."
                  />
                </div>
                <select 
                  className="select" 
                  value={filterStatus} 
                  onChange={e => setFilterStatus(e.target.value as any)}
                >
                  <option value="all">All Status</option>
                  <option value="vacant">Vacant</option>
                  <option value="occupied">Occupied</option>
                </select>
                <select 
                  className="select" 
                  value={filterPurpose} 
                  onChange={e => setFilterPurpose(e.target.value as any)}
                  style={{ minWidth: '130px' }}
                >
                  <option value="all">All Types</option>
                  <option value="rent">For Rent Only</option>
                  <option value="lease">For Lease Only</option>
                </select>
                <div className="price-filter row-actions small-gap">
                  <span className="muted small">Max Rent:</span>
                  <input 
                    type="number" 
                    className="input small" 
                    placeholder="100000"
                    onChange={e => setPriceRange([0, Number(e.target.value) || 100000])}
                    style={{ width: '100px' }}
                  />
                </div>
              </div>
            </div>
            
            {filteredProperties.length === 0 ? (
              <p className="muted">
                {isOwner
                  ? 'No properties yet. Add your first property to start tracking rent.'
                  : 'No properties available yet.'}
              </p>
            ) : (
              <ul className="list">
                {filteredProperties.map(p => (
                  <PropertyListItem
                    key={p.id}
                    property={p}
                    isOwner={isOwner}
                    onOpenDetails={isTenant ? openPropertyDetails : () => {}}
                    onToggleOccupancy={isOwner ? toggleOccupancy : undefined}
                    onManageImages={isOwner ? (p) => {
                      setMediaProperty(p);
                      setUpload360Error(null);
                    } : undefined}
                  />
                ))}
              </ul>
            )}
            {isOwner && showAddForm && (
              <div className="overlay" onClick={() => { setShowAddForm(false); setError(null); }}>
                <div className="dialog" onClick={e => e.stopPropagation()}>
                  <div className="dialog-header">
                    <div>
                      <div className="dialog-title">Add New Property</div>
                      <div className="muted small">Enter property details and preview the map.</div>
                    </div>
                    <button
                      className="btn btn-ghost small"
                      onClick={() => { setShowAddForm(false); setError(null); }}
                      type="button"
                    >
                      Close
                    </button>
                  </div>
                  <div className="dialog-body">
                    <form className="stack small-gap" onSubmit={handleAddProperty}>
                <div className="field-row">
                  <label className="field">
                    <span className="label">Property name</span>
                    <input
                      type="text"
                      value={newTitle}
                      onChange={e => setNewTitle(e.target.value)}
                      placeholder="e.g. 2BHK near MG Road"
                    />
                  </label>
                </div>
                <div className="field-row">
                  <label className="field">
                    <span className="label">City / Address</span>
                    <input
                      type="text"
                      value={newCity}
                      onChange={e => setNewCity(e.target.value)}
                      placeholder="e.g. Bangalore – Indiranagar"
                    />
                  </label>
                </div>
                
                {newCity.trim().length > 3 && (
                  <div className="field-row" style={{ marginTop: '0.5rem' }}>
                    <div className="field">
                      <span className="label">Location Preview</span>
                      <iframe 
                        width="100%" 
                        height="200" 
                        style={{ border: 0, borderRadius: '8px', marginTop: '0.25rem' }} 
                        loading="lazy" 
                        allowFullScreen 
                        src={`https://maps.google.com/maps?q=${encodeURIComponent(newCity.trim())}&t=&z=14&ie=UTF8&iwloc=&output=embed`}
                      />
                    </div>
                  </div>
                )}

                 <div className="field-row">
                  <label className="field">
                    <span className="label">Listing Purpose</span>
                    <select
                      value={newPurpose}
                      onChange={e => setNewPurpose(e.target.value as any)}
                      style={{ padding: '0.65rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'white' }}
                    >
                      <option value="rent">For Rent Only</option>
                      <option value="lease">For Lease Only</option>
                      <option value="both">Both Rent & Lease</option>
                    </select>
                  </label>
                </div>

                {(newPurpose === 'rent' || newPurpose === 'both') && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '0.5rem', background: '#f0fdf4', padding: '1rem', borderRadius: '12px', border: '1px solid #bbf7d0' }}>
                    <label className="field">
                      <span className="label" style={{ color: '#166534', fontWeight: 600 }}>Monthly Rent (₹)</span>
                      <input
                        type="number"
                        min={0}
                        value={newRent}
                        onChange={e => setNewRent(e.target.value)}
                        placeholder="e.g. 25000"
                        style={{ border: '1px solid #86efac' }}
                      />
                    </label>
                    <label className="field">
                      <span className="label" style={{ color: '#166534', fontWeight: 600 }}>Rent Deposit (₹)</span>
                      <input
                        type="number"
                        min={0}
                        value={newDeposit}
                        onChange={e => setNewDeposit(e.target.value)}
                        placeholder="e.g. 75000"
                        style={{ border: '1px solid #86efac' }}
                      />
                    </label>
                  </div>
                )}

                {(newPurpose === 'lease' || newPurpose === 'both') && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '0.75rem', background: '#f0f9ff', padding: '1rem', borderRadius: '12px', border: '1px solid #bae6fd' }}>
                    <label className="field">
                      <span className="label" style={{ color: '#075985', fontWeight: 600 }}>Lease Amount (₹)</span>
                      <input
                        type="number"
                        min={0}
                        value={newLeaseAmount}
                        onChange={e => setNewLeaseAmount(e.target.value)}
                        placeholder="e.g. 500000"
                        style={{ border: '1px solid #7dd3fc' }}
                      />
                    </label>
                    <label className="field">
                      <span className="label" style={{ color: '#075985', fontWeight: 600 }}>Lease Deposit (₹)</span>
                      <input
                        type="number"
                        min={0}
                        value={newLeaseDeposit}
                        onChange={e => setNewLeaseDeposit(e.target.value)}
                        placeholder="e.g. 50000"
                        style={{ border: '1px solid #7dd3fc' }}
                      />
                    </label>
                  </div>
                )}
                <div className="field-row">
                  <label className="field">
                    <span className="label">Maintenance fee (₹)</span>
                    <input
                      type="number"
                      min={0}
                      value={newMaintenanceFee}
                      onChange={e => setNewMaintenanceFee(e.target.value)}
                      placeholder="e.g. 2500"
                    />
                  </label>
                </div>
                <div className="field-row">
                  <label className="field">
                    <span className="label">Overview / Description</span>
                    <textarea
                      className="textarea"
                      rows={3}
                      value={newDescription}
                      onChange={e => setNewDescription(e.target.value)}
                      placeholder="Enter a short description"
                    />
                  </label>
                </div>
                <div className="field-row">
                  <label className="field">
                    <span className="label">Amenities (comma-separated)</span>
                    <input
                      type="text"
                      value={newAmenities}
                      onChange={e => setNewAmenities(e.target.value)}
                      placeholder="e.g. WiFi, Pool, Gym"
                    />
                  </label>
                </div>
                <div className="field-row">
                  <label className="field">
                    <span className="label">Owner Phone Number</span>
                    <input
                      type="text"
                      value={newPhone}
                      onChange={e => setNewPhone(e.target.value)}
                      placeholder="e.g. +91 9876543210"
                    />
                  </label>
                </div>
                <div className="field-row">
                  <label className="field">
                    <span className="label">Property Pictures</span>
                    <input
                      type="file"
                      multiple
                      accept="image/*,.heic,.heif,.avif,.webp"
                      onChange={e => {
                        const files = Array.from(e.target.files || []);
                        setNewImages(prev => [...prev, ...files]);
                      }}
                    />
                  </label>
                </div>
                {newImages.length > 0 && (
                  <div className="field-row" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                    {newImages.map((f, i) => (
                      <div key={i} style={{ position: 'relative' }}>
                        <img 
                          src={URL.createObjectURL(f)} 
                          alt="Preview" 
                          style={{ height: '60px', width: '60px', objectFit: 'cover', borderRadius: '4px' }} 
                        />
                        <button 
                          type="button" 
                          onClick={() => setNewImages(prev => prev.filter((_, idx) => idx !== i))}
                          style={{ position: 'absolute', top: '-5px', right: '-5px', background: '#ef4444', color: '#fff', border: 'none', borderRadius: '50%', width: '20px', height: '20px', cursor: 'pointer', fontSize: '12px' }}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {error && <p className="error small">{error}</p>}
                <div className="actions-row">
                  <button className="btn primary" type="submit" disabled={saving}>
                    {saving ? 'Saving...' : 'Save property'}
                  </button>
                      <button
                        className="btn btn-ghost"
                        type="button"
                        onClick={() => {
                          setShowAddForm(false);
                          setError(null);
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}
          </div>
          )}

          {isTenant && activeTab === 'properties' && (() => {
            const requests = tenantRentalRequests;
            
            // 1. Sent for Approval (status === 'pending')
            const sentForApproval = requests.filter(r => r.status === 'pending');
            
            // 2. Document verification in progress
            const sentForVerification = requests.filter(
              r =>
                r.status === 'accepted' &&
                r.advanceStatus !== 'confirmed' &&
                ((r.kycDocs && Object.keys(r.kycDocs).length > 0 && r.documentReviewStatus !== 'accepted') ||
                  (r.advanceStatus === 'submitted' && r.documentReviewStatus !== 'accepted'))
            );
            
            // 3. Yet to be Paid — after owner accepts, before initial payment
            const yetToBePaid = requests.filter(
              r =>
                r.status === 'accepted' &&
                r.advanceStatus !== 'confirmed' &&
                r.advanceStatus !== 'submitted'
            );
            
            // 4. Owned Properties (status === 'accepted' && r.advanceStatus === 'confirmed')
            const ownedProperties = requests.filter(r => r.status === 'accepted' && r.advanceStatus === 'confirmed');

            const deletableRequests = requests.filter(canTenantDeleteRequest);
            const duplicateCounts = new Map<string, number>();
            requests.filter(canTenantDeleteRequest).forEach(r => {
              duplicateCounts.set(r.propertyId, (duplicateCounts.get(r.propertyId) || 0) + 1);
            });
            const duplicatePropertyIds = new Set(
              [...duplicateCounts.entries()].filter(([, count]) => count > 1).map(([id]) => id)
            );
            
            const renderRequestCard = (r: RentalRequest, stage: 'approval' | 'verification' | 'payment' | 'owned') => {
              const canDelete = canTenantDeleteRequest(r);
              const isDuplicate = duplicatePropertyIds.has(r.propertyId);
              const ownerAgreement = findOwnerAgreementForRequest(r);
              const hasAgreementInfo = Boolean(ownerAgreement || r.agreementUrl);
              const prop = properties.find(p => p.id === r.propertyId);
              const title = prop?.title || (propertyTitleById.get(r.propertyId) || "Rented Property");
              const city = prop?.city || "Bangalore";
              const isLeaseType = r.agreementType === 'lease';
              const rate = isLeaseType ? (prop?.leaseAmount || 500000) : (prop?.rentAmount || 30000);
              
              return (
                <div key={r.id} className="list-item stack small-gap" style={{ background: 'white', padding: '1.25rem', borderRadius: '12px', border: isDuplicate ? '2px solid #fca5a5' : '1px solid var(--border-color)', position: 'relative', overflow: 'hidden', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.02)' }}>
                  {isDuplicate && (
                    <p className="muted small" style={{ margin: 0, color: '#dc2626', fontWeight: 600 }}>
                      Duplicate request for this property — remove extras below
                    </p>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                    {canDelete && (
                      <input
                        type="checkbox"
                        checked={selectedRequestIds.has(r.id)}
                        onChange={() => toggleRequestSelection(r.id)}
                        onClick={e => e.stopPropagation()}
                        style={{ marginTop: '0.35rem', flexShrink: 0, width: '18px', height: '18px', cursor: 'pointer' }}
                        aria-label={`Select request for ${title}`}
                      />
                    )}
                    <div style={{ flex: 1 }}>
                      <div className="item-title" style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)' }}>{title}</div>
                      <div className="item-sub" style={{ color: 'var(--text-muted)' }}>📍 {city} · {isLeaseType ? 'Lease Agreement' : 'Rental Agreement'}</div>
                      <div className="item-sub" style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                        Request sent: {formatRequestDateTime(r.createdAt)}
                      </div>
                    </div>
                    <span className="badge" style={{
                      background: stage === 'approval' ? '#fef3c7' : stage === 'verification' ? '#e0f2fe' : stage === 'payment' ? '#fee2e2' : '#d1fae5',
                      color: stage === 'approval' ? '#d97706' : stage === 'verification' ? '#0284c7' : stage === 'payment' ? '#dc2626' : '#10b981',
                      fontWeight: 800,
                      padding: '0.25rem 0.6rem',
                      borderRadius: '20px',
                      fontSize: '0.75rem'
                    }}>
                      {stage === 'approval' ? 'Pending Approval' : stage === 'verification' ? 'In Verification' : stage === 'payment' ? 'Action Required' : 'Owned'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', padding: '0.75rem 1rem', borderRadius: '8px', marginTop: '0.75rem' }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                      {isLeaseType ? 'Lease Amount:' : 'Monthly Rate:'}
                    </span>
                    <span style={{ fontWeight: 800, color: 'var(--text-main)' }}>
                      ₹ {rate.toLocaleString()} {isLeaseType ? '' : '/ month'}
                    </span>
                  </div>

                  {hasAgreementInfo && (
                    <button
                      type="button"
                      className="btn btn-ghost small"
                      style={{
                        marginTop: '0.75rem',
                        width: '100%',
                        border: '1px solid #bae6fd',
                        background: '#f0f9ff',
                        color: '#0369a1',
                        fontWeight: 600
                      }}
                      onClick={e => {
                        e.stopPropagation();
                        setAgreementDetailView({ agreement: ownerAgreement ?? null, request: r });
                      }}
                    >
                      📋 View agreement from owner
                    </button>
                  )}

                  {canDelete && (
                    <button
                      type="button"
                      className="btn btn-ghost small"
                      style={{ color: '#ef4444', marginTop: '0.5rem', width: '100%', fontWeight: 600 }}
                      disabled={deletingRequests}
                      onClick={e => {
                        e.stopPropagation();
                        handleDeleteRentalRequest(r);
                      }}
                    >
                      {isDuplicate ? '✕ Remove duplicate' : '✕ Delete request'}
                    </button>
                  )}

                  {stage === 'payment' && (
                    <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <button
                        className="btn btn-primary small w-100"
                        style={{ background: 'var(--primary-green)', color: 'white', border: 'none', fontWeight: 700, width: '100%', padding: '0.65rem', cursor: 'pointer' }}
                        onClick={() => {
                          setTenantPayModalData({
                            propertyId: r.propertyId,
                            propertyName: title,
                            ownerId: r.ownerId,
                            amount: rate,
                            agreementType: r.agreementType || 'rent',
                            requestId: r.id,
                            isInitialDeposit: true
                          });
                          setTenantPayAmount(rate.toString());
                          setTenantPayMethod('upi');
                          setTenantPaySuccess(false);
                          setTenantPayError(null);
                        }}
                      >
                        💸 Pay Initial Deposit & Dues
                      </button>
                    </div>
                  )}

                  {stage === 'owned' && (
                    <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem' }}>
                      <button
                        className="btn btn-ghost small"
                        style={{ border: '1px solid var(--border-color)', flex: 1, padding: '0.50rem', cursor: 'pointer' }}
                        onClick={() => {
                          if (r.agreementUrl) {
                            window.open(r.agreementUrl, '_blank');
                          } else {
                            setToast('Agreement document is being printed by system.');
                          }
                        }}
                      >
                        📄 Download Agreement
                      </button>
                      <button
                        className="btn btn-primary small"
                        style={{ background: '#10b981', color: 'white', border: 'none', flex: 1, padding: '0.50rem', cursor: 'pointer' }}
                        onClick={() => {
                          setTenantPayModalData({
                            propertyId: r.propertyId,
                            propertyName: title,
                            ownerId: r.ownerId,
                            amount: isLeaseType ? rate : (prop?.rentAmount || 30000),
                            agreementType: r.agreementType || 'rent',
                            requestId: r.id,
                            isInitialDeposit: false
                          });
                          setTenantPayAmount(isLeaseType ? rate.toString() : (prop?.rentAmount || 30000).toString());
                          setTenantPayMethod('upi');
                          setTenantPaySuccess(false);
                          setTenantPayError(null);
                        }}
                      >
                        💸 Pay Rent / Dues
                      </button>
                    </div>
                  )}
                </div>
              );
            };

            return (
              <div className="dash-card tab-content" style={{ padding: '2rem' }}>
                <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem', marginBottom: '1.5rem' }}>
                  <h2 style={{ margin: 0, fontWeight: 800, color: 'var(--text-main)' }}>📋 My Tenancy Request Pipelines</h2>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: '0.25rem 0 0 0' }}>Track all approvals, document verifications, pending payments, and your owned properties.</p>
                </div>

                {deletableRequests.length > 0 && (
                  <div className="payment-bulk-toolbar" style={{ marginBottom: '1rem', flexWrap: 'wrap' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.875rem' }}>
                      <input
                        type="checkbox"
                        checked={deletableRequests.length > 0 && deletableRequests.every(r => selectedRequestIds.has(r.id))}
                        onChange={() => toggleSelectAllRequests(deletableRequests.map(r => r.id))}
                      />
                      Select all removable ({deletableRequests.length})
                    </label>
                    {duplicatePropertyIds.size > 0 && (
                      <button
                        type="button"
                        className="btn btn-ghost small"
                        style={{ color: '#ef4444', fontWeight: 700 }}
                        disabled={deletingRequests}
                        onClick={handleDeleteAllDuplicates}
                      >
                        {deletingRequests ? 'Removing…' : 'Remove all duplicates'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost small"
                      style={{ color: '#ef4444', marginLeft: 'auto' }}
                      disabled={selectedRequestIds.size === 0 || deletingRequests}
                      onClick={handleDeleteSelectedRequests}
                    >
                      {deletingRequests ? 'Deleting…' : `Delete selected (${selectedRequestIds.size})`}
                    </button>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '2rem' }}>
                  
                  {/* Stage 1: Sent for Approval */}
                  <div className="stack small-gap">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '2px solid #fef3c7', paddingBottom: '0.5rem', marginBottom: '0.75rem' }}>
                      <span style={{ fontSize: '1.2rem' }}>⏳</span>
                      <h4 style={{ margin: 0, fontWeight: 700, color: '#d97706' }}>Sent for Approval ({sentForApproval.length})</h4>
                    </div>
                    {sentForApproval.length === 0 ? (
                      <div style={{ background: '#fafafa', padding: '1.5rem', borderRadius: '8px', textAlign: 'center', color: 'var(--text-muted)', border: '1px dashed var(--border-color)', fontSize: '0.85rem' }}>No pending approvals</div>
                    ) : (
                      sentForApproval.map(r => renderRequestCard(r, 'approval'))
                    )}
                  </div>

                  {/* Stage 2: Sent for Document Verification */}
                  <div className="stack small-gap">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '2px solid #e0f2fe', paddingBottom: '0.5rem', marginBottom: '0.75rem' }}>
                      <span style={{ fontSize: '1.2rem' }}>📑</span>
                      <h4 style={{ margin: 0, fontWeight: 700, color: '#0284c7' }}>Document Verification ({sentForVerification.length})</h4>
                    </div>
                    {sentForVerification.length === 0 ? (
                      <div style={{ background: '#fafafa', padding: '1.5rem', borderRadius: '8px', textAlign: 'center', color: 'var(--text-muted)', border: '1px dashed var(--border-color)', fontSize: '0.85rem' }}>No documents in verification</div>
                    ) : (
                      sentForVerification.map(r => renderRequestCard(r, 'verification'))
                    )}
                  </div>

                  {/* Stage 3: Yet to be Paid */}
                  <div className="stack small-gap">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '2px solid #fee2e2', paddingBottom: '0.5rem', marginBottom: '0.75rem' }}>
                      <span style={{ fontSize: '1.2rem' }}>💸</span>
                      <h4 style={{ margin: 0, fontWeight: 700, color: '#dc2626' }}>Yet to be Paid ({yetToBePaid.length})</h4>
                    </div>
                    {yetToBePaid.length === 0 ? (
                      <div style={{ background: '#fafafa', padding: '1.5rem', borderRadius: '8px', textAlign: 'center', color: 'var(--text-muted)', border: '1px dashed var(--border-color)', fontSize: '0.85rem' }}>No outstanding dues</div>
                    ) : (
                      yetToBePaid.map(r => renderRequestCard(r, 'payment'))
                    )}
                  </div>

                  {/* Stage 4: Owned Properties */}
                  <div className="stack small-gap">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '2px solid #d1fae5', paddingBottom: '0.5rem', marginBottom: '0.75rem' }}>
                      <span style={{ fontSize: '1.2rem' }}>🔑</span>
                      <h4 style={{ margin: 0, fontWeight: 700, color: '#10b981' }}>Owned Properties ({ownedProperties.length})</h4>
                    </div>
                    {ownedProperties.length === 0 ? (
                      <div style={{ background: '#fafafa', padding: '1.5rem', borderRadius: '8px', textAlign: 'center', color: 'var(--text-muted)', border: '1px dashed var(--border-color)', fontSize: '0.85rem' }}>No owned properties yet</div>
                    ) : (
                      ownedProperties.map(r => renderRequestCard(r, 'owned'))
                    )}
                  </div>

                </div>
              </div>
            );
          })()}

          {isTenant && selectedProperty && (
            <div className="overlay" onClick={() => setSelectedProperty(null)}>
              <div className="dialog small-interactive" onClick={e => e.stopPropagation()}>
                <div className="dialog-header">
                  <div>
                    <div className="dialog-title">{selectedProperty.title}</div>
                    <div className="item-sub" style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', marginTop: '0.25rem' }}>
                      <span>📍 {selectedProperty.city}</span>
                      <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary-green)' }}>
                        {selectedProperty.purpose === 'lease' && `Lease Amount: ₹ ${(selectedProperty.leaseAmount || 0).toLocaleString()}`}
                        {(selectedProperty.purpose === 'rent' || !selectedProperty.purpose) && `Rent: ₹ ${selectedProperty.rentAmount.toLocaleString()} / month`}
                        {selectedProperty.purpose === 'both' && `Rent: ₹ ${selectedProperty.rentAmount.toLocaleString()} / mo | Lease Value: ₹ ${(selectedProperty.leaseAmount || 0).toLocaleString()}`}
                      </span>
                    </div>
                  </div>
                  <div className="row-actions" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
                    {selectedProperty.status === 'vacant' && (selectedProperty.purpose === 'rent' || selectedProperty.purpose === 'both' || !selectedProperty.purpose) && (
                      <button
                        className="btn btn-primary"
                        onClick={() => navigate(`/rent/${selectedProperty.id}?type=rent`)}
                        type="button"
                        style={{ background: 'var(--primary-green)', borderColor: 'var(--dark-green)' }}
                      >
                        Rent Property
                      </button>
                    )}
                    {selectedProperty.status === 'vacant' && (selectedProperty.purpose === 'lease' || selectedProperty.purpose === 'both') && (
                      <button
                        className="btn btn-primary"
                        onClick={() => navigate(`/rent/${selectedProperty.id}?type=lease`)}
                        type="button"
                        style={{ background: '#0284c7', borderColor: '#0369a1', boxShadow: '0 4px 12px rgba(2, 132, 199, 0.2)' }}
                      >
                        Lease Property
                      </button>
                    )}
                    {selectedProperty.status === 'occupied' && (
                      <span className="status-pill success" style={{ fontWeight: 700 }}>
                        Currently occupied — not available to rent
                      </span>
                    )}
                    <div className="star-rating">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <span key={i} style={{ fontSize: '1.2rem' }}>{i < 4 ? '★' : '☆'}</span>
                      ))}
                      <span className="muted small" style={{ marginLeft: '4px' }}>(4.2)</span>
                    </div>
                    <button
                      className="btn btn-ghost"
                      onClick={() => setSelectedProperty(null)}
                      type="button"
                    >
                      Close
                    </button>
                  </div>
                </div>

                <div className="dialog-body">
                  <div className="stack small-gap">
                    <div className="field-row">
                      <div className="summary-item">
                        <div className="label">Status</div>
                        <div className="value">
                          <span className={selectedProperty.status === 'occupied' ? 'status-pill success' : 'status-pill neutral'}>
                            {selectedProperty.status === 'occupied' ? 'Occupied' : 'Vacant'}
                          </span>
                        </div>
                      </div>
                      <div className="summary-item">
                        <div className="label">Owner Email</div>
                        <div className="value" style={{ fontSize: '0.9rem', wordBreak: 'break-all' }}>{ownerEmail ?? 'Hidden'}</div>
                      </div>
                      <div className="summary-item">
                        <div className="label">Owner Phone</div>
                        <div className="value">{selectedProperty.ownerPhone || 'Not provided'}</div>
                      </div>
                    </div>
                  </div>
                  
                   <div className="field-row" style={{ marginTop: '1rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    {((selectedProperty.purpose === 'rent' || selectedProperty.purpose === 'both' || !selectedProperty.purpose) && (selectedProperty.depositAmount ?? 0) > 0) && (
                      <div className="summary-item">
                        <div className="label">Rent Security Deposit</div>
                        <div className="value">₹ {selectedProperty.depositAmount?.toLocaleString()}</div>
                      </div>
                    )}
                    {((selectedProperty.purpose === 'lease' || selectedProperty.purpose === 'both') && (selectedProperty.leaseDepositAmount ?? 0) > 0) && (
                      <div className="summary-item">
                        <div className="label">Lease Security Deposit</div>
                        <div className="value">₹ {(selectedProperty.leaseDepositAmount ?? 0).toLocaleString()}</div>
                      </div>
                    )}
                    {(selectedProperty.maintenanceFee ?? 0) > 0 && (
                      <div className="summary-item">
                        <div className="label">Maintenance</div>
                        <div className="value">₹ {selectedProperty.maintenanceFee?.toLocaleString()} / mo</div>
                      </div>
                    )}
                  </div>

                  {selectedProperty.description ? (
                    <div className="summary-row" style={{ marginTop: '0.5rem' }}>
                      <div className="summary-item" style={{ flex: 1 }}>
                        <div className="label">Description</div>
                        <div className="value" style={{ fontSize: '0.85rem' }}>{selectedProperty.description}</div>
                      </div>
                    </div>
                  ) : null}

                  {selectedProperty.amenities && selectedProperty.amenities.length > 0 ? (
                    <div className="summary-row" style={{ marginTop: '0.5rem' }}>
                      <div className="summary-item" style={{ flex: 1 }}>
                        <div className="label">Amenities</div>
                        <div className="thumb-row" style={{ marginTop: '0.3rem' }}>
                          {selectedProperty.amenities.map(am => (
                            <span key={am} className="chip">{am}</span>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {selectedProperty.images360 && selectedProperty.images360.length > 0 && (
                    <div className="stack small-gap">
                      <div className="item-title">Property Images</div>
                      <div className="thumb-row">
                        {selectedProperty.images360.slice(0, 4).map((url, idx) => (
                          <a
                            key={`${url}-${idx}`}
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="thumb"
                            title="Open image"
                          >
                            <img src={url} alt="Property image" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="stack small-gap">
                    <div className="item-title">Property Location</div>
                    <iframe 
                      width="100%" 
                      height="250" 
                      style={{ border: 0, borderRadius: '8px', margin: '0.5rem 0' }} 
                      loading="lazy" 
                      allowFullScreen 
                      src={`https://maps.google.com/maps?q=${encodeURIComponent(selectedProperty.city)}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
                    />
                  </div>

                  <div className="stack small-gap">
                    <div className="item-title">Messages</div>
                    {tenantThreadMessages.length === 0 ? (
                      <p className="muted small">No messages yet. Start the chat.</p>
                    ) : (
                      <div className="chat">
                        {tenantThreadMessages.map(m => (
                          <div
                            key={m.id}
                            className={
                              m.senderId && m.senderId === user.firebaseUser.uid
                                ? 'chat-bubble me'
                                : 'chat-bubble'
                            }
                          >
                            <div className="chat-meta">
                              {m.createdAt &&
                              typeof (m.createdAt as any)?.toDate === 'function'
                                ? (m.createdAt as any).toDate().toLocaleString()
                                : ''}
                            </div>
                            <div>{m.body}</div>
                          </div>
                        ))}
                      </div>
                    )}
                    <form onSubmit={sendMessageToOwner} className="stack small-gap">
                      <textarea
                        className="textarea"
                        value={messageText}
                        onChange={e => setMessageText(e.target.value)}
                        placeholder="Ask for details (address, visit time, agreement, etc.)"
                        rows={4}
                      />
                      {messageSent && <p className="muted small">{messageSent}</p>}
                      {error && <p className="error small">{error}</p>}
                      <button
                        className="btn btn-primary full"
                        type="submit"
                        disabled={sendingMessage}
                      >
                        {sendingMessage ? 'Sending...' : 'Send message'}
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Right: main summary card per role */}
          {/* Right Column: Stack of Summary, Actions, and Inbox */}
          <div className="dash-stack">
            {isOwner && (
              <>
              {activeTab === 'requests' && (() => {
                const pendingRental = ownerRentalRequests.filter(r => r.status === 'pending');
                const docVerification = ownerRentalRequests.filter(
                  r =>
                    r.status === 'accepted' &&
                    ((r.kycDocs && Object.keys(r.kycDocs).length > 0 && r.documentReviewStatus !== 'accepted') ||
                      r.advanceStatus === 'submitted')
                );
                const otherRequests = ownerRentalRequests.filter(
                  r =>
                    r.status !== 'pending' &&
                    !(
                      r.status === 'accepted' &&
                      ((r.kycDocs && Object.keys(r.kycDocs).length > 0 && r.documentReviewStatus !== 'accepted') ||
                        r.advanceStatus === 'submitted')
                    )
                );

                const renderOwnerRequestRow = (r: RentalRequest, actionLabel = 'Review') => (
                  <li key={r.id} className="list-item stack small-gap" style={{ textAlign: 'left', alignItems: 'flex-start' }}>
                    <div className="item-title">{propertyTitleById.get(r.propertyId) ?? r.propertyId}</div>
                    <div className="item-sub">
                      {r.agreementType === 'lease' ? 'Lease' : 'Rent'} · Tenant: {r.tenantId.slice(0, 8)}…
                    </div>
                    <div className="item-sub" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Sent: {formatRequestDateTime(r.createdAt)}
                    </div>
                    <div className="row-actions">
                      <button className="btn btn-ghost small" onClick={() => setSelectedRequest(r)}>
                        {actionLabel}
                      </button>
                      <span className={'status-pill ' + (r.status === 'accepted' ? 'success' : r.status === 'rejected' ? 'neutral' : 'warning')}>
                        {r.status}
                      </span>
                    </div>
                  </li>
                );

                return (
                  <div className="dash-card tab-content" id="rental-requests">
                    <div className="dash-card-header">
                      <h2>Requests</h2>
                    </div>

                    <div className="stack small-gap" style={{ marginBottom: '1.5rem' }}>
                      <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#d97706' }}>
                        Rental requests — accept or reject ({pendingRental.length})
                      </h3>
                      {pendingRental.length === 0 ? (
                        <p className="muted small">No pending rental applications.</p>
                      ) : (
                        <ul className="list">{pendingRental.map(r => renderOwnerRequestRow(r, 'Accept / Reject'))}</ul>
                      )}
                    </div>

                    <div className="stack small-gap" style={{ marginBottom: '1.5rem' }}>
                      <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#0284c7' }}>
                        Document verification ({docVerification.length})
                      </h3>
                      {docVerification.length === 0 ? (
                        <p className="muted small">No documents awaiting verification.</p>
                      ) : (
                        <ul className="list">{docVerification.map(r => renderOwnerRequestRow(r, 'Verify documents'))}</ul>
                      )}
                    </div>

                    {otherRequests.length > 0 && (
                      <div className="stack small-gap">
                        <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>Other requests</h3>
                        <ul className="list">{otherRequests.map(r => renderOwnerRequestRow(r))}</ul>
                      </div>
                    )}
                  </div>
                );
              })()}
              </>
            )}



            {isTenant && activeTab === 'requests' && (
              <div className="dash-card tab-content">
                <div className="dash-card-header">
                  <h2>My Rental Requests</h2>
                </div>
                {tenantRentalRequests.length === 0 ? (
                  <p className="muted small">No requests submitted.</p>
                ) : (
                  <ul className="list">
                    {tenantRentalRequests.map(r => (
                      <li key={r.id} className="list-item stack small-gap" style={{ alignItems: 'flex-start' }}>
                        <div className="row-actions full-width space-between">
                          <div className="item-title">{propertyTitleById.get(r.propertyId) ?? r.propertyId}</div>
                          <span className="status-pill neutral">{r.status}</span>
                        </div>
                        <div className="item-sub" style={{ fontSize: '0.8rem' }}>
                          Sent: {formatRequestDateTime(r.createdAt)}
                        </div>
                        {canTenantDeleteRequest(r) && (
                          <button
                            type="button"
                            className="btn btn-ghost small"
                            style={{ color: '#ef4444' }}
                            disabled={deletingRequests}
                            onClick={() => handleDeleteRentalRequest(r)}
                          >
                            Delete
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {activeTab === 'agreements' && user && (
              <AgreementsHub
                role={isOwner ? 'owner' : 'tenant'}
                userId={user.firebaseUser.uid}
                properties={properties}
                ownerRequests={ownerRentalRequests}
                tenantRequests={tenantRentalRequests}
                propertyTitleById={propertyTitleById}
                onToast={setToast}
              />
            )}

            {isTenant && activeTab === 'lease' && (() => {
              const activeLease = tenantRentalRequests.find(
                r => r.status === 'accepted' && r.advanceStatus === 'confirmed'
              );
              const activeProperty = activeLease ? properties.find(p => p.id === activeLease.propertyId) : null;
              
              if (!activeLease) {
                return (
                  <div className="dash-card tab-content">
                    <div className="dash-card-header">
                      <h2>My Lease Agreement</h2>
                    </div>
                    <p className="muted small">
                      Complete payment in the <strong>Properties</strong> tab after your request is accepted to unlock lease details here.
                    </p>
                  </div>
                );
              }

              const title = activeProperty?.title || (propertyTitleById.get(activeLease.propertyId) || 'Rented Property');
              const city = activeProperty?.city || '—';
              const rent = activeProperty?.rentAmount || 30000;
              const deposit = activeProperty?.depositAmount || 90000;
              
              const formatTimestamp = (ts: any) => {
                if (!ts) return '';
                if (typeof ts.toDate === 'function') return ts.toDate().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
                return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
              };
              
              const startDate = activeLease?.leaseStartDate ? formatTimestamp(activeLease.leaseStartDate) : "Jan 01, 2024";
              const endDate = activeLease?.leaseEndDate ? formatTimestamp(activeLease.leaseEndDate) : "Dec 31, 2024";
              const agreementType = activeLease?.agreementType || 'lease';
              const ownerPhone = activeProperty?.ownerPhone || "Not provided";
              const agreementUrl = activeLease?.agreementUrl || "#";
              const kycDocs = activeLease?.kycDocs || {};
              
              const leaseContext = {
                propertyTitle: title,
                city,
                rentAmount: rent,
                depositAmount: deposit,
                startDate,
                endDate,
                lockInPeriod: "6 Months",
                noticePeriod: "1 Month",
                agreementType: agreementType as 'rent' | 'lease',
                ownerPhone
              };

              return (
                <div className="tab-content">
                  <div className="dash-card-header" style={{ marginBottom: '1.5rem' }}>
                    <h2>{agreementType === 'rent' ? 'My Rental Agreement' : 'My Lease Agreement'}</h2>
                  </div>
                  
                  <div className="dash-grid" style={{ marginTop: '0', alignItems: 'stretch' }}>
                    {/* Left: Lease Specs Card */}
                    <div className="dash-card" style={{ height: 'fit-content', background: 'white' }}>
                      <div className="lease-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                        <div className="dialog-title" style={{ color: 'var(--primary-green)', margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>
                          {agreementType === 'rent' ? 'Verified Rental Agreement' : 'Verified Lease Agreement'}
                        </div>
                        <span className="badge" style={{ background: '#d1fae5', color: '#065f46', fontWeight: 800 }}>Active</span>
                      </div>
                      
                      <div className="stack small-gap mt-1">
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.75rem 0', borderBottom: '1px solid var(--border-color)' }}>
                          <span className="label muted">Property</span>
                          <span className="value font-bold" style={{ fontWeight: 700 }}>{title}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.75rem 0', borderBottom: '1px solid var(--border-color)' }}>
                          <span className="label muted">Location</span>
                          <span className="value font-bold" style={{ color: 'var(--text-muted)' }}>{city}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.75rem 0', borderBottom: '1px solid var(--border-color)' }}>
                          <span className="label muted">Start Date</span>
                          <span className="value font-bold" style={{ fontWeight: 700 }}>{startDate}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.75rem 0', borderBottom: '1px solid var(--border-color)' }}>
                          <span className="label muted">End Date</span>
                          <span className="value font-bold" style={{ fontWeight: 700 }}>{endDate}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.75rem 0', borderBottom: '1px solid var(--border-color)' }}>
                          <span className="label muted">Lock-in Period</span>
                          <span className="value font-bold" style={{ fontWeight: 700 }}>6 Months</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.75rem 0', borderBottom: '1px solid var(--border-color)' }}>
                          <span className="label muted">Notice Period</span>
                          <span className="value font-bold" style={{ fontWeight: 700 }}>1 Month</span>
                        </div>
                        
                        <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '1.25rem 0' }} />
                        
                        <div 
                          className="list-item clickable" 
                          onClick={() => {
                            if (agreementUrl && agreementUrl !== '#') {
                              window.open(agreementUrl, '_blank');
                            } else {
                              alert('No digital agreement uploaded yet. Please contact your landlord.');
                            }
                          }}
                          style={{ padding: '1rem', borderRadius: '0.75rem' }}
                        >
                          <FileText size={18} style={{ marginRight: '8px', color: 'var(--primary-green)' }} />
                          <span style={{ fontWeight: 600 }}>Download Digital Agreement</span>
                        </div>
                        
                        <div 
                          className="list-item clickable"
                          onClick={() => {
                            const docNames = Object.keys(kycDocs);
                            if (docNames.length > 0) {
                              window.open(kycDocs[docNames[0]], '_blank');
                            } else {
                              alert('No KYC documents submitted for this lease.');
                            }
                          }}
                          style={{ padding: '1rem', borderRadius: '0.75rem', marginTop: '0.5rem' }}
                        >
                          <FileText size={18} style={{ marginRight: '8px', color: 'var(--primary-green)' }} />
                          <span style={{ fontWeight: 600 }}>View Uploaded KYC Docs</span>
                        </div>
                      </div>
                    </div>
                    
                    {/* Right: AI Lease Assistant Widget */}
                    <AILeaseAssistant leaseContext={leaseContext} />
                  </div>
                </div>
              );
            })()}
            {activeTab === 'inbox' && (
            <div className="dash-card tab-content" id="messages">
              <div className="dash-card-header">
                <h2>Messages & Requests</h2>
                {unreadCount > 0 && <span className="badge">{unreadCount} New</span>}
              </div>

              {isOwner && (() => {
                const inboxDocRequests = ownerRentalRequests.filter(
                  r =>
                    r.status === 'accepted' &&
                    ((r.kycDocs && Object.keys(r.kycDocs).length > 0 && r.documentReviewStatus !== 'accepted') ||
                      r.advanceStatus === 'submitted')
                );
                if (inboxDocRequests.length === 0) return null;
                return (
                  <div className="stack small-gap" style={{ marginBottom: '1.25rem', padding: '1rem', background: '#f0f9ff', borderRadius: '12px', border: '1px solid #bae6fd' }}>
                    <div style={{ fontWeight: 700, color: '#0369a1' }}>Document verification requests</div>
                    <ul className="list">
                      {inboxDocRequests.map(r => (
                        <li key={r.id} className="list-item stack small-gap" style={{ background: 'white', borderRadius: '8px' }}>
                          <div className="item-title">{propertyTitleById.get(r.propertyId) ?? r.propertyId}</div>
                          <div className="item-sub" style={{ fontSize: '0.8rem' }}>
                            Sent: {formatRequestDateTime(r.createdAt)}
                          </div>
                          <button className="btn btn-primary small" type="button" onClick={() => setSelectedRequest(r)}>
                            Review documents
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })()}
              
              <div className="inbox-list" style={{ marginBottom: '1rem' }}>
                {(isOwner ? ownerThreads : tenantThreads).length === 0 ? (
                  <p className="muted small" style={{ padding: '1rem' }}>No conversations yet.</p>
                ) : (
                  <ul className="list">
                    {(isOwner ? ownerThreads : tenantThreads).map(t => (
                      <li
                        key={t.key}
                        className={(t.unreadCount > 0 ? 'list-item unread' : 'list-item') + 
                                  ((isOwner && activeThread?.propertyId === t.propertyId && activeThread?.tenantId === t.tenantId) ||
                                   (isTenant && tenantActiveThread?.propertyId === t.propertyId && tenantActiveThread?.ownerId === t.ownerId) ? ' active' : ' clickable')}
                        onClick={() => isOwner ? openOwnerThreadFromSummary(t) : openTenantThread(t)}
                      >
                        <div style={{ flex: 1 }}>
                          <div className="item-title">{t.propertyTitle}</div>
                          <div className="item-sub">{t.lastBody}</div>
                        </div>
                        {t.unreadCount > 0 && <span className="badge">{t.unreadCount}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {((isOwner && activeThread) || (isTenant && tenantActiveThread)) && (
                <div className="chat-container">
                  <div className="chat">
                    {(isOwner ? threadMessages : tenantInboxMessages.filter(m => 
                      m.propertyId === tenantActiveThread?.propertyId && m.ownerId === tenantActiveThread?.ownerId
                    )).map(m => (
                      <div key={m.id} className={m.senderId === user.firebaseUser.uid ? 'chat-bubble me' : 'chat-bubble other'}>
                        <div className="chat-meta">
                          {m.createdAt && typeof (m.createdAt as any).toDate === 'function' 
                            ? (m.createdAt as any).toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
                            : ''}
                        </div>
                        <div>{m.body}</div>
                        {m.senderId === user.firebaseUser.uid && (
                          <div className="read-receipt">✓ Seen</div>
                        )}
                      </div>
                    ))}
                    <div className="typing-indicator">Owner is typing...</div>
                  </div>
                  <form className="stack small-gap" onSubmit={isOwner ? sendReplyToTenant : sendReplyAsTenant}>
                    <textarea
                      className="textarea"
                      value={replyText}
                      onChange={e => setReplyText(e.target.value)}
                      placeholder="Type a message..."
                      rows={2}
                    />
                    {replyError && <p className="error small">{replyError}</p>}
                    <button className="btn btn-primary full" type="submit" disabled={sendingReply}>
                      {sendingReply ? 'Sending...' : 'Send'}
                    </button>
                  </form>
                </div>
              )}
            </div>
            )}
          </div>

          {isOwner && selectedRequest && (
            <div className="overlay" onClick={() => setSelectedRequest(null)}>
              <div className="dialog" onClick={e => e.stopPropagation()}>
                <div className="dialog-header">
                  <div>
                    <div className="dialog-title">Review Rental Request</div>
                    <div className="item-sub">{propertyTitleById.get(selectedRequest.propertyId)}</div>
                  </div>
                  <button className="btn btn-ghost small" onClick={() => setSelectedRequest(null)}>Close</button>
                </div>
                <div className="dialog-body">
                  <div className="stack small-gap">
                    <div className="field-row">
                      <div className="summary-item">
                        <div className="label">Tenant ID</div>
                        <div className="value" style={{ fontSize: '0.8rem' }}>{selectedRequest.tenantId}</div>
                      </div>
                      <div className="summary-item">
                        <div className="label">Agreement Type</div>
                        <div className="value" style={{ textTransform: 'capitalize', fontWeight: 700, color: selectedRequest.agreementType === 'rent' ? 'var(--primary-green)' : '#0284c7' }}>
                          {selectedRequest.agreementType || 'Lease'}
                        </div>
                      </div>
                      <div className="summary-item">
                        <div className="label">Status</div>
                        <div className="value">
                          <span className={'status-pill ' + (selectedRequest.status === 'accepted' ? 'success' : 'neutral')}>
                            {selectedRequest.status}
                          </span>
                        </div>
                      </div>
                      <div className="summary-item">
                        <div className="label">Request sent</div>
                        <div className="value" style={{ fontSize: '0.85rem' }}>{formatRequestDateTime(selectedRequest.createdAt)}</div>
                      </div>
                    </div>

                    {selectedRequest.kycDocs && (
                      <div className="stack small-gap mt-1">
                        <div className="item-title">KYC Documents</div>
                        <div className="thumb-row">
                          {Object.entries(selectedRequest.kycDocs).map(([name, url]) => (
                            <a key={name} href={url} target="_blank" rel="noreferrer" className="thumb" title={`Open ${name}`}>
                              <div className="label" style={{ fontSize: '0.6rem', position: 'absolute', bottom: 0, left: 0, right: 0, background: 'rgba(0,0,0,0.5)', color: 'white', padding: '2px' }}>{name}</div>
                              <img src={url} alt={name} />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {selectedRequest.status === 'accepted' &&
                      selectedRequest.kycDocs &&
                      Object.keys(selectedRequest.kycDocs).length > 0 &&
                      selectedRequest.documentReviewStatus !== 'accepted' && (
                      <div className="stack small-gap mt-2">
                        <div className="item-title">Document verification</div>
                        <textarea
                          className="textarea"
                          rows={2}
                          placeholder="Optional note to tenant"
                          value={reviewNoteByRequest[selectedRequest.id] ?? ''}
                          onChange={e =>
                            setReviewNoteByRequest(prev => ({ ...prev, [selectedRequest.id]: e.target.value }))
                          }
                        />
                        <div className="row-actions">
                          <button
                            className="btn btn-primary small"
                            type="button"
                            onClick={() => handleDocumentDecision(selectedRequest, 'accepted')}
                          >
                            Approve documents
                          </button>
                          <button
                            className="btn btn-ghost small"
                            style={{ color: '#ef4444' }}
                            type="button"
                            onClick={() => handleDocumentDecision(selectedRequest, 'rejected')}
                          >
                            Reject documents
                          </button>
                        </div>
                      </div>
                    )}

                    {selectedRequest.advanceStatus === 'submitted' && (
                      <div className="stack small-gap mt-2" style={{ background: '#f0fdf4', padding: '1rem', borderRadius: '8px' }}>
                        <div className="item-title">Payment confirmation</div>
                        <p className="muted small" style={{ margin: 0 }}>
                          Tenant submitted payment. Confirm to move property to their Owned list.
                        </p>
                        <button
                          className="btn btn-primary small"
                          type="button"
                          onClick={() => handleConfirmAdvancePayment(selectedRequest)}
                        >
                          Confirm payment received
                        </button>
                      </div>
                    )}

                    <div className="row-actions mt-2">
                      {selectedRequest.status === 'pending' && (
                        <>
                          <button 
                            className="btn btn-primary" 
                            onClick={() => {
                              handleRentalDecision(selectedRequest, 'accepted');
                              setSelectedRequest(null);
                            }}
                          >
                            Accept Tenant
                          </button>
                          <button 
                            className="btn btn-ghost" 
                            style={{ color: '#ef4444' }}
                            onClick={() => {
                              handleRentalDecision(selectedRequest, 'rejected');
                              setSelectedRequest(null);
                            }}
                          >
                            Reject Request
                          </button>
                        </>
                      )}
                      <button 
                        className="btn btn-ghost" 
                        onClick={() => {
                          const thread = ownerThreads.find(t => t.propertyId === selectedRequest.propertyId && t.tenantId === selectedRequest.tenantId);
                          if (thread) {
                            openOwnerThreadFromSummary(thread);
                            setActiveTab('inbox');
                          }
                          setSelectedRequest(null);
                        }}
                      >
                        Message Tenant
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {isOwner && mediaProperty && (
            <div className="overlay" onClick={() => setMediaProperty(null)}>
              <div className="dialog" onClick={e => e.stopPropagation()}>
                <div className="dialog-header">
                  <div>
                    <div className="dialog-title">Property Images</div>
                    <div className="muted small">{mediaProperty.title}</div>
                  </div>
                  <button
                    className="btn btn-ghost small"
                    onClick={() => setMediaProperty(null)}
                    type="button"
                  >
                    Close
                  </button>
                </div>

                <div className="dialog-body">
                  <div className="stack small-gap">
                    <div className="item-title">Current Property Photos</div>
                    {mediaProperty.images360 && mediaProperty.images360.length > 0 ? (
                      <div className="thumb-row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
                        {mediaProperty.images360.map((u, idx) => (
                          <div key={`${u}-${idx}`} className="thumb" style={{ width: '120px', height: '120px', position: 'relative' }}>
                            <img src={u} alt="Property" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '0.75rem' }} />
                            <button 
                              className="btn-circle small" 
                              style={{ position: 'absolute', top: '-5px', right: '-5px', background: '#ef4444', color: 'white', border: 'none', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.2)' }}
                              type="button"
                              onClick={() => handleDeleteImage(mediaProperty.id, u)}
                              title="Delete photo"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="muted small">No property images uploaded yet.</p>
                    )}
                  </div>

                  <div className="stack small-gap mt-2" style={{ background: '#f8fafc', padding: '1.5rem', borderRadius: '1rem', border: '2px dashed var(--border-color)' }}>
                    <div className="item-title" style={{ textAlign: 'center' }}>Add New Photos</div>
                    <label className="field" style={{ cursor: 'pointer' }}>
                      <div style={{ textAlign: 'center', padding: '1rem' }}>
                        <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📸</div>
                        <div className="label" style={{ color: 'var(--primary-green)', fontWeight: 700 }}>Click to upload images</div>
                        <div className="muted small">Supporting JPG, PNG, WEBP</div>
                      </div>
                      <input
                        type="file"
                        multiple
                        accept="image/*,.heic,.heif,.avif,.webp,.svg"
                        disabled={uploading360}
                        onChange={e => handleUpload360(e.target.files, mediaProperty)}
                        style={{ display: 'none' }}
                      />
                    </label>
                    {upload360Error && <p className="error small" style={{ textAlign: 'center' }}>{upload360Error}</p>}
                    {uploading360 && <div className="stack small-gap" style={{ alignItems: 'center' }}>
                      <div className="spinner" />
                      <p className="muted small">Uploading to cloud...</p>
                    </div>}
                  </div>
                </div>
              </div>
            </div>
          )}

          {isOwner && showBillingSettings && (
            <div className="overlay" onClick={() => setShowBillingSettings(false)}>
              <div className="dialog" onClick={e => e.stopPropagation()}>
                <div className="dialog-header">
                  <div>
                    <div className="dialog-title">Manage Billing Methods</div>
                    <div className="muted small">Add multiple ways for tenants to pay you (UPI, Bank, etc.)</div>
                  </div>
                  <button className="btn btn-ghost small" onClick={() => setShowBillingSettings(false)}>Close</button>
                </div>

                <div className="dialog-body">
                  <div className="stack small-gap">
                    <div className="item-title">Your Payment Methods</div>
                    {ownerBillingMethods.length === 0 ? (
                      <p className="muted small">No payment methods added yet.</p>
                    ) : (
                      <div className="list">
                        {ownerBillingMethods.map(m => (
                          <div key={m.id} className="list-item stack small-gap">
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                              <div className="item-title">{m.bankName || 'UPI'} - {m.accountName}</div>
                              <button className="btn btn-ghost small" onClick={() => deleteBillingMethod(m.id)} style={{ color: '#ef4444' }}>🗑️</button>
                            </div>
                            <div className="item-sub">
                              {m.accountNumber && <span>Acc: {m.accountNumber} </span>}
                              {m.ifsc && <span>IFSC: {m.ifsc} </span>}
                              {m.upiId && <span>UPI: {m.upiId}</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '1rem 0' }} />

                  {!showAddBilling ? (
                    <button className="btn btn-primary" onClick={() => setShowAddBilling(true)}>+ Add New Method</button>
                  ) : (
                    <form className="stack small-gap" onSubmit={addBillingMethod}>
                      <div className="item-title">Add New Payment Method</div>
                      <div className="field">
                        <label>Account Holder Name</label>
                        <input type="text" required value={newBillingMethod.accountName || ''} onChange={e => setNewBillingMethod(prev => ({ ...prev, accountName: e.target.value }))} />
                      </div>
                      <div className="field-row" style={{ display: 'flex', gap: '0.5rem' }}>
                        <div className="field" style={{ flex: 1 }}>
                          <label>Bank Name (optional)</label>
                          <input type="text" value={newBillingMethod.bankName || ''} onChange={e => setNewBillingMethod(prev => ({ ...prev, bankName: e.target.value }))} />
                        </div>
                        <div className="field" style={{ flex: 1 }}>
                          <label>UPI ID (optional)</label>
                          <input type="text" value={newBillingMethod.upiId || ''} onChange={e => setNewBillingMethod(prev => ({ ...prev, upiId: e.target.value }))} />
                        </div>
                      </div>
                      <div className="field-row" style={{ display: 'flex', gap: '0.5rem' }}>
                        <div className="field" style={{ flex: 1 }}>
                          <label>Account Number (optional)</label>
                          <input type="text" value={newBillingMethod.accountNumber || ''} onChange={e => setNewBillingMethod(prev => ({ ...prev, accountNumber: e.target.value }))} />
                        </div>
                        <div className="field" style={{ flex: 1 }}>
                          <label>IFSC (optional)</label>
                          <input type="text" value={newBillingMethod.ifsc || ''} onChange={e => setNewBillingMethod(prev => ({ ...prev, ifsc: e.target.value }))} />
                        </div>
                      </div>
                      {billingError && <p className="error small">{billingError}</p>}
                      <div className="row-actions">
                        <button className="btn btn-primary" type="submit" disabled={savingBilling}>{savingBilling ? 'Adding...' : 'Add Method'}</button>
                        <button className="btn btn-ghost" type="button" onClick={() => setShowAddBilling(false)}>Cancel</button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </div>
          )}

          {showLocationPopup && (
            <div className="overlay" onClick={() => setShowLocationPopup(false)}>
              <div className="dialog" onClick={e => e.stopPropagation()}>
                <div className="dialog-header">
                  <div className="dialog-title">User Locations</div>
                  <button className="btn btn-ghost small" onClick={() => setShowLocationPopup(false)}>Close</button>
                </div>
                <div className="dialog-body">
                  {loadingLocations ? (
                    <p className="muted small">Loading coordinates...</p>
                  ) : Object.keys(counterpartLocations).length === 0 ? (
                    <p className="muted small">No location data found indicating active location tracking instances.</p>
                  ) : (
                    <ul className="list">
                      {Object.entries(counterpartLocations).map(([uid, loc]) => (
                        <li key={uid} className="list-item" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '1rem' }}>
                          <div style={{ width: '100%' }}>
                            <div className="item-title">{loc.role} - User ID: {uid.substring(0, 8)}...</div>
                            <div className="item-sub">Lat: {loc.lat.toFixed(4)}, Lng: {loc.lng.toFixed(4)}</div>
                            <div className="item-sub muted">Last updated: {loc.time}</div>
                          </div>
                          <iframe 
                            width="100%" 
                            height="200" 
                            style={{ border: 0, borderRadius: '8px' }} 
                            loading="lazy" 
                            allowFullScreen 
                            src={`https://maps.google.com/maps?q=${loc.lat},${loc.lng}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {tenantPayModalData && (
            <div className="overlay" onClick={() => { if (!tenantPayProcessing) setTenantPayModalData(null); }}>
              <div 
                className="dialog" 
                onClick={e => e.stopPropagation()} 
                style={{ 
                  maxWidth: '480px', 
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)' 
                }}
              >
                <div className="dialog-header" style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem' }}>
                  <div>
                    <div className="dialog-title" style={{ color: 'var(--primary-green)', fontWeight: 800, fontSize: '1.25rem' }}>Direct Payment Gateway</div>
                    <div className="muted small">Settling dues for: <strong>{tenantPayModalData.propertyName}</strong></div>
                  </div>
                  <button 
                    className="btn btn-ghost small" 
                    onClick={() => setTenantPayModalData(null)}
                    disabled={tenantPayProcessing}
                    style={{ fontSize: '1.2rem', padding: '0.25rem 0.5rem' }}
                  >
                    ×
                  </button>
                </div>

                <div className="dialog-body" style={{ marginTop: '1rem' }}>
                  {tenantPaySuccess ? (
                    <div className="stack" style={{ textAlign: 'center', padding: '1.5rem 0', alignItems: 'center' }}>
                      <div style={{ fontSize: '3.5rem', marginBottom: '0.75rem' }}>✅</div>
                      <h3 style={{ color: '#10b981', fontWeight: 800, margin: '0 0 0.5rem 0' }}>Transaction Successful</h3>
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: '0 0 1.5rem 0' }}>
                        Your payment has been logged in the system ledger and sync'd in real-time.
                      </p>
                      <div className="stack small-gap" style={{ width: '100%', background: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border-color)', textAlign: 'left', fontSize: '0.85rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.25rem 0' }}>
                          <span className="muted">Paid Amount:</span>
                          <span className="font-bold" style={{ fontWeight: 700 }}>₹ {Number(tenantPayAmount).toLocaleString()}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.25rem 0' }}>
                          <span className="muted">Reference ID:</span>
                          <span className="font-bold" style={{ fontFamily: 'monospace', fontWeight: 700 }}>{tenantPayRef}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.25rem 0' }}>
                          <span className="muted">Status:</span>
                          <span className="font-bold" style={{ color: '#10b981', fontWeight: 700 }}>PAID (Confirmed)</span>
                        </div>
                      </div>
                      <button 
                        className="btn btn-primary" 
                        style={{ marginTop: '1.5rem', width: '100%', cursor: 'pointer' }} 
                        onClick={() => setTenantPayModalData(null)}
                      >
                        Return to Dashboard
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleTenantQuickPay} className="stack small-gap">
                      {/* Owner Billing Details if available */}
                      {(() => {
                        const methods = ownerBillingMethodsById[tenantPayModalData.ownerId] || [];
                        if (methods.length === 0) return null;
                        return (
                          <div style={{ background: '#f0f9ff', padding: '0.85rem 1rem', borderRadius: '8px', border: '1px solid #bae6fd', fontSize: '0.825rem', marginBottom: '0.5rem' }}>
                            <div style={{ fontWeight: 700, color: '#0369a1', marginBottom: '0.25rem' }}>ℹ️ Landlord Payment Destination:</div>
                            {methods.map((m, idx) => (
                              <div key={idx} style={{ marginTop: '0.25rem', color: '#075985' }}>
                                • {m.type === 'upi' ? `UPI Address: ${m.label} (${m.details})` : `Bank: ${m.label} (${m.details})`}
                              </div>
                            ))}
                          </div>
                        );
                      })()}

                      <div className="field">
                        <label style={{ fontWeight: 700 }}>Enter Payment Amount (₹)</label>
                        <input 
                          type="number" 
                          required 
                          min={1}
                          value={tenantPayAmount} 
                          onChange={e => setTenantPayAmount(e.target.value)} 
                          placeholder="e.g. 30000"
                          style={{ padding: '0.65rem', borderRadius: '8px', border: '1px solid var(--border-color)', width: '100%', fontSize: '1.05rem', fontWeight: 700 }}
                        />
                      </div>

                      <div className="field" style={{ marginTop: '0.5rem' }}>
                        <label style={{ fontWeight: 700 }}>Select Payment Method</label>
                        <select
                          value={tenantPayMethod}
                          onChange={e => setTenantPayMethod(e.target.value as any)}
                          style={{ padding: '0.65rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'white', width: '100%' }}
                        >
                          <option value="upi">UPI / QR Transfer</option>
                          <option value="card">Credit / Debit Card</option>
                          <option value="bank">Net Banking Transfer</option>
                        </select>
                      </div>

                      {tenantPayMethod === 'upi' && (
                        <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border-color)', marginTop: '0.5rem' }}>
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            A direct collect request will be pushed to your registered mobile number or VPA. Once approved, payment registers instantly.
                          </span>
                        </div>
                      )}

                      {tenantPayMethod === 'card' && (
                        <div className="stack small-gap" style={{ background: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border-color)', marginTop: '0.5rem' }}>
                          <div className="field">
                            <label style={{ fontSize: '0.75rem', fontWeight: 600 }}>Card Number</label>
                            <input type="text" placeholder="💳 4111 2222 3333 4444" style={{ padding: '0.45rem', fontSize: '0.85rem' }} disabled />
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: '0.25rem' }}>
                            <div className="field">
                              <label style={{ fontSize: '0.75rem', fontWeight: 600 }}>Expiry (MM/YY)</label>
                              <input type="text" placeholder="12/28" style={{ padding: '0.45rem', fontSize: '0.85rem' }} disabled />
                            </div>
                            <div className="field">
                              <label style={{ fontSize: '0.75rem', fontWeight: 600 }}>CVV</label>
                              <input type="password" placeholder="***" style={{ padding: '0.45rem', fontSize: '0.85rem' }} disabled />
                            </div>
                          </div>
                        </div>
                      )}

                      {tenantPayMethod === 'bank' && (
                        <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border-color)', marginTop: '0.5rem' }}>
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            Choose from over 40+ supported Indian retail banks. You will be redirected securely to approve.
                          </span>
                        </div>
                      )}

                      {tenantPayError && <p className="error small" style={{ color: '#ef4444', fontWeight: 600, fontSize: '0.85rem', margin: '0.5rem 0' }}>{tenantPayError}</p>}

                      <div className="row-actions" style={{ marginTop: '1.5rem', display: 'flex', gap: '0.75rem' }}>
                        <button 
                          className="btn btn-primary" 
                          type="submit" 
                          disabled={tenantPayProcessing}
                          style={{ flex: 1, padding: '0.75rem', fontWeight: 700, cursor: 'pointer' }}
                        >
                          {tenantPayProcessing ? 'Processing Payment...' : `Confirm & Pay ₹${Number(tenantPayAmount || 0).toLocaleString()}`}
                        </button>
                        <button 
                          className="btn btn-ghost" 
                          type="button" 
                          disabled={tenantPayProcessing}
                          onClick={() => setTenantPayModalData(null)}
                          style={{ padding: '0.75rem', cursor: 'pointer' }}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </div>
          )}

          {showSettingsModal && (
            <div className="overlay" onClick={() => setShowSettingsModal(false)}>
              <div className="dialog small" onClick={e => e.stopPropagation()}>
                <div className="dialog-header">
                  <div className="dialog-title">Settings</div>
                  <button
                    className="btn btn-ghost small"
                    type="button"
                    onClick={() => setShowSettingsModal(false)}
                  >
                    Close
                  </button>
                </div>
                <div className="dialog-body stack small-gap">
                  {isOwner && (
                    <button
                      className="btn btn-ghost"
                      style={{ justifyContent: 'flex-start' }}
                      onClick={() => {
                        setShowSettingsModal(false);
                        setShowBillingSettings(true);
                      }}
                    >
                      💳 Billing Details
                    </button>
                  )}
                  <button
                    className="btn btn-ghost"
                    style={{ justifyContent: 'flex-start', color: '#ef4444' }}
                    onClick={() => {
                      signOut();
                      setShowSettingsModal(false);
                    }}
                  >
                    🚪 Sign Out
                  </button>
                </div>
              </div>
            </div>
          )}
          {isTenant && showPaymentConfirmModal && (
            <div className="overlay" onClick={() => setShowPaymentConfirmModal(null)}>
              <div className="dialog small" onClick={e => e.stopPropagation()}>
                <div className="dialog-header">
                  <div className="dialog-title">Confirm Advance Payment</div>
                  <button className="btn btn-ghost small" onClick={() => setShowPaymentConfirmModal(null)}>Close</button>
                </div>
                <form className="stack small-gap" onSubmit={handleConfirmPayment}>
                  <p className="muted small">Please select the payment method used and provide the transaction details.</p>
                  
                  <div className="field">
                    <label>Payment Method Used</label>
                    <select 
                      required 
                      value={confirmMethodId} 
                      onChange={e => setConfirmMethodId(e.target.value)}
                    >
                      <option value="">Select the account you paid to</option>
                      {(ownerBillingMethodsById[showPaymentConfirmModal.ownerId] || []).map(m => (
                        <option key={m.id} value={m.id}>
                          {m.bankName || 'UPI'} - {m.accountName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label>Transaction ID / Reference Number</label>
                    <input 
                      type="text" 
                      required 
                      placeholder="Enter the transaction reference"
                      value={confirmTransactionId}
                      onChange={e => setConfirmTransactionId(e.target.value)}
                    />
                  </div>

                  <div className="field">
                    <label>Payment Screenshot (Optional)</label>
                    <input 
                      type="file" 
                      accept="image/*"
                      onChange={e => setConfirmScreenshot(e.target.files?.[0] || null)}
                    />
                  </div>

                  {confirmError && <p className="error small">{confirmError}</p>}
                  
                  <button 
                    className="btn btn-primary full" 
                    type="submit" 
                    disabled={confirmingPayment}
                  >
                    {confirmingPayment ? 'Submitting...' : 'Submit Confirmation'}
                  </button>
                </form>
              </div>
            </div>
          )}
        
          {activeTab === 'settings' && (
            <div className="dash-card tab-content">
              <div className="dash-card-header">
                <h2>Settings & More</h2>
              </div>

              {isTenant && (
                <div className="stack small-gap" style={{ marginBottom: '2rem' }}>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Payment history</h3>
                  {payments.length === 0 ? (
                    <p className="muted small">No payment records yet.</p>
                  ) : (
                    <>
                      <div className="payment-bulk-toolbar">
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.875rem' }}>
                          <input
                            type="checkbox"
                            checked={payments.length > 0 && payments.every(p => selectedPaymentIds.has(p.id))}
                            onChange={() => toggleSelectAllPayments(payments.map(p => p.id))}
                          />
                          Select all ({payments.length})
                        </label>
                        <button
                          type="button"
                          className="btn btn-ghost small"
                          style={{ color: '#ef4444', marginLeft: 'auto' }}
                          disabled={selectedPaymentIds.size === 0 || deletingPayments}
                          onClick={handleDeleteSelectedPayments}
                        >
                          {deletingPayments ? 'Deleting…' : `Delete selected (${selectedPaymentIds.size})`}
                        </button>
                      </div>
                      <ul className="list">
                        {payments.map(p => (
                          <li key={p.id} className="list-item" style={{ gap: '0.75rem' }}>
                            <input
                              type="checkbox"
                              checked={selectedPaymentIds.has(p.id)}
                              onChange={() => togglePaymentSelection(p.id)}
                              style={{ marginTop: '0.25rem' }}
                            />
                            <div style={{ flex: 1 }}>
                              <div className="item-title">₹ {(p.amount || 0).toLocaleString()}</div>
                              <div className="item-sub">
                                {p.month || 'Payment'} · {p.status} · {formatPaymentDateTime(p.createdAt)}
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              )}

              <div className="list">
                {isTenant && (
                  <div className="list-item clickable" onClick={() => { setActiveTab('properties'); }}>
                    <div className="item-title">📋 My tenancy pipeline (pay & owned)</div>
                  </div>
                )}
                {isTenant && (
                  <div className="list-item clickable" onClick={() => navigate('/maintenance')}>
                    <div className="item-title">🔧 Raise Maintenance Request</div>
                  </div>
                )}
                {isOwner && (
                  <div className="list-item clickable" onClick={() => setShowBillingSettings(true)}>
                    <div className="item-title">💳 Billing Details</div>
                  </div>
                )}
                <div className="list-item clickable" onClick={fetchCounterpartLocations}>
                  <div className="item-title">📍 User Locations</div>
                </div>
                <div className="list-item clickable" onClick={() => setShowSettingsModal(true)}>
                  <div className="item-title">⚙️ Account Settings</div>
                </div>
                <div className="list-item clickable" onClick={signOut} style={{ color: '#ef4444' }}>
                  <div className="item-title">🚪 Sign Out</div>
                </div>
              </div>
            </div>
          )}

        </section>
      </main>

      {agreementDetailView && (
        <AgreementDetailsModal
          agreement={agreementDetailView.agreement}
          rentalRequest={agreementDetailView.request}
          propertyTitle={
            propertyTitleById.get(agreementDetailView.request.propertyId) ?? 'Property'
          }
          onClose={() => setAgreementDetailView(null)}
          onOpenAgreementsTab={() => {
            setAgreementDetailView(null);
            setActiveTab('agreements');
          }}
        />
      )}

      {/* Bottom Navigation Bar */}
      <nav className="bottom-nav">
        <div className={`nav-item ${activeTab === 'home' ? 'active' : ''}`} onClick={() => setActiveTab('home')}>
          <div style={{ position: 'relative' }}>
            <Home size={24} />
            {notifications.some(n => !n.read) && <span className="unread-badge" style={{ background: 'var(--primary-green)' }}>•</span>}
          </div>
          <span className="nav-label">Home</span>
        </div>
        
        {isTenant && (
          <>
            <div className={`nav-item ${activeTab === 'lease' ? 'active' : ''}`} onClick={() => setActiveTab('lease')}>
              <FileText size={24} />
              <span className="nav-label">Lease</span>
            </div>
            <div className={`nav-item`} onClick={() => navigate('/maintenance')}>
              <Wrench size={24} />
              <span className="nav-label">Repair</span>
            </div>
          </>
        )}

        <div className={`nav-item ${activeTab === 'properties' ? 'active' : ''}`} onClick={() => setActiveTab('properties')}>
          <Building2 size={24} />
          <span className="nav-label">Properties</span>
        </div>
        
        {isOwner && (
          <div className={`nav-item ${activeTab === 'requests' ? 'active' : ''}`} onClick={() => setActiveTab('requests')}>
            <ClipboardList size={24} />
            <span className="nav-label">Requests</span>
          </div>
        )}

        <div className={`nav-item ${activeTab === 'agreements' ? 'active' : ''}`} onClick={() => setActiveTab('agreements')}>
          <ScrollText size={24} />
          <span className="nav-label">Agreements</span>
        </div>

        <div className={`nav-item ${activeTab === 'inbox' ? 'active' : ''}`} onClick={() => setActiveTab('inbox')}>
          <div style={{ position: 'relative' }}>
            <MessageSquare size={24} />
            {unreadCount > 0 && <span className="unread-badge">{unreadCount}</span>}
          </div>
          <span className="nav-label">Inbox</span>
        </div>
        <div className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`} onClick={() => setActiveTab('settings')}>
          <Settings size={24} />
          <span className="nav-label">More</span>
        </div>
      </nav>
    </div>
  );
}

