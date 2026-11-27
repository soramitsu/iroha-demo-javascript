#!/usr/bin/env node
// Two disposable Electron wallets meet over the loopback Torii fixture (run
// after `npm run build`). Each uses its own temporary profile and test vault
// key, Chromium's synthetic camera/microphone, and host-only WebRTC
// candidates. Create, join and end are real signed, quoted transactions that
// only the local fixture receives. The fixture also publishes relay-manifest
// and usage call events: the waiting host's own stream and one call event
// stream per wallet must stay open through them and stop only at `ended`.
// Every call event stream must carry a verified canonical signature of its
// watching account, with a fresh nonce on each reconnect.
//
//   node scripts/e2e/kaigi-local-smoke.mjs [--output <dir>]
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import {
  ENDPOINT_FAULT_MODES,
  RELEASE_CHAIN_ID,
  RELEASE_NETWORK_PREFIX,
  RELEASE_TORII_URL,
  WALLET_ROOT,
  closeIsolatedWallet,
  createLocalFixtureTls,
  createWalletToriiFixture,
  launchIsolatedWallet,
  loadCurrentSdkModules,
  readBlockedNetwork,
  refusePlaywrightDebugLogging,
} from "./current-read-api-fixture.mjs";
import { createKaigiRoutes } from "./kaigi-torii-fixture.mjs";

refusePlaywrightDebugLogging();
const { values: options } = parseArgs({
  options: { output: { type: "string" } },
});
const outputRoot = resolve(
  options.output ?? join(WALLET_ROOT, "output/kaigi-local-smoke"),
);
mkdirSync(outputRoot, { recursive: true });
const { _electron: electron } = await import("playwright");
const sdkModules = await loadCurrentSdkModules({
  index: "index.js",
  networkId: "networkId.js",
  canonicalRequest: "canonicalRequest.js",
});
const sdk = {
  NetworkId: sdkModules.networkId.NetworkId,
  canonicalRequestSignatureMessage:
    sdkModules.canonicalRequest.canonicalRequestSignatureMessage,
  decodeSignedTransaction: sdkModules.index.decodeSignedTransaction,
  hashSignedTransaction: sdkModules.index.hashSignedTransaction,
  noritoDecodeInstruction: sdkModules.index.noritoDecodeInstruction,
};

const root = mkdtempSync(join(tmpdir(), "wallet-kaigi-smoke-"));
const report = { checks: [], failures: [], faultModes: [], rendererErrors: [] };
let stage = "setup";
const pass = (name, detail) => {
  report.checks.push({ name, ok: true, ...(detail ? { detail } : {}) });
  console.log(`PASS ${name}`);
};
const fail = (name, error) => {
  // Never print SDP, invite secrets or locator logs: keep the message short.
  const message = String(error instanceof Error ? error.message : error)
    .replace(/secret=[A-Za-z0-9_-]+/gu, "secret=[redacted]")
    .slice(0, 600);
  report.checks.push({ name, ok: false, error: message });
  report.failures.push(name);
  console.log(`FAIL ${name}: ${message}`);
};
// Console text can quote identifiers; keep it short and strip long tokens.
const redactConsole = (text) =>
  String(text)
    .replace(/[A-Za-z0-9+/=_-]{48,}/gu, "<redacted>")
    .slice(0, 300);
// Pages of the launched participants, for failure artifacts.
const participantPages = new Map();
let failureArtifacts = 0;
const attempt = async (name, run) => {
  stage = name;
  try {
    pass(name, await run());
    return true;
  } catch (error) {
    fail(name, error);
    failureArtifacts += 1;
    for (const [participant, page] of participantPages) {
      if (page.isClosed()) continue;
      await page
        .screenshot({
          path: join(
            outputRoot,
            `failure-${failureArtifacts}-${participant.toLowerCase()}.png`,
          ),
          timeout: 10_000,
        })
        .catch(() => undefined);
      const alerts = await page
        .evaluate(() =>
          [
            ...document.querySelectorAll(
              '[role="alert"], .helper.error, .kaigi-error, .message.error',
            ),
          ]
            .map((element) => element.textContent.trim())
            .filter(Boolean)
            .slice(0, 10),
        )
        .catch(() => []);
      writeFileSync(
        join(
          outputRoot,
          `failure-${failureArtifacts}-${participant.toLowerCase()}.json`,
        ),
        JSON.stringify(
          { check: name, alerts: alerts.map(redactConsole) },
          null,
          2,
        ),
      );
    }
    return false;
  }
};

