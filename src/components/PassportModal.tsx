import React, { useEffect, useState } from 'react';
import { Award, Download, Stamp, X } from 'lucide-react';
import type { AtlasData, Trail } from '../types/atlas';

export interface PassportModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: AtlasData;
  collectedStampCodes: string[];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawStampSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  trail: Trail,
  collected: boolean,
  dateStr: string,
  index: number,
) {
  ctx.save();
  ctx.translate(cx, cy);
  const angle = collected ? (index % 2 === 0 ? -0.08 : 0.07) : 0;
  ctx.rotate(angle);

  const color = collected ? (index % 2 === 0 ? '#E8B04B' : '#5EEAD4') : 'rgba(244,241,234,0.2)';

  // Outer dashed/solid ring
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = collected ? 3 : 2;
  if (!collected) {
    ctx.setLineDash([8, 8]);
  }
  ctx.stroke();

  // Inner decorative ring
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(0, 0, radius - 14, 0, Math.PI * 2);
  ctx.strokeStyle = collected ? `${color}99` : 'rgba(244,241,234,0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Subtle glow fill
  if (collected) {
    ctx.fillStyle = `${color}14`;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stamp text
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = collected ? color : 'rgba(244,241,234,0.32)';
  ctx.font = 'bold 20px "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.fillText(trail.stampCode, 0, -34);

  ctx.fillStyle = collected ? '#F4F1EA' : 'rgba(244,241,234,0.35)';
  ctx.font = 'bold 24px "Songti SC", "Noto Serif SC", Georgia, serif';
  ctx.fillText(trail.stampTitle, 0, 2);

  ctx.fillStyle = collected ? 'rgba(244,241,234,0.72)' : 'rgba(244,241,234,0.25)';
  ctx.font = '15px "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.fillText(collected ? `COLLECTED · ${dateStr}` : 'LOCKED · NOT VISITED', 0, 42);

  ctx.restore();
}

function generatePassportPosterPng(data: AtlasData, collectedStampCodes: string[]) {
  const width = 900;
  const height = 1200;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const today = new Date();
  const dateStr = `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, '0')}.${String(
    today.getDate(),
  ).padStart(2, '0')}`;

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#0B0D13');
  bg.addColorStop(0.5, '#121622');
  bg.addColorStop(1, '#090B10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Ambient corner glow
  const glow = ctx.createRadialGradient(450, 220, 40, 450, 220, 460);
  glow.addColorStop(0, 'rgba(232,176,75,0.12)');
  glow.addColorStop(1, 'rgba(232,176,75,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid
  ctx.strokeStyle = 'rgba(244,241,234,0.035)';
  ctx.lineWidth = 1;
  for (let x = 60; x < width; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 60; y < height; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Double museum frame border
  ctx.strokeStyle = 'rgba(232,176,75,0.45)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 36, 36, width - 72, height - 72, 24);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(244,241,234,0.14)';
  ctx.lineWidth = 1;
  drawRoundedRect(ctx, 50, 50, width - 100, height - 100, 18);
  ctx.stroke();

  // Top label
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(232,176,75,0.85)';
  ctx.font = '600 18px "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.fillText('MUSEUM PASS · TIMELINE EDITION', width / 2, 118);

  // Main title
  ctx.fillStyle = '#F4F1EA';
  ctx.font = 'bold 72px "Songti SC", "Noto Serif SC", Georgia, serif';
  ctx.fillText('DANCE ATLAS', width / 2, 206);

  // Subtitle
  ctx.fillStyle = 'rgba(244,241,234,0.78)';
  ctx.font = '28px "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.fillText('时空舞池通行证', width / 2, 260);

  // Divider line
  ctx.strokeStyle = 'rgba(232,176,75,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(220, 300);
  ctx.lineTo(680, 300);
  ctx.stroke();

  // Stats strip
  const stats = [
    { label: 'STYLES / 舞种', value: String(data.styles.length) },
    { label: 'LINKS / 脉络', value: String(data.edges.length) },
    { label: 'MOVES / 动作对照', value: String(data.moves.length) },
    {
      label: 'STAMPS / 已集印章',
      value: `${collectedStampCodes.length}/${data.trails.length}`,
    },
  ];
  const statWidth = 176;
  const startX = (width - statWidth * stats.length) / 2;
  stats.forEach((st, i) => {
    const cx = startX + statWidth * i + statWidth / 2;
    ctx.fillStyle = '#F4F1EA';
    ctx.font = 'bold 34px "Songti SC", "Noto Serif SC", Georgia, serif';
    ctx.fillText(st.value, cx, 366);

    ctx.fillStyle = 'rgba(244,241,234,0.48)';
    ctx.font = '14px "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.fillText(st.label, cx, 400);
  });

  // Stamp chamber card
  ctx.fillStyle = 'rgba(23,27,37,0.78)';
  drawRoundedRect(ctx, 84, 456, width - 168, 490, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244,241,234,0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = 'rgba(244,241,234,0.5)';
  ctx.font = '600 15px "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.fillText('OFFICIAL TRAIL STAMPS', width / 2, 502);

  // Draw stamps neatly centered
  const trails = data.trails;
  if (trails.length === 1) {
    drawStampSeal(
      ctx,
      width / 2,
      705,
      138,
      trails[0],
      collectedStampCodes.includes(trails[0].stampCode),
      dateStr,
      0,
    );
  } else if (trails.length === 2) {
    drawStampSeal(
      ctx,
      290,
      705,
      132,
      trails[0],
      collectedStampCodes.includes(trails[0].stampCode),
      dateStr,
      0,
    );
    drawStampSeal(
      ctx,
      610,
      705,
      132,
      trails[1],
      collectedStampCodes.includes(trails[1].stampCode),
      dateStr,
      1,
    );
  } else {
    const cols = Math.min(3, trails.length);
    const cellW = (width - 210) / cols;
    trails.slice(0, 6).forEach((t, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = 105 + cellW * col + cellW / 2;
      const cy = trails.length <= 3 ? 705 : row === 0 ? 630 : 815;
      drawStampSeal(
        ctx,
        cx,
        cy,
        trails.length <= 3 ? 102 : 84,
        t,
        collectedStampCodes.includes(t.stampCode),
        dateStr,
        idx,
      );
    });
  }

  // Footer
  ctx.fillStyle = 'rgba(244,241,234,0.68)';
  ctx.font = '20px "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.fillText(`ISSUED ${dateStr}`, width / 2, 1028);

  ctx.fillStyle = 'rgba(232,176,75,0.78)';
  ctx.font = '18px "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.fillText('开源舞蹈谱系数字博物馆 · dance-atlas', width / 2, 1078);

  ctx.fillStyle = 'rgba(244,241,234,0.35)';
  ctx.font = '14px "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.fillText('STREET · CLUB · LATIN · MOVEMENT GENEALOGY', width / 2, 1114);

  const link = document.createElement('a');
  link.download = 'dance-atlas-passport.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export const PassportModal: React.FC<PassportModalProps> = ({
  isOpen,
  onClose,
  data,
  collectedStampCodes,
}) => {
  const [exported, setExported] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const today = new Date();
  const dateLabel = `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, '0')}.${String(
    today.getDate(),
  ).padStart(2, '0')}`;

  const handleExport = () => {
    generatePassportPosterPng(data, collectedStampCodes);
    setExported(true);
    window.setTimeout(() => setExported(false), 2600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="时空舞池护照"
    >
      <div
        className="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-amber-400/25 bg-[#121622] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Stamp className="h-5 w-5 text-amber-300" />
            <div>
              <h2 className="font-editorial text-xl font-medium text-[#F4F1EA]">
                时空舞池护照
              </h2>
              <p className="text-[11px] tracking-wider text-white/45 uppercase">
                Dance Atlas Passport · {collectedStampCodes.length}/{data.trails.length} 枚印章
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-white/10 bg-white/5 p-2 text-white/60 transition-colors hover:bg-white/10 hover:text-[#F4F1EA]"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="max-h-[75vh] space-y-6 overflow-y-auto p-6">
          {/* Stats ribbon */}
          <div className="grid grid-cols-3 gap-3 rounded-2xl border border-white/10 bg-[#0B0D13]/75 p-4 text-center">
            <div>
              <div className="font-editorial text-xl font-semibold text-[#F4F1EA]">
                {data.styles.length}
              </div>
              <div className="text-[11px] text-white/45">舞种节点</div>
            </div>
            <div className="border-x border-white/10">
              <div className="font-editorial text-xl font-semibold text-[#F4F1EA]">
                {data.edges.length}
              </div>
              <div className="text-[11px] text-white/45">谱系脉络</div>
            </div>
            <div>
              <div className="font-editorial text-xl font-semibold text-[#F4F1EA]">
                {data.moves.length}
              </div>
              <div className="text-[11px] text-white/45">动作对照</div>
            </div>
          </div>

          {/* Stamps Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {data.trails.map((trail, idx) => {
              const collected = collectedStampCodes.includes(trail.stampCode);
              const accent = idx % 2 === 0 ? '#E8B04B' : '#5EEAD4';

              return (
                <div
                  key={trail.id}
                  className={`relative flex flex-col items-center justify-center gap-3 rounded-2xl p-6 text-center transition-all ${
                    collected
                      ? 'border border-amber-400/35 bg-gradient-to-b from-[#171B25] to-[#0B0D13]'
                      : 'border border-dashed border-white/15 bg-[#0B0D13]/40'
                  }`}
                >
                  <div
                    className={`flex h-32 w-32 flex-col items-center justify-center rounded-full border-2 px-2 ${
                      collected ? 'shadow-[0_0_28px_rgba(232,176,75,0.2)]' : 'border-dashed'
                    }`}
                    style={{
                      borderColor: collected ? accent : 'rgba(244,241,234,0.18)',
                      backgroundColor: collected ? `${accent}14` : 'transparent',
                      transform: collected ? `rotate(${idx % 2 === 0 ? -5 : 4}deg)` : 'none',
                    }}
                  >
                    <Award
                      className="mb-1.5 h-5 w-5"
                      style={{ color: collected ? accent : 'rgba(244,241,234,0.28)' }}
                    />
                    <span
                      className="font-mono text-[10.5px] font-semibold tracking-wide whitespace-nowrap"
                      style={{ color: collected ? accent : 'rgba(244,241,234,0.35)' }}
                    >
                      {trail.stampCode}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div
                      className={`font-editorial text-lg font-medium ${
                        collected ? 'text-[#F4F1EA]' : 'text-white/40'
                      }`}
                    >
                      {trail.stampTitle}
                    </div>
                    <div className="text-xs text-white/45">
                      {collected ? `已盖章 · ${dateLabel}` : `完成「${trail.title}」即可点亮`}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Export Button */}
          <div className="flex flex-col items-center gap-2 pt-2">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 px-6 py-3.5 text-sm font-semibold text-[#0B0D13] shadow-lg transition-colors hover:bg-amber-300 sm:w-auto"
            >
              <Download className="h-4 w-4" />
              {exported ? '已下载 3:4 护照海报！' : '导出小红书 3:4 护照海报 PNG'}
            </button>
            <p className="text-[11px] text-white/40">
              生成 900×1200 高清暗调博物馆纪念海报，可直接发小红书 / 朋友圈
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
