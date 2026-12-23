import React, { useRef, useState } from 'react';
import { MaterialIcon } from '../components/MaterialIcon';
import { SafeImage } from '../components/SafeImage';
import { useFarmConnect } from '../context/FarmConnectContext';
import { APPROVED_CROPS } from '../data/mockData';
import { CropName, LanguageCode } from '../types/farmconnect';

const HINDI_COPY: Record<string, string> = {
  'Phone sign-in': '\u092b\u094b\u0928 \u0938\u093e\u0907\u0928-\u0907\u0928',
  'Farmer Portal': 'किसान पोर्टल',
  Dashboard: 'डैशबोर्ड',
  'Create Listing': 'फसल सूची बनाएं',
  Profile: 'प्रोफ़ाइल',
  'Need Help?': 'सहायता चाहिए?',
  'Toll-free Farmer Desk': 'किसान सहायता हेल्पलाइन',
  'Profile & Account': 'प्रोफ़ाइल और खाता',
  Save: 'सहेजें',
  'Account profile': 'खाता प्रोफ़ाइल',
  'Edit Profile': 'प्रोफ़ाइल संपादित करें',
  'Save Changes': 'बदलाव सहेजें',
  'Identity verification': 'पहचान सत्यापन',
  'Not configured': 'कॉन्फ़िगर नहीं है',
  'Payout details': 'भुगतान विवरण',
  'Payment service not connected': 'भुगतान सेवा जुड़ी नहीं है',
  'UPI ID saved': 'UPI ID सहेजी गई',
  'No payout details': 'भुगतान विवरण उपलब्ध नहीं',
  'Personal Information': 'व्यक्तिगत जानकारी',
  'Full name': 'पूरा नाम',
  'Mobile number (OTP Login)': 'मोबाइल नंबर (OTP लॉगिन)',
  'District & State': 'जिला और राज्य',
  'Village / Tehsil': 'गाँव / तहसील',
  'Farm & Business Profile': 'खेती और व्यवसाय प्रोफ़ाइल',
  'Profile role view': 'प्रोफ़ाइल भूमिका चुनें',
  'Account navigation': 'खाता नेविगेशन',
  'Farmer navigation': 'किसान नेविगेशन',
  'Update profile photo': 'प्रोफ़ाइल फ़ोटो अपडेट करें',
  'Account verification status': 'खाता सत्यापन स्थिति',
  'Mobile bottom navigation': 'मोबाइल नेविगेशन',
  'Farmer Profile': 'किसान प्रोफ़ाइल',
  'Buyer Profile': 'खरीदार प्रोफ़ाइल',
  'Farm location': 'खेत का स्थान',
  'Total farm area': 'खेत का कुल क्षेत्रफल',
  'Primary crops grown': 'उगाई जाने वाली मुख्य फसलें',
  Remove: 'हटाएँ',
  'Add Crop': 'फसल जोड़ें',
  'Business name & type': 'व्यवसाय का नाम और प्रकार',
  'Delivery locations': 'डिलीवरी स्थान',
  'Language Preferences': 'भाषा प्राथमिकताएँ',
  'Choose your preferred app and SMS alert language.': 'ऐप और SMS सूचनाओं के लिए अपनी पसंदीदा भाषा चुनें।',
  'Hindi (Hindi)': 'हिन्दी (Hindi)',
  'Notification Preferences': 'सूचना प्राथमिकताएँ',
  'WhatsApp & SMS Order Alerts': 'WhatsApp और SMS ऑर्डर सूचनाएँ',
  'Instant alerts when a buyer sends an offer or schedules pickup': 'खरीदार का प्रस्ताव आने या पिकअप तय होने पर तुरंत सूचना',
  enabled: 'चालू',
  paused: 'रोकी गई',
  'Daily Local Mandi Price Alerts': 'रोज़ाना स्थानीय मंडी भाव की सूचनाएँ',
  'Morning 8:00 AM Indore APMC price update for your crops': 'आपकी फसलों के लिए सुबह 8 बजे इंदौर APMC भाव अपडेट',
  'Payment & Payout History': 'भुगतान और निकासी का इतिहास',
  'UPI Active': 'UPI सक्रिय',
  'Primary Payout Account': 'मुख्य भुगतान खाता',
  Change: 'बदलें',
  'New UPI ID': 'नया UPI ID',
  Update: 'अपडेट करें',
  Cancel: 'रद्द करें',
  'Security & Account': 'सुरक्षा और खाता',
  'Required for payouts and bank changes': 'निकासी और बैंक बदलाव के लिए आवश्यक',
  'Active Devices': 'सक्रिय डिवाइस',
  Manage: 'प्रबंधित करें',
  session: 'सत्र',
  sessions: 'सत्र',
  Active: 'सक्रिय',
  Revoke: 'हटाएँ',
  'Sign Out of Account': 'खाते से साइन आउट करें',
  'Sign Out of FarmConnect?': 'FarmConnect से साइन आउट करें?',
  'You will need your mobile OTP to sign back in on this device.': 'इस डिवाइस पर फिर से लॉगिन करने के लिए मोबाइल OTP की आवश्यकता होगी।',
  'Deactivate Account': 'खाता निष्क्रिय करें',
  'Deactivate Account?': 'खाता निष्क्रिय करें?',
  'Your active listings and buyer offers will be paused until you re-verify via OTP.': 'OTP से दोबारा सत्यापन तक आपकी सक्रिय सूचियाँ और खरीदार प्रस्ताव रोक दिए जाएँगे।',
  Confirm: 'पुष्टि करें',
  'Profile photo updated': 'प्रोफ़ाइल फ़ोटो अपडेट हुई',
  'Profile & preferences saved': 'प्रोफ़ाइल और प्राथमिकताएँ सहेजी गईं',
  'Editing enabled — update fields and tap Save Changes': 'संपादन चालू है — जानकारी बदलकर बदलाव सहेजें दबाएँ',
  'Language switched to English': 'भाषा अंग्रेज़ी में बदल गई',
  'Language switched to Hindi': 'भाषा हिन्दी में बदल गई',
  'Enter a valid UPI ID (e.g. name@bank)': 'सही UPI ID दर्ज करें (जैसे name@bank)',
  'Chrome on Windows session revoked': 'Windows पर Chrome सत्र बंद किया गया',
  'Signed out safely from this session': 'इस सत्र से सुरक्षित रूप से साइन आउट किया गया',
};

