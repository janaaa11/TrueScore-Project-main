/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { CustomCursor } from './components/CustomCursor';
import { FlightOverlay, type FlightRequest } from './components/FlightOverlay';
import { Navbar, type RouteName } from './components/Navbar';
import { TS_RESULTS } from './data/resultsData';
import {
  getData,
  getHistory,
  getLoadState,
  loadRemote,
  getSaved,
  getUser,
  logout,
  subscribeStore,
  toggleSaved,
} from './lib/store';
import {
  AccountView,
  AdminView,
  AuthView,
} from './views/AccountAuthAdminViews';
import { AnalysisView } from './views/AnalysisView';
import { HomeView } from './views/HomeView';
import { ModelsView } from './views/ModelsView';
import { ProductDetailView } from './views/ProductDetailView';
import { ProductsView } from './views/ProductsView';
import { TesterView } from './views/TesterView';

const VALID_ROUTES: RouteName[] = [
  'home',
  'products',
  'product',
  'analysis',
  'models',
  'test',
  'login',
  'signup',
  'account',
  'admin',
];

const FOOTER_LINKS: [label: string, hash: string][] = [
  ['Home', '#/home'],
  ['Products', '#/products'],
  ['Analysis', '#/analysis'],
  ['Models', '#/models'],
  ['Test a review', '#/test'],
];

const PAGE_PADDING = 'clamp(20px, 9.5vw, 170px)';

function parseRoute(hash: string): { route: RouteName; param?: string } {
  const clean = hash.replace(/^#\/?/, '');
  const [rawRoute, rawParam] = clean.split('/');
  const route = VALID_ROUTES.includes(rawRoute as RouteName)
    ? (rawRoute as RouteName)
    : 'home';
  return {
    route,
    param: rawParam ? decodeURIComponent(rawParam) : undefined,
  };
}

export default function App() {
  const [, setVersion] = useState(0);
  const [hash, setHash] = useState(() => window.location.hash || '#/home');
  const [flight, setFlight] = useState<FlightRequest | null>(null);

  useEffect(() => {
    void loadRemote();
  }, []);

  useEffect(() => {
    const unsub = subscribeStore(() => setVersion((v) => v + 1));
    const onHash = () => setHash(window.location.hash || '#/home');
    window.addEventListener('hashchange', onHash);
    return () => {
      unsub();
      window.removeEventListener('hashchange', onHash);
    };
  }, []);

  const navigate = useCallback((targetHash: string) => {
    window.location.hash = targetHash;
    setHash(targetHash);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const data = getData();
  const user = getUser();
  const savedIds = getSaved();
  const history = getHistory();
  const loadState = getLoadState();
  const isExample = data.isExample || TS_RESULTS.isExample;
  const exampleLabel = isExample ? 'Example data, not model results' : '';

  const { route, param } = parseRoute(hash);

  const handleToggleSave = useCallback(
    (productId: string) => {
      if (!getUser()) {
        navigate('#/login');
        return;
      }
      toggleSaved(productId);
    },
    [navigate]
  );

  const handleOpenProduct = useCallback(
    (productId: string, sourceRect: DOMRect, imgSrc: string) => {
      const product = data.products.find((p) => p.id === productId);
      setFlight({
        productId,
        sourceRect,
        imgSrc,
        alt: product?.name || 'Product',
      });
      window.location.hash = `#/product/${encodeURIComponent(productId)}`;
      setHash(`#/product/${encodeURIComponent(productId)}`);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    [data.products]
  );

  const handleFlightLanded = useCallback(() => {
    setFlight(null);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col">
        {/* The router uses the URL hash, so the skip link focuses <main> directly */}
        <a
          href="#main"
          className="skip-link"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById('main')?.focus();
          }}
        >
          Skip to content
        </a>

        <CustomCursor />

        <Navbar
          route={route}
          user={user}
          categories={data.categories}
          forceSolid={route !== 'home' || Boolean(flight)}
          onNavigate={navigate}
          onLogout={() => {
            logout();
            navigate('#/home');
          }}
        />

        <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
          {loadState.error && (
            <div
              role="alert"
              className="fixed top-[84px] inset-x-0 z-40 mx-auto w-fit max-w-[90vw] rounded-full border border-danger/30 bg-[#7f1d1d] px-5 py-2 text-[13px] font-medium text-danger shadow-lg"
            >
              Could not load data from the server ({loadState.error}).{' '}
              <button
                type="button"
                onClick={() => void loadRemote()}
                className="cursor-pointer border-0 bg-transparent p-0 font-semibold text-danger underline"
              >
                Try again
              </button>
            </div>
          )}

          {route === 'home' && (
            <HomeView
              data={data}
              isExample={isExample}
              exampleLabel={exampleLabel}
              savedIds={savedIds}
              history={history}
              user={user}
              onToggleSave={handleToggleSave}
              onOpenProduct={handleOpenProduct}
              onNavigate={navigate}
            />
          )}

          {route === 'products' && (
            <ProductsView
              // Remount when the category in the URL changes, so the navbar's
              // Categories menu works while you are already on this page.
              key={param || 'all'}
              data={data}
              initialCategory={param || 'all'}
              exampleLabel={exampleLabel}
              savedIds={savedIds}
              onToggleSave={handleToggleSave}
              onOpenProduct={handleOpenProduct}
            />
          )}

          {route === 'product' && (
            <ProductDetailView
              productId={param || ''}
              data={data}
              exampleLabel={exampleLabel}
              savedIds={savedIds}
              isFlying={Boolean(flight)}
              onToggleSave={handleToggleSave}
              onOpenProduct={handleOpenProduct}
              onNavigate={navigate}
            />
          )}

          {route === 'analysis' && (
            <AnalysisView
              data={data}
              exampleLabel={exampleLabel}
              onNavigate={navigate}
            />
          )}

          {route === 'models' && <ModelsView />}

          {route === 'test' && <TesterView user={user} onNavigate={navigate} />}

          {route === 'login' && (
            <AuthView mode="login" user={user} onNavigate={navigate} />
          )}

          {route === 'signup' && (
            <AuthView mode="signup" user={user} onNavigate={navigate} />
          )}

          {route === 'account' && (
            <AccountView
              user={user}
              data={data}
              savedIds={savedIds}
              history={history}
              onToggleSave={handleToggleSave}
              onOpenProduct={handleOpenProduct}
              onNavigate={navigate}
            />
          )}

          {route === 'admin' && (
            <AdminView user={user} data={data} onNavigate={navigate} />
          )}
        </main>

        <FlightOverlay flight={flight} onLanded={handleFlightLanded} />

        <footer
          className="border-t border-line py-10 text-muted"
          style={{ paddingInline: PAGE_PADDING }}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <strong className="font-display text-[18px] font-normal text-ink">
                TrueScore
              </strong>
              <p className="m-0 mt-1 text-[13px]">
                University project. Scores are estimates and are not proof that
                a review is fake.
              </p>
            </div>
            <nav aria-label="Footer" className="flex flex-wrap gap-5 text-[13px]">
              {FOOTER_LINKS.map(([label, target]) => (
                <button
                  key={target}
                  type="button"
                  onClick={() => navigate(target)}
                  className="cursor-pointer border-0 bg-transparent p-0 text-muted transition-colors hover:text-ink"
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