let fixture;
const kaigi = createKaigiRoutes({
  sdk,
  networkPrefix: RELEASE_NETWORK_PREFIX,
  networkId: () => fixture.networkId,
});
const tls = createLocalFixtureTls(root);
fixture = await createWalletToriiFixture({
  tls,
  sdk: { NetworkId: sdk.NetworkId },
  routes: [kaigi.routes],
});

const MEDIA_ARGS = [
  "--use-fake-device-for-media-stream",
  "--use-fake-ui-for-media-stream",
  "--allow-loopback-in-peer-connection",
  "--disable-features=WebRtcHideLocalIpsWithMdns",
  "--disable-renderer-backgrounding",
  "--disable-background-timer-throttling",
  "--autoplay-policy=no-user-gesture-required",
];
const grantMedia = (app, allow) =>
  app.evaluate(({ systemPreferences }, permitted) => {
    // Only the operating system's camera/microphone decision is simulated;
    // the wallet still authorizes the renderer origin and media type.
    systemPreferences.getMediaAccessStatus = () =>
      permitted ? "granted" : "denied";
    systemPreferences.askForMediaAccess = async () => permitted;
  }, allow);
const instrumentPeers = (page) =>
  page.addInitScript(() => {
    const Peer = window.RTCPeerConnection;
    window.RTCPeerConnection = class extends Peer {
      constructor(config) {
        // Host candidates only: no STUN/TURN server is contacted.
        super({ ...config, iceServers: [] });
        window.kaigiSmokePeer = this;
      }
    };
  });

const createWallet = async (page, name) => {
  await page.locator(".account-wizard").waitFor();
  await page.getByTestId("locale-select").selectOption("en-US");
  const wizard = page.locator(".account-wizard");
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll(".account-wizard option")).some(
      (option) => option.value === "ed25519",
    ),
  );
  await wizard.getByLabel("Wallet name", { exact: true }).fill(name);
  await wizard.getByLabel("Recovery Phrase Length").selectOption("12");
  await wizard
    .getByRole("button", { name: "Create recovery phrase", exact: true })
    .click();
  await wizard.locator(".mnemonic-grid > span").nth(11).waitFor();
  await wizard.getByLabel("I backed up my phrase.", { exact: true }).check();
  await wizard
    .getByRole("button", { name: "Save wallet", exact: true })
    .click();
  await page.waitForURL("**#/wallet");
  // The fixture ledger already knows this account: mark the public session
  // entry live, as an on-chain registration would. No secret is touched.
  return page.evaluate(() => {
    const session = JSON.parse(localStorage.getItem("iroha-demo:session"));
    for (const account of session.accounts) account.localOnly = false;
    localStorage.setItem("iroha-demo:session", JSON.stringify(session));
    const account = session.accounts.find(
      (entry) => entry.accountId === session.activeAccountId,
    );
    return { accountId: account.accountId, publicKeyHex: account.publicKeyHex };
  });
};

const launchParticipant = async (name) => {
  const profile = mkdtempSync(join(root, `${name.toLowerCase()}-`));
  const { app, page } = await launchIsolatedWallet({
    electron,
    profile,
    fixture,
    storageKeyHex: randomBytes(32).toString("hex"),
    extraArgs: MEDIA_ARGS,
  });
  page.on("pageerror", (error) =>
    report.rendererErrors.push(`${name}: ${error.name}`),
  );
  participantPages.set(name, page);
  page.on("console", (message) => {
    if (message.type() !== "error" && message.type() !== "warning") return;
    (report.rendererConsole ??= []).push(
      `${name} ${message.type()}: ${redactConsole(message.text())}`,
    );
  });
  await grantMedia(app, true);
  const account = await createWallet(page, name);
  kaigi.addParticipant(account);
  await instrumentPeers(page);
  await page.reload();
  await page.waitForURL("**#/wallet");
  await page.evaluate(() => {
    window.location.hash = "#/kaigi";
  });
  await page.locator(".kaigi-layout").waitFor();
  return { name, profile, app, page, account };
};