export const ProfileAccountPage: React.FC = () => {
  const {
    navigate,
    language,
    setLanguage,
    isHindi,
    profile,
    updateProfile,
    revokeDevice,
    transactions,
    signOut,
    showToast,
  } = useFarmConnect();
  const t = (english: string) => (isHindi ? HINDI_COPY[english] ?? english : english);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone);
  const [district, setDistrict] = useState(profile.district);
  const [village, setVillage] = useState(profile.village);
  const [farmLocation, setFarmLocation] = useState(profile.farmLocation);
  const [farmArea, setFarmArea] = useState(profile.farmArea);
  const [businessName, setBusinessName] = useState(profile.businessName);
  const [deliveryLocations, setDeliveryLocations] = useState(profile.deliveryLocations);

  const [profileRoleTab, setProfileRoleTab] = useState<'farmer' | 'buyer'>('farmer');
  const [cropPickerOpen, setCropPickerOpen] = useState(false);

  const [upiEditOpen, setUpiEditOpen] = useState(false);
  const [upiInput, setUpiInput] = useState(profile.upiId);
  const [devicesOpen, setDevicesOpen] = useState(false);

  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    body: string;
    danger: boolean;
    onConfirm: () => void;
  } | null>(null);

  const remainingCropsToAdd = APPROVED_CROPS.filter((c) => !profile.primaryCrops.includes(c));

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        updateProfile({ avatarUrl: ev.target.result });
        showToast(t('Profile photo updated'));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = () => {
    updateProfile({
      fullName: fullName.trim() || 'Ramesh Patel',
      phone: phone.trim() || '+91 98260 44120',
      district: district.trim() || 'Indore, Madhya Pradesh',
      village: village.trim() || 'Sanwer',
      farmLocation: farmLocation.trim(),
      farmArea: farmArea.trim(),
      businessName: businessName.trim(),
      deliveryLocations: deliveryLocations.trim(),
    });
    showToast(t('Profile & preferences saved'));
  };

  const handleEditFocus = () => {
    nameInputRef.current?.focus();
    showToast(t('Editing enabled — update fields and tap Save Changes'));
  };

  const handleRemoveCrop = (crop: CropName) => {
    updateProfile({
      primaryCrops: profile.primaryCrops.filter((c) => c !== crop),
    });
    showToast(isHindi ? `${crop} हटाई गई` : `${crop} removed`);
  };

  const handleAddCrop = (crop: CropName) => {
    if (profile.primaryCrops.includes(crop)) return;
    const next = [...profile.primaryCrops, crop];
    updateProfile({ primaryCrops: next });
    if (APPROVED_CROPS.filter((c) => !next.includes(c)).length === 0) {
      setCropPickerOpen(false);
    }
    showToast(isHindi ? `${crop} आपकी फसल प्रोफ़ाइल में जोड़ी गई` : `${crop} added to your farm profile`);
  };

  const handleLanguageSelect = (code: LanguageCode, label: string) => {
    setLanguage(code);
    showToast(isHindi ? `${label} भाषा चुनी गई` : `Language set to ${label}`);
  };

  const handleSaveUpi = () => {
    const val = upiInput.trim();
    if (!val.includes('@') || val.length < 5) {
      showToast(t('Enter a valid UPI ID (e.g. name@bank)'));
      return;
    }
    updateProfile({ upiId: val });
    setUpiEditOpen(false);
    showToast(isHindi ? `मुख्य UPI ID ${val} अपडेट की गई` : `Primary UPI ID updated to ${val}`);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-background text-light-on-background">
      {/* Desktop Sidebar Navigation */}
      <aside
        aria-label={t('Account navigation')}
        className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-light-surface-container-lowest border-r border-light-outline-variant/60 min-h-screen"
      >
        <div className="p-5 border-b border-light-outline-variant/50 flex items-center gap-2.5">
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
              <span className="text-label-sm text-light-primary">{t('Farmer Portal')}</span>
            </div>
          </button>
        </div>

        <nav aria-label={t('Farmer navigation')} className="flex-1 p-3 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => navigate('/farmer')}
            className="min-h-[48px] px-3.5 rounded-md text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface flex items-center gap-3 transition-colors duration-state-change cursor-pointer"
          >
            <MaterialIcon name="dashboard" className="text-[22px]" />
            <span className="text-label-lg">{t('Dashboard')}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/create', { tab: 'farmer' })}
            className="min-h-[48px] px-3.5 rounded-md text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface flex items-center gap-3 transition-colors duration-state-change cursor-pointer"
          >
            <MaterialIcon name="add_circle" className="text-[22px]" />
            <span className="text-label-lg">{t('Create Listing')}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="min-h-[48px] px-3.5 rounded-md bg-light-secondary-container text-light-on-secondary-container flex items-center gap-3 font-semibold cursor-pointer"
          >
            <MaterialIcon name="person" className="text-[22px]" />
            <span className="text-label-lg">{t('Profile')}</span>
          </button>
        </nav>

        <div className="p-4 m-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant/50 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => {
              const next = isHindi ? 'en' : 'hi';
              setLanguage(next);
              showToast(next === 'hi' ? t('Language switched to Hindi') : t('Language switched to English'));
            }}
            className="min-h-[48px] w-full px-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low text-label-md font-semibold text-light-on-surface inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <MaterialIcon name="translate" className="text-[18px]" />
            <span>{isHindi ? 'English' : 'हिन्दी'}</span>
          </button>
          <div>
            <p className="text-label-md text-light-on-surface">{t('Need Help?')}</p>
            <p className="text-body-md text-light-on-surface-variant mt-0.5">
              {t('Toll-free Farmer Desk')}
            </p>
            <p className="font-mono text-mono-md text-light-primary mt-1">1800-120-4500</p>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-40 bg-light-surface-container-lowest border-b border-light-outline-variant/60 px-4 h-16 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex items-center gap-2.5 cursor-pointer"
        >
          <span className="w-8 h-8 rounded-md bg-light-primary text-light-on-primary flex items-center justify-center">
            <MaterialIcon name="eco" className="text-[18px]" />
          </span>
          <span className="font-headline text-title-lg text-light-on-surface">
            Profile &amp; Account
          </span>
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = isHindi ? 'en' : 'hi';
              setLanguage(next);
              showToast(next === 'hi' ? t('Language switched to Hindi') : t('Language switched to English'));
            }}
            className="min-h-[48px] px-3 rounded-md border border-light-outline-variant hover:bg-light-surface-container-low text-label-md font-semibold text-light-on-surface inline-flex items-center gap-1.5 cursor-pointer"
          >
            <MaterialIcon name="translate" className="text-[18px]" />
            <span>{isHindi ? 'English' : 'हिन्दी'}</span>
          </button>
          <button
            type="button"
            onClick={handleSaveProfile}
            className="min-h-[48px] px-3.5 rounded-md bg-light-primary text-light-on-primary text-label-md font-semibold cursor-pointer"
          >
            {t('Save')}
          </button>
        </div>
      </header>

      {/* Main Profile & Account Content */}
      <main id="profile" className="flex-1 min-w-0 p-4 md:p-6 lg:p-8 pb-24 lg:pb-12">
        <div className="max-w-5xl mx-auto flex flex-col gap-6">
          {/* Profile Header Card */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 md:p-6 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <SafeImage
                  src={profile.avatarUrl}
                  alt={`${profile.fullName} profile photograph`}
                  className="w-20 h-20 rounded-full object-cover border-2 border-light-primary"
                  fallbackIcon="person"
                />
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  aria-label={t('Update profile photo')}
                  className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-light-primary text-light-on-primary border-2 border-light-surface-container-lowest flex items-center justify-center cursor-pointer"
                >
                  <MaterialIcon name="photo_camera" className="text-[16px]" />
                </button>
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-headline text-headline-lg-mobile md:text-headline-md text-light-on-surface">
                    {profile.fullName}
                  </h1>
                  <span
                    role="status"
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container"
                  >
                    <MaterialIcon name="account_circle" className="text-[14px]" />
                    <span className="text-label-sm">{t('Account profile')}</span>
                  </span>
                </div>
                <p className="font-mono text-mono-md text-light-on-surface-variant mt-0.5">
                  {profile.phone}
                </p>
                <p className="text-body-md text-light-on-surface-variant">
                  {profile.village ? `${profile.village}${isHindi ? ' गाँव, ' : ' Village, '}` : ''}
                  {profile.district}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleEditFocus}
                className="min-h-[48px] px-5 py-2.5 rounded-md border border-light-primary text-light-primary hover:bg-light-secondary-container text-label-lg font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <MaterialIcon name="edit" className="text-[18px]" />
                <span>{t('Edit Profile')}</span>
              </button>
              <button
                type="button"
                onClick={handleSaveProfile}
                className="min-h-[48px] px-6 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-forest-green/90 text-label-lg font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <MaterialIcon name="save" className="text-[18px]" />
                <span>{t('Save Changes')}</span>
              </button>
            </div>
          </section>

          {/* Account Verification Status Strip */}
          <section aria-label={t('Account verification status')} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-light-secondary-container/60 border border-light-primary/20 rounded-lg p-4 flex items-center gap-3">
              <MaterialIcon name="smartphone" className="text-light-primary text-[24px]" />
              <div>
                <p className="text-label-md text-light-on-secondary-container font-semibold">
                  {t('Phone sign-in')}
                </p>
                <p className="text-label-sm text-light-on-secondary-container/90 font-mono">
                  {profile.phone}
                </p>
              </div>
            </div>
            <div className="bg-light-secondary-container/60 border border-light-primary/20 rounded-lg p-4 flex items-center gap-3">
              <MaterialIcon name="badge" className="text-light-primary text-[24px]" />
              <div>
                <p className="text-label-md text-light-on-secondary-container font-semibold">
                  {t('Identity verification')}
                </p>
                <p className="text-label-sm text-light-on-secondary-container/90">{t('Not configured')}</p>
              </div>
            </div>
            <div className="bg-light-secondary-container/60 border border-light-primary/20 rounded-lg p-4 flex items-center gap-3">
              <MaterialIcon name="account_balance" className="text-light-primary text-[24px]" />
              <div>
                <p className="text-label-md text-light-on-secondary-container font-semibold">
                  {t('Payout details')}
                </p>
                <p className="text-label-sm text-light-on-secondary-container/90">{t('Payment service not connected')}</p>
              </div>
            </div>
          </section>

          {/* Two-Column Settings Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              {/* Personal Information */}
              <section className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex flex-col gap-4">
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  {t('Personal Information')}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-label-md text-light-on-surface">{t('Full name')}</span>
                    <input
                      ref={nameInputRef}
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 text-body-lg text-light-on-surface focus:border-light-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-label-md text-light-on-surface">
                      {t('Mobile number (OTP Login)')}
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 font-mono text-body-lg text-light-on-surface focus:border-light-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-label-md text-light-on-surface">{t('District & State')}</span>
                    <input
                      type="text"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 text-body-lg text-light-on-surface focus:border-light-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-label-md text-light-on-surface">{t('Village / Tehsil')}</span>
                    <input
                      type="text"
                      value={village}
                      onChange={(e) => setVillage(e.target.value)}
                      className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 text-body-lg text-light-on-surface focus:border-light-primary focus:outline-none"
                    />
                  </label>
                </div>
              </section>

              {/* Farm / Buyer Role Profile Switcher */}
              <section className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="font-headline text-title-lg text-light-on-surface">
                    {t('Farm & Business Profile')}
                  </h2>
                  <div
                    role="tablist"
                    aria-label={t('Profile role view')}
                    className="inline-flex p-1 rounded-md bg-light-surface-container-low border border-light-outline-variant/60 gap-1 self-start"
                  >
                    <button
                      role="tab"
                      type="button"
                      aria-selected={profileRoleTab === 'farmer'}
                      onClick={() => setProfileRoleTab('farmer')}
                      className={`min-h-[48px] px-4 rounded-sm text-label-md font-semibold cursor-pointer whitespace-nowrap ${
                        profileRoleTab === 'farmer'
                          ? 'bg-light-primary text-light-on-primary'
                          : 'text-light-on-surface-variant'
                      }`}
                    >
                      {t('Farmer Profile')}
                    </button>
                    <button
                      role="tab"
                      type="button"
                      aria-selected={profileRoleTab === 'buyer'}
                      onClick={() => setProfileRoleTab('buyer')}
                      className={`min-h-[48px] px-4 rounded-sm text-label-md font-semibold cursor-pointer whitespace-nowrap ${
                        profileRoleTab === 'buyer'
                          ? 'bg-light-primary text-light-on-primary'
                          : 'text-light-on-surface-variant'
                      }`}
                    >
                      {t('Buyer Profile')}
                    </button>
                  </div>
                </div>

                {profileRoleTab === 'farmer' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-label-md text-light-on-surface">{t('Farm location')}</span>
                      <input
                        type="text"
                        value={farmLocation}
                        onChange={(e) => setFarmLocation(e.target.value)}
                        className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 text-body-md text-light-on-surface focus:outline-none"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="text-label-md text-light-on-surface">{t('Total farm area')}</span>
                      <input
                        type="text"
                        value={farmArea}
                        onChange={(e) => setFarmArea(e.target.value)}
                        className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 text-body-md text-light-on-surface focus:outline-none"
                      />
                    </label>
                    <div className="sm:col-span-2">
                      <span className="text-label-md text-light-on-surface block mb-2">
                        {t('Primary crops grown')}
                      </span>
                      <div className="flex flex-wrap gap-2 items-center">
                        {profile.primaryCrops.map((crop) => (
                          <span
                            key={crop}
                            className="min-h-[40px] pl-3.5 pr-2 py-1.5 rounded-full bg-light-secondary-container text-light-on-secondary-container text-label-md font-semibold inline-flex items-center gap-1.5"
                          >
                            <span>{crop}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveCrop(crop)}
                              aria-label={isHindi ? `${crop} हटाएँ` : `Remove ${crop}`}
                              className="w-6 h-6 rounded-full hover:bg-light-primary/15 inline-flex items-center justify-center text-light-on-secondary-container cursor-pointer"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                        {remainingCropsToAdd.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setCropPickerOpen((v) => !v)}
                            className="min-h-[48px] px-4 py-1.5 rounded-full border border-dashed border-light-outline text-light-primary text-label-md font-semibold cursor-pointer"
                          >
                            + {t('Add Crop')}
                          </button>
                        )}
                      </div>
                      {cropPickerOpen && remainingCropsToAdd.length > 0 && (
                        <div className="mt-3 p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant/60 flex flex-wrap gap-2">
                          {remainingCropsToAdd.map((crop) => (
                            <button
                              key={crop}
                              type="button"
                              onClick={() => handleAddCrop(crop)}
                              className="min-h-[40px] px-3 rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-label-sm font-semibold text-light-on-surface hover:border-light-primary cursor-pointer"
                            >
                              + {crop}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-label-md text-light-on-surface">
                        Business name &amp; type
                      </span>
                      <input
                        type="text"
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 text-body-md text-light-on-surface focus:outline-none"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="text-label-md text-light-on-surface">
                        {t('Delivery locations')}
                      </span>
                      <input
                        type="text"
                        value={deliveryLocations}
                        onChange={(e) => setDeliveryLocations(e.target.value)}
                        className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 text-body-md text-light-on-surface focus:outline-none"
                      />
                    </label>
                  </div>
                )}
              </section>

              {/* Language & Notification Preferences */}
              <section className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex flex-col gap-5">
                <div>
                  <h2 className="font-headline text-title-lg text-light-on-surface mb-1">
                    {t('Language Preferences')}
                  </h2>
                  <p className="text-body-md text-light-on-surface-variant mb-3">
                    {t('Choose your preferred app and SMS alert language.')}
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(
                      [
                        { code: 'en' as const, label: 'English' },
                        { code: 'hi' as const, label: 'हिन्दी (Hindi)' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => handleLanguageSelect(opt.code, opt.label)}
                        className={`min-h-[48px] px-3 rounded-md text-label-md font-semibold cursor-pointer ${
                          language === opt.code
                            ? 'border-2 border-light-primary bg-light-secondary-container text-light-on-secondary-container'
                            : 'border border-light-outline-variant text-light-on-surface hover:border-light-primary'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <hr className="border-light-surface-container-high" />

                <div>
                  <h2 className="font-headline text-title-lg text-light-on-surface mb-3">
                    {t('Notification Preferences')}
                  </h2>
                  <div className="flex flex-col gap-3">
                    <label className="flex items-center justify-between gap-3 p-3 rounded-md bg-light-surface-container-low cursor-pointer">
                      <div>
                        <span className="text-label-md text-light-on-surface block font-semibold">
                          {t('WhatsApp & SMS Order Alerts')}
                        </span>
                        <span className="text-label-sm text-light-on-surface-variant">
                          {t('Instant alerts when a buyer sends an offer or schedules pickup')}
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={profile.notifOrderAlerts}
                        onChange={(e) => {
                          updateProfile({ notifOrderAlerts: e.target.checked });
                          showToast(isHindi
                            ? `WhatsApp और SMS ऑर्डर सूचनाएँ ${e.target.checked ? 'चालू' : 'रोकी गई'}`
                            : `WhatsApp & SMS Order Alerts ${e.target.checked ? 'enabled' : 'paused'}`);
                        }}
                        className="w-5 h-5 rounded text-light-primary focus:ring-light-primary"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-3 p-3 rounded-md bg-light-surface-container-low cursor-pointer">
                      <div>
                        <span className="text-label-md text-light-on-surface block font-semibold">
                          {t('Daily Local Mandi Price Alerts')}
                        </span>
                        <span className="text-label-sm text-light-on-surface-variant">
                          {t('Morning 8:00 AM Indore APMC price update for your crops')}
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={profile.notifMandiAlerts}
                        onChange={(e) => {
                          updateProfile({ notifMandiAlerts: e.target.checked });
                          showToast(isHindi
                            ? `रोज़ाना मंडी भाव की सूचनाएँ ${e.target.checked ? 'चालू' : 'रोकी गई'}`
                            : `Daily Local Mandi Price Alerts ${e.target.checked ? 'enabled' : 'paused'}`);
                        }}
                        className="w-5 h-5 rounded text-light-primary focus:ring-light-primary"
                      />
                    </label>
                  </div>
                </div>
              </section>
            </div>

            {/* Right Column */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              {/* Payment & Payout History */}
              <section
                id="transactions"
                className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex flex-col gap-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-headline text-title-lg text-light-on-surface">
                    {t('Payment & Payout History')}
                  </h2>
                  <span className="text-label-sm text-light-on-surface-variant font-semibold">{profile.upiId ? t('UPI ID saved') : t('No payout details')}</span>
                </div>

                <div className="p-3.5 rounded-md bg-light-secondary-container/60 border border-light-primary/20 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-label-sm text-light-on-secondary-container">
                        {t('Primary Payout Account')}
                      </p>
                      <p className="font-mono text-mono-md text-light-on-secondary-container font-semibold">
                        {profile.upiId}
                      </p>
                      <p className="text-label-sm text-light-on-secondary-container/90">
                        {profile.bankLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setUpiInput(profile.upiId);
                        setUpiEditOpen((v) => !v);
                      }}
                      className="min-h-[48px] px-4 rounded-md bg-light-surface-container-lowest text-light-primary text-label-sm font-semibold cursor-pointer"
                    >
                      {t('Change')}
                    </button>
                  </div>
                  {upiEditOpen && (
                    <div className="flex items-center gap-2 pt-2 border-t border-light-primary/20">
                      <input
                        type="text"
                        value={upiInput}
                        onChange={(e) => setUpiInput(e.target.value)}
                        aria-label={t('New UPI ID')}
                        className="min-h-[48px] flex-1 min-w-0 rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 font-mono text-body-md text-light-on-surface"
                      />
                      <button
                        type="button"
                        onClick={handleSaveUpi}
                        className="min-h-[48px] px-3.5 rounded-md bg-light-primary text-light-on-primary text-label-sm font-semibold cursor-pointer"
                      >
                        {t('Update')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setUpiEditOpen(false)}
                        className="min-h-[48px] px-3 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface text-label-sm font-semibold cursor-pointer"
                      >
                        {t('Cancel')}
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-col divide-y divide-light-surface-container-high">
                  {transactions.length === 0 ? (
                    <p className="py-3 text-body-sm text-light-on-surface-variant">No payout records are available.</p>
                  ) : transactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-label-md text-light-on-surface font-semibold">
                          {tx.orderId} • {tx.crop}
                        </p>
                        <p className="text-label-sm text-light-on-surface-variant">
                          {tx.date} • {tx.method}
                        </p>
                      </div>
                      <span className="font-headline text-label-lg text-light-primary tabular-nums">
                        +₹{tx.amount.toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Security & Account Settings */}
              <section className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex flex-col gap-4">
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  {t('Security & Account')}
                </h2>

                <div className="flex flex-col gap-3">
                  <div className="p-3.5 rounded-md border border-light-outline-variant/60 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-label-md text-light-on-surface font-semibold">
                        {t('Phone sign-in')}
                      </p>
                      <p className="text-label-sm text-light-on-surface-variant">
                        {t('Additional identity and payment checks are not configured.')}
                      </p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container text-label-sm font-semibold">
                      {t('OTP sign-in')}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-md border border-light-outline-variant/60 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-label-md text-light-on-surface font-semibold">
                          {t('Active Devices')}
                        </p>
                        <p className="text-label-sm text-light-on-surface-variant">
                          {profile.devices.length} {isHindi ? 'सक्रिय' : 'active'}{' '}
                          {profile.devices.length === 1 ? t('session') : t('sessions')} • Redmi Note 12
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDevicesOpen((v) => !v)}
                        className="min-h-[48px] px-3 text-label-md text-light-primary font-semibold cursor-pointer"
                      >
                        {t('Manage')}
                      </button>
                    </div>
                    {devicesOpen && (
                      <div className="pt-2 border-t border-light-surface-container-high flex flex-col gap-2">
                        {profile.devices.map((dev) => (
                          <div
                            key={dev.id}
                            className="flex items-center justify-between gap-2 text-label-sm"
                          >
                            <span
                              className={
                                dev.isCurrent
                                  ? 'text-light-on-surface font-semibold'
                                  : 'text-light-on-surface-variant'
                              }
                            >
                              {dev.label}
                            </span>
                            {dev.isCurrent ? (
                              <span className="text-light-primary font-semibold">{t('Active')}</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  revokeDevice(dev.id);
                                  showToast(t('Chrome on Windows session revoked'));
                                }}
                                className="min-h-[40px] px-2.5 rounded border border-light-error text-light-error font-semibold cursor-pointer"
                              >
                                {t('Revoke')}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-light-surface-container-high flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmModal({
                        title: t('Sign Out of FarmConnect?'),
                        body: t('You will need your mobile OTP to sign back in on this device.'),
                        danger: false,
                        onConfirm: () => {
                          signOut();
                          showToast(t('Signed out safely from this session'));
                          window.setTimeout(() => navigate('/login'), 450);
                        },
                      })
                    }
                    className="min-h-[48px] w-full rounded-md border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low text-label-md font-semibold cursor-pointer"
                  >
                    {t('Sign Out of Account')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmModal({
                        title: t('Deactivate Account?'),
                        body: t('Your active listings and buyer offers will be paused until you re-verify via OTP.'),
                        danger: true,
                        onConfirm: () => {
                          showToast(isHindi
                            ? `खाता निष्क्रिय करने का अनुरोध भेजा गया — OTP ${profile.phone} पर भेजा गया`
                            : `Deactivation request submitted — OTP sent to ${profile.phone}`);
                        },
                      })
                    }
                    className="min-h-[48px] w-full rounded-md text-light-error hover:bg-light-error-container/30 text-label-md font-semibold cursor-pointer"
                  >
                    {t('Deactivate Account')}
                  </button>
                </div>
              </section>
            </div>
          </div>
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label={t('Mobile bottom navigation')}
        className="hidden"
      >
        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => navigate('/farmer')}
            className="min-h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-md text-light-on-surface-variant cursor-pointer"
          >
            <MaterialIcon name="dashboard" className="text-[22px]" />
            <span className="text-label-sm">{t('Dashboard')}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/create', { tab: 'farmer' })}
            className="min-h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-md text-light-on-surface-variant cursor-pointer"
          >
            <MaterialIcon name="post_add" className="text-[22px]" />
            <span className="text-label-sm">{t('Create Listing')}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="min-h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-md bg-light-secondary-container/70 text-light-primary cursor-pointer"
          >
            <MaterialIcon name="person" className="text-[22px]" />
            <span className="text-label-sm">{t('Profile')}</span>
          </button>
        </div>
      </nav>

      {/* Confirmation Modal */}
      {confirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          className="fixed inset-0 z-50 bg-light-on-surface/50 flex items-center justify-center p-4"
        >
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg max-w-md w-full p-6 shadow-xl flex flex-col gap-4">
            <h3 id="modal-title" className="font-headline text-title-lg text-light-on-surface">
              {confirmModal.title}
            </h3>
            <p className="text-body-md text-light-on-surface-variant">{confirmModal.body}</p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="min-h-[48px] px-4 rounded-md border border-light-outline-variant text-light-on-surface text-label-md font-semibold cursor-pointer"
              >
                {t('Cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = confirmModal.onConfirm;
                  setConfirmModal(null);
                  action();
                }}
                className={`min-h-[48px] px-5 rounded-md text-light-on-primary text-label-md font-semibold cursor-pointer ${
                  confirmModal.danger ? 'bg-light-error' : 'bg-light-primary'
                }`}
              >
                {t('Confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
