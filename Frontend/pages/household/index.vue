<template>
  <div class="hh">
    <div class="hh-main">
      <!-- Üyeler -->
      <section class="ab-card ab-card--scroll">
        <div class="hh-table">
          <div class="ab-card__head ab-card__head--pad">
            <h2 class="ab-card__title hh-title">
              {{ $t('household.membersOf', { name: household?.name ?? $t('household.fallbackName') }) }}
              <button v-if="canUpdateHousehold" type="button" class="ab-icon-btn ab-icon-btn--row" :title="$t('household.rename.title')" @click="openRename"><AbIcon name="edit" :size="18" /></button>
            </h2>
            <button v-if="canCreateMembers" type="button" class="ab-btn ab-btn--primary" @click="openInvite"><AbIcon name="person_add" />{{ $t('household.invitations.sendInvite') }}</button>
          </div>
          <div class="ab-table hh-members">
            <div class="ab-table__head">
              <span>{{ $t('household.members.member') }}</span>
              <span>{{ $t('household.linkedPerson') }}</span>
              <span>{{ $t('household.role') }}</span>
              <span />
            </div>
            <div v-for="m in members" :key="m.membershipId" class="ab-table__row hh-row">
              <span class="ab-cell-icon">
                <span class="ab-avatar">{{ initials(m.fullName) }}</span>
                <span class="ab-list__main">
                  <span class="ab-list__title">{{ m.fullName }}<span v-if="m.isCurrentUser" class="ab-muted">&nbsp;{{ $t('household.members.you') }}</span></span>
                  <span class="ab-list__meta ab-cell-trunc">{{ m.email }}</span>
                </span>
              </span>
              <span class="ab-cell-muted ab-cell-trunc">{{ m.personName ?? $t('household.noLinkedPerson') }}</span>
              <span><span class="ab-badge" :class="m.role === 'Admin' ? 'ab-badge--pri' : 'ab-badge--tq'">{{ getRoleLabel(m.role) }}</span></span>
              <span class="ab-cell-actions">
                <button v-if="canUpdateMembers" type="button" class="ab-icon-btn ab-icon-btn--row" :title="$t('household.members.roleAndPerson')" @click="openMemberEdit(m)"><AbIcon name="manage_accounts" /></button>
                <button v-if="canDeleteMembers && !m.isCurrentUser" type="button" class="ab-icon-btn ab-icon-btn--row ab-icon-btn--danger" :title="$t('household.members.remove')" @click="memberToRemove = m"><AbIcon name="person_remove" /></button>
              </span>
            </div>
            <div v-if="!members.length" class="hh-empty">{{ $t('household.members.empty') }}</div>
          </div>
        </div>
      </section>

      <!-- Davetler -->
      <section v-if="canReadMembers && invitations.length" class="ab-card">
        <div class="ab-card__head ab-card__head--pad"><h2 class="ab-card__title">{{ $t('household.invitations.title') }}</h2></div>
        <div v-for="i in invitations" :key="i.id" class="ab-list__row hh-invite">
          <AbIcon :name="i.status === 'Accepted' ? 'mark_email_read' : 'schedule_send'" :size="22" color="var(--ab-ink2)" />
          <span class="ab-list__main">
            <span class="ab-list__title ab-cell-trunc">{{ i.email }}</span>
            <span class="ab-list__meta">
              {{ getRoleLabel(i.role) }}<template v-if="i.personName"> · {{ i.personName }}</template> · {{ $t('household.invitations.expiresOn', { date: formatDisplayDate(i.expiresAt) }) }}
            </span>
          </span>
          <span class="ab-badge" :class="statusBadge(i.status)">{{ invitationStatusLabel(i.status) }}</span>
          <button
            v-if="canCreateMembers && (i.status === 'Pending' || i.status === 'Expired')"
            type="button"
            class="ab-btn ab-btn--text ab-btn--sm"
            :disabled="busyInvitationId === i.id"
            @click="resend(i)"
          >{{ $t('household.invitations.resend') }}</button>
          <button v-if="canDeleteMembers && i.status === 'Pending'" type="button" class="ab-btn ab-btn--danger-text ab-btn--sm" @click="invitationToRevoke = i">{{ $t('household.invitations.cancelInvite') }}</button>
        </div>
      </section>
    </div>

    <div class="hh-side">
      <!-- Modüller (yalnızca yönetici: Household.Update); kapalı modül hiç görünmez, kayıtları silinmez -->
      <section v-if="canUpdateHousehold" class="ab-card">
        <div class="ab-card__head ab-card__head--pad hh-side__head">
          <h2 class="ab-card__title">{{ $t('household.modules.title') }}</h2>
        </div>
        <p class="hh-modules__hint">{{ $t('household.modules.hint') }}</p>
        <button
          v-for="m in moduleRows"
          :key="m.key"
          type="button"
          class="hh-module"
          :class="{ 'hh-module--sub': m.sub }"
          :disabled="savingModules || m.disabled"
          :aria-pressed="m.on"
          @click="toggleModule(m.key, !m.on)"
        >
          <span class="ab-list__main">
            <span class="ab-list__title">{{ $t(`household.modules.${m.key}`) }}</span>
            <span class="hh-module__desc">{{ $t(`household.modules.${m.key}Hint`) }}</span>
          </span>
          <span class="ab-toggle" :class="{ 'ab-toggle--on': m.on }" />
        </button>
      </section>

      <!-- Hane işlemleri -->
      <section class="ab-card ab-actions">
        <button v-if="canUpdateHousehold" type="button" class="ab-action" :disabled="exporting" @click="exportHousehold">
          <AbIcon name="download" :size="22" /><span class="ab-spacer">{{ $t('household.exportDesign') }}</span>
        </button>
        <button type="button" class="ab-action ab-action--danger" @click="leaveDialog = true">
          <AbIcon name="logout" :size="22" />{{ $t('household.leave.title') }}
        </button>
        <button v-if="canDeleteHousehold" type="button" class="ab-action ab-action--danger" @click="showDelete = !showDelete">
          <AbIcon name="delete_forever" :size="22" /><span class="ab-spacer">{{ $t('household.delete.title') }}</span>
          <span class="ab-badge ab-badge--pri ab-badge--sm">{{ $t('household.adminOnly') }}</span>
        </button>
        <!-- Haneyi sil: hane adı ve şifre ile onay -->
        <div v-if="canDeleteHousehold && showDelete" class="hh-delete">
          <p class="hh-delete__hint">{{ $t('household.delete.hint') }}</p>
          <UiForm @submit="removeHousehold">
            <UiTextField
              v-model="deleteConfirmName"
              :label="$t('household.delete.confirmName')"
              :placeholder="household?.name"
              density="compact"
              class="mb-3"
              :disabled="deleting"
            />
            <UiTextField
              v-model="deletePassword"
              :label="$t('account.delete.password')"
              type="password"
              autocomplete="current-password"
              density="compact"
              class="mb-3"
              :disabled="deleting"
            />
            <div v-if="deleteErrors.length" class="ab-note ab-note--err mb-3">
              <div v-for="(e, idx) in deleteErrors" :key="idx">{{ e }}</div>
            </div>
            <button type="submit" class="ab-btn ab-btn--danger" :disabled="deleting || !canConfirmDelete">{{ $t('household.delete.submit') }}</button>
          </UiForm>
        </div>
      </section>
    </div>
  </div>

  <!-- Hane adı -->
  <UiDialog v-model="renameDialog" max-width="440">
    <UiCard rounded="xl">
      <div class="dialog-head">
        <div class="dialog-head__icon"><UiIcon icon="mdi-home-edit-outline" :size="20" /></div>
        <div>
          <h3 class="dialog-head__title">{{ $t('household.rename.title') }}</h3>
          <p class="dialog-head__sub">{{ $t('household.rename.subtitle') }}</p>
        </div>
      </div>
      <UiForm ref="renameFormRef" @submit="saveRename">
        <div class="dialog-body">
          <UiTextField
            v-model="renameValue"
            :label="$t('household.nameLabel')"
            :placeholder="$t('household.namePlaceholder')"
            density="compact"
            counter="100"
            autofocus
            :rules="[requiredRule($t('household.nameLabel')), maxRule($t('household.nameLabel'), 100)]"
            :disabled="busy"
          />
        </div>
        <div class="dialog-actions">
          <UiBtn variant="outlined" class="btn-gradient-dark" :disabled="busy" @click="renameDialog = false">{{ $t('common.cancel') }}</UiBtn>
          <UiBtn class="btn-gradient-primary" type="submit" :loading="busy">{{ $t('common.save') }}</UiBtn>
        </div>
      </UiForm>
    </UiCard>
  </UiDialog>

  <!-- Rol ve kişi -->
  <UiDialog v-model="memberDialog" max-width="480">
    <UiCard v-if="editingMember" rounded="xl">
      <div class="dialog-head">
        <div class="dialog-head__icon"><UiIcon icon="mdi-account-edit-outline" :size="20" /></div>
        <div>
          <h3 class="dialog-head__title">{{ editingMember.fullName }}</h3>
          <p class="dialog-head__sub">{{ $t('household.members.editSubtitle') }}</p>
        </div>
      </div>
      <div class="dialog-body">
        <UiSelect v-model="memberRole" :items="roleItems" :label="$t('household.role')" density="compact" class="mb-3" :disabled="busy" />
        <UiSelect
          v-model="memberPersonId"
          :items="personItemsFor(editingMember.personId)"
          :label="$t('household.linkedPerson')"
          density="compact"
          clearable
          :disabled="busy"
        />
        <UiAlert v-if="dialogErrors.length" type="error" variant="tonal" density="compact" class="mt-3">
          <div v-for="(e, idx) in dialogErrors" :key="idx">{{ e }}</div>
        </UiAlert>
      </div>
      <div class="dialog-actions">
        <UiBtn variant="outlined" class="btn-gradient-dark" :disabled="busy" @click="memberDialog = false">{{ $t('common.cancel') }}</UiBtn>
        <UiBtn class="btn-gradient-primary" :loading="busy" @click="saveMember">{{ $t('common.save') }}</UiBtn>
      </div>
    </UiCard>
  </UiDialog>

  <!-- Davet et -->
  <UiDialog v-model="inviteDialog" max-width="480">
    <UiCard rounded="xl">
      <div class="dialog-head">
        <div class="dialog-head__icon"><UiIcon icon="mdi-email-plus-outline" :size="20" /></div>
        <div>
          <h3 class="dialog-head__title">{{ $t('household.invitations.invite') }}</h3>
          <p class="dialog-head__sub">{{ $t('household.invitations.validity') }}</p>
        </div>
      </div>
      <UiForm ref="inviteFormRef" @submit="sendInvite">
        <div class="dialog-body">
          <UiTextField
            v-model="inviteEmail"
            :label="$t('household.email')"
            placeholder="ornek@sirket.com"
            type="email"
            density="compact"
            class="mb-3"
            autofocus
            :rules="[requiredRule($t('household.email')), emailRule]"
            :disabled="busy"
          />
          <UiSelect v-model="inviteRole" :items="roleItems" :label="$t('household.role')" density="compact" class="mb-3" :disabled="busy" />
          <UiSelect
            v-model="invitePersonId"
            :items="personItemsFor(null)"
            :label="$t('household.invitations.personOptional')"
            density="compact"
            clearable
            :disabled="busy"
          />
          <UiAlert v-if="dialogErrors.length" type="error" variant="tonal" density="compact" class="mt-3">
            <div v-for="(e, idx) in dialogErrors" :key="idx">{{ e }}</div>
          </UiAlert>
        </div>
        <div class="dialog-actions">
          <UiBtn variant="outlined" class="btn-gradient-dark" :disabled="busy" @click="inviteDialog = false">{{ $t('common.cancel') }}</UiBtn>
          <UiBtn class="btn-gradient-primary" type="submit" :loading="busy">{{ $t('common.send') }}</UiBtn>
        </div>
      </UiForm>
    </UiCard>
  </UiDialog>
  <ConfirmDialog
    :model-value="!!memberToRemove"
    :title="$t('household.members.removeTitle')"
    :message="$t('household.members.removeConfirm', { name: memberToRemove?.fullName ?? '' })"
    type="error"
    :confirm-text="$t('household.members.remove')"
    :loading="busy"
    @confirm="removeSelectedMember"
    @cancel="memberToRemove = null"
  />

  <ConfirmDialog
    :model-value="leaveDialog"
    :title="$t('household.leave.title')"
    :message="$t('household.leave.confirm', { name: household?.name ?? $t('household.leave.thisFallback') })"
    type="error"
    :confirm-text="$t('household.leave.submit')"
    :loading="busy"
    @confirm="leave"
    @cancel="leaveDialog = false"
  />

  <ConfirmDialog
    :model-value="!!invitationToRevoke"
    :title="$t('household.invitations.revokeTitle')"
    :message="$t('household.invitations.revokeConfirm', { email: invitationToRevoke?.email ?? '' })"
    type="warning"
    :confirm-text="$t('household.invitations.revoke')"
    :loading="busy"
    @confirm="revokeSelected"
    @cancel="invitationToRevoke = null"
  />
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import type { HouseholdDetail, HouseholdInvitation, HouseholdMember, HouseholdModuleName, InvitationStatus, Person } from '~/types'
import { HouseholdRoleValue } from '~/types'
import ConfirmDialog from '~/components/UI/ConfirmDialog.vue'
import { formatDisplayDate } from '~/utils/period'
import { parseApiErrorMessages } from '~/utils/apiError'
import { API_ENDPOINTS } from '~/utils/apiEndpoints'

