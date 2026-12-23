// Loopback-only Torii fixture. All meeting records originate from the signed
// transactions received on this server. Keep request bodies and invites in memory.
import { createServer } from "node:https";
import {
  createLocalFixtureTls,
  fixtureIdentityResponse,
  TAIRA_TORII_URL,
} from "./current-read-api-fixture.mjs";
import { isDeepStrictEqual } from "node:util";

class FixtureAssertion extends Error {}

function requireFixture(condition, safeMessage) {
  if (!condition) throw new FixtureAssertion(safeMessage);
}

export async function createKaigiToriiFixture(sdk, directory) {
  const tls = createLocalFixtureTls(directory);
  const network = sdk.NetworkId.fromBytes(new Uint8Array(32).fill(17));
  const networkPrefix = 369;
  const foreignNetwork = sdk.NetworkId.fromBytes(new Uint8Array(32).fill(19));
  let allowCreateFinality = false;
  let resolveQueued;
  const createQueued = new Promise((resolve) => {
    resolveQueued = resolve;
  });
  const asLiteral = (hex) =>
    sdk.NetworkId.fromBytes(Buffer.from(hex, "hex")).literal;
  const participants = new Map();
  let domainOwnerAccount;
  const quotes = new Map();
  const transactions = new Map();
  const blocks = new Map();
  const statusChecks = new Map();
  const transactionReads = new Map();
  const blockReads = new Map();
  let quoteCount = 0;
  const signals = [];
  const writes = [];
  let meeting;
  let mode = "ready";
  let verifiedPolls = 0;
  let pollAvailable = false;
  let unavailablePolls = 0;
  let failure;
  const fee = {
    kind: { kind: "nexus", value: null },
    asset_definition_id: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
    max_amount: "2.5",
  };
  const paths = {
    "/v1/fees/quote": { post: {} },
    "/v1/pipeline/transactions": { post: {} },
    "/v1/pipeline/transactions/status": { get: {} },
    "/v1/explorer/blocks/{identifier}": { get: {} },
    "/v1/explorer/transactions/{hash}": { get: {} },
    "/v1/kaigi/calls/{call_id}": { get: {} },
    "/v1/kaigi/calls/{call_id}/signals": { get: {} },
  };
  const witnessOf = (signer) => ({
    kind: "Single",
    payload: "ed0120" + signer.publicKeyHex.toUpperCase(),
  });
  const verifyRead = (req, url, bytes) => {
    const signer = participants.get(req.headers["x-iroha-account"]);
    requireFixture(
      signer,
      "request must identify one of the two disposable accounts",
    );
    requireFixture(
      req.headers["x-iroha-public-key"] ===
        Buffer.from(signer.publicKeyHex, "hex").toString("base64"),
      "request must name its signing key",
    );
    const message = sdk.canonicalRequestSignatureMessage({
      networkId: network,
      method: req.method,
      path: url.pathname,
      query: url.searchParams,
      body: bytes,
      timestampMs: Number(req.headers["x-iroha-timestamp-ms"]),
      nonce: req.headers["x-iroha-nonce"],
    });
    requireFixture(
      sdk.verifyEd25519(
        message,
        Buffer.from(req.headers["x-iroha-signature"], "base64"),
        Buffer.from(signer.publicKeyHex, "hex"),
      ),
      "invalid canonical request signature",
    );
    return signer;
  };
  const apply = (signed, bytes) => {
    const payload = signed.payload;
    const signer = participants.get(
      sdk.inspectAccountId(payload.authority).canonicalHex,
    );
    requireFixture(signer, "submitted authority must be provisioned");
    requireFixture(
      payload.domain.kind === "network" &&
        payload.domain.value === network.literal,
      "signed payload NetworkId mismatch",
    );
    requireFixture(
      isDeepStrictEqual(signed.authority_witness, witnessOf(signer)),
      "signed transaction must carry its authority's key",
    );
    const [signature] = signed.signature;
    requireFixture(
      Array.isArray(signed.signature) &&
        signed.signature.length === 1 &&
        /^[0-9A-F]{128}$/.test(signature) &&
        sdk.verifyEd25519(
          Buffer.from(sdk.hashSignedTransactionPayload(bytes), "hex"),
          Buffer.from(signature, "hex"),
          Buffer.from(signer.publicKeyHex, "hex"),
        ),
      "transaction signature must verify for its authority",
    );
    const quote = quotes.get(signer.accountId);
    requireFixture(
      quote && isDeepStrictEqual(payload.fee_payment, quote.intent),
      "submit must carry the exact quoted limits",
    );
    requireFixture(
      isDeepStrictEqual(payload, { ...quote.draft, fee_payment: quote.intent }),
      "submit must preserve the entire quoted payload",
    );
    requireFixture(
      ["gas_asset_id", "gas_limit", "fee_sponsor"].every(
        (key) => !(key in payload.metadata),
      ),
      "the fee belongs only in typed fee_payment",
    );
    quotes.delete(signer.accountId);
    const frames = payload.instructions.Instructions;
    requireFixture(
      frames.length === 1,
      "expected exactly one Kaigi instruction",
    );
    const [frame] = frames;
    const { Kaigi } = sdk.noritoDecodeInstruction(
      Buffer.from(frame, "base64"),
      networkPrefix,
    );
    const kind = Object.keys(Kaigi)[0];
    const hash = sdk.hashSignedTransaction(bytes);
    const now = Date.now();
    const height = 42 + transactions.size;
    if (kind === "CreateKaigi") {
      const { call } = Kaigi.CreateKaigi;
      requireFixture(
        !meeting &&
          call.id.domain_id === "kaigi.universal" &&
          call.host === signer.accountId &&
          signer.accountId === domainOwnerAccount,
        "the local Kaigi domain owner must sign create",
      );
      requireFixture(
        isDeepStrictEqual(call.privacy_mode, {
          mode: "Transparent",
          state: null,
        }) &&
          isDeepStrictEqual(call.room_policy, {
            policy: "Public",
            state: null,
          }) &&
          typeof call.metadata.kaigi_call?.encryptedOffer
            ?.ciphertextBase64Url === "string",
        "the host must create a transparent public call with an encrypted offer",
      );
      meeting = {
        call_id: call.id.domain_id + ":" + call.id.call_name,
        domain: call.id.domain_id,
        call_name: call.id.call_name,
        host_account_id: signer.accountId,
        gas_rate_per_minute: 0,
        metadata: call.metadata,
        privacy_mode: "transparent",
        room_policy: "public",
        roster_root_hex: "ab".repeat(32),
        participant_count: 1,
        commitment_count: 0,
        nullifier_count: 0,
        usage_commitment_count: 0,
        status: "active",
        created_at_ms: now,
        expires_at_ms: now + 24 * 60 * 60 * 1000,
        scheduled_start_ms: call.scheduled_start_ms,
        total_duration_ms: 0,
        total_billed_gas: 0,
        segments_recorded: 0,
      };
    } else if (kind === "JoinKaigi") {
      const record = payload.metadata.kaigi_signal;
      const { participant, call_id } = Kaigi.JoinKaigi;
      requireFixture(
        meeting?.status === "active" &&
          participant === signer.accountId &&
          participant !== meeting.host_account_id &&
          call_id.domain_id === meeting.domain &&
          call_id.call_name === meeting.call_name &&
          record.callId === meeting.call_id &&
          record.hostAccountId === meeting.host_account_id &&
          record.participantAccountId === signer.accountId &&
          record.signalKind === "answer" &&
          typeof record.encryptedSignal?.ciphertextBase64Url === "string",
        "encrypted answer must be for this room and its signer",
      );
      signals.push({
        entrypoint_hash: hash,
        authority: signer.accountId,
        timestamp_ms: now,
        call_id: meeting.call_id,
        signal_kind: "answer",
        host_account_id: meeting.host_account_id,
        participant_account_id: signer.accountId,
        created_at_ms: record.createdAtMs,
        metadata: record,
      });
      meeting.participant_count++;
    } else {
      requireFixture(
        kind === "EndKaigi" &&
          meeting?.status === "active" &&
          meeting.host_account_id === signer.accountId &&
          Kaigi.EndKaigi.call_id.domain_id === meeting.domain &&
          Kaigi.EndKaigi.call_id.call_name === meeting.call_name,
        "only the host may end the room",
      );
      meeting.status = "ended";
      meeting.ended_at_ms = now;
    }
    writes.push(kind);
    const created = new Date(now).toISOString();
    transactions.set(hash, {
      hash: asLiteral(hash),
      authority: signer.accountId,
      block: height,
      created_at: created,
      executable: "Instructions",
      executable_payload: {},
      status: "Committed",
      rejection_reason: null,
      metadata: {},
      nonce: null,
      signature,
      time_to_live: null,
    });
    blocks.set(height, {
      height,
      hash: sdk.NetworkId.fromBytes(
        new Uint8Array(32).fill((height * 2 + 1) % 256),
      ).literal,
      created_at: created,
      transactions_hash: asLiteral(hash),
      prev_block_hash: network.literal,
      transactions_rejected: 0,
      transactions_total: 1,
    });
  };
  const server = createServer(tls.options, async (req, res) => {
    const url = new URL(req.url, "https://localhost");
    const path = url.pathname;
    const send = (value, status = 200) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(value));
    };
    try {
      if (mode === "unavailable") return req.socket.destroy();
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const bytes = Buffer.concat(chunks);
      const observedNetwork =
        mode === "reset" ||
        (mode === "genesis-conflict" && path === "/v1/explorer/blocks/1")
          ? foreignNetwork
          : network;
      const identity = fixtureIdentityResponse(
        path,
        observedNetwork.literal,
        mode === "mismatch" ? 753 : networkPrefix,
      );
      if (req.method === "GET" && identity) return send(identity);
      if (path === "/openapi.json") {
        const advertised = { ...paths };
        if (mode === "no-signals")
          delete advertised["/v1/kaigi/calls/{call_id}/signals"];
        return send({ openapi: "3.1.0", paths: advertised });
      }
      if (path === "/v1/node/capabilities")
        return send({
          abi_version: 1,
          data_model_version: 5,
          crypto: { sm: { acceleration: { policy: "scalar-only" } } },
        });
      if (path === "/v1/fees/quote" && req.method === "POST") {
        const signer = verifyRead(req, url, bytes);
        const request = JSON.parse(bytes);
        requireFixture(
          Object.keys(request).length === 2 &&
            request.payload &&
            !("signature" in request.payload) &&
            isDeepStrictEqual(request.authority_witness, witnessOf(signer)),
          "a fee quote carries only the unsigned payload and its witness",
        );
        const draft = request.payload;
        requireFixture(
          !draft.fee_payment.value.charge_limits.length,
          "quote an unsigned draft before applying limits",
        );
        const intent = {
          payer: "authority",
          value: { charge_limits: [fee], gas_limit: null },
        };
        quoteCount++;
        quotes.set(signer.accountId, { intent, draft });
        return send({
          intent,
          components: [fee],
          capacities: [],
          observation: {
            ledger_time_ms: Date.now(),
            next_block_height: 42 + transactions.size,
            route_dataspace_id: 0,
          },
          decision: {
            status: "accepted",
            value: {
              debit_source: { kind: "account", value: draft.authority },
              program_revision: null,
            },
          },
        });
      }
      if (path === "/v1/pipeline/transactions" && req.method === "POST") {
        apply(sdk.decodeSignedTransaction(bytes, networkPrefix), bytes);
        const hash = sdk.hashSignedTransaction(bytes);
        res.writeHead(202, {
          "x-iroha-signed-transaction-hash": hash,
          "x-iroha-entrypoint-hash": hash,
        });
        return res.end();
      }
      if (path === "/v1/pipeline/transactions/status") {
        const hash = url.searchParams.get("hash");
        const tx = transactions.get(hash);
        requireFixture(
          tx && url.searchParams.get("scope") === "global",
          "status must name a submitted transaction with global scope",
        );
        const checks = statusChecks.get(hash) ?? 0;
        statusChecks.set(hash, checks + 1);
        const heldCreate = tx.block === 42 && !allowCreateFinality;
        if (heldCreate && checks >= 1) resolveQueued();
        if (checks === 0 || heldCreate) {
          return send({
            hash,
            status: { kind: "Queued" },
            scope: "global",
            resolved_from: "queue",
          });
        }
        return send({
          hash,
          status: { kind: "Applied", block_height: tx.block },
          scope: "global",
          resolved_from: "state",
        });
      }
      if (path.startsWith("/v1/explorer/transactions/")) {
        const signer = verifyRead(req, url, bytes);
        const hash = path.split("/").pop();
        const tx = transactions.get(hash);
        requireFixture(
          tx?.authority === signer.accountId,
          "finality read must name the signer's submitted transaction",
        );
        transactionReads.set(hash, (transactionReads.get(hash) ?? 0) + 1);
        return send(tx);
      }
      if (path.startsWith("/v1/explorer/blocks/")) {
        verifyRead(req, url, bytes);
        const height = Number(path.split("/").pop());
        requireFixture(
          blocks.has(height),
          "finality read must name a submitted transaction's block",
        );
        blockReads.set(height, (blockReads.get(height) ?? 0) + 1);
        return send(blocks.get(height));
      }
      if (
        meeting &&
        decodeURIComponent(path) === "/v1/kaigi/calls/" + meeting.call_id
      )
        return send(meeting);
      if (
        meeting &&
        decodeURIComponent(path) ===
          "/v1/kaigi/calls/" + meeting.call_id + "/signals"
      ) {
        requireFixture(
          bytes.length === 0 &&
            [...url.searchParams.keys()].every((key) =>
              ["limit", "cursor", "after_timestamp_ms"].includes(key),
            ),
          "a signal read must carry only its bounded query",
        );
        const host = verifyRead(req, url, bytes);
        requireFixture(
          host.accountId === meeting.host_account_id &&
            Number(url.searchParams.get("limit")) > 0 &&
            Number(url.searchParams.get("limit")) <= 50,
          "signal poll must be bounded and signed by host",
        );
        verifiedPolls++;
        if (!pollAvailable) {
          unavailablePolls++;
          return send({ error: "Signal service temporarily unavailable" }, 503);
        }
        return send({ items: signals, has_more: false });
      }
      if (
        req.method === "POST" &&
        /\/v1\/accounts\/[^/]+\/(?:assets|transactions)\/query$/.test(path)
      )
        return send({ items: [], next_cursor: null, total: 0 });
      return send({}, 404);
    } catch (error) {
      // A library error may contain an encoded payload. Expose only our fixed
      // assertion messages and the location when reporting fixture failures.
      failure ??=
        error instanceof FixtureAssertion
          ? error.message
          : "request failed at fixture line " +
            (/kaigi-torii-fixture\.mjs:(\d+)/.exec(error.stack)?.[1] ??
              "unknown");
      return send({ error: "fixture request failed" }, 400);
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    caPath: tls.caPath,
    endpoint: TAIRA_TORII_URL,
    port: server.address().port,
    resetNetworkId: foreignNetwork.literal,
    networkId: network.literal,
    networkPrefix,
    addParticipant(identity, { ownsCallDomain }) {
      if (ownsCallDomain) domainOwnerAccount = identity.accountId;
      participants.set(
        sdk.inspectAccountId(identity.accountId).canonicalHex,
        identity,
      );
    },
    async waitForCreateQueued(timeoutMs) {
      let timer;
      try {
        await Promise.race([
          createQueued,
          new Promise((_, reject) => {
            timer = setTimeout(
              () => reject(new Error("Create did not reach the queue.")),
              timeoutMs,
            );
          }),
        ]);
      } finally {
        clearTimeout(timer);
      }
    },
    finalizeCreate() {
      allowCreateFinality = true;
    },
    restorePolling() {
      pollAvailable = true;
    },
    callId() {
      return meeting?.call_id;
    },
    setMode(value) {
      mode = value;
    },
    result() {
      return {
        writes: [...writes],
        quoteCount,
        statusChecks: [...statusChecks.values()],
        transactionReads: [...transactionReads.values()],
        blockReads: [...blockReads.values()],
        verifiedPolls,
        unavailablePolls,
        ended: meeting?.status === "ended",
        failure,
      };
    },
    close: () =>
      new Promise((resolve) => {
        server.close(() => {
          tls.dispose();
          resolve();
        });
        server.closeAllConnections();
      }),
  };
}
