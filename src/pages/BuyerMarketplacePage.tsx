import React, { useEffect, useMemo, useState } from 'react';
import { MaterialIcon } from '../components/MaterialIcon';
import { SafeImage } from '../components/SafeImage';
import { useFarmConnect } from '../context/FarmConnectContext';
import { APPROVED_CROPS } from '../data/mockData';
import { CropListing, CropName } from '../types/farmconnect';

function deliveryDateFromToday(days = 7): string {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export const BuyerMarketplacePage: React.FC = () => {
  const {
    navigate, isHindi, toggleLanguage, listings, postDemandOrder, submitBuyerListingOffer,
    profile, updateProfile, isAuthenticated, currentRole, isAccountHydrated, showToast,
    orders, requestBuyerDeliveryCode,
  } =
    useFarmConnect();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterCrop, setFilterCrop] = useState('');
  const [filterLocation, setFilterLocation] = useState('');
  const [filterGrade, setFilterGrade] = useState('');
  const [filterQty, setFilterQty] = useState('0');
  const [filterPrice, setFilterPrice] = useState('');

  const [detailsItem, setDetailsItem] = useState<CropListing | null>(null);
  const [offerItem, setOfferItem] = useState<CropListing | null>(null);
  const [offerQty, setOfferQty] = useState('25');
  const [offerPrice, setOfferPrice] = useState('2500');

  const [demandModalOpen, setDemandModalOpen] = useState(false);
  const [demandCrop, setDemandCrop] = useState<CropName>('Red Nashik Onion');
  const [demandQty, setDemandQty] = useState('100');
  const [demandPrice, setDemandPrice] = useState('2550');
  const [demandCity, setDemandCity] = useState('Pune, MH');
  const [demandDeadline, setDemandDeadline] = useState(() => deliveryDateFromToday());
  const [buyerLocation, setBuyerLocation] = useState(profile.deliveryLocations);
  const [buyerPincode, setBuyerPincode] = useState(profile.pincode);
  const [locationDialogOpen, setLocationDialogOpen] = useState(false);
  const [deliveryCodes, setDeliveryCodes] = useState<Record<string, string>>({});
  const [requestingCodeFor, setRequestingCodeFor] = useState<string | null>(null);

  const handleRequestDeliveryCode = async (orderId: string) => {
    setRequestingCodeFor(orderId);
    const code = await requestBuyerDeliveryCode(orderId);
    if (code) setDeliveryCodes((current) => ({ ...current, [orderId]: code }));
    setRequestingCodeFor(null);
  };

  useEffect(() => {
    setBuyerLocation(profile.deliveryLocations);
    setBuyerPincode(profile.pincode);
    if (isAuthenticated && isAccountHydrated && currentRole === 'buyer' && !profile.pincode) {
      setLocationDialogOpen(true);
    }
  }, [profile.deliveryLocations, profile.pincode, isAuthenticated, isAccountHydrated, currentRole]);

  const availableLocations = useMemo(() => {
    const locs = Array.from(new Set(listings.map((l) => l.location)));
    return locs;
  }, [listings]);

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const minQ = Number(filterQty) || 0;
    return listings.filter((item) => {
      const matchSearch =
        !q ||
        item.crop.toLowerCase().includes(q) ||
        item.farmerName.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q);
      const matchCrop = !filterCrop || item.crop === filterCrop;
      const matchLoc = !filterLocation || item.location === filterLocation;
      const matchGrade = !filterGrade || item.grade === filterGrade;
      const matchQty = item.quantityQtl >= minQ;
      let matchPrice = true;
      if (filterPrice === 'under2500') matchPrice = item.pricePerQtl < 2500;
      else if (filterPrice === '2500to4000')
        matchPrice = item.pricePerQtl >= 2500 && item.pricePerQtl <= 4000;
      else if (filterPrice === 'above4000') matchPrice = item.pricePerQtl > 4000;

      return matchSearch && matchCrop && matchLoc && matchGrade && matchQty && matchPrice;
    });
  }, [listings, searchQuery, filterCrop, filterLocation, filterGrade, filterQty, filterPrice,
    buyerLocation]);

  const hasFilters = Boolean(
    searchQuery || filterCrop || filterLocation || filterGrade || Number(filterQty) > 0 || filterPrice
  );

  const handleBuyerLocationSave = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!buyerLocation.trim() || !/^\d{6}$/.test(buyerPincode.trim())) {
      showToast('Enter your city or delivery area and a valid 6-digit PIN code.');
      return;
    }
    updateProfile({ deliveryLocations: buyerLocation.trim(), pincode: buyerPincode.trim() });
    setLocationDialogOpen(false);
    showToast(`Marketplace location set to ${buyerLocation.trim()}`);
  };

  const resetAll = () => {
    setSearchQuery('');
    setFilterCrop('');
    setFilterLocation('');
    setFilterGrade('');
    setFilterQty('0');
    setFilterPrice('');
  };

  const openOfferModal = (item: CropListing) => {
    setOfferItem(item);
    setOfferPrice(String(item.pricePerQtl));
    setOfferQty(String(Math.min(25, item.quantityQtl)));
  };

  const handleOfferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerItem) return;
    const quantity = Number(offerQty);
    const price = Number(offerPrice);
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > offerItem.quantityQtl) {
      showToast(`Enter a quantity between 1 and ${offerItem.quantityQtl} qtl`);
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      showToast('Enter a valid offer price');
      return;
    }
    submitBuyerListingOffer(offerItem, quantity, price);
    const formattedPrice = price.toLocaleString('en-IN');
    showToast(`Offer sent: ${offerQty} qtl ${offerItem.crop} @ ₹${formattedPrice}/qtl`);
    setOfferItem(null);
  };

  const handleDemandSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Math.max(5, Number(demandQty) || 5);
    const price = Math.max(100, Number(demandPrice) || 100);
    const published = await postDemandOrder({
      crop: demandCrop,
      quantityQtl: qty,
      pricePerQtl: price,
      deliveryCity: demandCity.trim() || 'Pune, MH',
      deliveryDeadline: demandDeadline,
    });
    if (!published) return;
    setDemandModalOpen(false);
    showToast(
      `Demand posted: ${qty} qtl ${demandCrop} @ ₹${price.toLocaleString('en-IN')}/qtl (${demandCity})`
    );
  };

  const handleLangToggle = () => {
    const nextHindi = !isHindi;
    toggleLanguage();
    showToast(nextHindi ? 'भाषा हिन्दी में बदली गई' : 'Language switched to English');
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-background text-light-on-background">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-light-surface-container-lowest border-b border-light-outline-variant/60">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex items-center gap-2.5 cursor-pointer"
            >
              <span className="w-9 h-9 rounded-md bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                <MaterialIcon name="eco" className="text-[22px]" />
              </span>
              <div className="text-left">
                <span className="font-headline text-title-lg text-light-on-surface block leading-tight">
                  FarmConnect
                </span>
                <span className="text-label-sm text-light-primary hidden sm:block">
                  Buyer Marketplace
                </span>
              </div>
            </button>
          </div>

          <nav aria-label="Buyer navigation" className="hidden md:flex items-center gap-6">
            <button
              type="button"
              onClick={() => navigate('/marketplace')}
              className="text-label-lg text-light-primary font-semibold whitespace-nowrap cursor-pointer"
            >
              Buyer Marketplace
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleLangToggle}
              aria-label="Switch language"
              className="hidden sm:inline-flex min-h-[48px] px-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-low text-label-md text-light-on-surface hover:bg-light-secondary-container items-center gap-1.5 cursor-pointer transition-colors duration-state-change whitespace-nowrap"
            >
              <MaterialIcon name="translate" className="text-[18px] text-light-primary" />
              <span>{isHindi ? 'English' : 'हिन्दी'}</span>
            </button>

            <button
              type="button"
              onClick={() => setDemandModalOpen(true)}
              className="min-h-[48px] px-4 sm:px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-forest-green/90 transition-colors inline-flex items-center gap-2 shrink-0 cursor-pointer whitespace-nowrap"
            >
              <MaterialIcon name="post_add" className="text-[20px]" />
              <span className="text-label-lg">{isHindi ? 'थोक ऑर्डर डालें' : 'Post Demand'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="marketplace"
        className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-6 pb-24 md:pb-12 flex flex-col gap-6"
      >
        {isAuthenticated && currentRole === 'buyer' && profile.pincode && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-light-outline-variant/60 bg-light-surface-container-lowest px-4 py-3">
            <p className="text-body-md text-light-on-surface">
              <span className="font-semibold">Delivering to:</span> {profile.deliveryLocations} · {profile.pincode}
            </p>
            <button type="button" onClick={() => setLocationDialogOpen(true)} className="min-h-[44px] px-3 rounded-md border border-light-primary text-light-primary text-label-md font-semibold">
              Change location
            </button>
          </div>
        )}

        {isAuthenticated && currentRole === 'buyer' && (
          <section aria-labelledby="buyer-orders-title" className="rounded-lg border border-light-outline-variant/60 bg-light-surface-container-lowest p-4 md:p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 id="buyer-orders-title" className="font-headline text-title-lg text-light-on-surface">My buyer demands</h2>
                <p className="text-body-sm text-light-on-surface-variant">Track farmer offers and delivery for your posted demands.</p>
              </div>
              <span className="text-label-md text-light-on-surface-variant">{orders.length} total</span>
            </div>
            {orders.length === 0 ? (
              <p className="rounded-md bg-light-surface-container-low p-4 text-body-md text-light-on-surface-variant">You have not posted a demand yet.</p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {orders.map((order) => (
                  <article key={order.id} className="rounded-md border border-light-outline-variant/60 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-title-md font-semibold text-light-on-surface">{order.crop}</h3>
                        <p className="mt-1 text-body-sm text-light-on-surface-variant">{order.demandQtl} qtl requested · {order.deliveryCity}</p>
                        {order.etaLabel && <p className="mt-1 text-body-sm text-light-on-surface-variant">{order.etaLabel}</p>}
                      </div>
                      <span className="rounded-full bg-light-secondary-container px-2.5 py-1 text-label-sm font-semibold text-light-primary">{order.statusLabel}</span>
                    </div>
                    {order.status === 'transit' && (
                      <div className="mt-3 border-t border-light-outline-variant/50 pt-3">
                        <button type="button" disabled={requestingCodeFor === order.id} onClick={() => void handleRequestDeliveryCode(order.id)} className="min-h-[44px] rounded-md bg-light-primary px-4 text-label-md font-semibold text-light-on-primary disabled:opacity-60">
                          {requestingCodeFor === order.id ? 'Requesting…' : 'Get delivery code'}
                        </button>
                        {deliveryCodes[order.id] && <p className="mt-2 text-body-md font-semibold text-light-on-surface">Development delivery code: <span className="font-mono tracking-widest">{deliveryCodes[order.id]}</span><span className="block text-body-sm font-normal text-light-on-surface-variant">Share this code with the administrator when the order arrives. It expires in 15 minutes.</span></p>}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Clean Search Hero Strip */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-md text-light-on-surface">
              {isHindi
                ? 'खेत से सीधे ताज़ा फसल खरीदें'
                : 'Source Fresh Harvest Direct from Farms'}
            </h1>
            <span className="text-label-md text-light-primary font-semibold shrink-0 tabular-nums">
              Showing {filteredListings.length}{' '}
              {filteredListings.length === 1 ? 'farm lot' : 'farm lots'}
            </span>
          </div>

          <label className="block">
            <span className="sr-only">Search agricultural products, farmers, or locations</span>
            <div className="relative flex items-center">
              <MaterialIcon
                name="search"
                className="absolute left-4 text-light-on-surface-variant text-[22px]"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Desi Potato (Jyoti), Basmati Rice (1121), Maize (Corn), or location..."
                className="min-h-[52px] w-full rounded-full border border-light-outline-variant bg-light-surface-container-low pl-12 pr-4 py-3 text-body-lg text-light-on-surface placeholder:text-light-outline focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </div>
          </label>
        </section>

        {/* Filters Bar */}
        <section
          aria-label="Marketplace filters"
          className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-4"
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-label-sm text-light-on-surface-variant">Crop</span>
              <select
                value={filterCrop}
                onChange={(e) => setFilterCrop(e.target.value)}
                className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                <option value="">All Crops</option>
                {APPROVED_CROPS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-label-sm text-light-on-surface-variant">Location</span>
              <select
                value={filterLocation}
                onChange={(e) => setFilterLocation(e.target.value)}
                className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                <option value="">All Locations</option>
                {availableLocations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-label-sm text-light-on-surface-variant">Grade</span>
              <select
                value={filterGrade}
                onChange={(e) => setFilterGrade(e.target.value)}
                className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                <option value="">All Grades</option>
                <option value="Grade A+">Grade A+</option>
                <option value="Grade A">Grade A</option>
                <option value="Grade B">Grade B</option>
                <option value="Grade C">Grade C</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-label-sm text-light-on-surface-variant">Min Quantity</span>
              <select
                value={filterQty}
                onChange={(e) => setFilterQty(e.target.value)}
                className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                <option value="0">Any Quantity</option>
                <option value="50">50+ Quintals</option>
                <option value="100">100+ Quintals</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 col-span-2 sm:col-span-1">
              <span className="text-label-sm text-light-on-surface-variant">
                Price Range (/ qtl)
              </span>
              <select
                value={filterPrice}
                onChange={(e) => setFilterPrice(e.target.value)}
                className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                <option value="">All Prices</option>
                <option value="under2500">Under ₹2,500</option>
                <option value="2500to4000">₹2,500 – ₹4,000</option>
                <option value="above4000">Above ₹4,000</option>
              </select>
            </label>
          </div>
        </section>

        {/* Marketplace Grid */}
        <section aria-label="Available farm produce">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-headline text-title-lg md:text-headline-md text-light-on-surface">
                {isHindi ? 'उपलब्ध कृषि उपज' : 'Available Farm Produce'}
              </h2>
              <p className="text-body-md text-light-on-surface-variant">
                Browse farmer listings and compare prices with available mandi benchmarks.
              </p>
            </div>
            {hasFilters && (
              <button
                type="button"
                onClick={resetAll}
                className="min-h-[44px] px-4 rounded-md border border-light-primary text-light-primary hover:bg-light-secondary-container text-label-md font-semibold cursor-pointer whitespace-nowrap"
              >
                Reset Filters
              </button>
            )}
          </div>

          {filteredListings.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
              {filteredListings.map((item) => (
                <article
                  key={item.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg overflow-hidden shadow-[0_2px_8px_rgba(32,40,32,0.05)] flex flex-col h-full"
                >
                  <div className="relative h-48 bg-light-surface-container">
                    <SafeImage
                      src={item.imageUrl}
                      alt={item.crop}
                      className="w-full h-full object-cover"
                      fallbackLabel={item.crop}
                    />
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-light-surface-container-lowest text-light-primary text-label-sm font-semibold">
                      {item.grade}
                    </span>
                    {item.tagText ? (
                      <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-light-tertiary-container text-light-on-tertiary-container text-label-sm">
                        {item.tagText}
                      </span>
                    ) : (
                      <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container text-label-sm inline-flex items-center gap-1">
                        <MaterialIcon name="verified" className="text-[14px]" />
                        {item.ratingText}
                      </span>
                    )}
                  </div>
                  <header className="p-4 pb-2 flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-headline text-title-lg text-light-on-surface">
                        {item.crop}
                      </h3>
                      <p className="text-body-md text-light-on-surface-variant">
                        {item.farmerName} • {item.location}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-headline text-title-lg text-light-primary tabular-nums">
                        ₹{item.pricePerQtl.toLocaleString('en-IN')}
                      </span>
                      <p className="text-label-sm text-light-on-surface-variant">per quintal</p>
                    </div>
                  </header>
                  <div className="px-4 py-2 flex items-center justify-between text-label-md border-t border-light-surface-container-high mt-auto">
                    <span className="text-light-on-surface tabular-nums">
                      {item.quantityQtl} Quintals available
                    </span>
                    <span className="text-light-secondary font-semibold tabular-nums">
                      Mandi: ₹{item.mandiPricePerQtl.toLocaleString('en-IN')}/qtl
                    </span>
                  </div>
                  <footer className="p-4 pt-2 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setDetailsItem(item)}
                      className="min-h-[48px] px-3 rounded-md border border-light-primary text-light-primary hover:bg-light-secondary-container text-label-md font-semibold cursor-pointer whitespace-nowrap"
                    >
                      View Details
                    </button>
                    <button
                      type="button"
                      onClick={() => openOfferModal(item)}
                      className="min-h-[48px] px-3 rounded-md bg-light-primary text-light-on-primary hover:bg-forest-green/90 text-label-md font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Make Offer
                    </button>
                  </footer>
                </article>
              ))}
            </div>
          ) : (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-8 text-center">
              <MaterialIcon name="search_off" className="text-[40px] text-light-outline mb-2" />
              <h3 className="font-headline text-title-lg text-light-on-surface">
                No matching farm lots found
              </h3>
              <p className="text-body-md text-light-on-surface-variant mt-1 mb-4">
                {isAuthenticated && currentRole === 'buyer' && profile.pincode
                ? `No farm lots match your selected filters yet. Browse all locations or clear the filters to see more crops.`
                  : 'Try clearing one of your filters or searching another crop.'}
              </p>
              <button
                type="button"
                onClick={resetAll}
                className="min-h-[48px] px-5 rounded-md bg-light-primary text-light-on-primary text-label-lg font-semibold cursor-pointer"
              >
                Show All {listings.length} Crops
              </button>
            </div>
          )}
        </section>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile buyer navigation"
        className="hidden"
      >
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => navigate('/marketplace')}
            className="min-h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-md bg-light-secondary-container/70 text-light-primary cursor-pointer"
          >
            <MaterialIcon name="storefront" className="text-[22px]" />
            <span className="text-label-sm">Buyer Marketplace</span>
          </button>
          <button
            type="button"
            onClick={() => setDemandModalOpen(true)}
            className="min-h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-md bg-light-primary text-light-on-primary cursor-pointer"
          >
            <MaterialIcon name="post_add" className="text-[22px]" />
            <span className="text-label-sm">Post Demand</span>
          </button>
        </div>
      </nav>

      {/* Post Bulk Demand Modal */}
      {locationDialogOpen && isAuthenticated && currentRole === 'buyer' && (
        <div className="fixed inset-0 z-[60] bg-black/50 p-4 flex items-center justify-center" role="presentation">
          <form onSubmit={handleBuyerLocationSave} className="w-full max-w-md rounded-xl bg-light-surface-container-lowest p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="buyer-location-title">
            <div className="flex items-start gap-3 mb-5">
              <span className="w-11 h-11 rounded-full bg-light-secondary-container text-light-primary flex items-center justify-center shrink-0"><MaterialIcon name="location_on" className="text-[23px]" /></span>
              <div>
                <h2 id="buyer-location-title" className="font-headline text-headline-sm text-light-on-surface">Where should we find your farm products?</h2>
                <p className="mt-1 text-body-sm text-light-on-surface-variant">Save your delivery area. You can browse crops from every farm location in the marketplace.</p>
              </div>
            </div>
            <label className="block text-label-md text-light-on-surface">City or delivery area
              <input autoFocus required maxLength={180} value={buyerLocation} onChange={(event) => setBuyerLocation(event.target.value)} placeholder="Pune, Maharashtra" className="mt-1 w-full min-h-[48px] rounded-md border border-light-outline-variant px-3" />
            </label>
            <label className="mt-4 block text-label-md text-light-on-surface">6-digit PIN code
              <input required inputMode="numeric" maxLength={6} value={buyerPincode} onChange={(event) => setBuyerPincode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="411001" className="mt-1 w-full min-h-[48px] rounded-md border border-light-outline-variant px-3" />
            </label>
            <button type="submit" className="mt-5 w-full min-h-[50px] rounded-md bg-light-primary text-light-on-primary font-semibold">Save delivery location</button>
          </form>
        </div>
      )}

      {demandModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-dark-charcoal/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="demand-modal-title"
        >
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg w-full max-w-md p-6 shadow-xl flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2
                id="demand-modal-title"
                className="font-headline text-headline-md text-light-on-surface"
              >
                Post Bulk Demand
              </h2>
              <button
                type="button"
                onClick={() => setDemandModalOpen(false)}
                aria-label="Close modal"
                className="w-11 h-11 rounded-md border border-light-outline-variant flex items-center justify-center text-light-on-surface cursor-pointer"
              >
                <MaterialIcon name="close" className="text-[22px]" />
              </button>
            </div>
            <form onSubmit={handleDemandSubmit} className="flex flex-col gap-3.5">
              <label className="flex flex-col gap-1">
                <span className="text-label-md text-light-on-surface">Crop</span>
                <select
                  value={demandCrop}
                  onChange={(e) => setDemandCrop(e.target.value as CropName)}
                  className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 text-body-md text-light-on-surface"
                >
                  {APPROVED_CROPS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-label-md text-light-on-surface">Quantity (qtl)</span>
                  <input
                    type="number"
                    min={5}
                    value={demandQty}
                    onChange={(e) => setDemandQty(e.target.value)}
                    required
                    className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 font-mono text-body-lg text-light-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-label-md text-light-on-surface">Target Price (₹/qtl)</span>
                  <input
                    type="number"
                    min={100}
                    value={demandPrice}
                    onChange={(e) => setDemandPrice(e.target.value)}
                    required
                    className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 font-mono text-body-lg text-light-on-surface"
                  />
                </label>
              </div>
              <label className="flex flex-col gap-1">
                <span className="text-label-md text-light-on-surface">Delivery City</span>
                <input
                  type="text"
                  value={demandCity}
                  onChange={(e) => setDemandCity(e.target.value)}
                  required
                  className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 text-body-md text-light-on-surface"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label-md text-light-on-surface">Delivery deadline</span>
                <input
                  type="date"
                  min={deliveryDateFromToday(0)}
                  value={demandDeadline}
                  onChange={(event) => setDemandDeadline(event.target.value)}
                  required
                  className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 text-body-md text-light-on-surface"
                />
              </label>
              <button
                type="submit"
                className="min-h-[52px] w-full rounded-md bg-light-primary text-light-on-primary hover:bg-forest-green/90 text-label-lg font-semibold cursor-pointer"
              >
                Submit Demand Order
              </button>
            </form>
          </div>
        </div>
      )}

      {/* View Details Modal */}
      {detailsItem && (
        <div
          className="fixed inset-0 z-50 bg-dark-charcoal/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="details-title"
        >
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg w-full max-w-md p-6 shadow-xl flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 id="details-title" className="font-headline text-headline-md text-light-on-surface">
                Crop Lot Details
              </h2>
              <button
                type="button"
                onClick={() => setDetailsItem(null)}
                aria-label="Close modal"
                className="w-11 h-11 rounded-md border border-light-outline-variant flex items-center justify-center text-light-on-surface cursor-pointer"
              >
                <MaterialIcon name="close" className="text-[22px]" />
              </button>
            </div>
            <div className="flex flex-col gap-2 text-body-md">
              <p className="font-headline text-title-lg text-light-on-surface">
                {detailsItem.crop} ({detailsItem.grade})
              </p>
              <p className="text-light-on-surface-variant">
                {detailsItem.farmerName} • {detailsItem.location}
              </p>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="p-3 rounded-md bg-light-surface-container-low">
                  <span className="text-label-sm text-light-on-surface-variant block">
                    Asking Price
                  </span>
                  <span className="font-headline text-title-lg text-light-primary tabular-nums">
                    ₹{detailsItem.pricePerQtl.toLocaleString('en-IN')} / qtl
                  </span>
                </div>
                <div className="p-3 rounded-md bg-light-surface-container-low">
                  <span className="text-label-sm text-light-on-surface-variant block">
                    Available Stock
                  </span>
                  <span className="font-headline text-title-lg text-light-on-surface tabular-nums">
                    {detailsItem.quantityQtl} Quintals
                  </span>
                </div>
              </div>
              <p className="text-label-md text-light-secondary font-semibold pt-1">
                Mandi: ₹{detailsItem.mandiPricePerQtl.toLocaleString('en-IN')}/qtl
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const target = detailsItem;
                setDetailsItem(null);
                openOfferModal(target);
              }}
              className="min-h-[52px] w-full rounded-md bg-light-primary text-light-on-primary hover:bg-forest-green/90 text-label-lg font-semibold cursor-pointer"
            >
              Make Offer on This Lot
            </button>
          </div>
        </div>
      )}

      {/* Make Offer Modal */}
      {offerItem && (
        <div
          className="fixed inset-0 z-50 bg-dark-charcoal/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="offer-title"
        >
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg w-full max-w-md p-6 shadow-xl flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 id="offer-title" className="font-headline text-headline-md text-light-on-surface">
                Make Direct Offer
              </h2>
              <button
                type="button"
                onClick={() => setOfferItem(null)}
                aria-label="Close modal"
                className="w-11 h-11 rounded-md border border-light-outline-variant flex items-center justify-center text-light-on-surface cursor-pointer"
              >
                <MaterialIcon name="close" className="text-[22px]" />
              </button>
            </div>
            <p className="text-body-lg text-light-on-surface font-semibold">
              {offerItem.crop} — {offerItem.farmerName} • {offerItem.location}
            </p>
            <form onSubmit={handleOfferSubmit} className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-md text-light-on-surface">Quantity (qtl)</span>
                  <input
                    type="number"
                    min={1}
                    value={offerQty}
                    onChange={(e) => setOfferQty(e.target.value)}
                    required
                    className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 font-mono text-body-lg text-light-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-md text-light-on-surface">Your Price (₹ / qtl)</span>
                  <input
                    type="number"
                    min={100}
                    value={offerPrice}
                    onChange={(e) => setOfferPrice(e.target.value)}
                    required
                    className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 font-mono text-body-lg text-light-on-surface"
                  />
                </label>
              </div>
              <button
                type="submit"
                className="min-h-[52px] w-full rounded-md bg-light-primary text-light-on-primary hover:bg-forest-green/90 text-label-lg font-semibold cursor-pointer"
              >
                Send Offer to Farmer
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
