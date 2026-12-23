import React, { useEffect, useState } from 'react';
import { MaterialIcon } from '../components/MaterialIcon';
import { useFarmConnect } from '../context/FarmConnectContext';
import { AppRoute, UserRole } from '../types/farmconnect';
import { apiFetch, AuthResponse, OtpResponse } from '../lib/api';

interface RoleConfig {
  dest: AppRoute;
  icon: string;
  title: string;
  desc: string;
  orgLabel: string;
  orgPlaceholder: string;
  signinCta: string;
  registerCta: string;
  redirectMsg: string;
}

const ROLE_CONFIG: Record<UserRole, RoleConfig> = {
  farmer: {
    dest: '/farmer',
    icon: 'dashboard_customize',
    title: 'Specialized Farmer Experience',
    desc: 'Routes to the Farmer Portal with access restricted to Dashboard, Create Listing, and Profile.',
    orgLabel: 'Village / District',
    orgPlaceholder: 'e.g. Sanwer, Indore',
    signinCta: 'Sign In to Farmer Dashboard',
    registerCta: 'Register & Open Farmer Dashboard',
    redirectMsg: 'Opening Farmer Portal...',
  },
  buyer: {
    dest: '/marketplace',
    icon: 'storefront',
    title: 'Standard Marketplace Access',
    desc: 'Routes to the Buyer Portal with access restricted to the Buyer Marketplace.',
    orgLabel: 'Business Name & City',
    orgPlaceholder: 'e.g. FreshMart Retail, Pune',
    signinCta: 'Sign In to Buyer Marketplace',
    registerCta: 'Register & Enter Buyer Marketplace',
    redirectMsg: 'Opening Buyer Portal...',
  },
  admin: {
    dest: '/orders',
    icon: 'admin_panel_settings',
    title: 'Administrator Operations Portal',
    desc: 'Routes to the Admin Portal with access restricted to Orders, Matching & Delivery.',
    orgLabel: 'Admin Region / Hub',
    orgPlaceholder: 'e.g. Central Mandi Ops, Indore',
    signinCta: 'Sign In to Admin Portal',
    registerCta: 'Register & Open Admin Portal',
    redirectMsg: 'Opening Admin Portal...',
  },
};

