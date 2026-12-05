// Sesli harcama: ekranın saf kararları (testli). Çözümleme sunucuda (POST /api/Expenses/voice-parse);
// burada yalnızca eksik alanların sırası, kullanıcının verdiği cevaplarla isteğin kurulması ve sonuç metni var.

import type { AppLocale } from '@/stores/preferencesStore';

import type { CreateExpenseRequest, Expense, VoiceMissingField, VoiceParseResult } from './types';

/** Konuşma tanıyıcının dili uygulama dilini izler. */
export function speechLang(locale: AppLocale): 'tr-TR' | 'en-US' {
  return locale === 'en' ? 'en-US' : 'tr-TR';
}

/** Ekranda sorulup cevaplanan eksik alanlar. */
export interface VoiceAnswers {
  amount?: number;
  category?: { id: number; name: string };
  paymentMethod?: { id: number; name: string };
}

const ORDER: readonly VoiceMissingField[] = ['amount', 'category', 'paymentMethod'];

function isAnswered(field: VoiceMissingField, answers: VoiceAnswers): boolean {
  if (field === 'amount') return answers.amount !== undefined && answers.amount > 0;
  return answers[field] !== undefined;
}

/** Sıradaki sorulacak alan (tutar → kategori → ödeme aracı); hepsi tamamsa null. */
export function nextMissingField(
  parse: VoiceParseResult,
  answers: VoiceAnswers,
): VoiceMissingField | null {
  return (
    ORDER.find((field) => parse.missing.includes(field) && !isAnswered(field, answers)) ?? null
  );
}

/** Çözüm + cevaplar → tam kayıt (eksik varsa null). Tarih her zaman sunucudan gelir. */
export function buildVoiceRequest(
  parse: VoiceParseResult,
  answers: VoiceAnswers,
): CreateExpenseRequest | null {
  if (nextMissingField(parse, answers) !== null) return null;
  const amount = answers.amount ?? parse.amount;
  const categoryId = answers.category?.id ?? parse.categoryId;
  const paymentMethodId = answers.paymentMethod?.id ?? parse.paymentMethodId;
  if (!amount || amount <= 0 || !categoryId || !paymentMethodId) return null;
  return {
    date: parse.date,
    amount,
    description: parse.description?.trim() || null,
    categoryId,
    paymentMethodId,
    ownerPersonId: null,
    propertyId: null,
  };
}

/** Cümleden anlaşılan alanlar (ekranda "anladığım" satırları); cevaplar çözümün üstüne yazılır. */
export function resolvedVoiceDraft(parse: VoiceParseResult, answers: VoiceAnswers) {
  return {
    date: parse.date,
    amount: answers.amount ?? parse.amount,
    categoryName: answers.category?.name ?? parse.categoryName,
    paymentMethodName: answers.paymentMethod?.name ?? parse.paymentMethodName,
    description: parse.description,
  };
}

/** Sonuç kartı özeti: "₺1.500,00 · Benzin · 26.11.2026 · Black Maximum". */
export function voiceSummary(
  expense: Pick<Expense, 'amount' | 'categoryName' | 'date' | 'paymentMethodName'>,
  formatMoney: (amount: number) => string,
  formatDate: (iso: string) => string,
): string {
  return [
    formatMoney(expense.amount),
    expense.categoryName,
    formatDate(expense.date),
    expense.paymentMethodName,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Konuşma tanıyıcı sonucu: en iyi aday, boşluklar sadeleşmiş. */
export function bestTranscript(results: readonly { transcript: string }[] | undefined): string {
  return (results?.[0]?.transcript ?? '').replace(/\s+/g, ' ').trim();
}

/** Sunucunun kabul ettiği en uzun cümle (backend doğrulamasıyla aynı). */
export const VOICE_TEXT_MAX = 300;

/** Gönderilebilir metin: boş değil, sınırı aşmıyor. */
export function canSubmitVoiceText(text: string): boolean {
  const trimmed = text.trim();
  return trimmed.length > 0 && trimmed.length <= VOICE_TEXT_MAX;
}
