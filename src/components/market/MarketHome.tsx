import { ArrowRight, CheckCircle2, Layers, PackageOpen, Plus, RefreshCw, ShieldCheck } from 'lucide-react';
import { CandySymbol } from '../CandyLogo';
import { MARKET_HERO_IMAGE, resolveProductImage } from './marketCovers';
import type { MarketCategory, MarketProductDoc } from '../../types/market';
import { formatCandy, formatVersionSummary } from '../../utils/candyLogic';
import { playTap } from '../../utils/sound';

interface MarketHomeProps {
  products: MarketProductDoc[];
  ownedProductIds: Set<string>;
  loading: boolean;
  error: string | null;
  selectedCategory: MarketCategory;
  searchQuery: string;
  candyBalance: number;
  isAdmin: boolean;
  onRetry: () => void;
  onClearFilters: () => void;
  onSelectProduct: (product: MarketProductDoc) => void;
  onOpenAddCandy: () => void;
  onOpenAdmin: () => void;
  onOpenOrders: () => void;
}

export function MarketHome({
  products,
  ownedProductIds,
  loading,
  error,
  selectedCategory,
  searchQuery,
  candyBalance,
  isAdmin,
  onRetry,
  onClearFilters,
  onSelectProduct,
  onOpenAddCandy,
  onOpenAdmin,
  onOpenOrders,
}: MarketHomeProps) {
  const showHero = selectedCategory === 'All' && !searchQuery.trim();
  const featured = products.filter((p) => p.featured).slice(0, 4);

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-5 pb-14 space-y-5">
      {/* Storefront Hero Banner (Amazon-style campaign band) */}
      {showHero && (
        <section className="relative overflow-hidden rounded-b-xl sm:rounded-xl sm:mt-4 min-h-[220px] sm:min-h-[290px] bg-[#131921] text-white shadow-sm">
          <img
            src={MARKET_HERO_IMAGE}
            alt="H7SKER Market digital scripts and tools"
            className="w-full h-full object-cover object-right absolute inset-0"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#131921]/95 via-[#131921]/78 to-[#131921]/25"
            aria-hidden="true"
          />
          <div className="relative z-10 p-6 sm:p-10 lg:p-12 max-w-2xl flex flex-col justify-center min-h-[220px] sm:min-h-[290px] space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#FEBD69]">
              <CandySymbol size={16} />
              <span>H7SKER Digital Storefront</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-[1.06] tracking-tight text-white">
              Scripts, apps &amp; files. Instant Candy checkout.
            </h1>
            <p className="text-sm sm:text-base text-neutral-200 max-w-lg leading-relaxed">
              Verified digital releases with version compatibility tracking and locked downloads that unlock the moment you buy.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  playTap();
                  onOpenAddCandy();
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] font-bold text-sm shadow-sm transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" strokeWidth={2.5} />
                Add Candy
              </button>
              <button
                type="button"
                onClick={() => {
                  playTap();
                  onOpenOrders();
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                Your Downloads
                <ArrowRight className="w-4 h-4" />
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    onOpenAdmin();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#232F3E] hover:bg-[#37475A] border border-[#FEBD69]/40 text-[#FEBD69] font-semibold text-sm transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Create Product
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Results Header / Quick Summary Bar */}
      <div className="bg-white border border-neutral-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm text-[#0F1111]">
          <span className="font-bold">
            {selectedCategory === 'All' ? 'All Digital Releases' : selectedCategory}
          </span>
          <span className="text-neutral-400">·</span>
          <span className="text-neutral-600 tabular-nums">
            {loading ? 'Loading...' : `${products.length} item${products.length === 1 ? '' : 's'}`}
          </span>
          {searchQuery.trim() && (
            <span className="text-neutral-600">
              for &ldquo;<strong className="text-[#0F1111]">{searchQuery.trim()}</strong>&rdquo;
            </span>
          )}
          {(selectedCategory !== 'All' || searchQuery.trim()) && (
            <button
              type="button"
              onClick={() => {
                playTap();
                onClearFilters();
              }}
              className="text-xs font-bold text-[#007185] hover:text-[#C7511F] hover:underline ml-1 cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            playTap();
            onOpenAddCandy();
          }}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#007185] hover:text-[#C7511F] cursor-pointer"
        >
          <CandySymbol size={16} />
          <span className="tabular-nums">Balance: {formatCandy(candyBalance)} Candy</span>
          <span className="underline ml-1">Redeem code</span>
        </button>
      </div>

      {/* Featured Shelf (when viewing All with featured items) */}
      {showHero && featured.length > 0 && !loading && (
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-display text-lg font-extrabold text-[#0F1111] flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#FF9900]" />
              Featured Picks
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {featured.map((product) => (
              <ProductCard
                key={`feat_${product.productId}`}
                product={product}
                owned={ownedProductIds.has(product.productId)}
                onSelect={() => onSelectProduct(product)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-white border border-rose-200 rounded-lg p-6 text-center space-y-3">
          <p className="text-sm font-semibold text-rose-700">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#131921] text-white text-xs font-bold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeleton Grid */}
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="bg-white border border-neutral-200 rounded-lg overflow-hidden animate-pulse">
              <div className="aspect-[4/3] bg-neutral-200" />
              <div className="p-4 space-y-2.5">
                <div className="h-4 bg-neutral-200 rounded w-3/4" />
                <div className="h-3 bg-neutral-100 rounded w-1/2" />
                <div className="h-6 bg-neutral-200 rounded w-1/3 mt-2" />
                <div className="h-9 bg-neutral-200 rounded-full w-full mt-3" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && products.length === 0 && (
        <div className="bg-white border border-neutral-200 rounded-lg py-16 px-6 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#F0F2F2] text-[#565959] flex items-center justify-center mx-auto">
            <PackageOpen className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="font-display text-xl font-bold text-[#0F1111]">
              {searchQuery.trim() || selectedCategory !== 'All'
                ? 'No matching products found'
                : 'No products listed yet'}
            </h3>
            <p className="text-sm text-[#565959] max-w-md mx-auto">
              {searchQuery.trim() || selectedCategory !== 'All'
                ? 'Try a different keyword or browse all categories.'
                : isAdmin
                  ? 'Open the Admin Panel to publish your first script, APK, or template.'
                  : 'New digital releases will appear here as soon as they are published.'}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            {(searchQuery.trim() || selectedCategory !== 'All') && (
              <button
                type="button"
                onClick={onClearFilters}
                className="px-5 py-2.5 rounded-full bg-[#F0F2F2] hover:bg-[#E3E6E6] text-[#0F1111] font-bold text-sm cursor-pointer"
              >
                Show All Products
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] font-bold text-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Create Product
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Storefront Product Grid */}
      {!loading && !error && products.length > 0 && (
        <section className="space-y-3">
          {showHero && featured.length > 0 && (
            <h2 className="font-display text-lg font-extrabold text-[#0F1111] px-1">
              Explore All Listings
            </h2>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {products.map((product) => (
              <ProductCard
                key={product.productId}
                product={product}
                owned={ownedProductIds.has(product.productId)}
                onSelect={() => onSelectProduct(product)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

interface ProductCardProps {
  product: MarketProductDoc;
  owned: boolean;
  onSelect: () => void;
}

function ProductCard({ product, owned, onSelect }: ProductCardProps) {
  const imageSrc = resolveProductImage(product);
  const versionSummary = formatVersionSummary(product);

  return (
    <article
      onClick={() => {
        playTap();
        onSelect();
      }}
      className="group bg-white border border-neutral-200 hover:border-[#FF9900]/70 rounded-lg overflow-hidden flex flex-col transition-all hover:shadow-md cursor-pointer"
    >
      {/* Crisp uniform 4:3 image top slot */}
      <div className="aspect-[4/3] w-full bg-[#F7F8F8] overflow-hidden relative">
        <img
          src={imageSrc}
          alt={product.name}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
        />
        {product.hasVersionRange && (
          <div className="absolute bottom-2 left-2 bg-[#131921]/85 backdrop-blur-sm text-white text-[10px] font-mono font-semibold px-2 py-0.5 rounded">
            {product.versionFrom} – {product.versionTo}
          </div>
        )}
      </div>

      {/* Product Info */}
      <div className="p-4 flex-1 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#565959]">
          <span className="font-semibold text-[#007185] truncate">{product.category}</span>
          <span className="font-mono shrink-0">{product.releaseVersion}</span>
        </div>

        <h3 className="font-display font-bold text-[15px] leading-snug text-[#0F1111] group-hover:text-[#C7511F] line-clamp-2 min-h-[2.45rem]">
          {product.name}
        </h3>

        <div className="text-xs text-[#565959] truncate">
          by <span className="font-semibold text-[#0F1111]">{product.ownerName}</span>{' '}
          <span className="font-mono text-[#007185]">@{product.ownerHandle}</span>
        </div>

        <div className="text-[11px] text-[#565959] font-mono truncate">
          {versionSummary} · {product.fileFormat}
        </div>

        {/* Bottom Price + Action Row pinned consistently */}
        <div className="mt-auto pt-3 border-t border-neutral-100 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <CandySymbol size={20} />
              <span className="font-display text-2xl font-extrabold text-[#0F1111] tabular-nums leading-none">
                {formatCandy(product.priceCandy)}
              </span>
              <span className="text-xs font-bold text-[#565959]">Candy</span>
            </div>
            <span className="text-[11px] text-[#565959] tabular-nums">
              {product.salesCount} sold
            </span>
          </div>

          {owned ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                playTap();
                onSelect();
              }}
              className="w-full py-2 px-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Owned · Open File
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                playTap();
                onSelect();
              }}
              className="w-full py-2 px-3 rounded-full bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] text-[#0F1111] font-bold text-xs transition-colors cursor-pointer"
            >
              View &amp; Buy
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
