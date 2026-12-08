import { useEffect, useRef, useState } from 'react';
import { Layers, Search, Send, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import heroSlideAudio from '../assets/images/hero_slide_audio_1796070333916.jpg';
import heroSlideWatches from '../assets/images/hero_slide_watches_1796070334479.jpg';
import heroSlideBeauty from '../assets/images/hero_slide_beauty_1796070334824.jpg';
import heroCloudsTex from '../assets/images/hero_clouds_texture_1796070334377.jpg';
import type { Category } from '../lib/scoring';

interface SlideSpec {
  id: number;
  photo: string;
  photoPos: string;
  lines: string[];
  titleSize: string;
  titleLeft: string;
  titleTop: string;
  titleLineHeight: number;
  captionTitle: string;
  captionBody: string;
  thumbOrder: number; // 0 = top, 1 = middle, 2 = bottom
}

const SLIDES: SlideSpec[] = [
  {
    id: 0,
    photo: heroSlideAudio,
    photoPos: 'center 58%',
    lines: ['READ PAST THE NOISE'],
    titleSize: 'clamp(36px, 7.6vw, 138px)',
    titleLeft: '2.6vw',
    titleTop: 'calc(74px + 3.2vh)',
    titleLineHeight: 0.9,
    captionTitle: 'Discover TrueScore',
    captionBody:
      'TrueScore gives suspicious reviews less weight, then shows you what changed. Scores are estimates.',
    thumbOrder: 2, // bottom
  },
  {
    id: 1,
    photo: heroSlideWatches,
    photoPos: 'center 54%',
    lines: ['FIND REVIEWS YOU TRUST'],
    titleSize: 'clamp(34px, 7.1vw, 128px)',
    titleLeft: '2.6vw',
    titleTop: 'calc(74px + 3.2vh)',
    titleLineHeight: 0.9,
    captionTitle: 'Weighted Integrity',
    captionBody:
      'Every review counts as 1 minus its fake probability, so genuine voices shape the product rating.',
    thumbOrder: 1, // middle
  },
  {
    id: 2,
    photo: heroSlideBeauty,
    photoPos: 'center 42%',
    lines: ['EXPLORE', 'TRUESCORE'],
    titleSize: 'clamp(42px, 9.5vw, 168px)',
    titleLeft: '7vw',
    titleTop: 'calc(74px + 5vh)',
    titleLineHeight: 0.95,
    captionTitle: 'Model Transparency',
    captionBody:
      'Inspect sentiment and fake-review classifiers, distributions, and live review scoring rules.',
    thumbOrder: 0, // top
  },
];

// Top -> Middle -> Bottom order
const THUMBNAILS = [
  {
    slideIndex: 2,
    label: 'Beauty & Serums',
    img: '/assets/aistudio/serum_135d270e.png',
  },
  {
    slideIndex: 1,
    label: 'Smartwatches',
    img: '/assets/aistudio/watch-black_1abab81e.png',
  },
  {
    slideIndex: 0,
    label: 'Studio Audio',
    img: '/assets/aistudio/headphones-black_d839a2fc.png',
  },
];

const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export interface HeroSearchState {
  query: string;
  category: string;
  scoreMode: 'true' | 'raw';
  riskFilter: 'all' | 'low' | 'medium' | 'high';
}

interface CinematicHeroProps {
  categories: Category[];
  searchState: HeroSearchState;
  onChangeSearch: (next: HeroSearchState) => void;
  onSubmitSearch: () => void;
}

export function CinematicHero({
  categories,
  searchState,
  onChangeSearch,
  onSubmitSearch,
}: CinematicHeroProps) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [prevSlide, setPrevSlide] = useState<number | null>(null);
  const [wipeProgress, setWipeProgress] = useState(1); // 0..1
  const [introReady, setIntroReady] = useState(false);
  const [railReveal, setRailReveal] = useState(false);
  const [kenBurnsTime, setKenBurnsTime] = useState(0);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [scrollY, setScrollY] = useState(0);
  const [vh, setVh] = useState(900);
  const [vw, setVw] = useState(1440);

  // Search bar popovers
  const [activeField, setActiveField] = useState<'query' | 'category' | 'mode' | 'risk'>('category');
  const [openPopover, setOpenPopover] = useState<'category' | 'mode' | 'risk' | null>(null);
  const searchBarRef = useRef<HTMLDivElement>(null);

  const wipeRafRef = useRef<number | null>(null);
  const activeSlideRef = useRef(0);
  activeSlideRef.current = activeSlide;

  // Intro choreography
  useEffect(() => {
    const t1 = window.setTimeout(() => setIntroReady(true), 250);
    const t2 = window.setTimeout(() => setRailReveal(true), 900);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  // Viewport & scroll choreography
  useEffect(() => {
    const updateDims = () => {
      setVh(window.innerHeight);
      setVw(window.innerWidth);
    };
    const onScroll = () => setScrollY(window.scrollY);
    updateDims();
    onScroll();
    window.addEventListener('resize', updateDims, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('resize', updateDims);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Click outside search popovers
  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (searchBarRef.current && !searchBarRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, []);

  // Subtle Ken Burns timer
  useEffect(() => {
    let start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const elapsed = Math.min(12, (now - start) / 1000);
      setKenBurnsTime(elapsed);
      if (elapsed < 12) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [activeSlide]);

  // Slide transition: 1.25s soft misty right-to-left wipe
  const triggerSlide = (nextIdx: number) => {
    if (nextIdx === activeSlideRef.current) return;
    if (wipeRafRef.current) cancelAnimationFrame(wipeRafRef.current);

    const outgoing = activeSlideRef.current;
    setPrevSlide(outgoing);
    setActiveSlide(nextIdx);
    setWipeProgress(0);
    setRailReveal(false);

    const duration = 1250;
    const start = performance.now();

    const step = (now: number) => {
      const raw = Math.min(1, (now - start) / duration);
      const eased = easeInOutCubic(raw);
      setWipeProgress(eased);
      if (raw < 1) {
        wipeRafRef.current = requestAnimationFrame(step);
      } else {
        setPrevSlide(null);
        setWipeProgress(1);
      }
    };
    wipeRafRef.current = requestAnimationFrame(step);

    window.setTimeout(() => {
      setRailReveal(true);
    }, 650);
  };

  // Stop any running wipe animation when the hero unmounts
  useEffect(
    () => () => {
      if (wipeRafRef.current) cancelAnimationFrame(wipeRafRef.current);
    },
    []
  );

  // Auto advance every 5.2s (skipped for people who prefer reduced motion)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      const next = (activeSlideRef.current + 1) % SLIDES.length;
      triggerSlide(next);
    }, 5200);
    return () => window.clearInterval(timer);
  }, []);

  // Pointer parallax
  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const nx = (e.clientX / vw - 0.5) * 2;
    const ny = (e.clientY / vh - 0.5) * 2;
    setParallax({ x: nx * 0.6, y: ny * 0.5 });
  };

  // Rail geometry calculations
  const heroH = Math.max(680, vh);
  const railStartY = 74 + 0.085 * heroH;
  const activeThumbSize = Math.min(190, Math.max(96, 0.113 * vw));
  const inactiveThumbSize = Math.min(92, Math.max(46, 0.054 * vw));
  const thumbGap = Math.max(8, 0.009 * vw);
  const railCenterX = 0.855 * vw;

  const activeOrder = SLIDES[activeSlide].thumbOrder;
  const thumbLayouts = THUMBNAILS.map((t, idx) => {
    const isActive = t.slideIndex === activeSlide;
    const size = isActive ? activeThumbSize : inactiveThumbSize;
    let top = railStartY;
    for (let i = 0; i < idx; i++) {
      const prevActive = THUMBNAILS[i].slideIndex === activeSlide;
      top += (prevActive ? activeThumbSize : inactiveThumbSize) + thumbGap;
    }
    return { ...t, isActive, size, top, left: railCenterX - size / 2 };
  });

  const activeLayout = thumbLayouts[activeOrder];
  const activeCenterY = activeLayout.top + activeLayout.size / 2;
  const innerRingR = activeThumbSize / 2 + 0.05 * vw;
  const outerRingR = activeThumbSize / 2 + 0.108 * vw;
  const connectorWidth = Math.max(40, 0.047 * vw);
  const connectorRightGap = 0.008 * vw;
  const connectorLeft = activeLayout.left - connectorRightGap - connectorWidth;
  const captionRight = connectorLeft - Math.max(16, 0.012 * vw);
  const barHeight = Math.max(84, 0.065 * vw);

  // Scroll choreography transforms
  const stackTranslateY = 0.42 * scrollY;
  const cloudTranslateY = -0.38 * scrollY;
  const cloudScale = 1 + (0.35 * scrollY) / Math.max(1, vh);
  const topCloudOpacity = Math.min(1, Math.max(0, scrollY / (0.45 * vh)));
  const railTranslateY = 0.2 * scrollY;
  const railOpacity = Math.max(0, 1 - scrollY / (0.5 * vh));

  const isWiping = prevSlide !== null && wipeProgress < 1;
  const maskEdgeStart = wipeProgress * 135 - 35;
  const maskEdgeMid = wipeProgress * 135 - 17.5;
  const maskEdgeEnd = wipeProgress * 135;
  const mistBandOpacity = isWiping ? Math.sin(Math.PI * wipeProgress) * 0.95 : 0;

  const selectedCategoryName =
    categories.find((c) => c.id === searchState.category)?.name || 'All categories';

  const riskLabelMap: Record<HeroSearchState['riskFilter'], string> = {
    all: 'All reviews',
    low: 'Low risk only',
    medium: 'Medium risk',
    high: 'High risk',
  };

  return (
    <section
      onMouseMove={handleMouseMove}
      className="relative w-full h-screen min-h-[680px] overflow-hidden select-none"
      aria-label="TrueScore showcase hero"
    >
      {/* Slide stack with scroll lag */}
      <div
        className="absolute inset-0 will-change-transform"
        style={{
          transform: `translate3d(0, ${stackTranslateY}px, 0)`,
        }}
      >
        {SLIDES.map((slide, idx) => {
          const isIncoming = idx === activeSlide;
          const isOutgoing = idx === prevSlide;
          if (!isIncoming && !isOutgoing) return null;

          let scale = 1.04 + kenBurnsTime * 0.0035;
          let shiftX = parallax.x;
          const shiftY = parallax.y;
          let zIndex = isIncoming ? 3 : 2;
          let maskImage: string | undefined = undefined;

          if (isWiping && isIncoming) {
            scale = 1.12 - 0.08 * wipeProgress;
            shiftX = (1 - wipeProgress) * 2 + parallax.x;
            maskImage = `linear-gradient(to left, rgba(0,0,0,1) ${maskEdgeStart}%, rgba(0,0,0,0.6) ${maskEdgeMid}%, rgba(0,0,0,0) ${maskEdgeEnd}%)`;
          } else if (isWiping && isOutgoing) {
            scale = 1.04 + 0.05 * wipeProgress;
            shiftX = -2 * wipeProgress + parallax.x;
            zIndex = 2;
          }

          return (
            <div
              key={slide.id}
              className="absolute inset-0 overflow-hidden"
              style={{
                zIndex,
                WebkitMaskImage: maskImage,
                maskImage,
              }}
            >
              {/* Photo layer (-3% inset) */}
              <div
                className="absolute will-change-transform"
                style={{
                  inset: '-3%',
                  backgroundImage: `url(${slide.photo})`,
                  backgroundSize: 'cover',
                  backgroundPosition: slide.photoPos,
                  transform: `translate3d(${shiftX}%, ${shiftY}%, 0) scale(${scale})`,
                }}
              />

              {/* Mauve top tint behind navbar */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(84, 64, 74, 0.46) 0%, rgba(84, 64, 74, 0.14) 26%, transparent 48%)',
                }}
              />

              {/* Subtle warm vignette for title contrast */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(circle at 22% 28%, rgba(40, 26, 32, 0.22) 0%, transparent 58%)',
                }}
              />

              {/* Giant frosted-metal title inside the slide */}
              <h1
                className="absolute m-0 pointer-events-none max-[640px]:max-w-[80vw]"
                style={{
                  left: slide.titleLeft,
                  top: slide.titleTop,
                  lineHeight: slide.titleLineHeight,
                }}
              >
                {slide.lines.map((line, lineIdx) => (
                  <span key={line} className="block">
                    {line.split(' ').map((word, wIdx) => (
                      <span
                        key={`${word}-${wIdx}`}
                        className="hero-title-word-wrap mr-[0.22em] last:mr-0"
                      >
                        <span
                          className={`hero-title-word max-[640px]:!text-[11.5vw] max-[640px]:whitespace-normal ${
                            introReady ? 'hero-word-rise' : 'translate-y-[105%]'
                          }`}
                          style={{
                            fontSize: slide.titleSize,
                            animationDelay: `${(lineIdx * 2 + wIdx) * 90}ms`,
                          }}
                        >
                          {word}
                        </span>
                      </span>
                    ))}
                  </span>
                ))}
              </h1>
            </div>
          );
        })}

        {/* Vertical blush-white mist band riding the wipe edge */}
        {isWiping && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 z-[5]"
            style={{
              width: '34vw',
              right: `${wipeProgress * 135 - 34}%`,
              opacity: mistBandOpacity,
              background:
                'radial-gradient(ellipse at center, rgba(255, 236, 226, 0.78) 0%, rgba(255, 236, 226, 0.35) 45%, transparent 74%)',
              filter: 'blur(10px)',
            }}
          />
        )}
      </div>

      {/* Top cloud layer (fades in on scroll, flipped vertically) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[-4%] z-[6]"
        style={{
          top: '-30%',
          height: '80%',
          opacity: topCloudOpacity,
          transform: `translate3d(0, ${-scrollY * 0.22}px, 0) scaleY(-1)`,
          mixBlendMode: 'screen',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0%, black 38%)',
          maskImage: 'linear-gradient(to bottom, transparent 0%, black 38%)',
        }}
      >
        <div
          className="w-full h-full bg-cover bg-bottom"
          style={{ backgroundImage: `url(${heroCloudsTex})` }}
        />
      </div>

      {/* Bottom volumetric drifting cloud bank */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute z-[7] will-change-transform"
        style={{
          left: '-4%',
          right: '-4%',
          bottom: '-6%',
          height: '78%',
          mixBlendMode: 'screen',
          transform: `translate3d(0, ${cloudTranslateY}px, 0) scale(${cloudScale})`,
          transformOrigin: 'center bottom',
        }}
      >
        {/* Back cloud layer */}
        <div
          className="cloud-back absolute inset-0"
          style={{
            opacity: 0.85,
            backgroundImage: `url(${heroCloudsTex})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center bottom',
            WebkitMaskImage:
              'linear-gradient(to bottom, transparent 0%, black 38%)',
            maskImage: 'linear-gradient(to bottom, transparent 0%, black 38%)',
          }}
        />
        {/* Front cloud layer */}
        <div
          className="cloud-front absolute inset-0"
          style={{
            backgroundImage: `url(${heroCloudsTex})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center bottom',
            WebkitMaskImage:
              'linear-gradient(to bottom, transparent 0%, black 38%)',
            maskImage: 'linear-gradient(to bottom, transparent 0%, black 38%)',
          }}
        />
      </div>

      {/* Bottom fade into the solid #1c1c1f page colour */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[8]"
        style={{
          height: '46%',
          background:
            'linear-gradient(180deg, rgba(28, 28, 31, 0) 0%, rgba(28, 28, 31, 0.85) 45%, rgba(28, 28, 31, 0.97) 82%, #1c1c1f 100%)',
        }}
      />

      {/* Right Rail: Concentric rings, thumbnails, connector, caption */}
      <div
        className="absolute inset-0 z-[9] pointer-events-none"
        style={{
          transform: `translate3d(0, ${railTranslateY}px, 0)`,
          opacity: railOpacity,
        }}
      >
        {/* Concentric rings centered on active thumbnail */}
        {[innerRingR, outerRingR].map((radius, rIdx) => (
          <div
            key={rIdx}
            aria-hidden="true"
            className="absolute rounded-full pointer-events-none"
            style={{
              width: `${radius * 2}px`,
              height: `${radius * 2}px`,
              left: `${railCenterX - radius}px`,
              top: `${activeCenterY - radius}px`,
              border: '1.6px solid rgba(255, 255, 255, 0.5)',
              opacity: introReady ? 1 : 0,
              transition:
                'top 0.9s cubic-bezier(0.65, 0, 0.35, 1), left 0.9s cubic-bezier(0.65, 0, 0.35, 1), width 0.9s cubic-bezier(0.65, 0, 0.35, 1), height 0.9s cubic-bezier(0.65, 0, 0.35, 1), opacity 0.9s ease',
            }}
          />
        ))}

        {/* Horizontal connector line */}
        <div
          aria-hidden="true"
          className="hidden sm:block absolute h-[3px] rounded-full bg-white/90"
          style={{
            width: `${connectorWidth}px`,
            left: `${connectorLeft}px`,
            top: `${activeCenterY - 1.5}px`,
            transformOrigin: 'right center',
            transform: railReveal ? 'scaleX(1)' : 'scaleX(0)',
            transition:
              'transform 0.55s cubic-bezier(0.16, 1, 0.3, 1), top 0.9s cubic-bezier(0.65, 0, 0.35, 1), left 0.9s cubic-bezier(0.65, 0, 0.35, 1)',
          }}
        />

        {/* Caption block anchored left of connector (hidden <= 640px) */}
        <div
          className="hidden sm:flex items-center gap-4 absolute text-white"
          style={{
            right: `${Math.max(24, vw - captionRight)}px`,
            top: `${activeCenterY}px`,
            transform: 'translateY(-50%)',
            transition: 'top 0.9s cubic-bezier(0.65, 0, 0.35, 1)',
          }}
        >
          <div className="text-right">
            <h2
              className="m-0 font-light tracking-[-0.01em] whitespace-nowrap"
              style={{
                fontSize: 'clamp(26px, 2.75vw, 40px)',
                textShadow: '0 4px 18px rgba(0, 0, 0, 0.36)',
                clipPath: railReveal ? 'inset(0 0% 0 0)' : 'inset(0 100% 0 0)',
                transition: 'clip-path 0.9s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              {SLIDES[activeSlide].captionTitle}
            </h2>
            <p
              className="mt-1.5 mb-0 ml-auto text-white/88 leading-snug max-w-[250px]"
              style={{
                fontSize: 'clamp(12px, 1vw, 14.5px)',
                textShadow: '0 2px 12px rgba(0, 0, 0, 0.42)',
                clipPath: railReveal ? 'inset(0 0% 0 0)' : 'inset(0 100% 0 0)',
                transition: 'clip-path 0.9s cubic-bezier(0.16, 1, 0.3, 1) 0.08s',
              }}
            >
              {SLIDES[activeSlide].captionBody}
            </p>
          </div>

          <div
            aria-hidden="true"
            className="w-[3px] rounded-full bg-white/90 shrink-0"
            style={{
              height: `${barHeight}px`,
              transformOrigin: 'top center',
              transform: railReveal ? 'scaleY(1)' : 'scaleY(0)',
              transition: 'transform 0.6s cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          />
        </div>

        {/* 3 round thumbnails */}
        {thumbLayouts.map((t, idx) => (
          <button
            key={t.label}
            type="button"
            onClick={() => triggerSlide(t.slideIndex)}
            aria-label={`Show slide ${t.slideIndex + 1}: ${t.label}`}
            className="pointer-events-auto absolute rounded-full bg-white/95 overflow-visible cursor-pointer group border-[3px] border-white/92 p-0"
            style={{
              width: `${t.size}px`,
              height: `${t.size}px`,
              top: `${t.top}px`,
              left: `${t.left}px`,
              boxShadow: '0 10px 26px rgba(0, 0, 0, 0.28)',
              transform: introReady ? 'scale(1)' : 'scale(0)',
              transition: `top 0.9s cubic-bezier(0.65, 0, 0.35, 1), left 0.9s cubic-bezier(0.65, 0, 0.35, 1), width 0.9s cubic-bezier(0.65, 0, 0.35, 1), height 0.9s cubic-bezier(0.65, 0, 0.35, 1), transform 0.7s cubic-bezier(0.16, 1, 0.3, 1) ${
                introReady ? '0ms' : `${350 + idx * 140}ms`
              }`,
            }}
          >
            {/* Active halo ring */}
            {t.isActive && (
              <span
                aria-hidden="true"
                className="absolute rounded-full pointer-events-none"
                style={{
                  inset: '-12px',
                  border: '1.5px solid rgba(255, 255, 255, 0.55)',
                }}
              />
            )}
            <span className="block w-full h-full rounded-full overflow-hidden bg-[radial-gradient(circle_at_50%_38%,#fafafb_0%,#e6e6ea_72%,#d0d0d6_100%)] transition-transform duration-300 group-hover:scale-[1.07]">
              <img
                src={t.img}
                alt={t.label}
                className="w-full h-full object-contain p-2"
              />
            </span>
          </button>
        ))}
      </div>

      {/* Floating Search & Filter Bar */}
      <div
        ref={searchBarRef}
        className="absolute left-1/2 z-[15] -translate-x-1/2 bottom-[calc(20vh+2px)] max-[640px]:bottom-[16vh]"
        style={{
          width: 'min(900px, calc(100% - 40px))',
          opacity: introReady ? 1 : 0,
          transform: introReady
            ? 'translate3d(0, 0, 0)'
            : 'translate3d(0, 30px, 0)',
          transition:
            'opacity 1s cubic-bezier(0.16, 1, 0.3, 1) 0.3s, transform 1s cubic-bezier(0.16, 1, 0.3, 1) 0.3s',
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setOpenPopover(null);
            onSubmitSearch();
          }}
          className="relative flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 sm:gap-1.5 rounded-[26px] px-3 py-2.5 sm:py-0 sm:h-[90px]"
          style={{
            backgroundColor: 'rgba(28, 28, 31, 0.72)',
            border: '1px solid rgba(197, 203, 246, 0.2)',
            boxShadow: '0 24px 70px rgba(0, 0, 0, 0.55)',
            backdropFilter: 'blur(18px)',
            WebkitBackdropFilter: 'blur(18px)',
          }}
        >
          <div className="grid grid-cols-2 sm:flex sm:flex-1 items-center gap-1.5">
            {/* Field 1: Search query (1.35x wider) */}
            <div
              onClick={() => {
                setActiveField('query');
                setOpenPopover(null);
              }}
              className={`sm:flex-[1.35] h-[64px] sm:h-[72px] rounded-[14px] px-3.5 flex items-center gap-3 cursor-pointer transition-all duration-200 ${
                activeField === 'query'
                  ? 'bg-surface-2 shadow-[0_8px_24px_rgba(0,0,0,0.28)]'
                  : 'hover:bg-hover'
              }`}
            >
              <Search
                className="w-4 h-4 shrink-0 text-ink/75"
                strokeWidth={1.6}
              />
              <div className="min-w-0 flex-1">
                <div className="text-[17px] sm:text-[20px] font-medium text-ink leading-tight">
                  Products
                </div>
                <input
                  type="search"
                  value={searchState.query}
                  onFocus={() => {
                    setActiveField('query');
                    setOpenPopover(null);
                  }}
                  onChange={(e) =>
                    onChangeSearch({ ...searchState, query: e.target.value })
                  }
                  placeholder="Search headphones..."
                  aria-label="Search products"
                  className="w-full bg-transparent border-0 p-0 text-[13px] text-muted placeholder:text-faint focus:outline-none"
                />
              </div>
            </div>

            {/* Field 2: Category */}
            <div className="relative sm:flex-1">
              <button
                type="button"
                onClick={() => {
                  setActiveField('category');
                  setOpenPopover((p) => (p === 'category' ? null : 'category'));
                }}
                className={`w-full h-[64px] sm:h-[72px] rounded-[14px] px-3.5 flex items-center gap-3 text-left cursor-pointer border-0 transition-all duration-200 ${
                  activeField === 'category' || openPopover === 'category'
                    ? 'bg-surface-2 shadow-[0_8px_24px_rgba(0,0,0,0.28)]'
                    : 'bg-transparent hover:bg-hover'
                }`}
              >
                <Layers
                  className="w-4 h-4 shrink-0 text-ink/75"
                  strokeWidth={1.6}
                />
                <div className="min-w-0">
                  <div className="text-[17px] sm:text-[20px] font-medium text-ink leading-tight">
                    Category
                  </div>
                  <div className="text-[13px] text-muted truncate">
                    {selectedCategoryName}
                  </div>
                </div>
              </button>

              {openPopover === 'category' && (
                <div className="popover-drop absolute left-0 top-full mt-3 w-52 rounded-[18px] bg-popover p-2 shadow-[0_24px_60px_rgba(0,0,0,0.5)] border border-line z-30">
                  <button
                    type="button"
                    onClick={() => {
                      onChangeSearch({ ...searchState, category: 'all' });
                      setOpenPopover('mode');
                      setActiveField('mode');
                    }}
                    className={`w-full text-left px-3.5 py-2.5 rounded-[11px] text-[13.5px] font-medium cursor-pointer transition-colors ${
                      searchState.category === 'all'
                        ? 'bg-accent text-on-accent'
                        : 'text-ink hover:bg-hover'
                    }`}
                  >
                    All categories
                  </button>
                  {categories.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        onChangeSearch({ ...searchState, category: c.id });
                        setOpenPopover('mode');
                        setActiveField('mode');
                      }}
                      className={`w-full text-left px-3.5 py-2.5 rounded-[11px] text-[13.5px] font-medium cursor-pointer transition-colors ${
                        searchState.category === c.id
                          ? 'bg-accent text-on-accent'
                          : 'text-ink hover:bg-hover'
                      }`}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Field 3: Score mode */}
            <div className="relative sm:flex-1">
              <button
                type="button"
                onClick={() => {
                  setActiveField('mode');
                  setOpenPopover((p) => (p === 'mode' ? null : 'mode'));
                }}
                className={`w-full h-[64px] sm:h-[72px] rounded-[14px] px-3.5 flex items-center gap-3 text-left cursor-pointer border-0 transition-all duration-200 ${
                  activeField === 'mode' || openPopover === 'mode'
                    ? 'bg-surface-2 shadow-[0_8px_24px_rgba(0,0,0,0.28)]'
                    : 'bg-transparent hover:bg-hover'
                }`}
              >
                <SlidersHorizontal
                  className="w-4 h-4 shrink-0 text-ink/75"
                  strokeWidth={1.6}
                />
                <div className="min-w-0">
                  <div className="text-[17px] sm:text-[20px] font-medium text-ink leading-tight">
                    Scoring
                  </div>
                  <div className="text-[13px] text-muted truncate">
                    {searchState.scoreMode === 'true'
                      ? 'TrueScore weighted'
                      : 'Unweighted plain'}
                  </div>
                </div>
              </button>

              {openPopover === 'mode' && (
                <div className="popover-drop absolute left-0 top-full mt-3 w-56 rounded-[18px] bg-popover p-2 shadow-[0_24px_60px_rgba(0,0,0,0.5)] border border-line z-30">
                  <button
                    type="button"
                    onClick={() => {
                      onChangeSearch({ ...searchState, scoreMode: 'true' });
                      setOpenPopover('risk');
                      setActiveField('risk');
                    }}
                    className={`w-full text-left px-3.5 py-2.5 rounded-[11px] text-[13.5px] font-medium cursor-pointer transition-colors ${
                      searchState.scoreMode === 'true'
                        ? 'bg-accent text-on-accent'
                        : 'text-ink hover:bg-hover'
                    }`}
                  >
                    <div>TrueScore weighted</div>
                    <div className="text-[11px] opacity-70">
                      Suspicious reviews count less
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeSearch({ ...searchState, scoreMode: 'raw' });
                      setOpenPopover('risk');
                      setActiveField('risk');
                    }}
                    className={`w-full text-left px-3.5 py-2.5 rounded-[11px] text-[13.5px] font-medium cursor-pointer transition-colors mt-1 ${
                      searchState.scoreMode === 'raw'
                        ? 'bg-accent text-on-accent'
                        : 'text-ink hover:bg-hover'
                    }`}
                  >
                    <div>Unweighted plain</div>
                    <div className="text-[11px] opacity-70">
                      Plain average of positivity
                    </div>
                  </button>
                </div>
              )}
            </div>

            {/* Field 4: Trust lens */}
            <div className="relative sm:flex-1">
              <button
                type="button"
                onClick={() => {
                  setActiveField('risk');
                  setOpenPopover((p) => (p === 'risk' ? null : 'risk'));
                }}
                className={`w-full h-[64px] sm:h-[72px] rounded-[14px] px-3.5 flex items-center gap-3 text-left cursor-pointer border-0 transition-all duration-200 ${
                  activeField === 'risk' || openPopover === 'risk'
                    ? 'bg-surface-2 shadow-[0_8px_24px_rgba(0,0,0,0.28)]'
                    : 'bg-transparent hover:bg-hover'
                }`}
              >
                <ShieldCheck
                  className="w-4 h-4 shrink-0 text-ink/75"
                  strokeWidth={1.6}
                />
                <div className="min-w-0">
                  <div className="text-[17px] sm:text-[20px] font-medium text-ink leading-tight">
                    Risk lens
                  </div>
                  <div className="text-[13px] text-muted truncate">
                    {riskLabelMap[searchState.riskFilter]}
                  </div>
                </div>
              </button>

              {openPopover === 'risk' && (
                <div className="popover-drop absolute right-0 top-full mt-3 w-52 rounded-[18px] bg-popover p-2 shadow-[0_24px_60px_rgba(0,0,0,0.5)] border border-line z-30">
                  {(['all', 'low', 'medium', 'high'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => {
                        onChangeSearch({ ...searchState, riskFilter: lvl });
                        setOpenPopover(null);
                      }}
                      className={`w-full text-left px-3.5 py-2 rounded-[11px] text-[13.5px] font-medium cursor-pointer transition-colors ${
                        searchState.riskFilter === lvl
                          ? 'bg-accent text-on-accent'
                          : 'text-ink hover:bg-hover'
                      }`}
                    >
                      {riskLabelMap[lvl]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Black 40px square submit button */}
          <button
            type="submit"
            aria-label="Explore matching products"
            className="sm:mr-2 w-full sm:w-[40px] h-[40px] rounded-[11px] bg-accent text-on-accent flex items-center justify-center border-0 cursor-pointer shrink-0 transition-transform duration-200 hover:scale-110 hover:-rotate-8"
          >
            <Send className="w-4 h-4" strokeWidth={1.8} />
          </button>
        </form>
      </div>
    </section>
  );
}
