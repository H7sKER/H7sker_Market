import { useCallback, useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { auth, db, googleProvider, parseReadableError } from './lib/firebase';
import { checkIsAdmin, createWalletAccount } from './services/walletService';
import {
  ensureCandyWallet,
  fetchMarketProducts,
  fetchUserMarketOrders,
} from './services/marketService';
import type {
  CandyWalletDoc,
  MarketCategory,
  MarketOrderDoc,
  MarketProductDoc,
  MarketProductFileDoc,
  MarketView,
} from './types/market';
import type { LegalWalletDoc, UserDoc, WalletDoc } from './types/wallet';
import { ErrorBoundary } from './components/ErrorBoundary';
import { H7MarketBrandMark } from './components/CandyLogo';
import {
  MarketAuthScreen,
  MarketOnboardingScreen,
  MarketVerifyEmailScreen,
} from './components/market/MarketAuthScreen';
import { MarketHeader } from './components/market/MarketHeader';
import { MarketHome } from './components/market/MarketHome';
import { MarketProductDetail } from './components/market/MarketProductDetail';
import { MarketOrdersView } from './components/market/MarketOrdersView';
import { MarketAdminPanel } from './components/market/MarketAdminPanel';
import {
  MarketSettingsModal,
  type MarketSettingsTab,
} from './components/market/MarketSettingsModal';
import { playErrorSound, playSuccessSound } from './utils/sound';

function H7SKERMarketApp() {
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const [profileLoading, setProfileLoading] = useState(false);
  const [userDoc, setUserDoc] = useState<UserDoc | null>(null);
  const [hhxWallet, setHhxWallet] = useState<WalletDoc | null>(null);
  const [legalWallet, setLegalWallet] = useState<LegalWalletDoc | null>(null);
  const [candyWallet, setCandyWallet] = useState<CandyWalletDoc | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [onboarding, setOnboarding] = useState(false);
  const [onboardingBusy, setOnboardingBusy] = useState(false);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);

  // Market State
  const [view, setView] = useState<MarketView>('home');
  const [selectedCategory, setSelectedCategory] = useState<MarketCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [products, setProducts] = useState<MarketProductDoc[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [orders, setOrders] = useState<MarketOrderDoc[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  // Settings Modal
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<MarketSettingsTab>('currency');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFbUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadCatalog = useCallback(async (adminFlag: boolean) => {
    setProductsLoading(true);
    setProductsError(null);
    try {
      const list = await fetchMarketProducts(adminFlag);
      setProducts(list);
    } catch (err) {
      setProductsError(parseReadableError(err, 'Unable to load H7SKER Market catalog.'));
    } finally {
      setProductsLoading(false);
    }
  }, []);

  const loadOrders = useCallback(async (uid: string) => {
    setOrdersLoading(true);
    try {
      const list = await fetchUserMarketOrders(uid);
      setOrders(list);
    } catch {
      // Keep UI responsive
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  const refreshLinkedWallets = useCallback(async (uid: string) => {
    try {
      const [wSnap, lSnap] = await Promise.all([
        getDoc(doc(db, 'wallets', uid)),
        getDoc(doc(db, 'legal_wallets', uid)),
      ]);
      if (wSnap.exists()) setHhxWallet(wSnap.data() as WalletDoc);
      setLegalWallet(lSnap.exists() ? (lSnap.data() as LegalWalletDoc) : null);
    } catch {
      // Ignore transient wallet read issues
    }
  }, []);

  const loadUserAccount = useCallback(
    async (user: User) => {
      setProfileLoading(true);
      setAuthError(null);
      try {
        const [uSnap, adminFlag] = await Promise.all([
          getDoc(doc(db, 'users', user.uid)),
          checkIsAdmin(user.uid, user.email, user.emailVerified),
        ]);
        setIsAdmin(adminFlag);

        if (!uSnap.exists()) {
          const isPasswordUser = user.providerData.some((p) => p.providerId === 'password');
          if (user.emailVerified && isPasswordUser && user.email) {
            try {
              const rawPending = localStorage.getItem(`h7sker_pending_signup_${user.uid}`);
              if (rawPending) {
                const pending = JSON.parse(rawPending) as { displayName?: string; username?: string };
                if (pending.displayName && pending.username) {
                  const created = await createWalletAccount({
                    uid: user.uid,
                    email: user.email,
                    displayName: pending.displayName,
                    rawUsername: pending.username,
                  });
                  localStorage.removeItem(`h7sker_pending_signup_${user.uid}`);
                  setUserDoc(created.user);
                  setHhxWallet(created.wallet);
                  const cw = await ensureCandyWallet(user.uid, created.user.username);
                  setCandyWallet(cw);
                  setOnboarding(false);
                  await Promise.all([loadCatalog(adminFlag), loadOrders(user.uid)]);
                  return;
                }
              }
            } catch (autoErr) {
              setOnboardingError(parseReadableError(autoErr, 'Confirm your @username to finish setup.'));
            }
          }
          setUserDoc(null);
          setOnboarding(true);
          return;
        }

        const uData = uSnap.data() as UserDoc;
        setUserDoc(uData);
        setOnboarding(false);
        const cw = await ensureCandyWallet(user.uid, uData.username);
        setCandyWallet(cw);
        await Promise.all([
          loadCatalog(adminFlag),
          loadOrders(user.uid),
          refreshLinkedWallets(user.uid),
        ]);
      } catch (err) {
        setAuthError(parseReadableError(err, 'Could not load your account.'));
      } finally {
        setProfileLoading(false);
      }
    },
    [loadCatalog, loadOrders, refreshLinkedWallets]
  );

  useEffect(() => {
    if (!authReady) return;
    if (!fbUser) {
      setUserDoc(null);
      setHhxWallet(null);
      setLegalWallet(null);
      setCandyWallet(null);
      setIsAdmin(false);
      setOnboarding(false);
      setOrders([]);
      setView('home');
      return;
    }
    if (!fbUser.emailVerified) return;
    void loadUserAccount(fbUser);
  }, [authReady, fbUser, loadUserAccount]);

  // Real-time listeners for Candy Wallet and linked H7SKER Wallet balances
  useEffect(() => {
    if (!fbUser || !userDoc) return;
    const unsubCandy = onSnapshot(doc(db, 'candy_wallets', fbUser.uid), (snap) => {
      if (snap.exists()) setCandyWallet(snap.data() as CandyWalletDoc);
    });
    const unsubWallet = onSnapshot(doc(db, 'wallets', fbUser.uid), (snap) => {
      if (snap.exists()) setHhxWallet(snap.data() as WalletDoc);
    });
    const unsubLegal = onSnapshot(doc(db, 'legal_wallets', fbUser.uid), (snap) => {
      setLegalWallet(snap.exists() ? (snap.data() as LegalWalletDoc) : null);
    });
    return () => {
      unsubCandy();
      unsubWallet();
      unsubLegal();
    };
  }, [fbUser, userDoc]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      if (Capacitor.isNativePlatform()) {
        const result = await FirebaseAuthentication.signInWithGoogle();
        const idToken = result.credential?.idToken;
        if (!idToken) throw new Error('Google sign-in did not return an ID token.');
        const credential = GoogleAuthProvider.credential(idToken);
        await signInWithCredential(auth, credential);
      } else {
        await signInWithPopup(auth, googleProvider);
      }
      playSuccessSound();
    } catch (err) {
      playErrorSound();
      setAuthError(parseReadableError(err, 'Google sign-in failed.'));
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailLogin = async (email: string, password: string) => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      playSuccessSound();
    } catch (err) {
      playErrorSound();
      setAuthError(parseReadableError(err, 'Sign in failed.'));
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailSignup = async (params: {
    displayName: string;
    username: string;
    email: string;
    password: string;
  }) => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, params.email, params.password);
      await updateProfile(cred.user, { displayName: params.displayName });
      try {
        localStorage.setItem(
          `h7sker_pending_signup_${cred.user.uid}`,
          JSON.stringify({ displayName: params.displayName, username: params.username })
        );
      } catch {
        // Ignore storage restrictions
      }
      await sendEmailVerification(cred.user);
      setVerifyMessage(`Verification email sent to ${params.email}.`);
      playSuccessSound();
    } catch (err) {
      playErrorSound();
      setAuthError(parseReadableError(err, 'Account creation failed.'));
    } finally {
      setSigningIn(false);
    }
  };

  const handleForgotPassword = async (email: string): Promise<string> => {
    await sendPasswordResetEmail(auth, email);
    return `Password reset link sent to ${email}.`;
  };

  const handleCheckVerified = async () => {
    if (!fbUser) return;
    setVerifyBusy(true);
    setVerifyError(null);
    setVerifyMessage(null);
    try {
      await fbUser.reload();
      if (auth.currentUser?.emailVerified) {
        setFbUser(auth.currentUser);
        await loadUserAccount(auth.currentUser);
      } else {
        setVerifyError('Email not verified yet. Open the link in your inbox and try again.');
      }
    } catch (err) {
      setVerifyError(parseReadableError(err, 'Could not refresh verification status.'));
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!fbUser) return;
    setVerifyBusy(true);
    setVerifyError(null);
    try {
      await sendEmailVerification(fbUser);
      setVerifyMessage('A fresh verification link has been sent to your inbox.');
    } catch (err) {
      setVerifyError(parseReadableError(err, 'Could not resend verification email.'));
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleOnboardingSubmit = async (displayName: string, username: string) => {
    if (!fbUser || !fbUser.email) return;
    setOnboardingBusy(true);
    setOnboardingError(null);
    try {
      const created = await createWalletAccount({
        uid: fbUser.uid,
        email: fbUser.email,
        displayName,
        rawUsername: username,
      });
      setUserDoc(created.user);
      setHhxWallet(created.wallet);
      const cw = await ensureCandyWallet(fbUser.uid, created.user.username);
      setCandyWallet(cw);
      setOnboarding(false);
      playSuccessSound();
      await Promise.all([loadCatalog(isAdmin), loadOrders(fbUser.uid)]);
    } catch (err) {
      playErrorSound();
      setOnboardingError(parseReadableError(err, 'Could not create account.'));
    } finally {
      setOnboardingBusy(false);
    }
  };

  const handleSignOut = async () => {
    try {
      setSettingsOpen(false);
      if (Capacitor.isNativePlatform()) {
        await FirebaseAuthentication.signOut().catch(() => {});
      }
      await signOut(auth);
    } catch {
      // Ignore
    }
  };

  const openSettings = (tab: MarketSettingsTab = 'currency') => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  const ownedOrderMap = useMemo(() => {
    const map = new Map<string, MarketOrderDoc>();
    for (const o of orders) map.set(o.productId, o);
    return map;
  }, [orders]);

  const ownedProductIds = useMemo(() => new Set(ownedOrderMap.keys()), [ownedOrderMap]);

  const activeCatalogProducts = useMemo(() => {
    const visible = products.filter((p) => p.active);
    const q = searchQuery.trim().toLowerCase();
    return visible.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.ownerName.toLowerCase().includes(q) ||
        p.ownerHandle.toLowerCase().includes(q) ||
        p.releaseVersion.toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategory, searchQuery]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.productId === selectedProductId) || null,
    [products, selectedProductId]
  );

  const handlePurchaseSuccess = (result: {
    order: MarketOrderDoc;
    file: MarketProductFileDoc | null;
    newBalance: number;
    productId: string;
  }) => {
    setOrders((prev) => [result.order, ...prev.filter((o) => o.orderId !== result.order.orderId)]);
    setCandyWallet((prev) =>
      prev
        ? { ...prev, candyBalance: result.newBalance, totalSpent: prev.totalSpent + result.order.priceCandy }
        : prev
    );
    setProducts((prev) =>
      prev.map((p) => (p.productId === result.productId ? { ...p, salesCount: p.salesCount + 1 } : p))
    );
  };

  // Initial Loading Splash
  if (!authReady || (fbUser && fbUser.emailVerified && profileLoading && !userDoc && !onboarding)) {
    return (
      <div className="min-h-screen bg-[#131921] text-white flex flex-col items-center justify-center gap-4">
        <H7MarketBrandMark size={54} />
        <div className="text-center space-y-1">
          <div className="font-display text-xl font-extrabold tracking-tight">H7SKER Market</div>
          <div className="text-xs text-[#FEBD69]">Loading storefront…</div>
        </div>
      </div>
    );
  }

  // Signed Out
  if (!fbUser) {
    return (
      <MarketAuthScreen
        onGoogleSignIn={handleGoogleSignIn}
        onEmailLogin={handleEmailLogin}
        onEmailSignup={handleEmailSignup}
        onForgotPassword={handleForgotPassword}
        signingIn={signingIn}
        error={authError}
      />
    );
  }

  // Email Verification Gate
  if (!fbUser.emailVerified) {
    return (
      <MarketVerifyEmailScreen
        email={fbUser.email || ''}
        busy={verifyBusy}
        message={verifyMessage}
        error={verifyError}
        onCheckVerified={handleCheckVerified}
        onResendEmail={handleResendVerification}
        onSignOut={handleSignOut}
      />
    );
  }

  // Onboarding (Claim @username linked with H7SKER Wallet)
  if (onboarding || !userDoc) {
    return (
      <MarketOnboardingScreen
        email={fbUser.email || ''}
        initialDisplayName={fbUser.displayName || ''}
        submitting={onboardingBusy}
        error={onboardingError || authError}
        onCreateAccount={handleOnboardingSubmit}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#EAEDED] text-[#0F1111] flex flex-col">
      <MarketHeader
        activeView={view}
        onNavigate={(next) => {
          setView(next);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        candyBalance={candyWallet?.candyBalance ?? 0}
        ordersCount={orders.length}
        username={userDoc.username}
        isAdmin={isAdmin}
        onOpenSettings={(tab = 'currency') => openSettings(tab)}
      />

      <main className="flex-1 safe-bottom-pad">
        {view === 'home' && (
          <MarketHome
            products={activeCatalogProducts}
            ownedProductIds={ownedProductIds}
            loading={productsLoading}
            error={productsError}
            selectedCategory={selectedCategory}
            searchQuery={searchQuery}
            candyBalance={candyWallet?.candyBalance ?? 0}
            isAdmin={isAdmin}
            onRetry={() => void loadCatalog(isAdmin)}
            onClearFilters={() => {
              setSelectedCategory('All');
              setSearchQuery('');
            }}
            onSelectProduct={(p) => {
              setSelectedProductId(p.productId);
              setView('product');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenAddCandy={() => openSettings('currency')}
            onOpenAdmin={() => setView('admin')}
            onOpenOrders={() => setView('orders')}
          />
        )}

        {view === 'product' && selectedProduct && (
          <MarketProductDetail
            product={selectedProduct}
            buyerUid={fbUser.uid}
            buyerUsername={userDoc.username}
            candyBalance={candyWallet?.candyBalance ?? 0}
            ownedOrder={ownedOrderMap.get(selectedProduct.productId) || null}
            isAdmin={isAdmin}
            onBack={() => setView('home')}
            onOpenAddCandy={() => openSettings('currency')}
            onPurchaseSuccess={handlePurchaseSuccess}
          />
        )}

        {view === 'product' && !selectedProduct && (
          <div className="max-w-lg mx-auto my-16 p-6 bg-white rounded-xl border border-neutral-200 text-center space-y-3">
            <h2 className="font-display text-lg font-bold">Product unavailable</h2>
            <button
              type="button"
              onClick={() => setView('home')}
              className="px-5 py-2 rounded-full bg-[#FFD814] font-bold text-sm cursor-pointer"
            >
              Back to Market
            </button>
          </div>
        )}

        {view === 'orders' && (
          <MarketOrdersView
            orders={orders}
            loading={ordersLoading}
            onBack={() => setView('home')}
            onRefresh={() => void loadOrders(fbUser.uid)}
          />
        )}

        {view === 'admin' && isAdmin && (
          <MarketAdminPanel
            adminUid={fbUser.uid}
            adminUsername={userDoc.username}
            products={products}
            onRefreshCatalog={() => loadCatalog(true)}
            onBack={() => setView('home')}
          />
        )}
      </main>

      {/* Clean Minimal Retail Footer */}
      <footer className="bg-[#131921] text-neutral-300 text-xs py-6 px-4 text-center safe-bottom-pad">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-white">
            <H7MarketBrandMark size={22} />
            <span>H7SKER Market</span>
          </div>
          <div className="text-neutral-400">
            Digital scripts, apps &amp; files · Powered by Candy (1,256 HHX = 60 Candy)
          </div>
        </div>
      </footer>

      <MarketSettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        uid={fbUser.uid}
        username={userDoc.username}
        email={userDoc.email}
        displayName={userDoc.displayName}
        candyBalance={candyWallet?.candyBalance ?? 0}
        hhxWallet={hhxWallet}
        legalWallet={legalWallet}
        onClose={() => setSettingsOpen(false)}
        onCandyBalanceUpdated={(newBal) =>
          setCandyWallet((prev) => (prev ? { ...prev, candyBalance: newBal } : prev))
        }
        onWalletUpdated={() => refreshLinkedWallets(fbUser.uid)}
        onSignOut={handleSignOut}
      />
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <H7SKERMarketApp />
    </ErrorBoundary>
  );
}

export default App;
