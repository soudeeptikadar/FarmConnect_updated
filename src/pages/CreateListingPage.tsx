import React, { useEffect, useState } from 'react';
import { MaterialIcon } from '../components/MaterialIcon';
import { SafeImage } from '../components/SafeImage';
import { useFarmConnect } from '../context/FarmConnectContext';
import { APPROVED_CROPS, CROP_META } from '../data/mockData';
import { CropName, QualityGrade } from '../types/farmconnect';
import { apiFetch } from '../lib/api';

interface MandiBenchmark {
  available: boolean;
  modalPrice?: number;
  minPrice?: number;
  maxPrice?: number;
  marketCount?: number;
  reportedDate?: string;
  source?: string;
}

async function fetchPublicMandiBenchmark(crop: CropName, location: string): Promise<MandiBenchmark> {
  const commodity: Record<CropName, string> = {
    'Desi Potato (Jyoti)': 'Potato', 'Red Nashik Onion': 'Onion', 'Sharbati Wheat': 'Wheat',
    'Basmati Rice (1121)': 'Rice', 'Hybrid Red Tomato': 'Tomato', 'Yellow Mustard (Sarson)': 'Mustard',
    'Maize (Corn)': 'Maize', Soybean: 'Soybean',
  };
  const parts = location.split(',').map((part) => part.trim()).filter(Boolean);
  const state = parts.at(-1)?.toLowerCase().startsWith('mp') ? 'Madhya Pradesh' : parts.at(-1) ?? '';
  const district = parts.length > 1 ? parts.at(-2) ?? '' : '';
  const params = new URLSearchParams({ commodity: commodity[crop], limit: '100' });
  if (state) params.set('state', state);
  if (district) params.set('district', district);
  const response = await fetch(`https://api.dharun.dev/v1/mandi?${params}`);
  if (!response.ok) throw new Error('Mandi price service is unavailable');
  const payload = await response.json() as { data?: Array<Record<string, unknown>> };
  const rows = (payload.data ?? []).flatMap((row) => {
    const value = row.modalPrice ?? row.modal_price;
    const modal = Number(String(value ?? '').replace(/,/g, ''));
    if (!Number.isFinite(modal) || modal <= 0) return [];
    const min = Number(String(row.minPrice ?? row.min_price ?? modal).replace(/,/g, ''));
    const max = Number(String(row.maxPrice ?? row.max_price ?? modal).replace(/,/g, ''));
    return [{ modal, min: Number.isFinite(min) ? min : modal, max: Number.isFinite(max) ? max : modal,
      date: String(row.arrivalDate ?? row.arrival_date ?? row.date ?? '') }];
  });
  if (!rows.length) return { available: false };
  return {
    available: true,
    modalPrice: Math.round(rows.reduce((sum, row) => sum + row.modal, 0) / rows.length),
    minPrice: Math.round(Math.min(...rows.map((row) => row.min))),
    maxPrice: Math.round(Math.max(...rows.map((row) => row.max))),
    marketCount: rows.length,
    reportedDate: rows.map((row) => row.date).filter(Boolean).sort().at(-1),
    source: 'AGMARKNET via India API (data.gov.in source)',
  };
}

