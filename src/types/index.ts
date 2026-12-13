export type UserRole = 'admin' | 'owner' | 'tenant';

export interface AppUser {
  uid: string;
  email: string;
  role: UserRole;
  displayName?: string;
  phoneNumber?: string;
  photoURL?: string;
  billingMethods?: BillingMethod[];
  createdAt: any;
  updatedAt: any;
}

export type PropertyStatus = 'vacant' | 'occupied';

export interface Property {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  city: string;
  rentAmount: number;
  depositAmount?: number;
  purpose?: 'rent' | 'lease' | 'both';
  leaseAmount?: number;
  leaseDepositAmount?: number;
  maintenanceFee?: number;
  status: PropertyStatus;
  images360: string[];
  amenities: string[];
  ownerPhone?: string;
  currentTenantId?: string;
  leaseStartDate?: any;
  leaseEndDate?: any;
  agreementUrl?: string;
  createdAt: any;
  updatedAt: any;
}

export interface RentalRequest {
  id: string;
  propertyId: string;
  tenantId: string;
  ownerId: string;
  status: 'pending' | 'accepted' | 'rejected';
  agreementType?: 'rent' | 'lease';
  kycDocs?: {
    aadhaar?: string;
    voter?: string;
    pan?: string;
  };
  advanceStatus?: 'none' | 'submitted' | 'confirmed';
  advancePaymentDetails?: {
    methodId: string;
    transactionId: string;
    screenshotUrl?: string;
    submittedAt: any;
  };
  leaseStartDate?: any;
  leaseEndDate?: any;
  agreementUrl?: string;
  documents?: Record<string, string>;
  documentReviewStatus?: 'pending' | 'accepted' | 'rejected';
  documentReviewNote?: string;
  createdAt: any;
  updatedAt: any;
}

export interface Message {
  id: string;
  propertyId: string;
  ownerId: string;
  tenantId: string;
  senderId: string;
  body: string;
  read: boolean;
  createdAt: any;
}

export interface BillingMethod {
  id: string;
  type?: string; // 'upi' | 'bank'
  label?: string;
  details?: string;
  accountName?: string;
  bankName?: string;
  accountNumber?: string;
  ifsc?: string;
  upiId?: string;
}

export interface ThreadSummary {
  key: string;
  propertyId: string;
  propertyTitle: string;
  tenantId?: string;
  ownerId?: string;
  lastBody: string;
  unreadCount: number;
}

export type PaymentStatus = 'pending' | 'paid' | 'overdue';

export interface Payment {
  id: string;
  propertyId: string;
  tenantId: string;
  ownerId: string;
  amount: number;
  month: string; // e.g., "2024-04"
  dueDate: any;
  status: PaymentStatus;
  paidAt?: any;
  transactionId?: string;
  screenshotUrl?: string;
  createdAt: any;
}

export type MaintenanceStatus = 'pending' | 'in_progress' | 'done';

export interface MaintenanceRequest {
  id: string;
  propertyId: string;
  tenantId: string;
  ownerId: string;
  title: string;
  description: string;
  category: 'plumbing' | 'electrical' | 'cleaning' | 'other';
  status: MaintenanceStatus;
  images?: string[];
  ownerNote?: string;
  ownerReply?: string;
  createdAt: any;
  updatedAt: any;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: 'payment' | 'message' | 'maintenance' | 'system';
  read: boolean;
  link?: string;
  createdAt: any;
}

export interface Review {
  id: string;
  propertyId: string;
  tenantId: string;
  rating: number; // 1-5
  comment: string;
  createdAt: any;
}

export interface BillingDetails {
  accountName?: string;
  bankName?: string;
  accountNumber?: string;
  ifsc?: string;
  upiId?: string;
}

export interface Complaint extends MaintenanceRequest {} // Alias for backward compatibility if needed