definePageMeta({
  title: 'Hane ve üyeler',
  requiresAuth: true,
  middleware: ['permission'],
  permissions: ['Household.Read']
})

const { t } = useI18n()
useHead({ title: computed(() => t('sidebar.menu.household')) })

//#region Composables
const { hasPermission } = useAuth()
const toast = useToast()
const { getPeople } = usePeople()
const {
  getRoleLabel, getHousehold, updateHousehold, getMembers, updateMember, removeMember, leaveHousehold,
  getInvitations, createInvitation, resendInvitation, revokeInvitation, invitationStatusLabel, deleteHousehold, updateModules
} = useHousehold()
//#endregion

// Her düğme kendi iznine bağlı ("Haneden ayrıl" herkese açık)
const canUpdateHousehold = computed(() => hasPermission('Household.Update'))
const canReadMembers = computed(() => hasPermission('HouseholdMembers.Read'))
const canCreateMembers = computed(() => hasPermission('HouseholdMembers.Create'))
const canUpdateMembers = computed(() => hasPermission('HouseholdMembers.Update'))
const canDeleteMembers = computed(() => hasPermission('HouseholdMembers.Delete'))
const canDeleteHousehold = computed(() => hasPermission('Household.Delete'))

const household = ref<HouseholdDetail | null>(null)
const members = ref<HouseholdMember[]>([])
const invitations = ref<HouseholdInvitation[]>([])
const people = ref<Person[]>([])
const busy = ref(false)
const dialogErrors = ref<string[]>([])