function formatShortDate(val: string): string {
  if (!val) return '';
  const d = new Date(`${val}T00:00:00`);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function dateInputValue(daysFromToday = 0): string {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + daysFromToday);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const CreateListingPage: React.FC = () => {
  const {
    queryParams,
    navigate,
    isHindi,
    toggleLanguage,
    profile,
    addCropListing,
    postDemandOrder,
    showToast,
  } = useFarmConnect();

  const paramTab = queryParams.get('tab');
  const [workflowTab, setWorkflowTab] = useState<'farmer' | 'buyer'>(
    paramTab === 'buyer' ? 'buyer' : 'farmer'
  );

  useEffect(() => {
    const t = queryParams.get('tab');
    if (t === 'buyer' || t === 'farmer') {
      setWorkflowTab(t);
    }
  }, [queryParams]);

  // Farmer listing form state
  const [fCrop, setFCrop] = useState<CropName>('Desi Potato (Jyoti)');
  const [fLocation, setFLocation] = useState(() => profile.farmLocation || 'Sanwer Village, Indore, MP');
  const [fQty, setFQty] = useState('45');
  const [fUnit, setFUnit] = useState<'Quintal' | 'kg'>('Quintal');
  const [fDate, setFDate] = useState(() => dateInputValue(3));
  const [fGrade, setFGrade] = useState<QualityGrade>('Grade A');
  const [fPrice, setFPrice] = useState(String(CROP_META['Desi Potato (Jyoti)'].defaultPrice));
  const [fDesc, setFDesc] = useState('');
  const [fCustomPhoto, setFCustomPhoto] = useState<string | null>(null);
  const [mandiBenchmark, setMandiBenchmark] = useState<MandiBenchmark | null>(null);

  // Buyer demand form state
  const [bCrop, setBCrop] = useState<CropName>('Red Nashik Onion');
  const [bQty, setBQty] = useState('120');
  const [bGrade, setBGrade] = useState('Grade A or higher');
  const [bDate, setBDate] = useState(() => dateInputValue(7));
  const [bLocation, setBLocation] = useState('Market Yard, Gultekdi, Pune, Maharashtra');
  const [bPrice, setBPrice] = useState('2600');
  const [bPartialOk, setBPartialOk] = useState(true);

  const meta = CROP_META[fCrop] ?? CROP_META['Desi Potato (Jyoti)'];
  const previewImg = fCustomPhoto || meta.img;
  const fQtyNum = Number(fQty) || 0;
  const fPriceNum = Number(fPrice) || 0;
  const qtyInQtl = fUnit === 'kg' ? fQtyNum / 100 : fQtyNum;

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ crop: fCrop, location: profile.district || fLocation });
    setMandiBenchmark(null);
    apiFetch<MandiBenchmark>(`/mandi-prices?${params}`)
      .then(async (result) => {
        if (result.available) return result;
        return fetchPublicMandiBenchmark(fCrop, profile.district || fLocation).catch(() => result);
      })
      .then((result) => { if (!cancelled) setMandiBenchmark(result); })
      .catch(async () => {
        try {
          const result = await fetchPublicMandiBenchmark(fCrop, profile.district || fLocation);
          if (!cancelled) setMandiBenchmark(result);
        } catch {
          if (!cancelled) setMandiBenchmark({ available: false });
        }
      });
    return () => { cancelled = true; };
  }, [fCrop, fLocation, profile.district]);

  const handleLangToggle = () => {
    const nextHindi = !isHindi;
    toggleLanguage();
    showToast(nextHindi ? 'भाषा हिन्दी में बदली गई' : 'Language switched to English');
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        setFCustomPhoto(ev.target.result);
        showToast('Crop photo updated');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFarmerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fDate || fDate < dateInputValue()) {
      showToast('Choose an availability date that is today or later.');
      return;
    }
    const finalQtl = Math.max(1, Math.round(qtyInQtl) || 1);
    const published = await addCropListing({
      crop: fCrop,
      location: fLocation.trim() || 'Indore, MP',
      quantityQtl: finalQtl,
      grade: fGrade,
      pricePerQtl: Math.max(100, fPriceNum),
      harvestDate: fDate,
      description: fDesc.trim() || undefined,
      imageUrl: previewImg,
    });
    if (published) showToast(`Listing published: ${fQty} ${fUnit} ${fCrop}`);
  };

  const handleBuyerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bDate || bDate < dateInputValue()) {
      showToast('Choose a delivery deadline that is today or later.');
      return;
    }
    const qty = Math.max(1, Number(bQty) || 1);
    const price = Math.max(100, Number(bPrice) || 100);
    const published = await postDemandOrder({
      crop: bCrop,
      quantityQtl: qty,
      pricePerQtl: price,
      deliveryCity: bLocation.trim() || 'Pune, MH',
      gradeLabel: bGrade,
      deliveryDeadline: bDate,
    });
    if (published) showToast(`Demand order submitted: ${qty} qtl ${bCrop}`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-background text-light-on-background">
      {/* Focused Task Flow Header */}
      <header className="sticky top-0 z-40 bg-light-surface-container-lowest border-b border-light-outline-variant/60">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/farmer')}
              aria-label="Back to dashboard"
              className="w-11 h-11 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low flex items-center justify-center cursor-pointer"
            >
              <MaterialIcon name="arrow_back" className="text-[20px]" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex items-center gap-2 cursor-pointer"
            >
              <span className="w-8 h-8 rounded-md bg-light-primary text-light-on-primary flex items-center justify-center">
                <MaterialIcon name="eco" className="text-[18px]" />
              </span>
              <span className="font-headline text-title-lg text-light-on-surface">FarmConnect</span>
            </button>
          </div>

          <nav aria-label="Farmer navigation" className="hidden md:flex items-center gap-6 text-label-lg">
            <button
              type="button"
              onClick={() => navigate('/farmer')}
              className="text-light-on-surface-variant hover:text-light-primary whitespace-nowrap cursor-pointer"
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => navigate('/create')}
              className="text-light-primary font-semibold whitespace-nowrap cursor-pointer"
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

          <button
            type="button"
            onClick={handleLangToggle}
            aria-label="Switch language"
            className="min-h-[48px] px-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-low text-label-md text-light-on-surface hover:bg-light-secondary-container inline-flex items-center gap-1.5 cursor-pointer transition-colors duration-state-change whitespace-nowrap"
          >
            <MaterialIcon name="translate" className="text-[18px] text-light-primary" />
            <span>{isHindi ? 'English' : 'हिन्दी'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 md:px-6 py-6 md:py-8 pb-24 flex flex-col gap-6">
        {/* Workflow Role Switcher */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-md text-light-on-surface">
              {isHindi ? 'फसल लिस्टिंग या मांग पोस्ट करें' : 'Publish Produce or Post Demand'}
            </h1>
            <p className="text-body-md text-light-on-surface-variant mt-0.5">
              Choose your workflow below. Clear steps, minimal typing, and live mandi guidance.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Select workflow"
            className="inline-flex p-1 rounded-md bg-light-surface-container-low border border-light-outline-variant/60 gap-1 self-start"
          >
            <button
              role="tab"
              type="button"
              aria-selected={workflowTab === 'farmer'}
              onClick={() => setWorkflowTab('farmer')}
              className={`min-h-[48px] px-4 py-2 rounded-sm text-label-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                workflowTab === 'farmer'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              {isHindi ? 'किसान: फसल लिस्टिंग' : 'Farmer: Create Listing'}
            </button>
            <button
              role="tab"
              type="button"
              aria-selected={workflowTab === 'buyer'}
              onClick={() => setWorkflowTab('buyer')}
              className={`min-h-[48px] px-4 py-2 rounded-sm text-label-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                workflowTab === 'buyer'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              {isHindi ? 'खरीदार: मांग पोस्ट करें' : 'Buyer: Post Demand'}
            </button>
          </div>
        </section>

        {workflowTab === 'farmer' ? (
          <section role="tabpanel" className="flex flex-col gap-6">
            {/* Step Progress Indicator */}
            <div className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-light-primary text-light-on-primary text-label-md font-semibold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div className="min-w-0">
                    <p className="text-label-md text-light-primary font-semibold">
                      Crop &amp; Photos
                    </p>
                    <p className="text-label-sm text-light-on-surface-variant hidden sm:block">
                      Select crop &amp; upload
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-light-secondary-container text-light-on-secondary-container text-label-md font-semibold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <div className="min-w-0">
                    <p className="text-label-md text-light-on-surface font-semibold">
                      Quantity &amp; Grade
                    </p>
                    <p className="text-label-sm text-light-on-surface-variant hidden sm:block">
                      Weight, grade &amp; date
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-light-surface-container-high text-light-on-surface-variant text-label-md font-semibold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <div className="min-w-0">
                    <p className="text-label-md text-light-on-surface-variant font-semibold">
                      Price &amp; Publish
                    </p>
                    <p className="text-label-sm text-light-on-surface-variant hidden sm:block">
                      Mandi check &amp; preview
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Farmer Form */}
              <form
                onSubmit={handleFarmerSubmit}
                className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 md:p-6 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex flex-col gap-6"
              >
                {/* Step 1 */}
                <div className="flex flex-col gap-4">
                  <h2 className="font-headline text-title-lg text-light-on-surface">
                    1. Crop &amp; Photographs
                  </h2>

                  <div>
                    <span className="text-label-md text-light-on-surface block mb-2">
                      Upload crop photographs (clear daylight photos get 2x faster offers)
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="relative h-28 rounded-md overflow-hidden border border-light-primary">
                        <SafeImage
                          src={previewImg}
                          alt="Uploaded crop photo"
                          className="w-full h-full object-cover"
                          fallbackLabel={fCrop}
                        />
                        <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-full bg-light-surface-container-lowest/95 text-light-primary text-label-sm">
                          Cover Photo
                        </span>
                      </div>
                      <label className="h-28 rounded-md border-2 border-dashed border-light-outline-variant bg-light-surface-container-low hover:border-light-primary flex flex-col items-center justify-center gap-1 cursor-pointer text-light-on-surface-variant">
                        <MaterialIcon name="add_a_photo" className="text-[24px] text-light-primary" />
                        <span className="text-label-sm">Add photo</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoUpload}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-label-md text-light-on-surface">Select crop</span>
                      <select
                        value={fCrop}
                        onChange={(e) => {
                          const crop = e.target.value as CropName;
                          setFCrop(crop);
                          setFCustomPhoto(null);
                          setFPrice(String(CROP_META[crop].defaultPrice));
                        }}
                        className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 text-body-lg text-light-on-surface focus:border-light-primary focus:outline-none"
                      >
                        {APPROVED_CROPS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-1.5">
                      <span className="text-label-md text-light-on-surface">
                        Farm / Mandi location
                      </span>
                      <input
                        type="text"
                        value={fLocation}
                        onChange={(e) => setFLocation(e.target.value)}
                        className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 text-body-lg text-light-on-surface focus:border-light-primary focus:outline-none"
                      />
                    </label>
                  </div>
                </div>

                <hr className="border-light-surface-container-high" />

                {/* Step 2 */}
                <div className="flex flex-col gap-4">
                  <h2 className="font-headline text-title-lg text-light-on-surface">
                    2. Quantity, Grade &amp; Availability
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <span className="text-label-md text-light-on-surface">
                        Available quantity
                      </span>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={1}
                          inputMode="numeric"
                          value={fQty}
                          onChange={(e) => setFQty(e.target.value)}
                          className="min-h-[48px] flex-1 rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 text-body-lg font-mono text-light-on-surface focus:border-light-primary focus:outline-none"
                        />
                        <select
                          value={fUnit}
                          onChange={(e) => setFUnit(e.target.value as 'Quintal' | 'kg')}
                          aria-label="Quantity unit"
                          className="min-h-[48px] w-32 rounded-md border border-light-outline-variant bg-light-surface-container-low px-3 text-label-lg text-light-on-surface focus:border-light-primary focus:outline-none"
                        >
                          <option value="Quintal">Quintal</option>
                          <option value="kg">kg</option>
                        </select>
                      </div>
                      <span className="text-label-sm text-light-on-surface-variant">
                        {fUnit === 'Quintal'
                          ? `1 Quintal = 100 kg (${fQtyNum} qtl = ${(fQtyNum * 100).toLocaleString('en-IN')} kg)`
                          : `${fQtyNum} kg = ${(fQtyNum / 100).toFixed(2)} Quintals`}
                      </span>
                    </div>

                    <label className="flex flex-col gap-1.5">
                      <span className="text-label-md text-light-on-surface">
                        Harvest / Available date
                      </span>
                      <input
                        type="date"
                        min={dateInputValue()}
                        value={fDate}
                        onChange={(e) => setFDate(e.target.value)}
                        className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 text-body-lg text-light-on-surface focus:border-light-primary focus:outline-none"
                      />
                    </label>
                  </div>

                  {/* Quality Grade A/B/C */}
                  <div>
                    <span className="text-label-md text-light-on-surface block mb-2">
                      Select quality grade
                    </span>
                    <div className="grid grid-cols-3 gap-3">
                      {(
                        [
                          { grade: 'Grade A' as const, desc: 'Uniform, export quality' },
                          { grade: 'Grade B' as const, desc: 'Standard mandi quality' },
                          { grade: 'Grade C' as const, desc: 'Processing / mixed size' },
                        ] as const
                      ).map((g) => (
                        <button
                          key={g.grade}
                          type="button"
                          onClick={() => setFGrade(g.grade)}
                          className={`min-h-[52px] px-3 py-2 rounded-md text-left cursor-pointer ${
                            fGrade === g.grade
                              ? 'border-2 border-light-primary bg-light-secondary-container text-light-on-secondary-container'
                              : 'border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:border-light-primary'
                          }`}
                        >
                          <span className="block text-label-lg font-semibold">{g.grade}</span>
                          <span
                            className={`block text-label-sm ${
                              fGrade === g.grade ? 'opacity-85' : 'text-light-on-surface-variant'
                            }`}
                          >
                            {g.desc}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <hr className="border-light-surface-container-high" />

                {/* Step 3 */}
                <div className="flex flex-col gap-4">
                  <h2 className="font-headline text-title-lg text-light-on-surface">
                    3. Asking Price &amp; Notes
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-label-md text-light-on-surface">
                        Asking price per quintal (₹)
                      </span>
                      <div className="relative flex items-center">
                        <span className="absolute left-3.5 font-headline text-title-md text-light-primary">
                          ₹
                        </span>
                        <input
                          type="number"
                          min={100}
                          inputMode="numeric"
                          value={fPrice}
                          onChange={(e) => setFPrice(e.target.value)}
                          className="min-h-[48px] w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest pl-8 pr-4 text-body-lg font-mono text-light-on-surface focus:border-light-primary focus:outline-none"
                        />
                      </div>
                      <span className="text-label-sm text-light-secondary flex items-center gap-1">
                        <MaterialIcon name="check_circle" className="text-[15px]" />
                        Fair price: direct farm-gate rate
                      </span>
                    </label>

                    <div className="bg-light-secondary-container/70 border border-light-primary/20 rounded-md p-3.5">
                      <div className="flex items-center gap-2 mb-1">
                        <MaterialIcon name="query_stats" className="text-[18px] text-light-primary" />
                        <span className="text-label-md text-light-on-secondary-container font-semibold">
                          {mandiBenchmark?.available ? 'AGMARKNET mandi benchmark' : 'Mandi benchmark status'}
                        </span>
                      </div>
                      <p className="font-headline text-title-lg text-light-primary tabular-nums">
                        {mandiBenchmark?.available && mandiBenchmark.minPrice && mandiBenchmark.maxPrice
                          ? `₹${mandiBenchmark.minPrice.toLocaleString('en-IN')} – ₹${mandiBenchmark.maxPrice.toLocaleString('en-IN')} / qtl`
                          : 'Live price data unavailable'}
                      </p>
                      <p className="text-label-sm text-light-on-secondary-container/90 mt-0.5">
                        {mandiBenchmark?.available
                          ? `Modal ₹${mandiBenchmark.modalPrice?.toLocaleString('en-IN')}/qtl • ${mandiBenchmark.marketCount} markets • reported ${mandiBenchmark.reportedDate || 'date unavailable'} • ${mandiBenchmark.source || 'AGMARKNET'}`
                          : 'No recent mandi records are available for this crop and area. Your offer price is your own.'}
                      </p>
                    </div>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-label-md text-light-on-surface">
                      Optional description
                    </span>
                    <textarea
                      rows={2}
                      value={fDesc}
                      onChange={(e) => setFDesc(e.target.value)}
                      placeholder="e.g., Freshly dug, dry soil-free, packed in 50 kg jute bags. Pickup available at Sanwer road."
                      className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:outline-none"
                    />
                  </label>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <button
                    type="submit"
                    className="min-h-[52px] flex-1 px-6 py-3 rounded-md bg-light-primary text-light-on-primary hover:bg-forest-green/90 text-label-lg font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <MaterialIcon name="publish" className="text-[20px]" />
                    <span>{isHindi ? 'लिस्टिंग प्रकाशित करें' : 'Publish Listing'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => showToast(`Draft saved for ${fCrop}`)}
                    className="min-h-[52px] px-5 py-3 rounded-md border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low text-label-lg cursor-pointer"
                  >
                    Save Draft
                  </button>
                </div>
              </form>

              {/* Live Farmer Listing Preview */}
              <aside className="lg:col-span-4 flex flex-col gap-4">
                <div className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 shadow-[0_2px_8px_rgba(32,40,32,0.04)]">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-headline text-title-md text-light-on-surface">
                      Live Listing Preview
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container text-label-sm">
                      Buyer View
                    </span>
                  </div>

                  <article className="border border-light-outline-variant/60 rounded-md overflow-hidden">
                    <div className="relative h-40 bg-light-surface-container">
                      <SafeImage
                        src={previewImg}
                        alt="Preview crop"
                        className="w-full h-full object-cover"
                        fallbackLabel={fCrop}
                      />
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-light-surface-container-lowest text-light-primary text-label-sm font-semibold">
                        {fGrade}
                      </span>
                    </div>
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="font-headline text-title-md text-light-on-surface">
                            {fCrop}
                          </h4>
                          <p className="text-body-md text-light-on-surface-variant">
                            {profile.fullName} • {fLocation}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-headline text-title-lg text-light-primary tabular-nums">
                            ₹{fPriceNum.toLocaleString('en-IN')}
                          </span>
                          <p className="text-label-sm text-light-on-surface-variant">/ quintal</p>
                        </div>
                      </div>
                      <div className="mt-3 pt-2.5 border-t border-light-surface-container-high flex items-center justify-between text-label-sm">
                        <span className="text-light-on-surface-variant">
                          {fQtyNum} {fUnit} • Ready {formatShortDate(fDate)}
                        </span>
                        <span className="text-light-secondary font-semibold tabular-nums">
                          Est. Total: ₹{Math.round(qtyInQtl * fPriceNum).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  </article>
                </div>
              </aside>
            </div>
          </section>
        ) : (
          <section role="tabpanel" className="flex flex-col gap-6">
            {/* Step Progress Indicator */}
            <div className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-light-primary text-light-on-primary text-label-md font-semibold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div className="min-w-0">
                    <p className="text-label-md text-light-primary font-semibold">
                      Crop &amp; Quantity
                    </p>
                    <p className="text-label-sm text-light-on-surface-variant hidden sm:block">
                      Required volume &amp; grade
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-light-secondary-container text-light-on-secondary-container text-label-md font-semibold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <div className="min-w-0">
                    <p className="text-label-md text-light-on-surface font-semibold">
                      Delivery Details
                    </p>
                    <p className="text-label-sm text-light-on-surface-variant hidden sm:block">
                      City &amp; deadline
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-light-surface-container-high text-light-on-surface-variant text-label-md font-semibold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <div className="min-w-0">
                    <p className="text-label-md text-light-on-surface-variant font-semibold">
                      Price &amp; Submit
                    </p>
                    <p className="text-label-sm text-light-on-surface-variant hidden sm:block">
                      Target rate &amp; preview
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleBuyerSubmit}
                className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 md:p-6 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex flex-col gap-6"
              >
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Post Bulk Buyer Demand Order
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-label-md text-light-on-surface">Required crop</span>
                    <select
                      value={bCrop}
                      onChange={(e) => setBCrop(e.target.value as CropName)}
                      className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 text-body-lg text-light-on-surface focus:border-light-primary focus:outline-none"
                    >
                      {APPROVED_CROPS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-label-md text-light-on-surface">
                      Required quantity (Quintals)
                    </span>
                    <input
                      type="number"
                      min={1}
                      inputMode="numeric"
                      value={bQty}
                      onChange={(e) => setBQty(e.target.value)}
                      className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 text-body-lg font-mono text-light-on-surface focus:border-light-primary focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-label-md text-light-on-surface">
                      Minimum acceptable grade
                    </span>
                    <select
                      value={bGrade}
                      onChange={(e) => setBGrade(e.target.value)}
                      className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 text-body-lg text-light-on-surface focus:border-light-primary focus:outline-none"
                    >
                      <option>Grade A or higher</option>
                      <option>Grade B or higher</option>
                      <option>Any Grade (A/B/C)</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-label-md text-light-on-surface">Delivery deadline</span>
                    <input
                      type="date"
                      min={dateInputValue()}
                      value={bDate}
                      onChange={(e) => setBDate(e.target.value)}
                      className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 text-body-lg text-light-on-surface focus:border-light-primary focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 sm:col-span-2">
                    <span className="text-label-md text-light-on-surface">Delivery location</span>
                    <input
                      type="text"
                      value={bLocation}
                      onChange={(e) => setBLocation(e.target.value)}
                      className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3.5 text-body-lg text-light-on-surface focus:border-light-primary focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-label-md text-light-on-surface">
                      Offered price per quintal (₹)
                    </span>
                    <div className="relative flex items-center">
                      <span className="absolute left-3.5 font-headline text-title-md text-light-primary">
                        ₹
                      </span>
                      <input
                        type="number"
                        min={100}
                        inputMode="numeric"
                        value={bPrice}
                        onChange={(e) => setBPrice(e.target.value)}
                        className="min-h-[48px] w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest pl-8 pr-4 text-body-lg font-mono text-light-on-surface focus:border-light-primary focus:outline-none"
                      />
                    </div>
                  </label>

                  <div className="flex items-center gap-3 p-3.5 rounded-md bg-light-secondary-container/60 border border-light-primary/20">
                    <input
                      id="partial-ok"
                      type="checkbox"
                      checked={bPartialOk}
                      onChange={(e) => setBPartialOk(e.target.checked)}
                      className="w-5 h-5 rounded text-light-primary focus:ring-light-primary"
                    />
                    <label
                      htmlFor="partial-ok"
                      className="text-body-md text-light-on-secondary-container font-medium cursor-pointer"
                    >
                      Allow partial farmer offers (min 15 quintals per farmer)
                    </label>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <button
                    type="submit"
                    className="min-h-[52px] flex-1 px-6 py-3 rounded-md bg-light-primary text-light-on-primary hover:bg-forest-green/90 text-label-lg font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <MaterialIcon name="send" className="text-[20px]" />
                    <span>{isHindi ? 'मांग ऑर्डर सबमिट करें' : 'Submit Demand Order'}</span>
                  </button>
                </div>
              </form>

              {/* Live Buyer Demand Preview */}
              <aside className="lg:col-span-4">
                <div className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 shadow-[0_2px_8px_rgba(32,40,32,0.04)]">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-headline text-title-md text-light-on-surface">
                      Live Demand Preview
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-light-tertiary-container text-light-on-tertiary-container text-label-sm">
                      Farmer View
                    </span>
                  </div>
                  <article className="border border-light-outline-variant/60 rounded-md p-4 flex flex-col gap-3 bg-light-surface-container-low/40">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block px-2 py-0.5 rounded-full bg-light-tertiary-container text-light-on-tertiary-container text-label-sm mb-1.5">
                          Deadline: {formatShortDate(bDate)}
                        </span>
                        <h4 className="font-headline text-title-md text-light-on-surface">
                          {bQty} Quintals {bCrop}
                        </h4>
                        <p className="text-body-md text-light-on-surface-variant">{bLocation}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-headline text-title-lg text-light-primary tabular-nums">
                          ₹{(Number(bPrice) || 0).toLocaleString('en-IN')}
                        </span>
                        <p className="text-label-sm text-light-on-surface-variant">/ quintal</p>
                      </div>
                    </div>
                    <div className="text-body-md text-light-on-surface-variant bg-light-surface-container-lowest rounded-sm px-3 py-2 border border-light-outline-variant/40">
                      {bGrade} • {bPartialOk ? 'Partial offers allowed' : 'Full lot only'}
                    </div>
                  </article>
                </div>
              </aside>
            </div>
          </section>
        )}
      </main>
    </div>
  );
};
