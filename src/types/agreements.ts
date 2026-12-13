export type AgreementType = 'rental' | 'lease';
export type AgreementStatus = 'owner_draft' | 'pending_tenant' | 'completed';

export interface PartyDetails {
  name: string;
  contact: string;
  idType: string;
  idNumber: string;
  address: string;
}

export interface RentalAgreementFormData {
  landlord: PartyDetails;
  tenant: PartyDetails;
  propertyAddress: string;
  propertyType: string;
  area: string;
  furnishing: string;
  inventory: string;
  startDate: string;
  endDate: string;
  tenancyType: string;
  lockInMonths: string;
  renewalTerms: string;
  rentAmount: string;
  rentDueDate: string;
  deposit: string;
  lateFee: string;
  escalationPercent: string;
  electricity: string;
  water: string;
  gas: string;
  maintenanceResponsibility: string;
  otherUtilities: string;
  pets: string;
  smoking: string;
  subletting: string;
  parking: string;
  noticePeriod: string;
  earlyExitPenalty: string;
  executionPlace: string;
  executionDate: string;
}

export interface LeaseAgreementFormData {
  lessor: PartyDetails;
  lessee: PartyDetails;
  propertyAddress: string;
  propertyArea: string;
  floor: string;
  propertyType: string;
  startDate: string;
  endDate: string;
  lockInPeriod: string;
  leaseAmount: string;
  deposit: string;
  advance: string;
  escalationPercent: string;
  dueDate: string;
  lateFee: string;
  permittedUse: string;
  maintenanceTerms: string;
  subletting: string;
  alterations: string;
  noticePeriod: string;
  breachConditions: string;
  earlyExitFee: string;
  jurisdiction: string;
  arbitration: string;
  executionPlace: string;
  executionDate: string;
}

export interface AgreementDocument {
  id: string;
  type: AgreementType;
  ownerId: string;
  tenantId: string | null;
  tenantEmail?: string;
  propertyId: string | null;
  propertyTitle: string;
  status: AgreementStatus;
  rentalData?: RentalAgreementFormData;
  leaseData?: LeaseAgreementFormData;
  createdAt?: unknown;
  updatedAt?: unknown;
  sentAt?: unknown;
  completedAt?: unknown;
}

export const emptyParty = (): PartyDetails => ({
  name: '',
  contact: '',
  idType: 'Aadhaar',
  idNumber: '',
  address: ''
});

export const emptyRentalForm = (): RentalAgreementFormData => ({
  landlord: emptyParty(),
  tenant: emptyParty(),
  propertyAddress: '',
  propertyType: 'Residential Apartment',
  area: '',
  furnishing: 'Semi-furnished',
  inventory: '',
  startDate: '',
  endDate: '',
  tenancyType: 'Monthly',
  lockInMonths: '11',
  renewalTerms: 'Renewable by mutual written consent',
  rentAmount: '',
  rentDueDate: '5',
  deposit: '',
  lateFee: '2% per month on overdue rent',
  escalationPercent: '5',
  electricity: 'Tenant — as per meter reading',
  water: 'Tenant — shared proportionately',
  gas: 'Tenant',
  maintenanceResponsibility: 'Tenant for day-to-day; Owner for structural repairs',
  otherUtilities: '',
  pets: 'Not permitted without prior written consent',
  smoking: 'Prohibited inside the premises',
  subletting: 'Not permitted without written consent of the Landlord',
  parking: 'One covered slot as allocated by society',
  noticePeriod: '1 month',
  earlyExitPenalty: 'Forfeiture of security deposit or two months rent, whichever is lower',
  executionPlace: '',
  executionDate: new Date().toISOString().slice(0, 10)
});

export const emptyLeaseForm = (): LeaseAgreementFormData => ({
  lessor: emptyParty(),
  lessee: emptyParty(),
  propertyAddress: '',
  propertyArea: '',
  floor: '',
  propertyType: 'Commercial / Residential',
  startDate: '',
  endDate: '',
  lockInPeriod: '36 months',
  leaseAmount: '',
  deposit: '',
  advance: '',
  escalationPercent: '5',
  dueDate: '5',
  lateFee: '18% per annum on delayed payments',
  permittedUse: 'Residential occupation only',
  maintenanceTerms: 'Lessee shall maintain interior; Lessor structural and common areas',
  subletting: 'Strictly prohibited without prior written consent',
  alterations: 'No structural alteration without Lessor consent',
  noticePeriod: '3 months',
  breachConditions: 'Non-payment for 2 consecutive months; unauthorized subletting; nuisance',
  earlyExitFee: 'Six months lease rent or unexpired lock-in compensation',
  jurisdiction: 'Courts at property location',
  arbitration: 'Arbitration under Arbitration and Conciliation Act, 1996 — sole arbitrator mutually appointed',
  executionPlace: '',
  executionDate: new Date().toISOString().slice(0, 10)
});