const roleItems = computed(() => [
  { title: t('household.roles.admin'), value: HouseholdRoleValue.Admin },
  { title: t('household.roles.member'), value: HouseholdRoleValue.Member }
])

const requiredRule = (label: string) => (v: string) => !!v?.trim() || t('household.rules.required', { label })
const maxRule = (label: string, max: number) => (v: string) => (v ?? '').trim().length <= max || t('household.rules.max', { label, max })
const emailRule = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v ?? '') || t('household.rules.email')

const statusBadge = (status: InvitationStatus) =>
  status === 'Pending' ? 'ab-badge--warn' : status === 'Accepted' ? 'ab-badge--ok' : ''

// Avatar baş harfleri (ad + soyad)
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toLocaleUpperCase())
    .join('')

// "Haneyi sil" satırına basınca onay formu açılır
const showDelete = ref(false)

// Kişi listesi: başka üyeliğe bağlı olmayanlar (düzenlenen üyenin kendi kişisi listede kalır)
const personItemsFor = (ownPersonId?: number | null) => {
  const linked = new Set(members.value.map((m) => m.personId).filter((id): id is number => !!id && id !== ownPersonId))
  return people.value.filter((p) => !linked.has(Number(p.id))).map((p) => ({ title: p.name, value: Number(p.id) }))
}