export const LoginPage: React.FC = () => {
  const { queryParams, navigate, isHindi, toggleLanguage, setCurrentRole, authenticate, updateProfile, showToast } =
    useFarmConnect();

  const paramRole = queryParams.get('role') as UserRole | null;
  const [selectedRole, setSelectedRole] = useState<UserRole>(
    paramRole && ROLE_CONFIG[paramRole] ? paramRole : 'farmer'
  );
  const [authMode, setAuthMode] = useState<'signin' | 'register'>(queryParams.get('mode') === 'register' ? 'register' : 'signin');
  const [fullName, setFullName] = useState(queryParams.get('name') ?? '');
  const [orgLoc, setOrgLoc] = useState(queryParams.get('location') ?? '');
  const [pincode, setPincode] = useState('');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const r = queryParams.get('role') as UserRole | null;
    if (r && ROLE_CONFIG[r]) {
      setSelectedRole(r);
    }
    if (queryParams.get('mode') === 'register') setAuthMode('register');
    if (queryParams.get('name')) setFullName(queryParams.get('name') ?? '');
    if (queryParams.get('location')) setOrgLoc(queryParams.get('location') ?? '');
  }, [queryParams]);

  const cfg = ROLE_CONFIG[selectedRole];

  const handleLangToggle = () => {
    const nextHindi = !isHindi;
    toggleLanguage();
    showToast(nextHindi ? 'भाषा हिन्दी में बदली गई' : 'Language switched to English');
  };

  const handleDemoFarmerLogin = async (account: 'farmer-a' | 'farmer-b' | 'farmer-c') => {
    setBusy(true);
    try {
      const response = await apiFetch<AuthResponse>('/auth/demo-farmer-login', {
        method: 'POST',
        body: JSON.stringify({ account }),
      });
      authenticate(response.accessToken, 'farmer');
      updateProfile({
        fullName: response.user.fullName,
        phone: response.user.phone,
        district: account === 'farmer-a' ? 'Sanwer, Indore' : account === 'farmer-b' ? 'Dewas, MP' : 'Ujjain, MP',
        village: account === 'farmer-a' ? 'Sanwer' : account === 'farmer-b' ? 'Dewas' : 'Ujjain',
        pincode: account === 'farmer-a' ? '453551' : account === 'farmer-b' ? '455001' : '456001',
        avatarUrl: account === 'farmer-a'
          ? '/images/profile-rishikesh-dev.svg'
          : account === 'farmer-b'
            ? '/images/profile-samir-patel.svg'
            : '/images/profile-meena-devi.svg',
      });
      showToast(`Signed in as ${response.user.fullName}`);
      navigate('/farmer');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not open the demo farmer account.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoRoleLogin = async () => {
    setBusy(true);
    try {
      const response = await apiFetch<AuthResponse>('/auth/demo-role-login', {
        method: 'POST',
        body: JSON.stringify({ role: selectedRole }),
      });
      const roleConfig = ROLE_CONFIG[response.user.role];
      authenticate(response.accessToken, response.user.role);
      updateProfile({ fullName: response.user.fullName, phone: response.user.phone });
      showToast(`Signed in as ${response.user.fullName}`);
      navigate(roleConfig.dest);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not open the demo account.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendOtp = async () => {
    const clean = mobile.trim();
    if (!/^\d{10}$/.test(clean)) {
      showToast('Please enter a valid 10-digit mobile number');
      return;
    }
    setBusy(true);
    try {
      const response = await apiFetch<OtpResponse>('/auth/request-otp', {
        method: 'POST',
        body: JSON.stringify({ phone: clean }),
      });
      if (response.devOtp) setOtp(response.devOtp);
      showToast(response.devOtp ? `Demo OTP for +91 ${clean}: ${response.devOtp}` : response.message);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not request an OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMobile = mobile.trim();
    const cleanOtp = otp.trim();
    if (!/^\d{10}$/.test(cleanMobile)) {
      showToast('Enter a valid 10-digit mobile number');
      return;
    }
    if (!/^\d{4}$/.test(cleanOtp)) {
      showToast('Enter the 4-digit OTP');
      return;
    }
    if (authMode === 'register' && (!orgLoc.trim() || !/^\d{6}$/.test(pincode.trim()))) {
      showToast('Add your location and a valid 6-digit PIN code to create your account.');
      return;
    }
    setBusy(true);
    try {
      const response = await apiFetch<AuthResponse>('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({
          phone: cleanMobile,
          otp: cleanOtp,
          role: selectedRole,
          mode: authMode,
          full_name: authMode === 'register' ? fullName.trim() : '',
          org_location: authMode === 'register' ? orgLoc.trim() : '',
          pincode: authMode === 'register' ? pincode.trim() : '',
        }),
      });
      const authenticatedRole = response.user.role;
      const authenticatedConfig = ROLE_CONFIG[authenticatedRole];
      authenticate(response.accessToken, authenticatedRole);
      if (authMode === 'register') {
        updateProfile({
          ...(fullName.trim() ? { fullName: fullName.trim() } : {}),
          phone: `+91 ${cleanMobile.slice(0, 5)} ${cleanMobile.slice(5)}`,
          pincode: pincode.trim(),
          ...(selectedRole === 'farmer' && orgLoc.trim()
            ? { village: orgLoc.split(',')[0].trim(), district: orgLoc.trim(), farmLocation: orgLoc.trim() }
            : {}),
          ...(selectedRole === 'buyer' && orgLoc.trim()
            ? { businessName: orgLoc.trim(), deliveryLocations: orgLoc.trim() }
            : {}),
          upiId: '',
          bankLabel: '',
          devices: [],
        });
      } else {
        updateProfile({
          phone: response.user.phone,
          ...(response.user.fullName ? { fullName: response.user.fullName } : {}),
        });
      }
      showToast(authenticatedConfig.redirectMsg);
      window.setTimeout(() => navigate(authenticatedConfig.dest), 350);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  };

  const handlePortalJump = (role: UserRole) => {
    setCurrentRole(role);
    navigate(ROLE_CONFIG[role].dest);
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-background text-light-on-background">
      {/* Minimal Auth Header */}
      <header className="bg-light-surface-container-lowest border-b border-light-outline-variant/60">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
          >
            <span className="w-9 h-9 rounded-md bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <MaterialIcon name="eco" className="text-[22px]" />
            </span>
            <div className="text-left">
              <span className="font-headline text-title-lg text-light-on-surface block leading-tight">
                FarmConnect
              </span>
              <span className="text-label-sm text-light-primary">Direct Mandi Access</span>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLangToggle}
              className="min-h-[48px] px-3.5 rounded-md border border-light-outline-variant hover:bg-light-surface-container-low text-label-md font-semibold text-light-on-surface inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <MaterialIcon name="translate" className="text-[18px]" />
              <span>{isHindi ? 'English' : 'हिन्दी'}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="min-h-[48px] px-3.5 rounded-md border border-light-outline-variant hover:bg-light-surface-container-low text-label-md font-semibold text-light-on-surface inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <MaterialIcon name="arrow_back" className="text-[18px]" />
              <span className="hidden sm:inline">{isHindi ? 'होम पर वापस' : 'Back to Home'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Centered Auth Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-8 md:py-12 pb-20">
        <div className="w-full max-w-3xl bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-5 sm:p-8 shadow-[0_4px_16px_rgba(32,40,32,0.05)] flex flex-col gap-6">
          {/* Title & Mode Switcher */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-md text-light-on-surface">
                {isHindi ? 'FarmConnect में आपका स्वागत है' : 'Welcome to FarmConnect'}
              </h1>
              <p className="text-body-md text-light-on-surface-variant mt-1">
                {isHindi
                  ? 'मोबाइल OTP से साइन इन या रजिस्टर करने के लिए अपनी भूमिका चुनें।'
                  : 'Choose your account role to sign in or register with mobile OTP.'}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Authentication mode"
              className="inline-flex p-1 rounded-md bg-light-surface-container-low border border-light-outline-variant/60 gap-1 self-start shrink-0"
            >
              <button
                role="tab"
                type="button"
                aria-selected={authMode === 'signin'}
                onClick={() => setAuthMode('signin')}
                className={`min-h-[48px] px-4 rounded-sm text-label-md font-semibold cursor-pointer whitespace-nowrap ${
                  authMode === 'signin'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant'
                }`}
              >
                {isHindi ? 'साइन इन' : 'Sign In'}
              </button>
              <button
                role="tab"
                type="button"
                aria-selected={authMode === 'register'}
                onClick={() => setAuthMode('register')}
                className={`min-h-[48px] px-4 rounded-sm text-label-md font-semibold cursor-pointer whitespace-nowrap ${
                  authMode === 'register'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant'
                }`}
              >
                {isHindi ? 'रजिस्टर' : 'Register'}
              </button>
            </div>
          </div>

          {/* Step 1: Role Selection */}
          <div>
            <span className="text-label-md text-light-on-surface font-semibold block mb-2.5">
              1. Select Your Role
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {/* Farmer / Seller */}
              <button
                type="button"
                aria-pressed={selectedRole === 'farmer'}
                onClick={() => setSelectedRole('farmer')}
                className={`text-left p-4 rounded-lg flex flex-col gap-2.5 transition-all cursor-pointer ${
                  selectedRole === 'farmer'
                    ? 'border-2 border-light-primary bg-light-secondary-container/50'
                    : 'border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-10 h-10 rounded-md bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                    <MaterialIcon name="agriculture" className="text-[22px]" />
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-label-sm font-semibold ${
                      selectedRole === 'farmer'
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-low text-light-on-surface-variant'
                    }`}
                  >
                    Farmer Portal
                  </span>
                </div>
                <div>
                  <h2 className="font-headline text-title-md text-light-on-surface">
                    Farmer / Seller
                  </h2>
                  <p className="text-body-md text-light-on-surface-variant mt-0.5">
                    Dashboard, Create Listing &amp; Profile access.
                  </p>
                </div>
              </button>

              {/* Buyer */}
              <button
                type="button"
                aria-pressed={selectedRole === 'buyer'}
                onClick={() => setSelectedRole('buyer')}
                className={`text-left p-4 rounded-lg flex flex-col gap-2.5 transition-all cursor-pointer ${
                  selectedRole === 'buyer'
                    ? 'border-2 border-light-primary bg-light-secondary-container/50'
                    : 'border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-10 h-10 rounded-md bg-light-tertiary-container text-light-on-tertiary-container flex items-center justify-center shrink-0">
                    <MaterialIcon name="storefront" className="text-[22px]" />
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-label-sm font-semibold ${
                      selectedRole === 'buyer'
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-low text-light-on-surface-variant'
                    }`}
                  >
                    Buyer Portal
                  </span>
                </div>
                <div>
                  <h2 className="font-headline text-title-md text-light-on-surface">Buyer</h2>
                  <p className="text-body-md text-light-on-surface-variant mt-0.5">
                    Direct access to the Buyer Marketplace.
                  </p>
                </div>
              </button>

              {/* Administrator */}
              <button
                type="button"
                aria-pressed={selectedRole === 'admin'}
                onClick={() => setSelectedRole('admin')}
                className={`text-left p-4 rounded-lg flex flex-col gap-2.5 transition-all cursor-pointer ${
                  selectedRole === 'admin'
                    ? 'border-2 border-light-primary bg-light-secondary-container/50'
                    : 'border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-10 h-10 rounded-md bg-light-surface-container-high text-light-on-surface flex items-center justify-center shrink-0">
                    <MaterialIcon name="admin_panel_settings" className="text-[22px]" />
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-label-sm font-semibold ${
                      selectedRole === 'admin'
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-low text-light-on-surface-variant'
                    }`}
                  >
                    Admin Portal
                  </span>
                </div>
                <div>
                  <h2 className="font-headline text-title-md text-light-on-surface">
                    Administrator
                  </h2>
                  <p className="text-body-md text-light-on-surface-variant mt-0.5">
                    Orders, Matching &amp; Delivery operations.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Contextual Role Experience Banner */}
          <div className="px-4 py-3 rounded-md bg-light-secondary-container/60 border border-light-primary/20 flex items-start gap-2.5">
            <MaterialIcon name={cfg.icon} className="text-light-primary text-[20px] mt-0.5 shrink-0" />
            <div>
              <p className="text-label-md text-light-on-secondary-container font-semibold">
                {cfg.title}
              </p>
              <p className="text-label-sm text-light-on-secondary-container/90">{cfg.desc}</p>
            </div>
          </div>

          {authMode === 'signin' && (
            <section aria-labelledby="demo-farmers-title" className="rounded-lg border border-light-outline-variant/60 bg-light-surface-container-low p-4">
              <h2 id="demo-farmers-title" className="text-label-lg font-semibold text-light-on-surface">Demo {selectedRole === 'farmer' ? 'farmer' : selectedRole} account</h2>
              {selectedRole === 'farmer' ? (
                <>
                  <p className="mt-1 text-body-sm text-light-on-surface-variant">Choose Rishikesh, Samir, or Meena to open that farmer account.</p>
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(['farmer-a', 'farmer-b', 'farmer-c'] as const).map((account, index) => (
                  <button
                    key={account}
                    type="button"
                    disabled={busy}
                    onClick={() => handleDemoFarmerLogin(account)}
                    className="min-h-[48px] rounded-md border border-light-primary/50 bg-light-surface-container-lowest px-3 text-label-md font-semibold text-light-primary hover:bg-light-secondary-container disabled:opacity-50 cursor-pointer"
                  >
                    Login as {['Rishikesh Dev', 'Samir Patel', 'Meena Devi'][index]}
                  </button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <p className="mt-1 text-body-sm text-light-on-surface-variant">Open the demo {selectedRole} workspace without entering a phone number or OTP.</p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDemoRoleLogin}
                    className="mt-3 min-h-[48px] w-full rounded-md bg-light-primary px-3 text-label-md font-semibold text-light-on-primary hover:bg-forest-green/90 disabled:opacity-50 cursor-pointer"
                  >
                    Login as Demo {selectedRole === 'admin' ? 'Administrator' : 'Buyer'}
                  </button>
                </>
              )}
            </section>
          )}

          {/* Phone and OTP remain available for regular sign in and registration. */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            {authMode === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-md text-light-on-surface">Full Name</span>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ramesh Patel"
                    className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 text-body-lg text-light-on-surface focus:border-light-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-md text-light-on-surface">{cfg.orgLabel}</span>
                  <input
                    type="text"
                    value={orgLoc}
                    onChange={(e) => setOrgLoc(e.target.value)}
                    placeholder={cfg.orgPlaceholder}
                    className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 text-body-lg text-light-on-surface focus:border-light-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-md text-light-on-surface">PIN code</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="6-digit PIN code"
                    className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 text-body-lg text-light-on-surface focus:border-light-primary focus:outline-none"
                  />
                </label>
              </div>
            )}

            {/* Mobile Number + Send OTP */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="input-mobile" className="text-label-md text-light-on-surface">
                Mobile Number (10 digits)
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="flex flex-1 items-center rounded-md border border-light-outline-variant bg-light-surface-container-lowest focus-within:border-light-primary overflow-hidden">
                  <span className="px-3.5 font-mono text-body-lg text-light-on-surface-variant border-r border-light-outline-variant/60 bg-light-surface-container-low min-h-[48px] flex items-center">
                    +91
                  </span>
                  <input
                    id="input-mobile"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="98260 44120"
                    className="min-h-[48px] flex-1 border-0 bg-transparent px-3.5 font-mono text-body-lg text-light-on-surface focus:ring-0 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={busy}
                  className="min-h-[48px] px-5 rounded-md border border-light-primary text-light-primary hover:bg-light-secondary-container text-label-md font-semibold shrink-0 cursor-pointer whitespace-nowrap"
                >
                  Send OTP
                </button>
              </div>
            </div>

            {/* 4-Digit OTP Input */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="input-otp" className="text-label-md text-light-on-surface">
                  4-Digit Verification OTP
                </label>
                <span className="text-label-sm text-light-primary">Demo OTP: 4829</span>
              </div>
              <input
                id="input-otp"
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Enter 4-digit OTP"
                className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 font-mono text-title-lg tracking-widest text-light-on-surface focus:border-light-primary focus:outline-none"
              />
            </div>

            {/* Primary Submit CTA */}
            <button
              type="submit"
              disabled={busy}
              className="min-h-[56px] w-full mt-1 px-6 py-3.5 rounded-lg bg-light-primary text-light-on-primary hover:bg-forest-green/90 active:scale-[0.99] transition-all font-headline text-label-lg font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{authMode === 'register' ? cfg.registerCta : cfg.signinCta}</span>
              <MaterialIcon name="arrow_forward" className="text-[20px]" />
            </button>

            {/* Instant Role Portal Routing */}
            <div className="pt-3 border-t border-light-outline-variant/60 flex flex-col gap-2">
              <span className="text-label-sm text-light-on-surface-variant text-center">
                Or jump directly into a restricted role portal:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handlePortalJump('farmer')}
                  className="min-h-[44px] px-3 rounded-md border border-light-outline-variant hover:border-light-primary hover:bg-light-secondary-container/40 text-label-md font-semibold text-light-on-surface inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <MaterialIcon name="agriculture" className="text-[18px] text-light-primary" />
                  <span>Farmer Portal</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePortalJump('buyer')}
                  className="min-h-[44px] px-3 rounded-md border border-light-outline-variant hover:border-light-primary hover:bg-light-secondary-container/40 text-label-md font-semibold text-light-on-surface inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <MaterialIcon name="storefront" className="text-[18px] text-light-primary" />
                  <span>Buyer Portal</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePortalJump('admin')}
                  className="min-h-[44px] px-3 rounded-md border border-light-outline-variant hover:border-light-primary hover:bg-light-secondary-container/40 text-label-md font-semibold text-light-on-surface inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <MaterialIcon
                    name="admin_panel_settings"
                    className="text-[18px] text-light-primary"
                  />
                  <span>Admin Portal</span>
                </button>
              </div>
            </div>

            <p className="text-label-sm text-light-on-surface-variant text-center">
              Need help signing in? Call Toll-Free Farmer Desk:{' '}
              <span className="font-mono text-light-primary font-semibold">1800-120-4500</span>
            </p>
          </form>
        </div>
      </main>
    </div>
  );
};
