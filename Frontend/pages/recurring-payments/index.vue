<template>
  <div class="ab-row rp-head">
    <div class="ab-seg">
      <button type="button" class="ab-seg__btn" :class="{ 'ab-seg__btn--on': tab === 'period' }" @click="tab = 'period'">{{ t('recurringPayments.tabs.period') }}</button>
      <button type="button" class="ab-seg__btn" :class="{ 'ab-seg__btn--on': tab === 'plans' }" @click="tab = 'plans'">{{ t('recurringPayments.tabs.plans') }}</button>
    </div>
    <span class="ab-spacer" />
    <button v-if="canCreatePlan" type="button" class="ab-btn ab-btn--outline" @click="addPlan"><AbIcon name="add" />{{ t('recurringPayments.addPlan') }}</button>
  </div>

  <!-- Sekme her açılışta yeniden yüklenir; planlardaki değişiklik dönem sekmesine yansır -->
  <RecurringPaymentOccurrences v-if="tab === 'period'" />
  <RecurringPaymentPlans v-else ref="plansRef" />
</template>

<script setup lang="ts">
import { ref, computed, nextTick } from "vue";
import RecurringPaymentOccurrences from "~/components/RecurringPayments/RecurringPaymentOccurrences.vue";
import RecurringPaymentPlans from "~/components/RecurringPayments/RecurringPaymentPlans.vue";

//#region Page Metadata
definePageMeta({
  title: "Sabit ödemeler",
  requiresAuth: true,
  middleware: ["permission"],
  permissions: ["RecurringPayments.Read"],
});

const { t } = useI18n();

useHead({
  title: computed(() => t("recurringPayments.title")),
});
//#endregion

const tab = ref<"period" | "plans">("period");

// "Plan ekle": Planlar sekmesine geçip ekleme çekmecesini açar
const { hasPermission } = useAuth();
const canCreatePlan = computed(() => hasPermission("RecurringPayments.Create"));
const plansRef = ref<InstanceType<typeof RecurringPaymentPlans> | null>(null);
const addPlan = async () => {
  tab.value = "plans";
  await nextTick();
  plansRef.value?.openCreateDialog();
};
</script>

<style scoped>
.rp-head { margin-bottom: 16px; }
</style>