//#region Yükleme
const loadMembers = async () => {
  members.value = await getMembers()
}
const loadInvitations = async () => {
  if (canReadMembers.value) invitations.value = await getInvitations()
}
const loadHousehold = async () => {
  household.value = await getHousehold()
}
const refreshAll = async () => {
  await Promise.all([loadHousehold(), loadMembers(), loadInvitations()])
}
//#endregion

//#region Hane adı
const renameDialog = ref(false)
const renameValue = ref('')
const renameFormRef = ref()

const openRename = () => {
  renameValue.value = household.value?.name ?? ''
  renameDialog.value = true
}

const saveRename = async () => {
  const { valid } = await renameFormRef.value.validate()
  if (!valid) return
  busy.value = true
  try {
    household.value = await updateHousehold(renameValue.value.trim())
    renameDialog.value = false
    toast.success(t('household.rename.success'))
  } catch {
    // hata toast'ı useApi'de
  } finally {
    busy.value = false
  }
}
//#endregion

//#region Üyeler
const memberDialog = ref(false)
const editingMember = ref<HouseholdMember | null>(null)
const memberRole = ref<HouseholdRoleValue>(HouseholdRoleValue.Member)
const memberPersonId = ref<number | null>(null)
const memberToRemove = ref<HouseholdMember | null>(null)
const leaveDialog = ref(false)

