import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  CandyCodeDoc,
  CandyWalletDoc,
  MarketOrderDoc,
  MarketProductDoc,
  MarketProductFileDoc,
  MarketProductInput,
} from '../types/market';
import type { LegalCurrency, LegalWalletDoc, WalletDoc } from '../types/wallet';
import {
  CANDY_PER_PACK,
  computeCandyPackQuote,
  formatCandyCodeInput,
  generateCandyCode,
  HHX_UNITS_PER_CANDY_PACK,
  isValidCandyCode,
  normalizeOwnerHandle,
  validateMarketProductInput,
} from '../utils/candyLogic';
import { formatHHX, formatLegalAmount, generateDocId } from '../utils/walletLogic';

function sortByCreatedDesc<T extends { createdAt?: Timestamp | null }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const at = a.createdAt?.toMillis?.() ?? 0;
    const bt = b.createdAt?.toMillis?.() ?? 0;
    return bt - at;
  });
}

/** Ensure the signed-in user has a Candy Wallet starting strictly at 0 Candy. */
export async function ensureCandyWallet(uid: string, username: string): Promise<CandyWalletDoc> {
  const ref = doc(db, 'candy_wallets', uid);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      return existing.data() as CandyWalletDoc;
    }
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists()) return;
      const now = serverTimestamp();
      tx.set(ref, {
        uid,
        username,
        candyBalance: 0,
        totalRedeemed: 0,
        totalSpent: 0,
        lastOrderId: '',
        createdAt: now,
        updatedAt: now,
      });
    });
    const created = await getDoc(ref);
    return created.data() as CandyWalletDoc;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'candy_wallets/' + uid);
  }
}

/** Preview a Candy redeem code before claiming. */
export async function previewCandyCode(rawCode: string): Promise<CandyCodeDoc> {
  const code = formatCandyCodeInput(rawCode);
  if (!isValidCandyCode(code)) {
    throw new Error('Enter a valid Candy code formatted as CNDY-XXXX-XXXX-XXXX.');
  }
  try {
    const snap = await getDoc(doc(db, 'candy_codes', code));
    if (!snap.exists()) {
      throw new Error('This Candy code does not exist. Check for typos and try again.');
    }
    const data = snap.data() as CandyCodeDoc;
    if (data.status === 'redeemed') {
      throw new Error('This Candy code has already been redeemed.');
    }
    if (data.status === 'revoked') {
      throw new Error('This Candy code has been revoked by an administrator.');
    }
    return data;
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('valid Candy') ||
        err.message.includes('does not exist') ||
        err.message.includes('already been redeemed') ||
        err.message.includes('revoked'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.GET, 'candy_codes/' + code);
  }
}

/** Atomically redeem a CNDY-XXXX-XXXX-XXXX voucher into the user's Candy Wallet. */
export async function redeemCandyCode(params: {
  uid: string;
  username: string;
  rawCode: string;
}): Promise<{ code: string; candyAmount: number; newBalance: number }> {
  const code = formatCandyCodeInput(params.rawCode);
  if (!isValidCandyCode(code)) {
    throw new Error('Enter a valid Candy code formatted as CNDY-XXXX-XXXX-XXXX.');
  }

  await ensureCandyWallet(params.uid, params.username);

  const codeRef = doc(db, 'candy_codes', code);
  const candyWalletRef = doc(db, 'candy_wallets', params.uid);

  try {
    let candyAmount = 0;
    let newBalance = 0;

    await runTransaction(db, async (tx) => {
      const [codeSnap, walletSnap] = await Promise.all([tx.get(codeRef), tx.get(candyWalletRef)]);
      if (!codeSnap.exists()) {
        throw new Error('This Candy code does not exist. Check for typos and try again.');
      }
      if (!walletSnap.exists()) {
        throw new Error('Your Candy wallet is not initialized yet. Refresh and try again.');
      }
      const codeDoc = codeSnap.data() as CandyCodeDoc;
      if (codeDoc.status === 'redeemed') {
        throw new Error('This Candy code has already been used.');
      }
      if (codeDoc.status === 'revoked') {
        throw new Error('This Candy code has been revoked.');
      }

      const candyWallet = walletSnap.data() as CandyWalletDoc;
      candyAmount = codeDoc.candyAmount;
      newBalance = candyWallet.candyBalance + candyAmount;
      const now = serverTimestamp();

      tx.update(codeRef, {
        status: 'redeemed',
        redeemedByUid: params.uid,
        redeemedByUsername: params.username,
        updatedAt: now,
      });

      tx.update(candyWalletRef, {
        candyBalance: newBalance,
        totalRedeemed: candyWallet.totalRedeemed + candyAmount,
        lastOrderId: code,
        updatedAt: now,
      });
    });

    return { code, candyAmount, newBalance };
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Candy code') ||
        err.message.includes('Candy wallet') ||
        err.message.includes('does not exist') ||
        err.message.includes('already been used') ||
        err.message.includes('revoked'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, 'candy_codes/' + code);
  }
}

