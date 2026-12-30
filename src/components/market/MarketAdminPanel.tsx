import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Ban,
  Check,
  Copy,
  Eye,
  EyeOff,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Ticket,
  Trash2,
} from 'lucide-react';
import { CandySymbol } from '../CandyLogo';
import {
  defaultCoverForCategory,
  MARKET_COVER_OPTIONS,
  resolveProductImage,
} from './marketCovers';
import {
  adminFetchAllCandyCodes,
  adminFetchMarketOrders,
  adminIssueCandyCode,
  adminRevokeCandyCode,
  createMarketProduct,
  deleteMarketProduct,
  fetchProductDownloadFile,
  toggleMarketProductActive,
  updateMarketProduct,
} from '../../services/marketService';
import {
  MARKET_CATEGORIES,
  type CandyCodeDoc,
  type MarketCoverKey,
  type MarketOrderDoc,
  type MarketProductCategory,
  type MarketProductDoc,
  type MarketProductInput,
} from '../../types/market';
import { formatCandy, formatVersionSummary, normalizeOwnerHandle } from '../../utils/candyLogic';
import { formatTimestamp } from '../../utils/walletLogic';
import { parseReadableError } from '../../lib/firebase';
import { playErrorSound, playSuccessSound, playTap } from '../../utils/sound';

const PRODUCT_CATEGORIES = MARKET_CATEGORIES.filter(
  (c): c is MarketProductCategory => c !== 'All'
);

function createEmptyProductForm(): MarketProductInput {
  return {
    name: '',
    description: '',
    category: 'Scripts',
    coverKey: 'script',
    coverImageUrl: '',
    releaseVersion: 'v1.0',
    hasVersionRange: false,
    versionFrom: 'v1.0',
    versionTo: 'v2.0',
    ownerName: '',
    ownerHandle: '',
    priceCandy: 60,
    fileFormat: 'ZIP',
    fileSizeLabel: '12 MB',
    deliveryNote: '',
    fileUrl: '',
    active: true,
    featured: false,
  };
}

interface MarketAdminPanelProps {
  adminUid: string;
  adminUsername: string;
  products: MarketProductDoc[];
  onRefreshCatalog: () => Promise<void>;
  onBack: () => void;
}

type AdminTab = 'products' | 'codes' | 'orders';

