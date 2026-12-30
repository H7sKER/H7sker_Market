import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  Layers,
  Lock,
  Plus,
  ShieldCheck,
  ShoppingBag,
  UserCheck,
} from 'lucide-react';
import { CandyCoinBadge, CandySymbol } from '../CandyLogo';
import { resolveProductImage } from './marketCovers';
import { fetchProductDownloadFile, purchaseMarketProduct } from '../../services/marketService';
import type { MarketOrderDoc, MarketProductDoc, MarketProductFileDoc } from '../../types/market';
import { formatCandy, formatVersionSummary } from '../../utils/candyLogic';
import { parseReadableError } from '../../lib/firebase';
import { playErrorSound, playSuccessSound, playTap } from '../../utils/sound';

interface MarketProductDetailProps {
  product: MarketProductDoc;
  buyerUid: string;
  buyerUsername: string;
  candyBalance: number;
  ownedOrder: MarketOrderDoc | null;
  isAdmin: boolean;
  onBack: () => void;
  onOpenAddCandy: () => void;
  onPurchaseSuccess: (result: {
    order: MarketOrderDoc;
    file: MarketProductFileDoc | null;
    newBalance: number;
    productId: string;
  }) => void;
}

export function MarketProductDetail({
  product,
  buyerUid,
  buyerUsername,
  candyBalance,
  ownedOrder,
  isAdmin,
  onBack,
  onOpenAddCandy,
  onPurchaseSuccess,
}: MarketProductDetailProps) {
  const [confirming, setConfirming] = useState(false);
  const [buying, setBuying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unlockedFile, setUnlockedFile] = useState<MarketProductFileDoc | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [justBought, setJustBought] = useState(false);

  const canAccessFile = Boolean(ownedOrder) || isAdmin;
  const hasEnoughCandy = candyBalance >= product.priceCandy;
  const shortfall = Math.max(0, product.priceCandy - candyBalance);
  const imageSrc = resolveProductImage(product);

  useEffect(() => {
    let active = true;
    if (!canAccessFile) {
      setUnlockedFile(null);
      return;
    }
    setLoadingFile(true);
    fetchProductDownloadFile(product.productId)
      .then((file) => {
        if (active) setUnlockedFile(file);
      })
      .catch(() => {
        // Keep silent if file missing
      })
      .finally(() => {
        if (active) setLoadingFile(false);
      });
    return () => {
      active = false;
    };
  }, [canAccessFile, product.productId]);

  const handleConfirmPurchase = async () => {
    setError(null);
    setBuying(true);
    try {
      const res = await purchaseMarketProduct({
        buyerUid,
        buyerUsername,
        productId: product.productId,
      });
      playSuccessSound();
      setUnlockedFile(res.file);
      setConfirming(false);
      setJustBought(true);
      onPurchaseSuccess({ ...res, productId: product.productId });
    } catch (err) {
      playErrorSound();
      setError(parseReadableError(err, 'Could not complete purchase.'));
    } finally {
      setBuying(false);
    }
  };

  const handleCopyUrl = async () => {
    if (!unlockedFile?.fileUrl) return;
    try {
      await navigator.clipboard.writeText(unlockedFile.fileUrl);
      playTap();
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="max-w-[1320px] mx-auto px-3 sm:px-5 py-5 pb-16 space-y-5 animate-fade-in">
      {/* Breadcrumb Back Bar */}
      <button
        type="button"
        onClick={() => {
          playTap();
          onBack();
        }}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#007185] hover:text-[#C7511F] hover:underline cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to results
      </button>

      {/* Main 3-Column Amazon PDP Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Column 1: Product Media */}
        <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="aspect-[4/3] w-full bg-[#F7F8F8] relative">
            <img
              src={imageSrc}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="px-4 py-3 border-t border-neutral-100 flex items-center justify-between text-xs text-[#565959]">
            <span className="font-semibold text-[#0F1111]">{product.category}</span>
            <span className="font-mono">{product.fileFormat} · {product.fileSizeLabel}</span>
          </div>
        </div>

        {/* Column 2: Product Title, Creator, Specs & Description */}
        <div className="lg:col-span-4 bg-white border border-neutral-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="space-y-1.5 border-b border-neutral-200 pb-4">
            <h1 className="font-display text-2xl font-extrabold text-[#0F1111] leading-tight">
              {product.name}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-[#565959]">
              <UserCheck className="w-4 h-4 text-[#007185]" />
              <span>By <strong className="text-[#0F1111]">{product.ownerName}</strong></span>
              <span className="font-mono font-semibold text-[#007185]">@{product.ownerHandle}</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-[#565959] pt-1">
              <span className="tabular-nums font-semibold">{product.salesCount} purchases</span>
              <span>·</span>
              <span className="font-mono text-[#0F1111]">{formatVersionSummary(product)}</span>
            </div>
          </div>

          {/* Price Block */}
          <div className="flex items-center gap-2.5 pb-4 border-b border-neutral-200">
            <CandyCoinBadge size={40} variant="amber" />
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-3xl font-extrabold text-[#0F1111] tabular-nums leading-none">
                  {formatCandy(product.priceCandy)}
                </span>
                <span className="text-sm font-bold text-[#565959]">Candy</span>
              </div>
              <div className="text-xs text-[#565959] mt-0.5">
                Instant digital delivery · Lifetime access
              </div>
            </div>
          </div>

          {/* Specification Rows */}
          <dl className="grid grid-cols-2 gap-y-2.5 gap-x-3 text-xs border-b border-neutral-200 pb-4">
            <dt className="text-[#565959] font-semibold">Release Version</dt>
            <dd className="font-mono font-bold text-[#0F1111]">{product.releaseVersion}</dd>

            <dt className="text-[#565959] font-semibold">Compatibility</dt>
            <dd className="font-mono font-bold text-[#0F1111]">
              {product.hasVersionRange
                ? `${product.versionFrom} – ${product.versionTo}`
                : 'Single release'}
            </dd>

            <dt className="text-[#565959] font-semibold">Category</dt>
            <dd className="font-semibold text-[#0F1111]">{product.category}</dd>

            <dt className="text-[#565959] font-semibold">Format / Size</dt>
            <dd className="font-mono text-[#0F1111]">
              {product.fileFormat} · {product.fileSizeLabel}
            </dd>

            <dt className="text-[#565959] font-semibold">Creator Handle</dt>
            <dd className="font-mono font-semibold text-[#007185]">@{product.ownerHandle}</dd>
          </dl>

          {/* Description */}
          <div className="space-y-1.5">
            <h2 className="text-sm font-bold text-[#0F1111] flex items-center gap-1.5">
              <FileCode2 className="w-4 h-4 text-[#FF9900]" />
              About this file
            </h2>
            <p className="text-sm text-[#374151] leading-relaxed whitespace-pre-wrap">
              {product.description}
            </p>
          </div>

          {product.deliveryNote && (
            <div className="bg-[#F7F8F8] border border-neutral-200 rounded-lg p-3 text-xs text-[#374151]">
              <strong className="text-[#0F1111]">Release note:</strong> {product.deliveryNote}
            </div>
          )}
        </div>

        {/* Column 3: Sticky Amazon Buy Box */}
        <aside className="lg:col-span-3 lg:sticky lg:top-28 bg-white border border-neutral-300 rounded-xl p-5 space-y-4 shadow-sm">
          <div className="flex items-center gap-2">
            <CandySymbol size={24} />
            <span className="font-display text-3xl font-extrabold text-[#0F1111] tabular-nums leading-none">
              {formatCandy(product.priceCandy)}
            </span>
            <span className="text-xs font-bold text-[#565959]">Candy</span>
          </div>

          {justBought && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg p-3 text-xs font-semibold flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>Purchase confirmed! Your download link is now unlocked below.</span>
            </div>
          )}

          {ownedOrder || isAdmin ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm">
                <CheckCircle2 className="w-5 h-5" />
                {ownedOrder ? 'Purchased & Unlocked' : 'Admin File Preview'}
              </div>

              {loadingFile ? (
                <div className="h-10 bg-neutral-100 rounded-lg animate-pulse" />
              ) : unlockedFile?.fileUrl ? (
                <div className="space-y-2.5">
                  <div className="bg-[#F7F8F8] border border-neutral-200 rounded-lg p-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#565959] mb-1">
                      Unlocked Download Link
                    </div>
                    <p className="font-mono text-[11px] text-[#0F1111] break-all select-all">
                      {unlockedFile.fileUrl}
                    </p>
                  </div>

                  <a
                    href={unlockedFile.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-4 rounded-full bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] text-[#0F1111] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    Download File
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="w-full py-2 px-4 rounded-full bg-[#F0F2F2] hover:bg-[#E3E6E6] text-[#0F1111] font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedLink ? 'Link Copied' : 'Copy Link'}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-[#565959]">
                  Download link could not be loaded right now. Try refreshing Your Orders.
                </p>
              )}

              {ownedOrder && (
                <div className="pt-3 border-t border-neutral-200 text-[11px] font-mono text-[#565959] space-y-1">
                  <div>Receipt: {ownedOrder.orderId.slice(0, 18)}…</div>
                  <div>Paid: {formatCandy(ownedOrder.priceCandy)} Candy</div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {/* Balance Check */}
              <div className="bg-[#F7F8F8] rounded-lg p-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#565959]">Your Candy balance</span>
                  <span className="font-mono font-bold text-[#0F1111] tabular-nums">
                    {formatCandy(candyBalance)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#565959]">Product price</span>
                  <span className="font-mono font-bold text-[#0F1111] tabular-nums">
                    −{formatCandy(product.priceCandy)}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1.5 border-t border-neutral-200">
                  <span className="font-bold text-[#0F1111]">
                    {hasEnoughCandy ? 'Balance after buy' : 'Need more Candy'}
                  </span>
                  <span
                    className={`font-mono font-extrabold tabular-nums ${
                      hasEnoughCandy ? 'text-emerald-700' : 'text-[#B12704]'
                    }`}
                  >
                    {hasEnoughCandy
                      ? `${formatCandy(candyBalance - product.priceCandy)}`
                      : `+${formatCandy(shortfall)}`}
                  </span>
                </div>
              </div>

              {error && (
                <p role="alert" className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                  {error}
                </p>
              )}

              {!hasEnoughCandy ? (
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    onOpenAddCandy();
                  }}
                  className="w-full py-2.5 px-4 rounded-full bg-[#FFA41C] hover:bg-[#FA8900] text-[#0F1111] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" strokeWidth={2.5} />
                  Add Candy to Buy
                </button>
              ) : confirming ? (
                <div className="space-y-2 bg-[#FFFBEB] border border-[#F59E0B]/50 rounded-lg p-3">
                  <p className="text-xs font-bold text-[#0F1111] text-center">
                    Spend {formatCandy(product.priceCandy)} Candy to unlock?
                  </p>
                  <button
                    type="button"
                    disabled={buying}
                    onClick={handleConfirmPurchase}
                    className="w-full py-2.5 px-4 rounded-full bg-[#FFA41C] hover:bg-[#FA8900] disabled:opacity-60 text-[#0F1111] font-bold text-sm transition-colors cursor-pointer"
                  >
                    {buying ? 'Processing Payment…' : 'Confirm & Unlock'}
                  </button>
                  <button
                    type="button"
                    disabled={buying}
                    onClick={() => {
                      playTap();
                      setConfirming(false);
                      setError(null);
                    }}
                    className="w-full py-1.5 text-xs font-bold text-[#565959] hover:text-[#0F1111] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setError(null);
                    setConfirming(true);
                  }}
                  className="w-full py-2.5 px-4 rounded-full bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] text-[#0F1111] font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  Buy Now with Candy
                </button>
              )}

              <div className="space-y-2 pt-2 border-t border-neutral-100 text-[11px] text-[#565959]">
                <div className="flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-[#007185] shrink-0" />
                  <span>Protected download link unlocks immediately after payment</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Atomic single-charge receipt</span>
                </div>
                {product.hasVersionRange && (
                  <div className="flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-[#FF9900] shrink-0" />
                    <span>Compatible: {product.versionFrom} – {product.versionTo}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
