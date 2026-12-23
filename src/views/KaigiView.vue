<template>
  <div class="kaigi-layout">
    <p class="sr-only" role="status" aria-live="polite">{{ statusMessage }}</p>

    <InlineAlert v-if="errorMessage" tone="danger" class="kaigi-error">
      {{ errorMessage }}
    </InlineAlert>
    <InlineAlert v-if="hostSignalPollFailed" tone="warning">
      {{ t("Connection error") }} · {{ t("Waiting for signal") }}
    </InlineAlert>

    <section
      v-if="showCallStage"
      class="kaigi-call"
      :aria-label="meetingDisplayTitle"
    >
      <div
        class="kaigi-stage"
        :class="[
          `is-${stageStatus}`,
          { 'has-remote': remoteTileActive, 'has-invite': showInviteCard },
        ]"
      >
        <video
          ref="remoteVideoRef"
          class="kaigi-remote-video"
          :class="{ 'is-visible': remoteTileActive && remoteVideoVisible }"
          autoplay
          playsinline
        ></video>
        <div
          v-if="remoteTileActive && !remoteVideoVisible"
          class="kaigi-remote-placeholder"
        >
          <span class="kaigi-avatar kaigi-avatar-large" aria-hidden="true">{{
            remoteInitials
          }}</span>
        </div>
        <span
          v-if="remoteTileActive"
          class="kaigi-tile-label kaigi-remote-label"
        >
          {{ remoteDisplayName }}
        </span>

        <div class="kaigi-self-view" :class="{ 'is-pip': remoteTileActive }">
          <video
            ref="localVideoRef"
            :class="{ 'is-visible': localVideoLive }"
            autoplay
            muted
            playsinline
          ></video>
          <div v-if="!localVideoLive" class="kaigi-self-placeholder">
            <span class="kaigi-avatar" aria-hidden="true">{{
              participantInitials
            }}</span>
          </div>
          <span class="kaigi-tile-label">
            <AppIcon v-if="!audioEnabled" name="micOff" />
            {{ t("You") }}
          </span>
        </div>

        <header class="kaigi-stage-bar">
          <div class="kaigi-stage-title">
            <strong>{{ meetingDisplayTitle }}</strong>
            <span v-if="elapsedLabel" class="kaigi-stage-clock">{{
              elapsedLabel
            }}</span>
          </div>
          <span class="kaigi-stage-status" :class="`is-${stageStatus}`">
            <span class="ui-status-dot" aria-hidden="true"></span>
            {{ stageStatusLabel }}
          </span>
        </header>

        <div
          v-if="stageStatus === 'starting' || stageStatus === 'joining'"
          class="kaigi-stage-message"
        >
          <span class="ui-progress-spinner" aria-hidden="true"></span>
          <h2>
            {{
              stageStatus === "starting"
                ? t("Setting up your meeting")
                : meetingDisplayTitle
            }}
          </h2>
          <p>
            {{
              stageStatus === "starting"
                ? t("Creating a secure meeting link on the network…")
                : t("Sending your reply to the host…")
            }}
          </p>
        </div>
        <div v-else-if="showInviteCard" class="kaigi-invite-card">
          <h2>{{ t("Your meeting is ready") }}</h2>
          <p>
            {{
              t(
                "Share this link with your guest. They connect automatically while you keep Kaigi open.",
              )
            }}
          </p>
          <input
            class="kaigi-invite-link"
            :value="hostInviteDeepLink"
            name="kaigiInviteLink"
            readonly
            spellcheck="false"
            translate="no"
            :aria-label="t('Invite link')"
            @focus="selectInputText"
          />
          <button
            type="button"
            class="kaigi-copy-link"
            data-ui-primary-action
            @click="copyInviteLink"
          >
            <AppIcon :name="inviteLinkCopied ? 'check' : 'copy'" />
            {{ inviteLinkCopied ? t("Link copied") : t("Copy invite link") }}
          </button>
        </div>
        <div
          v-else-if="stageStatus === 'connecting'"
          class="kaigi-stage-message is-compact"
        >
          <span class="ui-progress-spinner" aria-hidden="true"></span>
          <p>{{ t("Connecting to {name}…", { name: remoteDisplayName }) }}</p>
        </div>
        <div
          v-else-if="stageStatus === 'failed'"
          class="kaigi-stage-message is-compact"
        >
          <p>
            {{ t("The connection was lost. Leave the meeting and try again.") }}
          </p>
        </div>
      </div>

      <div
        class="kaigi-controls"
        role="toolbar"
        :aria-label="t('Call controls')"
      >
        <div class="kaigi-controls-group">
          <button
            type="button"
            class="kaigi-control"
            :class="{ 'is-off': !audioEnabled }"
            @click="toggleAudio"
          >
            <AppIcon :name="audioEnabled ? 'mic' : 'micOff'" />
            <span>{{ audioEnabled ? t("Mute") : t("Unmute") }}</span>
          </button>
          <button
            type="button"
            class="kaigi-control"
            :class="{ 'is-off': !videoEnabled }"
            :disabled="mediaBusy || !peerConnection"
            @click="toggleVideo"
          >
            <AppIcon :name="videoEnabled ? 'camera' : 'cameraOff'" />
            <span>{{ videoEnabled ? t("Stop video") : t("Start video") }}</span>
          </button>
          <button
            type="button"
            class="kaigi-control"
            :class="{ 'is-active': deviceSettingsOpen }"
            :aria-expanded="deviceSettingsOpen"
            @click="deviceSettingsOpen = !deviceSettingsOpen"
          >
            <AppIcon name="settings" />
            <span>{{ t("Settings") }}</span>
          </button>
        </div>
        <button
          type="button"
          class="kaigi-leave"
          :disabled="signalBusy"
          @click="hangUp"
        >
          <AppIcon name="phone" />
          <span>{{
            endsMeetingForEveryone ? t("End meeting") : t("Leave")
          }}</span>
        </button>
      </div>

      <div
        v-if="deviceSettingsOpen"
        ref="stageSettingsRef"
        class="kaigi-stage-settings"
      >
        <KaigiDeviceSettings
          v-model:video-device-id="selectedVideoDeviceId"
          v-model:audio-device-id="selectedAudioDeviceId"
          :video-devices="videoInputDevices"
          :audio-devices="audioInputDevices"
          :auto-video-device-id="AUTO_VIDEO_DEVICE_ID"
          :disabled="busy"
          @change="handleMediaDeviceSelectionChange"
          @refresh="refreshMediaDevicesWithStatus"
          @find-camera="findWorkingCamera"
        />
        <p v-if="mediaNotice" class="helper">{{ mediaNotice }}</p>
        <details class="kaigi-details">
          <summary>{{ t("Connection details") }}</summary>
          <div class="kaigi-kpis">
            <div v-if="currentMeetingCode" class="kv">
              <span class="kv-label">{{ t("Meeting code") }}</span>
              <span class="kv-value mono">{{ currentMeetingCode }}</span>
            </div>
            <div class="kv">
              <span class="kv-label">{{ t("Peer connection") }}</span>
              <span class="kv-value mono">{{ peerConnectionState }}</span>
            </div>
            <div class="kv">
              <span class="kv-label">{{ t("ICE connection") }}</span>
              <span class="kv-value mono">{{ iceConnectionState }}</span>
            </div>
            <div class="kv">
              <span class="kv-label">{{ t("ICE gathering") }}</span>
              <span class="kv-value mono">{{ iceGatheringState }}</span>
            </div>
            <div class="kv">
              <span class="kv-label">{{ t("Signaling") }}</span>
              <span class="kv-value mono">{{ signalingState }}</span>
            </div>
          </div>
        </details>
        <details v-if="meetingReceipt" class="kaigi-details">
          <summary>{{ t("Transaction details") }}</summary>
          <p class="helper kaigi-receipt">{{ meetingReceipt }}</p>
        </details>
      </div>
    </section>

    <section
      v-else
      class="card kaigi-precall"
      :class="{ 'is-green-room': parsedInvite }"
    >
      <div v-if="!parsedInvite" class="kaigi-precall-main kaigi-lobby">
        <header class="kaigi-hero">
          <span class="kaigi-hero-icon" aria-hidden="true">
            <AppIcon name="kaigi" />
          </span>
          <h2>{{ t("Meet with anyone") }}</h2>
          <p class="helper">
            {{
              t(
                "Start a video call and share the link. Your guest joins with one click.",
              )
            }}
          </p>
        </header>

        <InlineAlert
          v-if="meetingAvailabilityNotice"
          :tone="meetingAvailabilityNotice.tone"
          :title="meetingAvailabilityNotice.title"
          class="kaigi-availability"
        >
          {{ meetingAvailabilityNotice.body }}
          <template v-if="meetingAvailabilityNotice.manual" #action>
            <button
              type="button"
              class="secondary"
              @click="openManualConnection"
            >
              {{ t("Connect manually") }}
            </button>
          </template>
        </InlineAlert>

        <div class="kaigi-start">
          <button
            type="button"
            class="kaigi-new-meeting"
            data-ui-primary-action
            :disabled="busy || !canUseAutomaticKaigi"
            @click="createMeetingLink"
          >
            <AppIcon name="kaigi" />
            {{ t("New meeting") }}
          </button>
          <p v-if="canUseAutomaticKaigi" class="kaigi-fee">
            {{ formattedMeetingFee }}
          </p>
        </div>

        <div class="kaigi-divider" role="separator">
          <span>{{ t("or") }}</span>
        </div>

        <form class="kaigi-join" @submit.prevent="loadInviteFromInput">
          <label class="kaigi-join-label" for="kaigi-invite-input">
            {{ t("Join with an invite link") }}
          </label>
          <div class="kaigi-join-row">
            <input
              id="kaigi-invite-input"
              v-model="inviteInput"
              name="kaigiInvite"
              type="text"
              autocomplete="off"
              spellcheck="false"
              translate="no"
              :placeholder="t('Paste invite link')"
              @paste="handleInvitePaste"
            />
            <button
              type="submit"
              class="secondary"
              :disabled="busy || !inviteInput.trim()"
            >
              {{ t("Join") }}
            </button>
          </div>
        </form>

        <details class="kaigi-details kaigi-options">
          <summary>{{ t("Meeting options") }}</summary>
          <div class="kaigi-options-body">
            <label>
              {{ t("Meeting title") }}
              <input
                v-model="meetingTitle"
                name="kaigiMeetingTitle"
                :placeholder="t('Optional')"
              />
            </label>
            <label class="kaigi-check">
              <input v-model="scheduleForLater" type="checkbox" />
              {{ t("Schedule for later") }}
            </label>
            <label v-if="scheduleForLater">
              {{ t("Scheduled start") }}
              <input
                v-model="scheduledStartInput"
                name="kaigiScheduledStart"
                type="datetime-local"
                step="60"
                :max="latestScheduledStartInput"
              />
            </label>
          </div>
        </details>

        <div v-if="statusMessage || meetingReceipt" class="kaigi-status">
          <p v-if="statusMessage" class="helper kaigi-status-copy">
            {{ statusMessage }}
          </p>
          <details v-if="meetingReceipt" class="kaigi-details">
            <summary>{{ t("Transaction details") }}</summary>
            <p class="helper kaigi-receipt">{{ meetingReceipt }}</p>
          </details>
        </div>
      </div>

      <div v-else class="kaigi-precall-main kaigi-green-room">
        <p class="section-label">{{ t("Ready to join?") }}</p>
        <h2 class="kaigi-green-room-title">
          {{ parsedInvite.title || t("Untitled meeting") }}
        </h2>
        <p class="kaigi-green-room-host">
          {{
            t("Hosted by {name}", {
              name: parsedInvite.hostDisplayName || t("Host"),
            })
          }}
        </p>
        <p v-if="inviteStartsLater" class="helper">
          {{ t("Starts {time}", { time: parsedInviteStartLabel }) }}
        </p>

        <InlineAlert v-if="inviteExpired" tone="warning">
          {{ t("This meeting invite has expired.") }}
        </InlineAlert>
        <InlineAlert
          v-else-if="meetingAvailabilityNotice"
          :tone="meetingAvailabilityNotice.tone"
          :title="meetingAvailabilityNotice.title"
          class="kaigi-availability"
        >
          {{ meetingAvailabilityNotice.body }}
          <template v-if="meetingAvailabilityNotice.manual" #action>
            <button
              type="button"
              class="secondary"
              @click="openManualConnection"
            >
              {{ t("Connect manually") }}
            </button>
          </template>
        </InlineAlert>

        <div class="kaigi-green-room-actions">
          <button
            type="button"
            class="kaigi-join-now"
            data-ui-primary-action
            :disabled="busy || inviteExpired || !inviteCanUseAutomaticJoin"
            @click="joinLoadedMeeting"
          >
            {{ t("Join now") }}
          </button>
          <button
            type="button"
            class="secondary"
            :disabled="signalBusy"
            @click="cancelInvite"
          >
            {{ t("Cancel") }}
          </button>
        </div>
        <p v-if="inviteCanUseAutomaticJoin" class="kaigi-fee">
          {{ formattedMeetingFee }}
        </p>

        <details class="kaigi-details">
          <summary>{{ t("Meeting details") }}</summary>
          <div class="kaigi-kpis">
            <div class="kv">
              <span class="kv-label">{{ t("Meeting code") }}</span>
              <span class="kv-value mono">{{ parsedInvite.meetingCode }}</span>
            </div>
            <div v-if="parsedInvite.hostAccountId" class="kv">
              <span class="kv-label">{{ t("Host wallet") }}</span>
              <span class="kv-value mono">{{
                parsedInvite.hostAccountId
              }}</span>
            </div>
            <div class="kv">
              <span class="kv-label">{{ t("Scheduled start") }}</span>
              <span class="kv-value">{{ parsedInviteStartLabel }}</span>
            </div>
            <div class="kv">
              <span class="kv-label">{{ t("Expires") }}</span>
              <span class="kv-value">{{ parsedInviteExpiryLabel }}</span>
            </div>
          </div>
        </details>
      </div>

      <aside class="kaigi-preview">
        <div class="kaigi-preview-frame" :class="{ 'is-live': localVideoLive }">
          <video
            ref="localVideoRef"
            :class="{ 'is-visible': localVideoLive }"
            autoplay
            muted
            playsinline
          ></video>
          <div v-if="!localVideoLive" class="kaigi-preview-placeholder">
            <span
              v-if="mediaBusy"
              class="ui-progress-spinner"
              aria-hidden="true"
            ></span>
            <span v-else class="kaigi-avatar" aria-hidden="true">{{
              participantInitials
            }}</span>
            <span class="kaigi-preview-caption">{{ previewCaption }}</span>
            <button
              v-if="!localStream && !mediaBusy"
              type="button"
              class="secondary kaigi-preview-start"
              @click="startCameraPreview"
            >
              {{ t("Start video") }}
            </button>
          </div>
          <div class="kaigi-preview-controls">
            <button
              type="button"
              class="kaigi-round-control"
              :class="{ 'is-off': !videoEnabled }"
              :disabled="mediaBusy"
              :aria-label="videoEnabled ? t('Stop video') : t('Start video')"
              :title="videoEnabled ? t('Stop video') : t('Start video')"
              @click="toggleVideo"
            >
              <AppIcon :name="videoEnabled ? 'camera' : 'cameraOff'" />
            </button>
            <button
              type="button"
              class="kaigi-round-control"
              :class="{ 'is-active': deviceSettingsOpen }"
              :aria-label="t('Settings')"
              :title="t('Settings')"
              :aria-expanded="deviceSettingsOpen"
              @click="deviceSettingsOpen = !deviceSettingsOpen"
            >
              <AppIcon name="settings" />
            </button>
          </div>
        </div>
        <div v-if="mediaNotice" class="kaigi-media-notice" role="status">
          <p class="helper">{{ mediaNotice }}</p>
          <button
            type="button"
            class="secondary"
            :disabled="busy"
            @click="retryLocalMedia"
          >
            {{ t("Try again") }}
          </button>
        </div>
        <KaigiDeviceSettings
          v-if="deviceSettingsOpen"
          v-model:video-device-id="selectedVideoDeviceId"
          v-model:audio-device-id="selectedAudioDeviceId"
          :video-devices="videoInputDevices"
          :audio-devices="audioInputDevices"
          :auto-video-device-id="AUTO_VIDEO_DEVICE_ID"
          :disabled="busy"
          @change="handleMediaDeviceSelectionChange"
          @refresh="refreshMediaDevicesWithStatus"
          @find-camera="findWorkingCamera"
        />
        <label class="kaigi-name-field">
          {{ t("Your name") }}
          <input
            v-model="participantNameDraft"
            name="kaigiParticipantName"
            autocomplete="nickname"
            :placeholder="defaultParticipantName"
          />
        </label>
      </aside>
    </section>

    <section v-if="!showCallStage" class="card kaigi-signal-card">
      <details
        class="kaigi-advanced"
        :open="advancedSignalsOpen"
        @toggle="handleAdvancedSignalsToggle"
      >
        <summary class="kaigi-advanced-summary">
          <span class="kaigi-advanced-copy">
            <span class="kaigi-advanced-title">{{
              t("Connect manually")
            }}</span>
            <span class="helper">
              {{
                t(
                  "No network access? Exchange connection packets by copy and paste instead.",
                )
              }}
            </span>
          </span>
          <span class="kaigi-advanced-caret" aria-hidden="true"></span>
        </summary>
        <div class="kaigi-advanced-body">
          <ol class="kaigi-manual-steps">
            <li v-if="!parsedInvite">
              {{
                t(
                  "To start: create an offer packet, send it, then paste their answer packet below.",
                )
              }}
            </li>
            <li>
              {{
                t(
                  "To join: paste their offer packet below, then create an answer packet and send it back.",
                )
              }}
            </li>
          </ol>
          <div class="actions-inline kaigi-signal-actions">
            <button
              v-if="!parsedInvite"
              type="button"
              :disabled="busy"
              @click="createManualOfferPacket"
            >
              {{
                manualAction === "offer"
                  ? t("Creating manual offer…")
                  : t("Create manual offer packet")
              }}
            </button>
            <button
              type="button"
              :class="{ secondary: !parsedInvite }"
              :disabled="busy"
              @click="createManualAnswerPacket"
            >
              {{
                manualAction === "answer"
                  ? t("Creating manual answer…")
                  : t("Create manual answer packet")
              }}
            </button>
            <button
              v-if="!parsedInvite"
              type="button"
              class="secondary"
              :disabled="busy"
              @click="applyAnswerPacket"
            >
              {{
                manualAction === "apply"
                  ? t("Applying remote answer…")
                  : t("Apply answer packet")
              }}
            </button>
            <button
              type="button"
              class="secondary"
              :disabled="!outgoingPacket"
              @click="copyOutgoingPacket"
            >
              {{ t("Copy packet") }}
            </button>
            <button
              type="button"
              class="secondary"
              @click="pasteIncomingPacket"
            >
              {{ t("Paste from clipboard") }}
            </button>
            <button type="button" class="secondary" @click="clearPackets">
              {{ t("Clear packets") }}
            </button>
          </div>

          <div class="kaigi-packet-grid">
            <label class="kaigi-packet-field">
              {{ t("Outgoing packet") }}
              <textarea
                :value="outgoingPacket"
                name="kaigiOutgoingPacket"
                autocomplete="off"
                readonly
                rows="10"
                spellcheck="false"
                translate="no"
              ></textarea>
            </label>
            <label class="kaigi-packet-field">
              {{ t("Remote packet") }}
              <textarea
                v-model="incomingPacket"
                name="kaigiIncomingPacket"
                autocomplete="off"
                rows="10"
                spellcheck="false"
                translate="no"
              ></textarea>
            </label>
          </div>
        </div>
      </details>
    </section>
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  inject,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
} from "vue";
import { routerKey } from "vue-router";
import { useAppI18n } from "@/composables/useAppI18n";
import AppIcon from "@/components/AppIcon.vue";
import KaigiDeviceSettings from "@/components/kaigi/KaigiDeviceSettings.vue";
import { InlineAlert } from "@/components/ui";
import {
  createKaigiMeeting,
  endKaigiMeeting,
  generateKaigiSignalKeyPair,
  getKaigiCall,
  joinKaigiMeeting,
  pollKaigiMeetingSignals,
} from "@/services/iroha";
import { useEndpointStore } from "@/stores/endpoint";
import { useKaigiStore } from "@/stores/kaigi";
import { useSessionStore } from "@/stores/session";
import { getPublicAccountId } from "@/utils/accountId";
import {
  buildEndpointIdentityScope,
  getTrustedEndpointIdentityScopeInput,
  type EndpointIdentityScopeInput,
} from "@/utils/endpointScope";
import type {
  KaigiMeetingView,
  KaigiMeetingSignalRecord,
  KaigiSignalKeyPair,
} from "@/types/iroha";
import type { UiTone } from "@/types/ui";
import {
  buildKaigiSignalEnvelope,
  mergeKaigiRemoteTrackIntoStream,
  normalizeKaigiParticipantId,
  parseKaigiSignalInput,
  stringifyKaigiSignalEnvelope,
  type ParsedKaigiSignalInput,
} from "@/utils/kaigi";
import {
  buildKaigiCallId,
  buildKaigiInvite,
  buildKaigiInviteDeepLink,
  computeKaigiMeetingExpiryMs,
  createKaigiInviteSecretBase64Url,
  createKaigiMeetingCode,
  isKaigiMeetingExpired,
  parseKaigiInviteInput,
  requireCurrentKaigiMeetingProfile,
  type KaigiInvite,
} from "@/utils/kaigiInvite";
import {
  sanitizeErrorMessage,
  toUserFacingErrorMessage,
} from "@/utils/errorMessage";
import {
  appendTransactionFee,
  formatTransactionFee,
  transactionFeeHintForEndpoint,
} from "@/utils/transactionFee";
import { assertFinalizedSubmissionResult } from "@/utils/transactionFinality";

