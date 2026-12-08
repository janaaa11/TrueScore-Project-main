import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Globe, Menu, User } from 'lucide-react';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  type Transition,
} from 'motion/react';
import type { Category } from '../lib/scoring';
import type { SessionUser } from '../lib/store';

export type RouteName =
  | 'home'
  | 'products'
  | 'product'
  | 'analysis'
  | 'models'
  | 'test'
  | 'login'
  | 'signup'
  | 'account'
  | 'admin';

interface NavbarProps {
  route: RouteName;
  user: SessionUser | null;
  categories: Category[];
  forceSolid?: boolean;
  onNavigate: (hash: string) => void;
  onLogout: () => void;
}

const NAV_TRANSITION: Transition = {
  duration: 0.5,
  ease: [0.65, 0, 0.35, 1],
};

export function Navbar({
  route,
  user,
  categories,
  forceSolid = false,
  onNavigate,
  onLogout,
}: NavbarProps) {
  const [scrolledSolid, setScrolledSolid] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const catRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateScroll = () => {
      setScrolledSolid(window.scrollY > window.innerHeight * 0.3);
    };
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
    };
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (catRef.current && !catRef.current.contains(e.target as Node)) {
        setCatOpen(false);
      }
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const solid = forceSolid || route !== 'home' || scrolledSolid;

  const navLinks: [RouteName, string, string][] = [
    ['products', 'Products', '#/products'],
    ['analysis', 'Analysis', '#/analysis'],
    ['models', 'Models', '#/models'],
    ['test', 'Test a review', '#/test'],
  ];

  return (
    <LayoutGroup id="navbar-shell">
      <motion.header
        initial={false}
        animate={{
          color: '#f4f4f6',
          borderBottomColor: solid
            ? 'rgba(255, 255, 255, 0.12)'
            : 'rgba(255, 255, 255, 0.28)',
        }}
        transition={NAV_TRANSITION}
        className="fixed inset-x-0 top-0 z-50 flex h-[74px] items-center justify-between border-b border-solid"
        style={{
          paddingInline: 'clamp(20px, 9.5vw, 170px)',
        }}
      >
        {/* Animated frosted-peach backdrop surface */}
        <AnimatePresence initial={false}>
          {solid && (
            <motion.div
              key="navbar-solid-surface"
              layout
              layoutId="navbar-backdrop-surface"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -z-10"
              initial={{
                opacity: 0,
                backgroundColor: 'rgba(28, 28, 31, 0.95)',
                backdropFilter: 'blur(0px)',
              }}
              animate={{
                opacity: 1,
                backgroundColor: 'rgba(28, 28, 31, 0.95)',
                backdropFilter: 'blur(14px)',
              }}
              exit={{
                opacity: 0,
                backgroundColor: 'rgba(28, 28, 31, 0.95)',
                backdropFilter: 'blur(0px)',
              }}
              transition={NAV_TRANSITION}
            />
          )}
        </AnimatePresence>

        {/* Left side: Logo + Divider + Categories quick jump */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('#/home')}
            className="text-[26px] font-light tracking-[-0.02em] whitespace-nowrap shrink-0 bg-transparent border-0 p-0 text-inherit cursor-pointer"
            style={{ fontFamily: '"Urbanist", sans-serif' }}
          >
            True<span className="font-semibold">Score</span>
          </button>

          <div
            aria-hidden="true"
            className="hidden sm:block h-[42px] w-px shrink-0"
            style={{
              marginInline: '28px',
              backgroundColor: 'currentColor',
              opacity: 0.45,
            }}
          />

          <div ref={catRef} className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => setCatOpen((o) => !o)}
              className="flex items-center gap-1 text-[12.5px] font-medium tracking-[0.01em] whitespace-nowrap bg-transparent border-0 p-1 text-inherit cursor-pointer opacity-90 hover:opacity-100"
              aria-expanded={catOpen}
            >
              <span>Categories</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-80" />
            </button>

            <AnimatePresence>
              {catOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute left-0 top-full mt-3 w-48 rounded-[14px] bg-popover/95 backdrop-blur-xl p-2 text-ink shadow-[0_24px_60px_rgba(0,0,0,0.5)] border border-line"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setCatOpen(false);
                      onNavigate('#/products');
                    }}
                    className="w-full text-left px-3 py-2 rounded-[9px] text-[13.5px] font-medium hover:bg-hover transition-colors cursor-pointer"
                  >
                    All Categories
                  </button>
                  {categories.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setCatOpen(false);
                        onNavigate(`#/products/${encodeURIComponent(c.id)}`);
                      }}
                      className="w-full text-left px-3 py-2 rounded-[9px] text-[13.5px] font-medium hover:bg-hover transition-colors cursor-pointer"
                    >
                      {c.name}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Center navigation links (hidden <= 1000px) */}
        <nav
          aria-label="Main"
          className="hidden min-[1001px]:flex items-center gap-[44px] text-[14.5px] font-normal"
        >
          {navLinks.map(([id, label, hash]) => (
            <a
              key={id}
              href={hash}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(hash);
              }}
              aria-current={route === id ? 'page' : undefined}
              className="nav-wipe-link text-inherit no-underline shrink-0"
            >
              {label}
            </a>
          ))}
        </nav>

        {/* Right side: Admin / Overview + Globe + Signature Pill Button */}
        <div className="flex items-center gap-4 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate(user?.admin ? '#/admin' : '#/test')}
            className="hidden min-[1001px]:inline-block text-[14px] font-normal whitespace-nowrap bg-transparent border-0 p-0 text-inherit cursor-pointer opacity-90 hover:opacity-100"
          >
            {user?.admin ? 'Admin Studio' : 'Live Tester'}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('#/analysis')}
            aria-label="Open dataset analysis"
            className="hidden sm:inline-flex items-center justify-center bg-transparent border-0 p-1 text-inherit cursor-pointer opacity-85 hover:opacity-100"
          >
            <Globe className="w-[18px] h-[18px]" strokeWidth={1.5} />
          </button>

          <div ref={menuRef} className="relative">
            <motion.button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-label={user ? `Account menu for ${user.name}` : 'Account menu'}
              className="flex items-center gap-2.5 h-[36px] pl-2.5 pr-1.5 rounded-[9px] bg-transparent cursor-pointer border-[1.5px] border-solid transition-opacity hover:opacity-90"
              initial={false}
              animate={{
                borderColor: solid
                  ? 'rgba(197, 203, 246, 0.5)'
                  : 'rgba(255, 255, 255, 0.72)',
              }}
              transition={NAV_TRANSITION}
              style={{ color: 'inherit' }}
            >
              <Menu className="w-4 h-4" strokeWidth={1.75} />
              <motion.span
                className="flex items-center justify-center w-[22px] h-[22px] rounded-full"
                initial={false}
                animate={{
                  backgroundColor: solid
                    ? '#c5cbf6'
                    : 'rgba(255, 255, 255, 0.92)',
                  color: '#1c1c1f',
                }}
                transition={NAV_TRANSITION}
              >
                <User className="w-3.5 h-3.5" strokeWidth={2} />
              </motion.span>
            </motion.button>

            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute right-0 top-full mt-3 w-52 rounded-[14px] bg-popover/95 backdrop-blur-xl p-2 text-ink shadow-[0_24px_60px_rgba(0,0,0,0.5)] border border-line"
                >
                  {user && (
                    <div className="px-3 py-2 border-b border-line mb-1">
                      <div className="text-[13px] font-semibold truncate">{user.name}</div>
                      <div className="text-[11.5px] text-muted truncate">{user.email}</div>
                    </div>
                  )}

              {/* Mobile nav links */}
              <div className="min-[1001px]:hidden border-b border-line pb-1 mb-1">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onNavigate('#/home');
                  }}
                  className="w-full text-left px-3 py-2 rounded-[9px] text-[13.5px] font-medium hover:bg-hover cursor-pointer"
                >
                  Home
                </button>
                {navLinks.map(([id, label, hash]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onNavigate(hash);
                    }}
                    className="w-full text-left px-3 py-2 rounded-[9px] text-[13.5px] font-medium hover:bg-hover cursor-pointer"
                  >
                    {label}
                  </button>
                ))}
              </div>

              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onNavigate('#/account');
                    }}
                    className="w-full text-left px-3 py-2 rounded-[9px] text-[13.5px] font-medium hover:bg-hover cursor-pointer"
                  >
                    My account
                  </button>
                  {user.admin && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onNavigate('#/admin');
                      }}
                      className="w-full text-left px-3 py-2 rounded-[9px] text-[13.5px] font-medium hover:bg-hover cursor-pointer"
                    >
                      Admin
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full text-left px-3 py-2 rounded-[9px] text-[13.5px] font-medium text-danger hover:bg-[#7f1d1d]/60 cursor-pointer"
                  >
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onNavigate('#/login');
                    }}
                    className="w-full text-left px-3 py-2 rounded-[9px] text-[13.5px] font-medium hover:bg-hover cursor-pointer"
                  >
                    Log in
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onNavigate('#/signup');
                    }}
                    className="w-full text-left px-3 py-2 rounded-[9px] text-[13.5px] font-medium hover:bg-hover cursor-pointer"
                  >
                    Sign up
                  </button>
                </>
              )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.header>
    </LayoutGroup>
  );
}
