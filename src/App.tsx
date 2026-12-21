import React, { useCallback, useEffect, useState } from 'react';
import {
  Compass,
  Globe2,
  Layers,
  Map as MapIcon,
  Pause,
  Stamp,
  Volume2,
  X,
} from 'lucide-react';
import rawAtlasData from './generated/atlas-data.json';
import type { AtlasData } from './types/atlas';
import { GROOVE_PRESETS, useGroovePlayer } from './audio/grooveEngine';
import { GlobeAtlas } from './components/GlobeAtlas';
import { AtlasCanvas } from './components/AtlasCanvas';
import { NodeDrawer } from './components/NodeDrawer';
import { MoveLabView } from './components/MoveLabView';
import { TrailGuideView } from './components/TrailGuideView';
import { PassportModal } from './components/PassportModal';
import { MobileExplorer } from './components/MobileExplorer';

type ViewTab = 'globe' | 'moves' | 'trails' | 'atlas';

const STORAGE_KEY = 'dance-atlas-stamps-v1';
const atlasData = rawAtlasData as unknown as AtlasData;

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
            展厅渲染遇到了一个小故障
          </h1>
          <p className="mt-2 max-w-md text-sm text-[#9AA0AE]">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 rounded-full border border-white/15 bg-white/10 px-5 py-2 text-sm text-[#F4F1EA] hover:bg-white/15"
          >
            重新加载页面
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function readInitialHash(): {
  tab: ViewTab;
  styleId: string | null;
  moveId: string | null;
} {
  const hash = window.location.hash.replace(/^#\/?/, '');
  const [route, queryStr] = hash.split('?');
  const params = new URLSearchParams(queryStr ?? '');
  const styleId = params.get('style');
  const moveId = params.get('move');
  if (route === 'moves' || moveId) {
    return { tab: 'moves', styleId, moveId };
  }
  if (route === 'trails') {
    return { tab: 'trails', styleId, moveId };
  }
  if (route === 'atlas') {
    return { tab: 'atlas', styleId, moveId };
  }
  return { tab: 'globe', styleId, moveId };
}

function AppContent() {
  const initial = readInitialHash();
  const [activeTab, setActiveTab] = useState<ViewTab>(initial.tab);
  const [selectedStyleId, setSelectedStyleId] = useState<string | null>(initial.styleId);
  const [highlightStyleIds, setHighlightStyleIds] = useState<string[]>([]);
  const [activeMoveId, setActiveMoveId] = useState<string | null>(
    initial.moveId ?? atlasData.moves[0]?.id ?? null,
  );
  const [isPassportOpen, setIsPassportOpen] = useState(false);
  const [mobileShowFullAtlas, setMobileShowFullAtlas] = useState(false);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768,
  );

  const [collectedStampCodes, setCollectedStampCodes] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const groovePlayer = useGroovePlayer();

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(collectedStampCodes));
    } catch {
      // ignore storage errors in private mode
    }
  }, [collectedStampCodes]);

  useEffect(() => {
    const params = new URLSearchParams();
    if ((activeTab === 'globe' || activeTab === 'atlas') && selectedStyleId) {
      params.set('style', selectedStyleId);
    }
    if (activeTab === 'moves' && activeMoveId) {
      params.set('move', activeMoveId);
    }
    const qs = params.toString();
    const nextHash = `#${activeTab}${qs ? `?${qs}` : ''}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
  }, [activeTab, selectedStyleId, activeMoveId]);

  const handleCollectStamp = useCallback((stampCode: string) => {
    setCollectedStampCodes((prev) =>
      prev.includes(stampCode) ? prev : [...prev, stampCode],
    );
  }, []);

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
    { id: 'globe', label: '全球地球仪', shortLabel: '地球', icon: Globe2 },
    { id: 'moves', label: '动作对照台', shortLabel: '对照', icon: Layers },
    { id: 'trails', label: '主题导览', shortLabel: '导览', icon: Compass },
    { id: 'atlas', label: '谱系长卷', shortLabel: '长卷', icon: MapIcon },
  ];

  const showMobileLanding = isMobile && activeTab === 'atlas' && !mobileShowFullAtlas;

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[#060911] text-[#F4F1EA]">
      {/* Museum Header Nav */}
      <header className="z-40 flex flex-none items-center justify-between gap-2 border-b border-white/[0.08] bg-[#090C14]/95 px-3 py-2 backdrop-blur-md md:gap-3 md:px-5 md:py-2.5">
        <button
          type="button"
          onClick={() => {
            setActiveTab('globe');
          }}
          className="flex min-w-0 items-center gap-2.5 text-left"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-300/30 bg-amber-400/10 text-xs font-bold tracking-wider text-amber-200">
            DA
          </span>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <h1 className="font-editorial truncate text-base font-semibold tracking-wide text-[#F4F1EA] md:text-lg">
                Dance Atlas
              </h1>
              <span className="hidden text-[10px] tracking-[0.2em] text-[#7E88A0] uppercase xl:inline">
                Global Street, Club &amp; Afro-Latin
              </span>
            </div>
            <p className="hidden truncate text-[11px] text-[#8D96AA] sm:block">
              {atlasData.styles.length} 舞种 · {atlasData.pioneers.length} 位先驱 ·{' '}
              {atlasData.edges.length} 跨洋脉络 · 开源数字博物馆
            </p>
          </div>
        </button>

        {/* Primary Tabs */}
        <nav
          aria-label="主导航"
          className="flex items-center gap-0.5 rounded-full border border-white/10 bg-white/[0.03] p-1 md:gap-1"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id === 'atlas' && isMobile) {
                    setMobileShowFullAtlas(false);
                  }
                }}
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium transition md:px-3 ${
                  active
                    ? 'bg-[#F4F1EA] text-[#0B0D13] shadow-sm'
                    : 'text-[#AEB6C8] hover:bg-white/[0.06] hover:text-[#F4F1EA]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{item.label}</span>
                <span className="sm:hidden">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>

        {/* Passport Button */}
        <button
          type="button"
          onClick={() => setIsPassportOpen(true)}
          className="flex shrink-0 items-center gap-1.5 rounded-full border border-amber-300/25 bg-amber-300/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-300/20 md:px-3"
          title="查看时空舞池通行证"
        >
          <Stamp className="h-3.5 w-3.5" />
          <span className="hidden md:inline">舞池护照</span>
          <span className="rounded-full bg-amber-200/20 px-1.5 py-0.5 text-[10px] leading-none text-amber-100">
            {collectedStampCodes.length}/{atlasData.trails.length}
          </span>
        </button>
      </header>

      {/* Main Content Stage */}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        {activeTab === 'globe' && (
          <div className="relative h-full w-full">
            <GlobeAtlas
              data={atlasData}
              selectedStyleId={selectedStyleId}
              highlightStyleIds={highlightStyleIds}
              onSelectStyle={handleSelectStyle}
              onOpenMove={handleOpenMove}
              groovePlayer={groovePlayer}
            />
          </div>
        )}

        {activeTab === 'atlas' &&
          (showMobileLanding ? (
            <div className="h-full overflow-y-auto">
              <MobileExplorer
                data={atlasData}
                collectedStampCodes={collectedStampCodes}
                onOpenAtlasFull={(styleIds) => {
                  if (styleIds && styleIds.length > 0) {
                    setHighlightStyleIds(styleIds);
                    setSelectedStyleId(styleIds[0]);
                  }
                  setMobileShowFullAtlas(true);
                }}
                onOpenMove={handleOpenMove}
                onOpenTrails={() => setActiveTab('trails')}
                onOpenPassport={() => setIsPassportOpen(true)}
                onSelectStyle={(styleId) => setSelectedStyleId(styleId)}
                groovePlayer={groovePlayer}
              />
            </div>
          ) : (
            <div className="relative h-full w-full">
              {isMobile && (
                <button
                  type="button"
                  onClick={() => setMobileShowFullAtlas(false)}
                  className="absolute top-3 left-3 z-20 rounded-full border border-white/15 bg-[#0E1119]/90 px-3 py-1.5 text-xs text-[#F4F1EA] backdrop-blur-md"
                >
                  ← 返回卡片浏览
                </button>
              )}
              <AtlasCanvas
                data={atlasData}
                selectedStyleId={selectedStyleId}
                highlightStyleIds={highlightStyleIds}
                onSelectStyle={handleSelectStyle}
                onOpenMove={handleOpenMove}
                groovePlayer={groovePlayer}
              />
              {highlightStyleIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setHighlightStyleIds([])}
                  className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-amber-300/35 bg-[#121622]/95 px-3.5 py-1.5 text-xs text-amber-200 shadow-lg backdrop-blur-md hover:bg-[#1a2032]"
                >
                  <span>已高亮 {highlightStyleIds.length} 个关联舞种</span>
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}

        {activeTab === 'moves' && (
          <div className="h-full overflow-y-auto">
            <MoveLabView
              data={atlasData}
              activeMoveId={activeMoveId}
              onSelectMove={(moveId) => setActiveMoveId(moveId)}
              onViewInAtlas={handleViewInAtlas}
              groovePlayer={groovePlayer}
            />
          </div>
        )}

        {activeTab === 'trails' && (
          <div className="h-full overflow-y-auto">
            <TrailGuideView
              data={atlasData}
              collectedStampCodes={collectedStampCodes}
              onCollectStamp={handleCollectStamp}
              onViewInAtlas={handleViewInAtlas}
              onOpenMove={handleOpenMove}
              onOpenPassport={() => setIsPassportOpen(true)}
              groovePlayer={groovePlayer}
            />
          </div>
        )}

        {/* Style Detail Drawer ONLY for 2D/2.5D Atlas & Mobile Explorer (Globe has its own Spotlight Panel) */}
        {activeTab === 'atlas' && (
          <NodeDrawer
            data={atlasData}
            styleId={selectedStyleId}
            onClose={() => setSelectedStyleId(null)}
            onSelectStyle={(styleId) => setSelectedStyleId(styleId)}
            onOpenMove={handleOpenMove}
            groovePlayer={groovePlayer}
          />
        )}
      </main>

      {/* Subtle Floating Groove Status Bar when playing */}
      {groovePlayer.isPlaying && activePresetMeta && (
        <div className="fixed right-4 bottom-4 z-50 flex items-center gap-3 rounded-full border border-white/15 bg-[#121622]/95 px-4 py-2 text-xs shadow-2xl backdrop-blur-md">
          <Volume2
            className="h-4 w-4 animate-pulse"
            style={{ color: activePresetMeta.color }}
          />
          <div>
            <span className="font-medium text-[#F4F1EA]">
              {activePresetMeta.name}
            </span>
            <span className="ml-2 text-[#8D96AA]">{groovePlayer.bpm} BPM</span>
          </div>
          <button
            type="button"
            onClick={() => groovePlayer.stop()}
            className="ml-1 flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-[#F4F1EA] hover:bg-white/20"
            title="停止节拍器"
          >
            <Pause className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Passport Modal */}
      <PassportModal
        isOpen={isPassportOpen}
        onClose={() => setIsPassportOpen(false)}
        data={atlasData}
        collectedStampCodes={collectedStampCodes}
      />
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
