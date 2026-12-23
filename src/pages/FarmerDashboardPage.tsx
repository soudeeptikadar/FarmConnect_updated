import React, { useEffect, useState } from 'react';
import { MaterialIcon } from '../components/MaterialIcon';
import { SafeImage } from '../components/SafeImage';
import { useFarmConnect } from '../context/FarmConnectContext';
import { BuyerRequest, CropListing } from '../types/farmconnect';

export const FarmerDashboardPage: React.FC = () => {
  const {
    navigate,
    isHindi,
    toggleLanguage,
    isAuthenticated,
    currentRole,
    isAccountHydrated,
    profile,
    updateProfile,
    farmerListings,
    updateListingPrice,
    buyerRequests,
    buyerListingOffers,
    updateBuyerListingOfferStatus,
    respondToBuyerRequest,
    submitBuyerDemandOffer,
    showToast,
  } = useFarmConnect();


  const [editingListing, setEditingListing] = useState<CropListing | null>(null);
  const [editPriceVal, setEditPriceVal] = useState<number>(2150);
  const [offerRequest, setOfferRequest] = useState<BuyerRequest | null>(null);
  const [offerQuantity, setOfferQuantity] = useState('');
  const [offerPrice, setOfferPrice] = useState('');
  const [offerDate, setOfferDate] = useState('');
  const [offerLocation, setOfferLocation] = useState('');
  const [offerNotes, setOfferNotes] = useState('');
  const [farmerLocation, setFarmerLocation] = useState(profile.farmLocation || profile.district);
  const [farmerPincode, setFarmerPincode] = useState(profile.pincode);
  const [locationDialogOpen, setLocationDialogOpen] = useState(false);

  useEffect(() => {
    setFarmerLocation(profile.farmLocation || profile.district);
    setFarmerPincode(profile.pincode);
    if (isAuthenticated && isAccountHydrated && currentRole === 'farmer' && !profile.pincode) {
      setLocationDialogOpen(true);
    }
  }, [profile.farmLocation, profile.district, profile.pincode, isAuthenticated, isAccountHydrated, currentRole]);

  const farmerListingIds = new Set(farmerListings.map((listing) => listing.id));
  const incomingOffers = buyerListingOffers.filter((offer) => farmerListingIds.has(offer.listingId));
  const openRequestsCount = buyerRequests.filter((r) => r.status === 'open').length +
    incomingOffers.filter((offer) => offer.status === 'pending').length;

  const handleLangToggle = () => {
    const nextHindi = !isHindi;
    toggleLanguage();
    showToast(nextHindi ? 'भाषा हिन्दी में बदली गई' : 'Language switched to English');
  };

  const handleFarmerLocationSave = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!farmerLocation.trim() || !/^\d{6}$/.test(farmerPincode.trim())) {
      showToast('Enter your village or district and a valid 6-digit PIN code.');
      return;
    }
    const village = farmerLocation.split(',')[0].trim();
    updateProfile({
      farmLocation: farmerLocation.trim(),
      district: farmerLocation.trim(),
      village,
      pincode: farmerPincode.trim(),
    });
    setLocationDialogOpen(false);
    showToast('Farm location saved to your profile.');
  };

  const openEditPriceModal = (item: CropListing) => {
    setEditingListing(item);
    setEditPriceVal(item.pricePerQtl);
  };

  const handleSavePrice = () => {
    if (!editingListing) return;
    const val = Math.max(100, Number(editPriceVal) || 100);
    updateListingPrice(editingListing.id, val);
    setEditingListing(null);
    showToast(`Price updated to ₹${val.toLocaleString('en-IN')} / qtl`);
  };

  const openDemandOffer = (request: BuyerRequest) => {
    setOfferRequest(request);
    setOfferQuantity(String(request.quantityQtl));
    setOfferPrice(String(request.pricePerQtl));
    setOfferDate('');
    setOfferLocation([profile.village, profile.district].filter(Boolean).join(', '));
    setOfferNotes('');
  };

  const handleDemandOfferSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!offerRequest) return;
    const quantityQtl = Number(offerQuantity);
    const pricePerQtl = Number(offerPrice);
    if (!Number.isFinite(quantityQtl) || quantityQtl <= 0 || quantityQtl > offerRequest.quantityQtl) {
      showToast(`Enter a quantity from 0.1 to ${offerRequest.quantityQtl} qtl`);
      return;
    }
    if (!Number.isFinite(pricePerQtl) || pricePerQtl <= 0 || !offerDate || !offerLocation.trim()) {
      showToast('Add your price, available date, and pickup location.');
      return;
    }
    const sent = await submitBuyerDemandOffer(offerRequest.id, {
      quantityQtl, pricePerQtl, availableDate: offerDate,
      location: offerLocation.trim(), notes: offerNotes.trim(),
    });
    if (sent) {
      setOfferRequest(null);
      showToast(`Offer sent: ${quantityQtl} qtl of ${offerRequest.crop}`);
    }
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-light-background text-light-on-background pb-24 lg:pb-12">
      {/* Consistent FarmConnect Top Header */}
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant/60">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer"
          >
            <span className="w-9 h-9 rounded-md bg-light-primary text-light-on-primary flex items-center justify-center">
              <MaterialIcon name="eco" className="text-[22px]" />
            </span>
            <div className="text-left">
              <span className="font-headline text-title-lg text-light-on-surface block leading-tight">
                FarmConnect
              </span>
              <span className="text-label-sm text-light-primary">Farmer Dashboard</span>
            </div>
          </button>

          <nav aria-label="Farmer navigation" className="hidden md:flex items-center gap-6 text-label-lg">
            <button
              type="button"
              onClick={() => navigate('/farmer')}
              className="text-light-primary font-semibold whitespace-nowrap cursor-pointer"
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => navigate('/create', { tab: 'farmer' })}
              className="text-light-on-surface-variant hover:text-light-primary whitespace-nowrap cursor-pointer"
            >
              Create Listing
            </button>
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="text-light-on-surface-variant hover:text-light-primary whitespace-nowrap cursor-pointer"
            >
              Profile
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleLangToggle}
              aria-label="Switch language between English and Hindi"
              className="min-h-[48px] px-3.5 rounded-md border border-light-outline-variant hover:bg-light-surface-container-low text-label-md font-semibold text-light-on-surface inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <MaterialIcon name="translate" className="text-[18px]" />
              <span>{isHindi ? 'English' : 'हिन्दी'}</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/create', { tab: 'farmer' })}
              className="hidden sm:inline-flex min-h-[48px] px-5 rounded-md bg-light-primary text-light-on-primary hover:bg-forest-green/90 text-label-lg font-semibold items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <MaterialIcon name="add_circle" className="text-[20px]" />
              <span>{isHindi ? 'फसल जोड़ें' : 'Add Crop'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Minimalist Workspace */}
      <main id="dashboard" className="max-w-6xl mx-auto px-4 md:px-6 pt-6 flex flex-col gap-6">
        {/* Farmer Greeting Strip */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-5 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <SafeImage
              src={profile.avatarUrl}
              alt={`Farmer ${profile.fullName}`}
              className="w-16 h-16 rounded-full object-cover border-2 border-light-primary shrink-0"
              fallbackIcon="person"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-headline text-headline-lg-mobile md:text-headline-md text-light-on-surface">
                  {isHindi ? `नमस्ते, ${profile.fullName}` : `Namaste, ${profile.fullName}`}
                </h1>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-surface-container-low text-light-on-surface-variant text-label-sm font-semibold">
                  Farmer account
                </span>
              </div>
              <p className="text-body-md text-light-on-surface-variant mt-0.5">
                {profile.village} Village, {profile.district.split(',')[0]} • Direct Mandi Trading
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="min-h-[48px] px-4 rounded-md border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low text-label-md font-semibold inline-flex items-center justify-center gap-2 self-start sm:self-auto shrink-0 cursor-pointer whitespace-nowrap"
          >
            <MaterialIcon name="person" className="text-[18px]" />
            <span>My Account</span>
          </button>
        </section>

        {/* 3 Essential Daily Numbers */}
        <section aria-label="Farm summary" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-5 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex items-center justify-between gap-4">
            <div>
              <p className="text-label-md text-light-on-surface-variant">
                {isHindi ? 'कुल कमाई' : 'Total Earnings'}
              </p>
              <p className="font-headline text-headline-lg-mobile md:text-headline-md text-light-on-surface tabular-nums mt-1">
                ₹1,48,500
              </p>
            </div>
            <span className="w-12 h-12 rounded-lg bg-light-secondary-container text-light-primary flex items-center justify-center shrink-0">
              <MaterialIcon name="currency_rupee" className="text-[26px]" />
            </span>
          </div>

          <button
            type="button"
            onClick={() => scrollToSection('my-crops')}
            className="text-left bg-light-surface-container-lowest border border-light-outline-variant/60 hover:border-light-primary rounded-xl p-5 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex items-center justify-between gap-4 transition-colors cursor-pointer"
          >
            <div>
              <p className="text-label-md text-light-on-surface-variant">
                {isHindi ? 'मेरी फसलें' : 'My Live Crops'}
              </p>
              <p className="font-headline text-headline-lg-mobile md:text-headline-md text-light-on-surface tabular-nums mt-1">
                {farmerListings.length} Crops
              </p>
            </div>
            <span className="w-12 h-12 rounded-lg bg-light-secondary-container text-light-primary flex items-center justify-center shrink-0">
              <MaterialIcon name="inventory_2" className="text-[26px]" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => scrollToSection('buyer-offers')}
            className="text-left bg-light-surface-container-lowest border border-light-outline-variant/60 hover:border-light-primary rounded-xl p-5 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex items-center justify-between gap-4 transition-colors cursor-pointer"
          >
            <div>
              <p className="text-label-md text-light-on-surface-variant">
                {isHindi ? 'खरीदार की प्रतीक्षा' : 'Waiting Room'}
              </p>
              <p className="font-headline text-headline-lg-mobile md:text-headline-md text-light-on-surface tabular-nums mt-1">
                {openRequestsCount} Waiting
              </p>
            </div>
            <span className="w-12 h-12 rounded-lg bg-light-tertiary-container text-light-on-tertiary-container flex items-center justify-center shrink-0">
              <MaterialIcon name="storefront" className="text-[26px]" />
            </span>
          </button>
        </section>

        {/* Two Core Daily Task Columns */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: My Crops for Sale */}
          <section id="my-crops" className="lg:col-span-7 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-headline text-title-lg md:text-headline-md text-light-on-surface">
                {isHindi ? 'बिक्री के लिए मेरी फसलें' : 'My Crops for Sale'}
              </h2>
              <button
                type="button"
                onClick={() => navigate('/create', { tab: 'farmer' })}
                className="min-h-[48px] px-4 rounded-md bg-light-secondary-container text-light-on-secondary-container hover:bg-light-primary hover:text-light-on-primary text-label-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                <MaterialIcon name="add" className="text-[20px]" />
                <span>{isHindi ? 'नई फसल' : 'Add New'}</span>
              </button>
            </div>

            <div className="flex flex-col gap-3.5">
              {farmerListings.map((item) => (
                <article
                  key={item.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-4 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4">
                    <SafeImage
                      src={item.imageUrl}
                      alt={item.crop}
                      className="w-16 h-16 rounded-lg object-cover shrink-0"
                      fallbackLabel={item.crop}
                    />
                    <div>
                      <h3 className="font-headline text-title-lg text-light-on-surface">
                        {item.crop}
                      </h3>
                      <p className="text-body-md text-light-on-surface-variant mt-0.5 tabular-nums">
                        {item.quantityQtl} Quintals • {item.grade}
                      </p>
                      <p className="font-headline text-title-md text-light-primary tabular-nums mt-1">
                        ₹{item.pricePerQtl.toLocaleString('en-IN')} / qtl
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditPriceModal(item)}
                    className="min-h-[48px] px-5 rounded-md border border-light-primary text-light-primary hover:bg-light-secondary-container text-label-lg font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 transition-colors whitespace-nowrap"
                  >
                    <MaterialIcon name="edit" className="text-[18px]" />
                    <span>Change Price</span>
                  </button>
                </article>
              ))}
            </div>
          </section>

          {/* Right: Buyer Waiting Room */}
          <section id="buyer-offers" className="lg:col-span-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-headline text-title-lg md:text-headline-md text-light-on-surface">
                {isHindi ? 'खरीदार की प्रतीक्षा' : 'Buyer Requests · Waiting Room'}
              </h2>
              <span className="px-3 py-1 rounded-full bg-light-tertiary-container text-light-on-tertiary-container text-label-sm font-semibold">
                {incomingOffers.filter((offer) => offer.status === 'pending').length} Direct Offers
              </span>
            </div>

            <div className="flex flex-col gap-4">
              {incomingOffers.length === 0 && buyerRequests.filter((request) => request.status === 'open').length === 0 && (
                <div className="rounded-xl border border-dashed border-light-outline-variant bg-light-surface-container-lowest p-6 text-center text-body-md text-light-on-surface-variant">
                  Buyer offers and requests for your crops will appear here.
                </div>
              )}
              {incomingOffers.map((offer) => (
                <article
                  key={offer.id}
                  className="bg-light-surface-container-lowest border border-light-primary/40 rounded-xl p-5 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex flex-col gap-4"
                >
                  <header className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-light-tertiary-container text-light-on-tertiary-container text-label-sm font-semibold mb-2">
                        Offer on your listing
                      </span>
                      <h3 className="font-headline text-title-lg text-light-on-surface">{offer.crop}</h3>
                      <p className="text-body-md text-light-on-surface-variant mt-0.5">
                        {offer.quantityQtl} Quintals • {offer.buyerName}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-headline text-headline-md text-light-primary tabular-nums">
                        ₹{offer.pricePerQtl.toLocaleString('en-IN')}
                      </span>
                      <p className="text-label-sm text-light-on-surface-variant">per quintal</p>
                    </div>
                  </header>
                  {offer.status === 'pending' ? (
                    <footer className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          updateBuyerListingOfferStatus(offer.id, 'accepted');
                          showToast(`You accepted the ${offer.crop} offer`);
                        }}
                        className="min-h-[48px] rounded-md bg-light-primary text-light-on-primary text-label-lg font-semibold cursor-pointer"
                      >Accept Offer</button>
                      <button
                        type="button"
                        onClick={() => {
                          updateBuyerListingOfferStatus(offer.id, 'rejected');
                          showToast(`You declined the ${offer.crop} offer`);
                        }}
                        className="min-h-[48px] rounded-md border border-light-outline-variant text-light-on-surface text-label-lg font-semibold cursor-pointer"
                      >Decline</button>
                    </footer>
                  ) : (
                    <p className="text-label-lg font-semibold text-light-on-surface-variant">
                      {offer.status === 'accepted' ? 'Offer accepted' : 'Offer declined'}
                    </p>
                  )}
                </article>
              ))}
              {buyerRequests.map((req, idx) => (
                <article
                  key={req.id}
                  className={`bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-5 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex flex-col gap-4 transition-opacity ${
                    req.status === 'skipped' ? 'opacity-50' : ''
                  }`}
                >
                  <header className="flex items-start justify-between gap-3">
                    <div>
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-label-sm font-semibold mb-2 ${
                          idx % 2 === 0
                            ? 'bg-light-tertiary-container text-light-on-tertiary-container'
                            : 'bg-light-secondary-container text-light-on-secondary-container'
                        }`}
                      >
                        {req.pickupTiming}
                      </span>
                      {req.deliveryDeadline && (
                        <span className="ml-2 inline-block rounded-full bg-light-surface-container-low px-2.5 py-0.5 text-label-sm text-light-on-surface-variant">
                          Delivery by {new Date(`${req.deliveryDeadline}T12:00:00`).toLocaleDateString('en-IN')}
                        </span>
                      )}
                      {req.matchRequested && (
                        <span className="mt-2 inline-block rounded-full bg-light-tertiary-container px-2.5 py-0.5 text-label-sm font-semibold text-light-on-tertiary-container">
                          Admin requested an offer
                        </span>
                      )}
                      <h3 className="font-headline text-title-lg text-light-on-surface">
                        {req.crop}
                      </h3>
                      <p className="text-body-md text-light-on-surface-variant mt-0.5">
                        {req.quantityQtl} Quintals • {req.buyerName}, {req.city}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-headline text-headline-md text-light-primary tabular-nums">
                        ₹{req.pricePerQtl.toLocaleString('en-IN')}
                      </span>
                      <p className="text-label-sm text-light-on-surface-variant">per quintal</p>
                    </div>
                  </header>

                  <footer className="grid grid-cols-2 gap-3">
                    {req.status === 'open' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            openDemandOffer(req);
                          }}
                          className="min-h-[52px] px-4 rounded-md bg-light-primary text-light-on-primary hover:bg-forest-green/90 text-label-lg font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                        >
                          <MaterialIcon name="check_circle" className="text-[20px]" />
                          <span>Send Offer</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => respondToBuyerRequest(req.id, 'skipped')}
                          className="min-h-[52px] px-4 rounded-md border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low text-label-lg font-semibold inline-flex items-center justify-center cursor-pointer transition-colors"
                        >
                          Skip
                        </button>
                      </>
                    )}
                    {req.status === 'sent' && (
                      <div className="col-span-2 min-h-[52px] rounded-md bg-light-secondary-container text-light-on-secondary-container text-label-lg font-semibold flex items-center justify-center gap-2">
                        <MaterialIcon name="check_circle" className="text-[20px]" />
                        <span>Offer Sent</span>
                      </div>
                    )}
                    {req.status === 'skipped' && (
                      <div className="col-span-2 min-h-[48px] rounded-md bg-light-surface-container-low text-light-on-surface-variant text-label-md flex items-center justify-center">
                        Skipped
                      </div>
                    )}
                  </footer>
                </article>
              ))}
            </div>
          </section>
        </div>
      </main>

      {/* Simple Mobile Bottom Navigation (4 Large Touch Targets) */}
      <nav
        aria-label="Mobile farmer navigation"
        className="hidden"
      >
        <div className="grid grid-cols-4 gap-1">
          <button
            type="button"
            onClick={() => navigate('/farmer')}
            className="min-h-[56px] flex flex-col items-center justify-center gap-0.5 rounded-md bg-light-secondary-container/70 text-light-primary cursor-pointer"
          >
            <MaterialIcon name="home" className="text-[24px]" />
            <span className="text-label-sm">Home</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/create', { tab: 'farmer' })}
            className="min-h-[56px] flex flex-col items-center justify-center gap-0.5 rounded-md text-light-on-surface-variant cursor-pointer"
          >
            <MaterialIcon name="post_add" className="text-[24px]" />
            <span className="text-label-sm">Create</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="min-h-[56px] flex flex-col items-center justify-center gap-0.5 rounded-md text-light-on-surface-variant cursor-pointer"
          >
            <MaterialIcon name="person" className="text-[24px]" />
            <span className="text-label-sm">Profile</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/create', { tab: 'farmer' })}
            className="min-h-[56px] flex flex-col items-center justify-center gap-0.5 rounded-md bg-light-primary text-light-on-primary cursor-pointer"
          >
            <MaterialIcon name="add_circle" className="text-[24px]" />
            <span className="text-label-sm">Add Crop</span>
          </button>
        </div>
      </nav>

      {locationDialogOpen && isAuthenticated && currentRole === 'farmer' && (
        <div className="fixed inset-0 z-[60] bg-black/50 p-4 flex items-center justify-center" role="presentation">
          <form onSubmit={handleFarmerLocationSave} className="w-full max-w-md rounded-xl bg-light-surface-container-lowest p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="farmer-location-title">
            <div className="flex items-start gap-3 mb-5">
              <span className="w-11 h-11 rounded-full bg-light-secondary-container text-light-primary flex items-center justify-center shrink-0"><MaterialIcon name="location_on" className="text-[23px]" /></span>
              <div>
                <h2 id="farmer-location-title" className="font-headline text-headline-sm text-light-on-surface">Add your farm location</h2>
                <p className="mt-1 text-body-sm text-light-on-surface-variant">Buyers use this location to find farm products available near them.</p>
              </div>
            </div>
            <label className="block text-label-md text-light-on-surface">Village, town, or district
              <input autoFocus required maxLength={180} value={farmerLocation} onChange={(event) => setFarmerLocation(event.target.value)} placeholder="Sanwer, Indore" className="mt-1 w-full min-h-[48px] rounded-md border border-light-outline-variant px-3" />
            </label>
            <label className="mt-4 block text-label-md text-light-on-surface">6-digit PIN code
              <input required inputMode="numeric" maxLength={6} value={farmerPincode} onChange={(event) => setFarmerPincode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="453551" className="mt-1 w-full min-h-[48px] rounded-md border border-light-outline-variant px-3" />
            </label>
            <button type="submit" className="mt-5 w-full min-h-[50px] rounded-md bg-light-primary text-light-on-primary font-semibold">Save farm location</button>
          </form>
        </div>
      )}

      {offerRequest && (
        <div className="fixed inset-0 z-50 bg-black/50 p-4 flex items-center justify-center" role="presentation">
          <form onSubmit={handleDemandOfferSubmit} className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl bg-light-surface-container-lowest p-6 shadow-xl" aria-labelledby="demand-offer-title">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h2 id="demand-offer-title" className="font-headline text-headline-sm text-light-on-surface">Send your offer</h2>
                <p className="mt-1 text-body-md text-light-on-surface-variant">{offerRequest.crop} · buyer needs {offerRequest.quantityQtl} qtl</p>
              </div>
              <button type="button" onClick={() => setOfferRequest(null)} className="min-h-[44px] px-3 rounded-md border border-light-outline-variant">Close</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="text-label-md text-light-on-surface">Quantity you can supply (qtl)
                <input required type="number" min="0.1" max={offerRequest.quantityQtl} step="0.1" value={offerQuantity} onChange={(event) => setOfferQuantity(event.target.value)} className="mt-1 w-full min-h-[48px] rounded-md border border-light-outline-variant px-3" />
              </label>
              <label className="text-label-md text-light-on-surface">Your price per qtl (₹)
                <input required type="number" min="1" step="1" value={offerPrice} onChange={(event) => setOfferPrice(event.target.value)} className="mt-1 w-full min-h-[48px] rounded-md border border-light-outline-variant px-3" />
              </label>
              <label className="text-label-md text-light-on-surface">Available for pickup from
                <input required type="date" value={offerDate} onChange={(event) => setOfferDate(event.target.value)} className="mt-1 w-full min-h-[48px] rounded-md border border-light-outline-variant px-3" />
              </label>
              <label className="text-label-md text-light-on-surface">Pickup location
                <input required maxLength={180} value={offerLocation} onChange={(event) => setOfferLocation(event.target.value)} placeholder="Village, district" className="mt-1 w-full min-h-[48px] rounded-md border border-light-outline-variant px-3" />
              </label>
              <label className="text-label-md text-light-on-surface sm:col-span-2">Offer details (optional)
                <textarea maxLength={1000} rows={3} value={offerNotes} onChange={(event) => setOfferNotes(event.target.value)} placeholder="Grade, packing, or transport details" className="mt-1 w-full rounded-md border border-light-outline-variant p-3" />
              </label>
            </div>
            <button type="submit" className="mt-5 w-full min-h-[50px] rounded-md bg-light-primary text-light-on-primary font-semibold">Submit offer</button>
          </form>
        </div>
      )}

      {/* Change Price Modal */}
      {editingListing && (
        <div
          className="fixed inset-0 z-50 bg-dark-charcoal/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-modal-title"
        >
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl w-full max-w-sm p-6 shadow-xl flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 id="edit-modal-title" className="font-headline text-title-lg text-light-on-surface">
                Update Price
              </h2>
              <button
                type="button"
                onClick={() => setEditingListing(null)}
                aria-label="Close modal"
                className="w-11 h-11 rounded-md border border-light-outline-variant flex items-center justify-center text-light-on-surface cursor-pointer"
              >
                <MaterialIcon name="close" className="text-[22px]" />
              </button>
            </div>
            <p className="text-body-lg text-light-on-surface-variant font-semibold">
              {editingListing.crop}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditPriceVal((p) => Math.max(100, p - 50))}
                className="min-h-[52px] w-16 rounded-md border border-light-outline-variant text-title-lg text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
              >
                -50
              </button>
              <input
                type="number"
                min={100}
                value={editPriceVal}
                onChange={(e) => setEditPriceVal(Number(e.target.value) || 100)}
                className="min-h-[52px] flex-1 rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 text-center text-title-lg font-mono text-light-on-surface focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setEditPriceVal((p) => p + 50)}
                className="min-h-[52px] w-16 rounded-md border border-light-outline-variant text-title-lg text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
              >
                +50
              </button>
            </div>
            <button
              type="button"
              onClick={handleSavePrice}
              className="min-h-[52px] w-full rounded-md bg-light-primary text-light-on-primary hover:bg-forest-green/90 text-label-lg font-semibold cursor-pointer"
            >
              Save Price
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
