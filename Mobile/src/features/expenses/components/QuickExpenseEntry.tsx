import { router, type Href } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Pressable, ScrollView, TextInput, View } from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';

import {
  Button,
  Chip,
  DatePickerSheet,
  FormError,
  Icon,
  Screen,
  SelectSheet,
  Text,
  type IconName,
  type SelectOption,
} from '@/components/ui';
import { FontFamily, makeStyles, Radius, Spacing, Typography, useColorSchemeName, useColors } from '@/constants/theme';
import { useHasPermission } from '@/features/auth/permissions';
import { translateMessage } from '@/features/auth/validation';
import { useCategoryOptions } from '@/features/categories/hooks';
import { useModule } from '@/features/household/modules';
import { usePaymentMethodOptions } from '@/features/paymentMethods/hooks';
import { usePersonOptions } from '@/features/people/hooks';
import { PROPERTY_PERMISSIONS, propertyTypeIcon } from '@/features/properties/constants';
import { usePropertyOptions } from '@/features/properties/hooks';
import { showPropertyPicker } from '@/features/properties/reminders';
import { isApiError } from '@/lib/api';
import { enumLabel } from '@/lib/domain/enums';
import { formatMoney } from '@/lib/format/money';
import { formatDisplayDate, todayIso } from '@/lib/format/period';

import { DESCRIPTION_MAX, mapServerErrors } from '../form';
import { useCreateExpense, useExpenseEntryHints } from '../hooks';
import { categoryIcon, paymentMethodIcon } from '../icons';
import {
  applyHint,
  findCategoryHint,
  findExactDescription,
  foldTr,
  parseTurkishAmount,
  QUICK_AMOUNT_MAX_LENGTH,
  quickToFormParams,
  shiftIsoDate,
  suggestEntries,
  type HintContext,
  type QuickSelection,
  type QuickSuggestion,
} from '../quickEntry';
import { SelectField } from './SelectField';

/** Kişi seçicide "hane" seçeneği (ownerPersonId = null). */
const HOUSEHOLD = 0;
/** Mülk seçicide "mülk yok" seçeneği (propertyId = null). */
const NO_PROPERTY = 0;
/** Klavyeye yapışık "İleri / Kaydet" çubuğunun yüksekliği. */
const BAR_HEIGHT = 56;
/** Odaklı açıklama alanının altında öneri çipleri ve çubuk görünür kalsın. */
const KEYBOARD_OFFSET = BAR_HEIGHT + 40 + Spacing.xl;

const EMPTY_SELECTION: QuickSelection = { categoryId: null, paymentMethodId: null, ownerPersonId: null, propertyId: null };

type SheetName = 'date' | 'category' | 'paymentMethod' | 'person' | 'property';
type FieldName = 'amount' | 'categoryId' | 'paymentMethodId' | 'description';
type Errors = Partial<Record<FieldName, string>>;

interface AddedItem {
  id: number;
  label: string;
  amount: number;
}

/**
 * Hızlı giriş (Expenses.Create): Excel'deki gibi tarih · tutar · açıklama sırasıyla art arda harcama girilir.
 * Açıklama yazdıkça son 1 yılın açıklamaları ve kategori adları önerilir; seçilen öneri kategori, ödeme aracı,
 * kişi (ve mülk) alanlarını doldurur. Kaydedince ekran kapanmaz: tarih, ödeme aracı ve kişi kalır, odak tutara döner.
 * Klavye akışı Tutar → Açıklama → Kaydet; iOS'un sayısal klavyesinde Enter olmadığından klavyeye yapışık bir çubuk
 * ("İleri" / "Kaydet") iki platformda da kullanılır.
 */
