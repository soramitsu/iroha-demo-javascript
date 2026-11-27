export type KaigiSignalKind = "offer" | "answer";

export type KaigiSignalDescription = {
  type: KaigiSignalKind;
  sdp: string;
};

export type KaigiSignalEnvelope = {
  schema: "kaigi-manual-signal/v1";
  kind: KaigiSignalKind;
  roomId: string;
  participantId: string;
  participantName: string;
  walletIdentity?: string;
  description: KaigiSignalDescription;
  createdAtMs: number;
};

export type ParsedKaigiSignalInput = {
  kind: KaigiSignalKind;
  roomId?: string;
  participantId?: string;
  participantName?: string;
  walletIdentity?: string;
  description: KaigiSignalDescription;
  createdAtMs?: number;
};

type BuildKaigiSignalEnvelopeInput = {
  kind: KaigiSignalKind;
  roomId: string;
  participantId: string;
  participantName: string;
  walletIdentity?: string;
  description: RTCSessionDescriptionInit;
  createdAtMs?: number;
};

type KaigiRemoteTrackEventInput = Pick<RTCTrackEvent, "streams" | "track">;

const trimString = (value: unknown): string => String(value ?? "").trim();

const isKaigiSignalKind = (value: unknown): value is KaigiSignalKind =>
  value === "offer" || value === "answer";

const hasExactKeys = (
  value: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[] = [],
): boolean => {
  const keys = Object.keys(value);
  const allowed = new Set([...required, ...optional]);
  return (
    required.every((key) => Object.prototype.hasOwnProperty.call(value, key)) &&
    keys.every((key) => allowed.has(key))
  );
};

const requireCanonicalString = (value: unknown, label: string): string => {
  if (typeof value !== "string" || !value || value.trim() !== value) {
    throw new Error(`${label} must be a non-empty canonical string.`);
  }
  return value;
};

export const normalizeKaigiParticipantId = (raw: string): string => {
  const source = trimString(raw);
  const base = source.length > 0 ? source : "participant";
  const normalized = base
    .toLowerCase()
    .split("")
    .map((char) => {
      if (
        (char >= "a" && char <= "z") ||
        (char >= "0" && char <= "9") ||
        char === "-"
      ) {
        return char;
      }
      if (char === "_") {
        return "-";
      }
      if (char.trim() === "") {
        return "-";
      }
      return "";
    })
    .join("")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return normalized.length > 0 ? normalized : "participant";
};

export const buildKaigiSignalEnvelope = (
  input: BuildKaigiSignalEnvelopeInput,
): KaigiSignalEnvelope => {
  const roomId = trimString(input.roomId);
  const participantName = trimString(input.participantName);
  const participantId = normalizeKaigiParticipantId(input.participantId);
  const walletIdentity = trimString(input.walletIdentity);
  const descriptionType = input.description.type;
  const descriptionSdp = String(input.description.sdp ?? "");
  const createdAtMs = input.createdAtMs ?? Date.now();

  if (!roomId) {
    throw new Error("Kaigi room ID is required.");
  }
  if (!participantName) {
    throw new Error("Kaigi participant name is required.");
  }
  if (!isKaigiSignalKind(input.kind)) {
    throw new Error("Kaigi packet kind must be offer or answer.");
  }
  if (!isKaigiSignalKind(descriptionType)) {
    throw new Error("Kaigi session description type must be offer or answer.");
  }
  if (descriptionType !== input.kind) {
    throw new Error("Kaigi packet kind must match the session description.");
  }
  if (!trimString(descriptionSdp)) {
    throw new Error("Kaigi session description is missing SDP.");
  }
  if (!Number.isSafeInteger(createdAtMs) || createdAtMs <= 0) {
    throw new Error("Kaigi packet creation time is invalid.");
  }

  return {
    schema: "kaigi-manual-signal/v1",
    kind: input.kind,
    roomId,
    participantId,
    participantName,
    ...(walletIdentity ? { walletIdentity } : {}),
    description: {
      type: descriptionType,
      sdp: descriptionSdp,
    },
    createdAtMs,
  };
};

export const stringifyKaigiSignalEnvelope = (
  envelope: KaigiSignalEnvelope,
): string => JSON.stringify(envelope, null, 2);