const DEFAULT_ROOM_ID = "sakura-room";
const ICE_GATHERING_TIMEOUT_MS = 7_000;
const HOST_SIGNAL_POLL_INTERVAL_MS = 5_000;
const DEFAULT_KAIGI_CALL_DOMAIN = "kaigi.universal";
const COPY_FEEDBACK_MS = 2_000;
const CALL_CLOCK_INTERVAL_MS = 1_000;
const REMOTE_VIDEO_WATCH_INTERVAL_MS = 1_000;
const REMOTE_VIDEO_STALL_MS = 2_500;
type LoadedKaigiInvite = {
  callId: string;
  inviteSecretBase64Url?: string;
  meetingCode: string;
  title?: string;
  hostAccountId?: string;
  hostDisplayName?: string;
  hostParticipantId?: string;
  hostKaigiPublicKeyBase64Url: string;
  scheduledStartMs: number;
  expiresAtMs: number;
  createdAtMs: number;
  live: boolean;
  ended?: boolean;
  endedAtMs?: number;
  offerDescription: {
    type: "offer";
    sdp: string;
  };
};
const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  {
    urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"],
  },
];
const LOCAL_PREVIEW_READY_TIMEOUT_MS = 4_000;
const LOCAL_PREVIEW_PLAY_ATTEMPT_TIMEOUT_MS = 750;
const AUTO_VIDEO_DEVICE_ID = "__kaigi_auto_camera__";
const PREVIEW_NOT_READY_ERROR_NAME = "PreviewNotReadyError";

type MediaDeviceChoice = {
  deviceId: string;
  label: string;
};
type MediaErrorKind =
  | "permission"
  | "no-device"
  | "preview"
  | "unavailable"
  | "unknown";
type PeerRole = "offer" | "answer";
type ManualAction = "offer" | "answer" | "apply";
type StageStatus =
  | "starting"
  | "joining"
  | "waiting"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "failed";
type MeetingAvailabilityNotice = {
  tone: UiTone;
  title: string;
  body: string;
  manual: boolean;
};

const padDateTimePart = (value: number) => String(value).padStart(2, "0");

const formatDateTimeLocalInput = (value: number) => {
  const date = new Date(value);
  return (
    [
      date.getFullYear(),
      padDateTimePart(date.getMonth() + 1),
      padDateTimePart(date.getDate()),
    ].join("-") +
    `T${padDateTimePart(date.getHours())}:${padDateTimePart(date.getMinutes())}`
  );
};

const toInitials = (name: string) => {
  const letters = name
    .trim()
    .split(/\s+/u)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "");
  return letters.join("").toLocaleUpperCase() || "?";
};

const session = useSessionStore();
const kaigiStore = useKaigiStore();
const endpointStore = useEndpointStore();
// The router is optional so the view stays mountable in isolation.
const router = inject(routerKey, null);
const { d, t } = useAppI18n();
const activeAccount = computed(() => session.activeAccount);
const activeAccountDisplayId = computed(() =>
  getPublicAccountId(activeAccount.value, session.connection.networkPrefix),
);
const activeEndpointIdentity = computed<EndpointIdentityScopeInput | null>(
  () => {
    const inspection = endpointStore.inspection;
    if (!endpointStore.writeAllowed || !inspection) {
      return null;
    }
    try {
      const configuredScope = buildEndpointIdentityScope({
        toriiUrl: session.connection.toriiUrl,
        observedNetworkId: session.connection.networkId,
        observedNetworkPrefix: session.connection.networkPrefix,
      });
      const inspectedExpectedScope = buildEndpointIdentityScope({
        toriiUrl: inspection.toriiUrl,
        observedNetworkId: inspection.expected.networkId ?? "",
        observedNetworkPrefix: inspection.expected.networkPrefix,
      });
      if (
        configuredScope.origin !== inspectedExpectedScope.origin ||
        configuredScope.networkId !== inspectedExpectedScope.networkId ||
        configuredScope.networkPrefix !== inspectedExpectedScope.networkPrefix
      ) {
        return null;
      }
    } catch {
      return null;
    }
    return getTrustedEndpointIdentityScopeInput(inspection);
  },
);
const activeEndpointScope = computed(() =>
  activeEndpointIdentity.value
    ? buildEndpointIdentityScope(activeEndpointIdentity.value)
    : null,
);
const kaigiRuntimeContextKey = computed(() =>
  [
    session.connection.toriiUrl.trim(),
    session.connection.networkId.trim(),
    session.connection.networkPrefix,
    activeAccount.value?.accountId ?? "",
  ].join("|"),
);

const callMode = ref<"start" | "join">("start");
const meetingTitle = ref("");
const inviteInput = ref("");
const participantNameDraft = ref("");
const scheduleForLater = ref(false);
const scheduledStartInput = ref(formatDateTimeLocalInput(Date.now()));
const hostMeetingCallId = ref("");
const hostMeetingCode = ref("");
const hostMeetingLive = ref(false);
const hostInviteDeepLink = ref("");
const hostInviteSecretBase64Url = ref("");
const hostMeetingKeys = shallowRef<KaigiSignalKeyPair | null>(null);
const hostMeetingCreatedAtMs = ref(0);
const hostMeetingExpiresAtMs = ref(0);
const manualRoomId = ref(DEFAULT_ROOM_ID);
const parsedInvite = shallowRef<LoadedKaigiInvite | null>(null);
const advancedSignalsOpen = ref(false);
const lastAutoAppliedAnswerPacket = ref("");
const meetingStarting = ref(false);
const guestJoining = ref(false);
const remoteAnswerApplied = ref(false);
const hadRemoteConnection = ref(false);
const inviteLinkCopied = ref(false);
const deviceSettingsOpen = ref(false);
const manualAction = ref<ManualAction | null>(null);
const meetingReceipt = ref("");
const callConnectedAtMs = ref(0);
const clockNowMs = ref(Date.now());
/** Last whole minute at which a call created now would still be open. */
const latestScheduledStartInput = computed(() =>
  formatDateTimeLocalInput(computeKaigiMeetingExpiryMs(clockNowMs.value) - 1),
);
const remoteVideoMuted = ref(false);
const remoteVideoStalled = ref(false);
const remoteTrackRevision = ref(0);

const localVideoRef = ref<HTMLVideoElement | null>(null);
const remoteVideoRef = ref<HTMLVideoElement | null>(null);
const stageSettingsRef = ref<HTMLElement | null>(null);
const localStream = shallowRef<MediaStream | null>(null);
const remoteStream = shallowRef<MediaStream | null>(null);
const peerConnection = shallowRef<RTCPeerConnection | null>(null);

const outgoingPacket = ref("");
const incomingPacket = ref("");
const remoteParticipantName = ref("");
const statusMessage = ref("");
const errorMessage = ref("");
const hostSignalPollFailed = ref(false);
// Off until the participant turns them on; see createPeerConnection.
const audioEnabled = ref(false);
const videoEnabled = ref(false);
const mediaBusy = ref(false);
const mediaDeviceRefreshBusy = ref(false);
const signalBusy = ref(false);
const videoInputDevices = ref<MediaDeviceChoice[]>([]);
const audioInputDevices = ref<MediaDeviceChoice[]>([]);
const selectedVideoDeviceId = ref(AUTO_VIDEO_DEVICE_ID);
const selectedAudioDeviceId = ref("");
const lastMediaErrorKind = ref<MediaErrorKind | null>(null);
const activeMediaVideoLabel = ref("");
const activeMediaAudioLabel = ref("");
const signalingState = ref<RTCSignalingState | "idle" | "closed">("idle");
const iceGatheringState = ref<RTCIceGatheringState | "idle">("idle");
const iceConnectionState = ref<RTCIceConnectionState | "idle">("idle");
const peerConnectionState = ref<RTCPeerConnectionState | "idle" | "closed">(
  "idle",
);

let hostSignalPollBusy = false;
let hostSignalPollTimerId: number | null = null;
let hostSignalContextVersion = 0;
let hostSignalCursor: string | undefined;
const seenHostSignalHashes = new Set<string>();
let copyFeedbackTimerId: number | null = null;
let callClockTimerId: number | null = null;
let currentRemoteVideoTrack: MediaStreamTrack | null = null;
let remoteVideoWatchTimerId: number | null = null;
let inviteClockTimerId: number | null = null;
let operationVersion = 0;
let inviteRequestVersion = 0;
let inviteLookupPending = false;
let mediaVersion = 0;
let disposed = false;

