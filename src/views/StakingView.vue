<template>
  <div class="staking-shell npos-workspace">
    <RouteHeaderAction>
      <AppButton
        variant="secondary"
        :disabled="loadingBootstrap"
        @click="refresh"
      >
        {{ loadingBootstrap ? t("Refreshing…") : t("Refresh") }}
      </AppButton>
    </RouteHeaderAction>

    <div class="staking-overview">
      <section class="staking-command-card" aria-labelledby="staking-heading">
        <h2 id="staking-heading" class="sr-only">{{ t("Stake XOR") }}</h2>
        <p
          v-if="!stakingWritesSupported"
          class="message error staking-write-prerequisite"
          data-testid="staking-write-prerequisite"
        >
          {{ stakingWritePrerequisite }}
        </p>

        <div id="staking-panel-bond" class="stake-form">
          <div class="amount-field-row">
            <label class="stake-amount-field">
              {{ t("Amount (XOR)") }}
              <input
                v-model.trim="bondAmount"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                aria-describedby="staking-available-balance"
              />
            </label>
            <button
              class="ghost amount-max"
              type="button"
              :disabled="!hasBondableBalance"
              @click="bondAmount = stakeTokenBalance"
            >
              {{ t("Max") }}
            </button>
          </div>
          <p
            id="staking-available-balance"
            class="stake-available"
            data-testid="staking-available-balance"
          >
            <span>{{ t("Available to stake") }}</span>
            <strong>{{ stakeTokenBalanceLabel }}</strong>
          </p>
          <div class="staking-action-footer">
            <p class="transaction-fee-note">
              <span>{{ t("Fee") }}</span>
              <strong>{{
                formatTransactionFee(
                  transactionFeeHintForEndpoint(session.connection.toriiUrl),
                  t,
                )
              }}</strong>
            </p>
            <button
              type="button"
              class="stake-submit"
              data-ui-primary-action
              :disabled="
                !stakingWritesSupported ||
                !canSubmit ||
                !hasBondableBalance ||
                isActionBusy
              "
              @click="handleBond"
            >
              {{ actionBusy === "bond" ? t("Submitting…") : t("Stake XOR") }}
            </button>
          </div>
        </div>

        <div class="stake-validator">
          <p class="stake-validator-line">
            <span
              id="staking-validator-summary"
              class="stake-validator-summary"
              data-testid="staking-validator-summary"
            >
              <span class="stake-validator-label">{{ t("Validator") }}</span>
              <strong
                class="stake-validator-name mono"
                :title="selectedValidator || undefined"
                >{{ selectedValidatorLabel }}</strong
              >
              <span
                v-if="selectedValidatorIsRecommended"
                class="stake-validator-note"
                >{{ t("(recommended)") }}</span
              >
              <span
                v-else-if="
                  selectedValidatorRecord &&
                  selectedValidatorRecord.status.type !== 'Active'
                "
                class="status-pill mini"
                :class="validatorStatusClass(selectedValidatorRecord)"
                >{{ validatorStatusLabel(selectedValidatorRecord) }}</span
              >
            </span>
            <span class="stake-validator-separator" aria-hidden="true">·</span>
            <button
              type="button"
              class="stake-validator-change"
              data-testid="staking-change-validator"
              aria-controls="staking-validator-chooser"
              aria-describedby="staking-validator-summary"
              :aria-expanded="validatorChooserOpen ? 'true' : 'false'"
              @click="validatorChooserOpen = !validatorChooserOpen"
            >
              {{ validatorChooserOpen ? t("Done") : t("Change") }}
            </button>
          </p>

          <div
            v-show="validatorChooserOpen"
            id="staking-validator-chooser"
            class="stake-validator-chooser"
          >
            <div class="staking-context-card">
              <div class="staking-context-control">
                <label for="staking-group-select">
                  {{ t("Staking group") }}
                </label>
                <select
                  id="staking-group-select"
                  v-model="selectedDataspaceId"
                  :disabled="loadingBootstrap || !dataspaceOptions.length"
                  @change="handleDataspaceChange"
                >
                  <option
                    v-for="option in dataspaceOptions"
                    :key="option.dataspaceId"
                    :value="option.dataspaceId"
                  >
                    {{
                      t(
                        "{label} · {lanes} lane(s) · {validators} validator(s)",
                        {
                          label: t("Dataspace {id}", {
                            id: option.dataspaceId,
                          }),
                          lanes: option.lanes.length,
                          validators: option.totalValidators,
                        },
                      )
                    }}
                  </option>
                </select>
              </div>
              <div class="staking-context-facts">
                <div class="kv">
                  <span class="kv-label">{{ t("Lane") }}</span>
                  <span class="kv-value">{{
                    laneContext ? `#${laneContext.laneId}` : t("—")
                  }}</span>
                </div>
                <div class="kv">
                  <span class="kv-label">{{ t("Active validators") }}</span>
                  <span class="kv-value">{{ activeValidatorCountLabel }}</span>
                </div>
              </div>
            </div>

            <header class="staking-section-heading">
              <h3 id="validators-heading">{{ t("Validators") }}</h3>
              <span class="staking-count" aria-hidden="true">{{
                validatorCountLabel
              }}</span>
            </header>
            <template v-if="validators.length">
              <div
                id="staking-validator-list"
                class="validator-list"
                role="listbox"
                aria-labelledby="validators-heading"
              >
                <button
                  v-for="entry in visibleValidators"
                  :key="entry.validator"
                  type="button"
                  class="validator-row"
                  role="option"
                  :aria-selected="entry.validator === selectedValidator"
                  :class="{ selected: entry.validator === selectedValidator }"
                  :disabled="loadingLaneData"
                  @click="selectValidator(entry.validator)"
                >
                  <span class="validator-row-main">
                    <strong class="mono">{{ entry.validator }}</strong>
                    <span class="validator-peer mono">
                      {{ entry.peer_id || t("Peer id unavailable") }}
                    </span>
                  </span>
                  <span class="validator-row-data">
                    <span
                      class="status-pill"
                      :class="validatorStatusClass(entry)"
                    >
                      {{ validatorStatusLabel(entry) }}
                    </span>
                    <span>
                      <small>{{ t("Total stake") }}</small>
                      {{ entry.total_stake }} {{ stakeTokenSymbol }}
                    </span>
                    <span>
                      <small>{{ t("Commission") }}</small>
                      {{ formatValidatorCommission(entry) }}
                    </span>
                  </span>
                </button>
              </div>
              <div v-if="hasMoreValidators" class="staking-list-actions">
                <AppButton
                  variant="secondary"
                  data-testid="load-more-validators"
                  aria-controls="staking-validator-list"
                  @click="showMoreValidators"
                >
                  {{ t("Load more") }}
                </AppButton>
              </div>
            </template>
            <p
              v-else-if="validatorsReadState === 'available'"
              class="staking-empty"
            >
              {{ t("No validators found for this lane.") }}
            </p>
            <p v-else class="staking-empty">{{ t("Unavailable") }}</p>

            <template v-if="selectedValidatorRecord">
              <h4 class="validator-inspector-heading">
                {{ t("Selected validator") }}
              </h4>
              <dl
                class="validator-inspector-facts"
                data-testid="staking-selected-validator-facts"
              >
                <div>
                  <dt>{{ t("Staked with this validator") }}</dt>
                  <dd>{{ selectedBondedStakeLabel }}</dd>
                </div>
                <div>
                  <dt>{{ t("Lane share") }}</dt>
                  <dd>
                    {{ validatorStakeShareLabel(selectedValidatorRecord) }}
                  </dd>
                </div>
                <div>
                  <dt>{{ t("Self stake") }}</dt>
                  <dd>
                    {{ selectedValidatorRecord.self_stake }}
                    {{ stakeTokenSymbol }}
                  </dd>
                </div>
                <div>
                  <dt>{{ t("Nominators") }}</dt>
                  <dd>
                    {{
                      validatorNominatorCount(selectedValidatorRecord.validator)
                    }}
                  </dd>
                </div>
                <div>
                  <dt>{{ t("Last reward") }}</dt>
                  <dd>
                    {{
                      formatRewardEpoch(
                        selectedValidatorRecord.last_reward_epoch,
                      )
                    }}
                  </dd>
                </div>
              </dl>
            </template>
          </div>
        </div>

        <p class="helper stake-unstake-note">
          {{
            t(
              "Unstaking is not available yet because the network has not published its unstaking rules.",
            )
          }}
        </p>

        <div class="staking-messages" aria-live="polite">
          <p v-if="statusMessage" class="helper staking-status-message">
            {{ statusMessage }}
          </p>
          <p
            v-if="assetBalanceError"
            class="message error"
            data-testid="staking-assets-error"
            role="alert"
          >
            {{ assetBalanceError }}
          </p>
          <p
            v-if="validatorsError"
            class="message error"
            data-testid="staking-validators-error"
            role="alert"
          >
            {{ validatorsError }}
          </p>
          <p v-if="errorMessage" class="message error" role="alert">
            {{ errorMessage }}
          </p>
          <p v-if="actionMessage" class="message success">
            {{ actionMessage }}
          </p>
        </div>
      </section>

      <section
        class="staking-summary-card"
        aria-labelledby="staking-summary-heading"
      >
        <h2 id="staking-summary-heading">{{ t("Your stake") }}</h2>
        <dl class="staking-summary-list">
          <div class="staking-stat">
            <dt>{{ t("Staked") }}</dt>
            <dd>{{ bondedStakeForAccountLabel }}</dd>
          </div>
          <div class="staking-stat">
            <dt>{{ t("Rewards") }}</dt>
            <dd>{{ pendingRewardTotalLabel }}</dd>
          </div>
          <div class="staking-stat">
            <dt>{{ t("APY estimate") }}</dt>
            <dd>{{ rewardApyLabel }}</dd>
          </div>
        </dl>
        <p
          v-if="laneStakeError"
          class="message error"
          data-testid="staking-lane-stake-error"
          role="alert"
        >
          {{ laneStakeError }}
        </p>
        <p
          v-if="selectedStakeError"
          class="message error"
          data-testid="staking-selected-stake-error"
          role="alert"
        >
          {{ selectedStakeError }}
        </p>

        <div id="staking-panel-rewards" class="staking-rewards-card">
          <p
            v-if="rewardsError"
            class="message error"
            data-testid="staking-rewards-error"
            role="alert"
          >
            {{ rewardsError }}
          </p>
          <div class="staking-action-footer">
            <p class="transaction-fee-note">
              <span>{{ t("Fee") }}</span>
              <strong>{{
                formatTransactionFee(
                  transactionFeeHintForEndpoint(session.connection.toriiUrl),
                  t,
                )
              }}</strong>
            </p>
            <button
              type="button"
              class="secondary"
              data-ui-primary-action
              :disabled="
                !stakingWritesSupported ||
                !canSubmit ||
                !hasClaimableRewards ||
                isActionBusy
              "
              @click="handleClaimRewards"
            >
              {{
                actionBusy === "claim" ? t("Submitting…") : t("Claim Rewards")
              }}
            </button>
          </div>
          <details class="technical-details compact staking-reward-details">
            <summary>{{ t("Reward details") }}</summary>
            <div class="staking-reward-details-body">
              <div class="kv">
                <span class="kv-label">{{ t("Observed reward epochs") }}</span>
                <span class="kv-value">{{ rewardEpochSpanLabel }}</span>
              </div>
              <div
                v-if="rewardsForAccount.length"
                class="table-wrap rewards-table-wrap"
              >
                <table class="table">
                  <thead>
                    <tr>
                      <th>{{ t("Asset") }}</th>
                      <th>{{ t("Amount") }}</th>
                      <th>{{ t("Last claimed") }}</th>
                      <th>{{ t("Through Epoch") }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="reward in rewardsForAccount"
                      :key="`${reward.asset}:${reward.pending_through_epoch}`"
                    >
                      <td>{{ reward.asset }}</td>
                      <td>{{ reward.amount }}</td>
                      <td>{{ reward.last_claimed_epoch }}</td>
                      <td>{{ reward.pending_through_epoch }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p v-else-if="rewardsReadState === 'available'" class="helper">
                {{ t("No pending rewards for this lane/account.") }}
              </p>
              <p v-else class="helper">{{ t("Unavailable") }}</p>
            </div>
          </details>
        </div>

        <section
          v-if="pendingUnbonds.length"
          id="staking-withdraw"
          class="staking-withdraw"
          data-testid="staking-withdraw"
          aria-labelledby="staking-withdraw-heading"
        >
          <h3 id="staking-withdraw-heading">
            {{ t("Withdraw unstaked XOR") }}
          </h3>
          <label class="finalize-select">
            {{ t("Unstake request") }}
            <select v-model="selectedFinalizeRequestId">
              <option
                v-for="request in pendingUnbonds"
                :key="request.request_id"
                :value="request.request_id"
              >
                {{ request.amount }} {{ stakeTokenSymbol }} ·
                {{ formatDateTime(request.release_at_ms) }} ·
                {{ request.request_id }}
              </option>
            </select>
          </label>
          <div class="staking-action-footer">
            <p class="transaction-fee-note">
              <span>{{ t("Fee") }}</span>
              <strong>{{
                formatTransactionFee(
                  transactionFeeHintForEndpoint(session.connection.toriiUrl),
                  t,
                )
              }}</strong>
            </p>
            <button
              type="button"
              :disabled="
                !stakingWritesSupported ||
                !canSubmit ||
                !pendingUnbonds.length ||
                !selectedFinalizeRequestId ||
                isActionBusy
              "
              @click="handleFinalizeUnbond"
            >
              {{ actionBusy === "finalize" ? t("Submitting…") : t("Withdraw") }}
            </button>
          </div>
        </section>
      </section>
    </div>

    <details class="staking-advanced technical-details">
      <summary>
        <span>{{ t("Operate a validator") }}</span>
        <small>{{ t("Staking details") }}</small>
      </summary>
      <section
        class="validator-operator-card"
        aria-labelledby="operator-heading"
      >
        <header class="staking-section-heading">
          <div>
            <h2 id="operator-heading">{{ t("Operate a validator") }}</h2>
            <p class="helper tight">
              {{
                t(
                  "Register this wallet as validator authority and stake its own XOR before joining consensus.",
                )
              }}
            </p>
          </div>
          <span
            class="status-pill"
            :class="selfValidatorRecord ? 'ok' : undefined"
          >
            {{
              selfValidatorRecord
                ? validatorStatusLabel(selfValidatorRecord)
                : t("Not registered")
            }}
          </span>
        </header>

        <div v-if="selfValidatorRecord" class="operator-status-grid">
          <div class="kv">
            <span class="kv-label">{{ t("Validator account") }}</span>
            <span class="kv-value mono">{{
              selfValidatorRecord.validator
            }}</span>
          </div>
          <div class="kv">
            <span class="kv-label">{{ t("Peer ID") }}</span>
            <span class="kv-value mono">{{
              selfValidatorRecord.peer_id || t("—")
            }}</span>
          </div>
          <div class="kv">
            <span class="kv-label">{{ t("Delegated stake") }}</span>
            <span class="kv-value"
              >{{ selfValidatorRecord.total_stake }}
              {{ stakeTokenSymbol }}</span
            >
          </div>
          <div class="kv">
            <span class="kv-label">{{ t("Fees / rewards pending") }}</span>
            <span class="kv-value">{{ pendingRewardTotalLabel }}</span>
          </div>
        </div>

        <div class="operator-detail-grid">
          <div class="operator-form-grid">
            <label>
              {{ t("Consensus peer ID") }}
              <input v-model.trim="operatorPeerId" type="text" />
            </label>
            <label>
              {{ t("Validator endpoint") }}
              <input v-model.trim="operatorEndpoint" type="text" />
            </label>
            <label>
              {{ t("Commission (bps)") }}
              <input
                v-model.trim="operatorCommissionBps"
                type="text"
                inputmode="numeric"
              />
            </label>
            <label>
              {{ t("Self stake (XOR)") }}
              <input
                v-model.trim="operatorSelfStake"
                type="text"
                inputmode="decimal"
              />
            </label>
          </div>
          <div class="staking-network-details">
            <label>
              {{ t("Reward epoch duration (hours)") }}
              <input
                v-model.trim="epochDurationHours"
                type="text"
                inputmode="decimal"
              />
            </label>
            <div class="kv">
              <span class="kv-label">{{ t("Alias") }}</span>
              <span class="kv-value">{{ laneContext?.alias || t("—") }}</span>
            </div>
            <div class="kv">
              <span class="kv-label">{{ t("Signer") }}</span>
              <span class="kv-value mono">{{
                stakerAccountId || t("Not configured")
              }}</span>
            </div>
            <div class="kv">
              <span class="kv-label">{{ t("Endpoint") }}</span>
              <span class="kv-value mono">{{
                session.connection.toriiUrl
              }}</span>
            </div>
          </div>
        </div>

        <details class="technical-details compact">
          <summary>{{ t("Validator registration payload") }}</summary>
          <pre class="staking-json-preview">{{ operatorPayloadPreview }}</pre>
        </details>

        <div class="operator-actions">
          <button
            class="secondary"
            type="button"
            :disabled="!selfValidatorRecord"
            @click="selectSelfValidator"
          >
            {{ t("Select my validator") }}
          </button>
          <button
            type="button"
            :disabled="
              !stakingWritesSupported || !canRegisterValidator || isActionBusy
            "
            @click="handleRegisterValidator"
          >
            {{
              actionBusy === "register" ? t("Submitting…") : t("Join consensus")
            }}
          </button>
        </div>
        <p class="transaction-fee-note">
          <span>{{ t("Fee") }}</span>
          <strong>{{
            formatTransactionFee(
              transactionFeeHintForEndpoint(session.connection.toriiUrl),
              t,
            )
          }}</strong>
        </p>
      </section>
    </details>
  </div>
</template>

<script setup lang="ts">
import { readWalletHoldings } from "@/utils/walletHoldings";
import { computed, ref, watch } from "vue";
import { useAppI18n } from "@/composables/useAppI18n";
import { AppButton, RouteHeaderAction } from "@/components/ui";
import {
  bondPublicLaneStake,
  claimPublicLaneRewards,
  fetchAccountAssets,
  finalizePublicLaneUnbond,
  getNexusPublicLaneRewards,
  getNexusPublicLaneStake,
  getNexusPublicLaneValidators,
  getNexusLifecycle,
  registerPublicLaneValidator,
} from "@/services/iroha";
import { useEndpointStore } from "@/stores/endpoint";
import { useSessionStore } from "@/stores/session";
import type {
  PublicLaneRewardsResponseView,
  PublicLaneStakeResponseView,
  PublicLaneValidatorRecordView,
} from "@/types/iroha";
import {
  chooseDefaultDataspaceId,
  compareDecimalStrings,
  collectDataspaceOptions,
  calculateRewardApyEstimate,
  extractValidatorCommissionBps,
  hasClaimableRewards as hasClaimableRewardsInList,
  pickDefaultValidator,
  readValidatorEndpoint,
  resolveRewardEpochSpan,
  resolveLaneForDataspace,
  sumDecimalAmounts,
  sumRewardAmounts,
  sumStakeShares,
  type DataspaceOption,
} from "@/utils/staking";
import { compactIdentifier, resolveToriiXorAsset } from "@/utils/assetId";
import { toUserFacingErrorMessage } from "@/utils/errorMessage";
import {
  appendTransactionFee,
  formatTransactionFee,
  transactionFeeHintForEndpoint,
} from "@/utils/transactionFee";
import { assertFinalizedSubmissionResult } from "@/utils/transactionFinality";

const session = useSessionStore();
const endpointStore = useEndpointStore();
const activeAccount = computed(() => session.activeAccount);
const { localeStore, t } = useAppI18n();

const loadingBootstrap = ref(false);
const loadingLaneData = ref(false);
const actionBusy = ref<"bond" | "finalize" | "claim" | "register" | null>(null);
const refreshGeneration = ref(0);
const laneRequestGeneration = ref(0);
const suppressValidatorReload = ref(false);

const statusMessage = ref("");
const actionMessage = ref("");
const errorMessage = ref("");

type ReadState = "idle" | "available" | "unavailable";

const dataspaceOptions = ref<DataspaceOption[]>([]);
const selectedDataspaceId = ref<string | null>(null);
const validators = ref<PublicLaneValidatorRecordView[]>([]);
const PROGRESSIVE_LIST_SIZE = 24;
const visibleValidatorCount = ref(PROGRESSIVE_LIST_SIZE);
const selectedValidator = ref("");
const validatorChooserOpen = ref(false);
const bondAmount = ref("");
const epochDurationHours = ref("24");
const operatorPeerId = ref("");
const operatorEndpoint = ref("");
const operatorCommissionBps = ref("");
const operatorSelfStake = ref("");
const selectedFinalizeRequestId = ref("");
const stakeTokenBalance = ref("0");
const stakeTokenSymbol = ref("XOR");

const stakeResponse = ref<PublicLaneStakeResponseView | null>(null);
const laneStakeResponse = ref<PublicLaneStakeResponseView | null>(null);
const rewardsResponse = ref<PublicLaneRewardsResponseView | null>(null);
const assetBalanceReadState = ref<ReadState>("idle");
const validatorsReadState = ref<ReadState>("idle");
const selectedStakeReadState = ref<ReadState>("idle");
const laneStakeReadState = ref<ReadState>("idle");
const rewardsReadState = ref<ReadState>("idle");
const assetBalanceError = ref("");
const validatorsError = ref("");
const selectedStakeError = ref("");
const laneStakeError = ref("");
const rewardsError = ref("");
const bootstrapContextKey = ref("");
const laneDataContextKey = ref("");

const stakerAccountId = computed(() => activeAccount.value?.accountId ?? "");
const laneContext = computed(() =>
  resolveLaneForDataspace(dataspaceOptions.value, selectedDataspaceId.value),
);
const laneId = computed(() => laneContext.value?.laneId ?? null);
const selfValidatorRecord = computed(() =>
  validators.value.find((entry) => entry.validator === stakerAccountId.value),
);
const selectedValidatorRecord = computed(() =>
  validators.value.find((entry) => entry.validator === selectedValidator.value),
);
const visibleValidators = computed(() =>
  validators.value.slice(0, visibleValidatorCount.value),
);
const hasMoreValidators = computed(
  () => visibleValidators.value.length < validators.value.length,
);
const showMoreValidators = () => {
  visibleValidatorCount.value = Math.min(
    visibleValidatorCount.value + PROGRESSIVE_LIST_SIZE,
    validators.value.length,
  );
};

// The automatic pick (`pickDefaultValidator`) is only called recommended
// when it is the lane's first active validator, never a fallback to an
// inactive one.
const recommendedValidator = computed(
  () =>
    validators.value.find((entry) => entry.status.type === "Active")
      ?.validator ?? "",
);
const selectedValidatorIsRecommended = computed(
  () =>
    Boolean(selectedValidator.value) &&
    selectedValidator.value === recommendedValidator.value,
);
const selectedValidatorLabel = computed(() => {
  if (selectedValidator.value) {
    return compactIdentifier(selectedValidator.value);
  }
  if (validatorsReadState.value === "available") {
    return t("None");
  }
  return validatorsReadState.value === "unavailable"
    ? t("Unavailable")
    : t("—");
});

const selectedStakeShare = computed(() => {
  if (
    !stakeResponse.value ||
    !stakerAccountId.value ||
    !selectedValidator.value
  ) {
    return null;
  }
  return (
    stakeResponse.value.items.find(
      (entry) =>
        entry.staker === stakerAccountId.value &&
        entry.validator === selectedValidator.value,
    ) ?? null
  );
});

const accountStakeShares = computed(() => {
  if (!laneStakeResponse.value || !stakerAccountId.value) {
    return [];
  }
  return laneStakeResponse.value.items.filter(
    (entry) => entry.staker === stakerAccountId.value,
  );
});

const bondedStakeForAccount = computed(() =>
  sumStakeShares(accountStakeShares.value),
);

const pendingUnbonds = computed(
  () => selectedStakeShare.value?.pending_unbonds ?? [],
);

const rewardsForAccount = computed(() => rewardsResponse.value?.items ?? []);
const exactStakeAssetDefinitionIds = computed(() => [
  session.connection.assetDefinitionId,
  ...rewardsForAccount.value.map((reward) => reward.asset),
]);
const pendingRewardTotal = computed(() =>
  sumRewardAmounts(rewardsForAccount.value),
);
const rewardEpochSpan = computed(() =>
  resolveRewardEpochSpan(rewardsForAccount.value),
);
const hasClaimableRewards = computed(() =>
  rewardsReadState.value === "available"
    ? hasClaimableRewardsInList(rewardsForAccount.value)
    : false,
);

const parsedEpochDurationHours = computed(() => {
  const parsed = Number(epochDurationHours.value.trim());
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 24;
});

const rewardApyEstimate = computed(() =>
  calculateRewardApyEstimate({
    rewards: rewardsForAccount.value,
    bondedAmount:
      bondedStakeForAccount.value > 0
        ? bondedStakeForAccount.value
        : (selectedStakeShare.value?.bonded ?? "0"),
    epochDurationHours: parsedEpochDurationHours.value,
  }),
);

const activeValidatorCount = computed(
  () =>
    validators.value.filter((entry) => entry.status.type === "Active").length,
);
const activeValidatorCountLabel = computed(() =>
  validatorsReadState.value === "available"
    ? String(activeValidatorCount.value)
    : t("Unavailable"),
);
const validatorCountLabel = computed(() =>
  validatorsReadState.value === "available"
    ? String(validators.value.length)
    : t("—"),
);

const totalLaneStake = computed(() =>
  sumDecimalAmounts(validators.value.map((entry) => entry.total_stake)),
);

const hasActiveLaneContext = computed(() =>
  Boolean(
    session.connection.toriiUrl &&
      session.connection.networkId &&
      activeAccount.value?.accountId &&
      laneId.value !== null &&
      !loadingBootstrap.value &&
      !loadingLaneData.value,
  ),
);

const canSubmit = computed(() =>
  Boolean(
    hasActiveLaneContext.value &&
      validatorsReadState.value === "available" &&
      selectedValidator.value,
  ),
);

const stakingWritesSupported = computed(
  () =>
    endpointStore.writeAllowed &&
    endpointStore.inspection?.features.stakingWrites.supported === true,
);

const stakingWritePrerequisite = computed(() => {
  if (endpointStore.state === "checking") {
    return t("Wait for endpoint capability inspection to finish.");
  }
  if (!endpointStore.writeAllowed) {
    return (
      endpointStore.diagnostic ||
      t("Writes are blocked until the endpoint identity is verified.")
    );
  }
  return t(
    "This endpoint does not advertise the required staking write operations.",
  );
});

const isActionBusy = computed(() => actionBusy.value !== null);

const hasBondableBalance = computed(() => {
  if (assetBalanceReadState.value !== "available") {
    return false;
  }
  try {
    return compareDecimalStrings(stakeTokenBalance.value, "0") > 0;
  } catch (_error) {
    return false;
  }
});

const canRegisterValidator = computed(() =>
  Boolean(
    hasActiveLaneContext.value &&
      activeAccount.value?.accountId &&
      operatorPeerId.value.trim() &&
      operatorSelfStake.value.trim() &&
      hasBondableBalance.value,
  ),
);

const formatDateTime = (value: number) =>
  new Intl.DateTimeFormat(localeStore.current, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));

const formatNumber = (value: number, maximumFractionDigits = 4) =>
  new Intl.NumberFormat(localeStore.current, {
    maximumFractionDigits,
  }).format(value);

const formatPercent = (value: number) =>
  new Intl.NumberFormat(localeStore.current, {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(value);

const stakeTokenBalanceLabel = computed(() =>
  assetBalanceReadState.value === "available"
    ? `${stakeTokenBalance.value} ${stakeTokenSymbol.value}`
    : t("Unavailable"),
);

const bondedStakeForAccountLabel = computed(() =>
  laneStakeReadState.value === "available"
    ? `${formatNumber(bondedStakeForAccount.value)} ${stakeTokenSymbol.value}`
    : t("Unavailable"),
);

const pendingRewardTotalLabel = computed(() =>
  rewardsReadState.value === "available"
    ? `${formatNumber(pendingRewardTotal.value)} ${stakeTokenSymbol.value}`
    : t("Unavailable"),
);

const rewardApyLabel = computed(() =>
  rewardsReadState.value !== "available" ||
  (laneStakeReadState.value !== "available" &&
    selectedStakeReadState.value !== "available")
    ? t("Unavailable")
    : rewardApyEstimate.value
      ? t("{value}%", {
          value: formatPercent(rewardApyEstimate.value.apyPercent),
        })
      : t("—"),
);

const rewardEpochSpanLabel = computed(() =>
  rewardsReadState.value === "available"
    ? rewardEpochSpan.value || t("—")
    : t("Unavailable"),
);

const selectedBondedStakeLabel = computed(() =>
  selectedStakeReadState.value === "available"
    ? `${selectedStakeShare.value?.bonded ?? t("0")} ${stakeTokenSymbol.value}`
    : t("Unavailable"),
);

const formatRewardEpoch = (epoch: number | null) =>
  epoch === null ? t("—") : String(epoch);

const formatValidatorCommission = (
  validator: PublicLaneValidatorRecordView,
) => {
  const commissionBps = extractValidatorCommissionBps(validator.metadata);
  if (commissionBps === null) {
    return t("—");
  }
  return t("{value}%", { value: formatPercent(commissionBps / 100) });
};

const validatorStatusClass = (validator: PublicLaneValidatorRecordView) => {
  if (validator.status.type === "Active") return "ok";
  if (["Slashed", "Jailed"].includes(validator.status.type)) return "error";
  return "";
};

const validatorStatusLabel = (validator: PublicLaneValidatorRecordView) => {
  switch (validator.status.type) {
    case "Active":
      return t("Active");
    case "PendingActivation":
      return t("Pending activation");
    case "Jailed":
      return t("Jailed");
    case "Exiting":
      return t("Exiting");
    case "Exited":
      return t("Exited");
    case "Slashed":
      return t("Slashed");
    default:
      return t("Unknown validator status: {status}", {
        status: validator.status.type || t("Unknown"),
      });
  }
};

const validatorNominatorCount = (validator: string) => {
  if (laneStakeReadState.value !== "available" || !laneStakeResponse.value) {
    return t("Unavailable");
  }
  return laneStakeResponse.value.items.filter((entry) => {
    if (entry.validator !== validator) {
      return false;
    }
    try {
      return compareDecimalStrings(entry.bonded, "0") > 0;
    } catch (_error) {
      return false;
    }
  }).length;
};

const validatorStakeShareLabel = (validator: PublicLaneValidatorRecordView) => {
  if (totalLaneStake.value <= 0) {
    return t("—");
  }
  const stake = Number(validator.total_stake);
  if (!Number.isFinite(stake) || stake < 0) {
    return t("—");
  }
  return t("{value}%", {
    value: formatPercent((stake / totalLaneStake.value) * 100),
  });
};

const selectValidator = (validator: string) => {
  selectedValidator.value = validator;
};

const selectSelfValidator = () => {
  if (selfValidatorRecord.value) {
    selectedValidator.value = selfValidatorRecord.value.validator;
  }
};

const operatorCommissionValue = () => {
  const raw = operatorCommissionBps.value.trim();
  if (!raw) {
    return null;
  }
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 10_000) {
    throw new Error(t("Commission must be a whole number from 0 to 10000."));
  }
  return parsed;
};

const operatorMetadata = computed(() => {
  const metadata: Record<string, unknown> = {};
  if (operatorEndpoint.value.trim()) {
    metadata.endpoint = operatorEndpoint.value.trim();
  }
  const commissionBps =
    operatorCommissionBps.value.trim() === ""
      ? null
      : Number(operatorCommissionBps.value.trim());
  if (
    commissionBps !== null &&
    Number.isInteger(commissionBps) &&
    commissionBps >= 0 &&
    commissionBps <= 10_000
  ) {
    metadata.commission_bps = commissionBps;
  }
  return metadata;
});

const operatorPayloadPreview = computed(() =>
  JSON.stringify(
    {
      lane_id: laneId.value,
      validator: stakerAccountId.value || null,
      stake_account: stakerAccountId.value || null,
      peer_id: operatorPeerId.value.trim() || null,
      initial_stake: operatorSelfStake.value.trim() || null,
      metadata: operatorMetadata.value,
    },
    null,
    2,
  ),
);

const toPositiveAmount = (value: string, label: string) => {
  const normalized = value.trim();
  if (!/^\d+(\.\d+)?$/.test(normalized) || /^0+(\.0+)?$/.test(normalized)) {
    throw new Error(t("{label} must be greater than zero.", { label }));
  }
  return normalized;
};

const enforceAmountWithinLimit = (
  amount: string,
  maxAmount: string,
  maxAmountLabel: string,
) => {
  if (compareDecimalStrings(amount, maxAmount) > 0) {
    throw new Error(
      t("Amount exceeds available {label} ({amount} {symbol}).", {
        label: maxAmountLabel,
        amount: maxAmount,
        symbol: stakeTokenSymbol.value,
      }),
    );
  }
};

const resetLaneState = () => {
  validators.value = [];
  selectedValidator.value = "";
  stakeResponse.value = null;
  laneStakeResponse.value = null;
  rewardsResponse.value = null;
  validatorsReadState.value = "idle";
  selectedStakeReadState.value = "idle";
  laneStakeReadState.value = "idle";
  rewardsReadState.value = "idle";
  validatorsError.value = "";
  selectedStakeError.value = "";
  laneStakeError.value = "";
  rewardsError.value = "";
  laneDataContextKey.value = "";
  selectedFinalizeRequestId.value = "";
};

const resetBootstrapState = () => {
  dataspaceOptions.value = [];
  selectedDataspaceId.value = null;
  stakeTokenBalance.value = "0";
  stakeTokenSymbol.value = "XOR";
  assetBalanceReadState.value = "idle";
  assetBalanceError.value = "";
  suppressValidatorReload.value = false;
  loadingLaneData.value = false;
  resetLaneState();
};

const loadLaneData = async () => {
  const toriiUrl = session.connection.toriiUrl;
  const accountId = stakerAccountId.value;
  const currentLaneId = laneId.value;
  if (!toriiUrl || !accountId || currentLaneId === null) {
    laneRequestGeneration.value += 1;
    resetLaneState();
    return;
  }

  const currentLaneContextKey = [
    toriiUrl,
    session.connection.networkId,
    session.connection.networkPrefix,
    accountId,
    currentLaneId,
  ].join("|");
  if (laneDataContextKey.value !== currentLaneContextKey) {
    resetLaneState();
    laneDataContextKey.value = currentLaneContextKey;
  }

  const requestGeneration = laneRequestGeneration.value + 1;
  laneRequestGeneration.value = requestGeneration;
  loadingLaneData.value = true;

  try {
    const [validatorsResult, rewardsResult] = await Promise.allSettled([
      getNexusPublicLaneValidators({
        toriiUrl,
        laneId: currentLaneId,
      }),
      getNexusPublicLaneRewards({
        toriiUrl,
        laneId: currentLaneId,
        account: accountId,
      }),
    ]);
    if (
      requestGeneration !== laneRequestGeneration.value ||
      session.connection.toriiUrl !== toriiUrl ||
      stakerAccountId.value !== accountId ||
      laneId.value !== currentLaneId
    ) {
      return;
    }

    if (validatorsResult.status === "fulfilled") {
      validators.value = validatorsResult.value.items;
      validatorsReadState.value = "available";
      validatorsError.value = "";
      const selectedOption = dataspaceOptions.value.find(
        (option) => option.dataspaceId === selectedDataspaceId.value,
      );
      if (selectedOption) {
        selectedOption.totalValidators = validatorsResult.value.items.length;
      }
    } else {
      validatorsReadState.value = "unavailable";
      validatorsError.value = toUserFacingErrorMessage(
        validatorsResult.reason,
        t("Failed to load lane validators."),
      );
    }

    if (rewardsResult.status === "fulfilled") {
      rewardsResponse.value = rewardsResult.value;
      rewardsReadState.value = "available";
      rewardsError.value = "";
    } else {
      rewardsReadState.value = "unavailable";
      rewardsError.value = toUserFacingErrorMessage(
        rewardsResult.reason,
        t("Failed to load pending rewards."),
      );
    }

    const nextValidator = pickDefaultValidator(
      validators.value,
      selectedValidator.value,
    );
    const [stakeResult, laneStakeResult] = await Promise.allSettled([
      nextValidator
        ? getNexusPublicLaneStake({
            toriiUrl,
            laneId: currentLaneId,
            validator: nextValidator,
          })
        : Promise.resolve(null),
      getNexusPublicLaneStake({
        toriiUrl,
        laneId: currentLaneId,
      }),
    ]);
    if (
      requestGeneration !== laneRequestGeneration.value ||
      session.connection.toriiUrl !== toriiUrl ||
      stakerAccountId.value !== accountId ||
      laneId.value !== currentLaneId
    ) {
      return;
    }

    suppressValidatorReload.value = nextValidator !== selectedValidator.value;
    selectedValidator.value = nextValidator;
    if (stakeResult.status === "fulfilled") {
      stakeResponse.value = stakeResult.value;
      selectedStakeReadState.value =
        nextValidator || validatorsReadState.value === "available"
          ? "available"
          : "unavailable";
      selectedStakeError.value =
        selectedStakeReadState.value === "available"
          ? ""
          : validatorsError.value;
    } else {
      selectedStakeReadState.value = "unavailable";
      selectedStakeError.value = toUserFacingErrorMessage(
        stakeResult.reason,
        t("Failed to load wallet stake."),
      );
    }
    if (laneStakeResult.status === "fulfilled") {
      laneStakeResponse.value = laneStakeResult.value;
      laneStakeReadState.value = "available";
      laneStakeError.value = "";
    } else {
      laneStakeReadState.value = "unavailable";
      laneStakeError.value = toUserFacingErrorMessage(
        laneStakeResult.reason,
        t("Failed to load lane stake."),
      );
    }
  } catch (error) {
    if (
      requestGeneration !== laneRequestGeneration.value ||
      session.connection.toriiUrl !== toriiUrl ||
      stakerAccountId.value !== accountId ||
      laneId.value !== currentLaneId
    ) {
      return;
    }
    validatorsReadState.value = "unavailable";
    validatorsError.value = toUserFacingErrorMessage(
      error,
      t("Failed to load lane validators."),
    );
  } finally {
    if (requestGeneration === laneRequestGeneration.value) {
      loadingLaneData.value = false;
    }
  }
};

const refresh = async () => {
  const toriiUrl = session.connection.toriiUrl;
  const accountId = activeAccount.value?.accountId;
  if (!toriiUrl || !accountId) {
    refreshGeneration.value += 1;
    laneRequestGeneration.value += 1;
    bootstrapContextKey.value = "";
    errorMessage.value = "";
    actionMessage.value = "";
    statusMessage.value = t("Set up network and wallet first.");
    resetBootstrapState();
    return;
  }

  const requestGeneration = refreshGeneration.value + 1;
  refreshGeneration.value = requestGeneration;
  laneRequestGeneration.value += 1;
  const currentBootstrapContextKey = [
    toriiUrl,
    session.connection.networkId,
    session.connection.networkPrefix,
    accountId,
    session.connection.assetDefinitionId,
  ].join("|");
  if (bootstrapContextKey.value !== currentBootstrapContextKey) {
    resetBootstrapState();
    bootstrapContextKey.value = currentBootstrapContextKey;
  }
  loadingBootstrap.value = true;
  errorMessage.value = "";
  actionMessage.value = "";

  try {
    const [lifecycleResult, accountAssetsResult] = await Promise.allSettled([
      getNexusLifecycle(toriiUrl),
      readWalletHoldings(
        (page) =>
          fetchAccountAssets({
            toriiUrl,
            networkId: session.connection.networkId,
            networkPrefix: session.connection.networkPrefix,
            accountId,
            ...page,
          }),
        () => requestGeneration === refreshGeneration.value,
      ),
    ]);
    if (
      requestGeneration !== refreshGeneration.value ||
      session.connection.toriiUrl !== toriiUrl ||
      activeAccount.value?.accountId !== accountId
    ) {
      return;
    }

    if (accountAssetsResult.status === "fulfilled") {
      const detectedStakeAsset = resolveToriiXorAsset(
        accountAssetsResult.value,
        exactStakeAssetDefinitionIds.value,
      );
      if (detectedStakeAsset) {
        stakeTokenBalance.value = detectedStakeAsset.quantity;
        stakeTokenSymbol.value = "XOR";
        assetBalanceReadState.value = "available";
        assetBalanceError.value = "";
      } else {
        assetBalanceReadState.value = "unavailable";
        assetBalanceError.value = t("Wallet stake balance is unavailable.");
      }
    } else {
      assetBalanceReadState.value = "unavailable";
      assetBalanceError.value = toUserFacingErrorMessage(
        accountAssetsResult.reason,
        t("Wallet stake balance is unavailable."),
      );
    }

    if (lifecycleResult.status === "rejected") {
      throw lifecycleResult.reason;
    }

    const options = collectDataspaceOptions(lifecycleResult.value);
    dataspaceOptions.value = options;
    selectedDataspaceId.value = chooseDefaultDataspaceId(
      options,
      selectedDataspaceId.value,
    );
    if (!options.length) {
      statusMessage.value = t("No public lanes found on this Torii endpoint.");
      resetLaneState();
      return;
    }

    // The unstaking limitation is stated once beside the Stake action, so a
    // successful load needs no status line.
    statusMessage.value =
      accountAssetsResult.status === "rejected"
        ? t("Wallet stake balance is unavailable.")
        : "";
    await loadLaneData();
  } catch (error) {
    if (
      requestGeneration !== refreshGeneration.value ||
      session.connection.toriiUrl !== toriiUrl ||
      activeAccount.value?.accountId !== accountId
    ) {
      return;
    }
    statusMessage.value = "";
    errorMessage.value = toUserFacingErrorMessage(
      error,
      t("Failed to load staking state."),
    );
  } finally {
    if (requestGeneration === refreshGeneration.value) {
      loadingBootstrap.value = false;
    }
  }
};

const handleDataspaceChange = () => {
  visibleValidatorCount.value = PROGRESSIVE_LIST_SIZE;
  selectedValidator.value = "";
  selectedFinalizeRequestId.value = "";
  loadLaneData();
};

const runAction = async (
  mode: "bond" | "finalize" | "claim" | "register",
  run: () => Promise<string>,
) => {
  if (!stakingWritesSupported.value) {
    actionMessage.value = "";
    errorMessage.value = stakingWritePrerequisite.value;
    return;
  }
  actionBusy.value = mode;
  errorMessage.value = "";
  actionMessage.value = "";
  try {
    const message = await run();
    actionMessage.value = message;
    await loadLaneData();
  } catch (error) {
    errorMessage.value = toUserFacingErrorMessage(error, t("Action failed."));
  } finally {
    actionBusy.value = null;
  }
};

const handleBond = () =>
  runAction("bond", async () => {
    if (!canSubmit.value || !activeAccount.value) {
      throw new Error(
        t("Connection, account, dataspace, and validator are required."),
      );
    }
    if (!hasBondableBalance.value) {
      throw new Error(
        t("No {symbol} balance available to stake.", {
          symbol: stakeTokenSymbol.value,
        }),
      );
    }
    const amount = toPositiveAmount(bondAmount.value, t("Amount"));
    enforceAmountWithinLimit(
      amount,
      stakeTokenBalance.value,
      t("stake balance"),
    );
    const result = await bondPublicLaneStake({
      toriiUrl: session.connection.toriiUrl,
      chainId: session.connection.chainId,
      networkId: session.connection.networkId,
      networkPrefix: session.connection.networkPrefix,
      laneId: laneId.value!,
      stakeAccountId: activeAccount.value.accountId,
      validator: selectedValidator.value,
      amount,
    });
    assertFinalizedSubmissionResult(result);
    bondAmount.value = "";
    return appendTransactionFee(
      t("Stake finalized in block {block}: {hash}", {
        block: result.finality.blockHeight,
        hash: result.hash,
      }),
      result,
      t,
      transactionFeeHintForEndpoint(session.connection.toriiUrl),
    );
  });

const handleRegisterValidator = () =>
  runAction("register", async () => {
    if (
      !hasActiveLaneContext.value ||
      !activeAccount.value ||
      laneId.value === null
    ) {
      throw new Error(
        t("Connection, account, dataspace, and validator are required."),
      );
    }
    const amount = toPositiveAmount(operatorSelfStake.value, t("Self stake"));
    enforceAmountWithinLimit(
      amount,
      stakeTokenBalance.value,
      t("stake balance"),
    );
    const commissionBps = operatorCommissionValue();
    const metadata: Record<string, unknown> = { ...operatorMetadata.value };
    if (commissionBps !== null) {
      metadata.commission_bps = commissionBps;
    }
    const result = await registerPublicLaneValidator({
      toriiUrl: session.connection.toriiUrl,
      chainId: session.connection.chainId,
      networkId: session.connection.networkId,
      networkPrefix: session.connection.networkPrefix,
      laneId: laneId.value,
      validatorAccountId: activeAccount.value.accountId,
      stakeAccountId: activeAccount.value.accountId,
      peerId: operatorPeerId.value,
      selfStake: amount,
      metadata,
    });
    assertFinalizedSubmissionResult(result);
    operatorSelfStake.value = "";
    selectedValidator.value = activeAccount.value.accountId;
    return appendTransactionFee(
      t("Validator registration finalized in block {block}: {hash}", {
        block: result.finality.blockHeight,
        hash: result.hash,
      }),
      result,
      t,
      transactionFeeHintForEndpoint(session.connection.toriiUrl),
    );
  });

const handleFinalizeUnbond = () =>
  runAction("finalize", async () => {
    if (
      !canSubmit.value ||
      !activeAccount.value ||
      !selectedFinalizeRequestId.value
    ) {
      throw new Error(t("Select an unstake request first."));
    }
    const result = await finalizePublicLaneUnbond({
      toriiUrl: session.connection.toriiUrl,
      chainId: session.connection.chainId,
      networkId: session.connection.networkId,
      networkPrefix: session.connection.networkPrefix,
      laneId: laneId.value!,
      stakeAccountId: activeAccount.value.accountId,
      validator: selectedValidator.value,
      requestId: selectedFinalizeRequestId.value,
    });
    assertFinalizedSubmissionResult(result);
    return appendTransactionFee(
      t("Withdrawal finalized in block {block}: {hash}", {
        block: result.finality.blockHeight,
        hash: result.hash,
      }),
      result,
      t,
      transactionFeeHintForEndpoint(session.connection.toriiUrl),
    );
  });

const handleClaimRewards = () =>
  runAction("claim", async () => {
    if (!canSubmit.value || !activeAccount.value) {
      throw new Error(t("Connection, account, and validator are required."));
    }
    if (!hasClaimableRewards.value) {
      throw new Error(t("No pending rewards available to claim."));
    }
    const result = await claimPublicLaneRewards({
      toriiUrl: session.connection.toriiUrl,
      chainId: session.connection.chainId,
      networkId: session.connection.networkId,
      networkPrefix: session.connection.networkPrefix,
      laneId: laneId.value!,
      stakeAccountId: activeAccount.value.accountId,
    });
    assertFinalizedSubmissionResult(result);
    return appendTransactionFee(
      t("Reward claim finalized in block {block}: {hash}", {
        block: result.finality.blockHeight,
        hash: result.hash,
      }),
      result,
      t,
      transactionFeeHintForEndpoint(session.connection.toriiUrl),
    );
  });

watch(
  () =>
    [
      session.connection.toriiUrl,
      session.connection.networkId,
      session.connection.networkPrefix,
      stakerAccountId.value,
      laneId.value,
    ].join("|"),
  () => {
    visibleValidatorCount.value = PROGRESSIVE_LIST_SIZE;
  },
  { flush: "sync" },
);

watch(
  () => validators.value.map((entry) => entry.validator).join("|"),
  () => {
    visibleValidatorCount.value = Math.min(
      Math.max(PROGRESSIVE_LIST_SIZE, visibleValidatorCount.value),
      Math.max(PROGRESSIVE_LIST_SIZE, validators.value.length),
    );
  },
  { flush: "sync" },
);

watch(
  selfValidatorRecord,
  (record) => {
    if (!record) {
      return;
    }
    if (!operatorPeerId.value.trim() && record.peer_id) {
      operatorPeerId.value = record.peer_id;
    }
    if (!operatorEndpoint.value.trim()) {
      operatorEndpoint.value = readValidatorEndpoint(record.metadata);
    }
    if (!operatorCommissionBps.value.trim()) {
      const commissionBps = extractValidatorCommissionBps(record.metadata);
      if (commissionBps !== null) {
        operatorCommissionBps.value = String(commissionBps);
      }
    }
  },
  { immediate: true },
);

watch(
  selectedValidator,
  async (next, previous) => {
    if (suppressValidatorReload.value) {
      suppressValidatorReload.value = false;
      return;
    }
    const toriiUrl = session.connection.toriiUrl;
    const accountId = stakerAccountId.value;
    const currentLaneId = laneId.value;
    if (
      !next ||
      next === previous ||
      !toriiUrl ||
      !accountId ||
      currentLaneId === null
    ) {
      return;
    }
    const requestGeneration = laneRequestGeneration.value + 1;
    laneRequestGeneration.value = requestGeneration;
    loadingLaneData.value = true;
    stakeResponse.value = null;
    selectedStakeReadState.value = "idle";
    selectedStakeError.value = "";
    try {
      const nextStakeResponse = await getNexusPublicLaneStake({
        toriiUrl,
        laneId: currentLaneId,
        validator: next,
      });
      if (
        requestGeneration !== laneRequestGeneration.value ||
        session.connection.toriiUrl !== toriiUrl ||
        stakerAccountId.value !== accountId ||
        laneId.value !== currentLaneId ||
        selectedValidator.value !== next
      ) {
        return;
      }
      stakeResponse.value = nextStakeResponse;
      selectedStakeReadState.value = "available";
      selectedStakeError.value = "";
    } catch (error) {
      if (
        requestGeneration !== laneRequestGeneration.value ||
        session.connection.toriiUrl !== toriiUrl ||
        stakerAccountId.value !== accountId ||
        laneId.value !== currentLaneId ||
        selectedValidator.value !== next
      ) {
        return;
      }
      selectedStakeReadState.value = "unavailable";
      selectedStakeError.value = toUserFacingErrorMessage(
        error,
        t("Failed to load wallet stake."),
      );
    } finally {
      if (requestGeneration === laneRequestGeneration.value) {
        loadingLaneData.value = false;
      }
    }
  },
  { flush: "post" },
);

watch(
  pendingUnbonds,
  (items) => {
    if (!items.length) {
      selectedFinalizeRequestId.value = "";
      return;
    }
    const stillExists = items.some(
      (item) => item.request_id === selectedFinalizeRequestId.value,
    );
    if (!stillExists) {
      selectedFinalizeRequestId.value = items[0].request_id;
    }
  },
  { immediate: true },
);

watch(
  () => [
    session.connection.toriiUrl,
    session.connection.networkId,
    session.connection.networkPrefix,
    session.connection.assetDefinitionId,
    activeAccount.value?.accountId,
  ],
  () => {
    refresh();
  },
  { immediate: true },
);
</script>

<style scoped>
.npos-workspace {
  display: grid;
  position: relative;
  z-index: 1;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;
}

.staking-overview {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(280px, 1fr);
  gap: 24px;
  align-items: start;
}

.staking-command-card,
.staking-summary-card,
.validator-operator-card {
  min-width: 0;
}

.staking-command-card,
.staking-summary-card {
  display: grid;
  align-content: start;
  gap: 18px;
  padding: clamp(18px, 2.4vw, 28px);
  border: 1px solid var(--frost-border);
  border-radius: 22px;
  box-shadow: var(--shadow-raised);
}

.staking-command-card {
  background: var(--frost-panel);
  -webkit-backdrop-filter: var(--frost-filter-panel);
  backdrop-filter: var(--frost-filter-panel);
}

.staking-summary-card {
  background: var(--frost-panel-raised);
  -webkit-backdrop-filter: var(--frost-filter-panel);
  backdrop-filter: var(--frost-filter-panel);
}

.staking-summary-card h2,
.staking-section-heading h2,
.staking-section-heading h3,
.staking-withdraw h3 {
  margin: 0;
}

.staking-summary-card h2 {
  font-size: 1.05rem;
}

.staking-section-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
}

.staking-section-heading h3,
.staking-withdraw h3 {
  font-size: 0.95rem;
}

.staking-write-prerequisite {
  margin: 0;
}

/* Stake: amount first, then the action, then who receives the stake. */

.stake-form {
  display: grid;
  gap: 12px;
  min-width: 0;
}

.amount-field-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
  align-items: end;
}

