/**
 * Helpers for parsing bilingual city labels formatted as "中文 · English".
 * Handles multi-dot Chinese names (e.g. "圣地亚哥·德·古巴（东方省）· Santiago de Cuba (Oriente)")
 * by splitting on the last middot when the trailing segment contains Latin letters.
 */

const SHORTEN_RE_LIST: Array<[RegExp, string]> = [
  [/,\s*(CA|NYC|IL|MI|LA|TN|Bahia)$/i, ''],
  [/\s*\/\s*UDC$/i, ''],
  [/\s*\/\s*Jackson$/i, ''],
  [/^Los Angeles$/i, 'LA'],
  [/^Rio de Janeiro$/i, 'Rio'],
  [/^Ile-Ife\s*\/\s*Lagos$/i, 'Ile-Ife'],
  [/^Ile-Ife\s*\/\s*Oyo(?:\s*\(.*\))?$/i, 'Ile-Ife / Oyo'],
  [/\s*\(Oriente\)$/i, ''],
];

function shortenCityPart(raw: string): string {
  let out = raw.trim();
  for (const [re, rep] of SHORTEN_RE_LIST) {
    out = out.replace(re, rep);
  }
  return out.replace(/[（(][^）)]*[）)]/g, '').trim() || raw.trim();
}

export function splitBilingualCity(city: string): { zh: string; en: string } {
  const trimmed = city.trim();
  const lastIdx = trimmed.lastIndexOf('·');
  if (lastIdx > 0) {
    const right = trimmed.slice(lastIdx + 1).trim();
    const left = trimmed.slice(0, lastIdx).trim();
    if (/[A-Za-z]/.test(right) && left.length > 0) {
      return { zh: left, en: right };
    }
  }
  return { zh: trimmed, en: '' };
}

export function parseCityLabel(
  city: string,
  isEn: boolean,
): { primary: string; secondary: string } {
  if (isEn) {
    const clean = shortenCityPart(city);
    return { primary: clean || city, secondary: '' };
  }
  const { zh, en } = splitBilingualCity(city);
  const primary = zh.replace(/[（(][^）)]*[）)]/g, '').trim() || zh || city;
  const secondary = en ? shortenCityPart(en) : '';
  return { primary, secondary };
}

export function shortCityLabel(city: string | undefined, fallback: string): string {
  if (!city) return fallback;
  const { zh, en } = splitBilingualCity(city);
  if (en && zh) {
    return zh.replace(/[（(][^）)]*[）)]/g, '').trim() || zh;
  }
  return shortenCityPart(city);
}