/**
 * Exchange HHX Coins from the shared H7SKER Wallet for a Candy redeem code.
 * Exact locked rate: 1,256.00 HHX (125,600 minor units) = 60 Candy.
 */
export async function exchangeHHXForCandyCode(params: {
  uid: string;
  username: string;
  packs: number;
}): Promise<{ code: string; candyAmount: number; hhxUnits: number; txId: string }> {
  const quote = computeCandyPackQuote(params.packs, 'USD');
  const code = generateCandyCode();
  const txId = generateDocId('tx');

  const walletRef = doc(db, 'wallets', params.uid);
  const codeRef = doc(db, 'candy_codes', code);
  const txRef = doc(db, 'transactions', txId);

  try {
    await runTransaction(db, async (tx) => {
      const [walletSnap, existingCode] = await Promise.all([tx.get(walletRef), tx.get(codeRef)]);
      if (!walletSnap.exists()) {
        throw new Error('H7SKER Coin Wallet not found.');
      }
      if (existingCode.exists()) {
        throw new Error('Please tap Exchange again to mint a unique Candy code.');
      }
      const wallet = walletSnap.data() as WalletDoc;
      if (wallet.balanceUnits < quote.hhxUnits) {
        throw new Error(
          `Insufficient HHX balance. Need Ħ ${formatHHX(quote.hhxUnits)}, available Ħ ${formatHHX(wallet.balanceUnits)}.`
        );
      }

      const now = serverTimestamp();

      tx.update(walletRef, {
        balanceUnits: wallet.balanceUnits - quote.hhxUnits,
        totalSentUnits: wallet.totalSentUnits + quote.hhxUnits,
        lastTxId: txId,
        updatedAt: now,
      });

      tx.set(txRef, {
        txId,
        type: 'candy_exchange',
        senderUid: params.uid,
        senderUsername: params.username,
        recipientUid: 'system_candy',
        recipientUsername: 'H7SKER_MARKET',
        amountUnits: quote.hhxUnits,
        note: `Exchanged ${quote.hhxFormatted} HHX for ${quote.candyAmount} Candy code`,
        redeemCode: code,
        cardLast4: '',
        createdAt: now,
      });

      tx.set(codeRef, {
        code,
        candyAmount: quote.candyAmount,
        costUnits: quote.hhxUnits,
        source: 'hhx_exchange',
        note: `${quote.packs}× Candy pack (${quote.hhxFormatted} HHX)`,
        status: 'active',
        createdByUid: params.uid,
        createdByUsername: params.username,
        sourceTxId: txId,
        redeemedByUid: '',
        redeemedByUsername: '',
        createdAt: now,
        updatedAt: now,
      });
    });

    return { code, candyAmount: quote.candyAmount, hhxUnits: quote.hhxUnits, txId };
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Insufficient') ||
        err.message.includes('not found') ||
        err.message.includes('unique Candy'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, 'candy_codes/' + code);
  }
}

/**
 * Exchange Legal Wallet balance (at exact HHX reference FX rate) for a Candy redeem code.
 * Exact locked ratio: equivalent of 1,256.00 HHX = 60 Candy.
 */