export const parseKaigiSignalEnvelope = (raw: string): KaigiSignalEnvelope => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (_error) {
    throw new Error("Kaigi packet is invalid.");
  }
  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed) ||
    !hasExactKeys(
      parsed as Record<string, unknown>,
      [
        "schema",
        "kind",
        "roomId",
        "participantId",
        "participantName",
        "description",
        "createdAtMs",
      ],
      ["walletIdentity"],
    )
  ) {
    throw new Error("Kaigi packet does not match the current schema.");
  }
  const record = parsed as Record<string, unknown>;
  const kind = record.kind;
  const description = record.description;

  if (record.schema !== "kaigi-manual-signal/v1") {
    throw new Error("Unsupported Kaigi packet schema.");
  }
  if (!isKaigiSignalKind(kind)) {
    throw new Error("Kaigi packet kind must be offer or answer.");
  }
  if (
    !description ||
    typeof description !== "object" ||
    Array.isArray(description) ||
    !hasExactKeys(description as Record<string, unknown>, ["type", "sdp"])
  ) {
    throw new Error("Kaigi packet description is invalid.");
  }
  const descriptionRecord = description as Record<string, unknown>;
  if (!isKaigiSignalKind(descriptionRecord.type)) {
    throw new Error("Kaigi packet description is invalid.");
  }
  if (descriptionRecord.type !== kind) {
    throw new Error("Kaigi packet kind must match the session description.");
  }

  const roomId = requireCanonicalString(record.roomId, "Kaigi packet room ID");
  const participantName = requireCanonicalString(
    record.participantName,
    "Kaigi packet participant name",
  );
  const participantId = requireCanonicalString(
    record.participantId,
    "Kaigi packet participant ID",
  );
  if (normalizeKaigiParticipantId(participantId) !== participantId) {
    throw new Error("Kaigi packet participant ID is not canonical.");
  }
  if (
    typeof descriptionRecord.sdp !== "string" ||
    !trimString(descriptionRecord.sdp)
  ) {
    throw new Error("Kaigi packet SDP is required.");
  }
  const createdAtMs = record.createdAtMs;
  if (!Number.isSafeInteger(createdAtMs) || Number(createdAtMs) <= 0) {
    throw new Error("Kaigi packet creation time is invalid.");
  }
  let walletIdentity: string | undefined;
  if (Object.prototype.hasOwnProperty.call(record, "walletIdentity")) {
    walletIdentity = requireCanonicalString(
      record.walletIdentity,
      "Kaigi packet wallet identity",
    );
  }

  return {
    schema: "kaigi-manual-signal/v1",
    kind,
    roomId,
    participantId,
    participantName,
    ...(walletIdentity === undefined ? {} : { walletIdentity }),
    description: {
      type: descriptionRecord.type,
      sdp: descriptionRecord.sdp,
    },
    createdAtMs: Number(createdAtMs),
  };
};

export const parseKaigiSignalInput = (
  raw: string,
  expectedKind?: KaigiSignalKind,
): ParsedKaigiSignalInput => {
  const envelope = parseKaigiSignalEnvelope(raw);
  if (expectedKind && envelope.kind !== expectedKind) {
    throw new Error("Kaigi packet kind does not match the requested action.");
  }

  return {
    kind: envelope.kind,
    roomId: envelope.roomId,
    participantId: envelope.participantId,
    participantName: envelope.participantName,
    ...(envelope.walletIdentity
      ? { walletIdentity: envelope.walletIdentity }
      : {}),
    createdAtMs: envelope.createdAtMs,
    description: envelope.description,
  };
};

export const mergeKaigiRemoteTrackIntoStream = (
  currentStream: MediaStream | null,
  event: KaigiRemoteTrackEventInput,
): MediaStream | null => {
  const nextStream = currentStream ?? new MediaStream();
  const existingTrackIds = new Set(
    nextStream
      .getTracks()
      .map((track) => trimString(track.id))
      .filter(Boolean),
  );
  let addedTrack = false;

  event.streams.forEach((stream) => {
    stream.getTracks().forEach((track) => {
      const trackId = trimString(track.id);
      if (trackId && existingTrackIds.has(trackId)) {
        return;
      }
      nextStream.addTrack(track);
      if (trackId) {
        existingTrackIds.add(trackId);
      }
      addedTrack = true;
    });
  });

  const remoteTrackId = trimString(event.track?.id);
  if (!remoteTrackId) {
    return addedTrack || nextStream.getTracks().length > 0
      ? nextStream
      : currentStream;
  }
  if (!existingTrackIds.has(remoteTrackId)) {
    nextStream.addTrack(event.track);
    addedTrack = true;
  }

  return addedTrack || nextStream.getTracks().length > 0
    ? nextStream
    : currentStream;
};