const readReceiver = (page) =>
  page.evaluate(async () => {
    const stats = await window.kaigiSmokePeer?.getStats();
    const inbound = [...(stats?.values() ?? [])].filter(
      (item) => item.type === "inbound-rtp",
    );
    const video = document.querySelector(".kaigi-remote-video video");
    // Brightest pixel of the remote picture: a disabled sender track arrives
    // as black frames, so the camera image itself is gone from the wire.
    let luma = null;
    if (video && video.videoWidth > 0) {
      const canvas = document.createElement("canvas");
      canvas.width = 32;
      canvas.height = 18;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const pixels = context.getImageData(
        0,
        0,
        canvas.width,
        canvas.height,
      ).data;
      luma = 0;
      for (let index = 0; index < pixels.length; index += 4) {
        luma = Math.max(
          luma,
          0.299 * pixels[index] +
            0.587 * pixels[index + 1] +
            0.114 * pixels[index + 2],
        );
      }
    }
    return {
      luma,
      frames: inbound.find((item) => item.kind === "video")?.framesDecoded ?? 0,
      energy:
        inbound.find((item) => item.kind === "audio")?.totalAudioEnergy ?? 0,
      rendering: Boolean(
        video &&
          !video.paused &&
          video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
          video.videoWidth > 0,
      ),
      placeholder: Boolean(
        document.querySelector(".kaigi-remote-video .kaigi-video-empty"),
      ),
      connected: [...document.querySelectorAll(".kaigi-summary-pills .pill")]
        .map((pill) => pill.textContent.trim())
        .includes("Connected"),
    };
  });
const waitAdvancing = async (page, previous, { video, audio }) => {
  const deadline = Date.now() + 30_000;
  for (;;) {
    const sample = await readReceiver(page);
    const videoOk =
      sample.rendering &&
      sample.frames > previous.frames + 3 &&
      sample.luma !== null &&
      sample.luma > BLACK_FRAME_LUMA;
    const audioOk = sample.energy > previous.energy;
    if ((!video || videoOk) && (!audio || audioOk)) return sample;
    if (Date.now() > deadline) {
      throw new Error(
        `remote media did not advance (frames ${previous.frames}->${sample.frames}, energy ${previous.energy}->${sample.energy})`,
      );
    }
    await page.waitForTimeout(250);
  }
};
// The wallet stops its camera and microphone by disabling the sender's tracks:
// the peer then receives silence and either no new frames or black frames.
const BLACK_FRAME_LUMA = 24;
const waitStalled = async (page, kind) => {
  const deadline = Date.now() + 10_000;
  for (;;) {
    await page.waitForTimeout(1_500);
    const first = await readReceiver(page);
    await page.waitForTimeout(1_500);
    const second = await readReceiver(page);
    const stalled =
      kind === "video"
        ? second.frames - first.frames <= 2 ||
          (second.luma !== null && second.luma <= BLACK_FRAME_LUMA)
        : second.energy - first.energy < 1e-6;
    if (stalled) return second;
    if (Date.now() > deadline) {
      throw new Error(
        kind === "video"
          ? `remote camera picture kept arriving (frames ${first.frames}->${second.frames}, luma ${second.luma})`
          : `remote microphone kept sending sound (energy ${first.energy}->${second.energy})`,
      );
    }
  }
};
const waitLocalPreview = (page) =>
  page.waitForFunction(
    () => {
      const video = document.querySelector(".kaigi-precall-preview video");
      return (
        !document.querySelector(".kaigi-precall-preview-empty") &&
        video?.srcObject?.getVideoTracks().some((track) => track.enabled)
      );
    },
    undefined,
    { timeout: 60_000 },
  );
const clickButton = (page, name) =>
  page.getByRole("button", { name, exact: true }).first().click();
const screenshot = async (page, name) => {
  try {
    await page.screenshot({ path: join(outputRoot, `${name}.png`) });
  } catch {
    /* Diagnostic only. */
  }
};