export async function exchangeLegalForCandyCode(params: {
  uid: string;
  username: string;
  packs: number;
  legalCurrency: LegalCurrency;
}): Promise<{ code: string; candyAmount: number; legalMinor: number; currency: LegalCurrency; txId: string }> {
  const quote = computeCandyPackQuote(params.packs, params.legalCurrency);
  const code = generateCandyCode();
  const txId = generateDocId('tx');

  const legalRef = doc(db, 'legal_wallets', params.uid);
  const codeRef = doc(db, 'candy_codes', code);
  const txRef = doc(db, 'transactions', txId);

  try {
    await runTransaction(db, async (tx) => {
      const [legalSnap, existingCode] = await Promise.all([tx.get(legalRef), tx.get(codeRef)]);
      if (!legalSnap.exists()) {
        throw new Error('Legal Wallet not found. Set one up in H7SKER Wallet first.');
      }
      if (existingCode.exists()) {
        throw new Error('Please tap Exchange again to mint a unique Candy code.');
      }
      const legal = legalSnap.data() as LegalWalletDoc;
      const exactQuote = computeCandyPackQuote(params.packs, legal.currency);
      if (legal.balanceMinor < exactQuote.legalMinor) {
        throw new Error(
          `Insufficient ${legal.currency} balance. Need ${formatLegalAmount(exactQuote.legalMinor, legal.currency)}, available ${formatLegalAmount(legal.balanceMinor, legal.currency)}.`
        );
      }

      const now = serverTimestamp();

      tx.update(legalRef, {
        balanceMinor: legal.balanceMinor - exactQuote.legalMinor,
        lastTxId: txId,
        updatedAt: now,
      });

      tx.set(txRef, {
        txId,
        type: 'candy_exchange',
        senderUid: params.uid,
        senderUsername: params.username,
        recipientUid: 'system_candy',
        recipientUsername: 'H7SKER_MARKET',
        amountUnits: exactQuote.hhxUnits,
        note: `Exchanged ${formatLegalAmount(exactQuote.legalMinor, legal.currency)} ${legal.currency} for ${exactQuote.candyAmount} Candy code`,
        redeemCode: code,
        cardLast4: '',
        createdAt: now,
      });

      tx.set(codeRef, {
        code,
        candyAmount: exactQuote.candyAmount,
        costUnits: exactQuote.hhxUnits,
        source: 'legal_exchange',
        note: `${exactQuote.packs}× Candy pack (${formatLegalAmount(exactQuote.legalMinor, legal.currency)} ${legal.currency})`,
        status: 'active',
        createdByUid: params.uid,
        createdByUsername: params.username,
        sourceTxId: txId,
        redeemedByUid: '',
        redeemedByUsername: '',
        createdAt: now,
        updatedAt: now,
      });
    });

    return {
      code,
      candyAmount: quote.candyAmount,
      legalMinor: quote.legalMinor,
      currency: params.legalCurrency,
      txId,
    };
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Insufficient') ||
        err.message.includes('not found') ||
        err.message.includes('unique Candy'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, 'candy_codes/' + code);
  }
}

/** Fetch Candy redeem codes created by or redeemed by the signed-in user. */
export async function fetchUserCandyCodes(uid: string): Promise<CandyCodeDoc[]> {
  try {
    const colRef = collection(db, 'candy_codes');
    const [createdSnap, redeemedSnap] = await Promise.all([
      getDocs(query(colRef, where('createdByUid', '==', uid), limit(30))),
      getDocs(query(colRef, where('redeemedByUid', '==', uid), limit(30))),
    ]);
    const map = new Map<string, CandyCodeDoc>();
    for (const d of createdSnap.docs) {
      const data = d.data() as CandyCodeDoc;
      map.set(data.code, data);
    }
    for (const d of redeemedSnap.docs) {
      const data = d.data() as CandyCodeDoc;
      map.set(data.code, data);
    }
    return sortByCreatedDesc(Array.from(map.values()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'candy_codes');
  }
}

/** Load public catalog products (or all including hidden drafts for admins). */
export async function fetchMarketProducts(includeInactive = false): Promise<MarketProductDoc[]> {
  try {
    const colRef = collection(db, 'market_products');
    const q = includeInactive
      ? query(colRef, limit(100))
      : query(colRef, where('active', '==', true), limit(100));
    const snap = await getDocs(q);
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as MarketProductDoc));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'market_products');
  }
}

/** Fetch the protected download file link (unlocked strictly after purchase or for admins). */
export async function fetchProductDownloadFile(productId: string): Promise<MarketProductFileDoc | null> {
  try {
    const snap = await getDoc(doc(db, 'market_product_files', productId));
    if (!snap.exists()) return null;
    return snap.data() as MarketProductFileDoc;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'market_product_files/' + productId);
  }
}

