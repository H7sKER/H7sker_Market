import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeftRight,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  LogOut,
  Plus,
  Ticket,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { CandyCoinBadge, CandySymbol } from '../CandyLogo';
import {
  exchangeHHXForCandyCode,
  exchangeLegalForCandyCode,
  fetchUserCandyCodes,
  redeemCandyCode,
} from '../../services/marketService';
import type { CandyCodeDoc } from '../../types/market';
import type { LegalWalletDoc, WalletDoc } from '../../types/wallet';
import {
  computeCandyPackQuote,
  formatCandy,
  formatCandyCodeInput,
  isValidCandyCode,
} from '../../utils/candyLogic';
import { formatHHX, formatLegalAmount } from '../../utils/walletLogic';
import { parseReadableError } from '../../lib/firebase';
import { getSoundSettings, playErrorSound, playSuccessSound, playTap, saveSoundSettings } from '../../utils/sound';

export type MarketSettingsTab = 'account' | 'currency' | 'bridge';

interface MarketSettingsModalProps {
  open: boolean;
  initialTab: MarketSettingsTab;
  uid: string;
  username: string;
  email: string;
  displayName: string;
  candyBalance: number;
  hhxWallet: WalletDoc | null;
  legalWallet: LegalWalletDoc | null;
  onClose: () => void;
  onCandyBalanceUpdated: (newBalance: number) => void;
  onWalletUpdated: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function MarketSettingsModal({
  open,
  initialTab,
  uid,
  username,
  email,
  displayName,
  candyBalance,
  hhxWallet,
  legalWallet,
  onClose,
  onCandyBalanceUpdated,
  onWalletUpdated,
  onSignOut,
}: MarketSettingsModalProps) {
  const [tab, setTab] = useState<MarketSettingsTab>(initialTab);
  const [soundOn, setSoundOn] = useState(() => getSoundSettings().enabled);

  // Add Candy Redeem state
  const [showRedeemForm, setShowRedeemForm] = useState(true);
  const [codeInput, setCodeInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemSuccess, setRedeemSuccess] = useState<string | null>(null);
  const [redeemError, setRedeemError] = useState<string | null>(null);

  // Wallet Bridge Exchange state (1256 HHX = 60 Candy)
  const [packs, setPacks] = useState(1);
  const [sourceWallet, setSourceWallet] = useState<'hhx' | 'legal'>('hhx');
  const [exchanging, setExchanging] = useState(false);
  const [mintedCode, setMintedCode] = useState<string | null>(null);
  const [bridgeError, setBridgeError] = useState<string | null>(null);
  const [userCodes, setUserCodes] = useState<CandyCodeDoc[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setRedeemError(null);
      setRedeemSuccess(null);
      setBridgeError(null);
      setSoundOn(getSoundSettings().enabled);
      void fetchUserCandyCodes(uid)
        .then(setUserCodes)
        .catch(() => {});
    }
  }, [open, initialTab, uid]);

  if (!open) return null;

  const formattedCode = formatCandyCodeInput(codeInput);
  const codeReady = isValidCandyCode(formattedCode);
  const quote = computeCandyPackQuote(packs, legalWallet?.currency || 'USD');

  const canAffordHHX = (hhxWallet?.balanceUnits ?? 0) >= quote.hhxUnits;
  const canAffordLegal = Boolean(legalWallet && legalWallet.balanceMinor >= quote.legalMinor);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        playTap();
        setCodeInput(formatCandyCodeInput(text));
        setRedeemError(null);
      }
    } catch {
      setRedeemError('Clipboard access blocked. Paste directly into the box.');
    }
  };

  const handleRedeem = async (e?: FormEvent, overrideCode?: string) => {
    e?.preventDefault();
    const targetCode = formatCandyCodeInput(overrideCode || codeInput);
    if (!isValidCandyCode(targetCode)) {
      playErrorSound();
      setRedeemError('Enter a valid Candy code: CNDY-XXXX-XXXX-XXXX');
      return;
    }
    setRedeemError(null);
    setRedeemSuccess(null);
    setRedeeming(true);
    try {
      const res = await redeemCandyCode({ uid, username, rawCode: targetCode });
      playSuccessSound();
      setRedeemSuccess(`Added +${formatCandy(res.candyAmount)} Candy to your balance!`);
      setCodeInput('');
      setMintedCode((prev) => (prev === targetCode ? null : prev));
      onCandyBalanceUpdated(res.newBalance);
      const updatedCodes = await fetchUserCandyCodes(uid);
      setUserCodes(updatedCodes);
    } catch (err) {
      playErrorSound();
      setRedeemError(parseReadableError(err, 'Could not redeem Candy code.'));
    } finally {
      setRedeeming(false);
    }
  };

  const handleExchange = async () => {
    setBridgeError(null);
    setMintedCode(null);
    setExchanging(true);
    try {
      if (sourceWallet === 'hhx') {
        const res = await exchangeHHXForCandyCode({ uid, username, packs });
        playSuccessSound();
        setMintedCode(res.code);
      } else {
        if (!legalWallet) throw new Error('No Legal Wallet found on your H7SKER account.');
        const res = await exchangeLegalForCandyCode({
          uid,
          username,
          packs,
          legalCurrency: legalWallet.currency,
        });
        playSuccessSound();
        setMintedCode(res.code);
      }
      await onWalletUpdated();
      const updatedCodes = await fetchUserCandyCodes(uid);
      setUserCodes(updatedCodes);
    } catch (err) {
      playErrorSound();
      setBridgeError(parseReadableError(err, 'Could not exchange wallet balance.'));
    } finally {
      setExchanging(false);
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

  const toggleSound = () => {
    const current = getSoundSettings();
    const next = !current.enabled;
    setSoundOn(next);
    saveSoundSettings({ ...current, enabled: next });
    if (next) playTap();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 safe-bottom-pad animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="H7SKER Market Settings"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-neutral-200 max-h-[90vh] flex flex-col overflow-hidden animate-sheet-up"
      >
        {/* Fixed Modal Header with clean circular X button */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-4 border-b border-neutral-200 bg-white">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#0F1111]">Settings</h2>
            <p className="text-xs font-mono text-[#565959]">@{username}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              playTap();
              onClose();
            }}
            aria-label="Close settings"
            className="w-9 h-9 rounded-full bg-neutral-100 hover:bg-neutral-200 text-[#0F1111] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="shrink-0 px-5 pt-3 pb-2 bg-[#F7F8F8] border-b border-neutral-200 flex items-center gap-1.5 scroll-x-touch">
          {([
            ['currency', 'Currency & Candy', CandySymbol],
            ['bridge', 'Wallet → Candy', ArrowLeftRight],
            ['account', 'Account', Wallet],
          ] as [MarketSettingsTab, string, typeof CandySymbol][]).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                playTap();
                setTab(id);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === id
                  ? 'bg-[#131921] text-white'
                  : 'bg-white border border-neutral-300 text-[#0F1111] hover:bg-neutral-100'
              }`}
            >
              {id === 'currency' ? <CandySymbol size={14} /> : <Icon className="w-3.5 h-3.5" />}
              {label}
            </button>
          ))}
        </div>

        {/* Scrollable Body (smooth 1-finger Android touch scroll) */}
        <div className="flex-1 scroll-touch p-5 space-y-5">
          {/* CURRENCY & ADD CANDY TAB */}
          {tab === 'currency' && (
            <div className="space-y-4">
              <div className="bg-[#131921] text-white rounded-2xl p-5 flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#FEBD69]">
                    Candy Balance
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-4xl font-extrabold tabular-nums">
                      {formatCandy(candyBalance)}
                    </span>
                    <span className="text-sm font-semibold text-neutral-300">Candy</span>
                  </div>
                </div>
                <CandyCoinBadge size={54} variant="light" />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setShowRedeemForm(true);
                  }}
                  className="flex-1 py-2.5 px-4 rounded-full bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] font-bold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" strokeWidth={2.5} />
                  Add Candy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setTab('bridge');
                  }}
                  className="flex-1 py-2.5 px-4 rounded-full bg-[#F0F2F2] hover:bg-[#E3E6E6] text-[#0F1111] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Get Candy Code
                </button>
              </div>

              {showRedeemForm && (
                <form
                  onSubmit={(e) => handleRedeem(e)}
                  className="bg-[#F7F8F8] border border-neutral-200 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="candy-redeem-input" className="text-xs font-bold text-[#0F1111] flex items-center gap-1.5">
                      <Ticket className="w-4 h-4 text-[#FF9900]" />
                      Enter Candy Redeem Code
                    </label>
                    <button
                      type="button"
                      onClick={handlePaste}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#007185] hover:text-[#C7511F] cursor-pointer"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5" />
                      Paste
                    </button>
                  </div>

                  <input
                    id="candy-redeem-input"
                    type="text"
                    value={formattedCode}
                    onChange={(e) => {
                      setCodeInput(e.target.value);
                      setRedeemError(null);
                      setRedeemSuccess(null);
                    }}
                    placeholder="CNDY-XXXX-XXXX-XXXX"
                    autoCapitalize="characters"
                    spellCheck={false}
                    className="w-full px-3.5 py-3 rounded-xl bg-white border-2 border-neutral-300 focus:border-[#FF9900] outline-none font-mono text-base font-bold text-center tracking-[0.1em] text-[#0F1111]"
                  />

                  {redeemError && (
                    <p role="alert" className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                      {redeemError}
                    </p>
                  )}

                  {redeemSuccess && (
                    <p role="status" className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      {redeemSuccess}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={redeeming || !codeReady}
                    className="w-full py-2.5 rounded-full bg-[#FFA41C] hover:bg-[#FA8900] disabled:opacity-50 text-[#0F1111] font-bold text-sm transition-colors cursor-pointer"
                  >
                    {redeeming ? 'Redeeming…' : 'Redeem Candy Code'}
                  </button>
                </form>
              )}

              <p className="text-xs text-[#565959] text-center">
                Exchange rate: <strong className="text-[#0F1111]">1,256 HHX Coins = 60 Candy</strong>
              </p>
            </div>
          )}

          {/* WALLET BRIDGE TAB */}
          {tab === 'bridge' && (
            <div className="space-y-4">
              <div className="bg-[#FFFBEB] border border-[#F59E0B]/40 rounded-xl p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#92400E]">
                    Exact Conversion Rate
                  </div>
                  <div className="font-mono text-sm font-extrabold text-[#0F1111] mt-0.5">
                    1,256.00 HHX = 60 Candy
                  </div>
                </div>
                <CandyCoinBadge size={38} variant="amber" />
              </div>

              {/* Source Wallet Switch */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setSourceWallet('hhx');
                    setBridgeError(null);
                  }}
                  className={`rounded-xl p-3 text-left border-2 transition-all cursor-pointer ${
                    sourceWallet === 'hhx'
                      ? 'border-[#FF9900] bg-[#FFF8E6]'
                      : 'border-neutral-200 bg-white hover:border-neutral-300'
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase text-[#565959]">HHX Coin Wallet</div>
                  <div className="font-mono font-extrabold text-sm text-[#0F1111] mt-0.5 tabular-nums">
                    Ħ {formatHHX(hhxWallet?.balanceUnits ?? 0)}
                  </div>
                </button>
                <button
                  type="button"
                  disabled={!legalWallet}
                  onClick={() => {
                    playTap();
                    setSourceWallet('legal');
                    setBridgeError(null);
                  }}
                  className={`rounded-xl p-3 text-left border-2 transition-all disabled:opacity-50 cursor-pointer ${
                    sourceWallet === 'legal'
                      ? 'border-[#FF9900] bg-[#FFF8E6]'
                      : 'border-neutral-200 bg-white hover:border-neutral-300'
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase text-[#565959]">
                    {legalWallet ? `Legal (${legalWallet.currency})` : 'Legal Wallet'}
                  </div>
                  <div className="font-mono font-extrabold text-sm text-[#0F1111] mt-0.5 tabular-nums">
                    {legalWallet ? formatLegalAmount(legalWallet.balanceMinor, legalWallet.currency) : 'Not set'}
                  </div>
                </button>
              </div>

              {/* Pack Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#0F1111]">Select Candy Pack</label>
                <div className="grid grid-cols-4 gap-2">
                  {[1, 2, 3, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        playTap();
                        setPacks(n);
                      }}
                      className={`py-2.5 rounded-xl border-2 text-center transition-all cursor-pointer ${
                        packs === n
                          ? 'border-[#131921] bg-[#131921] text-white'
                          : 'border-neutral-200 bg-white text-[#0F1111] hover:border-neutral-400'
                      }`}
                    >
                      <div className="font-display font-extrabold text-sm tabular-nums">{n * 60}</div>
                      <div className="text-[10px] opacity-75">Candy</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Summary Box */}
              <div className="bg-[#F7F8F8] border border-neutral-200 rounded-xl p-3.5 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#565959]">You pay</span>
                  <span className="font-mono font-bold text-[#0F1111] tabular-nums">
                    {sourceWallet === 'hhx'
                      ? `Ħ ${quote.hhxFormatted} HHX`
                      : `${quote.legalFormatted} ${legalWallet?.currency || ''}`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#565959]">You receive voucher</span>
                  <span className="font-mono font-bold text-[#0F1111] inline-flex items-center gap-1 tabular-nums">
                    <CandySymbol size={14} />
                    {formatCandy(quote.candyAmount)} Candy
                  </span>
                </div>
              </div>

              {bridgeError && (
                <p role="alert" className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                  {bridgeError}
                </p>
              )}

              <button
                type="button"
                disabled={exchanging || (sourceWallet === 'hhx' ? !canAffordHHX : !canAffordLegal)}
                onClick={handleExchange}
                className="w-full py-2.5 rounded-full bg-[#FFD814] hover:bg-[#F7CA00] disabled:opacity-50 text-[#0F1111] font-bold text-sm cursor-pointer"
              >
                {exchanging ? 'Creating Candy Code…' : `Create ${formatCandy(quote.candyAmount)} Candy Code`}
              </button>

              {mintedCode && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 space-y-2.5">
                  <div className="text-xs font-bold text-emerald-800">
                    Candy code ready!
                  </div>
                  <div className="font-mono text-base font-extrabold text-center bg-white border border-emerald-200 rounded-lg py-2 text-[#0F1111]">
                    {mintedCode}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(mintedCode)}
                      className="py-2 rounded-full bg-white border border-neutral-300 text-xs font-bold text-[#0F1111] inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {copiedCode === mintedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedCode === mintedCode ? 'Copied' : 'Copy Code'}
                    </button>
                    <button
                      type="button"
                      disabled={redeeming}
                      onClick={() => {
                        setTab('currency');
                        void handleRedeem(undefined, mintedCode);
                      }}
                      className="py-2 rounded-full bg-[#FFA41C] hover:bg-[#FA8900] text-xs font-bold text-[#0F1111] cursor-pointer"
                    >
                      Redeem Now
                    </button>
                  </div>
                </div>
              )}

              {/* Recent Candy Codes */}
              {userCodes.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-neutral-200">
                  <div className="text-xs font-bold text-[#0F1111]">Your Candy Codes</div>
                  <div className="space-y-1.5">
                    {userCodes.slice(0, 6).map((c) => (
                      <div key={c.code} className="flex items-center justify-between gap-2 bg-[#F7F8F8] rounded-lg px-3 py-2">
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-bold text-[#0F1111] truncate">{c.code}</div>
                          <div className="text-[10px] text-[#565959]">
                            {formatCandy(c.candyAmount)} Candy ·{' '}
                            <span className={c.status === 'active' ? 'text-emerald-700 font-bold' : ''}>
                              {c.status}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopy(c.code)}
                            className="p-1.5 rounded bg-white border border-neutral-200 cursor-pointer"
                            title="Copy code"
                          >
                            {copiedCode === c.code ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                          {c.status === 'active' && (
                            <button
                              type="button"
                              onClick={() => {
                                setTab('currency');
                                setCodeInput(c.code);
                              }}
                              className="px-2.5 py-1 rounded-full bg-[#FFD814] text-[#0F1111] text-[10px] font-bold cursor-pointer"
                            >
                              Use
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ACCOUNT TAB */}
          {tab === 'account' && (
            <div className="space-y-4">
              <div className="bg-[#F7F8F8] border border-neutral-200 rounded-xl p-4 space-y-1.5">
                <div className="font-display font-bold text-base text-[#0F1111]">{displayName}</div>
                <div className="font-mono text-xs font-semibold text-[#007185]">@{username}</div>
                <div className="text-xs text-[#565959] truncate">{email}</div>
              </div>

              <button
                type="button"
                onClick={toggleSound}
                className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl bg-white border border-neutral-200 hover:bg-neutral-50 cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  {soundOn ? (
                    <Volume2 className="w-5 h-5 text-[#FF9900]" />
                  ) : (
                    <VolumeX className="w-5 h-5 text-neutral-400" />
                  )}
                  <span className="text-sm font-bold text-[#0F1111]">UI Sound Effects</span>
                </div>
                <span className="text-xs font-bold text-[#565959]">{soundOn ? 'On' : 'Off'}</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  playTap();
                  await onSignOut();
                }}
                className="w-full py-3 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
