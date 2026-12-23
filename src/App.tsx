import React, { Suspense, lazy, useEffect } from 'react';
import { MaterialIcon } from './components/MaterialIcon';
import { FarmConnectProvider, useFarmConnect } from './context/FarmConnectContext';

const BuyerMarketplacePage = lazy(() => import('./pages/BuyerMarketplacePage').then((module) => ({ default: module.BuyerMarketplacePage })));
const CreateListingPage = lazy(() => import('./pages/CreateListingPage').then((module) => ({ default: module.CreateListingPage })));
const FarmerDashboardPage = lazy(() => import('./pages/FarmerDashboardPage').then((module) => ({ default: module.FarmerDashboardPage })));
const LandingPage = lazy(() => import('./pages/LandingPage').then((module) => ({ default: module.LandingPage })));
const LoginPage = lazy(() => import('./pages/LoginPage').then((module) => ({ default: module.LoginPage })));
const OrdersMatchingPage = lazy(() => import('./pages/OrdersMatchingPage').then((module) => ({ default: module.OrdersMatchingPage })));
const ProfileAccountPage = lazy(() => import('./pages/ProfileAccountPage').then((module) => ({ default: module.ProfileAccountPage })));

const AppRouter: React.FC = () => {
  const {
    route, queryParams, toastMessage, currentRole, isAuthenticated, isAccountHydrated, navigate, profile,
    isHindi, toggleLanguage, signOut, showToast,
  } = useFarmConnect();

  const protectedRoute = route === '/farmer' || route === '/marketplace' || route === '/create' || route === '/orders' || route === '/profile';

  useEffect(() => {
    if (!isAuthenticated && protectedRoute) navigate('/login');
    else if (isAuthenticated && currentRole === 'admin' && route === '/marketplace') {
      navigate('/orders', { section: 'marketplace' });
    } else if (isAuthenticated && currentRole !== 'farmer' && route === '/farmer') {
      navigate(currentRole === 'buyer' ? '/marketplace' : '/orders');
    } else if (isAuthenticated && currentRole === 'admin' && route === '/create') {
      navigate('/orders');
    }
  }, [currentRole, isAuthenticated, navigate, protectedRoute, route]);

  const renderPage = () => {
    if (protectedRoute && !isAuthenticated) return <LoginPage />;
    if (protectedRoute && !isAccountHydrated) {
      return (
        <main className="min-h-screen grid place-items-center bg-light-background" aria-busy="true" aria-label="Loading account data">
          <div className="h-10 w-10 rounded-full border-4 border-light-primary/20 border-t-light-primary animate-spin" />
        </main>
      );
    }
    switch (route) {
      case '/login':
        return <LoginPage />;
      case '/farmer':
        return <FarmerDashboardPage />;
      case '/marketplace':
        return <BuyerMarketplacePage />;
      case '/create':
        return <CreateListingPage />;
      case '/orders':
        return currentRole === 'buyer' ? <BuyerMarketplacePage /> : <OrdersMatchingPage />;
      case '/profile':
        return <ProfileAccountPage />;
      case '/':
      default:
        return <LandingPage />;
    }
  };

  const navItems = currentRole === 'farmer'
    ? [
        { label: 'Dashboard', icon: 'home', path: '/farmer' as const },
        { label: 'Marketplace', icon: 'storefront', path: '/marketplace' as const },
        { label: 'Create', icon: 'add_circle', path: '/create' as const, tab: 'farmer' },
        { label: 'Orders', icon: 'inventory_2', path: '/orders' as const },
        { label: 'Profile', icon: 'person', path: '/profile' as const },
      ]
    : currentRole === 'admin'
      ? [
          { label: 'Orders', icon: 'fact_check', path: '/orders' as const },
          { label: 'Marketplace', icon: 'storefront', path: '/marketplace' as const },
          { label: 'Profile', icon: 'person', path: '/profile' as const },
        ]
      : [
          { label: 'Marketplace', icon: 'storefront', path: '/marketplace' as const },
          { label: 'Post Demand', icon: 'add_circle', path: '/create' as const, tab: 'buyer' },
          { label: 'Profile', icon: 'person', path: '/profile' as const },
        ];

  return (
    <>
      {isAuthenticated && route !== '/login' && route !== '/' && (
        <header className="sticky top-0 z-40 h-16 border-b border-light-outline-variant/60 bg-light-surface-container-lowest">
          <div className="mx-auto grid h-full max-w-7xl grid-cols-[minmax(150px,1fr)_auto_minmax(150px,1fr)] items-center gap-4 px-4 md:px-6">
            <button type="button" onClick={() => navigate('/')} className="flex min-w-0 items-center gap-2.5 text-left">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-light-primary text-light-on-primary">
                <MaterialIcon name="eco" className="text-[22px]" />
              </span>
              <span className="font-headline text-title-lg leading-tight text-light-on-surface">FarmConnect</span>
            </button>
            <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
              {navItems.map((item) => (
                <button
                  key={item.path}
                  type="button"
                  aria-current={route === item.path || (currentRole === 'admin' && item.label === 'Marketplace' && route === '/orders' && queryParams.get('section') === 'marketplace') ? 'page' : undefined}
                  onClick={() => navigate(item.path, item.tab ? { tab: item.tab } : undefined)}
                  className={`min-h-[44px] whitespace-nowrap rounded-md px-3 text-label-md font-semibold transition-colors ${route === item.path || (currentRole === 'admin' && item.label === 'Marketplace' && route === '/orders' && queryParams.get('section') === 'marketplace') ? 'bg-light-secondary-container text-light-primary' : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'}`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
            <div className="flex min-w-0 items-center justify-end gap-2">
              <span className="hidden max-w-32 truncate text-label-md font-semibold text-light-on-surface sm:block">{profile.fullName}</span>
              <button type="button" aria-label={isHindi ? 'Switch to English' : 'Switch to Hindi'} onClick={toggleLanguage} className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low">
                <MaterialIcon name="translate" className="text-[19px]" />
              </button>
              <button type="button" aria-label="Sign out" onClick={() => { signOut(); navigate('/'); showToast('Signed out'); }} className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low sm:hidden">
                <MaterialIcon name="logout" className="text-[19px]" />
              </button>
              <button type="button" onClick={() => { signOut(); navigate('/'); showToast('Signed out'); }} className="hidden min-h-[40px] rounded-md border border-light-outline-variant px-3 text-label-md font-semibold text-light-on-surface-variant hover:bg-light-surface-container-low sm:block">
                Sign out
              </button>
            </div>
          </div>
        </header>
      )}
      <Suspense fallback={(
        <main className="min-h-screen grid place-items-center bg-light-background" aria-busy="true" aria-label="Loading page">
          <div className="h-10 w-10 rounded-full border-4 border-light-primary/20 border-t-light-primary animate-spin" />
        </main>
      )}>
        <div className={isAuthenticated && route !== '/login' && route !== '/' ? 'authenticated-shell pb-16 lg:pb-0' : ''}>
          {renderPage()}
        </div>
      </Suspense>
      {isAuthenticated && route !== '/login' && route !== '/' && (
        <nav aria-label="Main navigation" className="lg:hidden fixed bottom-0 inset-x-0 z-[45] border-t border-light-outline-variant/70 bg-light-surface-container-lowest/95 px-1.5 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(32,40,32,0.08)] backdrop-blur">
          <div className={`mx-auto grid max-w-lg gap-1 ${currentRole === 'farmer' ? 'grid-cols-5' : currentRole === 'admin' ? 'grid-cols-3' : 'grid-cols-4'}`}>
            {navItems.map((item) => (
              <button
                key={item.path}
                type="button"
                aria-current={route === item.path || (currentRole === 'admin' && item.label === 'Marketplace' && route === '/orders' && queryParams.get('section') === 'marketplace') ? 'page' : undefined}
                onClick={() => navigate(item.path, item.tab ? { tab: item.tab } : undefined)}
                className={`min-w-0 min-h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-md px-1 transition-colors ${route === item.path || (currentRole === 'admin' && item.label === 'Marketplace' && route === '/orders' && queryParams.get('section') === 'marketplace') ? 'bg-light-secondary-container text-light-primary' : 'text-light-on-surface-variant hover:bg-light-surface-container-low'}`}
              >
                <MaterialIcon name={item.icon} className="text-[21px]" />
                <span className="w-full truncate text-center text-[10px] font-semibold leading-3">{item.label}</span>
              </button>
            ))}
          </div>
        </nav>
      )}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-lg bg-forest-green text-light-on-primary text-label-md font-semibold shadow-lg whitespace-nowrap max-w-[90vw] truncate"
        >
          {toastMessage}
        </div>
      )}
    </>
  );
};

export default function App() {
  return (
    <FarmConnectProvider>
      <AppRouter />
    </FarmConnectProvider>
  );
}
