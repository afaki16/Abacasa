import { formatMoney } from '@/lib/format/money';
import { formatDisplayDate } from '@/lib/format/period';

import type { VoiceParseResult } from '../types';
import {
  bestTranscript,
  buildVoiceRequest,
  canSubmitVoiceText,
  nextMissingField,
  resolvedVoiceDraft,
  speechLang,
  VOICE_TEXT_MAX,
  voiceSummary,
} from '../voice';

const parse = (over: Partial<VoiceParseResult> = {}): VoiceParseResult => ({
  text: '26 kasım 2026 1500 tl benzin',
  date: '2026-11-26',
  dateSpoken: true,
  amount: 1500,
  categoryId: 11,
  categoryName: 'Benzin',
  paymentMethodId: 22,
  paymentMethodName: 'Black Maximum',
  description: null,
  missing: [],
  ...over,
});

describe('speechLang', () => {
  it('uygulama dilini izler', () => {
    expect(speechLang('tr')).toBe('tr-TR');
    expect(speechLang('en')).toBe('en-US');
  });
});

describe('nextMissingField', () => {
  it('eksik yoksa null', () => {
    expect(nextMissingField(parse(), {})).toBeNull();
  });

  it('tutar → kategori → ödeme aracı sırasıyla sorar, cevaplananı atlar', () => {
    const p = parse({
      amount: null,
      categoryId: null,
      paymentMethodId: null,
      missing: ['amount', 'category', 'paymentMethod'],
    });
    expect(nextMissingField(p, {})).toBe('amount');
    expect(nextMissingField(p, { amount: 250 })).toBe('category');
    expect(nextMissingField(p, { amount: 250, category: { id: 1, name: 'Market' } })).toBe(
      'paymentMethod',
    );
    expect(
      nextMissingField(p, {
        amount: 250,
        category: { id: 1, name: 'Market' },
        paymentMethod: { id: 2, name: 'Nakit' },
      }),
    ).toBeNull();
  });

  it('sıfır tutar cevap sayılmaz', () => {
    const p = parse({ amount: null, missing: ['amount'] });
    expect(nextMissingField(p, { amount: 0 })).toBe('amount');
  });

  it('sunucunun sırası ne olursa olsun sabit sırayla sorar', () => {
    const p = parse({
      categoryId: null,
      paymentMethodId: null,
      missing: ['paymentMethod', 'category'],
    });
    expect(nextMissingField(p, {})).toBe('category');
  });
});

describe('buildVoiceRequest', () => {
  it('eksik yoksa çözümden kayıt kurar (otomatik kayıt)', () => {
    expect(buildVoiceRequest(parse({ description: ' Migros ' }), {})).toEqual({
      date: '2026-11-26',
      amount: 1500,
      description: 'Migros',
      categoryId: 11,
      paymentMethodId: 22,
      ownerPersonId: null,
      propertyId: null,
    });
  });

  it('eksik cevaplanmadıysa null', () => {
    expect(
      buildVoiceRequest(parse({ paymentMethodId: null, missing: ['paymentMethod'] }), {}),
    ).toBeNull();
  });

  it('cevaplar çözümün üstüne yazılır', () => {
    const p = parse({ amount: null, paymentMethodId: null, missing: ['amount', 'paymentMethod'] });
    const request = buildVoiceRequest(p, {
      amount: 845.5,
      paymentMethod: { id: 7, name: 'Nakit' },
    });
    expect(request).toMatchObject({
      amount: 845.5,
      paymentMethodId: 7,
      categoryId: 11,
      description: null,
    });
  });
});

describe('resolvedVoiceDraft', () => {
  it('ekranda gösterilecek değerler: cevap varsa o, yoksa çözüm', () => {
    const p = parse({ categoryId: null, categoryName: null, missing: ['category'] });
    expect(resolvedVoiceDraft(p, {}).categoryName).toBeNull();
    expect(resolvedVoiceDraft(p, { category: { id: 3, name: 'Yemek' } }).categoryName).toBe(
      'Yemek',
    );
  });
});

describe('voiceSummary', () => {
  it('tutar · kategori · tarih · ödeme aracı', () => {
    const text = voiceSummary(
      {
        amount: 1500,
        categoryName: 'Benzin',
        date: '2026-11-26',
        paymentMethodName: 'Black Maximum',
      },
      formatMoney,
      formatDisplayDate,
    );
    expect(text).toBe('₺1.500,00 · Benzin · 26.11.2026 · Black Maximum');
  });
});

describe('bestTranscript / canSubmitVoiceText', () => {
  it('ilk adayı alır, boşlukları sadeleştirir', () => {
    expect(bestTranscript([{ transcript: '  dün   markete 100 lira ' }, { transcript: 'x' }])).toBe(
      'dün markete 100 lira',
    );
    expect(bestTranscript([])).toBe('');
    expect(bestTranscript(undefined)).toBe('');
  });

  it('boş ya da sınırı aşan metin gönderilmez', () => {
    expect(canSubmitVoiceText('   ')).toBe(false);
    expect(canSubmitVoiceText('market 100')).toBe(true);
    expect(canSubmitVoiceText('a'.repeat(VOICE_TEXT_MAX))).toBe(true);
    expect(canSubmitVoiceText('a'.repeat(VOICE_TEXT_MAX + 1))).toBe(false);
  });
});
