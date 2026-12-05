import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';

import {
  AmountField,
  Button,
  Card,
  Chip,
  Icon,
  Text,
  TextField,
  type IconName,
} from '@/components/ui';
import { makeStyles, Radius, Spacing, useColors } from '@/constants/theme';
import { useHasPermission } from '@/features/auth/permissions';
import { useCategoryOptions } from '@/features/categories/hooks';
import { go, ROUTES } from '@/features/dashboard/links';
import { usePaymentMethodOptions } from '@/features/paymentMethods/hooks';
import { parseAmountInput } from '@/lib/format/amountInput';
import { formatMoney } from '@/lib/format/money';
import { formatDisplayDate } from '@/lib/format/period';
import { usePreferencesStore } from '@/stores/preferencesStore';
import { toast } from '@/stores/toastStore';

import { EXPENSE_PERMISSIONS } from '../constants';
import { useCreateExpense, useDeleteExpense, useExpense, useVoiceParse } from '../hooks';
import { categoryIcon, paymentMethodIcon } from '../icons';
import type { CreateExpenseRequest, Expense, VoiceParseResult } from '../types';
import {
  bestTranscript,
  buildVoiceRequest,
  canSubmitVoiceText,
  nextMissingField,
  resolvedVoiceDraft,
  speechLang,
  VOICE_TEXT_MAX,
  voiceSummary,
  type VoiceAnswers,
} from '../voice';

/**
 * Sesli harcama (Expenses.Create). Ekran açılınca dinler, ara metni canlı gösterir, susunca cümleyi sunucuya
 * çözümletir (voice-parse). Eksik yoksa hemen kaydeder; varsa tutar alanı / kategori ve ödeme aracı çipleriyle
 * sorar. Sonuç kartında Düzenle (Expenses.Update), Geri al (Expenses.Delete) ve yeni sesli kayıt.
 * Mikrofon/konuşma izni yoksa ya da tanıyıcı yoksa klavyeyle yazılır.
 */