// Promises from media permissions, WebRTC and Torii cannot all be aborted.
// A canceled view must never publish their late results into a new call.
class CancelledKaigiOperation extends Error {}
const captureOperationContext = () => {
  const version = operationVersion;
  const context = kaigiRuntimeContextKey.value;
  return () =>
    !disposed &&
    version === operationVersion &&
    context === kaigiRuntimeContextKey.value;
};
const beginOperationContext = () => {
  operationVersion += 1;
  inviteLookupPending = false;
  return captureOperationContext();
};
const captureInviteContext = () => {
  const requestVersion = ++inviteRequestVersion;
  inviteLookupPending = true;
  const isCurrent = captureOperationContext();
  return () => isCurrent() && requestVersion === inviteRequestVersion;
};
const captureMediaContext = () => {
  const isCurrent = captureOperationContext();
  const version = mediaVersion;
  return () => isCurrent() && version === mediaVersion;
};
const requireCurrentOperation = (isCurrent: () => boolean) => {
  if (!isCurrent()) throw new CancelledKaigiOperation();
};
const invalidatePendingOperations = () => {
  operationVersion += 1;
  inviteLookupPending = false;
  statusMessage.value = "";
  errorMessage.value = "";
  meetingReceipt.value = "";
  mediaBusy.value = false;
  mediaDeviceRefreshBusy.value = false;
  signalBusy.value = false;
  meetingStarting.value = false;
  guestJoining.value = false;
  manualAction.value = null;
};

const defaultParticipantName = computed(
  () =>
    activeAccount.value?.displayName ||
    activeAccount.value?.accountId ||
    activeAccountDisplayId.value ||
    t("Guest"),
);
const participantName = computed(
  () => participantNameDraft.value.trim() || defaultParticipantName.value,
);
const participantId = computed(() =>
  normalizeKaigiParticipantId(participantName.value),
);
const participantInitials = computed(() => toInitials(participantName.value));
const remoteDisplayName = computed(
  () => remoteParticipantName.value || t("Remote participant"),
);
const remoteInitials = computed(() => toInitials(remoteDisplayName.value));
const walletIdentity = computed(() => activeAccountDisplayId.value);
const busy = computed(
  () => mediaBusy.value || mediaDeviceRefreshBusy.value || signalBusy.value,
);
const callStageActive = ref(false);
const showCallStage = computed(
  () =>
    meetingStarting.value ||
    guestJoining.value ||
    hostMeetingLive.value ||
    callStageActive.value ||
    peerConnectionState.value === "connected",
);
const isLiveWallet = computed(() =>
  Boolean(activeAccount.value && !activeAccount.value.localOnly),
);
const canUseAutomaticKaigi = computed(
  () =>
    isLiveWallet.value &&
    endpointStore.writeAllowed &&
    endpointStore.inspection?.features.kaigiMeetings.supported === true,
);
const meetingAvailabilityNotice = computed<MeetingAvailabilityNotice | null>(
  () => {
    if (canUseAutomaticKaigi.value) {
      return null;
    }
    if (!isLiveWallet.value) {
      return {
        tone: "warning",
        title: t("Meeting links need a live wallet"),
        body: t(
          "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.",
        ),
        manual: true,
      };
    }
    if (endpointStore.state !== "ready") {
      return {
        tone: "neutral",
        title: t("Checking the network…"),
        body: t("Meetings will be available once the network check finishes."),
        manual: false,
      };
    }
    if (!endpointStore.writeAllowed) {
      return {
        tone: "warning",
        title: t("Network not verified"),
        body:
          endpointStore.diagnostic ||
          t(
            "Meeting links are paused until the network identity is verified. You can still connect manually.",
          ),
        manual: true,
      };
    }
    return {
      tone: "warning",
      title: t("Meeting links are unavailable on this network"),
      body: t(
        "This network does not support Kaigi meetings yet. You can still connect manually.",
      ),
      manual: true,
    };
  },
);
const formattedMeetingFee = computed(() =>
  formatTransactionFee(
    transactionFeeHintForEndpoint(session.connection.toriiUrl),
    t,
  ),
);
const inviteExpired = computed(() =>
  parsedInvite.value
    ? isKaigiMeetingExpired(parsedInvite.value, clockNowMs.value)
    : false,
);
const inviteCanUseAutomaticJoin = computed(
  () => Boolean(parsedInvite.value?.live) && canUseAutomaticKaigi.value,
);
const inviteStartsLater = computed(
  () =>
    Boolean(parsedInvite.value) &&
    (parsedInvite.value?.scheduledStartMs ?? 0) > clockNowMs.value + 60_000,
);
const currentMeetingCode = computed(
  () => hostMeetingCode.value || parsedInvite.value?.meetingCode || "",
);
const currentRoomId = computed(
  () =>
    hostMeetingCallId.value ||
    parsedInvite.value?.callId ||
    manualRoomId.value ||
    DEFAULT_ROOM_ID,
);
const meetingDisplayTitle = computed(
  () =>
    (callMode.value === "join"
      ? parsedInvite.value?.title
      : meetingTitle.value.trim()) || t("Untitled meeting"),
);
const endsMeetingForEveryone = computed(
  () => callMode.value === "start" && hostMeetingLive.value,
);
const showInviteCard = computed(
  () =>
    hostMeetingLive.value &&
    !meetingStarting.value &&
    !remoteAnswerApplied.value &&
    Boolean(hostInviteDeepLink.value),
);
const remoteTileActive = computed(
  () => hadRemoteConnection.value || peerConnectionState.value === "connected",
);
const remoteVideoVisible = computed(() => {
  void remoteTrackRevision.value;
  return (
    Boolean(remoteStream.value?.getVideoTracks().length) &&
    !remoteVideoMuted.value &&
    !remoteVideoStalled.value
  );
});
const localVideoLive = computed(
  () =>
    videoEnabled.value && Boolean(localStream.value?.getVideoTracks().length),
);
const stageStatus = computed<StageStatus>(() => {
  if (meetingStarting.value) {
    return "starting";
  }
  if (guestJoining.value) {
    return "joining";
  }
  if (peerConnectionState.value === "connected") {
    return "connected";
  }
  if (peerConnectionState.value === "failed") {
    return "failed";
  }
  if (peerConnectionState.value === "disconnected") {
    return hadRemoteConnection.value ? "reconnecting" : "connecting";
  }
  return showInviteCard.value ? "waiting" : "connecting";
});
const stageStatusLabel = computed(() => {
  switch (stageStatus.value) {
    case "starting":
      return t("Starting meeting…");
    case "joining":
      return t("Joining meeting…");
    case "waiting":
      return t("Waiting");
    case "connected":
      return t("Connected");
    case "reconnecting":
      return t("Reconnecting…");
    case "failed":
      return t("Disconnected");
    default:
      return t("Connecting…");
  }
});
const elapsedLabel = computed(() => {
  if (!callConnectedAtMs.value) {
    return "";
  }
  const totalSeconds = Math.max(
    0,
    Math.floor((clockNowMs.value - callConnectedAtMs.value) / 1_000),
  );
  const hours = Math.floor(totalSeconds / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;
  const clock = `${padDateTimePart(minutes)}:${padDateTimePart(seconds)}`;
  return hours ? `${hours}:${clock}` : clock;
});
const parsedInviteStartLabel = computed(() =>
  parsedInvite.value
    ? d(parsedInvite.value.scheduledStartMs, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "",
);
const parsedInviteExpiryLabel = computed(() =>
  parsedInvite.value
    ? d(parsedInvite.value.expiresAtMs, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "",
);
const previewCaption = computed(() => {
  if (mediaBusy.value) {
    return t("Finding camera");
  }
  return videoEnabled.value ? t("Camera preview") : t("Camera off");
});
const mediaNotice = computed(() => {
  switch (lastMediaErrorKind.value) {
    case "permission":
      return t(
        "Allow Camera and Microphone for this app in System Settings, then retry.",
      );
    case "preview":
      return t(
        "No working camera produced video. Close apps using the camera, then find a working camera again.",
      );
    case "no-device":
      return t("No camera or microphone device was found.");
    default:
      return "";
  }
});

watch([localVideoRef, localStream], ([videoElement, stream]) => {
  if (!videoElement) {
    return;
  }
  videoElement.srcObject = stream;
  if (stream) {
    void videoElement.play().catch(() => {});
  }
});

watch([remoteVideoRef, remoteStream], ([videoElement, stream]) => {
  if (!videoElement) {
    return;
  }
  videoElement.srcObject = stream;
  if (stream) {
    void videoElement.play().catch(() => {});
  }
});

const setStatus = (message: string) => {
  statusMessage.value = message;
  errorMessage.value = "";
};

const setError = (message: string) => {
  statusMessage.value = "";
  errorMessage.value = sanitizeErrorMessage(message);
};

const openManualConnection = () => {
  advancedSignalsOpen.value = true;
};

const handleAdvancedSignalsToggle = (event: Event) => {
  advancedSignalsOpen.value = (event.currentTarget as HTMLDetailsElement).open;
};

const selectInputText = (event: FocusEvent) => {
  (event.target as HTMLInputElement | null)?.select();
};

const replaceInviteRoute = () => {
  // Drop the invite secret from the address bar once it has been read, so the
  // same link can be opened again later and the secret does not linger.
  if (router?.currentRoute.value.query.call !== undefined) {
    void router.replace({ path: "/kaigi" }).catch(() => {});
  }
};

const syncPeerStateRefs = (peer: RTCPeerConnection | null) => {
  if (!peer) {
    signalingState.value = "closed";
    iceGatheringState.value = "idle";
    iceConnectionState.value = "idle";
    peerConnectionState.value = "closed";
    return;
  }
  signalingState.value = peer.signalingState;
  iceGatheringState.value = peer.iceGatheringState;
  iceConnectionState.value = peer.iceConnectionState;
  peerConnectionState.value = peer.connectionState;
};

const stopStreamTracks = (stream: MediaStream | null) => {
  stream?.getTracks().forEach((track) => track.stop());
};

const startCallClock = () => {
  if (callClockTimerId !== null) {
    return;
  }
  callConnectedAtMs.value = Date.now();
  clockNowMs.value = callConnectedAtMs.value;
  callClockTimerId = window.setInterval(() => {
    clockNowMs.value = Date.now();
  }, CALL_CLOCK_INTERVAL_MS);
};

const stopCallClock = () => {
  if (callClockTimerId !== null) {
    window.clearInterval(callClockTimerId);
    callClockTimerId = null;
  }
  callConnectedAtMs.value = 0;
};

const toMediaDeviceChoice = (
  device: MediaDeviceInfo,
  fallbackLabel: string,
): MediaDeviceChoice => ({
  deviceId: device.deviceId,
  label: device.label || fallbackLabel,
});

const pruneSelectedMediaDevice = (
  selectedDeviceId: typeof selectedVideoDeviceId,
  devices: MediaDeviceChoice[],
  fallbackValue = "",
) => {
  if (
    selectedDeviceId.value !== AUTO_VIDEO_DEVICE_ID &&
    selectedDeviceId.value &&
    !devices.some((device) => device.deviceId === selectedDeviceId.value)
  ) {
    selectedDeviceId.value = fallbackValue;
  }
};

const refreshMediaDevices = async (announce = false) => {
  const isCurrent = captureMediaContext();
  if (!navigator.mediaDevices?.enumerateDevices) {
    if (announce && isCurrent()) {
      setError(t("Kaigi media is unavailable in this environment."));
    }
    return;
  }

  mediaDeviceRefreshBusy.value = true;
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    if (!isCurrent()) return;
    videoInputDevices.value = devices
      .filter((device) => device.kind === "videoinput")
      .map((device, index) =>
        toMediaDeviceChoice(
          device,
          t("Camera {number}", { number: index + 1 }),
        ),
      );
    audioInputDevices.value = devices
      .filter((device) => device.kind === "audioinput")
      .map((device, index) =>
        toMediaDeviceChoice(
          device,
          t("Microphone {number}", { number: index + 1 }),
        ),
      );
    pruneSelectedMediaDevice(
      selectedVideoDeviceId,
      videoInputDevices.value,
      AUTO_VIDEO_DEVICE_ID,
    );
    pruneSelectedMediaDevice(selectedAudioDeviceId, audioInputDevices.value);
    if (announce && isCurrent()) {
      setStatus(t("Media devices refreshed."));
    }
  } catch (error) {
    if (announce && isCurrent()) {
      setError(
        t("Unable to refresh media devices: {message}", {
          message:
            error instanceof Error && error.message
              ? error.message
              : t("unknown"),
        }),
      );
    }
  } finally {
    if (isCurrent()) mediaDeviceRefreshBusy.value = false;
  }
};

const refreshMediaDevicesWithStatus = async () => {
  await refreshMediaDevices(true);
};

// The microphone always opens so a muted participant can unmute mid-call;
// muting only disables the track, like mainstream meeting apps do.
const buildAudioMediaConstraint = (): boolean | MediaTrackConstraints =>
  selectedAudioDeviceId.value
    ? { deviceId: { exact: selectedAudioDeviceId.value } }
    : true;

const normalizeVideoDeviceId = (deviceId: string) =>
  deviceId === AUTO_VIDEO_DEVICE_ID ? "" : deviceId;

const buildVideoMediaConstraint = (
  deviceId = selectedVideoDeviceId.value,
): false | MediaTrackConstraints => {
  if (!videoEnabled.value) {
    return false;
  }
  const normalizedDeviceId = normalizeVideoDeviceId(deviceId);
  return {
    ...(normalizedDeviceId ? { deviceId: { exact: normalizedDeviceId } } : {}),
    width: { ideal: 1280 },
    height: { ideal: 720 },
    frameRate: { ideal: 24, max: 30 },
  };
};

const isLocalVideoPreviewReady = (videoElement: HTMLVideoElement) =>
  videoElement.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
  videoElement.videoWidth > 0 &&
  videoElement.videoHeight > 0;

const waitForLocalVideoPreview = async () => {
  if (!videoEnabled.value) {
    return true;
  }
  await nextTick();
  const videoElement = localVideoRef.value;
  if (!videoElement) {
    return true;
  }
  if (isLocalVideoPreviewReady(videoElement)) {
    return true;
  }

  await Promise.race([
    videoElement.play().catch(() => {}),
    new Promise<void>((resolve) =>
      window.setTimeout(resolve, LOCAL_PREVIEW_PLAY_ATTEMPT_TIMEOUT_MS),
    ),
  ]);
  if (isLocalVideoPreviewReady(videoElement)) {
    return true;
  }

  return await new Promise<boolean>((resolve) => {
    let settled = false;
    const cleanup = () => {
      window.clearTimeout(timeoutId);
      eventNames.forEach((eventName) =>
        videoElement.removeEventListener(eventName, checkReady),
      );
    };
    const finish = (ready: boolean) => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      resolve(ready);
    };
    const checkReady = () => {
      if (isLocalVideoPreviewReady(videoElement)) {
        finish(true);
      }
    };
    const eventNames = [
      "loadedmetadata",
      "loadeddata",
      "canplay",
      "playing",
      "resize",
    ];
    const timeoutId = window.setTimeout(
      () => finish(isLocalVideoPreviewReady(videoElement)),
      LOCAL_PREVIEW_READY_TIMEOUT_MS,
    );
    eventNames.forEach((eventName) =>
      videoElement.addEventListener(eventName, checkReady),
    );
    videoElement.requestVideoFrameCallback?.(() => checkReady());
    checkReady();
  });
};

const createPreviewNotReadyError = () => {
  const error = new Error(
    t(
      "Camera opened but no video frames arrived. Choose another camera, close apps using the camera, then retry.",
    ),
  );
  error.name = PREVIEW_NOT_READY_ERROR_NAME;
  return error;
};

const isRecoverableCameraFailure = (error: unknown) => {
  const mediaError = error as DOMException | Error | undefined;
  return (
    mediaError?.name === PREVIEW_NOT_READY_ERROR_NAME ||
    mediaError?.name === "NotFoundError" ||
    mediaError?.name === "OverconstrainedError"
  );
};

const getMediaTrackLabel = (stream: MediaStream, kind: "audio" | "video") => {
  const track =
    kind === "audio" ? stream.getAudioTracks()[0] : stream.getVideoTracks()[0];
  return String(track?.label ?? "").trim();
};

const getVideoDeviceLabel = (deviceId: string) =>
  videoInputDevices.value.find((device) => device.deviceId === deviceId)
    ?.label || "";

const getAudioDeviceLabel = (deviceId: string) =>
  audioInputDevices.value.find((device) => device.deviceId === deviceId)
    ?.label || "";

const getCameraFallbackPriority = (device: MediaDeviceChoice) => {
  const label = device.label.toLowerCase();
  if (/facetime|built-?in|integrated/.test(label)) {
    return 0;
  }
  if (/virtual|webcam utility|obs|continuity|snap camera/.test(label)) {
    return 2;
  }
  return 1;
};

const buildAutoVideoDeviceCandidates = () => {
  const candidates = [""];
  if (videoInputDevices.value.length > 1) {
    [...videoInputDevices.value]
      .sort((left, right) => {
        const priorityDelta =
          getCameraFallbackPriority(left) - getCameraFallbackPriority(right);
        return priorityDelta || left.label.localeCompare(right.label);
      })
      .forEach((device) => {
        if (device.deviceId && !candidates.includes(device.deviceId)) {
          candidates.push(device.deviceId);
        }
      });
  }
  return candidates;
};

const attachLocalTrackStates = () => {
  localStream.value?.getAudioTracks().forEach((track) => {
    track.enabled = audioEnabled.value;
  });
  localStream.value?.getVideoTracks().forEach((track) => {
    track.enabled = videoEnabled.value;
  });
};

const openLocalMediaAttempt = async (
  videoDeviceId: string,
  isCurrent: () => boolean,
) => {
  let stream: MediaStream | null = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: buildAudioMediaConstraint(),
      video: buildVideoMediaConstraint(videoDeviceId),
    });
    requireCurrentOperation(isCurrent);
    localStream.value = stream;
    attachLocalTrackStates();
    await refreshMediaDevices();
    requireCurrentOperation(isCurrent);
    const videoPreviewReady = await waitForLocalVideoPreview();
    requireCurrentOperation(isCurrent);
    if (!videoPreviewReady) {
      throw createPreviewNotReadyError();
    }
    activeMediaVideoLabel.value = videoEnabled.value
      ? getVideoDeviceLabel(videoDeviceId) ||
        getMediaTrackLabel(stream, "video") ||
        t("Camera")
      : "";
    activeMediaAudioLabel.value =
      getAudioDeviceLabel(selectedAudioDeviceId.value) ||
      getMediaTrackLabel(stream, "audio") ||
      t("Microphone");
    return stream;
  } catch (error) {
    stopStreamTracks(stream);
    if (localStream.value === stream) {
      localStream.value = null;
    }
    throw error;
  }
};

