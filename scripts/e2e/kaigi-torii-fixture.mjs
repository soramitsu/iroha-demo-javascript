// Loopback Torii write surface for the two-wallet Kaigi smoke check.
//
// Meeting and signal records come only from the signed transactions this
// server receives. It verifies canonical request signatures for the two
// disposable accounts, binds each submission to the exact quoted payload,
// answers the pipeline with a bodyless 204, holds the first status at Queued,
// then serves Applied state and stable explorer transaction, block and
// metrics evidence. Invite secrets and SDP stay in memory. The call event
// stream is account-gated as on Torii: only a verified canonical signature
// with an unused nonce opens one, anything else gets 401. Every stream is
// logged with its account and the event kinds written to it.
import { isDeepStrictEqual } from "node:util";
import {
  XOR_ASSET_DEFINITION_ID,
  hasCanonicalAuth,
  verifyCanonicalRequest,
} from "./current-read-api-fixture.mjs";

class FixtureAssertion extends Error {}
const requireFixture = (condition, message) => {
  if (!condition) throw new FixtureAssertion(message);
};

// Find the first value stored under `key` anywhere in a decoded JSON model.
const findKey = (value, key, depth = 0) => {
  if (!value || typeof value !== "object" || depth > 12) return undefined;
  if (!Array.isArray(value) && Object.hasOwn(value, key)) return value[key];
  for (const child of Array.isArray(value) ? value : Object.values(value)) {
    const found = findKey(child, key, depth + 1);
    if (found !== undefined) return found;
  }
  return undefined;
};

// Metadata values may decode as JSON text; accept either representation.
const asJson = (value) => {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

const markedHashHex = (seed) => {
  const bytes = Buffer.alloc(32, seed & 0xff);
  bytes.writeUInt32BE(seed >>> 0, 0);
  bytes[31] |= 1;
  return bytes.toString("hex");
};
const signatureHex = (value) => {
  const candidate = Array.isArray(value) ? value[0] : value;
  const text = typeof candidate === "string" ? candidate : "";
  return /^(?:[0-9A-Fa-f]{2})+$/u.test(text) ? text.toLowerCase() : "00";
};
const utc = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/u, "Z");

/**
 * Routes for createWalletToriiFixture. `sdk` must expose the native-backed
 * decodeSignedTransaction, hashSignedTransaction and noritoDecodeInstruction
 * plus NetworkId and canonicalRequestSignatureMessage.
 */