/** Admin: Create a digital product + its protected file link atomically. */
export async function createMarketProduct(params: {
  adminUid: string;
  input: MarketProductInput;
}): Promise<string> {
  const errMsg = validateMarketProductInput(params.input);
  if (errMsg) throw new Error(errMsg);

  const productId = generateDocId('prd');
  const productRef = doc(db, 'market_products', productId);
  const fileRef = doc(db, 'market_product_files', productId);

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(productRef, {
      productId,
      name: params.input.name.trim(),
      description: params.input.description.trim(),
      category: params.input.category,
      coverKey: params.input.coverKey,
      coverImageUrl: params.input.coverImageUrl.trim(),
      releaseVersion: params.input.releaseVersion.trim(),
      hasVersionRange: params.input.hasVersionRange,
      versionFrom: params.input.hasVersionRange ? params.input.versionFrom.trim() : '',
      versionTo: params.input.hasVersionRange ? params.input.versionTo.trim() : '',
      ownerName: params.input.ownerName.trim(),
      ownerHandle: normalizeOwnerHandle(params.input.ownerHandle),
      priceCandy: Math.trunc(params.input.priceCandy),
      fileFormat: params.input.fileFormat.trim().slice(0, 32) || 'ZIP',
      fileSizeLabel: params.input.fileSizeLabel.trim().slice(0, 32) || 'Digital File',
      deliveryNote: params.input.deliveryNote.trim().slice(0, 240),
      active: params.input.active,
      featured: params.input.featured,
      salesCount: 0,
      createdByUid: params.adminUid,
      createdAt: now,
      updatedAt: now,
    });

    batch.set(fileRef, {
      productId,
      fileUrl: params.input.fileUrl.trim(),
      deliveryNote: params.input.deliveryNote.trim().slice(0, 240),
      updatedAt: now,
    });

    await batch.commit();
    return productId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'market_products/' + productId);
  }
}

/** Admin: Update product metadata and protected file link atomically. */
export async function updateMarketProduct(params: {
  productId: string;
  input: MarketProductInput;
}): Promise<void> {
  const errMsg = validateMarketProductInput(params.input);
  if (errMsg) throw new Error(errMsg);

  const productRef = doc(db, 'market_products', params.productId);
  const fileRef = doc(db, 'market_product_files', params.productId);

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.update(productRef, {
      name: params.input.name.trim(),
      description: params.input.description.trim(),
      category: params.input.category,
      coverKey: params.input.coverKey,
      coverImageUrl: params.input.coverImageUrl.trim(),
      releaseVersion: params.input.releaseVersion.trim(),
      hasVersionRange: params.input.hasVersionRange,
      versionFrom: params.input.hasVersionRange ? params.input.versionFrom.trim() : '',
      versionTo: params.input.hasVersionRange ? params.input.versionTo.trim() : '',
      ownerName: params.input.ownerName.trim(),
      ownerHandle: normalizeOwnerHandle(params.input.ownerHandle),
      priceCandy: Math.trunc(params.input.priceCandy),
      fileFormat: params.input.fileFormat.trim().slice(0, 32) || 'ZIP',
      fileSizeLabel: params.input.fileSizeLabel.trim().slice(0, 32) || 'Digital File',
      deliveryNote: params.input.deliveryNote.trim().slice(0, 240),
      active: params.input.active,
      featured: params.input.featured,
      updatedAt: now,
    });

    batch.set(fileRef, {
      productId: params.productId,
      fileUrl: params.input.fileUrl.trim(),
      deliveryNote: params.input.deliveryNote.trim().slice(0, 240),
      updatedAt: now,
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'market_products/' + params.productId);
  }
}

/** Admin: Quickly toggle a product active/hidden in the storefront. */
export async function toggleMarketProductActive(productId: string, active: boolean): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'market_products', productId), {
      active,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'market_products/' + productId);
  }
}

/** Admin: Delete a product and its protected file link. */
export async function deleteMarketProduct(productId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'market_products', productId));
    batch.delete(doc(db, 'market_product_files', productId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'market_products/' + productId);
  }
}

/**
 * Exact Atomic Purchase Procedure:
 * Verifies balance, debits Candy, writes immutable order receipt, increments salesCount,
 * and unlocks the private download link from market_product_files.
 */
