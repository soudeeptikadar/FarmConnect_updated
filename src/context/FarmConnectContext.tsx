import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  CROP_META,
  INITIAL_BUYER_REQUESTS,
  INITIAL_LISTINGS,
  INITIAL_ORDERS,
  INITIAL_PROFILE,
  INITIAL_TRANSACTIONS,
} from '../data/mockData';
import {
  AppRoute,
  BuyerRequest,
  BuyerListingOffer,
  CropListing,
  CropName,
  DemandOrder,
  DemandOffer,
  LanguageCode,
  PayoutTransaction,
  QualityGrade,
  UserProfile,
  UserRole,
} from '../types/farmconnect';
import { apiFetch } from '../lib/api';

interface NewListingInput {
  crop: CropName;
  location: string;
  quantityQtl: number;
  grade: QualityGrade;
  pricePerQtl: number;
  harvestDate: string;
  description?: string;
  imageUrl?: string;
  pincode?: string;
}

interface NewDemandInput {
  crop: CropName;
  quantityQtl: number;
  pricePerQtl: number;
  deliveryCity: string;
  gradeLabel?: string;
  buyerName?: string;
  deliveryDeadline?: string;
}

interface FarmConnectContextValue {
  route: AppRoute;
  queryParams: URLSearchParams;
  navigate: (to: AppRoute, params?: Record<string, string>) => void;
  language: LanguageCode;
  isHindi: boolean;
  setLanguage: (lang: LanguageCode) => void;
  toggleLanguage: () => void;
  currentRole: UserRole;
  setCurrentRole: (role: UserRole) => void;
  authenticate: (token: string, role: UserRole) => void;
  signOut: () => void;
  isAuthenticated: boolean;
  isAccountHydrated: boolean;
  listings: CropListing[];
  farmerListings: CropListing[];
  addCropListing: (input: NewListingInput) => Promise<boolean>;
  updateListingPrice: (listingId: string, newPrice: number) => void;
  buyerRequests: BuyerRequest[];
  respondToBuyerRequest: (requestId: string, action: 'sent' | 'skipped') => void;
  submitBuyerDemandOffer: (requestId: string, offer: Omit<DemandOffer, 'farmerId' | 'farmerName' | 'status'>) => Promise<boolean>;
  buyerListingOffers: BuyerListingOffer[];
  submitBuyerListingOffer: (listing: CropListing, quantityQtl: number, pricePerQtl: number) => void;
  updateBuyerListingOfferStatus: (offerId: string, status: 'accepted' | 'rejected') => void;
  orders: DemandOrder[];
  postDemandOrder: (input: NewDemandInput) => Promise<boolean>;
  updateOfferStatus: (orderId: string, offerId: string, status: 'approved' | 'rejected') => void;
  submitFarmerOfferToOrder: (orderId: string, quantityQtl: number, pricePerQtl: number) => void;
  requestSmartMatch: (orderId: string, matchId: string) => Promise<void>;
  dispatchBuyerDemand: (orderId: string) => Promise<void>;
  requestBuyerDeliveryCode: (orderId: string) => Promise<string | null>;
  confirmOrderDeliveryOtp: (orderId: string, code: string) => Promise<boolean>;
  profile: UserProfile;
  updateProfile: (patch: Partial<UserProfile>) => void;
  revokeDevice: (deviceId: string) => void;
  transactions: PayoutTransaction[];
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const VALID_ROUTES: AppRoute[] = [
  '/',
  '/login',
  '/farmer',
  '/marketplace',
  '/create',
  '/orders',
  '/profile',
];

function parseRoute(pathname: string): AppRoute {
  if (VALID_ROUTES.includes(pathname as AppRoute)) {
    return pathname as AppRoute;
  }
  return '/';
}

const STORAGE_KEY = 'farmconnect_state_v1';

interface PersistedState {
  language: LanguageCode;
  currentRole: UserRole;
  listings: CropListing[];
  buyerRequests: BuyerRequest[];
  buyerListingOffers: BuyerListingOffer[];
  orders: DemandOrder[];
  profile: UserProfile;
  transactions: PayoutTransaction[];
}

function loadPersistedState(): Partial<PersistedState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<PersistedState>;
  } catch {
    return {};
  }
}