const openWithAutoCamera = async <T,>(
  openCamera: (videoDeviceId: string) => Promise<T>,
  isCurrent: () => boolean,
) => {
  const candidates = buildAutoVideoDeviceCandidates();
  let lastRecoverableError: unknown = null;
  for (const candidate of candidates) {
    try {
      requireCurrentOperation(isCurrent);
      const opened = await openCamera(candidate);
      selectedVideoDeviceId.value = candidate || AUTO_VIDEO_DEVICE_ID;
      return opened;
    } catch (error) {
      if (!isRecoverableCameraFailure(error)) {
        throw error;
      }
      lastRecoverableError = error;
    }
  }

  lastMediaErrorKind.value = "preview";
  throw (
    lastRecoverableError ??
    new Error(
      t(
        "No working camera produced video frames. Close other camera apps, then retry.",
      ),
    )
  );
};

const toMediaError = (error: unknown) => {
  const mediaError = error as DOMException | Error;
  if (mediaError?.name === "NotAllowedError") {
    lastMediaErrorKind.value = "permission";
    return new Error(
      t(
        "Camera or microphone permission was denied. Allow Camera and Microphone for this app in System Settings, then retry.",
      ),
    );
  }
  if (mediaError?.name === "NotFoundError") {
    lastMediaErrorKind.value = "no-device";
    return new Error(t("No camera or microphone device is available."));
  }
  if (mediaError?.name === "OverconstrainedError") {
    lastMediaErrorKind.value = "no-device";
    return new Error(
      t("Selected camera or microphone is unavailable. Choose another device."),
    );
  }
  if (mediaError?.name === PREVIEW_NOT_READY_ERROR_NAME) {
    lastMediaErrorKind.value = "preview";
  } else if (lastMediaErrorKind.value !== "preview") {
    lastMediaErrorKind.value = "unknown";
  }
  return new Error(
    t("Unable to start Kaigi media: {message}", {
      message: mediaError?.message || "unknown",
    }),
  );
};

const ensureLocalMedia = async () => {
  const isCurrent = captureMediaContext();
  if (localStream.value) {
    attachLocalTrackStates();
    return localStream.value;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    lastMediaErrorKind.value = "unavailable";
    throw new Error(t("Kaigi media is unavailable in this environment."));
  }
  lastMediaErrorKind.value = null;
  activeMediaVideoLabel.value = "";
  activeMediaAudioLabel.value = "";
  await refreshMediaDevices();
  requireCurrentOperation(isCurrent);
  if (
    peerConnection.value &&
    videoEnabled.value &&
    !videoInputDevices.value.length &&
    audioInputDevices.value.length
  ) {
    // The camera is gone mid-call: carry on with audio instead of failing.
    videoEnabled.value = false;
  }
  try {
    return selectedVideoDeviceId.value === AUTO_VIDEO_DEVICE_ID &&
      videoEnabled.value
      ? await openWithAutoCamera(
          (videoDeviceId) => openLocalMediaAttempt(videoDeviceId, isCurrent),
          isCurrent,
        )
      : await openLocalMediaAttempt(selectedVideoDeviceId.value, isCurrent);
  } catch (error) {
    requireCurrentOperation(isCurrent);
    throw toMediaError(error);
  }
};

const closeLocalMedia = () => {
  mediaVersion += 1;
  mediaBusy.value = false;
  mediaDeviceRefreshBusy.value = false;
  stopStreamTracks(localStream.value);
  localStream.value = null;
  lastMediaErrorKind.value = null;
  activeMediaVideoLabel.value = "";
  activeMediaAudioLabel.value = "";
};

// Closes the devices and forgets that they were on, so nothing carries over
// into the next call.
const stopLocalMedia = () => {
  closeLocalMedia();
  audioEnabled.value = false;
  videoEnabled.value = false;
};

const getPeerTransceiver = (
  peer: RTCPeerConnection,
  kind: "audio" | "video",
) => {
  if (typeof peer.getTransceivers !== "function") {
    return null;
  }
  const candidates = peer
    .getTransceivers()
    .filter(
      (transceiver) =>
        transceiver.receiver?.track?.kind === kind &&
        transceiver.currentDirection !== "stopped",
    );
  return (
    candidates.find((transceiver) => transceiver.mid !== null) ??
    candidates[0] ??
    null
  );
};

// Swaps the outgoing tracks after a device change or a camera toggle. The
// transceivers stay in place, so no new offer/answer exchange is needed.
const syncPeerSendersWithLocalStream = async () => {
  const peer = peerConnection.value;
  if (!peer) {
    return;
  }
  const stream = localStream.value;
  await Promise.all(
    (["audio", "video"] as const).map(async (kind) => {
      const transceiver = getPeerTransceiver(peer, kind);
      if (!transceiver) {
        return;
      }
      const track =
        (kind === "audio"
          ? stream?.getAudioTracks()[0]
          : stream?.getVideoTracks()[0]) ?? null;
      if (transceiver.sender.track === track) {
        return;
      }
      try {
        await transceiver.sender.replaceTrack(track);
      } catch (_error) {
        // The connection may be closing; the next toggle retries.
      }
    }),
  );
};

const enableLocalVideoSending = (peer: RTCPeerConnection) => {
  const transceiver = getPeerTransceiver(peer, "video");
  if (transceiver?.direction === "recvonly") {
    transceiver.direction = "sendrecv";
  }
};

const releaseLocalVideo = () => {
  const stream = localStream.value;
  const videoTracks = stream?.getVideoTracks() ?? [];
  if (!stream || !videoTracks.length) {
    return;
  }
  videoTracks.forEach((track) => track.stop());
  localStream.value = new MediaStream(stream.getAudioTracks());
  activeMediaVideoLabel.value = "";
};

// Adds a camera to the open microphone stream. A camera that cannot be opened
// or delivers no frames is stopped, leaving the microphone stream in place.
const openLocalVideoAttempt = async (
  videoDeviceId: string,
  currentStream: MediaStream,
  isCurrent: () => boolean,
) => {
  let cameraStream: MediaStream | null = null;
  let nextStream: MediaStream | null = null;
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: buildVideoMediaConstraint(videoDeviceId),
    });
    requireCurrentOperation(isCurrent);
    if (localStream.value !== currentStream) {
      throw new CancelledKaigiOperation();
    }
    const [videoTrack] = cameraStream.getVideoTracks();
    if (!videoTrack) {
      throw new Error(t("No camera or microphone device is available."));
    }
    nextStream = new MediaStream([
      ...currentStream.getAudioTracks(),
      videoTrack,
    ]);
    localStream.value = nextStream;
    attachLocalTrackStates();
    const videoPreviewReady = await waitForLocalVideoPreview();
    requireCurrentOperation(isCurrent);
    if (!videoPreviewReady) {
      throw createPreviewNotReadyError();
    }
    activeMediaVideoLabel.value =
      getVideoDeviceLabel(normalizeVideoDeviceId(videoDeviceId)) ||
      getMediaTrackLabel(cameraStream, "video") ||
      t("Camera");
  } catch (error) {
    stopStreamTracks(cameraStream);
    if (nextStream && localStream.value === nextStream) {
      localStream.value = currentStream;
    }
    throw error;
  }
};

const acquireLocalVideoTrack = async () => {
  const isCurrent = captureMediaContext();
  const currentStream = localStream.value;
  if (!currentStream) {
    await ensureLocalMedia();
    return;
  }
  if (currentStream.getVideoTracks().length) {
    attachLocalTrackStates();
    return;
  }
  const openCamera = (videoDeviceId: string) =>
    openLocalVideoAttempt(videoDeviceId, currentStream, isCurrent);
  try {
    await (selectedVideoDeviceId.value === AUTO_VIDEO_DEVICE_ID
      ? openWithAutoCamera(openCamera, isCurrent)
      : openCamera(selectedVideoDeviceId.value));
  } catch (error) {
    requireCurrentOperation(isCurrent);
    if (error instanceof CancelledKaigiOperation) throw error;
    throw toMediaError(error);
  }
};

const clearRemoteStream = () => {
  stopStreamTracks(remoteStream.value);
  remoteStream.value = null;
  currentRemoteVideoTrack = null;
  remoteVideoMuted.value = false;
  remoteTrackRevision.value += 1;
};

const watchRemoteVideoTrack = (track: MediaStreamTrack | undefined) => {
  if (
    !track ||
    track.kind !== "video" ||
    typeof track.addEventListener !== "function"
  ) {
    return;
  }
  currentRemoteVideoTrack = track;
  // Remote tracks report "muted" while no frames arrive, for example after
  // the other person turns their camera off. Show their initials meanwhile.
  const syncMuted = () => {
    if (currentRemoteVideoTrack === track) {
      remoteVideoMuted.value = track.muted === true;
    }
  };
  track.addEventListener("mute", syncMuted);
  track.addEventListener("unmute", syncMuted);
  syncMuted();
};

const stopRemoteVideoWatch = () => {
  if (remoteVideoWatchTimerId !== null) {
    window.clearInterval(remoteVideoWatchTimerId);
    remoteVideoWatchTimerId = null;
  }
  remoteVideoStalled.value = false;
};

const readDecodedRemoteFrames = async (
  peer: RTCPeerConnection,
): Promise<number | null> => {
  const receiver = peer
    .getReceivers()
    .find((candidate) => candidate.track?.kind === "video");
  if (!receiver || typeof receiver.getStats !== "function") {
    return null;
  }
  let frames: number | null = null;
  (await receiver.getStats()).forEach((report) => {
    if (
      report.type === "inbound-rtp" &&
      report.kind === "video" &&
      typeof report.framesDecoded === "number"
    ) {
      frames = report.framesDecoded;
    }
  });
  return frames;
};

// Browsers rarely flag a remote track as muted when the other person only
// turns their camera off; frames just stop. Watch the decoded frame count and
// show their initials instead of a frozen picture until frames resume.
const startRemoteVideoWatch = (peer: RTCPeerConnection) => {
  stopRemoteVideoWatch();
  if (typeof peer.getReceivers !== "function") {
    return;
  }
  let lastFrames: number | null = null;
  let lastFrameChangeAtMs = Date.now();
  remoteVideoWatchTimerId = window.setInterval(() => {
    void readDecodedRemoteFrames(peer)
      .then((frames) => {
        if (frames === null || peerConnection.value !== peer) {
          return;
        }
        if (frames !== lastFrames) {
          lastFrames = frames;
          lastFrameChangeAtMs = Date.now();
          remoteVideoStalled.value = false;
          return;
        }
        if (Date.now() - lastFrameChangeAtMs >= REMOTE_VIDEO_STALL_MS) {
          remoteVideoStalled.value = true;
        }
      })
      .catch(() => {});
  }, REMOTE_VIDEO_WATCH_INTERVAL_MS);
};

const clearHostSignalPolling = () => {
  hostSignalContextVersion += 1;
  hostSignalPollFailed.value = false;
  if (hostSignalPollTimerId !== null) {
    window.clearInterval(hostSignalPollTimerId);
    hostSignalPollTimerId = null;
  }
  hostSignalPollBusy = false;
};

const clearCopyFeedback = () => {
  if (copyFeedbackTimerId !== null) {
    window.clearTimeout(copyFeedbackTimerId);
    copyFeedbackTimerId = null;
  }
  inviteLinkCopied.value = false;
};

const clearHostMeetingState = () => {
  clearHostSignalPolling();
  clearCopyFeedback();
  seenHostSignalHashes.clear();
  hostMeetingCallId.value = "";
  hostMeetingCode.value = "";
  hostMeetingLive.value = false;
  hostInviteDeepLink.value = "";
  hostInviteSecretBase64Url.value = "";
  hostMeetingKeys.value = null;
  hostMeetingCreatedAtMs.value = 0;
  hostMeetingExpiresAtMs.value = 0;
  hostSignalCursor = undefined;
};

const removePersistedHostSession = async (callId = hostMeetingCallId.value) => {
  if (!activeAccount.value || !activeEndpointIdentity.value || !callId) {
    return;
  }
  await kaigiStore.removeHostSession(
    activeEndpointIdentity.value,
    activeAccount.value.accountId,
    callId,
  );
};