export async function purchaseMarketProduct(params: {
  buyerUid: string;
  buyerUsername: string;
  productId: string;
}): Promise<{ order: MarketOrderDoc; file: MarketProductFileDoc | null; newBalance: number }> {
  await ensureCandyWallet(params.buyerUid, params.buyerUsername);

  const orderId = `${params.buyerUid}_${params.productId}`;
  const productRef = doc(db, 'market_products', params.productId);
  const candyWalletRef = doc(db, 'candy_wallets', params.buyerUid);
  const orderRef = doc(db, 'market_orders', orderId);

  try {
    let newBalance = 0;

    await runTransaction(db, async (tx) => {
      const [prodSnap, walletSnap, existingOrderSnap] = await Promise.all([
        tx.get(productRef),
        tx.get(candyWalletRef),
        tx.get(orderRef),
      ]);

      if (existingOrderSnap.exists()) {
        throw new Error('You already own this product. Open Your Orders to download it.');
      }
      if (!prodSnap.exists()) {
        throw new Error('This product is no longer available.');
      }
      if (!walletSnap.exists()) {
        throw new Error('Candy wallet could not be loaded. Refresh and try again.');
      }

      const product = prodSnap.data() as MarketProductDoc;
      if (!product.active) {
        throw new Error('This product is currently hidden from the store.');
      }
      const candyWallet = walletSnap.data() as CandyWalletDoc;
      if (candyWallet.candyBalance < product.priceCandy) {
        throw new Error(
          `Not enough Candy. Price is ${product.priceCandy} Candy and you have ${candyWallet.candyBalance} Candy.`
        );
      }

      newBalance = candyWallet.candyBalance - product.priceCandy;
      const now = serverTimestamp();

      tx.update(candyWalletRef, {
        candyBalance: newBalance,
        totalSpent: candyWallet.totalSpent + product.priceCandy,
        lastOrderId: orderId,
        updatedAt: now,
      });

      tx.update(productRef, {
        salesCount: product.salesCount + 1,
        updatedAt: now,
      });

      tx.set(orderRef, {
        orderId,
        buyerUid: params.buyerUid,
        buyerUsername: params.buyerUsername,
        productId: product.productId,
        productName: product.name,
        category: product.category,
        coverKey: product.coverKey,
        coverImageUrl: product.coverImageUrl,
        releaseVersion: product.releaseVersion,
        hasVersionRange: product.hasVersionRange,
        versionFrom: product.versionFrom,
        versionTo: product.versionTo,
        ownerName: product.ownerName,
        ownerHandle: product.ownerHandle,
        priceCandy: product.priceCandy,
        fileFormat: product.fileFormat,
        fileSizeLabel: product.fileSizeLabel,
        createdAt: now,
      });
    });

    const [orderSnap, file] = await Promise.all([
      getDoc(orderRef),
      fetchProductDownloadFile(params.productId),
    ]);

    return {
      order: orderSnap.data() as MarketOrderDoc,
      file,
      newBalance,
    };
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('already own') ||
        err.message.includes('no longer available') ||
        err.message.includes('Not enough Candy') ||
        err.message.includes('hidden'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, 'market_orders/' + orderId);
  }
}

export async function fetchUserMarketOrders(uid: string): Promise<MarketOrderDoc[]> {
  try {
    const q = query(collection(db, 'market_orders'), where('buyerUid', '==', uid), limit(100));
    const snap = await getDocs(q);
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as MarketOrderDoc));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'market_orders');
  }
}

// ======================= ADMIN MARKET & CANDY =======================

export async function adminFetchMarketOrders(): Promise<MarketOrderDoc[]> {
  try {
    const snap = await getDocs(query(collection(db, 'market_orders'), orderBy('createdAt', 'desc'), limit(100)));
    return snap.docs.map((d) => d.data() as MarketOrderDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'market_orders');
  }
}

export async function adminFetchAllCandyCodes(): Promise<CandyCodeDoc[]> {
  try {
    const snap = await getDocs(query(collection(db, 'candy_codes'), orderBy('createdAt', 'desc'), limit(100)));
    return snap.docs.map((d) => d.data() as CandyCodeDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'candy_codes');
  }
}

export async function adminIssueCandyCode(params: {
  adminUid: string;
  adminUsername: string;
  candyAmount: number;
  count: number;
  note: string;
}): Promise<string[]> {
  const safeAmount = Math.max(1, Math.min(1_000_000, Math.trunc(params.candyAmount)));
  const safeCount = Math.max(1, Math.min(10, Math.trunc(params.count)));
  const cleanNote = params.note.trim().slice(0, 120) || 'Admin Candy voucher';
  const generated: string[] = [];

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    for (let i = 0; i < safeCount; i++) {
      let code = generateCandyCode();
      while (generated.includes(code)) {
        code = generateCandyCode();
      }
      generated.push(code);

      batch.set(doc(db, 'candy_codes', code), {
        code,
        candyAmount: safeAmount,
        costUnits: 0,
        source: 'admin_issue',
        note: cleanNote,
        status: 'active',
        createdByUid: params.adminUid,
        createdByUsername: params.adminUsername,
        sourceTxId: '',
        redeemedByUid: '',
        redeemedByUsername: '',
        createdAt: now,
        updatedAt: now,
      });
    }

    await batch.commit();
    return generated;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'candy_codes');
  }
}

export async function adminRevokeCandyCode(code: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'candy_codes', code), {
      status: 'revoked',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'candy_codes/' + code);
  }
}

export { CANDY_PER_PACK, HHX_UNITS_PER_CANDY_PACK };