function getDemandMatches(
  demand: Pick<BuyerRequest, 'crop' | 'quantityQtl' | 'pricePerQtl'>,
  listings: CropListing[],
  requestedFarmerIds: string[] = []
): DemandOrder['smartMatches'] {
  return listings
    .filter((listing): listing is CropListing & { farmerId: string } =>
      listing.crop === demand.crop && Boolean(listing.farmerId) && listing.quantityQtl > 0
    )
    .map((listing) => {
      const quantityFit = Math.min(100, (listing.quantityQtl / demand.quantityQtl) * 100);
      const priceFit = listing.pricePerQtl <= demand.pricePerQtl
        ? 100
        : Math.max(0, 100 - ((listing.pricePerQtl - demand.pricePerQtl) / demand.pricePerQtl) * 100);
      return {
        id: listing.id,
        farmerId: listing.farmerId,
        listingId: listing.id,
        farmerName: listing.farmerName,
        village: listing.location,
        matchPercent: Math.round((quantityFit + priceFit) / 2),
        gradeLabel: listing.grade,
        pricePerQtl: listing.pricePerQtl,
        rating: listing.ratingText,
        requested: requestedFarmerIds.includes(listing.farmerId),
      };
    })
    .sort((a, b) => (b.matchPercent ?? 0) - (a.matchPercent ?? 0))
    .slice(0, 4);
}

const FarmConnectContext = createContext<FarmConnectContextValue | null>(null);