const savePersistedHostSession = async (input: {
  callId: string;
  meetingCode: string;
  inviteSecretBase64Url: string;
  hostKaigiKeys: KaigiSignalKeyPair;
  createdAtMs: number;
  scheduledStartMs: number;
  expiresAtMs: number;
  title?: string;
  live: boolean;
}) => {
  if (!activeAccount.value || !activeEndpointScope.value) {
    return;
  }
  await kaigiStore.saveHostSession({
    endpointScope: activeEndpointScope.value,
    accountId: activeAccount.value.accountId,
    callId: input.callId,
    meetingCode: input.meetingCode,
    inviteSecretBase64Url: input.inviteSecretBase64Url,
    hostKaigiKeys: input.hostKaigiKeys,
    createdAtMs: input.createdAtMs,
    scheduledStartMs: input.scheduledStartMs,
    expiresAtMs: input.expiresAtMs,
    ...(input.title ? { title: input.title } : {}),
    live: input.live,
  });
};

const toLoadedInviteFromMeetingView = (
  invite: KaigiMeetingView,
): LoadedKaigiInvite => {
  requireCurrentKaigiMeetingProfile(invite);
  return {
    callId: invite.callId,
    meetingCode: invite.meetingCode,
    ...(invite.title ? { title: invite.title } : {}),
    ...(invite.hostAccountId ? { hostAccountId: invite.hostAccountId } : {}),
    ...(invite.hostDisplayName
      ? { hostDisplayName: invite.hostDisplayName }
      : {}),
    ...(invite.hostParticipantId
      ? { hostParticipantId: invite.hostParticipantId }
      : {}),
    hostKaigiPublicKeyBase64Url: invite.hostKaigiPublicKeyBase64Url,
    scheduledStartMs: invite.scheduledStartMs,
    expiresAtMs: invite.expiresAtMs,
    createdAtMs: invite.createdAtMs,
    live: invite.live,
    ...(invite.ended ? { ended: invite.ended } : {}),
    ...(invite.endedAtMs ? { endedAtMs: invite.endedAtMs } : {}),
    offerDescription: invite.offerDescription,
  };
};

const resetSignalState = () => {
  callStageActive.value = false;
  const peer = peerConnection.value;
  if (peer) {
    peer.onicecandidate = null;
    peer.oniceconnectionstatechange = null;
    peer.onicegatheringstatechange = null;
    peer.onsignalingstatechange = null;
    peer.onconnectionstatechange = null;
    peer.ontrack = null;
    peer.getSenders().forEach((sender) => {
      try {
        sender.replaceTrack(null);
      } catch (_error) {
        // Ignore teardown races while closing the connection.
      }
    });
    peer.close();
  }
  peerConnection.value = null;
  syncPeerStateRefs(null);
  clearRemoteStream();
  stopCallClock();
  stopRemoteVideoWatch();
  outgoingPacket.value = "";
  incomingPacket.value = "";
  remoteParticipantName.value = "";
  lastAutoAppliedAnswerPacket.value = "";
  remoteAnswerApplied.value = false;
  hadRemoteConnection.value = false;
};

const waitForIceGatheringComplete = async (peer: RTCPeerConnection) => {
  if (peer.iceGatheringState === "complete") {
    return;
  }
  await new Promise<void>((resolve) => {
    const handleChange = () => {
      if (peerConnection.value !== peer) {
        cleanup();
        return;
      }
      syncPeerStateRefs(peer);
      if (peer.iceGatheringState === "complete") {
        cleanup();
      }
    };
    const cleanup = () => {
      window.clearTimeout(timeoutId);
      peer.removeEventListener("icegatheringstatechange", handleChange);
      resolve();
    };
    const timeoutId = window.setTimeout(cleanup, ICE_GATHERING_TIMEOUT_MS);
    peer.addEventListener("icegatheringstatechange", handleChange);
  });
};

const createPeerConnection = async (role: PeerRole) => {
  const isCurrent = captureOperationContext();
  resetSignalState();
  // Every call starts muted with the camera off, even after a lobby preview.
  // The participant turns either one on from the call controls.
  stopLocalMedia();
  const stream = await ensureLocalMedia();
  requireCurrentOperation(isCurrent);
  const peer = new RTCPeerConnection({
    iceServers: DEFAULT_ICE_SERVERS,
  });

  stream.getTracks().forEach((track) => {
    peer.addTrack(track, stream);
  });
  if (
    role === "offer" &&
    !stream.getVideoTracks().length &&
    typeof peer.addTransceiver === "function"
  ) {
    // Starting with the camera off still reserves a video sender, so turning
    // the camera on mid-call needs no new offer/answer exchange.
    peer.addTransceiver("video", { direction: "sendrecv", streams: [stream] });
  }

  peer.oniceconnectionstatechange = () => {
    syncPeerStateRefs(peer);
  };
  peer.onicegatheringstatechange = () => {
    syncPeerStateRefs(peer);
  };
  peer.onsignalingstatechange = () => {
    syncPeerStateRefs(peer);
  };
  peer.onconnectionstatechange = () => {
    syncPeerStateRefs(peer);
    if (peer.connectionState === "connected") {
      hadRemoteConnection.value = true;
      callStageActive.value = true;
      startCallClock();
      startRemoteVideoWatch(peer);
      setStatus(
        t("Connected to {name}.", {
          name: remoteDisplayName.value,
        }),
      );
    }
  };
  peer.ontrack = (event) => {
    remoteStream.value = mergeKaigiRemoteTrackIntoStream(
      remoteStream.value,
      event,
    );
    remoteTrackRevision.value += 1;
    watchRemoteVideoTrack(event.track);
  };

  peerConnection.value = peer;
  syncPeerStateRefs(peer);
  return peer;
};

const prepareLocalMedia = async () => {
  const isCurrent = captureMediaContext();
  mediaBusy.value = true;
  try {
    await ensureLocalMedia();
    requireCurrentOperation(isCurrent);
    setStatus(t("Local media is ready."));
  } catch (error) {
    if (!isCurrent() || error instanceof CancelledKaigiOperation) return;
    setError(
      toUserFacingErrorMessage(
        error,
        t("Kaigi media is unavailable in this environment."),
      ),
    );
  } finally {
    if (isCurrent()) mediaBusy.value = false;
  }
};

const startCameraPreview = async () => {
  videoEnabled.value = true;
  await prepareLocalMedia();
};

const retryLocalMedia = async () => {
  closeLocalMedia();
  await prepareLocalMedia();
  await syncPeerSendersWithLocalStream();
};

const findWorkingCamera = async () => {
  selectedVideoDeviceId.value = AUTO_VIDEO_DEVICE_ID;
  if (!videoEnabled.value) {
    videoEnabled.value = true;
  }
  await retryLocalMedia();
};

const handleMediaDeviceSelectionChange = async () => {
  if (!localStream.value) {
    lastMediaErrorKind.value = null;
    setStatus(t("Media device selection updated."));
    return;
  }
  await retryLocalMedia();
};

const toggleAudio = () => {
  audioEnabled.value = !audioEnabled.value;
  attachLocalTrackStates();
};

const toggleVideo = async () => {
  const isCurrent = captureMediaContext();
  if (mediaBusy.value) {
    return;
  }
  const enable = !videoEnabled.value;
  videoEnabled.value = enable;
  if (!localStream.value) {
    if (enable && !showCallStage.value) {
      await prepareLocalMedia();
    }
    return;
  }
  if (!enable && !peerConnection.value) {
    // Ending a lobby preview leaves nothing to send, so close the microphone too.
    stopLocalMedia();
    return;
  }
  if (!enable) {
    // Stop the camera itself, not just its frames, so the camera light goes out.
    releaseLocalVideo();
    await syncPeerSendersWithLocalStream();
    return;
  }
  mediaBusy.value = true;
  try {
    await acquireLocalVideoTrack();
    requireCurrentOperation(isCurrent);
    await syncPeerSendersWithLocalStream();
    requireCurrentOperation(isCurrent);
    lastMediaErrorKind.value = null;
  } catch (error) {
    if (!isCurrent() || error instanceof CancelledKaigiOperation) return;
    videoEnabled.value = false;
    setError(
      toUserFacingErrorMessage(
        error,
        t("Kaigi media is unavailable in this environment."),
      ),
    );
  } finally {
    if (isCurrent()) mediaBusy.value = false;
  }
};

const buildOutgoingPacket = (input: {
  kind: "offer" | "answer";
  roomId: string;
  description: RTCSessionDescriptionInit;
  createdAtMs?: number;
  walletIdentity?: string;
}) =>
  stringifyKaigiSignalEnvelope(
    buildKaigiSignalEnvelope({
      kind: input.kind,
      roomId: input.roomId,
      participantId: participantId.value,
      participantName: participantName.value,
      walletIdentity: input.walletIdentity,
      description: input.description,
      createdAtMs: input.createdAtMs,
    }),
  );

const readIncomingPacket = (expectedKind: "offer" | "answer") => {
  if (!incomingPacket.value.trim()) {
    throw new Error(t("Paste a Kaigi packet first."));
  }
  let packet: ParsedKaigiSignalInput;
  try {
    packet = parseKaigiSignalInput(incomingPacket.value, expectedKind);
  } catch (_error) {
    throw new Error(t("Kaigi packet is invalid."));
  }
  if (packet.kind !== expectedKind) {
    throw new Error(
      t("Signal packet kind must be {kind}.", { kind: expectedKind }),
    );
  }
  if (callMode.value === "join") {
    if (packet.roomId) {
      manualRoomId.value = packet.roomId;
    }
  } else if (
    packet.roomId &&
    currentRoomId.value.trim() &&
    packet.roomId !== currentRoomId.value.trim()
  ) {
    throw new Error(t("Signal packet room ID does not match this Kaigi room."));
  }
  remoteParticipantName.value =
    packet.participantName ||
    packet.participantId ||
    packet.walletIdentity ||
    t("Remote participant");
  return packet;
};

const createOfferPacket = async (
  roomId: string,
  options?: { localWalletIdentity?: string },
) => {
  const isCurrent = captureOperationContext();
  const peer = await createPeerConnection("offer");
  const offer = await peer.createOffer({
    offerToReceiveAudio: true,
    offerToReceiveVideo: true,
  });
  requireCurrentOperation(isCurrent);
  await peer.setLocalDescription(offer);
  requireCurrentOperation(isCurrent);
  syncPeerStateRefs(peer);
  await waitForIceGatheringComplete(peer);
  requireCurrentOperation(isCurrent);
  const description = peer.localDescription;
  if (!description?.sdp) {
    throw new Error(t("Offer packet is missing session data."));
  }
  const normalizedDescription = {
    type: "offer" as const,
    sdp: description.sdp,
  };
  outgoingPacket.value = buildOutgoingPacket({
    kind: "offer",
    roomId,
    description: normalizedDescription,
    walletIdentity: options?.localWalletIdentity,
  });
  return normalizedDescription;
};

const createAnswerPacketFromOffer = async (
  offerPacket: Pick<
    ParsedKaigiSignalInput,
    "roomId" | "participantId" | "participantName" | "walletIdentity"
  > & {
    description: {
      type: "offer";
      sdp: string;
    };
    createdAtMs?: number;
    localWalletIdentity?: string;
  },
) => {
  const isCurrent = captureOperationContext();
  const peer = await createPeerConnection("answer");
  await peer.setRemoteDescription(offerPacket.description);
  requireCurrentOperation(isCurrent);
  enableLocalVideoSending(peer);
  syncPeerStateRefs(peer);
  const answer = await peer.createAnswer();
  requireCurrentOperation(isCurrent);
  await peer.setLocalDescription(answer);
  requireCurrentOperation(isCurrent);
  syncPeerStateRefs(peer);
  await waitForIceGatheringComplete(peer);
  requireCurrentOperation(isCurrent);
  const description = peer.localDescription;
  if (!description?.sdp) {
    throw new Error(t("Answer packet is missing session data."));
  }
  remoteParticipantName.value =
    offerPacket.participantName ||
    offerPacket.participantId ||
    offerPacket.walletIdentity ||
    t("Remote participant");
  const normalizedDescription = {
    type: "answer" as const,
    sdp: description.sdp,
  };
  outgoingPacket.value = buildOutgoingPacket({
    kind: "answer",
    roomId: offerPacket.roomId || currentRoomId.value || DEFAULT_ROOM_ID,
    description: normalizedDescription,
    walletIdentity: offerPacket.localWalletIdentity,
  });
  return normalizedDescription;
};

const applyRemoteAnswerDescription = async (
  description: { type: "answer"; sdp: string },
  options?: {
    participantName?: string;
    participantId?: string;
    walletIdentity?: string;
    packet?: string;
    statusMessage?: string;
  },
) => {
  const isCurrent = captureOperationContext();
  const peer = peerConnection.value;
  if (!peer || !peer.localDescription) {
    throw new Error(t("Create a meeting link first."));
  }
  if (
    options?.participantName ||
    options?.participantId ||
    options?.walletIdentity
  ) {
    remoteParticipantName.value =
      options.participantName ||
      options.participantId ||
      options.walletIdentity ||
      remoteParticipantName.value;
  }
  if (options?.packet) {
    lastAutoAppliedAnswerPacket.value = options.packet.trim();
    incomingPacket.value = options.packet;
  }
  remoteAnswerApplied.value = true;
  callStageActive.value = true;
  try {
    await peer.setRemoteDescription(description);
    requireCurrentOperation(isCurrent);
  } catch (error) {
    if (!isCurrent()) throw new CancelledKaigiOperation();
    remoteAnswerApplied.value = false;
    callStageActive.value = false;
    throw error;
  }
  syncPeerStateRefs(peer);
  setStatus(
    options?.statusMessage || t("Answer applied. The call can connect now."),
  );
};

const applyPolledAnswerSignal = async (signal: KaigiMeetingSignalRecord) => {
  const packet = stringifyKaigiSignalEnvelope(
    buildKaigiSignalEnvelope({
      kind: "answer",
      roomId: signal.roomId || signal.callId,
      participantId: signal.participantId,
      participantName: signal.participantName,
      walletIdentity: signal.walletIdentity,
      description: signal.answerDescription,
      createdAtMs: signal.createdAtMs,
    }),
  );
  await applyRemoteAnswerDescription(signal.answerDescription, {
    participantName: signal.participantName,
    participantId: signal.participantId,
    walletIdentity: signal.walletIdentity,
    packet,
    statusMessage: t("Participant answer detected and applied automatically."),
  });
};