export function VoiceExpense() {
  const { t } = useTranslation();
  const styles = useStyles();
  const colors = useColors();
  const locale = usePreferencesStore((s) => s.locale);
  const canUpdate = useHasPermission(EXPENSE_PERMISSIONS.UPDATE);
  const canDelete = useHasPermission(EXPENSE_PERMISSIONS.DELETE);

  const categories = useCategoryOptions();
  const paymentMethods = usePaymentMethodOptions();
  const activeMethods = (paymentMethods.data ?? []).filter((m) => m.isActive);

  const parseMutation = useVoiceParse();
  const create = useCreateExpense();
  const remove = useDeleteExpense();

  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [parse, setParse] = useState<VoiceParseResult | null>(null);
  const [answers, setAnswers] = useState<VoiceAnswers>({});
  const [amountInput, setAmountInput] = useState('');
  const [saved, setSaved] = useState<Expense | null>(null);

  // Olay dinleyicileri en güncel metni okusun; "end" sonrası yalnızca bir kez gönderilsin.
  const transcriptRef = useRef('');
  const submittedRef = useRef(false);
  // Klavyeye geçilince tanıyıcının "end" olayı cümleyi kendiliğinden göndermesin.
  const autoSubmitRef = useRef(true);

  // Düzenle ekranından dönünce kart güncel kaydı göstersin.
  const savedQuery = useExpense(saved?.id ?? Number.NaN);
  const shown = saved ? (savedQuery.data ?? saved) : null;

  const save = (request: CreateExpenseRequest) => {
    create.mutate(request, { onSuccess: (expense) => setSaved(expense) });
  };

  const submit = (text: string) => {
    const trimmed = text.trim();
    if (!canSubmitVoiceText(trimmed) || submittedRef.current) return;
    submittedRef.current = true;
    setNotice(null);
    parseMutation.mutate(trimmed, {
      onSuccess: (result) => {
        setParse(result);
        setAnswers({});
        setAmountInput('');
        const request = buildVoiceRequest(result, {});
        if (request) save(request);
      },
      onError: () => {
        // Metin düzeltilip yeniden gönderilebilsin.
        submittedRef.current = false;
        setTyped(trimmed);
        setTyping(true);
      },
    });
  };

  const fallBackToTyping = (message: string) => {
    setNotice(message);
    setTyping(true);
  };

  /** İzin + tanıyıcıyı başlatır. State yalnızca izin sonucunda değişir (açılış effect'inden de çağrılır). */
  const beginRecognition = () =>
    ExpoSpeechRecognitionModule.requestPermissionsAsync()
      .then((permission) => {
        if (!permission.granted) return fallBackToTyping(t('expenses.voice.permissionDenied'));
        if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
          return fallBackToTyping(t('expenses.voice.unavailable'));
        }
        ExpoSpeechRecognitionModule.start({
          lang: speechLang(locale),
          interimResults: true,
          continuous: false,
          // Tanıyıcı hanenin kendi adlarını daha iyi duysun.
          contextualStrings: [
            ...(categories.data ?? []).map((c) => c.name),
            ...activeMethods.map((m) => m.name),
          ].slice(0, 100),
        });
      })
      .catch(() => fallBackToTyping(t('expenses.voice.unavailable')));

  const startListening = () => {
    setNotice(null);
    setTranscript('');
    transcriptRef.current = '';
    submittedRef.current = false;
    autoSubmitRef.current = true;
    void beginRecognition();
  };

  const stopListening = () => {
    try {
      ExpoSpeechRecognitionModule.stop();
    } catch {
      // Tanıyıcı zaten durmuş.
    }
  };

  useSpeechRecognitionEvent('start', () => setListening(true));
  useSpeechRecognitionEvent('result', (event) => {
    const text = bestTranscript(event.results);
    transcriptRef.current = text;
    setTranscript(text);
  });
  useSpeechRecognitionEvent('end', () => {
    setListening(false);
    if (autoSubmitRef.current && canSubmitVoiceText(transcriptRef.current))
      submit(transcriptRef.current);
  });
  useSpeechRecognitionEvent('error', (event) => {
    setListening(false);
    switch (event.error) {
      case 'aborted':
        return;
      case 'no-speech':
      case 'speech-timeout':
        setNotice(t('expenses.voice.noSpeech'));
        return;
      case 'not-allowed':
        setNotice(t('expenses.voice.permissionDenied'));
        setTyping(true);
        return;
      case 'language-not-supported':
      case 'service-not-allowed':
        setNotice(t('expenses.voice.unavailable'));
        setTyping(true);
        return;
      default:
        setNotice(t('expenses.voice.speechError'));
    }
  });

  // Ekran açılınca dinlemeye başla; kapanınca tanıyıcıyı bırak.
  useEffect(() => {
    void beginRecognition();
    return () => {
      try {
        ExpoSpeechRecognitionModule.abort();
      } catch {
        // Tanıyıcı hiç başlamadı.
      }
    };
    // Yalnızca ilk açılışta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reset = () => {
    setParse(null);
    setAnswers({});
    setAmountInput('');
    setSaved(null);
    setTyped('');
    setTranscript('');
    setNotice(null);
    transcriptRef.current = '';
    submittedRef.current = false;
    parseMutation.reset();
    create.reset();
  };

  const newRecord = () => {
    reset();
    setTyping(false);
    startListening();
  };

  const answer = (next: VoiceAnswers) => {
    const merged = { ...answers, ...next };
    setAnswers(merged);
    if (parse) {
      const request = buildVoiceRequest(parse, merged);
      if (request) save(request);
    }
  };

  const undo = () => {
    if (!saved) return;
    remove.mutate(saved.id, {
      onSuccess: () => {
        toast.success(t('expenses.voice.undone'));
        reset();
      },
      onError: (error) => toast.error(error.message),
    });
  };

  // ── Sonuç ───────────────────────────────────────────────────────────────
  if (shown) {
    return (
      <View style={styles.container}>
        <Card>
          <View style={styles.resultHead}>
            <Icon name="check-circle" size={28} color={colors.success} />
            <Text variant="bodyStrong" style={styles.flex} accessibilityLiveRegion="polite">
              {t('expenses.voice.added', {
                summary: voiceSummary(shown, formatMoney, formatDisplayDate),
              })}
            </Text>
          </View>
          {shown.description ? (
            <Text muted style={styles.resultDescription}>
              {shown.description}
            </Text>
          ) : null}
        </Card>
        <View style={styles.actions}>
          {canUpdate ? (
            <Button
              title={t('common.edit')}
              icon="edit"
              variant="secondary"
              style={styles.flex}
              onPress={() => go(ROUTES.editExpense(shown.id))}
            />
          ) : null}
          {canDelete ? (
            <Button
              title={t('expenses.voice.undo')}
              icon="undo"
              variant="secondary"
              style={styles.flex}
              loading={remove.isPending}
              onPress={undo}
            />
          ) : null}
        </View>
        <Button title={t('expenses.voice.newRecord')} icon="mic" onPress={newRecord} />
      </View>
    );
  }

  // ── Eksikleri sor ──────────────────────────────────────────────────────
  if (parse) {
    const draft = resolvedVoiceDraft(parse, answers);
    const field = nextMissingField(parse, answers);
    const rows: [string, string | null][] = [
      [t('expenses.voice.fields.date'), formatDisplayDate(draft.date)],
      [t('expenses.voice.fields.amount'), draft.amount ? formatMoney(draft.amount) : null],
      [t('expenses.voice.fields.category'), draft.categoryName],
      [t('expenses.voice.fields.paymentMethod'), draft.paymentMethodName],
      [t('expenses.voice.fields.description'), draft.description],
    ];
    const enteredAmount = parseAmountInput(amountInput) ?? 0;

    return (
      <View style={styles.container}>
        <Card title={t('expenses.voice.understood')} description={`“${parse.text}”`}>
          {rows.map(([label, value]) => (
            <View key={label} style={styles.row}>
              <Text variant="label" muted>
                {label}
              </Text>
              <Text
                variant="bodyStrong"
                color={value ? colors.text : colors.textDisabled}
                style={styles.rowValue}
              >
                {value || '—'}
              </Text>
            </View>
          ))}
        </Card>

        {create.isPending ? (
          <View style={styles.busy}>
            <ActivityIndicator color={colors.primary} />
            <Text muted>{t('expenses.voice.saving')}</Text>
          </View>
        ) : create.isError ? (
          <Card>
            <Text color={colors.danger}>{create.error.message}</Text>
            <Button
              title={t('common.retry')}
              icon="refresh"
              variant="secondary"
              onPress={() => {
                const request = buildVoiceRequest(parse, answers);
                if (request) save(request);
              }}
            />
          </Card>
        ) : field === 'amount' ? (
          <Card title={t('expenses.voice.ask.amount')}>
            <AmountField
              value={amountInput}
              onChangeValue={setAmountInput}
              currency="TRY"
              variant="inline"
              label={t('expenses.voice.fields.amount')}
              autoFocus
            />
            <Button
              title={t('expenses.voice.continue')}
              disabled={enteredAmount <= 0}
              onPress={() => answer({ amount: enteredAmount })}
            />
          </Card>
        ) : field === 'category' ? (
          <Card title={t('expenses.voice.ask.category')}>
            <OptionChips
              loading={categories.isPending}
              options={(categories.data ?? []).map((c) => ({
                id: c.id,
                name: c.name,
                icon: categoryIcon(c.name, c.icon),
              }))}
              onPick={(option) => answer({ category: option })}
            />
          </Card>
        ) : field === 'paymentMethod' ? (
          <Card title={t('expenses.voice.ask.paymentMethod')}>
            <OptionChips
              loading={paymentMethods.isPending}
              options={activeMethods.map((m) => ({
                id: m.id,
                name: m.name,
                icon: paymentMethodIcon(m.type),
              }))}
              onPick={(option) => answer({ paymentMethod: option })}
            />
          </Card>
        ) : null}

        <Button
          title={t('expenses.voice.startOver')}
          variant="ghost"
          icon="mic"
          onPress={newRecord}
        />
      </View>
    );
  }

  // ── Dinle / yaz ────────────────────────────────────────────────────────
  const parsing = parseMutation.isPending;
  return (
    <View style={styles.container}>
      <View style={styles.micArea}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            listening ? t('expenses.voice.stop') : t('expenses.voice.listenAgain')
          }
          accessibilityState={{ busy: listening, disabled: parsing }}
          disabled={parsing}
          onPress={() => (listening ? stopListening() : startListening())}
          style={({ pressed }) => [
            styles.mic,
            { backgroundColor: listening ? colors.primary : colors.primarySoft },
            pressed && styles.pressed,
          ]}
        >
          <Icon
            name={listening ? 'mic' : 'mic-none'}
            size={44}
            color={listening ? colors.onPrimary : colors.primary}
          />
        </Pressable>
        <Text variant="label" muted>
          {parsing
            ? t('expenses.voice.parsing')
            : listening
              ? t('expenses.voice.listening')
              : t('expenses.voice.tapToSpeak')}
        </Text>
      </View>

      <Text variant="h2" style={styles.transcript} accessibilityLiveRegion="polite">
        {transcript || (listening ? '…' : '')}
      </Text>
      {!transcript && !listening ? (
        <Text muted style={styles.center}>
          {t('expenses.voice.hint')}
        </Text>
      ) : null}

      {parsing ? <ActivityIndicator color={colors.primary} /> : null}
      {notice ? <Text style={styles.center}>{notice}</Text> : null}
      {parseMutation.isError ? (
        <Text color={colors.danger} style={styles.center}>
          {parseMutation.error.message}
        </Text>
      ) : null}

      {typing ? (
        <Card>
          <TextField
            label={t('expenses.voice.textLabel')}
            placeholder={t('expenses.voice.textPlaceholder')}
            value={typed}
            onChangeText={setTyped}
            maxLength={VOICE_TEXT_MAX}
            multiline
            autoFocus
            returnKeyType="send"
            submitBehavior="submit"
            onSubmitEditing={() => submit(typed)}
          />
          <Button
            title={t('expenses.voice.send')}
            icon="send"
            disabled={!canSubmitVoiceText(typed) || parsing}
            loading={parsing}
            onPress={() => submit(typed)}
          />
        </Card>
      ) : (
        <Button
          title={t('expenses.voice.typeInstead')}
          icon="keyboard"
          variant="ghost"
          disabled={parsing}
          onPress={() => {
            autoSubmitRef.current = false;
            stopListening();
            setTyped(transcript);
            setTyping(true);
          }}
        />
      )}
    </View>
  );
}

interface ChipOption {
  id: number;
  name: string;
  icon: IconName;
}

function OptionChips({
  options,
  loading,
  onPick,
}: {
  options: ChipOption[];
  loading: boolean;
  onPick: (option: { id: number; name: string }) => void;
}) {
  const { t } = useTranslation();
  const styles = useStyles();
  const colors = useColors();
  if (loading) return <ActivityIndicator color={colors.primary} />;
  if (options.length === 0) return <Text muted>{t('expenses.voice.noOptions')}</Text>;
  return (
    <View style={styles.chips}>
      {options.map((option) => (
        <Chip
          key={option.id}
          label={option.name}
          icon={option.icon}
          onPress={() => onPick({ id: option.id, name: option.name })}
        />
      ))}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  container: { gap: Spacing.lg },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.8 },
  micArea: { alignItems: 'center', gap: Spacing.sm, paddingTop: Spacing.xl },
  mic: {
    width: 112,
    height: 112,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  transcript: { textAlign: 'center', minHeight: 52, color: c.text },
  resultHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  resultDescription: { marginTop: Spacing.sm },
  actions: { flexDirection: 'row', gap: Spacing.md },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: 6,
  },
  rowValue: { flexShrink: 1, textAlign: 'right' },
  busy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
}));