export const createKaigiRoutes = ({ sdk, networkPrefix, networkId }) => {
  const participants = [];
  const quotes = new Map();
  const pending = [];
  const transactions = new Map();
  const statusChecks = new Map();
  const transactionReads = new Map();
  const blockReads = new Map();
  const signals = [];
  const writes = [];
  const sseClients = new Map();
  const streams = [];
  const streamNonces = new Set();
  const rejectedStreams = [];
  const events = [];
  const failures = [];
  const retiredMetadataKeys = new Set();
  let meeting = null;
  let quoteCount = 0;
  let verifiedPolls = 0;
  let unavailablePolls = 0;
  let pollAvailable = true;
  let holdFirstStatus = true;
  let height = 1;

  const fee = {
    kind: { kind: "nexus", value: null },
    asset_definition_id: XOR_ASSET_DEFINITION_ID,
    max_amount: "2.5",
  };
  const verifySigner = async ({ req, url, body }) => {
    requireFixture(
      hasCanonicalAuth(req.headers),
      "request lacks canonical authentication headers",
    );
    for (const participant of participants) {
      if (
        await verifyCanonicalRequest({
          sdk,
          req,
          url,
          body,
          networkId: networkId(),
          publicKeyHex: participant.publicKeyHex,
        })
      ) {
        return participant;
      }
    }
    throw new FixtureAssertion(
      "canonical signature does not verify for a provisioned account and NetworkId",
    );
  };
  const metrics = () => ({
    peers: 1,
    domains: 1,
    accounts: participants.length,
    assets: 1,
    transactions_accepted: transactions.size,
    transactions_rejected: 0,
    block: height,
    block_created_at: utc(Date.now() - 1000),
    finalized_block: height,
    avg_commit_time: { ms: 1000 },
    avg_block_time: { ms: 1000 },
  });
  // Torii frames each call event as `event: kaigi.call` with one JSON line.
  const pushEvent = (event) => {
    events.push(event.kind);
    const frame = `event: kaigi.call\ndata: ${JSON.stringify(event)}\n\n`;
    for (const [client, stream] of sseClients) {
      client.write(frame);
      stream.delivered.push(event.kind);
    }
  };
  const callIdentity = () => ({
    call_id: meeting.call_id,
    domain: meeting.domain,
    call_name: meeting.call_name,
  });

  const apply = (decoded, signer, txHash) => {
    const authority = findKey(decoded, "authority");
    requireFixture(
      authority === signer.accountId,
      "submitted authority must be the quoting account",
    );
    const quote = quotes.get(signer.accountId);
    requireFixture(quote, "submit must follow an authenticated fee quote");
    const feePayment = findKey(decoded, "fee_payment");
    requireFixture(
      isDeepStrictEqual(
        JSON.parse(JSON.stringify(feePayment)),
        JSON.parse(JSON.stringify(quote.intent)),
      ),
      "submit must carry the exact quoted fee intent",
    );
    quotes.delete(signer.accountId);
    const metadata = asJson(findKey(decoded, "metadata")) ?? {};
    for (const key of ["gas_asset_id", "gas_limit", "fee_sponsor"]) {
      if (metadata && typeof metadata === "object" && key in metadata) {
        retiredMetadataKeys.add(key);
      }
    }
    let instruction = findKey(decoded, "Kaigi");
    if (!instruction) {
      const frames = findKey(decoded, "Instructions");
      requireFixture(
        Array.isArray(frames) && frames.length === 1,
        "expected exactly one Kaigi instruction",
      );
      const [frame] = frames;
      const model =
        typeof frame === "string"
          ? sdk.noritoDecodeInstruction(
              Buffer.from(frame, "base64"),
              networkPrefix,
            )
          : frame;
      instruction = findKey(model, "Kaigi");
    }
    requireFixture(instruction, "the transaction carries no Kaigi instruction");
    const kind = Object.keys(instruction)[0];
    const body = instruction[kind];
    const now = Date.now();
    if (kind === "CreateKaigi") {
      const call = body.call ?? body;
      const callId = findKey(call, "id") ?? call.call_id;
      const domain = callId.domain_id ?? callId.domain;
      const callName = callId.call_name ?? callId.name;
      requireFixture(
        !meeting || meeting.status === "ended",
        "a meeting is already active",
      );
      requireFixture(
        findKey(call, "host") === signer.accountId,
        "the signer must host the meeting it creates",
      );
      const kaigiCall = asJson(findKey(call, "kaigi_call"));
      requireFixture(
        kaigiCall?.encryptedOffer?.ciphertextBase64Url,
        "the host must publish an encrypted offer",
      );
      const scheduled = findKey(call, "scheduled_start_ms");
      meeting = {
        call_id: `${domain}:${callName}`,
        domain,
        call_name: callName,
        host_account_id: signer.accountId,
        gas_rate_per_minute: 0,
        metadata: { kaigi_call: kaigiCall },
        privacy_mode: "transparent",
        room_policy: "authenticated",
        participant_count: 1,
        commitment_count: 0,
        nullifier_count: 0,
        usage_commitment_count: 0,
        status: "active",
        created_at_ms: now,
        total_duration_ms: 0,
        total_billed_gas: 0,
        segments_recorded: 0,
        ...(typeof call.title === "string" ? { title: call.title } : {}),
        ...(scheduled === undefined || scheduled === null
          ? {}
          : { scheduled_start_ms: Number(scheduled) }),
      };
    } else if (kind === "JoinKaigi") {
      const record = asJson(findKey(decoded, "kaigi_signal"));
      requireFixture(
        meeting?.status === "active" &&
          findKey(body, "participant") === signer.accountId &&
          signer.accountId !== meeting.host_account_id &&
          record?.callId === meeting.call_id &&
          record.hostAccountId === meeting.host_account_id &&
          record.participantAccountId === signer.accountId &&
          record.signalKind === "answer" &&
          typeof record.encryptedSignal?.ciphertextBase64Url === "string",
        "the encrypted answer must name this room, its host and its signer",
      );
      signals.push({
        entrypoint_hash: txHash,
        authority: signer.accountId,
        timestamp_ms: now,
        call_id: meeting.call_id,
        signal_kind: "answer",
        host_account_id: meeting.host_account_id,
        participant_account_id: signer.accountId,
        created_at_ms: record.createdAtMs,
        metadata: record,
      });
      meeting.participant_count += 1;
    } else {
      requireFixture(
        kind === "EndKaigi" &&
          meeting?.status === "active" &&
          meeting.host_account_id === signer.accountId,
        "only the host may end the room",
      );
      meeting.status = "ended";
      meeting.ended_at_ms = now;
    }
    writes.push(kind);
    return kind;
  };

  const routes = async ({ req, res, url, path, body, send }) => {
    try {
      if (req.method === "POST" && path === "/v1/fees/quote") {
        const signer = await verifySigner({ req, url, body });
        const request = JSON.parse(body.toString("utf8"));
        requireFixture(
          Object.keys(request).length === 1 &&
            request.payload &&
            !("signature" in request.payload),
          "only the unsigned payload belongs in the fee quote",
        );
        const intent = {
          payer: "authority",
          value: { charge_limits: [fee], gas_limit: null },
        };
        quoteCount += 1;
        quotes.set(signer.accountId, { intent, draft: request.payload });
        send(res, 200, {
          intent,
          observation: {
            ledger_time_ms: Date.now(),
            next_block_height: height + 1,
            route_dataspace_id: 0,
          },
          components: [fee],
          capacities: [],
          decision: {
            status: "accepted",
            value: {
              debit_source: { kind: "account", value: signer.accountId },
              program_revision: null,
            },
          },
        });
        return true;
      }
      if (req.method === "POST" && path === "/v1/pipeline/transactions") {
        const decoded = sdk.decodeSignedTransaction(body, networkPrefix);
        let computedHash = null;
        try {
          computedHash = String(sdk.hashSignedTransaction(body)).toLowerCase();
        } catch {
          /* Bound to the first status read below. */
        }
        const authority = findKey(decoded, "authority");
        const signer = participants.find(
          (participant) => participant.accountId === authority,
        );
        requireFixture(signer, "submitted authority must be provisioned");
        pending.push({ decoded, signer, computedHash, body });
        send(res, 204);
        return true;
      }
      if (req.method === "GET" && path === "/v1/pipeline/transactions/status") {
        const hash = url.searchParams.get("hash");
        requireFixture(
          /^[0-9a-f]{63}[13579bdf]$/u.test(hash ?? "") &&
            url.searchParams.get("scope") === "global",
          "status must name a canonical hash with global scope",
        );
        if (!transactions.has(hash)) {
          const index = pending.findIndex(
            (entry) => entry.computedHash === hash,
          );
          const entry =
            index >= 0
              ? pending.splice(index, 1)[0]
              : pending.length === 1
                ? pending.shift()
                : null;
          requireFixture(entry, "status names no submitted transaction");
          const kind = apply(entry.decoded, entry.signer, hash);
          height += 1;
          transactions.set(hash, {
            kind,
            signer: entry.signer,
            block: height,
            createdAt: utc(Date.now()),
            hashMatched: entry.computedHash === hash,
            blockHash: markedHashHex(height * 7919),
            transactionsHash: markedHashHex(height * 104729),
            signature: signatureHex(findKey(entry.decoded, "signature")),
          });
          if (kind === "JoinKaigi") {
            pushEvent({
              kind: "roster_updated",
              call: callIdentity(),
              privacy_mode: "transparent",
              participant_count: meeting.participant_count,
              commitment_count: 0,
              nullifier_count: 0,
            });
          } else if (kind === "EndKaigi") {
            pushEvent({
              kind: "ended",
              call: callIdentity(),
              status: "ended",
              ended_at_ms: meeting.ended_at_ms,
            });
          }
        }
        const tx = transactions.get(hash);
        const checks = statusChecks.get(hash) ?? 0;
        statusChecks.set(hash, checks + 1);
        if (checks === 0 && holdFirstStatus) {
          send(res, 200, {
            hash,
            status: { kind: "Queued" },
            scope: "global",
            resolved_from: "queue",
          });
          return true;
        }
        send(res, 200, {
          hash,
          status: { kind: "Applied", block_height: tx.block },
          scope: "global",
          resolved_from: "state",
        });
        return true;
      }
      if (
        req.method === "GET" &&
        path.startsWith("/v1/explorer/transactions/")
      ) {
        const hash = decodeURIComponent(path.split("/").pop());
        const tx = transactions.get(hash);
        requireFixture(tx, "explorer read names no applied transaction");
        transactionReads.set(hash, (transactionReads.get(hash) ?? 0) + 1);
        send(res, 200, {
          authority: tx.signer.accountId,
          hash,
          block: tx.block,
          created_at: tx.createdAt,
          executable: "Instructions",
          status: "Committed",
          rejection_reason: null,
          executable_payload: {},
          metadata: {},
          nonce: null,
          signature: tx.signature,
          time_to_live: null,
        });
        return true;
      }
      if (
        req.method === "GET" &&
        /^\/v1\/explorer\/blocks\/\d+$/u.test(path) &&
        path !== "/v1/explorer/blocks/1"
      ) {
        const blockHeight = Number(path.split("/").pop());
        const tx = [...transactions.values()].find(
          (entry) => entry.block === blockHeight,
        );
        requireFixture(tx, "explorer block names no applied transaction");
        blockReads.set(blockHeight, (blockReads.get(blockHeight) ?? 0) + 1);
        send(res, 200, {
          hash: tx.blockHash,
          height: blockHeight,
          created_at: tx.createdAt,
          prev_block_hash: markedHashHex((blockHeight - 1) * 7919),
          transactions_hash: tx.transactionsHash,
          transactions_rejected: 0,
          transactions_total: 1,
        });
        return true;
      }
      if (req.method === "GET" && path === "/v1/explorer/metrics") {
        send(res, 200, metrics());
        return true;
      }
      const decodedPath = decodeURIComponent(path);
      if (meeting && decodedPath === `/v1/kaigi/calls/${meeting.call_id}`) {
        send(res, 200, meeting);
        return true;
      }
      if (
        meeting &&
        decodedPath === `/v1/kaigi/calls/${meeting.call_id}/signals`
      ) {
        requireFixture(
          body.length === 0 &&
            [...url.searchParams.keys()].every((key) =>
              ["limit", "cursor", "after_timestamp_ms"].includes(key),
            ),
          "a signal read carries only its bounded query",
        );
        const host = await verifySigner({ req, url, body });
        const limit = Number(url.searchParams.get("limit"));
        requireFixture(
          host.accountId === meeting.host_account_id &&
            limit > 0 &&
            limit <= 500,
          "signal poll must be bounded and signed by the host",
        );
        verifiedPolls += 1;
        if (!pollAvailable) {
          unavailablePolls += 1;
          send(res, 503, { code: "signal_index_unavailable" });
          return true;
        }
        const after = Number(url.searchParams.get("after_timestamp_ms") ?? 0);
        send(res, 200, {
          has_more: false,
          items: signals.filter((signal) => signal.created_at_ms >= after),
        });
        return true;
      }
      if (
        meeting &&
        decodedPath === `/v1/kaigi/calls/${meeting.call_id}/events`
      ) {
        const canonicalAuth = hasCanonicalAuth(req.headers);
        const nonce = String(req.headers["x-iroha-nonce"] ?? "");
        let watcher = null;
        let reason = canonicalAuth ? "invalid" : "missing";
        if (canonicalAuth && req.method === "GET" && body.length === 0) {
          try {
            watcher = await verifySigner({ req, url, body });
          } catch {
            // Unverifiable in any way: refused below.
          }
          // A canonical nonce is single-use: a reconnect must sign again.
          if (watcher && streamNonces.has(`${watcher.accountId}\n${nonce}`)) {
            watcher = null;
            reason = "replayed";
          }
        }
        if (!watcher) {
          rejectedStreams.push({ canonicalAuth, reason });
          send(res, 401, {
            code: canonicalAuth
              ? "canonical_auth_invalid"
              : "canonical_auth_required",
          });
          return true;
        }
        streamNonces.add(`${watcher.accountId}\n${nonce}`);
        res.writeHead(200, {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-store",
          Connection: "keep-alive",
        });
        res.write(": connected\n\n");
        const stream = {
          id: streams.length + 1,
          open: true,
          canonicalAuth,
          verified: true,
          accountId: watcher.accountId,
          nonce,
          delivered: [],
        };
        streams.push(stream);
        sseClients.set(res, stream);
        res.on("close", () => {
          stream.open = false;
          sseClients.delete(res);
        });
        return true;
      }
      return false;
    } catch (error) {
      // A library error may embed an encoded payload: keep fixed messages.
      failures.push(
        error instanceof FixtureAssertion
          ? error.message
          : `${req.method} ${path}: ${String(error?.message ?? error).slice(0, 200)}`,
      );
      send(res, 400, { code: "fixture_rejected" });
      return true;
    }
  };

  return {
    routes,
    addParticipant(account) {
      participants.push(account);
    },
    failSignalPolls() {
      pollAvailable = false;
    },
    restoreSignalPolls() {
      pollAvailable = true;
    },
    setHoldFirstStatus(value) {
      holdFirstStatus = value;
    },
    callId: () => meeting?.call_id ?? null,
    /**
     * Publish what a relay-manifest change and a usage record emit for the
     * active call, in that order, to every open call event stream. Returns
     * the two wire events.
     */
    emitRelayManifestAndUsage() {
      if (meeting?.status !== "active") {
        throw new Error("no active meeting to publish call events for");
      }
      // The wallet reads no relay manifest, so the call view keeps none; the
      // usage totals are the call view's own.
      const relayManifest = {
        kind: "relay_manifest_updated",
        call: callIdentity(),
        hop_count: 3,
        expiry_ms: Date.now() + 10 * 60 * 1000,
      };
      meeting.total_duration_ms += 90_000;
      meeting.total_billed_gas += 42;
      meeting.segments_recorded += 2;
      const usage = {
        kind: "usage_updated",
        call: callIdentity(),
        total_duration_ms: meeting.total_duration_ms,
        total_billed_gas: meeting.total_billed_gas,
        segments_recorded: meeting.segments_recorded,
      };
      pushEvent(relayManifest);
      pushEvent(usage);
      return [relayManifest, usage];
    },
    /** Every verified call event stream opened so far, oldest first. */
    streams: () =>
      streams.map((stream) => ({
        ...stream,
        delivered: [...stream.delivered],
      })),
    /** Every call event stream request refused with 401, oldest first. */
    rejectedStreams: () => rejectedStreams.map((entry) => ({ ...entry })),
    closeStreams() {
      for (const client of sseClients.keys()) client.end();
      sseClients.clear();
    },
    result: () => ({
      writes: [...writes],
      quoteCount,
      statusChecks: [...statusChecks.values()],
      transactionReads: [...transactionReads.values()],
      blockReads: [...blockReads.values()],
      hashesMatchedNativeHash: [...transactions.values()].map(
        (tx) => tx.hashMatched,
      ),
      verifiedPolls,
      unavailablePolls,
      retiredMetadataKeys: [...retiredMetadataKeys],
      events: [...events],
      streams: streams.map((stream) => ({
        ...stream,
        delivered: [...stream.delivered],
      })),
      rejectedStreams: rejectedStreams.map((entry) => ({ ...entry })),
      ended: meeting?.status === "ended",
      failures: [...failures],
    }),
  };
};