export function MarketAdminPanel({
  adminUid,
  adminUsername,
  products,
  onRefreshCatalog,
  onBack,
}: MarketAdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('products');

  // Product Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<MarketProductInput>(createEmptyProductForm);
  const [savingProduct, setSavingProduct] = useState(false);
  const [productError, setProductError] = useState<string | null>(null);
  const [productSuccess, setProductSuccess] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Candy Codes & Orders
  const [codes, setCodes] = useState<CandyCodeDoc[]>([]);
  const [orders, setOrders] = useState<MarketOrderDoc[]>([]);
  const [loadingSecondary, setLoadingSecondary] = useState(false);
  const [codeCandyAmount, setCodeCandyAmount] = useState('60');
  const [codeCount, setCodeCount] = useState('1');
  const [codeNote, setCodeNote] = useState('');
  const [issuingCodes, setIssuingCodes] = useState(false);
  const [issuedList, setIssuedList] = useState<string[]>([]);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const loadSecondaryData = async () => {
    setLoadingSecondary(true);
    try {
      const [fetchedCodes, fetchedOrders] = await Promise.all([
        adminFetchAllCandyCodes(),
        adminFetchMarketOrders(),
      ]);
      setCodes(fetchedCodes);
      setOrders(fetchedOrders);
    } catch {
      // Keep UI responsive
    } finally {
      setLoadingSecondary(false);
    }
  };

  useEffect(() => {
    void loadSecondaryData();
  }, []);

  const totalRevenueCandy = orders.reduce((acc, o) => acc + o.priceCandy, 0);

  const startNewProduct = () => {
    playTap();
    setEditingId(null);
    setForm(createEmptyProductForm());
    setProductError(null);
    setProductSuccess(null);
    setFormOpen(true);
  };

  const startEditProduct = async (product: MarketProductDoc) => {
    playTap();
    setProductError(null);
    setProductSuccess(null);
    setEditingId(product.productId);
    setForm({
      name: product.name,
      description: product.description,
      category: product.category,
      coverKey: product.coverKey,
      coverImageUrl: product.coverImageUrl,
      releaseVersion: product.releaseVersion,
      hasVersionRange: product.hasVersionRange,
      versionFrom: product.versionFrom || 'v1.0',
      versionTo: product.versionTo || product.releaseVersion,
      ownerName: product.ownerName,
      ownerHandle: product.ownerHandle,
      priceCandy: product.priceCandy,
      fileFormat: product.fileFormat,
      fileSizeLabel: product.fileSizeLabel,
      deliveryNote: product.deliveryNote,
      fileUrl: '',
      active: product.active,
      featured: product.featured,
    });
    setFormOpen(true);
    try {
      const fileDoc = await fetchProductDownloadFile(product.productId);
      if (fileDoc?.fileUrl) {
        setForm((prev) => ({ ...prev, fileUrl: fileDoc.fileUrl }));
      }
    } catch {
      // Leave blank if missing
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setProductError(null);
    setProductSuccess(null);
    setSavingProduct(true);
    try {
      if (editingId) {
        await updateMarketProduct({ productId: editingId, input: form });
        setProductSuccess('Product updated successfully.');
      } else {
        await createMarketProduct({ adminUid, input: form });
        setProductSuccess('Product published to H7SKER Market.');
      }
      playSuccessSound();
      setFormOpen(false);
      setEditingId(null);
      setForm(createEmptyProductForm());
      await onRefreshCatalog();
    } catch (err) {
      playErrorSound();
      setProductError(parseReadableError(err, 'Could not save product.'));
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleActive = async (product: MarketProductDoc) => {
    playTap();
    try {
      await toggleMarketProductActive(product.productId, !product.active);
      await onRefreshCatalog();
    } catch (err) {
      playErrorSound();
      setProductError(parseReadableError(err, 'Could not update product visibility.'));
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    playTap();
    try {
      await deleteMarketProduct(productId);
      setDeletingId(null);
      playSuccessSound();
      await onRefreshCatalog();
    } catch (err) {
      playErrorSound();
      setProductError(parseReadableError(err, 'Could not delete product.'));
    }
  };

  const handleIssueCodes = async (e: FormEvent) => {
    e.preventDefault();
    setCodeError(null);
    setIssuedList([]);
    const amount = Number(codeCandyAmount);
    const count = Number(codeCount);
    if (!Number.isInteger(amount) || amount < 1) {
      playErrorSound();
      setCodeError('Enter a whole Candy amount (minimum 1).');
      return;
    }
    setIssuingCodes(true);
    try {
      const created = await adminIssueCandyCode({
        adminUid,
        adminUsername,
        candyAmount: amount,
        count: Number.isInteger(count) ? count : 1,
        note: codeNote,
      });
      playSuccessSound();
      setIssuedList(created);
      setCodeNote('');
      await loadSecondaryData();
    } catch (err) {
      playErrorSound();
      setCodeError(parseReadableError(err, 'Could not issue Candy codes.'));
    } finally {
      setIssuingCodes(false);
    }
  };

  const handleRevokeCode = async (code: string) => {
    playTap();
    try {
      await adminRevokeCandyCode(code);
      await loadSecondaryData();
    } catch (err) {
      playErrorSound();
      setCodeError(parseReadableError(err, 'Could not revoke code.'));
    }
  };

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      playTap();
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1600);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="max-w-[1320px] mx-auto px-3 sm:px-5 py-5 pb-16 space-y-5 animate-fade-in">
      {/* Header */}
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
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F1111] flex items-center gap-2">
            <ShieldCheck className="w-7 h-7 text-[#FF9900]" />
            Market Admin Console
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            playTap();
            void onRefreshCatalog();
            void loadSecondaryData();
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-neutral-300 hover:bg-neutral-50 text-xs font-bold text-[#0F1111] cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Products', value: String(products.length), icon: Package },
          { label: 'Active Listings', value: String(products.filter((p) => p.active).length), icon: Eye },
          { label: 'Total Orders', value: String(orders.length), icon: ShoppingBag },
          { label: 'Candy Revenue', value: `${formatCandy(totalRevenueCandy)}`, icon: CandySymbol },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="bg-white border border-neutral-200 rounded-xl p-4 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#565959]">{label}</div>
              <div className="font-display text-2xl font-extrabold text-[#0F1111] tabular-nums mt-0.5">
                {value}
              </div>
            </div>
            <Icon className="w-6 h-6 text-[#FF9900] shrink-0" />
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 bg-white border border-neutral-200 rounded-xl p-1 w-fit">
        {([
          ['products', 'Products', Package],
          ['codes', 'Candy Codes', Ticket],
          ['orders', 'Orders', ShoppingBag],
        ] as [AdminTab, string, typeof Package][]).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              playTap();
              setTab(id);
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              tab === id
                ? 'bg-[#131921] text-white'
                : 'text-[#565959] hover:text-[#0F1111]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* PRODUCTS TAB */}
      {tab === 'products' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-[#0F1111]">
              Digital Product Catalog
            </h2>
            <button
              type="button"
              onClick={startNewProduct}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] font-bold text-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              Create New Product
            </button>
          </div>

          {productSuccess && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg px-4 py-2.5 text-xs font-semibold">
              {productSuccess}
            </div>
          )}
          {productError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-lg px-4 py-2.5 text-xs font-semibold">
              {productError}
            </div>
          )}

          {/* Product Create / Edit Form */}
          {formOpen && (
            <form
              onSubmit={handleSaveProduct}
              className="bg-white border border-neutral-300 rounded-xl p-5 sm:p-6 space-y-4 shadow-sm"
            >
              <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
                <h3 className="font-display text-lg font-extrabold text-[#0F1111]">
                  {editingId ? 'Edit Product' : 'Publish New Digital Product'}
                </h3>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="text-xs font-bold text-[#565959] hover:text-[#0F1111] cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#0F1111] mb-1">Product Name</label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Auto-Deploy Script Suite"
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:border-[#FF9900] outline-none text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0F1111] mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => {
                      const cat = e.target.value as MarketProductCategory;
                      setForm((p) => ({
                        ...p,
                        category: cat,
                        coverKey: defaultCoverForCategory(cat),
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:border-[#FF9900] outline-none text-sm bg-white"
                  >
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-[#0F1111] mb-1">Description / Info</label>
                  <textarea
                    required
                    rows={3}
                    maxLength={1500}
                    value={form.description}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Describe what the script/file includes, setup steps, and key features..."
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:border-[#FF9900] outline-none text-sm resize-y"
                  />
                </div>

                {/* Release Version + Version Range Toggle */}
                <div>
                  <label className="block text-xs font-bold text-[#0F1111] mb-1">Release Version</label>
                  <input
                    type="text"
                    required
                    maxLength={24}
                    value={form.releaseVersion}
                    onChange={(e) => setForm((p) => ({ ...p, releaseVersion: e.target.value }))}
                    placeholder="e.g. v2.4"
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:border-[#FF9900] outline-none font-mono text-sm"
                  />
                </div>

                <div className="flex flex-col justify-end">
                  <label className="flex items-center justify-between gap-3 bg-[#F7F8F8] border border-neutral-200 rounded-lg px-3.5 py-2 cursor-pointer">
                    <div>
                      <div className="text-xs font-bold text-[#0F1111]">Version Compatibility Range</div>
                      <div className="text-[11px] text-[#565959]">Specify from–to supported versions</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={form.hasVersionRange}
                      onChange={(e) => setForm((p) => ({ ...p, hasVersionRange: e.target.checked }))}
                      className="w-4 h-4 accent-[#FF9900]"
                    />
                  </label>
                </div>

                {form.hasVersionRange && (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-[#0F1111] mb-1">
                        Compatible From Version
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={20}
                        value={form.versionFrom}
                        onChange={(e) => setForm((p) => ({ ...p, versionFrom: e.target.value }))}
                        placeholder="e.g. v1.0"
                        className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:border-[#FF9900] outline-none font-mono text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#0F1111] mb-1">
                        Compatible To Version
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={20}
                        value={form.versionTo}
                        onChange={(e) => setForm((p) => ({ ...p, versionTo: e.target.value }))}
                        placeholder="e.g. v4.2"
                        className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:border-[#FF9900] outline-none font-mono text-sm"
                      />
                    </div>
                  </>
                )}

                {/* Owner Name & @handle */}
                <div>
                  <label className="block text-xs font-bold text-[#0F1111] mb-1">Owner Name</label>
                  <input
                    type="text"
                    required
                    maxLength={50}
                    value={form.ownerName}
                    onChange={(e) => setForm((p) => ({ ...p, ownerName: e.target.value }))}
                    placeholder="e.g. H7sKER Labs"
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:border-[#FF9900] outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0F1111] mb-1">Owner @handle</label>
                  <div className="relative">
                    <span className="font-mono font-bold text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2">
                      @
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={24}
                      value={form.ownerHandle}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, ownerHandle: normalizeOwnerHandle(e.target.value) }))
                      }
                      placeholder="h7sker"
                      className="w-full pl-7 pr-3 py-2 rounded-lg border border-neutral-300 focus:border-[#FF9900] outline-none font-mono text-sm"
                    />
                  </div>
                </div>

                {/* Price in Candy + File Format + Size */}
                <div>
                  <label className="block text-xs font-bold text-[#0F1111] mb-1">
                    Price in Candy
                  </label>
                  <div className="relative">
                    <CandySymbol size={16} className="absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="number"
                      min={1}
                      max={1000000}
                      required
                      value={form.priceCandy}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, priceCandy: Math.max(0, Number(e.target.value) || 0) }))
                      }
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-neutral-300 focus:border-[#FF9900] outline-none font-mono text-sm font-bold"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-[#0F1111] mb-1">Format</label>
                    <input
                      type="text"
                      maxLength={32}
                      value={form.fileFormat}
                      onChange={(e) => setForm((p) => ({ ...p, fileFormat: e.target.value }))}
                      placeholder="ZIP / APK"
                      className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:border-[#FF9900] outline-none font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0F1111] mb-1">File Size</label>
                    <input
                      type="text"
                      maxLength={32}
                      value={form.fileSizeLabel}
                      onChange={(e) => setForm((p) => ({ ...p, fileSizeLabel: e.target.value }))}
                      placeholder="14 MB"
                      className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:border-[#FF9900] outline-none font-mono text-sm"
                    />
                  </div>
                </div>

                {/* Protected File Download Link */}
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-[#0F1111] mb-1">
                    Protected File Download Link (unlocked only after Candy purchase)
                  </label>
                  <input
                    type="url"
                    required
                    value={form.fileUrl}
                    onChange={(e) => setForm((p) => ({ ...p, fileUrl: e.target.value }))}
                    placeholder="https://example.com/path/to/release.zip"
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:border-[#FF9900] outline-none font-mono text-sm"
                  />
                </div>

                {/* Delivery Note */}
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-[#0F1111] mb-1">
                    Delivery / Install Note (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={240}
                    value={form.deliveryNote}
                    onChange={(e) => setForm((p) => ({ ...p, deliveryNote: e.target.value }))}
                    placeholder="e.g. Extract ZIP and run setup.sh with Node 20+"
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:border-[#FF9900] outline-none text-sm"
                  />
                </div>

                {/* Artwork Picker */}
                <div className="md:col-span-2 space-y-2">
                  <label className="block text-xs font-bold text-[#0F1111]">Product Artwork</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {MARKET_COVER_OPTIONS.map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, coverKey: opt.key as MarketCoverKey }))}
                        className={`rounded-lg overflow-hidden border-2 transition-all text-left cursor-pointer ${
                          form.coverKey === opt.key
                            ? 'border-[#FF9900] ring-2 ring-[#FF9900]/30'
                            : 'border-neutral-200 hover:border-neutral-400'
                        }`}
                      >
                        <img src={opt.src} alt={opt.label} className="w-full aspect-[4/3] object-cover" />
                        <div className="px-2 py-1 text-[11px] font-bold text-[#0F1111] bg-white">
                          {opt.label}
                        </div>
                      </button>
                    ))}
                  </div>
                  <input
                    type="url"
                    maxLength={500}
                    value={form.coverImageUrl}
                    onChange={(e) => setForm((p) => ({ ...p, coverImageUrl: e.target.value }))}
                    placeholder="Or custom cover image URL (https://...)"
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:border-[#FF9900] outline-none font-mono text-xs"
                  />
                </div>

                {/* Visibility Toggles */}
                <div className="md:col-span-2 flex flex-wrap gap-3">
                  <label className="inline-flex items-center gap-2 bg-[#F7F8F8] border border-neutral-200 rounded-lg px-3.5 py-2 text-xs font-bold text-[#0F1111] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.active}
                      onChange={(e) => setForm((p) => ({ ...p, active: e.target.checked }))}
                      className="w-4 h-4 accent-[#FF9900]"
                    />
                    Visible in Store
                  </label>
                  <label className="inline-flex items-center gap-2 bg-[#F7F8F8] border border-neutral-200 rounded-lg px-3.5 py-2 text-xs font-bold text-[#0F1111] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.featured}
                      onChange={(e) => setForm((p) => ({ ...p, featured: e.target.checked }))}
                      className="w-4 h-4 accent-[#FF9900]"
                    />
                    Featured Pick
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 rounded-full bg-[#F0F2F2] hover:bg-[#E3E6E6] text-xs font-bold text-[#0F1111] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-5 py-2 rounded-full bg-[#FFD814] hover:bg-[#F7CA00] disabled:opacity-60 text-xs font-bold text-[#0F1111] cursor-pointer"
                >
                  {savingProduct ? 'Saving…' : editingId ? 'Save Changes' : 'Publish Product'}
                </button>
              </div>
            </form>
          )}

          {/* Product List */}
          <div className="bg-white border border-neutral-200 rounded-xl divide-y divide-neutral-200">
            {products.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#565959]">
                No products created yet. Click <strong>Create New Product</strong> above to add your first listing.
              </div>
            ) : (
              products.map((product) => (
                <div
                  key={product.productId}
                  className="p-4 flex flex-col sm:flex-row sm:items-center gap-4"
                >
                  <img
                    src={resolveProductImage(product)}
                    alt={product.name}
                    className="w-full sm:w-20 aspect-[4/3] rounded-lg object-cover bg-neutral-100 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display font-bold text-sm text-[#0F1111] truncate">
                        {product.name}
                      </h3>
                      {!product.active && (
                        <span className="text-[10px] font-bold uppercase text-neutral-500">Hidden</span>
                      )}
                      {product.featured && (
                        <span className="text-[10px] font-bold uppercase text-[#C7511F]">Featured</span>
                      )}
                    </div>
                    <div className="text-xs text-[#565959] font-mono mt-0.5 truncate">
                      {product.category} · {formatVersionSummary(product)} · @{product.ownerHandle} · {product.salesCount} sold
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                    <div className="inline-flex items-center gap-1 font-mono font-bold text-sm text-[#0F1111] mr-2 tabular-nums">
                      <CandySymbol size={16} />
                      {formatCandy(product.priceCandy)}
                    </div>
                    <button
                      type="button"
                      onClick={() => startEditProduct(product)}
                      className="p-2 rounded-lg bg-[#F0F2F2] hover:bg-[#E3E6E6] text-[#0F1111] cursor-pointer"
                      title="Edit product"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(product)}
                      className="p-2 rounded-lg bg-[#F0F2F2] hover:bg-[#E3E6E6] text-[#0F1111] cursor-pointer"
                      title={product.active ? 'Hide from store' : 'Show in store'}
                    >
                      {product.active ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                    {deletingId === product.productId ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(product.productId)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingId(null)}
                          className="px-2 py-1.5 rounded-lg bg-neutral-100 text-[11px] font-bold cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDeletingId(product.productId)}
                        className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                        title="Delete product"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* CANDY CODES TAB */}
      {tab === 'codes' && (
        <div className="space-y-4">
          <form
            onSubmit={handleIssueCodes}
            className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-[#0F1111]">
              Issue Manual Candy Redeem Codes
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#0F1111] mb-1">Candy Amount</label>
                <input
                  type="number"
                  min={1}
                  max={1000000}
                  value={codeCandyAmount}
                  onChange={(e) => setCodeCandyAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 font-mono text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F1111] mb-1">Quantity (1–10)</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={codeCount}
                  onChange={(e) => setCodeCount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 font-mono text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F1111] mb-1">Note</label>
                <input
                  type="text"
                  maxLength={120}
                  value={codeNote}
                  onChange={(e) => setCodeNote(e.target.value)}
                  placeholder="Promo or gift note"
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
              </div>
            </div>

            {codeError && (
              <p className="text-xs font-semibold text-rose-700 bg-rose-50 rounded-lg p-2.5">
                {codeError}
              </p>
            )}

            <button
              type="submit"
              disabled={issuingCodes}
              className="px-5 py-2.5 rounded-full bg-[#FFD814] hover:bg-[#F7CA00] disabled:opacity-60 text-[#0F1111] font-bold text-xs cursor-pointer"
            >
              {issuingCodes ? 'Generating…' : 'Generate Candy Codes'}
            </button>

            {issuedList.length > 0 && (
              <div className="bg-[#FFFBEB] border border-[#F59E0B]/40 rounded-lg p-3.5 space-y-2">
                <div className="text-xs font-bold text-[#0F1111]">Newly Generated Codes:</div>
                {issuedList.map((c) => (
                  <div key={c} className="flex items-center justify-between gap-2 bg-white rounded-md px-3 py-2 border border-neutral-200">
                    <span className="font-mono text-sm font-bold text-[#0F1111]">{c}</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(c)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#007185] cursor-pointer"
                    >
                      {copiedCode === c ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedCode === c ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </form>

          <div className="bg-white border border-neutral-200 rounded-xl divide-y divide-neutral-200">
            {loadingSecondary ? (
              <div className="p-8 text-center text-sm text-[#565959]">Loading codes…</div>
            ) : codes.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#565959]">No Candy codes found yet.</div>
            ) : (
              codes.map((item) => (
                <div key={item.code} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-[#0F1111]">{item.code}</span>
                      <span
                        className={`text-[10px] font-bold uppercase ${
                          item.status === 'active'
                            ? 'text-emerald-700'
                            : item.status === 'redeemed'
                              ? 'text-[#007185]'
                              : 'text-rose-600'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <div className="text-xs text-[#565959] mt-0.5">
                      {formatCandy(item.candyAmount)} Candy · {item.source} · by @{item.createdByUsername}
                      {item.redeemedByUsername ? ` → redeemed by @${item.redeemedByUsername}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(item.code)}
                      className="p-2 rounded-lg bg-[#F0F2F2] hover:bg-[#E3E6E6] text-[#0F1111] cursor-pointer"
                      title="Copy code"
                    >
                      {copiedCode === item.code ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    </button>
                    {item.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => handleRevokeCode(item.code)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        Revoke
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ORDERS TAB */}
      {tab === 'orders' && (
        <div className="bg-white border border-neutral-200 rounded-xl divide-y divide-neutral-200">
          {loadingSecondary ? (
            <div className="p-8 text-center text-sm text-[#565959]">Loading orders…</div>
          ) : orders.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#565959]">No Market orders completed yet.</div>
          ) : (
            orders.map((order) => (
              <div key={order.orderId} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-display font-bold text-sm text-[#0F1111]">
                    {order.productName}
                  </div>
                  <div className="text-xs text-[#565959] font-mono mt-0.5">
                    Buyer @{order.buyerUsername} · Seller @{order.ownerHandle} · {formatTimestamp(order.createdAt)}
                  </div>
                </div>
                <div className="inline-flex items-center gap-1.5 font-mono font-bold text-sm text-[#0F1111] tabular-nums">
                  <CandySymbol size={16} />
                  {formatCandy(order.priceCandy)} Candy
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
