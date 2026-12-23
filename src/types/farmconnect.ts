export type AppRoute =
  | '/'
  | '/login'
  | '/farmer'
  | '/marketplace'
  | '/create'
  | '/orders'
  | '/profile';

export type UserRole = 'farmer' | 'buyer' | 'admin';

export type LanguageCode = 'en' | 'hi' | 'mr' | 'pa';

export type CropName =
  | 'Desi Potato (Jyoti)'
  | 'Red Nashik Onion'
  | 'Sharbati Wheat'
  | 'Basmati Rice (1121)'
  | 'Hybrid Red Tomato'
  | 'Yellow Mustard (Sarson)'
  | 'Maize (Corn)'
  | 'Soybean';

export type QualityGrade = 'Grade A+' | 'Grade A' | 'Grade B' | 'Grade C';

export interface CropListing {
  id: string;
  farmerId?: string;
  crop: CropName;
  farmerName: string;
  location: string;
  pincode?: string;
  grade: QualityGrade;
  quantityQtl: number;
  pricePerQtl: number;
  mandiPricePerQtl: number;
  ratingText: string;
  tagText?: string;
  harvestDate: string;
  description?: string;
  imageUrl: string;
  isOwnedByCurrentFarmer?: boolean;
}

export interface BuyerRequest {
  id: string;
  crop: CropName;
  quantityQtl: number;
  buyerName: string;
  city: string;
  pricePerQtl: number;
  pickupTiming: string;
  status: 'open' | 'sent' | 'skipped' | 'transit' | 'completed';
  deliveryDeadline?: string;
  matchRequested?: boolean;
  matchRequests?: string[];
  deliveredViaOtp?: boolean;
}

export interface DemandOffer {
  farmerId: string;
  farmerName: string;
  quantityQtl: number;
  pricePerQtl: number;
  availableDate: string;
  location: string;
  notes: string;
  status: 'submitted' | 'approved' | 'rejected';
}

export interface BuyerListingOffer {
  id: string;
  listingId: string;
  crop: CropName;
  farmerName: string;
  buyerName: string;
  quantityQtl: number;
  pricePerQtl: number;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: number;
  buyerId?: string;
  farmerId?: string;
  location?: string;
}

export type OrderStatus = 'pending' | 'partly' | 'filled' | 'transit' | 'completed';

export interface FarmerOffer {
  id: string;
  farmerName: string;
  location: string;
  quantityQtl: number;
  pricePerQtl: number;
  status: 'approved' | 'submitted' | 'rejected';
  availableDate?: string;
  notes?: string;
}

export interface SmartMatch {
  id: string;
  farmerId?: string;
  listingId?: string;
  farmerName: string;
  village: string;
  distanceKm?: number;
  matchPercent?: number;
  gradeLabel: string;
  pricePerQtl: number;
  rating: string;
  requested: boolean;
}

export interface DemandOrder {
  id: string;
  crop: CropName;
  gradeLabel: string;
  buyerName: string;
  deliveryCity: string;
  status: OrderStatus;
  statusLabel: string;
  demandQtl: number;
  acceptedQtl: number;
  pricePerQtl: number;
  escrowStatus: string;
  etaLabel?: string;
  offers: FarmerOffer[];
  smartMatches: SmartMatch[];
  batchInfo: string;
  deliveredViaOtp: boolean;
}

export interface PayoutTransaction {
  id: string;
  orderId: string;
  crop: CropName;
  date: string;
  method: string;
  amount: number;
}

export interface DeviceSession {
  id: string;
  label: string;
  isCurrent: boolean;
}

export interface UserProfile {
  fullName: string;
  phone: string;
  district: string;
  pincode: string;
  village: string;
  avatarUrl: string;
  farmLocation: string;
  farmArea: string;
  primaryCrops: CropName[];
  businessName: string;
  deliveryLocations: string;
  upiId: string;
  bankLabel: string;
  notifOrderAlerts: boolean;
  notifMandiAlerts: boolean;
  devices: DeviceSession[];
}
