// Run after npm run build. The real Electron app talks to the loopback fixture
// with two pre-provisioned Ed25519 wallets and Chromium's synthetic AV devices.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolveCurrentIrohaSdkRoot } from "../iroha-sdk-current.mjs";
import { configureCurrentWalletNative } from "../current-wallet-native.mjs";
import {
  isolatedElectronEnv,
  TAIRA_CHAIN_ID,
} from "./current-read-api-fixture.mjs";
import { createKaigiToriiFixture } from "./kaigi-torii-fixture.mjs";

if (["DEBUG", "DEBUG_FILE", "PWDEBUG"].some((name) => process.env[name])) {
  throw new Error(
    "Disable Playwright debugging before running the Kaigi smoke check.",
  );
}
configureCurrentWalletNative();
const sdkRoot = resolveCurrentIrohaSdkRoot();
const sdk = await import(pathToFileURL(join(sdkRoot, "dist/index.js")).href);
const { _electron: electron } = await import("playwright");
const fixtureDirectory = await mkdtemp(join(tmpdir(), "wallet-kaigi-torii-"));
const fixture = await createKaigiToriiFixture(sdk, fixtureDirectory);
const root = fileURLToPath(new URL("../../", import.meta.url));
const bootstrap = join(root, "scripts/e2e/isolated-electron.cjs");
const instances = [];
const profiles = [fixtureDirectory];
const checks = [];
const rendererErrors = [];
let stage;
const check = (label) => {
  checks.push(label);
  console.log("PASS " + label);
};
const grantMedia = (app, allow) =>
  app.evaluate(({ session, systemPreferences }, permitted) => {
    if (process.platform === "darwin") {
      // The wallet still authorizes the renderer origin and media type. Only
      // the system's Camera/Microphone decision is simulated.
      systemPreferences.getMediaAccessStatus = () =>
        permitted ? "granted" : "denied";
      systemPreferences.askForMediaAccess = async () => permitted;
      return;
    }
    const trusted = (value) =>
      value?.split("/").slice(0, 3).join("/") === "iroha-app://renderer";
    session.defaultSession.setPermissionCheckHandler(
      (_wc, perm, origin) => perm === "media" && trusted(origin) && permitted,
    );
    session.defaultSession.setPermissionRequestHandler((wc, perm, reply) =>
      reply(perm === "media" && trusted(wc.getURL()) && permitted),
    );
  }, allow);
