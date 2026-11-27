import { Buffer } from "node:buffer";

import { describe, expect, it } from "vitest";

import {
  KAIGI_CALL_METADATA_SCHEMA,
  KAIGI_CALL_OFFER_SCHEMA,
  KAIGI_CHAIN_ANSWER_SCHEMA,
  KAIGI_CHAIN_SIGNAL_SCHEMA,
  normalizeFirstReleaseKaigiCallMetadata,
  KAIGI_OFFER_CLOCK_SKEW_MS,
  KAIGI_OFFER_MAX_LEAD_MS,
  normalizeFirstReleaseKaigiCallOfferPayload,
  normalizeFirstReleaseKaigiChainAnswerPayload,
  normalizeFirstReleaseKaigiChainSignalMetadata,
  requireFirstReleaseKaigiMeetingPrivacy,
  toFirstReleaseKaigiUiEvent,
} from "../electron/firstReleaseKaigiPayloads";

const CALL_ID = "default.universal:kaigi-weekly-sync";
const ACCOUNT_ID = "testuﾛ1NﾐヱﾇCﾍUovﾏﾊｺｸﾛJbｵVtﾍykRﾗﾊhﾄﾏKqTjUｺwﾒrym3GS93U";
const OTHER_ACCOUNT_ID =
  "testuロ1Q4gマZJC8ナヰvLFヒヌムU2ナスpヲuT4eフPavルセNナgw54ムV9U4YY";
const NETWORK_PREFIX = 369;
const SCHEDULED_START_MS = 1_700_000_000_000;
const CREATED_AT_MS = 1_699_999_999_000;

const base64Url = (bytes: number, fill: number): string =>
  Buffer.alloc(bytes, fill).toString("base64url");

const secretBox = () => ({
  schema: "iroha-demo-kaigi-secret-box/v1" as const,
  saltBase64Url: base64Url(16, 1),
  ivBase64Url: base64Url(12, 2),
  ciphertextBase64Url: base64Url(32, 3),
  authTagBase64Url: base64Url(16, 4),
});

const sealedBox = () => ({
  schema: "iroha-demo-kaigi-sealed-box/v1" as const,
  ephemeralPublicKeyBase64Url: base64Url(32, 5),
  saltBase64Url: base64Url(16, 6),
  ivBase64Url: base64Url(12, 7),
  ciphertextBase64Url: base64Url(32, 8),
  authTagBase64Url: base64Url(16, 9),
});

const offer = () => ({
  schema: KAIGI_CALL_OFFER_SCHEMA,
  callId: CALL_ID,
  hostAccountId: ACCOUNT_ID,
  hostDisplayName: "Host",
  hostParticipantId: "host-one",
  hostKaigiPublicKeyBase64Url: base64Url(32, 10),
  createdAtMs: CREATED_AT_MS,
  description: { type: "offer", sdp: "v=0\r\n" },
});

const answer = () => ({
  schema: KAIGI_CHAIN_ANSWER_SCHEMA,
  callId: CALL_ID,
  kind: "answer",
  participantAccountId: ACCOUNT_ID,
  participantId: "participant-one",
  participantName: "Participant",
  walletIdentity: ACCOUNT_ID,
  roomId: CALL_ID,
  createdAtMs: CREATED_AT_MS,
  description: { type: "answer", sdp: "v=0\r\n" },
});