// --- Call event streams ------------------------------------------------------
const waitUntil = async (read, what, timeoutMs = 20_000) => {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await new Promise((done) => setTimeout(done, 100));
  }
};
// The renderer shape of the fixture's wire events.
const expectedCallEvents = (sent) =>
  sent.map((event) =>
    event.kind === "relay_manifest_updated"
      ? {
          kind: event.kind,
          callId: event.call.call_id,
          hopCount: event.hop_count,
          expiryMs: event.expiry_ms,
        }
      : {
          kind: event.kind,
          callId: event.call.call_id,
          totalDurationMs: event.total_duration_ms,
          totalBilledGas: event.total_billed_gas,
          segmentsRecorded: event.segments_recorded,
        },
  );
const callWatchInput = (accountId, callId) => ({
  toriiUrl: RELEASE_TORII_URL,
  chainId: RELEASE_CHAIN_ID,
  networkPrefix: RELEASE_NETWORK_PREFIX,
  accountId,
  callId,
});
// Open one call event stream through the wallet's own bridge, signed with the
// stored key of `accountId`, and keep what its watcher delivers. Outside the
// wait for an answer the Kaigi screen holds no stream of its own, so this is
// how each wallet observes an active call.
const openCallWatcher = (page, accountId, callId) =>
  page.evaluate(
    async (input) => {
      window.kaigiSmokeCallEvents = [];
      await window.iroha.watchKaigiCallEvents(input, (event) => {
        window.kaigiSmokeCallEvents.push(event);
      });
    },
    callWatchInput(accountId, callId),
  );
// The bridge's refusal of a watch, or null when it opened one.
const readWatchRefusal = (page, input) =>
  page.evaluate(async (watchInput) => {
    try {
      await window.iroha.watchKaigiCallEvents(watchInput, () => undefined);
      return null;
    } catch (error) {
      return String(error?.message ?? error).slice(0, 300);
    }
  }, input);
// The fixture opens a stream only for a verified canonical signature.
const assertSignedBy = (stream, participant) =>
  assert.ok(
    stream.canonicalAuth &&
      stream.verified &&
      stream.accountId === participant.account.accountId,
    `${participant.name}'s call event stream was not signed by its account`,
  );
const readCallEvents = (page) =>
  page.evaluate(() => window.kaigiSmokeCallEvents ?? []);
// What the Kaigi screen shows about the call: nothing here may change when a
// relay-manifest or usage event arrives.
const readCallScreen = (page) =>
  page.evaluate(() => ({
    callCard: Boolean(document.querySelector(".kaigi-call-card")),
    linkBox: Boolean(document.querySelector(".kaigi-link-box textarea")),
    status:
      document
        .querySelector(".kaigi-call-status, .kaigi-status-copy")
        ?.textContent.trim() ?? "",
    errors: [...document.querySelectorAll('.kaigi-layout [role="alert"]')].map(
      (alert) => alert.textContent.trim(),
    ),
    ended: document.body.textContent.includes("This meeting has ended."),
    peer: window.kaigiSmokePeer?.connectionState ?? null,
  }));
const callWatchers = [];

