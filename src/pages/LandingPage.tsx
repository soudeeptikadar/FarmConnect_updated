import React, { useState } from 'react';
import { MaterialIcon } from '../components/MaterialIcon';
import { SafeImage } from '../components/SafeImage';
import { useFarmConnect } from '../context/FarmConnectContext';
import { HERO_HARVEST_IMAGE } from '../data/mockData';

export const LandingPage: React.FC = () => {
  const { navigate, isHindi, toggleLanguage, showToast } = useFarmConnect();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [journeyTab, setJourneyTab] = useState<'farmer' | 'buyer'>('farmer');

  const handleToggleLang = () => {
    const nextHindi = !isHindi;
    toggleLanguage();
    showToast(nextHindi ? 'भाषा हिन्दी में बदली गई' : 'Language switched to English');
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-background text-light-on-background">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-light-surface-container-lowest border-b border-light-outline-variant/60">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => scrollToSection('top')}
            className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-md cursor-pointer shrink-0"
          >
            <span className="w-9 h-9 rounded-md bg-light-primary text-light-on-primary flex items-center justify-center">
              <MaterialIcon name="eco" className="text-[22px]" />
            </span>
            <span className="font-headline text-title-lg text-light-on-surface tracking-tight whitespace-nowrap">
              FarmConnect
            </span>
          </button>

          {/* Desktop Navigation Links */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
            <button
              type="button"
              onClick={() => scrollToSection('top')}
              className="text-label-lg text-light-primary font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isHindi ? 'होम' : 'Home'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/marketplace')}
              className="text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isHindi ? 'बाज़ार' : 'Marketplace'}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isHindi ? 'कैसे काम करता है' : 'How It Works'}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isHindi ? 'हमारे बारे में' : 'About Us'}
            </button>
          </nav>

          {/* Actions: Language + Login/Register + Mobile Menu */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              id="lang-toggle"
              type="button"
              onClick={handleToggleLang}
              aria-label="Switch language to Hindi"
              className="hidden sm:inline-flex min-h-[40px] px-3 rounded-full border border-light-outline-variant bg-light-surface-container-low text-label-md text-light-on-surface hover:bg-light-secondary-container transition-colors duration-state-change items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <MaterialIcon name="translate" className="text-[16px] text-light-primary" />
              <span className="text-label-md">{isHindi ? 'हिं / EN' : 'EN / हिं'}</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/login')}
              className="min-h-[44px] px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-forest-green/90 transition-colors duration-state-change inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="text-label-md">{isHindi ? 'लॉगिन / रजिस्टर' : 'Login / Register'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              className="md:hidden w-11 h-11 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface flex items-center justify-center cursor-pointer"
            >
              <MaterialIcon name={mobileMenuOpen ? 'close' : 'menu'} className="text-[22px]" />
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-light-outline-variant/60 bg-light-surface-container-lowest px-4 py-3">
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => scrollToSection('top')}
                className="min-h-[44px] px-3 rounded-md bg-light-secondary-container text-light-on-secondary-container text-label-lg flex items-center text-left cursor-pointer"
              >
                {isHindi ? 'होम' : 'Home'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('/marketplace');
                }}
                className="min-h-[44px] px-3 rounded-md text-light-on-surface hover:bg-light-surface-container-low text-label-lg flex items-center text-left cursor-pointer"
              >
                {isHindi ? 'बाज़ार' : 'Marketplace'}
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('how-it-works')}
                className="min-h-[44px] px-3 rounded-md text-light-on-surface hover:bg-light-surface-container-low text-label-lg flex items-center text-left cursor-pointer"
              >
                {isHindi ? 'कैसे काम करता है' : 'How It Works'}
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('about')}
                className="min-h-[44px] px-3 rounded-md text-light-on-surface hover:bg-light-surface-container-low text-label-lg flex items-center text-left cursor-pointer"
              >
                {isHindi ? 'हमारे बारे में' : 'About Us'}
              </button>
            </nav>
          </div>
        )}
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section className="max-w-6xl mx-auto px-4 md:px-6 pt-6 pb-10 md:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left: Copy & Primary Role CTAs */}
            <div className="lg:col-span-6 flex flex-col gap-5">
              <div className="inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-full bg-light-secondary-container text-light-on-secondary-container">
                <span className="w-2 h-2 rounded-full bg-fresh-green" aria-hidden="true" />
                <span className="text-label-sm">
                  {isHindi
                    ? 'सीधा किसान-से-खरीदार मंडी प्लेटफॉर्म'
                    : 'Direct Farmer-to-Buyer Mandi Platform'}
                </span>
              </div>

              <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance">
                {isHindi
                  ? 'सही दाम। ताज़ा उपज। सीधा जुड़ाव।'
                  : 'Fair Prices. Fresh Produce. Direct Connections.'}
              </h1>

              <p className="font-body text-body-lg text-light-on-surface-variant text-pretty max-w-prose">
                {isHindi
                  ? 'FarmConnect भारतीय किसानों को सीधे खरीदारों, खुदरा विक्रेताओं और थोक व्यापारियों से जोड़ता है—बिचौलियों के बिना पारदर्शी मंडी दाम और तेज़ भुगतान के लिए।'
                  : 'FarmConnect connects Indian farmers directly with households, retailers, restaurants, and bulk buyers—eliminating middlemen for transparent mandi-beating prices and faster payouts.'}
              </p>

              {/* Role-Based Dual CTA Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('/login', { role: 'farmer' })}
                  className="min-h-[52px] px-6 py-3 rounded-md bg-light-primary text-light-on-primary hover:bg-forest-green/90 active:scale-[0.98] transition-all duration-state-change inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MaterialIcon name="agriculture" className="text-[20px]" />
                  <span className="text-label-lg">{isHindi ? 'मैं किसान हूँ' : "I'm a Farmer"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/login', { role: 'buyer' })}
                  className="min-h-[52px] px-6 py-3 rounded-md bg-light-surface-container-lowest border-2 border-light-primary text-light-primary hover:bg-light-secondary-container active:scale-[0.98] transition-all duration-state-change inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MaterialIcon name="storefront" className="text-[20px]" />
                  <span className="text-label-lg">{isHindi ? 'मैं खरीदार हूँ' : "I'm a Buyer"}</span>
                </button>
              </div>

              {/* Quick Trust Strip */}
              <div className="grid grid-cols-3 gap-3 pt-2 border-t border-light-outline-variant/60">
                <div>
                  <p className="font-headline text-title-lg text-light-primary tabular-nums">
                    14,200+
                  </p>
                  <p className="text-label-sm text-light-on-surface-variant">
                    {isHindi ? 'सत्यापित किसान' : 'Verified Farmers'}
                  </p>
                </div>
                <div>
                  <p className="font-headline text-title-lg text-light-primary tabular-nums">+14%</p>
                  <p className="text-label-sm text-light-on-surface-variant">
                    {isHindi ? 'मंडी से बेहतर दर' : 'Above Mandi Rate'}
                  </p>
                </div>
                <div>
                  <p className="font-headline text-title-lg text-light-primary tabular-nums">₹0</p>
                  <p className="text-label-sm text-light-on-surface-variant">
                    {isHindi ? 'दलाली शुल्क' : 'Brokerage Fee'}
                  </p>
                </div>
              </div>
            </div>

            {/* Right: Agricultural Hero Photography */}
            <div className="lg:col-span-6">
              <div className="relative rounded-xl overflow-hidden border border-light-outline-variant/60 bg-light-surface-container-lowest shadow-[0_2px_12px_rgba(32,40,32,0.06)]">
                <SafeImage
                  src={HERO_HARVEST_IMAGE}
                  alt="Indian farmer inspecting freshly harvested produce crates in a sunlit green field"
                  className="w-full h-64 sm:h-80 lg:h-96 object-cover"
                  fallbackLabel="Fresh Harvest"
                  fallbackIcon="agriculture"
                  loading="eager"
                  fetchPriority="high"
                />
                {/* Overlaid Live Mandi Card */}
                <div className="p-4 bg-light-surface-container-lowest border-t border-light-outline-variant/50 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-full bg-light-tertiary-container text-light-on-tertiary-container flex items-center justify-center shrink-0">
                      <MaterialIcon name="trending_up" className="text-[20px]" />
                    </span>
                    <div>
                      <p className="text-label-md text-light-on-surface">
                        {isHindi ? 'आज का सीधा मिलान' : "Today's Direct Match"}
                      </p>
                      <p className="text-body-md text-light-on-surface-variant">
                        Indore • Nashik • Karnal Mandis live
                      </p>
                    </div>
                  </div>
                  <span
                    role="status"
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container shrink-0"
                  >
                    <MaterialIcon name="verified" className="text-[14px]" />
                    <span className="text-label-sm">{isHindi ? 'लाइव दरें' : 'Live Rates'}</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Try Demo Accounts Section */}
        <section aria-label="Try Demo Accounts" className="max-w-6xl mx-auto px-4 md:px-6 pb-4">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-5 md:p-6 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="font-headline text-title-lg md:text-headline-md text-light-on-surface">
                {isHindi ? 'डेमो खाते आज़माएं' : 'Try Demo Accounts'}
              </h2>
              <p className="text-body-md text-light-on-surface-variant mt-0.5">
                {isHindi
                  ? 'तुरंत OTP साइन-इन से किसान या खरीदार अनुभव देखें।'
                  : 'Explore the Farmer or Buyer experience via instant OTP sign-in.'}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => navigate('/login', { role: 'farmer' })}
                className="min-h-[52px] px-6 py-3 rounded-lg bg-light-primary text-light-on-primary hover:bg-forest-green/90 text-label-lg font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <MaterialIcon name="agriculture" className="text-[20px]" />
                <span>{isHindi ? 'किसान डेमो खाता' : 'Farmer Demo Account'}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/login', { role: 'buyer' })}
                className="min-h-[52px] px-6 py-3 rounded-lg border-2 border-light-primary bg-light-surface-container-lowest text-light-primary hover:bg-light-secondary-container text-label-lg font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <MaterialIcon name="storefront" className="text-[20px]" />
                <span>{isHindi ? 'खरीदार डेमो खाता' : 'Buyer Demo Account'}</span>
              </button>
            </div>
          </div>
        </section>

        <section aria-labelledby="farmer-accounts-title" className="max-w-6xl mx-auto px-4 md:px-6 pb-8">
          <div className="rounded-xl border border-light-outline-variant/60 bg-light-surface-container-lowest p-5 md:p-6">
            <h2 id="farmer-accounts-title" className="font-headline text-title-lg text-light-on-surface">
              Set up three farmer accounts
            </h2>
            <p className="mt-1 text-body-md text-light-on-surface-variant">
              Register each farmer with a different mobile number. All three accounts will see the same buyer demand and can submit separate offers.
            </p>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { name: 'Farmer A · Rishikesh Dev', village: 'Sanwer, Indore' },
                { name: 'Farmer B · Samir Patel', village: 'Dewas, MP' },
                { name: 'Farmer C · Meena Devi', village: 'Ujjain, MP' },
              ].map((farmer) => (
                <button
                  key={farmer.name}
                  type="button"
                  onClick={() => navigate('/login', { role: 'farmer', mode: 'register', name: farmer.name.split(' · ')[1], location: farmer.village })}
                  className="min-h-[52px] rounded-md border border-light-primary/50 px-4 py-3 text-left text-label-md font-semibold text-light-primary hover:bg-light-secondary-container cursor-pointer"
                >
                  <span className="block">{farmer.name}</span>
                  <span className="mt-0.5 block text-label-sm font-normal text-light-on-surface-variant">{farmer.village} · Create account</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-4 md:px-6 py-10 md:py-14">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
                {isHindi ? 'FarmConnect कैसे काम करता है' : 'How FarmConnect Works'}
              </h2>
              <p className="text-body-md text-light-on-surface-variant mt-1">
                {isHindi
                  ? 'मोबाइल फोन और कम नेटवर्क वाले क्षेत्रों के लिए सरल 3-चरणीय व्यापार।'
                  : 'Simple, three-step direct trading designed for mobile phones and low-bandwidth areas.'}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Journey role selector"
              className="inline-flex p-1 rounded-md bg-light-surface-container-low border border-light-outline-variant/60 gap-1 self-start"
            >
              <button
                role="tab"
                type="button"
                aria-selected={journeyTab === 'farmer'}
                onClick={() => setJourneyTab('farmer')}
                className={`min-h-[44px] px-5 py-2 rounded-sm transition-colors duration-state-change cursor-pointer whitespace-nowrap ${
                  journeyTab === 'farmer'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <span className="text-label-lg">{isHindi ? 'किसानों के लिए' : 'For Farmers'}</span>
              </button>
              <button
                role="tab"
                type="button"
                aria-selected={journeyTab === 'buyer'}
                onClick={() => setJourneyTab('buyer')}
                className={`min-h-[44px] px-5 py-2 rounded-sm transition-colors duration-state-change cursor-pointer whitespace-nowrap ${
                  journeyTab === 'buyer'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <span className="text-label-lg">{isHindi ? 'खरीदारों के लिए' : 'For Buyers'}</span>
              </button>
            </div>
          </div>

          {journeyTab === 'farmer' ? (
            <div role="tabpanel" className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
              <div className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 flex flex-col gap-3">
                <span className="w-11 h-11 rounded-md bg-light-secondary-container text-light-primary flex items-center justify-center">
                  <MaterialIcon name="add_a_photo" className="text-[24px]" />
                </span>
                <h3 className="font-headline text-title-lg text-light-on-surface">
                  List your harvest in 60 seconds
                </h3>
                <p className="text-body-md text-light-on-surface-variant">
                  Sign in with your mobile OTP, pick your crop, enter quantity in quintals or kg,
                  and set your fair price using live mandi rates.
                </p>
              </div>

              <div className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 flex flex-col gap-3">
                <span className="w-11 h-11 rounded-md bg-light-secondary-container text-light-primary flex items-center justify-center">
                  <MaterialIcon name="handshake" className="text-[24px]" />
                </span>
                <h3 className="font-headline text-title-lg text-light-on-surface">
                  Match &amp; fulfill partial orders
                </h3>
                <p className="text-body-md text-light-on-surface-variant">
                  Get matched with verified buyers nearby or submit partial offers for bulk
                  restaurant and retailer demand orders.
                </p>
              </div>

              <div className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 flex flex-col gap-3">
                <span className="w-11 h-11 rounded-md bg-light-secondary-container text-light-primary flex items-center justify-center">
                  <MaterialIcon name="account_balance_wallet" className="text-[24px]" />
                </span>
                <h3 className="font-headline text-title-lg text-light-on-surface">
                  Track pickup &amp; get direct payout
                </h3>
                <p className="text-body-md text-light-on-surface-variant">
                  Follow every delivery milestone on your phone and receive guaranteed UPI or bank
                  transfers with zero commission cuts.
                </p>
              </div>
            </div>
          ) : (
            <div role="tabpanel" className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
              <div className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 flex flex-col gap-3">
                <span className="w-11 h-11 rounded-md bg-light-tertiary-container text-light-on-tertiary-container flex items-center justify-center">
                  <MaterialIcon name="search" className="text-[24px]" />
                </span>
                <h3 className="font-headline text-title-lg text-light-on-surface">
                  Browse farm-gate produce
                </h3>
                <p className="text-body-md text-light-on-surface-variant">
                  Compare fresh Grade A lots by village, harvest date, and local mandi benchmark—no
                  hidden middleman markups.
                </p>
              </div>

              <div className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 flex flex-col gap-3">
                <span className="w-11 h-11 rounded-md bg-light-tertiary-container text-light-on-tertiary-container flex items-center justify-center">
                  <MaterialIcon name="post_add" className="text-[24px]" />
                </span>
                <h3 className="font-headline text-title-lg text-light-on-surface">
                  Post bulk demand orders
                </h3>
                <p className="text-body-md text-light-on-surface-variant">
                  Need 100+ quintals? Post your target price, delivery city, and deadline so
                  multiple farmers can fulfill your order together.
                </p>
              </div>

              <div className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 flex flex-col gap-3">
                <span className="w-11 h-11 rounded-md bg-light-tertiary-container text-light-on-tertiary-container flex items-center justify-center">
                  <MaterialIcon name="local_shipping" className="text-[24px]" />
                </span>
                <h3 className="font-headline text-title-lg text-light-on-surface">
                  Reliable farm-to-door delivery
                </h3>
                <p className="text-body-md text-light-on-surface-variant">
                  Accept verified farmer offers, track dispatch from the mandi or farm gate, and
                  release escrow payment on quality confirmation.
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Platform Benefits & Trust Indicators */}
        <section id="about" className="max-w-6xl mx-auto px-4 md:px-6 pb-12">
          <div className="bg-light-secondary-container/70 border border-light-primary/15 rounded-xl p-6 md:p-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5">
                <h2 className="font-headline text-headline-lg-mobile md:text-headline-md text-light-on-surface">
                  Built for trust across rural and urban India
                </h2>
                <p className="text-body-md text-light-on-surface-variant mt-2">
                  Designed for low-end Android phones and 3G/4G networks so every farmer can trade
                  confidently without technical barriers.
                </p>
              </div>
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-light-surface-container-lowest rounded-lg p-4 border border-light-outline-variant/50 flex items-start gap-3">
                  <MaterialIcon name="verified_user" className="text-light-primary text-[22px] mt-0.5 shrink-0" />
                  <div>
                    <h3 className="text-title-md text-light-on-surface">Verified Profiles</h3>
                    <p className="text-body-md text-light-on-surface-variant">
                      Mobile OTP &amp; KYC verified farmers and business buyers.
                    </p>
                  </div>
                </div>
                <div className="bg-light-surface-container-lowest rounded-lg p-4 border border-light-outline-variant/50 flex items-start gap-3">
                  <MaterialIcon name="query_stats" className="text-light-primary text-[22px] mt-0.5 shrink-0" />
                  <div>
                    <h3 className="text-title-md text-light-on-surface">Live Mandi Benchmarks</h3>
                    <p className="text-body-md text-light-on-surface-variant">
                      Compare every listing against nearby APMC mandi rates.
                    </p>
                  </div>
                </div>
                <div className="bg-light-surface-container-lowest rounded-lg p-4 border border-light-outline-variant/50 flex items-start gap-3">
                  <MaterialIcon name="payments" className="text-light-primary text-[22px] mt-0.5 shrink-0" />
                  <div>
                    <h3 className="text-title-md text-light-on-surface">Protected UPI Payouts</h3>
                    <p className="text-body-md text-light-on-surface-variant">
                      Transparent payment milestones with instant settlement.
                    </p>
                  </div>
                </div>
                <div className="bg-light-surface-container-lowest rounded-lg p-4 border border-light-outline-variant/50 flex items-start gap-3">
                  <MaterialIcon name="support_agent" className="text-light-primary text-[22px] mt-0.5 shrink-0" />
                  <div>
                    <h3 className="text-title-md text-light-on-surface">Dispute &amp; Quality Support</h3>
                    <p className="text-body-md text-light-on-surface-variant">
                      Dedicated resolution desk for fair grading and delivery.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA Section */}
        <section className="max-w-6xl mx-auto px-4 md:px-6 pb-12">
          <div className="bg-light-primary text-light-on-primary rounded-xl p-6 md:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg">
                Ready to sell or source directly?
              </h2>
              <p className="text-body-lg text-light-primary-container mt-2">
                Join thousands of Indian farmers and buyers trading fresh crops at fair,
                transparent prices.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
              <button
                type="button"
                onClick={() => navigate('/login', { role: 'farmer' })}
                className="min-h-[48px] px-6 py-3 rounded-md bg-light-tertiary-container text-light-on-tertiary-container hover:bg-warm-yellow/90 transition-colors inline-flex items-center justify-center gap-2 font-semibold cursor-pointer whitespace-nowrap"
              >
                <span className="text-label-lg">Start as Farmer</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/login', { role: 'buyer' })}
                className="min-h-[48px] px-6 py-3 rounded-md bg-light-surface-container-lowest text-light-primary hover:bg-light-secondary-container transition-colors inline-flex items-center justify-center gap-2 font-semibold cursor-pointer whitespace-nowrap"
              >
                <span className="text-label-lg">Start as Buyer</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-light-surface-container-lowest border-t border-light-outline-variant/60 py-8">
        <div className="max-w-6xl mx-auto px-4 md:px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center">
                <MaterialIcon name="eco" className="text-[18px]" />
              </span>
              <span className="font-headline text-title-md text-light-on-surface">FarmConnect</span>
            </div>
            <p className="text-body-md text-light-on-surface-variant">
              Farmer-First Agricultural Marketplace • Built for India
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-label-md text-light-on-surface-variant">
            <button
              type="button"
              onClick={() => navigate('/marketplace')}
              className="hover:text-light-primary cursor-pointer"
            >
              Marketplace
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="hover:text-light-primary cursor-pointer"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="hover:text-light-primary cursor-pointer"
            >
              Trust &amp; Safety
            </button>
            <button
              type="button"
              onClick={() => navigate('/orders')}
              className="hover:text-light-primary cursor-pointer"
            >
              Orders &amp; Delivery
            </button>
            <a href="tel:18001204500" className="hover:text-light-primary">
              Farmer Helpline: 1800-120-4500
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