export function QuickExpenseEntry() {
  const { t } = useTranslation();
  const styles = useStyles();
  const colors = useColors();
  const scheme = useColorSchemeName();
  const today = todayIso();
  const yesterday = shiftIsoDate(today, -1);

  const categories = useCategoryOptions();
  const paymentMethods = usePaymentMethodOptions();
  const people = usePersonOptions();
  const hints = useExpenseEntryHints();
  const propertiesOn = useModule('properties');
  const canReadProperties = useHasPermission(PROPERTY_PERMISSIONS.READ) && propertiesOn;
  const properties = usePropertyOptions(canReadProperties);
  const create = useCreateExpense();

  const [date, setDate] = useState(today);
  const [amountText, setAmountText] = useState('');
  const [description, setDescription] = useState('');
  const [selection, setSelection] = useState<QuickSelection>(EMPTY_SELECTION);
  /** Kullanıcı ödeme aracını elle seçtiyse kategori ipucu onu değiştirmez. */
  const [methodTouched, setMethodTouched] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string[]>([]);
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const [focused, setFocused] = useState<'amount' | 'description' | null>(null);
  const [suggestionsHidden, setSuggestionsHidden] = useState(false);
  const [added, setAdded] = useState<AddedItem[]>([]);
  const [saving, setSaving] = useState(false);

  const amountRef = useRef<ComponentRef<typeof TextInput>>(null);
  const descriptionRef = useRef<ComponentRef<typeof TextInput>>(null);
  // Çift gönderimi state güncellenmeden önce de engeller.
  const savingRef = useRef(false);
  // Birebir eşleşen açıklamanın ipucu her harfte yeniden uygulanmasın.
  const exactRef = useRef<string | null>(null);

  const activeMethods = useMemo(() => (paymentMethods.data ?? []).filter((m) => m.isActive), [paymentMethods.data]);
  const activeProperties = useMemo(() => (properties.data ?? []).filter((p) => p.isActive), [properties.data]);
  const showProperty = showPropertyPicker(canReadProperties, activeProperties.length, null);

  const hintContext = (applyDetails: boolean): HintContext => ({
    activePaymentMethodIds: activeMethods.map((m) => m.id),
    personIds: (people.data ?? []).map((p) => p.id),
    propertyIds: showProperty ? activeProperties.map((p) => p.id) : null,
    applyDetails,
  });

  const suggestions = useMemo(
    () => suggestEntries(description, hints.data, categories.data ?? []),
    [description, hints.data, categories.data],
  );
  const showSuggestions =
    !suggestionsHidden && suggestions.length > 0 && (focused === 'description' || description.trim() !== '');

  // Seçenekler
  const categoryOptions: SelectOption<number>[] = (categories.data ?? []).map((c) => ({
    value: c.id,
    label: c.name,
    icon: categoryIcon(c.name, c.icon),
  }));
  const paymentMethodOptions: SelectOption<number>[] = activeMethods.map((m) => ({
    value: m.id,
    label: m.name,
    description: [enumLabel('paymentMethodType', m.type), m.bank, m.ownerPersonName].filter(Boolean).join(' · '),
    icon: paymentMethodIcon(m.type),
  }));
  const personOptions: SelectOption<number>[] = [
    { value: HOUSEHOLD, label: t('expenses.form.household'), icon: 'home' },
    ...(people.data ?? []).map((p) => ({
      value: p.id,
      label: p.name,
      description: p.relation ?? undefined,
      icon: 'person' as IconName,
    })),
  ];
  const propertyOptions: SelectOption<number>[] = [
    { value: NO_PROPERTY, label: t('properties.picker.none'), icon: 'block' },
    ...activeProperties.map((p) => ({
      value: p.id,
      label: p.name,
      description: enumLabel('propertyType', p.type),
      icon: propertyTypeIcon(p.type),
    })),
  ];

  const categoryName = (id: number | null) => (id === null ? null : (categories.data?.find((c) => c.id === id)?.name ?? null));
  const methodLabel = activeMethods.find((m) => m.id === selection.paymentMethodId)?.name ?? null;
  const isMealCard = activeMethods.find((m) => m.id === selection.paymentMethodId)?.type === 'MealCard';
  const personLabel =
    selection.ownerPersonId === null
      ? t('expenses.form.household')
      : (people.data?.find((p) => p.id === selection.ownerPersonId)?.name ?? null);
  const propertyLabel =
    selection.propertyId === null ? null : (activeProperties.find((p) => p.id === selection.propertyId)?.name ?? null);
  const otherDate = date !== today && date !== yesterday;

  const clearErrors = (...names: FieldName[]) =>
    setErrors((prev) => {
      if (!names.some((n) => prev[n])) return prev;
      const next = { ...prev };
      names.forEach((n) => delete next[n]);
      return next;
    });

  const changeDescription = (text: string) => {
    setDescription(text);
    setSuggestionsHidden(false);
    clearErrors('description');
    // Bilinen bir açıklama birebir yazıldıysa ipucu uygulanır (elle seçilen ödeme aracı korunur).
    const exact = findExactDescription(text, hints.data);
    const key = exact ? foldTr(exact.description) : null;
    if (exact && key !== exactRef.current && categoryName(exact.categoryId) !== null) {
      setSelection((s) => applyHint(s, exact, hintContext(!methodTouched)));
      clearErrors('categoryId', 'paymentMethodId');
    }
    exactRef.current = key;
  };

  const pickSuggestion = (s: QuickSuggestion) => {
    if (s.kind === 'description') {
      setDescription(s.hint.description);
      exactRef.current = foldTr(s.hint.description);
      setSelection((cur) => applyHint(cur, s.hint, hintContext(true)));
    } else {
      // Kategori önerisi: açıklama boş kalır; kategorinin son kaydındaki ödeme aracı / kişi uygulanır.
      setDescription('');
      exactRef.current = null;
      const hint = findCategoryHint(hints.data, s.categoryId);
      setSelection((cur) => (hint ? applyHint(cur, hint, hintContext(true)) : { ...cur, categoryId: s.categoryId }));
    }
    setMethodTouched(false);
    setSuggestionsHidden(true);
    clearErrors('categoryId', 'paymentMethodId');
  };

  const pickCategory = (id: number) => {
    const hint = findCategoryHint(hints.data, id);
    setSelection((cur) =>
      hint ? applyHint(cur, hint, hintContext(!methodTouched)) : { ...cur, categoryId: id },
    );
    clearErrors('categoryId', 'paymentMethodId');
  };

  const save = async () => {
    if (savingRef.current) return;
    const amount = parseTurkishAmount(amountText);
    const next: Errors = {};
    if (amount === null && amountText.trim() !== '') next.amount = 'expenses.quick.amountInvalid';
    else if (amount === null || amount <= 0) next.amount = 'validation.positive';
    if (selection.categoryId === null) next.categoryId = 'expenses.validation.categoryRequired';
    if (selection.paymentMethodId === null) next.paymentMethodId = 'expenses.validation.paymentMethodRequired';
    setErrors(next);
    setFormError([]);
    if (Object.keys(next).length > 0) {
      if (next.amount) amountRef.current?.focus();
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const expense = await create.mutateAsync({
        date,
        amount: amount!,
        description: description.trim() || null,
        categoryId: selection.categoryId!,
        paymentMethodId: selection.paymentMethodId!,
        ownerPersonId: selection.ownerPersonId,
        propertyId: showProperty ? selection.propertyId : null,
      });
      const label = expense.description || expense.categoryName || categoryName(selection.categoryId) || '';
      setAdded((list) => [{ id: expense.id, label, amount: expense.amount }, ...list]);
      AccessibilityInfo.announceForAccessibility(
        t('expenses.quick.saved', { summary: `${label} · ${formatMoney(expense.amount)}` }),
      );
      // Tarih, ödeme aracı ve kişi kalır; tutar, açıklama, kategori (ve mülk) temizlenir.
      setAmountText('');
      setDescription('');
      setSelection((s) => ({ ...s, categoryId: null, propertyId: null }));
      setSuggestionsHidden(false);
      exactRef.current = null;
      amountRef.current?.focus();
    } catch (error) {
      if (isApiError(error)) {
        const { fields, rest } = mapServerErrors(error.fieldErrors);
        const fieldErrors: Errors = {};
        const unmapped: string[] = [...rest];
        fields.forEach((f) => {
          if (f.name === 'amount' || f.name === 'categoryId' || f.name === 'paymentMethodId' || f.name === 'description') {
            fieldErrors[f.name] = f.message;
          } else {
            unmapped.push(f.message);
          }
        });
        setErrors(fieldErrors);
        setFormError(unmapped.length > 0 ? unmapped : fields.length > 0 ? [] : [error.message]);
      } else {
        setFormError([t('common.error')]);
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const openDetailedForm = () => {
    const params = quickToFormParams({ date, amount: parseTurkishAmount(amountText), description, selection });
    router.replace({ pathname: '/expenses/new', params } as unknown as Href);
  };

  const addedTotal = added.reduce((sum, a) => sum + a.amount, 0);
  const amountError = translateMessage(errors.amount);
  const descriptionError = translateMessage(errors.description);

  return (
    <View style={styles.flex}>
      <Screen scroll edges={['bottom']} contentStyle={styles.content} keyboardOffset={KEYBOARD_OFFSET}>
        <FormError messages={formError} />

        {/* Tarih */}
        <View style={styles.chips}>
          <Chip label={t('expenses.quick.today')} selected={date === today} onPress={() => setDate(today)} />
          <Chip label={t('expenses.quick.yesterday')} selected={date === yesterday} onPress={() => setDate(yesterday)} />
          <Chip
            label={otherDate ? formatDisplayDate(date) : t('expenses.quick.pickDate')}
            icon="calendar-month"
            selected={otherDate}
            accessibilityLabel={
              otherDate ? t('expenses.quick.dateLabel', { date: formatDisplayDate(date) }) : t('expenses.quick.pickDate')
            }
            onPress={() => setSheet('date')}
          />
        </View>

        {/* Tutar */}
        <View style={styles.amountBlock}>
          <View
            style={[
              styles.amountRow,
              focused === 'amount' && styles.amountRowFocused,
              !!errors.amount && styles.amountRowError,
            ]}
          >
            <TextInput
              ref={amountRef}
              accessibilityLabel={t('expenses.form.amount')}
              accessibilityHint={amountError}
              value={amountText}
              onChangeText={(text) => {
                setAmountText(text);
                clearErrors('amount');
              }}
              keyboardType="decimal-pad"
              keyboardAppearance={scheme}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => descriptionRef.current?.focus()}
              autoFocus
              maxLength={QUICK_AMOUNT_MAX_LENGTH}
              placeholder={t('expenses.quick.amountPlaceholder')}
              placeholderTextColor={colors.placeholder}
              selectionColor={colors.primary}
              cursorColor={colors.primary}
              onFocus={() => setFocused('amount')}
              onBlur={() => setFocused((f) => (f === 'amount' ? null : f))}
              style={styles.amountInput}
            />
            <Text variant="amountLarge" color={amountText ? colors.text : colors.placeholder}>
              ₺
            </Text>
          </View>
          {amountError ? <ErrorLine message={amountError} /> : null}
        </View>

        {/* Açıklama + öneriler */}
        <View style={styles.field}>
          <Text variant="label" color={errors.description ? colors.danger : colors.textMuted}>
            {t('expenses.form.description')}
          </Text>
          <TextInput
            ref={descriptionRef}
            accessibilityLabel={t('expenses.form.description')}
            accessibilityHint={descriptionError}
            value={description}
            onChangeText={changeDescription}
            placeholder={t('expenses.quick.descriptionPlaceholder')}
            placeholderTextColor={colors.placeholder}
            selectionColor={colors.primary}
            cursorColor={colors.primary}
            keyboardAppearance={scheme}
            maxLength={DESCRIPTION_MAX}
            autoCorrect={false}
            returnKeyType="done"
            submitBehavior="submit"
            onSubmitEditing={() => void save()}
            onFocus={() => setFocused('description')}
            onBlur={() => setFocused((f) => (f === 'description' ? null : f))}
            style={[
              styles.input,
              focused === 'description' && styles.inputFocused,
              !!errors.description && styles.inputError,
            ]}
          />
          {descriptionError ? <ErrorLine message={descriptionError} /> : null}
          {showSuggestions ? (
            <ScrollView
              horizontal
              keyboardShouldPersistTaps="handled"
              showsHorizontalScrollIndicator={false}
              accessibilityLabel={t('expenses.quick.suggestions')}
              contentContainerStyle={styles.suggestions}
            >
              {suggestions.map((s) => (
                <Chip
                  key={s.key}
                  label={s.label}
                  icon={s.kind === 'description' ? 'history' : 'category'}
                  accessibilityLabel={
                    s.kind === 'description'
                      ? [s.label, categoryName(s.hint.categoryId), t('expenses.quick.lastAmount', { amount: formatMoney(s.hint.lastAmount) })]
                          .filter(Boolean)
                          .join(' · ')
                      : `${s.label} · ${t('expenses.quick.categorySuggestion')}`
                  }
                  onPress={() => pickSuggestion(s)}
                />
              ))}
            </ScrollView>
          ) : null}
        </View>

        {/* Kategori · ödeme aracı · kişi (· mülk) */}
        <View style={styles.pair}>
          <View style={styles.flex}>
            <SelectField
              label={t('expenses.form.category')}
              value={categoryName(selection.categoryId)}
              placeholder={t('expenses.form.select')}
              error={errors.categoryId}
              onPress={() => setSheet('category')}
            />
          </View>
          <View style={styles.flex}>
            <SelectField
              label={t('expenses.form.paymentMethod')}
              value={methodLabel}
              placeholder={t('expenses.form.select')}
              error={errors.paymentMethodId}
              onPress={() => setSheet('paymentMethod')}
            />
          </View>
        </View>
        {isMealCard ? (
          <Text variant="caption" muted>
            {t('expenses.form.mealCardHint')}
          </Text>
        ) : null}
        <View style={styles.pair}>
          <View style={styles.flex}>
            <SelectField
              label={t('expenses.form.person')}
              value={personLabel}
              placeholder={t('expenses.form.select')}
              onPress={() => setSheet('person')}
            />
          </View>
          {showProperty ? (
            <View style={styles.flex}>
              <SelectField
                label={t('properties.picker.label')}
                value={propertyLabel}
                placeholder={t('properties.picker.select')}
                onPress={() => setSheet('property')}
              />
            </View>
          ) : null}
        </View>

        <View style={styles.actions}>
          <Button title={t('expenses.quick.save')} loading={saving} disabled={saving} onPress={() => void save()} />
          <Button title={t('expenses.quick.detailedForm')} variant="ghost" disabled={saving} onPress={openDetailedForm} />
        </View>

        {added.length > 0 ? (
          <View style={styles.added}>
            <View style={styles.addedHeader}>
              <Text variant="bodyStrong">{t('expenses.quick.addedTitle')}</Text>
              <Text variant="caption" muted tabular>
                {t('expenses.quick.addedCount', { count: added.length, total: formatMoney(addedTotal) })}
              </Text>
            </View>
            <View style={styles.addedList}>
              {added.map((a, i) => (
                <View key={a.id} style={[styles.addedRow, i > 0 && styles.divider]}>
                  <Icon name="check-circle" size={18} color={colors.success} />
                  <Text style={styles.flex} numberOfLines={1}>
                    {a.label} · <Text tabular>{formatMoney(a.amount)}</Text>
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </Screen>

      {/* Klavyeye yapışık çubuk: Tutar'da "İleri", Açıklama'da "Kaydet" (iOS sayısal klavyede Enter yok). */}
      {focused ? (
        <KeyboardStickyView style={styles.sticky}>
          <View style={styles.bar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={focused === 'amount' ? t('expenses.quick.next') : t('expenses.quick.save')}
              accessibilityState={{ disabled: saving }}
              disabled={saving}
              onPress={() => (focused === 'amount' ? descriptionRef.current?.focus() : void save())}
              style={({ pressed }) => [styles.barButton, pressed && styles.pressed]}
            >
              <Text color={colors.onPrimary} style={styles.barText}>
                {focused === 'amount' ? t('expenses.quick.next') : t('expenses.quick.save')}
              </Text>
              <Icon name={focused === 'amount' ? 'arrow-forward' : 'check'} size={20} color={colors.onPrimary} />
            </Pressable>
          </View>
        </KeyboardStickyView>
      ) : null}

      <DatePickerSheet
        visible={sheet === 'date'}
        onClose={() => setSheet(null)}
        value={date}
        onSelect={setDate}
        title={t('expenses.form.date')}
      />
      <SelectSheet
        visible={sheet === 'category'}
        onClose={() => setSheet(null)}
        title={t('expenses.form.category')}
        options={categoryOptions}
        value={selection.categoryId}
        onSelect={pickCategory}
        emptyText={categories.isError ? categories.error.message : t('expenses.form.noCategories')}
      />
      <SelectSheet
        visible={sheet === 'paymentMethod'}
        onClose={() => setSheet(null)}
        title={t('expenses.form.paymentMethod')}
        options={paymentMethodOptions}
        value={selection.paymentMethodId}
        onSelect={(v) => {
          setSelection((s) => ({ ...s, paymentMethodId: v }));
          setMethodTouched(true);
          clearErrors('paymentMethodId');
        }}
        emptyText={paymentMethods.isError ? paymentMethods.error.message : t('expenses.form.noPaymentMethods')}
      />
      <SelectSheet
        visible={sheet === 'person'}
        onClose={() => setSheet(null)}
        title={t('expenses.form.person')}
        options={personOptions}
        value={selection.ownerPersonId ?? HOUSEHOLD}
        onSelect={(v) => setSelection((s) => ({ ...s, ownerPersonId: v === HOUSEHOLD ? null : v }))}
      />
      {showProperty ? (
        <SelectSheet
          visible={sheet === 'property'}
          onClose={() => setSheet(null)}
          title={t('properties.picker.label')}
          options={propertyOptions}
          value={selection.propertyId ?? NO_PROPERTY}
          onSelect={(v) => setSelection((s) => ({ ...s, propertyId: v === NO_PROPERTY ? null : v }))}
        />
      ) : null}
    </View>
  );
}

function ErrorLine({ message }: { message: string }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.errorRow}>
      <Icon name="error" size={16} color={colors.danger} />
      <Text variant="label" color={colors.danger} style={styles.flex}>
        {message}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  flex: { flex: 1 },
  content: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, gap: Spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  amountBlock: { gap: Spacing.xs },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 72,
    paddingHorizontal: Spacing.lg,
    borderWidth: 1,
    borderColor: c.fieldBorder,
    borderRadius: Radius.lg,
    backgroundColor: c.card,
  },
  amountRowFocused: { borderWidth: 2, borderColor: c.borderFocus, paddingHorizontal: Spacing.lg - 1 },
  amountRowError: { borderWidth: 2, borderColor: c.danger, paddingHorizontal: Spacing.lg - 1 },
  amountInput: {
    ...Typography.amountLarge,
    flex: 1,
    color: c.text,
    textAlign: 'right',
    paddingVertical: Spacing.sm,
  },
  field: { gap: 6 },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: c.fieldBorder,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    fontFamily: FontFamily.semibold,
    fontSize: 17,
    color: c.text,
    backgroundColor: c.card,
  },
  inputFocused: { borderWidth: 2, borderColor: c.borderFocus, paddingHorizontal: 13 },
  inputError: { borderWidth: 2, borderColor: c.danger, paddingHorizontal: 13 },
  suggestions: { gap: Spacing.sm, paddingVertical: Spacing.xs },
  pair: { flexDirection: 'row', gap: Spacing.md },
  actions: { gap: Spacing.sm },
  added: { gap: Spacing.sm },
  addedHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: Spacing.sm },
  addedList: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  addedRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 44, paddingHorizontal: 14 },
  divider: { borderTopWidth: 1, borderTopColor: c.border },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  sticky: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  bar: {
    height: BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.md,
    backgroundColor: c.surface,
    borderTopWidth: 1,
    borderTopColor: c.border,
  },
  barButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    minHeight: 40,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.full,
    backgroundColor: c.primary,
  },
  barText: { fontFamily: FontFamily.semibold, fontSize: 15 },
  pressed: { opacity: 0.7 },
}));