const startHostSignalWatch = async () => {
  clearHostSignalPolling();
  if (
    !hostMeetingLive.value ||
    !hostMeetingCallId.value ||
    !hostMeetingKeys.value ||
    !activeAccount.value
  ) {
    return;
  }
  const hostAccountId = activeAccount.value.accountId;
  const callId = hostMeetingCallId.value;
  const hostKaigiKeys = hostMeetingKeys.value;
  const toriiUrl = session.connection.toriiUrl;
  const expiresAtMs =
    hostMeetingExpiresAtMs.value || Date.now() + 24 * 60 * 60 * 1_000;
  const maxPollAttempts = Math.max(
    1,
    Math.ceil(
      Math.max(0, expiresAtMs - Date.now()) / HOST_SIGNAL_POLL_INTERVAL_MS,
    ),
  );
  let pollAttempts = 0;
  const contextVersion = hostSignalContextVersion;
  const contextIsActive = () =>
    contextVersion === hostSignalContextVersion &&
    hostMeetingLive.value &&
    hostMeetingCallId.value === callId &&
    activeAccount.value?.accountId === hostAccountId &&
    session.connection.toriiUrl === toriiUrl &&
    (expiresAtMs <= 0 || Date.now() < expiresAtMs);

  const checkSignals = async () => {
    if (!contextIsActive() || hostSignalPollBusy) {
      return;
    }
    hostSignalPollBusy = true;
    pollAttempts += 1;
    try {
      const page = await pollKaigiMeetingSignals({
        toriiUrl,
        networkId: session.connection.networkId,
        networkPrefix: session.connection.networkPrefix,
        accountId: hostAccountId,
        callId,
        hostKaigiKeys,
        ...(hostSignalCursor ? { cursor: hostSignalCursor } : {}),
      });
      if (!contextIsActive()) {
        return;
      }
      hostSignalPollFailed.value = false;
      const nextSignal = page.items.find(
        (signal) => !seenHostSignalHashes.has(signal.entrypointHash),
      );
      if (!nextSignal) {
        if (page.nextCursor) {
          hostSignalCursor = page.nextCursor;
        }
        return;
      }
      await applyPolledAnswerSignal(nextSignal);
      seenHostSignalHashes.add(nextSignal.entrypointHash);
      if (page.nextCursor) {
        hostSignalCursor = page.nextCursor;
      }
      if (contextIsActive()) {
        clearHostSignalPolling();
      }
    } catch {
      if (contextIsActive()) {
        hostSignalPollFailed.value = true;
      }
    } finally {
      if (contextVersion === hostSignalContextVersion) {
        hostSignalPollBusy = false;
      }
    }
  };

  await checkSignals();
  if (!contextIsActive()) {
    return;
  }

  hostSignalPollTimerId = window.setInterval(() => {
    if (!contextIsActive() || pollAttempts >= maxPollAttempts) {
      clearHostSignalPolling();
      return;
    }
    void checkSignals();
  }, HOST_SIGNAL_POLL_INTERVAL_MS);
};

const copyText = async (value: string, successMessage: string) => {
  if (!value.trim()) {
    setError(t("Nothing to copy yet."));
    return false;
  }
  try {
    await navigator.clipboard.writeText(value);
    setStatus(successMessage);
    return true;
  } catch (_error) {
    setError(t("Clipboard access failed. Copy the packet manually."));
    return false;
  }
};

const copyInviteLink = async () => {
  const copied = await copyText(
    hostInviteDeepLink.value,
    t("Meeting invite copied to clipboard."),
  );
  if (!copied) {
    return;
  }
  clearCopyFeedback();
  inviteLinkCopied.value = true;
  copyFeedbackTimerId = window.setTimeout(() => {
    copyFeedbackTimerId = null;
    inviteLinkCopied.value = false;
  }, COPY_FEEDBACK_MS);
};

const copyOutgoingPacket = async () => {
  await copyText(outgoingPacket.value, t("Kaigi packet copied to clipboard."));
};

const pasteIncomingPacket = async () => {
  try {
    incomingPacket.value = await navigator.clipboard.readText();
    setStatus(t("Kaigi packet pasted from clipboard."));
  } catch (_error) {
    setError(t("Clipboard access failed. Paste the packet manually."));
  }
};

const clearPackets = () => {
  outgoingPacket.value = "";
  incomingPacket.value = "";
  lastAutoAppliedAnswerPacket.value = "";
  setStatus(t("Packet buffers cleared."));
};

const parseScheduledStartMs = () => {
  const timestampMs = Date.parse(scheduledStartInput.value);
  if (
    !Number.isFinite(timestampMs) ||
    timestampMs <= 0 ||
    timestampMs >= computeKaigiMeetingExpiryMs(Date.now())
  ) {
    throw new Error(t("Scheduled start is invalid."));
  }
  return timestampMs;
};

const hydrateInvite = (invite: LoadedKaigiInvite, rawInput: string) => {
  if (isKaigiMeetingExpired(invite)) {
    throw new Error(t("This meeting invite has expired."));
  }
  if (invite.ended) {
    throw new Error(t("This meeting has already ended."));
  }
  if (!invite.live) {
    throw new Error(t("This meeting is not active."));
  }
  clearHostMeetingState();
  resetSignalState();
  callMode.value = "join";
  meetingReceipt.value = "";
  parsedInvite.value = invite;
  inviteInput.value = rawInput.trim();
  manualRoomId.value = invite.callId;
  incomingPacket.value = stringifyKaigiSignalEnvelope(
    buildKaigiSignalEnvelope({
      kind: "offer",
      roomId: invite.callId,
      participantId: invite.hostParticipantId || "host",
      participantName: invite.hostDisplayName || t("Host"),
      walletIdentity: invite.hostAccountId,
      description: invite.offerDescription,
      createdAtMs: invite.createdAtMs,
    }),
  );
  remoteParticipantName.value = invite.hostDisplayName || t("Host");
  setStatus(t("Meeting invite loaded. Join when your media is ready."));
};

const resolveParsedInviteInput = async (
  invite: KaigiInvite,
): Promise<LoadedKaigiInvite> => {
  const meeting = await getKaigiCall({
    toriiUrl: session.connection.toriiUrl,
    callId: invite.callId,
    inviteSecretBase64Url: invite.inviteSecretBase64Url,
  });
  return {
    ...toLoadedInviteFromMeetingView(meeting),
    inviteSecretBase64Url: invite.inviteSecretBase64Url,
  };
};

const loadInviteFromInput = async () => {
  const rawInput = inviteInput.value.trim();
  if (!rawInput || signalBusy.value) {
    return;
  }
  let parsed: KaigiInvite;
  try {
    parsed = parseKaigiInviteInput(rawInput);
  } catch (_error) {
    setError(t("Meeting invite link is invalid."));
    return;
  }
  const isCurrent = captureInviteContext();
  signalBusy.value = true;
  try {
    const invite = await resolveParsedInviteInput(parsed);
    requireCurrentOperation(isCurrent);
    hydrateInvite(invite, rawInput);
  } catch (error) {
    if (!isCurrent() || error instanceof CancelledKaigiOperation) return;
    setError(
      toUserFacingErrorMessage(error, t("Meeting invite link is invalid.")),
    );
  } finally {
    if (isCurrent()) {
      inviteLookupPending = false;
      signalBusy.value = false;
    }
  }
};

const handleInvitePaste = (event: ClipboardEvent) => {
  const pasted = event.clipboardData?.getData("text")?.trim();
  if (!pasted) {
    return;
  }
  event.preventDefault();
  inviteInput.value = pasted;
  void loadInviteFromInput();
};

const loadInviteFromLocationHash = () => {
  if (
    typeof window === "undefined" ||
    !window.location.hash.includes("call=")
  ) {
    return;
  }
  // Opening another invite must not abandon an active peer or a submitted
  // create/join/end operation. Only idle invite lookups may replace each other;
  // End/Leave remains the explicit way to finish the current call.
  if (
    showCallStage.value ||
    peerConnection.value ||
    (signalBusy.value && !inviteLookupPending)
  ) {
    replaceInviteRoute();
    return;
  }
  const isCurrent = captureInviteContext();
  const rawHashRoute = window.location.hash.slice(1);
  signalBusy.value = true;
  void (async () => {
    try {
      const parsed = parseKaigiInviteInput(window.location.href);
      const invite = await resolveParsedInviteInput(parsed);
      requireCurrentOperation(isCurrent);
      if (
        parsedInvite.value?.callId === invite.callId &&
        parsedInvite.value.offerDescription.sdp === invite.offerDescription.sdp
      ) {
        return;
      }
      hydrateInvite(invite, rawHashRoute);
    } catch (error) {
      if (!isCurrent() || error instanceof CancelledKaigiOperation) return;
      setError(
        toUserFacingErrorMessage(error, t("Meeting invite link is invalid.")),
      );
    } finally {
      if (isCurrent()) {
        inviteLookupPending = false;
        signalBusy.value = false;
        replaceInviteRoute();
      }
    }
  })();
};

const cancelInvite = () => {
  invalidatePendingOperations();
  parsedInvite.value = null;
  inviteInput.value = "";
  callMode.value = "start";
  manualRoomId.value = hostMeetingCallId.value || DEFAULT_ROOM_ID;
  advancedSignalsOpen.value = false;
  resetSignalState();
  stopLocalMedia();
  setStatus("");
};

const restoreHostOfferFromMeeting = async (invite: KaigiMeetingView) => {
  const isCurrent = captureOperationContext();
  const peer = await createPeerConnection("offer");
  await peer.setLocalDescription(invite.offerDescription);
  requireCurrentOperation(isCurrent);
  syncPeerStateRefs(peer);
  outgoingPacket.value = buildOutgoingPacket({
    kind: "offer",
    roomId: invite.callId,
    description: invite.offerDescription,
    createdAtMs: invite.createdAtMs,
    walletIdentity: walletIdentity.value || undefined,
  });
};

const restoreLatestHostMeetingSession = async () => {
  const isCurrent = captureOperationContext();
  if (
    !activeAccount.value ||
    parsedInvite.value ||
    hostMeetingCallId.value ||
    callMode.value === "join"
  ) {
    return;
  }
  await kaigiStore.hydrate();
  if (!isCurrent()) return;
  await kaigiStore.pruneExpired();
  if (!isCurrent()) return;
  if (!activeEndpointIdentity.value) {
    return;
  }
  const sessionRecord = kaigiStore.findLatestActiveHostSession(
    activeEndpointIdentity.value,
    activeAccount.value.accountId,
  );
  if (!sessionRecord?.live) {
    return;
  }

  signalBusy.value = true;
  try {
    const meeting = await getKaigiCall({
      toriiUrl: session.connection.toriiUrl,
      callId: sessionRecord.callId,
      inviteSecretBase64Url: sessionRecord.inviteSecretBase64Url,
    });
    requireCurrentOperation(isCurrent);
    if (!meeting.live || isKaigiMeetingExpired(meeting)) {
      await removePersistedHostSession(sessionRecord.callId);
      return;
    }

    clearHostMeetingState();
    resetSignalState();
    callMode.value = "start";
    hostMeetingCallId.value = sessionRecord.callId;
    hostMeetingCode.value = sessionRecord.meetingCode;
    hostMeetingLive.value = true;
    hostInviteSecretBase64Url.value = sessionRecord.inviteSecretBase64Url;
    hostInviteDeepLink.value = buildKaigiInviteDeepLink(
      buildKaigiInvite(
        sessionRecord.callId,
        sessionRecord.inviteSecretBase64Url,
      ),
    );
    hostMeetingKeys.value = sessionRecord.hostKaigiKeys;
    hostMeetingCreatedAtMs.value = sessionRecord.createdAtMs;
    hostMeetingExpiresAtMs.value = meeting.expiresAtMs;
    meetingTitle.value = meeting.title || "";
    scheduledStartInput.value = formatDateTimeLocalInput(
      meeting.scheduledStartMs,
    );
    manualRoomId.value = sessionRecord.callId;
    await restoreHostOfferFromMeeting(meeting);
    requireCurrentOperation(isCurrent);
    seenHostSignalHashes.clear();
    void startHostSignalWatch();
    setStatus(t("Resumed active meeting link."));
  } catch (_error) {
    if (!isCurrent()) return;
    // If the call can no longer be resolved, drop the stale local session quietly.
    clearHostMeetingState();
    resetSignalState();
    stopLocalMedia();
    await removePersistedHostSession(sessionRecord.callId);
  } finally {
    if (isCurrent()) {
      signalBusy.value = false;
    }
  }
};

const createMeetingLink = async () => {
  const isCurrent = beginOperationContext();
  if (!activeAccount.value) {
    setError(t("Save a wallet before using Kaigi."));
    return;
  }
  if (!canUseAutomaticKaigi.value) {
    openManualConnection();
    return;
  }
  let scheduledStartMs: number;
  try {
    scheduledStartMs = scheduleForLater.value
      ? parseScheduledStartMs()
      : Date.now();
  } catch (error) {
    if (!isCurrent() || error instanceof CancelledKaigiOperation) return;
    setError(toUserFacingErrorMessage(error, t("Scheduled start is invalid.")));
    return;
  }

  signalBusy.value = true;
  meetingStarting.value = true;
  deviceSettingsOpen.value = false;
  setStatus(t("Starting meeting…"));
  try {
    clearHostMeetingState();
    parsedInvite.value = null;
    resetSignalState();
    callMode.value = "start";
    meetingReceipt.value = "";

    const createdAtMs = Date.now();
    const expiresAtMs = computeKaigiMeetingExpiryMs(createdAtMs);
    const meetingCode = createKaigiMeetingCode();
    const callId = buildKaigiCallId(DEFAULT_KAIGI_CALL_DOMAIN, meetingCode);
    const inviteSecretBase64Url = createKaigiInviteSecretBase64Url();
    manualRoomId.value = callId;
    hostMeetingCallId.value = callId;
    hostMeetingCode.value = meetingCode;
    hostInviteSecretBase64Url.value = inviteSecretBase64Url;
    hostMeetingCreatedAtMs.value = createdAtMs;
    hostMeetingExpiresAtMs.value = expiresAtMs;
    hostMeetingKeys.value = generateKaigiSignalKeyPair();

    const offerDescription = await createOfferPacket(callId, {
      localWalletIdentity: walletIdentity.value || undefined,
    });
    requireCurrentOperation(isCurrent);
    let liveMeetingResult: Awaited<ReturnType<typeof createKaigiMeeting>>;
    try {
      liveMeetingResult = await createKaigiMeeting({
        toriiUrl: session.connection.toriiUrl,
        chainId: session.connection.chainId,
        networkId: session.connection.networkId,
        networkPrefix: session.connection.networkPrefix,
        hostAccountId: activeAccount.value.accountId,
        callId,
        title: meetingTitle.value.trim() || undefined,
        scheduledStartMs,
        meetingCode,
        inviteSecretBase64Url,
        hostDisplayName: participantName.value,
        hostParticipantId: participantId.value,
        hostKaigiPublicKeyBase64Url: hostMeetingKeys.value.publicKeyBase64Url,
        offerDescription,
      });
      requireCurrentOperation(isCurrent);
      assertFinalizedSubmissionResult(liveMeetingResult);
    } catch (error) {
      if (!isCurrent() || error instanceof CancelledKaigiOperation) return;
      const automaticError = toUserFacingErrorMessage(
        error,
        t("Unable to create a live Kaigi meeting."),
      );
      hostMeetingLive.value = false;
      hostInviteDeepLink.value = "";
      await removePersistedHostSession(callId);
      requireCurrentOperation(isCurrent);
      clearHostSignalPolling();
      openManualConnection();
      setStatus(
        t(
          "The meeting could not be created, so there is no invite link to share. You can still connect manually below.",
        ),
      );
      errorMessage.value = automaticError;
      return;
    }

    hostMeetingLive.value = true;
    const invite = buildKaigiInvite(callId, inviteSecretBase64Url);
    hostInviteDeepLink.value = buildKaigiInviteDeepLink(invite);
    await savePersistedHostSession({
      callId,
      meetingCode,
      inviteSecretBase64Url,
      hostKaigiKeys: hostMeetingKeys.value,
      createdAtMs,
      scheduledStartMs,
      expiresAtMs,
      title: meetingTitle.value.trim() || undefined,
      live: true,
    });
    requireCurrentOperation(isCurrent);
    seenHostSignalHashes.clear();
    void startHostSignalWatch();
    meetingReceipt.value = appendTransactionFee(
      t("Meeting creation finalized in block {block}: {hash}", {
        block: liveMeetingResult.finality.blockHeight,
        hash: liveMeetingResult.hash,
      }),
      liveMeetingResult,
      t,
      transactionFeeHintForEndpoint(session.connection.toriiUrl),
    );
    if (!remoteAnswerApplied.value) {
      setStatus(t("Meeting link ready. Share it with the other participant."));
    }
  } catch (error) {
    if (!isCurrent() || error instanceof CancelledKaigiOperation) return;
    clearHostMeetingState();
    resetSignalState();
    setError(
      toUserFacingErrorMessage(
        error,
        t("Unable to create a Kaigi meeting link."),
      ),
    );
  } finally {
    if (isCurrent()) {
      meetingStarting.value = false;
      signalBusy.value = false;
    }
  }
};