const openMemberEdit = (m: HouseholdMember) => {
  editingMember.value = m
  memberRole.value = m.role === 'Admin' ? HouseholdRoleValue.Admin : HouseholdRoleValue.Member
  memberPersonId.value = m.personId ?? null
  dialogErrors.value = []
  memberDialog.value = true
}

const saveMember = async () => {
  if (!editingMember.value) return
  busy.value = true
  dialogErrors.value = []
  try {
    await updateMember(editingMember.value.membershipId, memberRole.value, memberPersonId.value)
    memberDialog.value = false
    await refreshAll()
  } catch (error) {
    dialogErrors.value = parseApiErrorMessages(error, t('household.members.updateFailed'))
  } finally {
    busy.value = false
  }
}

const removeSelectedMember = async () => {
  if (!memberToRemove.value) return
  busy.value = true
  try {
    await removeMember(memberToRemove.value.membershipId)
    memberToRemove.value = null
    await refreshAll()
  } catch {
    // hata toast'ı useApi'de
  } finally {
    busy.value = false
  }
}

// Ayrılınca /dashboard'a tam yenileme; sunucu yeni aktif haneyi refresh'te seçer
const leave = async () => {
  busy.value = true
  try {
    await leaveHousehold()
  } catch {
    busy.value = false
    leaveDialog.value = false
  }
}
//#endregion

//#region Davetler
const inviteDialog = ref(false)
const inviteFormRef = ref()
const inviteEmail = ref('')
const inviteRole = ref<HouseholdRoleValue>(HouseholdRoleValue.Member)
const invitePersonId = ref<number | null>(null)
const invitationToRevoke = ref<HouseholdInvitation | null>(null)
const busyInvitationId = ref<number | null>(null)

const emailNotSentWarning = () => t('household.invitations.emailNotSent')

const openInvite = () => {
  inviteEmail.value = ''
  inviteRole.value = HouseholdRoleValue.Member
  invitePersonId.value = null
  dialogErrors.value = []
  inviteDialog.value = true
}

const sendInvite = async () => {
  const { valid } = await inviteFormRef.value.validate()
  if (!valid) return
  busy.value = true
  dialogErrors.value = []
  try {
    const result = await createInvitation(inviteEmail.value.trim(), inviteRole.value, invitePersonId.value)
    inviteDialog.value = false
    if (result.emailSent) toast.success(t('household.invitations.sent'))
    else toast.warning(emailNotSentWarning())
    await loadInvitations()
  } catch (error) {
    dialogErrors.value = parseApiErrorMessages(error, t('household.invitations.createFailed'))
  } finally {
    busy.value = false
  }
}

const resend = async (i: HouseholdInvitation) => {
  busyInvitationId.value = i.id
  try {
    const result = await resendInvitation(i.id)
    if (result.emailSent) toast.success(t('household.invitations.resent'))
    else toast.warning(emailNotSentWarning())
    await loadInvitations()
  } catch {
    // hata toast'ı useApi'de
  } finally {
    busyInvitationId.value = null
  }
}

const revokeSelected = async () => {
  if (!invitationToRevoke.value) return
  busy.value = true
  try {
    await revokeInvitation(invitationToRevoke.value.id)
    invitationToRevoke.value = null
    await loadInvitations()
  } catch {
    // hata toast'ı useApi'de
  } finally {
    busy.value = false
  }
}
//#endregion