.stake-amount-field,
.finalize-select {
  display: grid;
  gap: 8px;
  min-width: 0;
  margin: 0;
}

.stake-amount-field {
  color: var(--color-text-strong);
  font-weight: 700;
}

.stake-amount-field input,
.finalize-select select {
  width: 100%;
  min-width: 0;
}

.stake-amount-field input {
  min-height: 52px;
  font-size: clamp(1.15rem, 2vw, 1.4rem);
  font-variant-numeric: tabular-nums;
}

.amount-max {
  min-width: 64px;
  min-height: 52px;
  background: transparent;
  box-shadow: none;
}

.stake-available {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
  margin: 0;
  color: var(--iroha-muted);
  font-size: 0.85rem;
}

.stake-available strong {
  color: var(--color-text-strong);
  font-variant-numeric: tabular-nums;
}

.staking-action-footer,
.operator-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.staking-action-footer .transaction-fee-note,
.validator-operator-card > .transaction-fee-note {
  margin: 0;
}

.stake-submit {
  min-width: 10rem;
  min-height: 48px;
}

.stake-validator {
  display: grid;
  gap: 14px;
  min-width: 0;
  padding-top: 16px;
  border-top: 1px solid var(--panel-border);
}

.stake-validator-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  margin: 0;
}

.stake-validator-summary {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  min-width: 0;
}