const participants = [];
try {
  stage = "host provisioning";
  const host = await launchParticipant("Host");
  participants.push(host);

  await attempt(
    "host creates a meeting link after a quoted, signed create finalizes",
    async () => {
      await host.page
        .getByRole("button", { name: "Start meeting", exact: true })
        .first()
        .click();
      await host.page
        .locator(".kaigi-config-form")
        .getByLabel("Participant name")
        .fill("Host");
      await clickButton(host.page, "Turn on camera and mic");
      await waitLocalPreview(host.page);
      kaigi.failSignalPolls();
      await clickButton(host.page, "Create meeting link");
      const link = host.page.locator(".kaigi-link-box textarea").first();
      await link.waitFor({ timeout: 120_000 });
      const invite = await link.inputValue();
      assert.match(invite, /^iroha:\/\/kaigi\/join\?call=/u);
      const result = kaigi.result();
      assert.deepEqual(result.writes, ["CreateKaigi"]);
      assert.equal(result.quoteCount, 1);
      assert.ok(result.statusChecks[0] >= 2, "create was not held at Queued");
      const stored = await host.page.evaluate(() =>
        JSON.stringify({ ...localStorage }),
      );
      const secret = new URL(invite).searchParams.get("secret");
      assert.ok(!stored.includes(secret), "invite secret persisted");
      assert.ok(!/privateKey|recoveryPhrase/u.test(stored));
      host.invite = invite;
      const prompt = host.page.getByRole("button", {
        name: "I will keep this window open",
      });
      await prompt
        .waitFor({ timeout: 10_000 })
        .then(() => prompt.click())
        .catch(() => undefined);
      await screenshot(host.page, "host-link-ready");
      return { statusChecks: result.statusChecks };
    },
  );

  await attempt(
    "host sees a failed signed signal poll and the warning clears after recovery",
    async () => {
      const warning = host.page.getByText(
        "Connection error · Waiting for signal",
      );
      await warning.waitFor({ timeout: 30_000 });
      assert.ok(kaigi.result().unavailablePolls > 0);
      kaigi.restoreSignalPolls();
      await warning.waitFor({ state: "hidden", timeout: 30_000 });
      return { unavailablePolls: kaigi.result().unavailablePolls };
    },
  );

  await attempt(
    "waiting host keeps its call event stream through relay-manifest and usage events",
    async () => {
      // The Kaigi screen watches the call while it waits for an answer.
      const stream = await waitUntil(
        () => kaigi.streams().findLast((entry) => entry.open),
        "the host's call event stream",
      );
      assertSignedBy(stream, host);
      const opened = kaigi.streams().length;
      const screen = await readCallScreen(host.page);
      const sent = kaigi.emitRelayManifestAndUsage();
      // A stream closed by either event would be reopened after the 1 s
      // reconnect backoff.
      await host.page.waitForTimeout(4_000);
      const streams = kaigi.streams();
      const current = streams.find((entry) => entry.id === stream.id);
      assert.deepEqual(
        current.delivered.slice(-sent.length),
        sent.map((event) => event.kind),
      );
      assert.ok(current.open, "the host's call event stream closed");
      assert.equal(streams.length, opened, "the call event stream reopened");
      const after = await readCallScreen(host.page);
      assert.ok(after.linkBox && !after.ended, "the host stopped waiting");
      assert.deepEqual(after, screen);
      return { stream: current, errors: after.errors };
    },
  );

  await attempt(
    "waiting host reconnects its call event stream with a freshly signed request",
    async () => {
      const before = kaigi.streams();
      const screen = await readCallScreen(host.page);
      // The endpoint drops the stream without `ended`: the Kaigi screen
      // reconnects, and the fixture refuses a replayed nonce.
      kaigi.closeStreams();
      const reopened = await waitUntil(
        () =>
          kaigi
            .streams()
            .slice(before.length)
            .find((entry) => entry.open),
        "the host's reconnected call event stream",
      );
      assertSignedBy(reopened, host);
      assert.ok(
        before.every((entry) => entry.nonce !== reopened.nonce),
        "the reconnect reused a canonical nonce",
      );
      assert.ok(
        kaigi
          .streams()
          .slice(0, before.length)
          .every((entry) => !entry.open),
        "a dropped call event stream stayed open",
      );
      assert.deepEqual(kaigi.rejectedStreams(), []);
      assert.deepEqual(await readCallScreen(host.page), screen);
      return { stream: reopened };
    },
  );

  stage = "guest provisioning";
  const guest = await launchParticipant("Guest");
  participants.push(guest);

  await attempt(
    "guest opens the host's iroha:// invite through the deep-link handler",
    async () => {
      assert.ok(host.invite, "no invite to open");
      await guest.app.evaluate(({ app }, link) => {
        if (process.platform === "darwin") {
          app.emit("open-url", { preventDefault() {} }, link);
        } else {
          app.emit("second-instance", {}, [link]);
        }
      }, host.invite);
      await guest.page
        .getByRole("heading", { name: "Meeting summary" })
        .waitFor({ timeout: 60_000 });
      await guest.page
        .locator(".kaigi-config-form")
        .getByLabel("Participant name")
        .fill("Guest");
    },
  );

  await attempt(
    "guest joins with a signed answer and both peers decode the other's media",
    async () => {
      await clickButton(guest.page, "Turn on camera and mic");
      await waitLocalPreview(guest.page);
      await guest.page
        .locator(".kaigi-primary-actions")
        .getByRole("button", { name: "Join meeting", exact: true })
        .click();
      await guest.page
        .getByText(/Meeting join finalized in block \d+/u)
        .waitFor({ state: "attached", timeout: 120_000 });
      await host.page.locator(".kaigi-call-card").waitFor({ timeout: 90_000 });
      await guest.page.locator(".kaigi-call-card").waitFor({ timeout: 90_000 });
      const zero = { frames: 0, energy: 0 };
      const [hostSees, guestSees] = await Promise.all([
        waitAdvancing(host.page, zero, { video: true, audio: true }),
        waitAdvancing(guest.page, zero, { video: true, audio: true }),
      ]);
      assert.ok(hostSees.connected && guestSees.connected);
      assert.ok(!hostSees.placeholder && !guestSees.placeholder);
      await screenshot(host.page, "host-in-call");
      await screenshot(guest.page, "guest-in-call");
      return {
        writes: kaigi.result().writes,
        events: kaigi.result().events,
        hostFrames: hostSees.frames,
        guestFrames: guestSees.frames,
      };
    },
  );

  for (const [sender, receiver] of [
    [guest, host],
    [host, guest],
  ]) {
    await attempt(
      `${sender.name} camera and microphone stop and resume at ${receiver.name}`,
      async () => {
        await clickButton(sender.page, "Stop camera");
        const cameraOff = await waitStalled(receiver.page, "video");
        await clickButton(sender.page, "Start camera");
        const cameraOn = await waitAdvancing(receiver.page, cameraOff, {
          video: true,
          audio: false,
        });
        await clickButton(sender.page, "Mute mic");
        const muted = await waitStalled(receiver.page, "audio");
        await clickButton(sender.page, "Unmute mic");
        await waitAdvancing(receiver.page, muted, {
          video: false,
          audio: true,
        });
        return { frames: cameraOn.frames };
      },
    );
  }

  await attempt(
    "no call event stream opens without the watching account's key and signature",
    async () => {
      const callId = kaigi.callId();
      const opened = kaigi.streams().length;
      const rejected = kaigi.rejectedStreams().length;
      // The guest's vault holds no key for the host account, and a watch
      // without an account is not a valid bridge input: both must be refused
      // inside the wallet, before any request.
      const withoutKey = await readWatchRefusal(
        guest.page,
        callWatchInput(host.account.accountId, callId),
      );
      assert.match(withoutKey ?? "", /stored wallet secret/u);
      const withoutAccount = await readWatchRefusal(guest.page, {
        toriiUrl: RELEASE_TORII_URL,
        callId,
      });
      assert.match(withoutAccount ?? "", /unsupported shape/u);
      await guest.page.waitForTimeout(1_500);
      assert.equal(
        kaigi.rejectedStreams().length,
        rejected,
        "an unsigned call event request reached the endpoint",
      );
      // The endpoint itself answers an unsigned request with 401.
      const probe = await fetch(
        `${fixture.appUrl}/v1/kaigi/calls/${encodeURIComponent(callId)}/events`,
        { headers: { Accept: "text/event-stream" } },
      );
      await probe.body?.cancel();
      assert.equal(probe.status, 401);
      assert.deepEqual(kaigi.rejectedStreams().slice(rejected), [
        { canonicalAuth: false, reason: "missing" },
      ]);
      assert.equal(kaigi.streams().length, opened, "an unsigned stream opened");
      return { withoutKey, withoutAccount };
    },
  );

  await attempt(
    "both wallets receive relay-manifest and usage call events and stay in the call",
    async () => {
      const callId = kaigi.callId();
      for (const participant of [host, guest]) {
        const opened = kaigi.streams().length;
        await openCallWatcher(
          participant.page,
          participant.account.accountId,
          callId,
        );
        const stream = await waitUntil(
          () => kaigi.streams()[opened],
          `${participant.name}'s call event stream`,
        );
        assert.equal(kaigi.streams().length, opened + 1);
        assertSignedBy(stream, participant);
        callWatchers.push({ participant, streamId: stream.id });
      }
      const opened = kaigi.streams().length;
      const screens = await Promise.all(
        callWatchers.map(({ participant }) => readCallScreen(participant.page)),
      );
      const sent = kaigi.emitRelayManifestAndUsage();
      const expected = expectedCallEvents(sent);
      for (const { participant } of callWatchers) {
        await waitUntil(
          async () =>
            (await readCallEvents(participant.page)).length >= expected.length,
          `${participant.name}'s call events`,
        );
      }
      // Long enough for a closed stream to be reported.
      await host.page.waitForTimeout(3_000);
      const streams = kaigi.streams();
      assert.equal(streams.length, opened, "a call event stream reopened");
      const detail = {};
      for (const [index, { participant, streamId }] of callWatchers.entries()) {
        // Exactly the two events, in order: no `ended`, no `stream_closed`.
        assert.deepEqual(
          await readCallEvents(participant.page),
          expected,
          `${participant.name} call events`,
        );
        const stream = streams.find((entry) => entry.id === streamId);
        assert.deepEqual(
          stream.delivered,
          sent.map((event) => event.kind),
        );
        assert.ok(stream.open, `${participant.name}'s stream closed`);
        const screen = await readCallScreen(participant.page);
        assert.ok(
          screen.callCard && !screen.ended && screen.peer === "connected",
          `${participant.name} left the call`,
        );
        assert.deepEqual(screen, screens[index]);
        detail[participant.name] = { stream, status: screen.status };
      }
      return detail;
    },
  );

  await attempt(
    "guest leaves and the host ends the room with a finalized transaction",
    async () => {
      await clickButton(guest.page, "Hang up");
      await guest.page
        .locator(".kaigi-overview-card")
        .waitFor({ timeout: 30_000 });
      await clickButton(host.page, "Hang up");
      await host.page
        .getByText(/Meeting end finalized in block \d+/u)
        .waitFor({ state: "attached", timeout: 120_000 });
      const result = kaigi.result();
      assert.deepEqual(result.writes, ["CreateKaigi", "JoinKaigi", "EndKaigi"]);
      assert.equal(result.quoteCount, 3);
      assert.ok(result.ended);
      assert.ok(
        result.statusChecks.length === 3 &&
          result.statusChecks.every((checks) => checks >= 2),
        "each submit needs Queued then Applied observations",
      );
      assert.ok(
        result.transactionReads.every((reads) => reads >= 2) &&
          result.blockReads.every((reads) => reads >= 2),
        "each submit needs stable transaction and block evidence",
      );
      assert.deepEqual(result.failures, []);
      return result;
    },
  );

  await attempt(
    "both wallets see ended as the only terminal call event",
    async () => {
      assert.equal(callWatchers.length, 2, "call event streams never opened");
      const callId = kaigi.callId();
      const opened = kaigi.streams().length;
      const detail = {};
      for (const { participant, streamId } of callWatchers) {
        await waitUntil(
          async () =>
            (await readCallEvents(participant.page)).some(
              (event) => event.kind === "ended",
            ),
          `${participant.name}'s ended event`,
          30_000,
        );
        // The wallet itself closes a stream that has delivered `ended`.
        const stream = await waitUntil(
          () =>
            kaigi
              .streams()
              .find((entry) => entry.id === streamId && !entry.open),
          `${participant.name}'s stream to close`,
        );
        assert.deepEqual(stream.delivered, [
          "relay_manifest_updated",
          "usage_updated",
          "ended",
        ]);
        detail[participant.name] = stream;
      }
      await host.page.waitForTimeout(2_000);
      for (const { participant } of callWatchers) {
        const events = await readCallEvents(participant.page);
        assert.deepEqual(
          events.map((event) => event.kind),
          ["relay_manifest_updated", "usage_updated", "ended"],
          `${participant.name} call events`,
        );
        const ended = events.at(-1);
        assert.ok(
          ended.callId === callId &&
            Number.isSafeInteger(ended.endedAtMs) &&
            ended.endedAtMs > 0,
          `${participant.name} ended event`,
        );
      }
      assert.equal(
        kaigi.streams().length,
        opened,
        "an ended call event stream reopened",
      );
      // Over the whole run every stream was signed and verified, and no
      // signed wallet request was refused.
      assert.ok(
        kaigi.streams().every((entry) => entry.canonicalAuth && entry.verified),
        "a call event stream opened without canonical authentication",
      );
      assert.ok(
        kaigi.rejectedStreams().every((entry) => !entry.canonicalAuth),
        "a signed call event request was refused",
      );
      return detail;
    },
  );

  // Endpoint faults after the meeting: the UI gate and the bridge must agree,
  // and a blocked bridge call must not reach the fee quote.
  const expectations = {
    "prefix-mismatch": "endpoint_identity_mismatch",
    "genesis-conflict": "endpoint_identity_conflict",
    "no-signals": "endpoint_feature_unsupported",
    unavailable: "endpoint_unreachable",
    "foreign-network": null,
  };
  for (const mode of Object.keys(expectations)) {
    stage = `${mode} endpoint`;
    fixture.setScenario(mode);
    const before = kaigi.result();
    let row = { mode, summary: ENDPOINT_FAULT_MODES[mode] };
    try {
      await host.page.reload();
      await host.page.locator(".kaigi-layout").waitFor();
      await host.page.waitForTimeout(2_000);
      row.inspection = await host.page.evaluate(
        async (connection) => {
          try {
            const value = await window.iroha.inspectEndpoint(connection);
            return {
              identityStatus: value.identityStatus,
              accessMode: value.accessMode,
              code: value.diagnostic.code,
              pinned: value.networkIdentity?.pinned?.networkId ?? null,
              kaigiFeature: value.features.kaigiMeetings.supported,
            };
          } catch (error) {
            return { error: String(error?.message ?? error).slice(0, 200) };
          }
        },
        {
          toriiUrl: RELEASE_TORII_URL,
          chainId: RELEASE_CHAIN_ID,
          networkPrefix: RELEASE_NETWORK_PREFIX,
        },
      );
      const expected = expectations[mode];
      if (expected) {
        row.bridgeCode = await host.page.evaluate(
          async (input) => {
            try {
              await window.iroha.endKaigiMeeting(input);
              return null;
            } catch (error) {
              return /\[(endpoint_[a-z_]+)\]/u.exec(error.message)?.[1] ?? null;
            }
          },
          {
            toriiUrl: RELEASE_TORII_URL,
            chainId: RELEASE_CHAIN_ID,
            networkPrefix: RELEASE_NETWORK_PREFIX,
            hostAccountId: host.account.accountId,
            callId: kaigi.callId(),
          },
        );
        row.quoteBlocked = kaigi.result().quoteCount === before.quoteCount;
        row.ok = row.bridgeCode === expected && row.quoteBlocked;
      } else {
        // Not a write block: both identity sources agreeing on a new genesis
        // at the release origin is an official TAIRA reset, which re-pins.
        row.ok =
          row.inspection.pinned === fixture.foreignNetworkId &&
          row.inspection.accessMode === "read-write";
      }
    } catch (error) {
      row = { ...row, ok: false, error: String(error.message).slice(0, 300) };
    }
    report.faultModes.push(row);
    console.log(
      `${row.ok ? "PASS" : "FAIL"} ${mode}: ${JSON.stringify(row.inspection ?? row.error)} bridge=${row.bridgeCode ?? "-"}`,
    );
  }
  fixture.setScenario("agreement");

  for (const participant of participants) {
    report[`${participant.name.toLowerCase()}BlockedNetwork`] =
      readBlockedNetwork(participant.profile);
  }
  report.fixture = kaigi.result();
  report.unansweredFixtureRoutes = fixture.unanswered();
} catch (error) {
  fail(`stopped during ${stage}`, error);
  for (const participant of participants) {
    await screenshot(participant.page, `failure-${participant.name}`);
  }
} finally {
  for (const participant of participants) {
    await closeIsolatedWallet(participant.app).catch(() => undefined);
  }
  kaigi.closeStreams();
  report.fixture ??= kaigi.result();
  await fixture.close();
  rmSync(root, { recursive: true, force: true });
  report.ok =
    report.failures.length === 0 &&
    report.faultModes.length > 0 &&
    report.faultModes.every((row) => row.ok);
  writeFileSync(
    join(outputRoot, "kaigi-local-smoke.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(
    `kaigi-local-smoke ${report.ok ? "passed" : "failed"}: ${report.checks.filter((check) => check.ok).length}/${report.checks.length} checks, fault modes ${report.faultModes.filter((row) => row.ok).length}/${report.faultModes.length}`,
  );
  process.exitCode = report.ok ? 0 : 1;
}