export const FarmConnectProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<AppRoute>(() => parseRoute(window.location.pathname));
  const [queryParams, setQueryParams] = useState<URLSearchParams>(
    () => new URLSearchParams(window.location.search)
  );

  const initial = loadPersistedState();
  const [language, setLanguageState] = useState<LanguageCode>(initial.language ?? 'en');
  const [currentRole, setCurrentRole] = useState<UserRole>(initial.currentRole ?? 'farmer');
  const [listings, setListings] = useState<CropListing[]>(initial.listings ?? INITIAL_LISTINGS);
  const [buyerRequests, setBuyerRequests] = useState<BuyerRequest[]>(
    initial.buyerRequests ?? INITIAL_BUYER_REQUESTS
  );
  const [buyerListingOffers, setBuyerListingOffers] = useState<BuyerListingOffer[]>(
    initial.buyerListingOffers ?? []
  );
  const [orders, setOrders] = useState<DemandOrder[]>(initial.orders ?? INITIAL_ORDERS);
  const [profile, setProfile] = useState<UserProfile>(initial.profile ?? INITIAL_PROFILE);
  const [transactions, setTransactions] = useState<PayoutTransaction[]>(initial.transactions ?? INITIAL_TRANSACTIONS);
  const [authToken, setAuthToken] = useState<string | null>(() => localStorage.getItem('farmconnect_access_token'));
  const [apiHydrated, setApiHydrated] = useState(() => !localStorage.getItem('farmconnect_access_token'));
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRoute(window.location.pathname));
      setQueryParams(new URLSearchParams(window.location.search));
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    try {
      const payload: PersistedState = {
        language,
        currentRole,
        listings,
        buyerRequests,
        buyerListingOffers,
        orders,
        profile,
        transactions,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [language, currentRole, listings, buyerRequests, buyerListingOffers, orders, profile, transactions]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const authenticate = useCallback((token: string, role: UserRole) => {
    localStorage.setItem('farmconnect_access_token', token);
    setApiHydrated(false);
    setCurrentRole(role);
    setListings(INITIAL_LISTINGS.map((listing) => ({ ...listing, isOwnedByCurrentFarmer: false })));
    setBuyerRequests(INITIAL_BUYER_REQUESTS);
    setBuyerListingOffers([]);
    setOrders(INITIAL_ORDERS);
    setProfile({ ...INITIAL_PROFILE, primaryCrops: [], devices: [] });
    setTransactions([]);
    setAuthToken(token);
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem('farmconnect_access_token');
    setAuthToken(null);
  }, []);

  useEffect(() => {
    if (!authToken) {
      setApiHydrated(true);
      return;
    }

    let cancelled = false;
    setApiHydrated(false);
    apiFetch<{ role: UserRole }>('/auth/me', {}, authToken)
      .then((identity) => {
        if (!cancelled) setCurrentRole(identity.role);
      })
      .catch(() => {
        // Keep the locally selected role if the identity endpoint is temporarily unavailable.
      });
    apiFetch<{ initialized: boolean; state: Partial<PersistedState> | null }>('/state', {}, authToken)
      .then(async (response) => {
        if (cancelled) return;
        if (!response.initialized || !response.state) {
          const starterState: PersistedState = {
            language,
            currentRole,
            listings,
            buyerRequests,
            buyerListingOffers,
            orders,
            profile,
            transactions,
          };
          await apiFetch('/state', { method: 'PUT', body: JSON.stringify(starterState) }, authToken);
          return;
        }
        const saved = response.state;
        if (saved.language) setLanguageState(saved.language);
        if (saved.listings) setListings(saved.listings);
        if (saved.buyerRequests) setBuyerRequests(saved.buyerRequests);
        if (saved.buyerListingOffers) setBuyerListingOffers(saved.buyerListingOffers);
        if (saved.orders) setOrders(saved.orders);
        if (saved.profile) setProfile(saved.profile);
        if (saved.transactions) setTransactions(saved.transactions);
      })
      .catch((error: unknown) => {
        if (!cancelled) showToast(error instanceof Error ? error.message : 'Could not load saved account data.');
      })
      .finally(() => {
        if (!cancelled) setApiHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, [authToken]);

  useEffect(() => {
    if (!authToken || !apiHydrated) return;
    let cancelled = false;
    apiFetch<CropListing[]>('/listings', {}, authToken)
      .then((remote) => {
        if (cancelled) return;
        setListings((previous) => {
          const publicIds = new Set(remote.map((listing) => listing.id));
          return [...remote, ...previous.filter((listing) => !listing.isOwnedByCurrentFarmer && !publicIds.has(listing.id))];
        });
      })
      .catch(() => showToast('Could not load marketplace listings from the backend.'));
    return () => { cancelled = true; };
  }, [authToken, apiHydrated, showToast]);

  useEffect(() => {
    if (!authToken || !apiHydrated) return;
    const snapshot: PersistedState = {
      language,
      currentRole,
      listings,
      buyerRequests,
      buyerListingOffers,
      orders,
      profile,
      transactions,
    };
    const timer = window.setTimeout(() => {
      apiFetch('/state', { method: 'PUT', body: JSON.stringify(snapshot) }, authToken).catch((error: unknown) => {
        if (error && typeof error === 'object' && 'status' in error && error.status === 401) {
          signOut();
          showToast('Your session expired. Please sign in again.');
          return;
        }
        showToast(error instanceof Error ? error.message : 'Could not save changes to the backend.');
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [authToken, apiHydrated, language, currentRole, listings, buyerRequests, buyerListingOffers, orders, profile, transactions]);

  useEffect(() => {
    if (!authToken || !apiHydrated) return;
    const listingIds = listings
      .filter((listing) => listing.isOwnedByCurrentFarmer)
      .map((listing) => listing.id);
    if (currentRole !== 'admin' && !listingIds.length) return;
    let cancelled = false;
    const refreshInbox = () => {
      if (document.visibilityState !== 'visible') return;
      const query = currentRole === 'admin'
        ? ''
        : `?${new URLSearchParams({ listing_ids: listingIds.join(',') })}`;
      apiFetch<BuyerListingOffer[]>(`/listing-offers${query}`, {}, authToken)
        .then((remoteOffers) => {
          if (cancelled) return;
          if (currentRole === 'admin') {
            setBuyerListingOffers((previous) => {
              const unchanged = previous.length === remoteOffers.length && remoteOffers.every((offer, index) =>
                previous[index]?.id === offer.id && previous[index]?.status === offer.status
              );
              return unchanged ? previous : remoteOffers;
            });
            return;
          }
          const activeListingIds = new Set(listingIds);
          setBuyerListingOffers((previous) => {
            const merged = [
              ...remoteOffers,
              ...previous.filter((offer) => !activeListingIds.has(offer.listingId)),
            ];
            const unchanged = merged.length === previous.length && merged.every((offer, index) => {
              const existing = previous[index];
              return existing?.id === offer.id && existing.status === offer.status;
            });
            return unchanged ? previous : merged;
          });
        })
        .catch(() => {
          // An account without farmer access can still use local demo state.
        });
    };
    refreshInbox();
    const timer = window.setInterval(refreshInbox, 8000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [authToken, apiHydrated, currentRole, listings, route]);

  useEffect(() => {
    if (!authToken || !apiHydrated || currentRole !== 'farmer' || route !== '/farmer') return;
    let cancelled = false;
    const refreshBuyerDemands = () => {
      if (document.visibilityState !== 'visible') return;
      apiFetch<BuyerRequest[]>('/buyer-demands', {}, authToken)
        .then((remoteDemands) => {
          if (cancelled) return;
          setBuyerRequests((previous) => {
            const merged = [
              ...remoteDemands,
              ...previous.filter((request) => !request.id.startsWith('dmd-')),
            ];
            const unchanged = merged.length === previous.length && merged.every((request, index) => {
              const existing = previous[index];
              return existing?.id === request.id &&
                existing.status === request.status &&
                existing.quantityQtl === request.quantityQtl &&
                existing.pricePerQtl === request.pricePerQtl &&
                existing.city === request.city;
            });
            return unchanged ? previous : merged;
          });
        })
        .catch(() => {
          // Buyer accounts and signed-out demo mode do not have access to the farmer demand inbox.
        });
    };
    refreshBuyerDemands();
    const timer = window.setInterval(refreshBuyerDemands, 8000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [authToken, apiHydrated, currentRole, route]);

  useEffect(() => {
    if (!authToken || !apiHydrated || (currentRole !== 'buyer' && currentRole !== 'admin') || (route !== '/orders' && route !== '/marketplace')) return;
    let cancelled = false;
    const refreshBuyerOffers = () => {
      if (document.visibilityState !== 'visible') return;
      apiFetch<Array<BuyerRequest & { offers?: DemandOffer[] }>>('/buyer-demands', {}, authToken)
        .then((demands) => {
          if (cancelled) return;
          setOrders((previous) => {
            const remoteOrders: DemandOrder[] = demands.map((demand) => {
            const offers = (demand.offers ?? []).map((offer) => ({
              id: offer.farmerId,
              farmerName: offer.farmerName,
              location: offer.location,
              quantityQtl: offer.quantityQtl,
              pricePerQtl: offer.pricePerQtl,
              status: offer.status,
              availableDate: offer.availableDate,
              notes: offer.notes,
            }));
              const existing = previous.find((order) => order.id === demand.id);
              if (existing) {
                const acceptedQtl = offers.filter((offer) => offer.status === 'approved')
                  .reduce((total, offer) => total + offer.quantityQtl, 0);
                const filled = acceptedQtl >= demand.quantityQtl;
                const remoteStatus: DemandOrder['status'] = demand.status === 'completed'
                  ? 'completed'
                  : demand.status === 'transit'
                    ? 'transit'
                    : filled ? 'filled' : acceptedQtl > 0 ? 'partly' : 'pending';
                return {
                  ...existing,
                  offers,
                  smartMatches: getDemandMatches(demand, listings, demand.matchRequests ?? []),
                  acceptedQtl,
                  status: remoteStatus,
                  statusLabel: remoteStatus === 'completed' ? 'Completed' : remoteStatus === 'transit' ? 'In Transit' : filled ? 'Filled' : acceptedQtl > 0 ? 'Partly Filled' : 'Pending',
                  deliveredViaOtp: Boolean(demand.deliveredViaOtp),
                };
              }
              const acceptedQtl = offers.filter((offer) => offer.status === 'approved')
                .reduce((total, offer) => total + offer.quantityQtl, 0);
              const filled = acceptedQtl >= demand.quantityQtl;
              const remoteStatus: DemandOrder['status'] = demand.status === 'completed'
                ? 'completed'
                : demand.status === 'transit'
                  ? 'transit'
                  : filled ? 'filled' : acceptedQtl > 0 ? 'partly' : 'pending';
              return {
                id: demand.id,
                crop: demand.crop,
                gradeLabel: 'Buyer demand',
                buyerName: demand.buyerName,
                deliveryCity: demand.city,
                etaLabel: demand.deliveryDeadline ? `Delivery by ${new Date(`${demand.deliveryDeadline}T12:00:00`).toLocaleDateString('en-IN')}` : undefined,
                status: remoteStatus,
                statusLabel: remoteStatus === 'completed' ? 'Completed' : remoteStatus === 'transit' ? 'In Transit' : filled ? 'Filled' : acceptedQtl > 0 ? 'Partly Filled' : 'Pending',
                demandQtl: demand.quantityQtl,
                acceptedQtl,
                pricePerQtl: demand.pricePerQtl,
                escrowStatus: 'Payment integration not configured',
                offers,
                smartMatches: getDemandMatches(demand, listings, demand.matchRequests ?? []),
                batchInfo: demand.pickupTiming,
                deliveredViaOtp: Boolean(demand.deliveredViaOtp),
              };
            });
            const remoteIds = new Set(demands.map((demand) => demand.id));
            return [...remoteOrders, ...previous.filter((order) => !remoteIds.has(order.id))];
          });
        })
        .catch(() => { /* Buyer offer feed refreshes again on the next poll. */ });
    };
    refreshBuyerOffers();
    const timer = window.setInterval(refreshBuyerOffers, 8000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [authToken, apiHydrated, currentRole, listings, route]);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const navigate = useCallback((to: AppRoute, params?: Record<string, string>) => {
    const search = params ? `?${new URLSearchParams(params).toString()}` : '';
    const fullPath = `${to}${search}`;
    window.history.pushState({}, '', fullPath);
    setRoute(to);
    setQueryParams(new URLSearchParams(search));
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const setLanguage = useCallback((lang: LanguageCode) => {
    setLanguageState(lang);
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => {
      const next = prev === 'hi' ? 'en' : 'hi';
      return next;
    });
  }, []);

  const addCropListing = useCallback(
    async (input: NewListingInput) => {
      if (!authToken || !apiHydrated || currentRole !== 'farmer') {
        showToast('Sign in as a farmer before publishing a listing.');
        return false;
      }
      const meta = CROP_META[input.crop] ?? CROP_META['Desi Potato (Jyoti)'];
      const newLot: CropListing = {
        id: `lot-${Date.now()}`,
        crop: input.crop,
        farmerName: profile.fullName,
        location: input.location.includes(',') ? input.location : `${input.location}, MP`,
        grade: input.grade,
        quantityQtl: input.quantityQtl,
        pricePerQtl: input.pricePerQtl,
        mandiPricePerQtl: meta.defaultMandiRate,
        ratingText: '4.9 ★ (New Listing)',
        tagText: 'Just Listed',
        harvestDate: input.harvestDate,
        description: input.description,
        imageUrl: input.imageUrl || meta.img,
        pincode: input.pincode || profile.pincode,
        isOwnedByCurrentFarmer: true,
      };
      try {
        const saved = await apiFetch<CropListing>('/listings', {
          method: 'POST', body: JSON.stringify(newLot),
        }, authToken);
        setListings((prev) => [saved, ...prev.filter((listing) => listing.id !== saved.id)]);
        return true;
      } catch (error) {
        showToast(error instanceof Error ? error.message : 'Could not publish your listing.');
        return false;
      }
    },
    [authToken, apiHydrated, currentRole, profile.fullName, profile.pincode, showToast]
  );

  const updateListingPrice = useCallback((listingId: string, newPrice: number) => {
    const safePrice = Math.max(100, newPrice);
    const previousPrice = listings.find((item) => item.id === listingId)?.pricePerQtl;
    setListings((prev) =>
      prev.map((item) => (item.id === listingId ? { ...item, pricePerQtl: safePrice } : item))
    );
    if (authToken && currentRole === 'farmer') {
      apiFetch<CropListing>(`/listings/${encodeURIComponent(listingId)}/price`, {
        method: 'PATCH', body: JSON.stringify({ price_per_qtl: safePrice }),
      }, authToken).catch((error: unknown) => {
        if (previousPrice !== undefined) {
          setListings((prev) => prev.map((item) => item.id === listingId ? { ...item, pricePerQtl: previousPrice } : item));
        }
        showToast(error instanceof Error ? error.message : 'Could not save the listing price.');
      });
    }
  }, [authToken, currentRole, listings, showToast]);

  const respondToBuyerRequest = useCallback(
    (requestId: string, action: 'sent' | 'skipped') => {
      setBuyerRequests((prev) =>
        prev.map((req) => (req.id === requestId ? { ...req, status: action } : req))
      );
      if (authToken && requestId.startsWith('dmd-')) {
        apiFetch<{ id: string; status: 'sent' | 'skipped' }>(`/buyer-demands/${encodeURIComponent(requestId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: action }),
        }, authToken).catch((error: unknown) => {
          setBuyerRequests((prev) => prev.map((req) =>
            req.id === requestId ? { ...req, status: 'open' } : req
          ));
          showToast(error instanceof Error ? error.message : 'Could not save your response to this request.');
        });
      }
    },
    [authToken, showToast]
  );

  const submitBuyerDemandOffer = useCallback(async (
    requestId: string,
    offer: Omit<DemandOffer, 'farmerId' | 'farmerName' | 'status'>
  ): Promise<boolean> => {
    if (!authToken) {
      showToast('Sign in as a farmer to send an offer.');
      return false;
    }
    try {
      await apiFetch(`/buyer-demands/${encodeURIComponent(requestId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'sent', quantity_qtl: offer.quantityQtl, price_per_qtl: offer.pricePerQtl,
          available_date: offer.availableDate, location: offer.location, notes: offer.notes,
        }),
      }, authToken);
      setBuyerRequests((previous) => previous.map((request) => request.id === requestId ? { ...request, status: 'sent' } : request));
      return true;
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not send your offer.');
      return false;
    }
  }, [authToken, showToast]);

  const submitBuyerListingOffer = useCallback(
    (listing: CropListing, quantityQtl: number, pricePerQtl: number) => {
      const offer: BuyerListingOffer = {
        id: `buyer-offer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        listingId: listing.id,
        crop: listing.crop,
        farmerName: listing.farmerName,
        buyerName: profile.businessName || profile.fullName || 'Buyer',
        quantityQtl,
        pricePerQtl,
        status: 'pending',
        createdAt: Date.now(),
      };
      setBuyerListingOffers((prev) => [offer, ...prev]);
      if (authToken) {
        apiFetch<BuyerListingOffer>('/listing-offers', {
          method: 'POST',
          body: JSON.stringify({
            listing_id: offer.listingId,
            crop: offer.crop,
            farmer_name: offer.farmerName,
            buyer_name: offer.buyerName,
            quantity_qtl: offer.quantityQtl,
            price_per_qtl: offer.pricePerQtl,
          }),
        }, authToken).then((savedOffer) => {
          setBuyerListingOffers((previous) => previous.map((item) => item.id === offer.id ? savedOffer : item));
        }).catch((error: unknown) => {
          setBuyerListingOffers((previous) => previous.filter((item) => item.id !== offer.id));
          showToast(error instanceof Error ? error.message : 'Could not send offer to the farmer.');
        });
      }
    },
    [authToken, profile.businessName, profile.fullName, showToast]
  );

  const updateBuyerListingOfferStatus = useCallback(
    (offerId: string, status: 'accepted' | 'rejected') => {
      setBuyerListingOffers((prev) => prev.map((offer) =>
        offer.id === offerId ? { ...offer, status } : offer
      ));
      if (authToken) {
        apiFetch<BuyerListingOffer>(`/listing-offers/${encodeURIComponent(offerId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        }, authToken).catch((error: unknown) => {
          showToast(error instanceof Error ? error.message : 'Could not save your response.');
        });
      }
    },
    [authToken, showToast]
  );

  const postDemandOrder = useCallback(async (input: NewDemandInput): Promise<boolean> => {
    if (!authToken) {
      showToast('Sign in as a buyer before posting demand to farmer dashboards.');
      return false;
    }
    const orderNum = Math.floor(4830 + Math.random() * 160);
    const id = `FC-ORD-${orderNum}`;
    const newOrder: DemandOrder = {
      id,
      crop: input.crop,
      gradeLabel: input.gradeLabel || 'Grade A',
      buyerName: `${input.buyerName || 'FreshMart Retail'} • ${input.deliveryCity}`,
      deliveryCity: input.deliveryCity,
      etaLabel: input.deliveryDeadline ? `Delivery by ${new Date(`${input.deliveryDeadline}T12:00:00`).toLocaleDateString('en-IN')}` : undefined,
      status: 'pending',
      statusLabel: 'Pending',
      demandQtl: input.quantityQtl,
      acceptedQtl: 0,
      pricePerQtl: input.pricePerQtl,
      escrowStatus: 'Payment integration not configured',
      batchInfo: `Awaiting farmer offers • ${input.deliveryCity}`,
      deliveredViaOtp: false,
      offers: [],
      smartMatches: getDemandMatches(input, listings),
    };

    const newReq: BuyerRequest = {
      id: `req-${Date.now()}`,
      crop: input.crop,
      quantityQtl: input.quantityQtl,
      buyerName: input.buyerName || 'FreshMart Retail',
      city: input.deliveryCity,
      pricePerQtl: input.pricePerQtl,
      pickupTiming: 'Pickup in 3 Days',
      deliveryDeadline: input.deliveryDeadline,
      status: 'open',
    };

    try {
      const savedDemand = await apiFetch<BuyerRequest>('/buyer-demands', {
        method: 'POST',
        body: JSON.stringify({
          crop: newReq.crop,
          quantity_qtl: newReq.quantityQtl,
          buyer_name: newReq.buyerName,
          city: newReq.city,
          price_per_qtl: newReq.pricePerQtl,
          pickup_timing: newReq.pickupTiming,
          delivery_deadline: newReq.deliveryDeadline,
        }),
      }, authToken);
      setOrders((prev) => [{ ...newOrder, id: savedDemand.id }, ...prev]);
      setBuyerRequests((prev) => [savedDemand, ...prev]);
      return true;
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not publish this demand to farmers.');
      return false;
    }
  }, [authToken, listings, showToast]);

  const updateOfferStatus = useCallback(
    async (orderId: string, offerId: string, status: 'approved' | 'rejected') => {
      if (authToken && orderId.startsWith('dmd-')) {
        try {
          await apiFetch(`/buyer-demands/${encodeURIComponent(orderId)}`, {
            method: 'PATCH',
            body: JSON.stringify({ status, farmer_id: offerId }),
          }, authToken);
        } catch (error) {
          showToast(error instanceof Error ? error.message : 'Could not save the offer decision.');
          return;
        }
      }
      setOrders((prev) =>
        prev.map((order) => {
          if (order.id !== orderId) return order;
          const updatedOffers = order.offers.map((offer) => {
            if (offer.id !== offerId) return offer;
            return { ...offer, status };
          });
          const nextAccepted = Math.min(order.demandQtl, updatedOffers
            .filter((offer) => offer.status === 'approved')
            .reduce((total, offer) => total + offer.quantityQtl, 0));
          const nextStatus = order.status === 'transit' || order.status === 'completed'
            ? order.status
            : nextAccepted >= order.demandQtl
              ? 'filled'
              : nextAccepted > 0
                ? 'partly'
                : 'pending';
          const nextStatusLabel =
            nextStatus === 'filled'
              ? 'Filled'
              : nextStatus === 'partly'
                ? 'Partly Filled'
              : nextStatus === 'pending'
                ? 'Pending'
                : order.statusLabel;

          return {
            ...order,
            acceptedQtl: nextAccepted,
            status: nextStatus,
            statusLabel: nextStatusLabel,
            offers: updatedOffers,
          };
        })
      );
    },
    [authToken, showToast]
  );

  const submitFarmerOfferToOrder = useCallback(
    (orderId: string, quantityQtl: number, pricePerQtl: number) => {
      setOrders((prev) =>
        prev.map((order) => {
          if (order.id !== orderId) return order;
          const newOffer = {
            id: `off-${Date.now()}`,
            farmerName: `${profile.fullName} (You)`,
            location: `${profile.district.split(',')[0]}, MP`,
            quantityQtl,
            pricePerQtl,
            status: 'submitted' as const,
          };
          return {
            ...order,
            offers: [...order.offers, newOffer],
          };
        })
      );
    },
    [profile.district, profile.fullName]
  );

  const requestSmartMatch = useCallback(async (orderId: string, matchId: string): Promise<void> => {
    const match = orders.find((order) => order.id === orderId)?.smartMatches.find((item) => item.id === matchId);
    if (!match?.farmerId || !authToken) {
      showToast('This sample match cannot receive a live offer request.');
      return;
    }
    try {
      await apiFetch(`/buyer-demands/${encodeURIComponent(orderId)}/match-requests`, {
        method: 'POST',
        body: JSON.stringify({ farmer_id: match.farmerId }),
      }, authToken);
      setOrders((previous) => previous.map((order) => order.id !== orderId ? order : {
        ...order,
        smartMatches: order.smartMatches.map((item) => item.id === matchId ? { ...item, requested: true } : item),
      }));
      showToast(`Offer request sent to ${match.farmerName}`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not send this offer request.');
    }
  }, [authToken, orders, showToast]);

  const dispatchBuyerDemand = useCallback(async (orderId: string): Promise<void> => {
    if (!authToken || !orderId.startsWith('dmd-')) {
      showToast('Dispatch is available for live buyer demands only.');
      return;
    }
    try {
      await apiFetch(`/buyer-demands/${encodeURIComponent(orderId)}/dispatch`, { method: 'POST' }, authToken);
      setOrders((previous) => previous.map((order) => order.id === orderId
        ? { ...order, status: 'transit', statusLabel: 'In Transit' }
        : order));
      showToast('Order marked as dispatched.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not dispatch this order.');
    }
  }, [authToken, showToast]);

  const requestBuyerDeliveryCode = useCallback(async (orderId: string): Promise<string | null> => {
    if (!authToken || !orderId.startsWith('dmd-')) {
      showToast('Delivery codes are available for live buyer demands only.');
      return null;
    }
    try {
      const response = await apiFetch<{ deliveryCode: string }>(
        `/buyer-demands/${encodeURIComponent(orderId)}/delivery-code`, { method: 'POST' }, authToken
      );
      return response.deliveryCode;
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not request a delivery code.');
      return null;
    }
  }, [authToken, showToast]);

  const confirmOrderDeliveryOtp = useCallback(async (orderId: string, code: string): Promise<boolean> => {
    if (!authToken || !orderId.startsWith('dmd-')) {
      showToast('Delivery codes are available for live buyer demands only.');
      return false;
    }
    try {
      await apiFetch(`/buyer-demands/${encodeURIComponent(orderId)}/confirm-delivery`, {
        method: 'POST', body: JSON.stringify({ code }),
      }, authToken);
      setOrders((previous) => previous.map((order) => order.id === orderId
        ? { ...order, status: 'completed', statusLabel: 'Completed', deliveredViaOtp: true, escrowStatus: 'Payment integration not configured' }
        : order));
      showToast('Delivery confirmed. Payment processing is not configured.');
      return true;
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not confirm delivery.');
      return false;
    }
  }, [authToken, showToast]);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setProfile((prev) => ({ ...prev, ...patch }));
  }, []);

  const revokeDevice = useCallback((deviceId: string) => {
    setProfile((prev) => ({
      ...prev,
      devices: prev.devices.filter((d) => d.id !== deviceId),
    }));
  }, []);

  const farmerListings = listings.filter((l) => l.isOwnedByCurrentFarmer);

  return (
    <FarmConnectContext.Provider
      value={{
        route,
        queryParams,
        navigate,
        language,
        isHindi: language === 'hi',
        setLanguage,
        toggleLanguage,
        currentRole,
        setCurrentRole,
        authenticate,
        signOut,
        isAuthenticated: Boolean(authToken),
        isAccountHydrated: apiHydrated,
        listings,
        farmerListings,
        addCropListing,
        updateListingPrice,
        buyerRequests,
        submitBuyerDemandOffer,
        buyerListingOffers,
        submitBuyerListingOffer,
        updateBuyerListingOfferStatus,
        respondToBuyerRequest,
        orders,
        postDemandOrder,
        updateOfferStatus,
        submitFarmerOfferToOrder,
        requestSmartMatch,
        dispatchBuyerDemand,
        requestBuyerDeliveryCode,
        confirmOrderDeliveryOtp,
        profile,
        updateProfile,
        revokeDevice,
        transactions,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </FarmConnectContext.Provider>
  );
};

export function useFarmConnect(): FarmConnectContextValue {
  const ctx = useContext(FarmConnectContext);
  if (!ctx) {
    throw new Error('useFarmConnect must be used inside FarmConnectProvider');
  }
  return ctx;
}