.stake-validator-label,
.stake-validator-note,
.stake-validator-separator {
  color: var(--iroha-muted);
  font-size: 0.85rem;
}

.stake-validator-name {
  overflow-wrap: anywhere;
}

.stake-validator-change {
  min-height: 44px;
  padding: 0 4px;
  border: 0;
  background: transparent;
  box-shadow: none;
  color: var(--iroha-accent);
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.stake-validator-change:hover:not(:disabled),
.stake-validator-change:active:not(:disabled) {
  color: var(--color-accent-strong);
  background: transparent;
  box-shadow: none;
  transform: none;
}

.stake-validator-chooser {
  display: grid;
  gap: 16px;
  min-width: 0;
}

.staking-context-card {
  display: grid;
  grid-template-columns: minmax(200px, 1fr) minmax(0, 1fr);
  gap: 16px;
  align-items: end;
}

.staking-context-control {
  min-width: 0;
  display: grid;
  gap: 7px;
}

.staking-context-control select {
  width: 100%;
  min-width: 0;
}

.staking-context-control label {
  color: var(--iroha-muted);
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.staking-context-facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  border-radius: 14px;
  background: var(--color-surface-inset);
  box-shadow: var(--shadow-inset);
  overflow: hidden;
}

.staking-context-facts .kv {
  min-width: 0;
  padding: 4px 16px;
}

.staking-context-facts .kv + .kv {
  border-inline-start: 1px solid var(--panel-border);
}

.staking-count {
  min-width: 32px;
  padding: 5px 8px;
  border: 1px solid var(--panel-border);
  border-radius: 999px;
  color: var(--iroha-muted);
  font-size: 0.76rem;
  text-align: center;
}

.validator-list {
  display: grid;
  max-height: 420px;
  overflow: auto;
  border: 1px solid var(--panel-border);
  border-radius: 14px;
  background: var(--color-surface-inset);
  box-shadow: var(--shadow-inset);
}

.staking-list-actions {
  display: flex;
  justify-content: center;
}

.validator-row {
  display: grid;
  gap: 12px;
  width: 100%;
  min-height: 92px;
  padding: 16px 18px;
  border: 0;
  border-bottom: 1px solid var(--panel-border);
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  color: inherit;
  text-align: start;
  transition: background 160ms ease;
}

.validator-row:last-child {
  border-bottom: 0;
}

.validator-row:hover:not(:disabled),
.validator-row:focus-visible {
  background: var(--surface-soft);
  transform: none;
}

.validator-row.selected {
  background: color-mix(in srgb, var(--iroha-accent) 9%, transparent);
  box-shadow: inset 3px 0 0 var(--iroha-accent);
}

.validator-row-main {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.validator-row-main strong,
.validator-peer {
  overflow-wrap: anywhere;
}

.validator-peer {
  color: var(--iroha-muted);
  font-size: 0.72rem;
}

.validator-row-data {
  display: flex;
  align-items: center;
  gap: 10px 16px;
  flex-wrap: wrap;
  color: inherit;
  font-size: 0.78rem;
}

.validator-row-data > span:not(.status-pill) {
  display: grid;
  gap: 2px;
}

.validator-row-data small {
  color: var(--iroha-muted);
  font-size: 0.66rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.staking-empty {
  margin: 12px 0;
  color: var(--iroha-muted);
  text-align: center;
}

.validator-inspector-heading {
  margin: 0;
  color: var(--iroha-muted);
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.validator-inspector-facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr));
  gap: 4px 12px;
  margin: 0;
  padding: 6px 4px;
  border: 1px solid var(--panel-border);
  border-radius: 14px;
  background: var(--color-surface-inset);
  box-shadow: var(--shadow-inset);
}

.validator-inspector-facts > div {
  min-width: 0;
  padding: 8px 12px;
}

.validator-inspector-facts dt {
  color: var(--iroha-muted);
  font-size: 0.68rem;
  font-weight: 700;
  text-transform: uppercase;
}

.validator-inspector-facts dd {
  margin: 5px 0 0;
  overflow-wrap: anywhere;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.stake-unstake-note {
  margin: 0;
}

.staking-messages:empty {
  display: none;
}

/* Your stake: totals, rewards, and withdrawals only when one exists. */

.staking-summary-list {
  display: grid;
  margin: 0;
}

.staking-stat {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 16px;
  min-width: 0;
  padding: 12px 0;
  border-bottom: 1px solid var(--panel-border);
}

.staking-stat dt {
  color: var(--iroha-muted);
  font-size: 0.8rem;
  font-weight: 700;
}

.staking-stat dd {
  margin: 0;
  overflow-wrap: anywhere;
  font-size: 1.05rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-align: end;
}

.staking-rewards-card,
.staking-withdraw {
  display: grid;
  gap: 14px;
  min-width: 0;
}

.staking-reward-details-body {
  display: grid;
  gap: 12px;
}

.rewards-table-wrap {
  max-height: 220px;
  border: 1px solid var(--panel-border);
  border-radius: 12px;
}

.staking-withdraw {
  padding-top: 16px;
  border-top: 1px solid var(--panel-border);
}

/* Validator operation stays behind its own closed disclosure. */

.staking-advanced {
  margin-top: 0;
  border-color: var(--frost-border);
  border-radius: 18px;
  background: var(--frost-panel-raised);
  box-shadow: var(--shadow-control);
  -webkit-backdrop-filter: var(--frost-filter-panel);
  backdrop-filter: var(--frost-filter-panel);
}

.staking-advanced > summary small {
  color: var(--iroha-muted);
  font-size: 0.72rem;
  font-weight: 500;
  letter-spacing: 0;
  text-transform: none;
}

.validator-operator-card {
  display: grid;
  gap: 20px;
  padding-top: 8px;
}

.operator-status-grid,
.operator-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.operator-detail-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(280px, 0.75fr);
  gap: 24px;
  align-items: start;
}

.staking-network-details {
  display: grid;
  gap: 12px;
  padding-inline-start: 24px;
  border-inline-start: 1px solid var(--panel-border);
}

.staking-json-preview {
  max-height: 220px;
  overflow: auto;
  margin: 12px 0 0;
  padding: 12px;
  border: 1px solid var(--panel-border);
  border-radius: 12px;
  background: var(--surface-soft);
  color: inherit;
  font-size: 0.78rem;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.helper {
  margin-top: 10px;
  color: var(--iroha-muted);
  font-size: 0.85rem;
}

.helper.tight {
  margin-top: 4px;
}

.message {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 12px;
  font-size: 0.85rem;
}

.message.success {
  border: 1px solid color-mix(in srgb, var(--qs-success) 40%, transparent);
  background: var(--qs-success-soft);
  color: var(--qs-success);
}

.message.error {
  border: 1px solid color-mix(in srgb, var(--qs-danger) 42%, transparent);
  background: var(--qs-danger-soft);
  color: var(--qs-danger);
}

.mono {
  font-family:
    ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono",
    "Courier New", monospace;
  font-size: 0.8rem;
  unicode-bidi: plaintext;
}

@media (max-width: 1120px) {
  .staking-overview,
  .operator-detail-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .staking-network-details {
    padding: 20px 0 0;
    border-inline-start: 0;
    border-top: 1px solid var(--panel-border);
  }
}

@media (min-width: 901px) and (max-height: 760px) {
  .npos-workspace,
  .staking-overview {
    gap: 12px;
  }

  .staking-command-card,
  .staking-summary-card {
    gap: 12px;
    padding-block: 16px;
  }

  .staking-status-message {
    display: none;
  }

  .stake-validator {
    padding-top: 12px;
  }

  .validator-list {
    max-height: 330px;
  }

  .validator-row {
    min-height: 76px;
    padding-block: 11px;
  }

  .validator-inspector-facts > div {
    padding-block: 9px;
  }

  .staking-stat {
    padding-block: 8px;
  }
}

@media (max-width: 760px) {
  .staking-action-footer,
  .operator-actions {
    align-items: stretch;
    flex-direction: column;
  }

  .staking-context-card {
    grid-template-columns: minmax(0, 1fr);
  }

  .staking-command-card,
  .staking-summary-card {
    padding-inline: 18px;
  }

  .operator-actions button,
  .staking-action-footer button {
    width: 100%;
  }
}

@media (max-width: 520px) {
  .validator-row-data {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .amount-field-row,
  .operator-status-grid,
  .operator-form-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .amount-max {
    width: 100%;
  }
}
</style>
