import type { Timestamp } from 'firebase/firestore';

export const MARKET_CATEGORIES = [
  'All',
  'Scripts',
  'Android Apps',
  'Templates',
  'Bots & APIs',
  'UI Kits',
  'Tools',
  'Databases',
  'Assets',
] as const;

export type MarketCategory = (typeof MARKET_CATEGORIES)[number];
export type MarketProductCategory = Exclude<MarketCategory, 'All'>;
export type MarketCoverKey = 'script' | 'apk' | 'template' | 'bot';
export type CandyCodeStatus = 'active' | 'redeemed' | 'revoked';
export type CandyCodeSource = 'hhx_exchange' | 'legal_exchange' | 'admin_issue';

export interface CandyWalletDoc {
  uid: string;
  username: string;
  candyBalance: number; // integer Candy tokens
  totalRedeemed: number;
  totalSpent: number;
  lastOrderId: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CandyCodeDoc {
  code: string; // CNDY-XXXX-XXXX-XXXX
  candyAmount: number;
  costUnits: number; // HHX minor units (125600 per 60 Candy; 0 for admin_issue)
  source: CandyCodeSource;
  note: string;
  status: CandyCodeStatus;
  createdByUid: string;
  createdByUsername: string;
  sourceTxId: string;
  redeemedByUid: string;
  redeemedByUsername: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface MarketProductDoc {
  productId: string;
  name: string;
  description: string;
  category: MarketProductCategory;
  coverKey: MarketCoverKey;
  coverImageUrl: string;
  releaseVersion: string;
  hasVersionRange: boolean;
  versionFrom: string;
  versionTo: string;
  ownerName: string;
  ownerHandle: string; // stored without leading @
  priceCandy: number;
  fileFormat: string;
  fileSizeLabel: string;
  deliveryNote: string;
  active: boolean;
  featured: boolean;
  salesCount: number;
  createdByUid: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface MarketProductFileDoc {
  productId: string;
  fileUrl: string;
  deliveryNote: string;
  updatedAt: Timestamp;
}

export interface MarketOrderDoc {
  orderId: string; // ${buyerUid}_${productId}
  buyerUid: string;
  buyerUsername: string;
  productId: string;
  productName: string;
  category: MarketProductCategory;
  coverKey: MarketCoverKey;
  coverImageUrl: string;
  releaseVersion: string;
  hasVersionRange: boolean;
  versionFrom: string;
  versionTo: string;
  ownerName: string;
  ownerHandle: string;
  priceCandy: number;
  fileFormat: string;
  fileSizeLabel: string;
  createdAt: Timestamp;
}

export type MarketView = 'home' | 'product' | 'orders' | 'admin';

export interface MarketProductInput {
  name: string;
  description: string;
  category: MarketProductCategory;
  coverKey: MarketCoverKey;
  coverImageUrl: string;
  releaseVersion: string;
  hasVersionRange: boolean;
  versionFrom: string;
  versionTo: string;
  ownerName: string;
  ownerHandle: string;
  priceCandy: number;
  fileFormat: string;
  fileSizeLabel: string;
  deliveryNote: string;
  fileUrl: string;
  active: boolean;
  featured: boolean;
}
