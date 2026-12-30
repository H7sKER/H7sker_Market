import marketHeroImg from '../../assets/images/market_hero_scripts_1798648517035.jpg';
import marketScriptImg from '../../assets/images/market_prod_script_1798648517967.jpg';
import marketApkImg from '../../assets/images/market_prod_apk_1798648516822.jpg';
import marketTemplateImg from '../../assets/images/market_prod_template_1798648517676.jpg';
import marketBotImg from '../../assets/images/market_prod_bot_1798648517017.jpg';
import type { MarketCoverKey, MarketProductCategory } from '../../types/market';

export const MARKET_HERO_IMAGE = marketHeroImg;

export const MARKET_COVER_MAP: Record<MarketCoverKey, { label: string; src: string }> = {
  script: { label: 'Script Module', src: marketScriptImg },
  apk: { label: 'Android App', src: marketApkImg },
  template: { label: 'UI Template', src: marketTemplateImg },
  bot: { label: 'Bot & API', src: marketBotImg },
};

export const MARKET_COVER_OPTIONS: Array<{ key: MarketCoverKey; label: string; src: string }> = [
  { key: 'script', label: 'Script Module', src: marketScriptImg },
  { key: 'apk', label: 'Android App', src: marketApkImg },
  { key: 'template', label: 'UI Template', src: marketTemplateImg },
  { key: 'bot', label: 'Bot & API', src: marketBotImg },
];

export function resolveProductImage(product: { coverKey: MarketCoverKey; coverImageUrl?: string }): string {
  const custom = product.coverImageUrl?.trim();
  if (custom && (custom.startsWith('https://') || custom.startsWith('http://'))) {
    return custom;
  }
  return MARKET_COVER_MAP[product.coverKey]?.src || marketScriptImg;
}

export function defaultCoverForCategory(category: MarketProductCategory): MarketCoverKey {
  switch (category) {
    case 'Android Apps':
      return 'apk';
    case 'Templates':
    case 'UI Kits':
    case 'Assets':
      return 'template';
    case 'Bots & APIs':
    case 'Databases':
    case 'Tools':
      return 'bot';
    case 'Scripts':
    default:
      return 'script';
  }
}
