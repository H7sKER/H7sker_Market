import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CANDY_PER_PACK,
  computeCandyPackQuote,
  formatCandyCodeInput,
  formatVersionSummary,
  generateCandyCode,
  HHX_UNITS_PER_CANDY_PACK,
  isValidCandyCode,
  normalizeOwnerHandle,
  validateMarketProductInput,
} from './candyLogic.ts';

test('exact Candy pack conversion ratio matches 1256 HHX = 60 Candy', () => {
  assert.equal(HHX_UNITS_PER_CANDY_PACK, 125_600);
  assert.equal(CANDY_PER_PACK, 60);

  const onePack = computeCandyPackQuote(1, 'USD');
  assert.equal(onePack.hhxUnits, 125_600);
  assert.equal(onePack.candyAmount, 60);
  assert.equal(onePack.hhxFormatted, '1,256.00');
  // 1256 HHX * $0.78 = $979.68 -> 97968 cents
  assert.equal(onePack.legalMinor, 97_968);

  const threePacks = computeCandyPackQuote(3, 'USD');
  assert.equal(threePacks.hhxUnits, 376_800);
  assert.equal(threePacks.candyAmount, 180);
});

test('Candy redeem code generation and smart paste extraction work reliably', () => {
  const code = generateCandyCode();
  assert.ok(isValidCandyCode(code), `Generated code should be valid: ${code}`);
  assert.match(code, /^CNDY-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

  const pasted = `Here is your Candy voucher: ${code.toLowerCase().replace(/-/g, ' ')}! Enjoy.`;
  assert.equal(formatCandyCodeInput(pasted), code);
  assert.equal(isValidCandyCode(pasted), true);
  assert.equal(isValidCandyCode('H7SK-ABCD-EFGH-JKLM'), false);
});

test('validateMarketProductInput enforces version range toggle and URL rules', () => {
  const base = {
    name: 'Automation Kit',
    description: 'Complete automation script suite with docs and setup helper.',
    category: 'Scripts' as const,
    coverKey: 'script' as const,
    coverImageUrl: '',
    releaseVersion: 'v2.4',
    hasVersionRange: true,
    versionFrom: 'v1.0',
    versionTo: 'v4.2',
    ownerName: 'H7sKER Labs',
    ownerHandle: '@h7sker',
    priceCandy: 60,
    fileFormat: 'ZIP',
    fileSizeLabel: '18 MB',
    deliveryNote: 'Unzip and run install.',
    fileUrl: 'https://example.com/kit-v2.zip',
    active: true,
    featured: true,
  };

  assert.equal(validateMarketProductInput(base), null);
  assert.equal(normalizeOwnerHandle('@h7sker!'), 'h7sker');
  assert.equal(formatVersionSummary(base), 'v2.4 · v1.0 – v4.2');

  assert.ok(validateMarketProductInput({ ...base, versionFrom: '' }));
  assert.ok(validateMarketProductInput({ ...base, fileUrl: 'javascript:alert(1)' }));
  assert.ok(validateMarketProductInput({ ...base, priceCandy: 0 }));
  assert.equal(validateMarketProductInput({ ...base, hasVersionRange: false, versionFrom: '', versionTo: '' }), null);
});
