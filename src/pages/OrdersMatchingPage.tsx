import React, { useEffect, useMemo, useState } from 'react';
import { MaterialIcon } from '../components/MaterialIcon';
import { useFarmConnect } from '../context/FarmConnectContext';
import { OrderStatus } from '../types/farmconnect';

type FilterStatus = 'all' | OrderStatus;

export const OrdersMatchingPage: React.FC = () => {
  const {
    navigate,
    queryParams,
    isHindi,
    toggleLanguage,
    currentRole,
    orders,
    buyerListingOffers,
    updateBuyerListingOfferStatus,
    updateOfferStatus,
    submitFarmerOfferToOrder,
    requestSmartMatch,
    dispatchBuyerDemand,
    confirmOrderDeliveryOtp,
    showToast,
  } = useFarmConnect();

  const [accountView, setAccountView] = useState<'buyer' | 'farmer'>('buyer');
  const [adminSection, setAdminSection] = useState<'demands' | 'marketplace'>(() =>
    queryParams.get('section') === 'marketplace' ? 'marketplace' : 'demands'
  );
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string>(orders[0]?.id ?? 'FC-ORD-4829');
  const [quickOfferQty, setQuickOfferQty] = useState('45');
  const [quickOfferPrice, setQuickOfferPrice] = useState('2590');
  const [otpInput, setOtpInput] = useState('');

  useEffect(() => {
    setAdminSection(queryParams.get('section') === 'marketplace' ? 'marketplace' : 'demands');
  }, [queryParams]);

  const counts = useMemo(() => {
    const map: Record<FilterStatus, number> = {
      all: orders.length,
      pending: 0,
      partly: 0,
      filled: 0,
      transit: 0,
      completed: 0,
    };
    orders.forEach((o) => {
      map[o.status] = (map[o.status] || 0) + 1;
    });
    return map;
  }, [orders]);
  const pendingDemandOffers = orders.reduce(
    (total, order) => total + order.offers.filter((offer) => offer.status === 'submitted').length,
    0
  );
  const pendingListingOffers = buyerListingOffers.filter((offer) => offer.status === 'pending').length;
  const activeDeliveries = orders.filter((order) => order.status === 'transit').length;

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'all') return orders;
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  const selectedOrder =
    orders.find((o) => o.id === selectedOrderId) ?? filteredOrders[0] ?? orders[0];

  const demandQty = selectedOrder?.demandQtl ?? 0;
  const acceptedQty = selectedOrder?.acceptedQtl ?? 0;
  const activeOffers = selectedOrder?.offers.filter((offer) => offer.status !== 'rejected') ?? [];
  const offeredQty = activeOffers
    .reduce((total, offer) => total + offer.quantityQtl, 0) ?? 0;
  const remainingQty = Math.max(0, demandQty - offeredQty);
  const fulfillmentPct = demandQty > 0 ? Math.round((acceptedQty / demandQty) * 100) : 0;
  const deliveryStages = [
    { label: 'Demand posted', note: 'Buyer request recorded', done: true, icon: 'assignment_turned_in' },
    { label: 'Farmer matched', note: acceptedQty > 0 ? `${acceptedQty} / ${demandQty} qtl approved` : `${selectedOrder?.offers.filter((offer) => offer.status === 'submitted').length ?? 0} offers awaiting review`, done: acceptedQty > 0, icon: 'handshake' },
    { label: 'Dispatch', note: selectedOrder?.status === 'transit' || selectedOrder?.status === 'completed' ? 'Shipment in progress or complete' : 'Waiting for dispatch', done: selectedOrder?.status === 'transit' || selectedOrder?.status === 'completed', icon: 'local_shipping' },
    { label: 'Delivered', note: selectedOrder?.deliveredViaOtp ? 'OTP confirmed' : 'Awaiting delivery confirmation', done: Boolean(selectedOrder?.deliveredViaOtp), icon: 'task_alt' },
  ];

  const handleLangToggle = () => {
    const nextHindi = !isHindi;
    toggleLanguage();
    showToast(nextHindi ? 'भाषा हिन्दी में बदली गई' : 'Language switched to English');
  };

  const handleQuickOfferSubmit = () => {
    if (!selectedOrder) return;
    const qty = Number(quickOfferQty);
    const price = Number(quickOfferPrice);
    if (!qty || qty <= 0 || !price || price <= 0) {
      showToast('Enter a valid quantity and price');
      return;
    }
    submitFarmerOfferToOrder(selectedOrder.id, qty, price);
    showToast(`Offer submitted (${qty} qtl @ ₹${price.toLocaleString('en-IN')}/qtl) for Buyer review`);
  };

  const handleDispatch = () => {
    if (selectedOrder) void dispatchBuyerDemand(selectedOrder.id);
  };

  const handleConfirmDelivery = () => {
    if (!selectedOrder) return;
    void confirmOrderDeliveryOtp(selectedOrder.id, otpInput).then((confirmed) => {
      if (confirmed) setOtpInput('');
    });
  };

  const getStatusBadgeClasses = (status: OrderStatus) => {
    if (status === 'partly') {
      return 'bg-light-tertiary-container text-light-on-tertiary-container';
    }
    if (status === 'transit' || status === 'completed' || status === 'filled') {
      return 'bg-light-secondary-container text-light-on-secondary-container';
    }
    return 'bg-light-surface-container-high text-light-on-surface-variant';
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-background text-light-on-background">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-light-surface-container-lowest border-b border-light-outline-variant/60">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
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
              <span className="text-label-sm text-light-primary hidden sm:block">Admin Portal</span>
            </div>
          </button>

          <nav aria-label="Administrator navigation" className="hidden md:flex items-center gap-6">
            <button
              type="button"
              onClick={() => navigate('/orders')}
              className="text-label-lg text-light-primary font-semibold whitespace-nowrap cursor-pointer"
            >
              Orders &amp; Matching
            </button>
            <button
              type="button"
              onClick={() => navigate('/marketplace')}
              className="text-label-lg text-light-on-surface-variant hover:text-light-primary whitespace-nowrap cursor-pointer"
            >
              Marketplace
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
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
        </div>
      </header>

      <main
        id="orders"
        className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-6 pb-20 flex flex-col gap-6"
      >
        {/* Page Header & Status Tabs */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-md text-light-on-surface">
                {isHindi ? 'ऑर्डर, स्मार्ट मिलान और डिलीवरी' : 'Orders, Smart Matching & Delivery'}
              </h1>
              <p className="text-body-md text-light-on-surface-variant mt-0.5">
                {currentRole === 'admin'
                  ? 'Review buyer demands, farmer offers, direct listing transactions, and delivery progress.'
                  : 'Track farmer offers and order progress. Payments happen outside FarmConnect.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
              {currentRole !== 'admin' && <div
                role="tablist"
                aria-label="Account view switcher"
                className="inline-flex p-1 rounded-md bg-light-surface-container-low border border-light-outline-variant/60 gap-1"
              >
                <button
                  role="tab"
                  type="button"
                  aria-selected={accountView === 'buyer'}
                  onClick={() => {
                    setAccountView('buyer');
                    showToast('Switched to Buyer View — review active demand offers');
                  }}
                  className={`min-h-[44px] px-3.5 rounded-sm text-label-md font-semibold cursor-pointer whitespace-nowrap ${
                    accountView === 'buyer'
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant'
                  }`}
                >
                  Buyer View
                </button>
                <button
                  role="tab"
                  type="button"
                  aria-selected={accountView === 'farmer'}
                  onClick={() => {
                    setAccountView('farmer');
                    showToast('Switched to Farmer View — submit partial offers');
                  }}
                  className={`min-h-[44px] px-3.5 rounded-sm text-label-md font-semibold cursor-pointer whitespace-nowrap ${
                    accountView === 'farmer'
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant'
                  }`}
                >
                  Farmer View
                </button>
              </div>}
              <span className="px-3 py-2 rounded-full bg-light-secondary-container text-light-on-secondary-container text-label-md font-semibold tabular-nums">
                {orders.length} Buyer Demand Orders
              </span>
            </div>
          </div>

          {/* Order Status Tabs */}
          {(currentRole !== 'admin' || adminSection === 'demands') && <div
            role="tablist"
            aria-label="Order status filters"
            className="flex items-center gap-2 overflow-x-auto pb-1"
          >
            {(
              [
                { key: 'all', label: `All Orders (${counts.all})` },
                { key: 'pending', label: `Pending (${counts.pending})` },
                { key: 'partly', label: `Partly Filled (${counts.partly})` },
                { key: 'filled', label: `Filled (${counts.filled})` },
                { key: 'transit', label: `In Transit (${counts.transit})` },
                { key: 'completed', label: `Completed (${counts.completed})` },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.key)}
                  className={`min-h-[48px] px-4 py-2 rounded-full text-label-md font-semibold shrink-0 cursor-pointer transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>}
        </section>

        {currentRole === 'admin' && (
          <>
            <section aria-label="Transaction overview" className="grid grid-cols-2 xl:grid-cols-4 gap-3">
              {[
                { label: 'Buyer demands', value: orders.length, icon: 'inventory_2' },
                { label: 'Farmer offers to review', value: pendingDemandOffers, icon: 'rate_review' },
                { label: 'Listing offers to review', value: pendingListingOffers, icon: 'handshake' },
                { label: 'In transit', value: activeDeliveries, icon: 'local_shipping' },
              ].map((item) => (
                <article key={item.label} className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-label-md text-light-on-surface-variant">{item.label}</span>
                    <MaterialIcon name={item.icon} className="text-[20px] text-light-primary" />
                  </div>
                  <p className="mt-2 font-headline text-headline-sm text-light-on-surface tabular-nums">{item.value}</p>
                </article>
              ))}
            </section>

            <div role="tablist" aria-label="Transaction type" className="flex flex-wrap gap-2 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-2">
              <button type="button" role="tab" aria-selected={adminSection === 'demands'} onClick={() => setAdminSection('demands')} className={`min-h-[44px] rounded-md px-4 text-label-md font-semibold ${adminSection === 'demands' ? 'bg-light-primary text-light-on-primary' : 'text-light-on-surface-variant hover:bg-light-surface-container-low'}`}>
                Bulk buyer demands <span className="ml-1 tabular-nums">{orders.length}</span>
              </button>
              <button type="button" role="tab" aria-selected={adminSection === 'marketplace'} onClick={() => setAdminSection('marketplace')} className={`min-h-[44px] rounded-md px-4 text-label-md font-semibold ${adminSection === 'marketplace' ? 'bg-light-primary text-light-on-primary' : 'text-light-on-surface-variant hover:bg-light-surface-container-low'}`}>
                Marketplace offers <span className="ml-1 tabular-nums">{buyerListingOffers.length}</span>
                {pendingListingOffers > 0 && <span className="ml-2 rounded-full bg-light-error-container px-2 py-0.5 text-light-error">{pendingListingOffers} pending</span>}
              </button>
            </div>
          </>
        )}

        {currentRole === 'admin' && adminSection === 'marketplace' && (
          <section aria-labelledby="marketplace-transactions-title" className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4 md:p-5 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="marketplace-transactions-title" className="font-headline text-title-lg text-light-on-surface">Marketplace Listing Transactions</h2>
                <p className="text-body-sm text-light-on-surface-variant">Buyer offers sent directly to farmers for listed crops.</p>
              </div>
              <span className="px-3 py-1.5 rounded-full bg-light-secondary-container text-light-on-secondary-container text-label-md font-semibold">{buyerListingOffers.length} transactions</span>
            </div>
            {buyerListingOffers.length === 0 ? (
              <p className="rounded-md bg-light-surface-container-low p-4 text-body-sm text-light-on-surface-variant">No marketplace listing offers have been sent yet.</p>
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                {buyerListingOffers.map((offer) => (
                  <article key={offer.id} className="rounded-md border border-light-outline-variant p-4 flex flex-col gap-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-title-sm font-semibold text-light-on-surface">{offer.crop}</h3>
                        <p className="text-body-sm text-light-on-surface-variant">{offer.buyerName} → {offer.farmerName}</p>
                        {offer.location && <p className="text-label-sm text-light-on-surface-variant">Farm location: {offer.location}</p>}
                      </div>
                      <span className="rounded-full bg-light-surface-container-high px-2.5 py-1 text-label-sm font-semibold capitalize text-light-on-surface-variant">{offer.status}</span>
                    </div>
                    <p className="text-body-md text-light-on-surface">{offer.quantityQtl} qtl at ₹{offer.pricePerQtl.toLocaleString('en-IN')} / qtl</p>
                    <p className="text-label-sm text-light-on-surface-variant">Offer ID: {offer.id} · {new Date(offer.createdAt).toLocaleString()}</p>
                    {offer.status === 'pending' && (
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => updateBuyerListingOfferStatus(offer.id, 'accepted')} className="min-h-[40px] rounded-md bg-light-primary px-3.5 text-label-md font-semibold text-light-on-primary">Approve offer</button>
                        <button type="button" onClick={() => updateBuyerListingOfferStatus(offer.id, 'rejected')} className="min-h-[40px] rounded-md border border-light-outline-variant px-3.5 text-label-md font-semibold text-light-on-surface">Reject offer</button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Two-Column Master-Detail Layout */}
        {(currentRole !== 'admin' || adminSection === 'demands') && <>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Order Summary Cards */}
          <section aria-label="Order summary list" className="lg:col-span-5 flex flex-col gap-3">
            {filteredOrders.length > 0 ? (
              filteredOrders.map((order) => {
                const isSelected = selectedOrder?.id === order.id;
                const pct =
                  order.demandQtl > 0
                    ? Math.round((order.acceptedQtl / order.demandQtl) * 100)
                    : 0;
                return (
                  <article
                    key={order.id}
                    onClick={() => setSelectedOrderId(order.id)}
                    className={`bg-light-surface-container-lowest rounded-lg p-4 flex flex-col gap-3 cursor-pointer transition-colors ${
                      isSelected
                        ? 'border-2 border-light-primary shadow-[0_2px_8px_rgba(32,40,32,0.06)]'
                        : 'border border-light-outline-variant/60 hover:border-light-primary/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className={`font-mono text-mono-md ${
                            isSelected ? 'text-light-primary' : 'text-light-on-surface-variant'
                          }`}
                        >
                          {order.id}
                        </span>
                        <h2 className="font-headline text-title-md text-light-on-surface mt-0.5">
                          {order.crop} ({order.gradeLabel})
                        </h2>
                        <p className="text-body-md text-light-on-surface-variant">
                          {order.buyerName}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-label-sm font-semibold shrink-0 ${getStatusBadgeClasses(
                          order.status
                        )}`}
                      >
                        {order.statusLabel}
                      </span>
                    </div>

                    {(order.status === 'partly' ||
                      order.status === 'transit' ||
                      order.status === 'filled') && (
                      <div>
                        <div className="flex items-center justify-between text-label-sm mb-1">
                          <span className="text-light-on-surface-variant tabular-nums">
                            Accepted: {order.acceptedQtl} / {order.demandQtl} Quintals
                          </span>
                          <span className="text-light-primary font-semibold tabular-nums">
                            {pct}%
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-light-surface-container-high overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              order.status === 'transit' ? 'bg-fresh-green' : 'bg-light-primary'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-light-surface-container-high text-label-sm">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          order.status === 'completed'
                            ? 'text-light-secondary'
                            : order.status === 'pending' && order.escrowStatus.includes('Refunded')
                              ? 'text-light-on-surface-variant'
                              : 'text-light-primary'
                        }`}
                      >
                        <MaterialIcon
                          name={
                            order.status === 'completed'
                              ? 'check_circle'
                              : order.escrowStatus.includes('Refunded')
                                ? 'replay'
                                : 'lock'
                          }
                          className="text-[16px]"
                        />
                        {order.escrowStatus.replace('Escrow ', '')}
                      </span>
                      <span className="text-light-on-surface-variant tabular-nums">
                        {order.etaLabel
                          ? order.etaLabel
                          : order.status === 'completed' || order.status === 'pending'
                            ? `${order.acceptedQtl} / ${order.demandQtl} qtl`
                            : `Target: ₹${order.pricePerQtl.toLocaleString('en-IN')}/qtl`}
                      </span>
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-6 text-center text-body-md text-light-on-surface-variant">
                No orders in this status right now.
              </div>
            )}
          </section>

          {/* Right Column: Selected Order Details */}
          {selectedOrder && (
            <section aria-label="Selected order details" className="lg:col-span-7 flex flex-col gap-5">
              {/* Order Fulfillment & Payment Summary */}
              <div className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-mono-md text-light-primary">
                        {selectedOrder.id}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-label-sm font-semibold ${getStatusBadgeClasses(
                          selectedOrder.status
                        )}`}
                      >
                        {selectedOrder.statusLabel}
                      </span>
                    </div>
                    <h2 className="font-headline text-headline-md text-light-on-surface mt-1">
                      {selectedOrder.demandQtl} Quintals {selectedOrder.crop}
                    </h2>
                  </div>
                  <div className="text-left sm:text-right">
                    <span className="font-headline text-title-lg text-light-primary tabular-nums">
                      ₹{selectedOrder.pricePerQtl.toLocaleString('en-IN')} / qtl
                    </span>
                    <p className="text-label-sm text-light-on-surface-variant">
                      Delivery: {selectedOrder.deliveryCity}
                    </p>
                  </div>
                </div>

                {/* Demand vs Accepted Progress Bar */}
                <div className="bg-light-surface-container-low rounded-md p-4 border border-light-outline-variant/40">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
                    <div>
                      <span className="text-label-sm text-light-on-surface-variant block">
                        Requested
                      </span>
                      <span className="font-headline text-title-md text-light-on-surface tabular-nums">
                        {demandQty} qtl
                      </span>
                    </div>
                    <div>
                      <span className="text-label-sm text-light-on-surface-variant block">
                        Offers Received
                      </span>
                      <span className="font-headline text-title-md text-light-primary tabular-nums">
                        {offeredQty} qtl
                      </span>
                    </div>
                    <div>
                      <span className="text-label-sm text-light-on-surface-variant block">
                        Approved
                      </span>
                      <span className="font-headline text-title-md text-light-primary tabular-nums">
                        {acceptedQty} qtl
                      </span>
                    </div>
                    <div>
                      <span className="text-label-sm text-light-on-surface-variant block">
                        Still Needed
                      </span>
                      <span className="font-headline text-title-md text-light-tertiary tabular-nums">
                        {remainingQty} qtl
                      </span>
                    </div>
                  </div>
                  <div className="h-3 w-full rounded-full bg-light-surface-container-highest overflow-hidden">
                    <div
                      className="h-full bg-light-primary rounded-full transition-all duration-300"
                      style={{ width: `${fulfillmentPct}%` }}
                    />
                  </div>
                </div>

                {/* Payment Status Strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-md bg-light-secondary-container/60 border border-light-primary/20">
                  <div className="flex items-center gap-2.5">
                    <MaterialIcon
                      name="account_balance_wallet"
                      className="text-light-primary text-[20px]"
                    />
                    <div>
                      <p className="text-label-md text-light-on-secondary-container font-semibold">
                        {selectedOrder.escrowStatus}
                      </p>
                      <p className="text-label-sm text-light-on-secondary-container/90">
                        Payment processing is not available in FarmConnect.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Individual Farmer Offers */}
              <div className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-headline text-title-lg text-light-on-surface">
                    Individual Farmer Offers
                  </h3>
                  <span className="text-label-sm text-light-on-surface-variant tabular-nums">
                    {activeOffers.length} active offers
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 rounded-md border border-light-primary/20 bg-light-secondary-container/40 p-4">
                  <div>
                    <span className="block text-label-sm text-light-on-surface-variant">Buyer demand</span>
                    <span className="font-headline text-title-md text-light-on-surface tabular-nums">
                      {demandQty.toLocaleString('en-IN', { maximumFractionDigits: 1 })} qtl
                    </span>
                  </div>
                  <div>
                    <span className="block text-label-sm text-light-on-surface-variant">Total farmer offers</span>
                    <span className="font-headline text-title-md text-light-primary tabular-nums">
                      {offeredQty.toLocaleString('en-IN', { maximumFractionDigits: 1 })} qtl
                    </span>
                  </div>
                  <div>
                    <span className="block text-label-sm text-light-on-surface-variant">Still needed</span>
                    <span className="font-headline text-title-md text-light-tertiary tabular-nums">
                      {remainingQty.toLocaleString('en-IN', { maximumFractionDigits: 1 })} qtl
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-3">
                  {selectedOrder.offers.length === 0 ? (
                    <p className="text-body-md text-light-on-surface-variant py-2">
                      No farmer offers submitted yet for this order.
                    </p>
                  ) : (
                    selectedOrder.offers.map((offer) => (
                      <div
                        key={offer.id}
                        className={`rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          offer.status === 'submitted'
                            ? 'border border-light-primary/40 bg-light-surface-container-low/50'
                            : 'border border-light-outline-variant/60'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-headline text-title-md text-light-on-surface">
                              {offer.farmerName}
                            </span>
                            {offer.status === 'approved' && (
                              <span className="px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container text-label-sm font-semibold">
                                Buyer Approved
                              </span>
                            )}
                            {offer.status === 'submitted' && (
                              <span className="px-2 py-0.5 rounded-full bg-light-tertiary-container text-light-on-tertiary-container text-label-sm font-semibold">
                                Submitted
                              </span>
                            )}
                            {offer.status === 'rejected' && (
                              <span className="px-2 py-0.5 rounded-full bg-light-error-container text-light-error text-label-sm font-semibold">
                                Rejected
                              </span>
                            )}
                          </div>
                          <p className="text-body-md text-light-on-surface-variant mt-0.5 tabular-nums">
                            {offer.location} • {offer.quantityQtl} Quintals @ ₹
                            {offer.pricePerQtl.toLocaleString('en-IN')} / qtl (₹
                            {(offer.quantityQtl * offer.pricePerQtl).toLocaleString('en-IN')})
                          </p>
                          {offer.availableDate && (
                            <p className="mt-1 text-body-sm text-light-on-surface-variant">
                              Available from: {new Date(`${offer.availableDate}T00:00:00`).toLocaleDateString('en-IN')}
                            </p>
                          )}
                          {offer.notes && <p className="mt-1 text-body-sm text-light-on-surface-variant">Details: {offer.notes}</p>}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {offer.status === 'approved' && (
                            <span className="text-label-md text-light-primary font-semibold inline-flex items-center gap-1">
                              <MaterialIcon name="check_circle" className="text-[18px]" />
                              Confirmed
                            </span>
                          )}
                          {offer.status === 'rejected' && (
                            <span className="text-label-md text-light-error font-semibold">
                              Rejected
                            </span>
                          )}
                          {offer.status === 'submitted' && accountView === 'buyer' && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  updateOfferStatus(selectedOrder.id, offer.id, 'rejected');
                                  showToast(`Offer from ${offer.farmerName} rejected`);
                                }}
                                className="min-h-[48px] px-4 py-2 rounded-md border border-light-error text-light-error hover:bg-light-error-container/30 text-label-md font-semibold cursor-pointer"
                              >
                                Reject
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  updateOfferStatus(selectedOrder.id, offer.id, 'approved');
                                  showToast(
                                    `Offer from ${offer.farmerName} approved (${offer.quantityQtl} qtl added)`
                                  );
                                }}
                                className="min-h-[48px] px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-forest-green/90 text-label-md font-semibold cursor-pointer"
                              >
                                Approve
                              </button>
                            </div>
                          )}
                          {offer.status === 'submitted' && accountView === 'farmer' && (
                            <span className="text-label-md text-light-on-tertiary-container font-semibold inline-flex items-center gap-1.5">
                              <MaterialIcon name="hourglass_top" className="text-[18px]" />
                              Pending Buyer Review
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Farmer Quick Offer Submission (Visible in Farmer View) */}
                {accountView === 'farmer' && (
                  <div className="border-t border-light-surface-container-high pt-4">
                    <p className="text-label-md text-light-on-surface mb-2">
                      Farmer Offer Submission ({remainingQty} qtl remaining)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="number"
                        inputMode="numeric"
                        placeholder="Qty (Quintals)"
                        value={quickOfferQty}
                        onChange={(e) => setQuickOfferQty(e.target.value)}
                        aria-label="Offer quantity in quintals"
                        className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 text-body-md font-mono"
                      />
                      <input
                        type="number"
                        inputMode="numeric"
                        placeholder="Price (₹ / qtl)"
                        value={quickOfferPrice}
                        onChange={(e) => setQuickOfferPrice(e.target.value)}
                        aria-label="Offer price per quintal"
                        className="min-h-[48px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 text-body-md font-mono"
                      />
                      <button
                        type="button"
                        onClick={handleQuickOfferSubmit}
                        className="min-h-[48px] px-4 rounded-md bg-light-primary text-light-on-primary hover:bg-forest-green/90 text-label-md font-semibold transition-colors cursor-pointer"
                      >
                        Submit Offer
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Smart Farmer Matching Recommendations */}
              <div className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <MaterialIcon name="auto_awesome" className="text-light-primary text-[22px]" />
                  <h3 className="font-headline text-title-lg text-light-on-surface">
                    Smart Farmer Matches (for remaining {remainingQty} qtl)
                  </h3>
                </div>

                {selectedOrder.smartMatches.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedOrder.smartMatches.map((match) => (
                      <div key={match.id} className="border border-light-outline-variant/60 rounded-md p-3.5 flex flex-col gap-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="font-headline text-title-md text-light-on-surface">{match.farmerName}</h4>
                            <p className="text-label-sm text-light-on-surface-variant">
                              {match.village}{String.fromCharCode(0x00b7)}{match.distanceKm !== undefined ? ` ${match.distanceKm} km away` : ' Active crop listing'}
                            </p>
                          </div>
                          {match.matchPercent !== undefined && (
                            <span className="px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container text-label-sm tabular-nums">
                              {match.matchPercent}% Match
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5 text-label-sm">
                          <span className="px-2 py-0.5 rounded-sm bg-light-surface-container-low text-light-on-surface">{match.gradeLabel}</span>
                          <span className="px-2 py-0.5 rounded-sm bg-light-surface-container-low text-light-primary font-semibold tabular-nums">
                            {String.fromCharCode(0x20b9)}{match.pricePerQtl.toLocaleString('en-IN')}/qtl
                          </span>
                          <span className="px-2 py-0.5 rounded-sm bg-light-surface-container-low text-light-on-surface">{match.rating}</span>
                        </div>
                        <button
                          type="button"
                          disabled={match.requested || !match.farmerId}
                          onClick={() => { void requestSmartMatch(selectedOrder.id, match.id); }}
                          className={`min-h-[48px] w-full rounded-md border border-light-primary text-light-primary text-label-md font-semibold cursor-pointer ${match.requested ? 'bg-light-secondary-container cursor-default' : 'hover:bg-light-secondary-container'}`}
                        >
                          {match.requested ? 'Requested' : match.farmerId ? 'Request Offer' : 'Sample match'}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-body-md text-light-on-surface-variant">
                    No active listings currently match this crop. New matching listings will appear here.
                  </p>
                )}
              </div>

              {/* Delivery timeline and provider readiness */}
              <div className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-5 shadow-[0_2px_8px_rgba(32,40,32,0.04)] flex flex-col gap-5">
                <div>
                  <h3 className="font-headline text-title-lg text-light-on-surface">
                    Delivery Timeline
                  </h3>
                  <p className="text-body-md text-light-on-surface-variant">
                    {selectedOrder.batchInfo}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                  {deliveryStages.map((stage) => (
                    <div key={stage.label} className={`flex items-start gap-2.5 p-3 rounded-md border ${stage.done ? 'border-light-primary/20 bg-light-secondary-container/50' : 'border-light-outline-variant bg-light-surface-container-low'}`}>
                      <MaterialIcon name={stage.done ? 'check_circle' : stage.icon} className={`mt-0.5 text-[20px] ${stage.done ? 'text-light-primary' : 'text-light-outline'}`} />
                      <div>
                        <p className="text-label-md text-light-on-surface font-semibold">{stage.label}</p>
                        <p className="text-label-sm text-light-on-surface-variant">{stage.note}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Delivery verification uses a buyer-issued code in development. */}
                <div className="bg-light-surface-container-low border border-light-outline-variant/60 rounded-md p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h4 className="font-headline text-title-md text-light-on-surface">
                        {selectedOrder.deliveredViaOtp ? 'Delivery confirmed' : 'Delivery confirmation'}
                      </h4>
                      <p className="text-body-md text-light-on-surface-variant">
                        {selectedOrder.id.startsWith('dmd-')
                          ? 'The buyer can request a one-time delivery code after dispatch. Payment remains outside FarmConnect.'
                          : 'Sample orders cannot use live delivery confirmation.'}
                      </p>
                    </div>
                    {selectedOrder.id.startsWith('dmd-') && !selectedOrder.deliveredViaOtp && (selectedOrder.status === 'filled' || selectedOrder.status === 'partly') && (
                      <button type="button" onClick={handleDispatch} className="min-h-[44px] rounded-md bg-light-primary px-4 text-label-md font-semibold text-light-on-primary">
                        Mark as dispatched
                      </button>
                    )}
                    {selectedOrder.id.startsWith('dmd-') && selectedOrder.status === 'transit' && !selectedOrder.deliveredViaOtp && (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          value={otpInput}
                          onChange={(event) => setOtpInput(event.target.value.replace(/\D/g, '').slice(0, 4))}
                          aria-label="4-digit delivery code"
                          className="min-h-[44px] w-28 rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 text-center font-mono text-title-md tracking-widest text-light-on-surface"
                        />
                        <button type="button" onClick={handleConfirmDelivery} disabled={otpInput.length !== 4} className="min-h-[44px] rounded-md bg-light-primary px-4 text-label-md font-semibold text-light-on-primary disabled:opacity-50">
                          Confirm delivery
                        </button>
                      </div>
                    )}
                  </div>
                  <p className="mt-2 text-label-sm text-light-on-surface-variant">Payment processing is not configured; confirming delivery does not release funds.</p>
                </div>
              </div>
            </section>
          )}
        </div>
        </>}
      </main>
    </div>
  );
};