const joinLoadedMeeting = async () => {
  const isCurrent = beginOperationContext();
  const invite = parsedInvite.value;
  if (!invite?.inviteSecretBase64Url) {
    setError(t("Load a meeting invite first."));
    return;
  }
  clockNowMs.value = Date.now();
  if (isKaigiMeetingExpired(invite)) {
    setError(t("This meeting invite has expired."));
    return;
  }
  if (!inviteCanUseAutomaticJoin.value || !activeAccount.value) {
    openManualConnection();
    return;
  }

  signalBusy.value = true;
  guestJoining.value = true;
  deviceSettingsOpen.value = false;
  meetingReceipt.value = "";
  setStatus(t("Joining meeting…"));
  try {
    manualRoomId.value = invite.callId;
    const answerDescription = await createAnswerPacketFromOffer({
      roomId: invite.callId,
      participantId: invite.hostParticipantId || "host",
      participantName: invite.hostDisplayName || t("Host"),
      walletIdentity: invite.hostAccountId,
      createdAtMs: invite.createdAtMs,
      localWalletIdentity: walletIdentity.value || undefined,
      description: invite.offerDescription,
    });

    requireCurrentOperation(isCurrent);
    if (isKaigiMeetingExpired(invite)) {
      throw new Error(t("This meeting invite has expired."));
    }
    try {
      const result = await joinKaigiMeeting({
        toriiUrl: session.connection.toriiUrl,
        chainId: session.connection.chainId,
        networkId: session.connection.networkId,
        networkPrefix: session.connection.networkPrefix,
        participantAccountId: activeAccount.value.accountId,
        callId: invite.callId,
        inviteSecretBase64Url: invite.inviteSecretBase64Url,
        participantId: participantId.value,
        participantName: participantName.value,
        answerDescription,
      });
      requireCurrentOperation(isCurrent);
      assertFinalizedSubmissionResult(result);
      meetingReceipt.value = appendTransactionFee(
        `${t(
          "Joined the meeting. Your encrypted answer was posted on-chain for the host to apply automatically.",
        )} ${t("Meeting join finalized in block {block}: {hash}", {
          block: result.finality.blockHeight,
          hash: result.hash,
        })}`,
        result,
        t,
        transactionFeeHintForEndpoint(session.connection.toriiUrl),
      );
      callStageActive.value = true;
      setStatus(t("Connecting to {name}…", { name: remoteDisplayName.value }));
    } catch (error) {
      if (!isCurrent() || error instanceof CancelledKaigiOperation) return;
      const automaticJoinError = toUserFacingErrorMessage(
        error,
        t("Unable to join the live Kaigi meeting."),
      );
      setStatus(
        t(
          "Answer packet ready. Automatic join failed, so send the manual answer packet to the host.",
        ),
      );
      errorMessage.value = t("Automatic join failed: {message}", {
        message: automaticJoinError,
      });
      openManualConnection();
    }
  } catch (error) {
    if (!isCurrent() || error instanceof CancelledKaigiOperation) return;
    setError(toUserFacingErrorMessage(error, t("Unable to create an answer.")));
  } finally {
    if (isCurrent()) {
      guestJoining.value = false;
      signalBusy.value = false;
    }
  }
};

const createManualOfferPacket = async () => {
  const isCurrent = beginOperationContext();
  if (!activeAccount.value) {
    setError(t("Save a wallet before using Kaigi."));
    return;
  }
  signalBusy.value = true;
  manualAction.value = "offer";
  try {
    clearHostMeetingState();
    parsedInvite.value = null;
    resetSignalState();
    callMode.value = "start";
    const meetingCode = createKaigiMeetingCode();
    const callId = buildKaigiCallId(DEFAULT_KAIGI_CALL_DOMAIN, meetingCode);
    manualRoomId.value = callId;
    hostMeetingCallId.value = callId;
    hostMeetingCode.value = meetingCode;
    await createOfferPacket(callId, {
      localWalletIdentity: walletIdentity.value || undefined,
    });
    requireCurrentOperation(isCurrent);
    openManualConnection();
    setStatus(
      t("Manual offer packet ready below. Send it to the other person."),
    );
  } catch (error) {
    if (!isCurrent() || error instanceof CancelledKaigiOperation) return;
    setError(
      toUserFacingErrorMessage(
        error,
        t("Unable to create a manual Kaigi offer."),
      ),
    );
  } finally {
    if (isCurrent()) {
      manualAction.value = null;
      signalBusy.value = false;
    }
  }
};

const createManualAnswerPacket = async () => {
  const isCurrent = beginOperationContext();
  signalBusy.value = true;
  manualAction.value = "answer";
  try {
    if (callMode.value !== "join") {
      // Answering someone else's offer makes this wallet the guest.
      clearHostMeetingState();
      callMode.value = "join";
    }
    const remotePacket = readIncomingPacket("offer");
    await createAnswerPacketFromOffer({
      roomId: remotePacket.roomId,
      participantId: remotePacket.participantId,
      participantName: remotePacket.participantName,
      walletIdentity: remotePacket.walletIdentity,
      createdAtMs: remotePacket.createdAtMs,
      description: remotePacket.description as { type: "offer"; sdp: string },
    });
    requireCurrentOperation(isCurrent);
    setStatus(t("Manual answer packet ready. Send it to the host."));
  } catch (error) {
    if (!isCurrent() || error instanceof CancelledKaigiOperation) return;
    setError(toUserFacingErrorMessage(error, t("Unable to create an answer.")));
  } finally {
    if (isCurrent()) {
      manualAction.value = null;
      signalBusy.value = false;
    }
  }
};

const applyAnswerPacket = async () => {
  const isCurrent = captureOperationContext();
  signalBusy.value = true;
  manualAction.value = "apply";
  try {
    const remotePacket = readIncomingPacket("answer");
    await applyRemoteAnswerDescription(
      remotePacket.description as { type: "answer"; sdp: string },
      {
        participantName: remotePacket.participantName,
        participantId: remotePacket.participantId,
        walletIdentity: remotePacket.walletIdentity,
      },
    );
  } catch (error) {
    if (!isCurrent() || error instanceof CancelledKaigiOperation) return;
    setError(toUserFacingErrorMessage(error, t("Unable to apply the answer.")));
  } finally {
    if (isCurrent()) {
      manualAction.value = null;
      signalBusy.value = false;
    }
  }
};

const maybeAutoApplyAnswerPacket = () => {
  if (callMode.value !== "start" || signalBusy.value) {
    return;
  }
  const peer = peerConnection.value;
  if (!peer?.localDescription || peer.remoteDescription) {
    return;
  }
  const packet = incomingPacket.value.trim();
  if (!packet || packet === lastAutoAppliedAnswerPacket.value) {
    return;
  }
  try {
    if (parseKaigiSignalInput(packet, "answer").kind !== "answer") {
      return;
    }
  } catch (_error) {
    return;
  }
  // A pasted answer for the pending offer connects right away.
  lastAutoAppliedAnswerPacket.value = packet;
  void applyAnswerPacket();
};

const hangUp = async () => {
  invalidatePendingOperations();
  const isCurrent = captureOperationContext();
  const account = activeAccount.value;
  const callId = hostMeetingCallId.value;
  const wasHosting = callMode.value === "start";
  const shouldEndLiveMeeting =
    wasHosting &&
    hostMeetingLive.value &&
    canUseAutomaticKaigi.value &&
    Boolean(account) &&
    Boolean(callId);
  const connection = { ...session.connection };
  // Keep New meeting disabled through vault cleanup and the end transaction.
  signalBusy.value = shouldEndLiveMeeting;

  clearHostSignalPolling();
  guestJoining.value = false;
  resetSignalState();
  stopLocalMedia();
  advancedSignalsOpen.value = false;
  deviceSettingsOpen.value = false;
  meetingReceipt.value = "";
  try {
    if (wasHosting) {
      clearHostMeetingState();
      manualRoomId.value = DEFAULT_ROOM_ID;
      await removePersistedHostSession(callId);
      if (!isCurrent()) return;
    } else {
      parsedInvite.value = null;
      inviteInput.value = "";
      callMode.value = "start";
      manualRoomId.value = DEFAULT_ROOM_ID;
    }

    if (!shouldEndLiveMeeting || !account) {
      setStatus(wasHosting ? t("Meeting ended.") : t("You left the meeting."));
      return;
    }

    setStatus(t("Meeting ended."));
    const result = await endKaigiMeeting({
      toriiUrl: connection.toriiUrl,
      chainId: connection.chainId,
      networkId: connection.networkId,
      networkPrefix: connection.networkPrefix,
      hostAccountId: account.accountId,
      callId,
    });
    requireCurrentOperation(isCurrent);
    assertFinalizedSubmissionResult(result);
    meetingReceipt.value = appendTransactionFee(
      t("Meeting end finalized in block {block}: {hash}", {
        block: result.finality.blockHeight,
        hash: result.hash,
      }),
      result,
      t,
      transactionFeeHintForEndpoint(connection.toriiUrl),
    );
  } catch (error) {
    if (!isCurrent()) return;
    setStatus(t("Meeting ended locally."));
    errorMessage.value = t(
      "Unable to publish the meeting end signal: {message}",
      {
        message: toUserFacingErrorMessage(error, t("Unknown Kaigi end error")),
      },
    );
  } finally {
    if (isCurrent()) signalBusy.value = false;
  }
};

watch(kaigiRuntimeContextKey, () => {
  invalidatePendingOperations();
  clearHostMeetingState();
  resetSignalState();
  stopLocalMedia();
  parsedInvite.value = null;
  inviteInput.value = "";
  callMode.value = "start";
  guestJoining.value = false;
  manualRoomId.value = DEFAULT_ROOM_ID;
  void restoreLatestHostMeetingSession();
});

watch(
  () => activeEndpointScope.value?.storageSegment,
  (storageSegment) => {
    clearHostSignalPolling();
    if (!storageSegment) {
      return;
    }
    if (hostMeetingLive.value && hostMeetingCallId.value) {
      void startHostSignalWatch();
    } else {
      void restoreLatestHostMeetingSession();
    }
  },
);

watch([incomingPacket, callMode, peerConnection], () => {
  maybeAutoApplyAnswerPacket();
});

watch(parsedInvite, (invite) => {
  if (inviteClockTimerId !== null) window.clearInterval(inviteClockTimerId);
  inviteClockTimerId = null;
  clockNowMs.value = Date.now();
  if (invite) {
    inviteClockTimerId = window.setInterval(() => {
      clockNowMs.value = Date.now();
    }, CALL_CLOCK_INTERVAL_MS);
  }
});

watch(stageSettingsRef, (panel) => {
  // The in-call settings open below the stage; bring them into view.
  panel?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
});

onMounted(() => {
  void refreshMediaDevices();
  loadInviteFromLocationHash();
  window.addEventListener("hashchange", loadInviteFromLocationHash);
  if (
    typeof window !== "undefined" &&
    !window.location.hash.includes("call=")
  ) {
    void restoreLatestHostMeetingSession();
  }
});

onBeforeUnmount(() => {
  disposed = true;
  invalidatePendingOperations();
  if (inviteClockTimerId !== null) window.clearInterval(inviteClockTimerId);
  window.removeEventListener("hashchange", loadInviteFromLocationHash);
  clearHostSignalPolling();
  clearCopyFeedback();
  resetSignalState();
  stopLocalMedia();
});
</script>

<style scoped>
.kaigi-layout {
  min-width: 0;
  display: grid;
  gap: var(--space-4);
}

.kaigi-error {
  margin: 0;
}

/* Pre-call: lobby and "Ready to join?" */

.kaigi-precall {
  container-type: inline-size;
  padding: var(--space-6);
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(17rem, 25rem);
  gap: var(--space-6);
  align-items: start;
  border-color: var(--color-border);
  background: var(--frost-panel-raised);
  box-shadow: var(--shadow-raised);
}

.kaigi-precall.is-green-room {
  grid-template-columns: minmax(18rem, 1.15fr) minmax(0, 1fr);
}

.kaigi-precall.is-green-room .kaigi-preview {
  order: -1;
}

.kaigi-precall-main {
  min-width: 0;
  display: grid;
  gap: var(--space-5);
  align-content: start;
}

.kaigi-hero {
  display: grid;
  gap: var(--space-2);
}

.kaigi-hero-icon {
  width: 44px;
  height: 44px;
  margin-block-end: var(--space-2);
  display: grid;
  place-items: center;
  border-radius: 12px;
  color: var(--color-accent);
  background: var(--color-accent-soft);
}

.kaigi-hero-icon .app-icon {
  width: 22px;
  height: 22px;
}

.kaigi-hero h2,
.kaigi-green-room-title {
  margin: 0;
  color: var(--color-text-strong);
  font-size: clamp(1.45rem, 2.4vw, 1.9rem);
  line-height: 1.15;
  letter-spacing: -0.02em;
}

.kaigi-hero .helper {
  max-width: 46ch;
  font-size: 0.92rem;
}

.kaigi-availability {
  margin: 0;
  flex-wrap: wrap;
}

/* Keep the explanation readable in the narrow column; the action sits below. */
.kaigi-availability :deep(.ui-alert-copy) {
  flex-basis: 16rem;
}

.kaigi-start {
  display: grid;
  justify-items: start;
  gap: var(--space-2);
}

.kaigi-new-meeting,
.kaigi-join-now {
  min-height: 54px;
  padding: 14px 26px;
  gap: 10px;
  border-radius: 14px;
  font-size: 1.02rem;
}

.kaigi-new-meeting .app-icon {
  width: 22px;
  height: 22px;
}

.kaigi-fee {
  margin: 0;
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  color: var(--color-text-muted);
  font-size: 0.78rem;
}

.kaigi-fee strong {
  color: var(--color-text);
  font-weight: 650;
}

.kaigi-divider {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  color: var(--color-text-muted);
  font-size: 0.78rem;
}

.kaigi-divider::before,
.kaigi-divider::after {
  content: "";
  height: 1px;
  flex: 1;
  background: var(--color-border);
}

.kaigi-join {
  display: grid;
  gap: var(--space-2);
}

.kaigi-join-label {
  color: var(--color-text);
  font-size: 0.86rem;
  font-weight: 650;
}

.kaigi-join-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: var(--space-2);
}

.kaigi-join-row input {
  width: 100%;
  font-family: var(--mono-font);
  font-size: 0.82rem;
}

.kaigi-join-row button {
  min-width: 6rem;
}

