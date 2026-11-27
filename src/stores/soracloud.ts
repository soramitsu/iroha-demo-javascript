import { defineStore } from "pinia";
import {
  getSoraCloudHfLeaseStatus,
  joinSoraCloudHfLease,
  leaveSoraCloudHfLease,
  renewSoraCloudHfLease,
} from "@/services/iroha";
import type {
  SoraCloudHfLeaseStatusResponseView,
  SoraCloudStorageClassView,
  TransactionSubmissionResult,
} from "@/types/iroha";
import {
  normalizeSoraCloudHfLeaseSelector,
  SORACLOUD_HF_LEASE_CLIENT_CAPABILITIES,
  SORACLOUD_STORAGE_KEY,
  validateSoraCloudBaseFee,
  validateSoraCloudLeaseAssetDefinitionId,
  validateSoraCloudServiceName,
} from "@/utils/soracloud";

export { SORACLOUD_STORAGE_KEY } from "@/utils/soracloud";

export interface SoraCloudHfLeaseReadInput {
  toriiUrl: string;
  networkId: string;
  networkPrefix: number;
  accountId: string;
  repoId: string;
  revision: string;
  storageClass: SoraCloudStorageClassView;
  leaseTermMs: number;
}

export interface SoraCloudHfLeaseWriteInput extends SoraCloudHfLeaseReadInput {
  chainId: string;
}

export interface SoraCloudHfLeaseJoinInput extends SoraCloudHfLeaseWriteInput {
  serviceName: string;
  apartmentName: string | null;
  leaseAssetDefinitionId: string;
  baseFee: string;
}

export interface SoraCloudHfLeaseLeaveInput extends SoraCloudHfLeaseWriteInput {
  serviceName: string | null;
  apartmentName: string | null;
}

export type SoraCloudHfLeaseRenewInput = SoraCloudHfLeaseJoinInput;

interface SoraCloudState {
  hydrated: boolean;
  loading: boolean;
  mutating: boolean;
  contextKey: string;
  status: SoraCloudHfLeaseStatusResponseView | null;
  error: string;
  mutationError: string;
  lastMutation: TransactionSubmissionResult | null;
  generation: number;
}

const initialState = (): SoraCloudState => ({
  hydrated: false,
  loading: false,
  mutating: false,
  contextKey: "",
  status: null,
  error: "",
  mutationError: "",
  lastMutation: null,
  generation: 0,
});

const messageFromError = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message.trim() ? error.message : fallback;

const contextKeyFor = (input: SoraCloudHfLeaseReadInput): string =>
  [
    input.toriiUrl.trim(),
    input.networkId.trim(),
    String(input.networkPrefix),
    input.accountId.trim(),
    input.repoId.trim(),
    input.revision.trim(),
    input.storageClass,
    String(input.leaseTermMs),
  ].join("\u001f");

const exactReadInput = (
  input: SoraCloudHfLeaseReadInput,
): SoraCloudHfLeaseReadInput => ({
  toriiUrl: input.toriiUrl,
  networkId: input.networkId,
  networkPrefix: input.networkPrefix,
  accountId: input.accountId,
  repoId: input.repoId,
  revision: input.revision,
  storageClass: input.storageClass,
  leaseTermMs: input.leaseTermMs,
});

const assertReadContext = (input: SoraCloudHfLeaseReadInput): void => {
  if (!input.toriiUrl.trim()) {
    throw new Error("Torii endpoint is required for SoraCloud.");
  }
  if (!input.networkId.trim()) {
    throw new Error("NetworkId is required for SoraCloud.");
  }
  if (!Number.isInteger(input.networkPrefix)) {
    throw new Error("Network prefix is required for SoraCloud.");
  }
  if (!input.accountId.trim()) {
    throw new Error("A saved wallet account is required for SoraCloud.");
  }
  normalizeSoraCloudHfLeaseSelector({
    repoId: input.repoId,
    revision: input.revision,
    storageClass: input.storageClass,
    leaseTermMs: input.leaseTermMs,
    accountId: input.accountId,
  });
};