//#region Modüller: değişince istek, ardından /me (menü ve sayfalar store'dan güncellenir)
const authStore = useAuthStore()
// Sıra ekrandaki sıradır; bağış hedefleri ve emanetler bağışların alt öğesidir (bağışlar kapalıyken kilitli)
const MODULE_KEYS: HouseholdModuleName[] = ['debts', 'donations', 'donationExtras', 'budgets', 'ledger', 'vehicles', 'properties', 'assets']
const moduleRows = computed(() =>
  MODULE_KEYS.map((key) => ({
    key,
    on: authStore.hasModule(key),
    sub: key === 'donationExtras',
    disabled: key === 'donationExtras' && !authStore.hasModule('donations')
  }))
)
const savingModules = ref(false)
// Yalnızca değişen alan gönderilir
const toggleModule = async (key: HouseholdModuleName, value: boolean) => {
  savingModules.value = true
  try {
    await updateModules({ [key]: value })
    toast.success(t(value ? 'household.modules.turnedOn' : 'household.modules.turnedOff', { name: t(`household.modules.${key}`) }))
  } catch {
    // hata toast'ı useApi'de; anahtar store'daki değere döner
  } finally {
    savingModules.value = false
  }
}
//#endregion

//#region Excel indirme (yalnızca yönetici: Household.Update); sürerken düğme kilitli
const { download } = useDownload()
const exporting = ref(false)
const exportHousehold = async () => {
  exporting.value = true
  try {
    await download(API_ENDPOINTS.HOUSEHOLD.EXPORT, 'abacasa-hane.xlsx')
  } catch {
    toast.error(t('household.exportFailed'))
  } finally {
    exporting.value = false
  }
}
//#endregion

//#region Haneyi sil
const deleteConfirmName = ref('')
const deletePassword = ref('')
const deleting = ref(false)
const deleteErrors = ref<string[]>([])

// Ad birebir (baş/son boşluk hariç) eşleşmeden ve parola girilmeden düğme pasif
const canConfirmDelete = computed(
  () => !!household.value && deleteConfirmName.value.trim() === household.value.name.trim() && !!deletePassword.value
)

// Başarıda /dashboard'a tam yenileme (useHousehold)
const removeHousehold = async () => {
  if (!canConfirmDelete.value) return
  deleting.value = true
  deleteErrors.value = []
  try {
    await deleteHousehold(deletePassword.value, deleteConfirmName.value)
  } catch (error) {
    deleteErrors.value = parseApiErrorMessages(error, t('household.delete.failed'))
    deleting.value = false
  }
}
//#endregion

onMounted(async () => {
  await refreshAll()
  // Kişi bağlama yalnızca yönetici işlemlerinde gerekir
  if ((canUpdateMembers.value || canCreateMembers.value) && hasPermission('People.Read')) {
    const res = await getPeople(1, 1000, '')
    people.value = res?.data?.items ?? []
  }
})
</script>

<style scoped>
.hh { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start; }
.hh-main { flex: 999 1 520px; min-width: 0; display: flex; flex-direction: column; gap: 16px; }
.hh-side { flex: 1 1 300px; min-width: 0; display: flex; flex-direction: column; gap: 16px; }
.hh-table { min-width: 600px; }
.hh-title { display: flex; align-items: center; gap: 4px; flex: 1; }
.hh-members { --ab-cols: minmax(220px, 2fr) minmax(140px, 1fr) 110px 84px; --ab-table-min: 600px; }
.hh-members .ab-table__head { border-top: 1px solid var(--ab-bd); height: 38px; }
.hh-row { min-height: 60px; }
.hh-empty { padding: 20px 18px; font: 500 14px Inter, sans-serif; color: var(--ab-ink2); border-top: 1px solid var(--ab-bd); }
.hh-invite { min-height: 56px; flex-wrap: wrap; padding-top: 6px; padding-bottom: 6px; }
.hh-invite:hover { background: transparent; }
.hh-side__head { padding-bottom: 6px; }
.hh-module {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 64px;
  padding: 8px 18px;
  border: none;
  border-top: 1px solid var(--ab-bd);
  background: transparent;
  cursor: pointer;
  text-align: left;
  color: var(--ab-ink);
}
.hh-module:disabled { cursor: not-allowed; opacity: 0.6; }
.hh-module--sub { padding-left: 36px; }
.hh-modules__hint { margin: 0; padding: 0 18px 12px; font: 400 13px/1.5 Inter, sans-serif; color: var(--ab-ink2); }
.hh-module__desc { font: 400 13px Inter, sans-serif; color: var(--ab-ink2); }
.hh-delete { padding: 14px 18px 18px; border-top: 1px solid var(--ab-bd); }
.hh-delete__hint { margin: 0 0 12px; font: 400 13px/1.5 Inter, sans-serif; color: var(--ab-ink2); }
</style>