const launch = async (name) => {
  const cwd = await mkdtemp(join(tmpdir(), "wallet-kaigi-" + name + "-"));
  profiles.push(cwd);
  const env = isolatedElectronEnv({
    profile: cwd,
    fixture,
    storageKeyHex: randomBytes(32).toString("hex"),
  });
  const app = await electron.launch({
    args: [
      "-r",
      bootstrap,
      "--allow-loopback-in-peer-connection",
      "--disable-features=WebRtcHideLocalIpsWithMdns",
      "--use-fake-device-for-media-stream",
      "--disable-renderer-backgrounding",
      "--disable-background-timer-throttling",
      "--autoplay-policy=no-user-gesture-required",
      root,
    ],
    cwd,
    env,
    timeout: 60000,
  });
  instances.push(app);
  const page = await app.firstWindow();
  page.on("pageerror", (error) => {
    const location = /(assets\/[A-Za-z0-9_.-]+\.js:\d+:\d+)/.exec(
      error.stack,
    )?.[1];
    rendererErrors.push({ type: error.name, location });
  });
  page.on("console", (message) => {
    if (message.text().startsWith("Failed to parse saved session")) {
      rendererErrors.push({ type: "invalid persisted session" });
    }
  });
  page.setDefaultTimeout(90000);
  await page.waitForFunction(
    () => typeof window.iroha?.storeAccountFromRecoveryPhrase === "function",
  );
  await page.getByTestId("network-status-chip").waitFor({ timeout: 60000 });
  const identity = await page.evaluate(
    async (recoveryPhrase) =>
      window.iroha.storeAccountFromRecoveryPhrase({
        recoveryPhrase,
        signingAlgorithm: "ed25519",
        networkPrefix: 369,
      }),
    sdk.generateRecoveryPhrase().phrase,
  );
  fixture.addParticipant(identity, { ownsCallDomain: name === "Host" });
  // Provisions the public session as if the accounts already exist on the local
  // ledger. Only the native preload and isolated vault handle private material.
  await page.evaluate(
    ({ identity, name, endpoint, chainId, networkId }) => {
      localStorage.setItem(
        "iroha-demo:session:v1",
        JSON.stringify({
          schema: "iroha-demo-session/v1",
          connection: {
            toriiUrl: endpoint,
            chainId,
            networkId,
            networkPrefix: 369,
            assetDefinitionId: "",
          },
          authority: {
            accountId: "",
            hasStoredSecret: false,
            signingAlgorithm: "ed25519",
          },
          accounts: [
            {
              ...identity,
              domain: "default",
              displayName: name,
              localOnly: false,
              hasStoredSecret: true,
            },
          ],
          activeAccountId: identity.accountId,
        }),
      );
    },
    {
      identity,
      name,
      endpoint: fixture.endpoint,
      chainId: TAIRA_CHAIN_ID,
      networkId: fixture.networkId,
    },
  );
  await page.addInitScript(() => {
    // Chromium supplies the same test tone at both ends. Preserve that
    // synthetic input when a peer is already playing the other copy.
    const media = navigator.mediaDevices;
    const capture = media.getUserMedia.bind(media);
    media.getUserMedia = (constraints) =>
      capture({
        ...constraints,
        audio: constraints.audio && {
          ...constraints.audio,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
    const Peer = window.RTCPeerConnection;
    window.RTCPeerConnection = class extends Peer {
      constructor(config) {
        // Use host candidates on this machine. Media, ICE, DTLS and SRTP use
        // Chromium's actual implementations. No public STUN server is contacted.
        super({ ...config, iceServers: [] });
        window.kaigiSmokePeer = this;
      }
    };
  });
  await page.reload({ waitUntil: "commit", timeout: 60000 });
  await page.getByTestId("network-status-chip").click();
  await page.getByTestId("locale-select").selectOption("en-US");
  await page
    .locator(".desktop-sidebar")
    .getByRole("link", { name: "Kaigi", exact: true })
    .click();
  await page.getByRole("heading", { name: "Meet with anyone" }).waitFor();
  return { app, page };
};
const waitOffer = async (page) => {
  await page.locator(".kaigi-invite-link").waitFor();
  return page.locator(".kaigi-invite-link").inputValue();
};
const readReceiver = async (page) =>
  page.evaluate(async () => {
    const stats = await window.kaigiSmokePeer?.getStats();
    const inbound = [...(stats?.values() ?? [])].filter(
      (item) => item.type === "inbound-rtp",
    );
    const video = document.querySelector(".kaigi-remote-video");
    const renderingVideo =
      video?.classList.contains("is-visible") &&
      !video.paused &&
      video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
      video.videoWidth > 0 &&
      video.videoHeight > 0;
    const playingAudio =
      video &&
      !video.paused &&
      !video.muted &&
      video.volume > 0 &&
      video.srcObject
        ?.getAudioTracks()
        .some((track) => track.readyState === "live" && track.enabled);
    return {
      frames: inbound.find((item) => item.kind === "video")?.framesDecoded ?? 0,
      energy:
        inbound.find((item) => item.kind === "audio")?.totalAudioEnergy ?? 0,
      time: video?.currentTime ?? 0,
      renderingVideo: Boolean(renderingVideo),
      playingAudio: Boolean(playingAudio),
    };
  });
const quietEnergy = 0.000001;
const activeEnergy = quietEnergy * 100;
const waitReceiver = async (
  page,
  previous,
  { video = true, audio = true } = {},
) => {
  const deadline = Date.now() + 30000;
  do {
    const sample = await readReceiver(page);
    const videoPlaying =
      sample.renderingVideo &&
      sample.frames > previous.frames + 2 &&
      sample.time > previous.time + 0.05;
    const audioPlaying =
      sample.playingAudio && sample.energy - previous.energy > activeEnergy;
    if ((!video || videoPlaying) && (!audio || audioPlaying)) return sample;
    await page.waitForTimeout(200);
  } while (Date.now() < deadline);
  throw new Error("Remote playback did not advance.");
};
const sendsMicrophone = (page) =>
  page.evaluate(() =>
    window.kaigiSmokePeer
      .getSenders()
      .some(({ track }) => track?.kind === "audio" && track.enabled),
  );
// WebRTC's energy meter fades out over several 100 ms steps after the last
// sound, and later still on a busy machine. Wait for it to settle; the caller
// then checks that it stays quiet.
const waitQuiet = async (page) => {
  const deadline = Date.now() + 5000;
  let previous = await readReceiver(page);
  do {
    await page.waitForTimeout(250);
    const sample = await readReceiver(page);
    if (sample.energy - previous.energy < quietEnergy / 100) return sample;
    previous = sample;
  } while (Date.now() < deadline);
  throw new Error("Remote audio did not become quiet.");
};
const callControl = (page, name) =>
  page.getByRole("toolbar").getByRole("button", { name, exact: true });
const checkStartsMuted = async (sender, receiver) => {
  await callControl(sender, "Unmute").waitFor();
  await callControl(sender, "Start video").waitFor();
  await receiver.locator(".kaigi-remote-placeholder").waitFor();
  await receiver.waitForTimeout(1100);
  const sample = await readReceiver(receiver);
  assert.ok(
    sample.frames === 0 && sample.energy < quietEnergy,
    "nothing may be sent before the participant unmutes or starts video",
  );
};
const checkMediaToggles = async (sender, receiver) => {
  const click = (name) => callControl(sender, name).click();
  const before = await readReceiver(receiver);
  await click("Stop video");
  await receiver.locator(".kaigi-remote-placeholder").waitFor();
  const cameraOff = await readReceiver(receiver);
  const audioOnly = await waitReceiver(receiver, cameraOff, { video: false });
  assert.ok(
    audioOnly.frames === cameraOff.frames && audioOnly.energy > before.energy,
  );
  await click("Mute");
  assert.equal(
    await sendsMicrophone(sender),
    false,
    "Mute must turn the microphone track off at once",
  );
  const muted = await waitQuiet(receiver);
  await receiver.waitForTimeout(1100);
  const idle = await readReceiver(receiver);
  assert.ok(
    idle.frames === muted.frames && idle.energy - muted.energy < quietEnergy,
  );
  await click("Start video");
  const videoOnly = await waitReceiver(receiver, idle, { audio: false });
  assert.ok(
    videoOnly.energy - idle.energy < quietEnergy,
    "the microphone must stay silent when the camera resumes",
  );
  await click("Unmute");
  await waitReceiver(receiver, videoOnly);
};
try {
  stage = "host provisioning";
  const host = await launch("Host");
  stage = "guest provisioning";
  const guest = await launch("Guest");
  await grantMedia(host.app, true);
  await grantMedia(guest.app, false);
  stage = "host meeting creation";
  await host.page
    .getByRole("button", { name: "New meeting", exact: true })
    .click();
  await fixture.waitForCreateQueued(120000);
  assert.equal(await host.page.locator(".kaigi-invite-link").count(), 0);
  fixture.finalizeCreate();
  const invite = await waitOffer(host.page);
  const secret = new URL(invite).searchParams.get("secret");
  assert.ok(secret);
  const publicStorageOnly = (page) =>
    page.evaluate((value) => {
      const stored = JSON.stringify({ ...localStorage });
      return (
        !stored.includes(value) &&
        !/privateKey(?:Hex|Base64Url)|recoveryPhrase/.test(stored)
      );
    }, secret);
  assert.ok(
    await publicStorageOnly(host.page),
    "host session must persist only public metadata",
  );
  check("Host shared a meeting link after a quoted, signed create finalized");
  stage = "signed signal poll outage and retry";
  const warning = host.page.getByText("Connection error · Waiting for signal", {
    exact: true,
  });
  await warning.waitFor();
  assert.ok(fixture.result().unavailablePolls > 0);
  fixture.restorePolling();
  await warning.waitFor({ state: "hidden" });
  assert.ok(fixture.result().verifiedPolls > fixture.result().unavailablePolls);
  check(
    "Host saw the failed signed poll and its warning cleared after a successful retry",
  );
  stage = "invite and media denial";
  // Exercise the installed main-process deep-link handler without launching an
  // external protocol owner or putting a secret in a child-process argument.
  await guest.app.evaluate(({ app }, link) => {
    if (process.platform === "darwin")
      app.emit("open-url", { preventDefault() {} }, link);
    else app.emit("second-instance", {}, [link]);
  }, invite);
  await guest.page.locator(".kaigi-green-room").waitFor();
  assert.equal(await guest.page.locator(".kaigi-media-notice").count(), 0);
  await guest.page.locator(".kaigi-preview-start").click();
  await guest.page
    .locator(".kaigi-media-notice")
    .getByText(
      "Allow Camera and Microphone for this app in System Settings, then retry.",
      { exact: true },
    )
    .waitFor();
  await guest.page.waitForFunction(() => !location.hash.includes("secret="));
  check(
    "Guest opened the host's deep link and saw the media permission notice on starting a preview",
  );
  stage = "media grant and join";
  await grantMedia(guest.app, true);
  await guest.page.locator(".kaigi-media-notice button").click();
  await guest.page.locator(".kaigi-preview-frame video.is-visible").waitFor();
  await guest.page
    .getByRole("button", { name: "Join now", exact: true })
    .click();
  const settings = guest.page
    .getByRole("toolbar")
    .getByRole("button", { name: "Settings", exact: true });
  await settings.click();
  const receipt = guest.page.locator(".kaigi-stage-settings details").filter({
    has: guest.page.getByText("Transaction details", { exact: true }),
  });
  await receipt.locator("summary").click();
  await receipt.getByText(/Meeting join finalized in block 43:/).waitFor();
  await settings.click();
  await host.page
    .locator(".kaigi-stage.has-remote")
    .waitFor({ timeout: 90000 });
  stage = "muted start";
  await checkStartsMuted(guest.page, host.page);
  await checkStartsMuted(host.page, guest.page);
  check("Both participants entered muted with the camera off");
  stage = "first unmute and video";
  for (const { page } of [host, guest]) {
    await callControl(page, "Unmute").click();
    await callControl(page, "Start video").click();
  }
  await Promise.all(
    [host, guest].map(({ page }) =>
      waitReceiver(page, { frames: 0, energy: 0, time: 0 }),
    ),
  );
  check(
    "Both peers received decoded video frames and non-silent audio after the signed host poll",
  );
  assert.ok(
    await publicStorageOnly(guest.page),
    "guest storage must not contain the invite secret",
  );
  for (const [name, sender, receiver] of [
    ["Guest", guest, host],
    ["Host", host, guest],
  ]) {
    stage = name + " media off and on";
    await checkMediaToggles(sender.page, receiver.page);
    check(
      name +
        " camera and microphone stopped and resumed independently at the other participant",
    );
  }
  stage = "guest leave and host end";
  await guest.page.getByRole("button", { name: "Leave", exact: true }).click();
  await guest.page.locator(".kaigi-lobby").waitFor();
  await host.page
    .getByRole("button", { name: "End meeting", exact: true })
    .click();
  await host.page
    .getByText(/Meeting end finalized in block/)
    .waitFor({ state: "attached" });
  // The quoted charge limit is a maximum. This fixture provides no amount
  // charged in the committed receipt.
  assert.match(
    await host.page.locator(".kaigi-receipt").textContent(),
    /charged on-chain \(amount unavailable\)/,
  );
  const result = fixture.result();
  assert.deepEqual(result.writes, ["CreateKaigi", "JoinKaigi", "EndKaigi"]);
  assert.ok(result.ended && result.verifiedPolls > 0 && !result.failure);
  assert.equal(result.quoteCount, 3);
  assert.ok(
    result.statusChecks.length === 3 &&
      result.statusChecks.every((checks) => checks >= 3),
    "each submit requires Queued followed by two state-resolved Applied observations",
  );
  assert.ok(
    result.transactionReads.length === 3 &&
      result.transactionReads.every((reads) => reads >= 1) &&
      result.blockReads.length === 3 &&
      result.blockReads.every((reads) => reads >= 2),
    "each submit requires an authenticated transaction read and stable block evidence",
  );
  check(
    "Guest left locally and host ended the room with a finalized transaction",
  );
  for (const mode of [
    "mismatch",
    "genesis-conflict",
    "no-signals",
    "unavailable",
  ]) {
    stage = mode + " endpoint";
    fixture.setMode(mode);
    await host.page.reload({ waitUntil: "commit", timeout: 60000 });
    const start = host.page.getByRole("button", {
      name: "New meeting",
      exact: true,
    });
    await host.page
      .getByText(
        mode === "no-signals"
          ? "Meeting links are unavailable on this network"
          : "Network not verified",
        { exact: true },
      )
      .waitFor();
    assert.ok(await start.isDisabled());
    const blocked = await host.page.evaluate(async (callId) => {
      const session = JSON.parse(localStorage.getItem("iroha-demo:session:v1"));
      const { toriiUrl, chainId, networkId, networkPrefix } =
        session.connection;
      try {
        await window.iroha.endKaigiMeeting({
          toriiUrl,
          chainId,
          networkId,
          networkPrefix,
          hostAccountId: session.activeAccountId,
          callId,
        });
        return false;
      } catch {
        return true;
      }
    }, fixture.callId());
    assert.ok(blocked, "the bridge must enforce the endpoint prerequisites");
    assert.equal(fixture.result().quoteCount, result.quoteCount);
    assert.deepEqual(fixture.result().writes, result.writes);
    check("New meeting stayed disabled on the " + mode + " endpoint");
  }
  fixture.setMode("reset");
  const resetInspection = await host.page.evaluate(
    (input) => window.iroha.inspectEndpoint(input),
    {
      toriiUrl: fixture.endpoint,
      chainId: TAIRA_CHAIN_ID,
      networkPrefix: fixture.networkPrefix,
      networkId: fixture.networkId,
    },
  );
  assert.equal(resetInspection.accessMode, "read-write");
  assert.equal(resetInspection.observed.networkId, fixture.resetNetworkId);
  assert.equal(resetInspection.expected.networkId, fixture.resetNetworkId);
  check("Agreeing TAIRA reset refreshed the trusted NetworkId");
  assert.equal(fixture.result().failure, undefined);
  console.log(JSON.stringify({ checks: checks.length, ...fixture.result() }));
} catch (error) {
  // Never include locator call logs, renderer contents, invite links or SDP.
  // Library assertions may contain entire payloads. Surface the stage instead.
  const details = fixture.result();
  console.error("Fixture observations", JSON.stringify(details));
  for (const app of instances) {
    try {
      const page = app.windows()[0];
      const diagnostic = await page?.evaluate(() => ({
        origin: location.origin,
        path: location.pathname,
        route: location.hash.split("?")[0].slice(0, 24),
        documentState: document.readyState,
        visibility: document.visibilityState,
        appearanceApplied: Boolean(document.documentElement.dataset.theme),
        scriptsLoaded: performance
          .getEntriesByType("resource")
          .filter((entry) => entry.initiatorType === "script").length,
        appMounted: Boolean(document.querySelector("#app[data-v-app]")),
        bridge: typeof window.iroha?.inspectEndpoint,
        topLevelElements: [...document.body.children].map(
          (item) => item.tagName,
        ),
        navigation: [...document.querySelectorAll("[data-testid]")]
          .map((el) => el.dataset.testid)
          .filter((id) =>
            [
              "network-status-chip",
              "locale-select",
              "settings-network-status",
            ].includes(id),
          ),
      }));
      console.error("Renderer", JSON.stringify({ diagnostic, rendererErrors }));
    } catch {
      /* The page may already be closed. */
    }
  }
  console.error(
    "Kaigi check stopped during " +
      stage +
      " (" +
      error.name +
      "); fixture " +
      (details.failure ?? "accepted requests") +
      "; writes " +
      details.writes.join(",") +
      "; test line " +
      (/kaigi-local-smoke\.mjs:(\d+)/.exec(error.stack)?.[1] ?? "unknown"),
  );
  process.exitCode = 1;
} finally {
  await Promise.all(
    instances.map(async (app) => {
      const child = app.process();
      const timer = setTimeout(() => child.kill("SIGKILL"), 7500);
      try {
        await app.close();
      } finally {
        clearTimeout(timer);
      }
    }),
  );
  await fixture.close();
  await Promise.all(
    profiles.map((path) => rm(path, { recursive: true, force: true })),
  );
}
