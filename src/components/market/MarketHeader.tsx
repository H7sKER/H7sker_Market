import { PackageCheck, Search, Settings, ShieldCheck, X } from 'lucide-react';
import { CandySymbol, H7MarketBrandMark } from '../CandyLogo';
import { MARKET_CATEGORIES, type MarketCategory, type MarketView } from '../../types/market';
import { formatCandy } from '../../utils/candyLogic';
import { playTap } from '../../utils/sound';

interface MarketHeaderProps {
  activeView: MarketView;
  onNavigate: (view: MarketView) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: MarketCategory;
  onSelectCategory: (category: MarketCategory) => void;
  candyBalance: number;
  ordersCount: number;
  username: string;
  isAdmin: boolean;
  onOpenSettings: (initialTab?: 'account' | 'currency' | 'bridge') => void;
}

export function MarketHeader({
  activeView,
  onNavigate,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onSelectCategory,
  candyBalance,
  ordersCount,
  username,
  isAdmin,
  onOpenSettings,
}: MarketHeaderProps) {
  return (
    <header className="sticky top-0 z-40 w-full shadow-md">
      {/* Primary Amazon-inspired dark charcoal navigation bar */}
      <div className="bg-[#131921] text-white safe-top-pad">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 py-2.5 flex items-center gap-2.5 sm:gap-4">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => {
              playTap();
              onNavigate('home');
            }}
            className="flex items-center gap-2 shrink-0 px-1.5 py-1 rounded hover:outline hover:outline-1 hover:outline-white/70 transition-all cursor-pointer"
          >
            <H7MarketBrandMark size={30} />
            <div className="hidden sm:flex flex-col items-start leading-none">
              <span className="font-display font-extrabold text-[15px] tracking-tight text-white">
                H7SKER
              </span>
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#FF9900]">
                Market
              </span>
            </div>
          </button>

          {/* Desktop Integrated Search Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (activeView !== 'home') onNavigate('home');
            }}
            className="hidden md:flex flex-1 items-stretch h-10 rounded-md overflow-hidden bg-white focus-within:ring-2 focus-within:ring-[#FF9900]"
          >
            <select
              aria-label="Filter category"
              value={selectedCategory}
              onChange={(e) => {
                playTap();
                onSelectCategory(e.target.value as MarketCategory);
                if (activeView !== 'home') onNavigate('home');
              }}
              className="bg-[#E6E6E6] hover:bg-[#DADADA] text-[#111827] text-xs font-semibold px-2.5 border-r border-neutral-300 outline-none cursor-pointer shrink-0"
            >
              {MARKET_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <div className="relative flex-1 flex items-center">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  if (activeView !== 'home') onNavigate('home');
                }}
                placeholder="Search scripts, APKs, templates, bots, or @creator"
                className="w-full h-full px-3 pr-8 text-sm text-[#111827] placeholder:text-neutral-500 outline-none bg-white"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-2 p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              aria-label="Search marketplace"
              className="bg-[#FEBD69] hover:bg-[#F3A847] text-[#131921] px-4 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Search className="w-5 h-5" strokeWidth={2.5} />
            </button>
          </form>

          {/* Spacer on mobile */}
          <div className="flex-1 md:hidden" />

          {/* Right Action Controls */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Candy Balance Button */}
            <button
              type="button"
              onClick={() => {
                playTap();
                onOpenSettings('currency');
              }}
              title="Candy balance — tap to Add Candy"
              className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded bg-[#232F3E] hover:bg-[#2F3E52] border border-[#FF9900]/40 text-white transition-colors cursor-pointer"
            >
              <CandySymbol size={18} />
              <div className="flex flex-col items-start leading-none">
                <span className="hidden sm:block text-[9px] font-semibold uppercase tracking-wider text-[#FEBD69]">
                  Candy
                </span>
                <span className="font-mono text-xs sm:text-[13px] font-bold tabular-nums text-white">
                  {formatCandy(candyBalance)}
                </span>
              </div>
            </button>

            {/* Your Orders & Downloads */}
            <button
              type="button"
              onClick={() => {
                playTap();
                onNavigate('orders');
              }}
              className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded transition-colors cursor-pointer ${
                activeView === 'orders'
                  ? 'bg-white/15 text-[#FEBD69] outline outline-1 outline-[#FEBD69]/60'
                  : 'hover:outline hover:outline-1 hover:outline-white/70 text-white'
              }`}
              title="Your Orders & Downloads"
            >
              <div className="relative">
                <PackageCheck className="w-5 h-5" />
                {ordersCount > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#FF9900] text-[#131921] text-[10px] font-extrabold leading-none flex items-center justify-center tabular-nums">
                    {ordersCount > 99 ? '99+' : ordersCount}
                  </span>
                )}
              </div>
              <div className="hidden lg:flex flex-col items-start leading-none">
                <span className="text-[10px] text-neutral-300">Library</span>
                <span className="text-xs font-bold">Orders</span>
              </div>
            </button>

            {/* Admin Console (shown ONLY to verified admins) */}
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  playTap();
                  onNavigate('admin');
                }}
                className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded transition-colors cursor-pointer ${
                  activeView === 'admin'
                    ? 'bg-[#FF9900] text-[#131921]'
                    : 'bg-[#232F3E] hover:bg-[#37475A] text-[#FEBD69]'
                }`}
                title="Admin Panel"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline text-xs font-bold whitespace-nowrap">Admin</span>
              </button>
            )}

            {/* Settings */}
            <button
              type="button"
              onClick={() => {
                playTap();
                onOpenSettings('account');
              }}
              className="flex items-center gap-1.5 px-2 py-1.5 rounded hover:outline hover:outline-1 hover:outline-white/70 text-white transition-colors cursor-pointer"
              title={`Settings (@${username})`}
              aria-label="Open Settings"
            >
              <Settings className="w-5 h-5" />
              <div className="hidden xl:flex flex-col items-start leading-none">
                <span className="text-[10px] text-neutral-300 truncate max-w-[84px]">
                  @{username}
                </span>
                <span className="text-xs font-bold">Settings</span>
              </div>
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="md:hidden px-3 pb-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (activeView !== 'home') onNavigate('home');
            }}
            className="flex items-stretch h-9 rounded-md overflow-hidden bg-white"
          >
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                onSearchChange(e.target.value);
                if (activeView !== 'home') onNavigate('home');
              }}
              placeholder="Search H7SKER Market..."
              className="flex-1 px-3 text-sm text-[#111827] placeholder:text-neutral-500 outline-none bg-white min-w-0"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="px-2 text-neutral-400"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              aria-label="Search"
              className="bg-[#FEBD69] text-[#131921] px-3 flex items-center justify-center shrink-0"
            >
              <Search className="w-4 h-4" strokeWidth={2.5} />
            </button>
          </form>
        </div>
      </div>

      {/* Secondary Amazon-style slate category rail */}
      <nav
        aria-label="Product categories"
        className="bg-[#232F3E] text-white border-t border-white/5"
      >
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 h-9 flex items-center gap-1 scroll-x-touch">
          {MARKET_CATEGORIES.map((category) => {
            const isActive = activeView === 'home' && selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => {
                  playTap();
                  onSelectCategory(category);
                  if (activeView !== 'home') onNavigate('home');
                }}
                className={`px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-white/15 text-[#FEBD69] outline outline-1 outline-white/30'
                    : 'text-neutral-100 hover:bg-white/10'
                }`}
              >
                {category}
              </button>
            );
          })}
          <span className="hidden lg:inline-block ml-auto pl-4 text-[11px] font-medium text-[#FEBD69] whitespace-nowrap shrink-0">
            1,256 HHX = 60 Candy
          </span>
        </div>
      </nav>
    </header>
  );
}