describe("first-release Kaigi payload boundary", () => {
  it("accepts only transparent live meetings", () => {
    expect(requireFirstReleaseKaigiMeetingPrivacy("transparent")).toBe(
      "transparent",
    );
    expect(() => requireFirstReleaseKaigiMeetingPrivacy("private")).toThrow(
      /exactly transparent/u,
    );
  });

  it("binds call metadata to the call, schedule, state, and exact schema", () => {
    const payload = {
      schema: KAIGI_CALL_METADATA_SCHEMA,
      meetingCode: "weekly-sync",
      expiresAtMs: SCHEDULED_START_MS + 24 * 60 * 60 * 1_000,
      live: true,
      privacyMode: "transparent",
      encryptedOffer: secretBox(),
    };
    expect(
      normalizeFirstReleaseKaigiCallMetadata(payload, {
        callId: CALL_ID,
        privacyMode: "transparent",
        scheduledStartMs: SCHEDULED_START_MS,
        live: true,
      }),
    ).toEqual(payload);
    expect(() =>
      normalizeFirstReleaseKaigiCallMetadata(
        { ...payload, peerIdentityReveal: "Hidden" },
        {
          callId: CALL_ID,
          privacyMode: "transparent",
          scheduledStartMs: SCHEDULED_START_MS,
          live: true,
        },
      ),
    ).toThrow(/fields must match/u);
    expect(() =>
      normalizeFirstReleaseKaigiCallMetadata(
        { ...payload, meeting_code: payload.meetingCode },
        {
          callId: CALL_ID,
          privacyMode: "transparent",
          scheduledStartMs: SCHEDULED_START_MS,
          live: true,
        },
      ),
    ).toThrow(/fields must match/u);
    expect(() =>
      normalizeFirstReleaseKaigiCallMetadata(
        { ...payload, live: false },
        {
          callId: CALL_ID,
          privacyMode: "transparent",
          scheduledStartMs: SCHEDULED_START_MS,
          live: true,
        },
      ),
    ).toThrow(/live is cross-wired/u);
  });

  it("normalizes an offer and rejects implicit participant or account repair", () => {
    expect(
      normalizeFirstReleaseKaigiCallOfferPayload(offer(), {
        callId: CALL_ID,
        privacyMode: "transparent",
        hostAccountId: ACCOUNT_ID,
        createdAtMs: CREATED_AT_MS,
        networkPrefix: NETWORK_PREFIX,
      }),
    ).toEqual(offer());
    expect(() =>
      normalizeFirstReleaseKaigiCallOfferPayload(
        { ...offer(), hostParticipantId: " Host One " },
        {
          callId: CALL_ID,
          privacyMode: "transparent",
          hostAccountId: ACCOUNT_ID,
          createdAtMs: CREATED_AT_MS,
          networkPrefix: NETWORK_PREFIX,
        },
      ),
    ).toThrow(/bounded canonical text|canonical participant identifier/u);
    expect(() =>
      normalizeFirstReleaseKaigiCallOfferPayload(offer(), {
        callId: CALL_ID,
        privacyMode: "transparent",
        hostAccountId: OTHER_ACCOUNT_ID,
        createdAtMs: CREATED_AT_MS,
        networkPrefix: NETWORK_PREFIX,
      }),
    ).toThrow(/host identity is cross-wired/u);
  });

  it("binds the sealed offer time to a window around the call's block time", () => {
    const readAt = (blockTimeMs: number) => () =>
      normalizeFirstReleaseKaigiCallOfferPayload(offer(), {
        callId: CALL_ID,
        privacyMode: "transparent",
        hostAccountId: ACCOUNT_ID,
        createdAtMs: blockTimeMs,
        networkPrefix: NETWORK_PREFIX,
      });
    // Torii reports the committing block's time, a little after the host
    // sealed the offer; a host clock slightly ahead of the block is tolerated.
    expect(readAt(CREATED_AT_MS + 4_000)).not.toThrow();
    expect(readAt(CREATED_AT_MS + KAIGI_OFFER_MAX_LEAD_MS)).not.toThrow();
    expect(readAt(CREATED_AT_MS - KAIGI_OFFER_CLOCK_SKEW_MS)).not.toThrow();
    expect(readAt(CREATED_AT_MS + KAIGI_OFFER_MAX_LEAD_MS + 1)).toThrow(
      /createdAtMs is cross-wired/u,
    );
    expect(readAt(CREATED_AT_MS - KAIGI_OFFER_CLOCK_SKEW_MS - 1)).toThrow(
      /createdAtMs is cross-wired/u,
    );
  });

  it("binds encrypted signal metadata and plaintext answers to one carrier", () => {
    const metadata = {
      schema: KAIGI_CHAIN_SIGNAL_SCHEMA,
      callId: CALL_ID,
      signalKind: "answer",
      hostAccountId: ACCOUNT_ID,
      participantAccountId: ACCOUNT_ID,
      createdAtMs: CREATED_AT_MS,
      encryptedSignal: sealedBox(),
    };
    expect(
      normalizeFirstReleaseKaigiChainSignalMetadata(metadata, {
        callId: CALL_ID,
        createdAtMs: CREATED_AT_MS,
        networkPrefix: NETWORK_PREFIX,
      }),
    ).toEqual(metadata);
    expect(
      normalizeFirstReleaseKaigiChainAnswerPayload(answer(), {
        callId: CALL_ID,
        createdAtMs: CREATED_AT_MS,
        participantAccountId: ACCOUNT_ID,
        networkPrefix: NETWORK_PREFIX,
      }),
    ).toEqual(answer());
    expect(() =>
      normalizeFirstReleaseKaigiChainAnswerPayload(
        { ...answer(), room_id: CALL_ID },
        {
          callId: CALL_ID,
          createdAtMs: CREATED_AT_MS,
          participantAccountId: ACCOUNT_ID,
          networkPrefix: NETWORK_PREFIX,
        },
      ),
    ).toThrow(/fields must match/u);
  });

  describe("call events projected into the renderer shape", () => {
    const OTHER_CALL_ID = "default.universal:kaigi-other";
    const call = {
      call_id: CALL_ID,
      domain: "default.universal",
      call_name: "kaigi-weekly-sync",
    };
    const rosterUpdated = {
      kind: "roster_updated" as const,
      call,
      privacy_mode: "transparent" as const,
      participant_count: 2,
      commitment_count: 0,
      nullifier_count: 0,
    };
    const ended = {
      kind: "ended" as const,
      call,
      status: "ended" as const,
      ended_at_ms: SCHEDULED_START_MS,
    };
    const relayManifestUpdated = {
      kind: "relay_manifest_updated" as const,
      call,
      hop_count: 3,
      expiry_ms: SCHEDULED_START_MS + 600_000,
    };
    const usageUpdated = {
      kind: "usage_updated" as const,
      call,
      total_duration_ms: 90_000,
      total_billed_gas: 42,
      segments_recorded: 2,
    };
    const project = (event: unknown, watchedCallId = CALL_ID) =>
      toFirstReleaseKaigiUiEvent(
        event as Parameters<typeof toFirstReleaseKaigiUiEvent>[0],
        watchedCallId,
      );
    const without = (event: Record<string, unknown>, field: string) =>
      Object.fromEntries(
        Object.entries(event).filter(([key]) => key !== field),
      );

    it("projects only exact normalized SDK events into the renderer shape", () => {
      expect(project(rosterUpdated)).toEqual({
        kind: "roster_updated",
        callId: CALL_ID,
      });
      expect(project(ended)).toEqual({
        kind: "ended",
        callId: CALL_ID,
        endedAtMs: SCHEDULED_START_MS,
      });
    });

    it("projects relay-manifest and usage events with their exact fields", () => {
      expect(project(relayManifestUpdated)).toEqual({
        kind: "relay_manifest_updated",
        callId: CALL_ID,
        hopCount: 3,
        expiryMs: SCHEDULED_START_MS + 600_000,
      });
      expect(project(usageUpdated)).toEqual({
        kind: "usage_updated",
        callId: CALL_ID,
        totalDurationMs: 90_000,
        totalBilledGas: 42,
        segmentsRecorded: 2,
      });
      // A cleared manifest and an unused call report zeroes.
      expect(
        project({ ...relayManifestUpdated, hop_count: 0, expiry_ms: 0 }),
      ).toEqual({
        kind: "relay_manifest_updated",
        callId: CALL_ID,
        hopCount: 0,
        expiryMs: 0,
      });
      expect(
        project({
          ...usageUpdated,
          total_duration_ms: 0,
          total_billed_gas: 0,
          segments_recorded: 0,
        }),
      ).toEqual({
        kind: "usage_updated",
        callId: CALL_ID,
        totalDurationMs: 0,
        totalBilledGas: 0,
        segmentsRecorded: 0,
      });
    });

    it.each([
      ["roster_updated", rosterUpdated],
      ["ended", ended],
      ["relay_manifest_updated", relayManifestUpdated],
      ["usage_updated", usageUpdated],
    ])("binds %s to the watched call", (_kind, event) => {
      expect(() => project(event, OTHER_CALL_ID)).toThrow(/cross-wired/u);
      expect(() =>
        project({
          ...event,
          call: {
            call_id: OTHER_CALL_ID,
            domain: "default.universal",
            call_name: "kaigi-other",
          },
        }),
      ).toThrow(/cross-wired/u);
      expect(() => project(event, "not a call id")).toThrow(
        /Watched Kaigi call id/u,
      );
    });

    it.each([
      ["roster_updated", rosterUpdated],
      ["ended", ended],
      ["relay_manifest_updated", relayManifestUpdated],
      ["usage_updated", usageUpdated],
    ])("rejects %s with extra or missing fields", (_kind, event) => {
      expect(() => project({ ...event, extra: true })).toThrow(
        /fields must match/u,
      );
      expect(() =>
        project({ ...event, call: { ...call, relay: "extra" } }),
      ).toThrow(/fields must match/u);
      expect(() =>
        project({ ...event, call: without(call, "domain") }),
      ).toThrow(/fields must match/u);
      for (const field of Object.keys(event)) {
        if (field === "kind") continue;
        expect(() => project(without(event, field))).toThrow(
          /fields must match/u,
        );
      }
    });

    it("rejects unknown kinds, mixed fields, and inexact counters", () => {
      for (const kind of [
        "relay_health_updated",
        "constructor",
        7,
        undefined,
      ]) {
        expect(() => project({ ...usageUpdated, kind })).toThrow(
          /kind is unsupported/u,
        );
      }
      expect(() => project(null)).toThrow(/plain object/u);
      expect(() =>
        project({ ...usageUpdated, kind: "relay_manifest_updated" }),
      ).toThrow(/fields must match/u);
      expect(() => project({ ...ended, status: "active" })).toThrow(
        /status must be ended/u,
      );
      for (const value of [-1, 1.5, "3", 0x1_0000_0000, 3n, null]) {
        expect(() =>
          project({ ...relayManifestUpdated, hop_count: value }),
        ).toThrow(/hopCount/u);
        expect(() =>
          project({ ...usageUpdated, segments_recorded: value }),
        ).toThrow(/segmentsRecorded/u);
      }
      // Counters beyond the safe-integer range are rejected, never rounded.
      for (const value of [-1, 1.5, "1", 2 ** 53, 1n << 53n, null]) {
        expect(() =>
          project({ ...relayManifestUpdated, expiry_ms: value }),
        ).toThrow(/expiryMs/u);
        expect(() =>
          project({ ...usageUpdated, total_duration_ms: value }),
        ).toThrow(/totalDurationMs/u);
        expect(() =>
          project({ ...usageUpdated, total_billed_gas: value }),
        ).toThrow(/totalBilledGas/u);
      }
    });
  });
});
