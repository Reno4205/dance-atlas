import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Globe2,
  Info,
  Languages,
  Layers,
  Pause,
  Volume2,
} from 'lucide-react';
import rawAtlasData from './generated/atlas-data.json';
import type { AtlasData } from './types/atlas';
import type { AtlasEnOverlay } from './i18n/types';
import { localizeAtlasData } from './i18n/localizeData';
import { useLanguage } from './i18n/LanguageContext';
import { GROOVE_PRESETS, useGroovePlayer } from './audio/grooveEngine';

const GlobeAtlas = React.lazy(() =>
  import('./components/GlobeAtlas').then((m) => ({ default: m.GlobeAtlas })),
);
const MoveLabView = React.lazy(() =>
  import('./components/MoveLabView').then((m) => ({ default: m.MoveLabView })),
);
const AboutModal = React.lazy(() =>
  import('./components/AboutModal').then((m) => ({ default: m.AboutModal })),
);

type ViewTab = 'globe' | 'moves';

const baseAtlasData = rawAtlasData as unknown as AtlasData;

let cachedEnOverlay: AtlasEnOverlay | null = null;
let enOverlayPromise: Promise<AtlasEnOverlay> | null = null;

function loadEnOverlay(): Promise<AtlasEnOverlay> {
  if (cachedEnOverlay) return Promise.resolve(cachedEnOverlay);
  if (!enOverlayPromise) {
    enOverlayPromise = import('./generated/atlas-i18n-en.json').then((mod) => {
      cachedEnOverlay = (mod.default ?? mod) as unknown as AtlasEnOverlay;
      return cachedEnOverlay;
    });
  }
  return enOverlayPromise;
}

class MuseumErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B0D13] p-6 text-center text-[#F4F1EA]">
          <p className="text-xs tracking-[0.25em] text-amber-300/80 uppercase">
            Dance Atlas · Display Notice
          </p>
          <h1 className="font-editorial mt-3 text-2xl font-semibold">
            Display error / 展厅渲染遇到了一个小故障
          </h1>
          <p className="mt-2 max-w-md text-sm text-[#9AA0AE]">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 rounded-full border border-white/15 bg-white/10 px-5 py-2 text-sm text-[#F4F1EA] hover:bg-white/15"
          >
            Reload / 重新加载
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const VALID_STYLE_IDS = new Set(baseAtlasData.styles.map((s) => s.id));
const VALID_MOVE_IDS = new Set(baseAtlasData.moves.map((m) => m.id));
const DEFAULT_MOVE_ID = baseAtlasData.moves[0]?.id ?? null;

function parseHashRoute(rawHash: string): {
  tab: ViewTab;
  styleId: string | null;
  moveId: string | null;
} {
  const hash = rawHash.replace(/^#\/?/, '');
  const [route, queryStr] = hash.split('?');
  const params = new URLSearchParams(queryStr ?? '');
  const rawStyleId = params.get('style');
  const rawMoveId = params.get('move');
  const styleId = rawStyleId && VALID_STYLE_IDS.has(rawStyleId) ? rawStyleId : null;
  const moveId = rawMoveId && VALID_MOVE_IDS.has(rawMoveId) ? rawMoveId : null;
  if (route === 'moves') {
    return { tab: 'moves', styleId: null, moveId: moveId ?? DEFAULT_MOVE_ID };
  }
  if (moveId && route !== 'globe') {
    return { tab: 'moves', styleId: null, moveId };
  }
  return { tab: 'globe', styleId, moveId: null };
}

function formatHashRoute(
  tab: ViewTab,
  styleId: string | null,
  moveId: string | null,
): string {
  const params = new URLSearchParams();
  if (tab === 'globe' && styleId) {
    params.set('style', styleId);
  }
  if (tab === 'moves' && moveId) {
    params.set('move', moveId);
  }
  const qs = params.toString();
  return `#${tab}${qs ? `?${qs}` : ''}`;
}

function AppContent() {
  const { lang, toggleLang, isEn, t } = useLanguage();
  const [enOverlay, setEnOverlay] = useState<AtlasEnOverlay | null>(() => cachedEnOverlay);

  useEffect(() => {
    if (lang !== 'en' || enOverlay) return;
    let active = true;
    loadEnOverlay()
      .then((loaded) => {
        if (active) setEnOverlay(loaded);
      })
      .catch(() => {
        // Fallback gracefully to base data if dynamic chunk fails
      });
    return () => {
      active = false;
    };
  }, [lang, enOverlay]);

  const atlasData = useMemo(
    () => (lang === 'en' && enOverlay ? localizeAtlasData(baseAtlasData, enOverlay, 'en') : baseAtlasData),
    [lang, enOverlay],
  );

  const initial = useMemo(() => parseHashRoute(window.location.hash), []);
  const [activeTab, setActiveTab] = useState<ViewTab>(initial.tab);
  const [selectedStyleId, setSelectedStyleId] = useState<string | null>(initial.styleId);
  const [highlightStyleIds, setHighlightStyleIds] = useState<string[]>([]);
  const [activeMoveId, setActiveMoveId] = useState<string | null>(
    initial.moveId ?? DEFAULT_MOVE_ID,
  );
  const [isAboutOpen, setIsAboutOpen] = useState(false);

  const didSyncInitialUrlRef = useRef(false);
  const lastSyncedHashRef = useRef<string>('');

  const groovePlayer = useGroovePlayer();

  useEffect(() => {
    const syncFromHash = () => {
      const currentHash = window.location.hash;
      const next = parseHashRoute(currentHash);
      const canonical = formatHashRoute(next.tab, next.styleId, next.moveId);
      if (currentHash === lastSyncedHashRef.current || canonical === lastSyncedHashRef.current) {
        return;
      }
      lastSyncedHashRef.current = canonical;
      if (currentHash !== canonical) {
        window.history.replaceState(null, '', canonical);
      }
      setActiveTab(next.tab);
      setSelectedStyleId(next.tab === 'globe' ? next.styleId : null);
      if (next.tab === 'moves') {
        setActiveMoveId(next.moveId ?? DEFAULT_MOVE_ID);
      }
    };
    window.addEventListener('hashchange', syncFromHash);
    window.addEventListener('popstate', syncFromHash);
    return () => {
      window.removeEventListener('hashchange', syncFromHash);
      window.removeEventListener('popstate', syncFromHash);
    };
  }, []);

  useEffect(() => {
    const nextHash = formatHashRoute(activeTab, selectedStyleId, activeMoveId);

    if (!didSyncInitialUrlRef.current) {
      didSyncInitialUrlRef.current = true;
      lastSyncedHashRef.current = nextHash;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash);
      }
      return;
    }

    if (nextHash === lastSyncedHashRef.current) {
      return;
    }

    lastSyncedHashRef.current = nextHash;
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash);
    }
  }, [activeTab, selectedStyleId, activeMoveId]);

  const handleSelectTab = useCallback((tab: ViewTab) => {
    setActiveTab(tab);
    if (tab === 'moves') {
      setSelectedStyleId(null);
    }
  }, []);

  const handleCloseAbout = useCallback(() => setIsAboutOpen(false), []);

  const handleViewInAtlas = useCallback((styleIds: string[]) => {
    setHighlightStyleIds(styleIds);
    if (styleIds.length > 0) {
      setSelectedStyleId(styleIds[0]);
    }
    setActiveTab('globe');
  }, []);

  const handleOpenMove = useCallback((moveId: string) => {
    setActiveMoveId(moveId);
    setSelectedStyleId(null);
    setActiveTab('moves');
  }, []);

  const handleSelectStyle = useCallback((styleId: string | null) => {
    setSelectedStyleId(styleId);
    if (styleId === null) {
      setHighlightStyleIds([]);
    }
  }, []);

  const activePresetMeta = groovePlayer.activePreset
    ? GROOVE_PRESETS[groovePlayer.activePreset]
    : null;

  const navItems: Array<{
    id: ViewTab;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'globe', label: t('app.navGlobe'), shortLabel: t('app.navGlobeShort'), icon: Globe2 },
    { id: 'moves', label: t('app.navMoves'), shortLabel: t('app.navMovesShort'), icon: Layers },
  ];

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[#060911] text-[#F4F1EA]">
      {/* Museum Header Nav (2 focused pillars: Globe + Move Lab) */}
      <header className="z-40 flex h-12 flex-none items-center justify-between gap-2 border-b border-white/[0.08] bg-[#090C14]/95 px-3 backdrop-blur-md md:h-auto md:gap-3 md:px-5 md:py-2.5">
        <button
          type="button"
          onClick={() => handleSelectTab('globe')}
          className="flex min-w-0 items-center gap-2 text-left md:gap-2.5 cursor-pointer"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-300/30 bg-amber-400/10 text-[11px] font-bold tracking-wider text-amber-200 md:h-8 md:w-8 md:text-xs">
            DA
          </span>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <h1 className="font-editorial truncate text-[15px] font-semibold tracking-wide text-[#F4F1EA] md:text-lg">
                {t('app.title')}
              </h1>
              <span className="hidden text-[10px] tracking-[0.2em] text-[#7E88A0] uppercase xl:inline">
                {t('app.tagline')}
              </span>
            </div>
            <p className="hidden truncate text-[11px] text-[#8D96AA] md:block">
              {t('app.stats', {
                styles: atlasData.styles.length,
                pioneers: atlasData.pioneers.length,
                edges: atlasData.edges.length,
              })}
            </p>
          </div>
        </button>

        {/* Desktop Primary Tabs (2 core pillars) */}
        <nav
          aria-label={t('app.navLabel')}
          className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] p-1 md:flex"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => handleSelectTab(item.id)}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-[#F4F1EA] text-[#0B0D13] shadow-sm'
                    : 'text-[#AEB6C8] hover:bg-white/[0.06] hover:text-[#F4F1EA]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Utilities: Language Switcher + About */}
        <div className="flex shrink-0 items-center gap-1.5 md:gap-2">
          <button
            type="button"
            onClick={toggleLang}
            className="flex h-8 items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] px-2.5 text-[11px] font-medium text-[#E5E9F2] transition hover:border-amber-300/40 hover:bg-white/10 cursor-pointer"
            title={isEn ? '切换为中文' : 'Switch to English'}
            aria-label={isEn ? 'Switch to Chinese' : 'Switch to English'}
          >
            <Languages className="h-3.5 w-3.5 text-amber-200/90" />
            <span className={lang === 'zh' ? 'text-[#F4F1EA] font-semibold' : 'text-[#8D96AA]'}>
              中
            </span>
            <span className="text-white/25">/</span>
            <span className={lang === 'en' ? 'text-[#F4F1EA] font-semibold' : 'text-[#8D96AA]'}>
              EN
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsAboutOpen(true)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-[#CBD3E1] transition hover:border-amber-300/40 hover:bg-white/10 hover:text-[#F4F1EA] cursor-pointer"
            title={t('about.buttonTitle')}
            aria-label={t('about.buttonTitle')}
          >
            <Info className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        {activeTab === 'globe' && (
          <div className="relative h-full w-full">
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center bg-[#060912] text-xs tracking-wider text-[#8D96AA]">
                  {t('app.loadingView')}
                </div>
              }
            >
              <GlobeAtlas
                data={atlasData}
                selectedStyleId={selectedStyleId}
                highlightStyleIds={highlightStyleIds}
                onSelectStyle={handleSelectStyle}
                onOpenMove={handleOpenMove}
                groovePlayer={groovePlayer}
              />
            </Suspense>
          </div>
        )}

        {activeTab === 'moves' && (
          <div className="h-full overflow-y-auto pb-6 md:pb-0">
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center text-xs tracking-wider text-[#8D96AA]">
                  {t('app.loadingView')}
                </div>
              }
            >
              <MoveLabView
                data={atlasData}
                activeMoveId={activeMoveId}
                onSelectMove={(moveId) => setActiveMoveId(moveId)}
                onViewInAtlas={handleViewInAtlas}
                groovePlayer={groovePlayer}
              />
            </Suspense>
          </div>
        )}
      </main>

      {/* Clean 2-Pillar Mobile Bottom Navigation Bar */}
      <nav
        aria-label={t('app.navLabel')}
        className="pb-safe z-40 grid flex-none grid-cols-2 border-t border-white/[0.08] bg-[#090C14]/96 pt-1.5 backdrop-blur-xl md:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => handleSelectTab(item.id)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition ${
                active ? 'text-amber-300' : 'text-[#8D96AA] active:text-[#F4F1EA]'
              }`}
            >
              <Icon className={`h-[18px] w-[18px] ${active ? 'stroke-[2.2]' : 'stroke-[1.7]'}`} />
              <span className="text-[11px] font-medium leading-tight">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Subtle Floating Groove Status Bar when playing */}
      {groovePlayer.isPlaying && activePresetMeta && (
        <div className="fixed right-3 bottom-[calc(70px+env(safe-area-inset-bottom,0px))] z-50 flex items-center gap-2.5 rounded-full border border-white/15 bg-[#121622]/95 px-3.5 py-2 text-xs shadow-2xl backdrop-blur-md md:right-4 md:bottom-4 md:gap-3 md:px-4">
          <Volume2
            className="h-4 w-4 shrink-0 animate-pulse"
            style={{ color: activePresetMeta.color }}
          />
          <div className="truncate">
            <span className="font-medium text-[#F4F1EA]">
              {isEn ? activePresetMeta.enName : activePresetMeta.name}
            </span>
            <span className="ml-1.5 text-[#8D96AA]">
              {activePresetMeta.displayBpmMultiplier === 2
                ? `${groovePlayer.bpm * 2} BPM (${groovePlayer.bpm}×2)`
                : `${groovePlayer.bpm} BPM`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => groovePlayer.stop()}
            className="ml-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-[#F4F1EA] hover:bg-white/20"
            title={t('app.stopGroove')}
            aria-label={t('app.stopGroove')}
          >
            <Pause className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* About & Attribution Modal */}
      <Suspense fallback={null}>
        <AboutModal
          isOpen={isAboutOpen}
          onClose={handleCloseAbout}
          data={atlasData}
        />
      </Suspense>
    </div>
  );
}

export default function App() {
  return (
    <MuseumErrorBoundary>
      <AppContent />
    </MuseumErrorBoundary>
  );
}