.kaigi-details > summary {
  width: fit-content;
  color: var(--color-text-muted);
  font-size: 0.84rem;
  font-weight: 650;
  cursor: pointer;
}

.kaigi-details[open] > summary {
  margin-block-end: var(--space-3);
}

.kaigi-options-body {
  display: grid;
  gap: var(--space-3);
  max-width: 28rem;
}

.kaigi-options-body label {
  display: grid;
  gap: 7px;
}

.kaigi-options-body input:not([type="checkbox"]) {
  width: 100%;
}

.kaigi-options-body .kaigi-check {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.kaigi-status {
  display: grid;
  gap: var(--space-2);
}

.kaigi-status-copy,
.kaigi-receipt {
  margin: 0;
  overflow-wrap: anywhere;
}

.kaigi-green-room {
  align-self: center;
}

.kaigi-green-room .section-label {
  color: var(--color-accent);
  font-size: 0.78rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.kaigi-green-room-host {
  margin: calc(var(--space-3) * -1) 0 0;
  color: var(--color-text);
  font-size: 0.95rem;
}

.kaigi-green-room-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
}

.kaigi-kpis {
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 var(--space-3);
}

.kaigi-kpis .kv {
  min-width: 0;
}

/* Camera preview */

.kaigi-preview {
  min-width: 0;
  display: grid;
  gap: var(--space-3);
}

.kaigi-preview-frame {
  position: relative;
  display: grid;
  width: 100%;
  min-width: 0;
  min-height: 17rem;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: var(--radius-panel);
  color: #f6f7fb;
  background: var(--color-media-stage);
  box-shadow: 0 18px 44px rgba(10, 12, 18, 0.24);
}

.kaigi-preview-frame video,
.kaigi-self-view video {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  /* Mirror the self view, as people expect from a camera preview. */
  transform: scaleX(-1);
  transition: opacity var(--duration-route) var(--ease-standard);
}

.kaigi-preview-frame video.is-visible,
.kaigi-self-view video.is-visible {
  opacity: 1;
}

.kaigi-preview-placeholder {
  position: relative;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: var(--space-2);
  /* Keep translated captions and the start button above the round controls. */
  padding: var(--space-3) var(--space-3) 80px;
  text-align: center;
}

.kaigi-preview-caption {
  color: rgba(246, 247, 251, 0.78);
  font-size: 0.82rem;
}

.kaigi-preview-start {
  margin-block-start: var(--space-1);
  min-height: 38px;
  padding: 8px 14px;
  font-size: 0.82rem;
}

.kaigi-preview-controls {
  position: absolute;
  inset-inline: 0;
  inset-block-end: var(--space-3);
  z-index: 2;
  display: flex;
  justify-content: center;
  gap: var(--space-3);
}

.kaigi-round-control {
  width: 46px;
  height: 46px;
  min-height: 46px;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 50%;
  color: #ffffff;
  background: rgba(14, 16, 22, 0.72);
}

.kaigi-round-control:hover:not(:disabled) {
  color: #ffffff;
  background: rgba(40, 44, 56, 0.82);
  transform: none;
}

.kaigi-round-control.is-off {
  border-color: transparent;
  background: #d93844;
}

.kaigi-round-control.is-off:hover:not(:disabled) {
  background: #c22f3b;
}

.kaigi-round-control.is-active {
  border-color: rgba(255, 255, 255, 0.6);
}

.kaigi-round-control .app-icon {
  width: 20px;
  height: 20px;
}

.kaigi-media-notice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: 10px 12px;
  border: 1px solid
    color-mix(in srgb, var(--color-warning) 32%, var(--color-border));
  border-radius: var(--radius-control);
  background: var(--color-warning-soft);
}

.kaigi-media-notice button {
  min-height: 36px;
  padding: 6px 12px;
  flex: 0 0 auto;
}

.kaigi-name-field {
  display: grid;
  gap: 7px;
  font-size: 0.86rem;
  font-weight: 650;
}

.kaigi-name-field input {
  width: 100%;
  font-weight: 400;
}

.kaigi-avatar {
  width: 4.5rem;
  height: 4.5rem;
  display: grid;
  place-items: center;
  border-radius: 50%;
  color: #ffffff;
  background: var(--color-accent-fill);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
  font-size: 1.6rem;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.kaigi-avatar-large {
  width: 7rem;
  height: 7rem;
  font-size: 2.5rem;
}

/* In-call stage. The media surface stays dark in both themes. */

.kaigi-call {
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--frost-border);
  border-radius: var(--radius-panel);
  background: #0c0d12;
  box-shadow: var(--shadow-raised);
}

.kaigi-stage {
  position: relative;
  isolation: isolate;
  min-height: clamp(26rem, 64vh, 48rem);
  overflow: hidden;
  color: #f6f7fb;
  background: var(--color-media-stage);
}

.kaigi-remote-video {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  opacity: 0;
  background: #050506;
  transition: opacity var(--duration-route) var(--ease-standard);
}

.kaigi-remote-video.is-visible {
  opacity: 1;
}

.kaigi-remote-placeholder {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
}

.kaigi-self-view {
  position: absolute;
  inset: 0;
  z-index: 1;
  overflow: hidden;
}

.kaigi-self-view.is-pip {
  inset: auto var(--space-4) var(--space-4) auto;
  z-index: 3;
  width: clamp(10rem, 24%, 17rem);
  aspect-ratio: 16 / 9;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: var(--radius-control);
  background: #15171e;
  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.55);
}

.kaigi-self-placeholder {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
}

.kaigi-self-view.is-pip .kaigi-avatar {
  width: 3rem;
  height: 3rem;
  font-size: 1.1rem;
}

.kaigi-tile-label {
  position: absolute;
  inset-inline-start: var(--space-3);
  inset-block-end: var(--space-3);
  z-index: 2;
  max-width: calc(100% - var(--space-5));
  padding: 4px 10px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  overflow: hidden;
  border-radius: var(--radius-round);
  color: #ffffff;
  background: rgba(8, 9, 13, 0.62);
  font-size: 0.78rem;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.kaigi-self-view:not(.is-pip) .kaigi-tile-label {
  inset-block-end: var(--space-4);
}

.kaigi-tile-label .app-icon {
  width: 14px;
  height: 14px;
  color: #ff8d8d;
}

.kaigi-remote-label {
  inset-block-end: var(--space-4);
  inset-inline-start: var(--space-4);
}

.kaigi-stage-bar {
  position: absolute;
  inset-inline: 0;
  inset-block-start: 0;
  z-index: 4;
  padding: var(--space-4);
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
  pointer-events: none;
}

.kaigi-stage-title {
  min-width: 0;
  padding: 5px 12px;
  display: flex;
  align-items: baseline;
  gap: var(--space-3);
  border-radius: var(--radius-round);
  background: rgba(8, 9, 13, 0.62);
}

.kaigi-stage-title strong {
  overflow: hidden;
  font-size: 0.98rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.kaigi-stage-clock {
  color: rgba(246, 247, 251, 0.74);
  font-size: 0.86rem;
  font-variant-numeric: tabular-nums;
}

.kaigi-stage-status {
  flex: 0 0 auto;
  padding: 5px 11px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  border-radius: var(--radius-round);
  color: #ffffff;
  background: rgba(8, 9, 13, 0.62);
  font-size: 0.76rem;
  font-weight: 650;
}

.kaigi-stage-status .ui-status-dot {
  color: #f1bd6b;
}

.kaigi-stage-status.is-connected .ui-status-dot {
  color: #70d6aa;
}

.kaigi-stage-status.is-failed .ui-status-dot {
  color: #ff7b7b;
}

.kaigi-stage-message {
  position: absolute;
  inset: 0;
  z-index: 3;
  padding: var(--space-6);
  display: grid;
  place-content: center;
  justify-items: center;
  gap: var(--space-3);
  text-align: center;
  background: rgba(5, 6, 10, 0.48);
}

.kaigi-stage-message h2 {
  margin: 0;
  color: #ffffff;
  font-size: 1.3rem;
}

.kaigi-stage-message p {
  max-width: 40ch;
  margin: 0;
  color: rgba(246, 247, 251, 0.8);
}

.kaigi-stage-message .ui-progress-spinner,
.kaigi-preview-placeholder .ui-progress-spinner {
  width: 26px;
  height: 26px;
  color: #ffffff;
}

.kaigi-stage-message.is-compact {
  inset: auto 0 var(--space-6);
  padding: 0 var(--space-4);
  display: flex;
  justify-content: center;
  background: none;
}

.kaigi-stage-message.is-compact p {
  padding: 8px 14px;
  border-radius: var(--radius-round);
  color: #ffffff;
  background: rgba(8, 9, 13, 0.7);
}

.kaigi-stage-message.is-compact .ui-progress-spinner {
  width: 18px;
  height: 18px;
}

.kaigi-invite-card {
  position: absolute;
  inset-inline-start: var(--space-5);
  inset-block-end: var(--space-5);
  z-index: 3;
  width: min(25rem, calc(100% - var(--space-6)));
  padding: var(--space-5);
  display: grid;
  gap: var(--space-3);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: var(--radius-panel);
  color: var(--color-text);
  background: var(--frost-panel-raised);
  -webkit-backdrop-filter: var(--frost-filter-panel);
  backdrop-filter: var(--frost-filter-panel);
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
}

.kaigi-invite-card h2 {
  margin: 0;
  color: var(--color-text-strong);
  font-size: 1.12rem;
}

.kaigi-invite-card p {
  margin: 0;
  color: var(--color-text-muted);
  font-size: 0.86rem;
  line-height: 1.5;
}

.kaigi-invite-link {
  width: 100%;
  min-height: 40px;
  font-family: var(--mono-font);
  font-size: 0.78rem;
  text-overflow: ellipsis;
}

.kaigi-copy-link {
  width: 100%;
}

.kaigi-copy-link .app-icon {
  width: 18px;
  height: 18px;
}

.kaigi-controls {
  padding: var(--space-3) var(--space-4);
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: var(--space-3);
  border-block-start: 1px solid rgba(255, 255, 255, 0.08);
  background: #0c0d12;
}

.kaigi-controls-group {
  grid-column: 2;
  display: flex;
  justify-content: center;
  gap: var(--space-2);
}

.kaigi-control {
  min-width: 5.25rem;
  min-height: 58px;
  padding: 6px 10px;
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 5px;
  border: 0;
  border-radius: 12px;
  color: #eef0f6;
  background: transparent;
  box-shadow: none;
  font-size: 0.74rem;
  font-weight: 650;
}

.kaigi-control:hover:not(:disabled) {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.09);
  box-shadow: none;
  transform: none;
}

.kaigi-control:disabled {
  border-color: transparent;
  color: rgba(238, 240, 246, 0.4);
  background: transparent;
}

.kaigi-control .app-icon {
  width: 22px;
  height: 22px;
}

.kaigi-control.is-off .app-icon {
  color: #ff7b7b;
}

.kaigi-control.is-active {
  background: rgba(255, 255, 255, 0.12);
}

.kaigi-leave {
  grid-column: 3;
  justify-self: end;
  min-height: 44px;
  padding: 10px 18px;
  gap: 8px;
  border-radius: var(--radius-round);
  color: #ffffff;
  background: #d93844;
}

.kaigi-leave:hover:not(:disabled) {
  color: #ffffff;
  background: #c22f3b;
}

.kaigi-leave:disabled {
  border-color: transparent;
  color: rgba(255, 255, 255, 0.72);
  background: rgba(217, 56, 68, 0.45);
}

/* Alone with the invite card on screen, the "You" badge adds nothing. */
.kaigi-stage.has-invite .kaigi-self-view .kaigi-tile-label {
  display: none;
}

.kaigi-leave .app-icon {
  width: 18px;
  height: 18px;
  /* A handset turned down reads as "end call". */
  transform: rotate(135deg);
}

.kaigi-stage-settings {
  padding: var(--space-4) var(--space-5) var(--space-5);
  display: grid;
  gap: var(--space-3);
  border-block-start: 1px solid var(--color-border);
  color: var(--color-text);
  background: var(--frost-panel-raised);
}

.kaigi-stage-settings .kaigi-kpis .kv {
  padding-block: var(--space-2);
}

/* Manual connection fallback */

.kaigi-signal-card {
  min-width: 0;
  padding: 0;
  overflow: hidden;
  border-color: var(--frost-border);
  background: var(--frost-panel-raised);
  box-shadow: var(--shadow-raised);
  -webkit-backdrop-filter: var(--frost-filter-panel);
  backdrop-filter: var(--frost-filter-panel);
}

.kaigi-advanced {
  min-width: 0;
}

.kaigi-advanced-summary {
  min-height: 60px;
  padding: var(--space-4) var(--space-5);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  list-style: none;
  cursor: pointer;
}

.kaigi-advanced-summary::-webkit-details-marker {
  display: none;
}

.kaigi-advanced-copy {
  min-width: 0;
  display: grid;
  gap: 3px;
}

.kaigi-advanced-title {
  color: var(--color-text-strong);
  font-weight: 700;
}

.kaigi-advanced-copy .helper {
  max-width: 74ch;
}

.kaigi-advanced-caret {
  width: 9px;
  height: 9px;
  flex: 0 0 9px;
  border-inline-end: 2px solid currentColor;
  border-block-end: 2px solid currentColor;
  color: var(--color-text-muted);
  transform: rotate(45deg);
  transition: transform var(--duration-fast) var(--ease-standard);
}

.kaigi-advanced[open] .kaigi-advanced-caret {
  transform: rotate(225deg);
}

.kaigi-advanced-body {
  padding: var(--space-5);
  display: grid;
  gap: var(--space-4);
  border-block-start: 1px solid var(--color-border);
  background: var(--frost-panel-soft);
  -webkit-backdrop-filter: var(--frost-filter-soft);
  backdrop-filter: var(--frost-filter-soft);
}

.kaigi-manual-steps {
  margin: 0;
  padding-inline-start: 1.2rem;
  display: grid;
  gap: var(--space-1);
  color: var(--color-text-muted);
  font-size: 0.86rem;
}

.kaigi-signal-actions {
  flex-wrap: wrap;
}

.kaigi-packet-grid {
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4);
}

.kaigi-packet-field {
  min-width: 0;
  display: grid;
  gap: 7px;
}

.kaigi-packet-field textarea {
  width: 100%;
  min-height: 14rem;
  font-family: var(--mono-font);
  font-size: 0.78rem;
  line-height: 1.5;
  unicode-bidi: plaintext;
}

@container (max-width: 760px) {
  .kaigi-precall,
  .kaigi-precall.is-green-room {
    grid-template-columns: minmax(0, 1fr);
  }

  .kaigi-precall.is-green-room .kaigi-preview {
    order: 0;
  }
}

@media (max-width: 1100px) {
  .kaigi-precall {
    padding: var(--space-5);
  }

  .kaigi-packet-grid,
  .kaigi-kpis {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 760px) {
  .kaigi-controls {
    grid-template-columns: 1fr auto;
  }

  .kaigi-controls-group {
    grid-column: 1;
    justify-content: flex-start;
  }

  .kaigi-leave {
    grid-column: 2;
  }

  .kaigi-control {
    min-width: 4.25rem;
  }

  .kaigi-invite-card {
    inset-inline: var(--space-3);
    inset-block-end: var(--space-3);
    width: auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  .kaigi-preview-frame video,
  .kaigi-self-view video,
  .kaigi-remote-video {
    transition: none;
  }
}
</style>
