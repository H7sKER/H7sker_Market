import { useState } from 'react';
import { ArrowLeft, Check, Copy, Download, ExternalLink, PackageCheck, RefreshCw } from 'lucide-react';
import { CandySymbol } from '../CandyLogo';
import { resolveProductImage } from './marketCovers';
import { fetchProductDownloadFile } from '../../services/marketService';
import type { MarketOrderDoc, MarketProductFileDoc } from '../../types/market';
import { formatCandy, formatVersionSummary } from '../../utils/candyLogic';
import { formatTimestamp } from '../../utils/walletLogic';
import { parseReadableError } from '../../lib/firebase';
import { playErrorSound, playTap } from '../../utils/sound';

interface MarketOrdersViewProps {
  orders: MarketOrderDoc[];
  loading: boolean;
  onBack: () => void;
  onRefresh: () => void;
}

export function MarketOrdersView({ orders, loading, onBack, onRefresh }: MarketOrdersViewProps) {
  const [filesByProduct, setFilesByProduct] = useState<Record<string, MarketProductFileDoc>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [errorByProduct, setErrorByProduct] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleRevealFile = async (productId: string) => {
    setLoadingId(productId);
    setErrorByProduct((prev) => {
      const next = { ...prev };
      delete next[productId];
      return next;
    });
    try {
      const file = await fetchProductDownloadFile(productId);
      if (!file) {
        throw new Error('Download link is no longer attached to this release.');
      }
      playTap();
      setFilesByProduct((prev) => ({ ...prev, [productId]: file }));
    } catch (err) {
      playErrorSound();
      setErrorByProduct((prev) => ({
        ...prev,
        [productId]: parseReadableError(err, 'Could not load download link.'),
      }));
    } finally {
      setLoadingId(null);
    }
  };

  const handleCopy = async (productId: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      playTap();
      setCopiedId(productId);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="max-w-[1100px] mx-auto px-3 sm:px-5 py-5 pb-16 space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => {
              playTap();
              onBack();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007185] hover:text-[#C7511F] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to storefront
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F1111]">
            Your Orders &amp; Downloads
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            playTap();
            onRefresh();
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-neutral-300 hover:bg-neutral-50 text-xs font-bold text-[#0F1111] cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-white border border-neutral-200 rounded-xl h-32 animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-xl py-16 px-6 text-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-[#F0F2F2] text-[#565959] flex items-center justify-center mx-auto">
            <PackageCheck className="w-8 h-8" />
          </div>
          <h2 className="font-display text-xl font-bold text-[#0F1111]">No purchases yet</h2>
          <p className="text-sm text-[#565959] max-w-md mx-auto">
            Every script, APK, or file you unlock with Candy stays here for instant download anytime.
          </p>
          <button
            type="button"
            onClick={onBack}
            className="mt-2 px-5 py-2.5 rounded-full bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] font-bold text-sm cursor-pointer"
          >
            Browse H7SKER Market
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const file = filesByProduct[order.productId];
            const errMsg = errorByProduct[order.productId];
            return (
              <div
                key={order.orderId}
                className="bg-white border border-neutral-300 rounded-xl overflow-hidden"
              >
                {/* Amazon-style order header bar */}
                <div className="bg-[#F0F2F2] border-b border-neutral-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#565959]">
                  <div className="flex flex-wrap items-center gap-4">
                    <div>
                      <div className="uppercase text-[10px] font-bold tracking-wider">Order placed</div>
                      <div className="text-[#0F1111] font-semibold">
                        {formatTimestamp(order.createdAt)}
                      </div>
                    </div>
                    <div>
                      <div className="uppercase text-[10px] font-bold tracking-wider">Total</div>
                      <div className="text-[#0F1111] font-bold inline-flex items-center gap-1 tabular-nums">
                        <CandySymbol size={13} />
                        {formatCandy(order.priceCandy)} Candy
                      </div>
                    </div>
                    <div>
                      <div className="uppercase text-[10px] font-bold tracking-wider">Creator</div>
                      <div className="font-mono font-semibold text-[#007185]">@{order.ownerHandle}</div>
                    </div>
                  </div>
                  <div className="font-mono text-[11px] truncate max-w-[200px]">
                    ID: {order.orderId}
                  </div>
                </div>

                {/* Order body */}
                <div className="p-4 flex flex-col sm:flex-row gap-4 items-start">
                  <img
                    src={resolveProductImage(order)}
                    alt={order.productName}
                    className="w-full sm:w-32 aspect-[4/3] rounded-lg object-cover bg-neutral-100 shrink-0"
                  />

                  <div className="flex-1 min-w-0 space-y-2 w-full">
                    <div>
                      <h3 className="font-display font-bold text-lg text-[#0F1111] leading-snug">
                        {order.productName}
                      </h3>
                      <div className="text-xs text-[#565959] font-mono mt-0.5">
                        {order.category} · {formatVersionSummary(order)} · {order.fileFormat} ({order.fileSizeLabel})
                      </div>
                    </div>

                    {errMsg && (
                      <p className="text-xs font-semibold text-rose-700 bg-rose-50 rounded-lg px-3 py-2">
                        {errMsg}
                      </p>
                    )}

                    {file ? (
                      <div className="bg-[#F7F8F8] border border-neutral-200 rounded-lg p-3 space-y-2">
                        <p className="font-mono text-xs text-[#0F1111] break-all select-all">
                          {file.fileUrl}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={file.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] font-bold text-xs"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Open Download
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopy(order.productId, file.fileUrl)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-neutral-300 hover:bg-neutral-50 text-[#0F1111] font-semibold text-xs cursor-pointer"
                          >
                            {copiedId === order.productId ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            {copiedId === order.productId ? 'Copied' : 'Copy Link'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={loadingId === order.productId}
                        onClick={() => handleRevealFile(order.productId)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#FFD814] hover:bg-[#F7CA00] disabled:opacity-60 text-[#0F1111] font-bold text-xs cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        {loadingId === order.productId ? 'Unlocking Link…' : 'Get Download Link'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