const assertWriteContext = (input: SoraCloudHfLeaseWriteInput): void => {
  assertReadContext(input);
  if (!input.chainId.trim()) {
    throw new Error("Stable chainId is required for SoraCloud mutations.");
  }
};

const assertJoinInput = (input: SoraCloudHfLeaseJoinInput): void => {
  assertWriteContext(input);
  if (!validateSoraCloudServiceName(input.serviceName)) {
    throw new Error(
      "Service name must use exact canonical Iroha Name spelling.",
    );
  }
  if (
    input.apartmentName !== null &&
    !validateSoraCloudServiceName(input.apartmentName)
  ) {
    throw new Error(
      "Apartment name must be null or use exact canonical Iroha Name spelling.",
    );
  }
  if (!validateSoraCloudLeaseAssetDefinitionId(input.leaseAssetDefinitionId)) {
    throw new Error(
      "Lease asset definition must be a canonical Base58 asset definition ID.",
    );
  }
  if (!validateSoraCloudBaseFee(input.baseFee)) {
    throw new Error("Base fee must be a canonical positive Quantity string.");
  }
};

const unavailableMutationError = (operation: "leave" | "renew"): Error =>
  new Error(
    `SoraCloud HF lease ${operation} is unavailable: ${SORACLOUD_HF_LEASE_CLIENT_CAPABILITIES.unavailableReason}`,
  );

export const useSoraCloudStore = defineStore("soracloud", {
  state: initialState,
  actions: {
    hydrate() {
      localStorage.removeItem(SORACLOUD_STORAGE_KEY);
      this.hydrated = true;
    },
    clear() {
      const hydrated = this.hydrated;
      this.$patch({ ...initialState(), hydrated });
    },
    activateContext(input: SoraCloudHfLeaseReadInput) {
      const nextKey = contextKeyFor(input);
      if (nextKey === this.contextKey) {
        return;
      }
      this.generation += 1;
      this.contextKey = nextKey;
      this.loading = false;
      this.mutating = false;
      this.status = null;
      this.error = "";
      this.mutationError = "";
      this.lastMutation = null;
    },
    async refreshLeaseStatus(input: SoraCloudHfLeaseReadInput) {
      assertReadContext(input);
      this.activateContext(input);
      const generation = this.generation + 1;
      this.generation = generation;
      this.loading = true;
      this.error = "";
      try {
        const status = await getSoraCloudHfLeaseStatus(exactReadInput(input));
        if (generation !== this.generation) {
          return null;
        }
        this.status = status;
        return status;
      } catch (error) {
        if (generation !== this.generation) {
          return null;
        }
        this.status = null;
        this.error = messageFromError(
          error,
          "Could not load the exact SoraCloud HF lease.",
        );
        return null;
      } finally {
        if (generation === this.generation) {
          this.loading = false;
        }
      }
    },
    async joinLease(input: SoraCloudHfLeaseJoinInput) {
      assertJoinInput(input);
      this.activateContext(input);
      this.mutating = true;
      this.mutationError = "";
      this.lastMutation = null;
      try {
        const result = await joinSoraCloudHfLease(input);
        this.lastMutation = result;
        await this.refreshLeaseStatus(input);
        return result;
      } catch (error) {
        this.mutationError = messageFromError(
          error,
          "SoraCloud HF lease join failed.",
        );
        throw error;
      } finally {
        this.mutating = false;
      }
    },
    async leaveLease(input: SoraCloudHfLeaseLeaveInput) {
      assertWriteContext(input);
      if (!SORACLOUD_HF_LEASE_CLIENT_CAPABILITIES.leave) {
        const error = unavailableMutationError("leave");
        this.mutationError = error.message;
        throw error;
      }
      return leaveSoraCloudHfLease(input);
    },
    async renewLease(input: SoraCloudHfLeaseRenewInput) {
      assertJoinInput(input);
      if (!SORACLOUD_HF_LEASE_CLIENT_CAPABILITIES.renew) {
        const error = unavailableMutationError("renew");
        this.mutationError = error.message;
        throw error;
      }
      return renewSoraCloudHfLease(input);
    },
  },
});
