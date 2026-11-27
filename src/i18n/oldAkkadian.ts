/**
 * Semantic Old Akkadian UI register.
 *
 * A third-millennium language cannot name a blockchain, camera, VPN, or
 * software process directly. This module therefore translates the modern
 * meaning into short administrative-tablet expressions made from attested
 * Old Akkadian words and ordinary Sumerograms used by Akkadian scribes. The
 * compounds are intentionally poetic but compositional: a wallet is a
 * "silver pouch", an account is a "reckoning tablet", a network is
 * "bound roads", and finality is "firm and complete".
 *
 * Lexical source: I. J. Gelb, Glossary of Old Akkadian (MAD 3), 1957.
 * Orthographic source: I. J. Gelb, Old Akkadian Writing and Grammar
 * (MAD 2), 2nd ed., 1961.
 *
 * Unicode cuneiform uses normalized sign shapes; it cannot reproduce an
 * individual Sargonic hand. Product names, protocol literals, paths, machine
 * fields, and interpolation markers are retained by the caller. The editorial
 * middle dot marks a modern rubric boundary and never claims that the whole
 * compound is quoted from an ancient tablet.
 */

/** Reviewed dictionary forms, normalized spellings, and safe logograms. */
const OA = {
  // Grammar and discourse.
  not: "𒆷", // lā
  and: "𒌋", // u
  or: "𒇻", // lū
  if: "𒋳𒈠", // šumma
  because: "𒀸𒋳", // aššum
  of: "𒊭", // ša
  toFor: "𒀀𒈾", // ana
  inOn: "𒄿𒈾", // ina
  with: "𒀉𒋾", // itti
  without: "𒁀𒇻𒌝", // balum
  fromAfter: "𒅖𒌅𒌝", // ištum
  until: "𒀀𒋾", // adi
  when: "𒄿𒉡𒌝", // inum
  then: "𒄿𒉡𒋗", // inūšu
  now: "𒀀𒉌", // ani
  like: "𒆠", // kī
  between: "𒁀𒊑𒌈", // birīt
  this: "𒀀𒉌𒌝", // annīum
  what: "𒈪𒉡𒌝", // mīnum, "what/how"
  other: "𒊭𒉌𒌝", // šanīum, "second/other"
  self: "𒊏𒈠𒉡𒌝", // RA.MA.NU.UM, normalized ramānum, "self"
  all: "𒋗𒆸", // ŠU.NIGIN₂, "total/totality"
  one: "𒀸", // išten (logographic compact form)
  two: "𒈫", // šina / MIN, "two"
  many: "𒈠𒀀𒁺𒌝", // ma'dum, "plentiful"
  great: "𒊏𒁉𒌝", // rabium
  small: "𒌉", // TUR, "small"; lexical ṣaḫrum

  // Time and order.
  day: "𒌓", // ūmum / UD
  days: "𒌓𒈨𒌍", // ūmū / UD.MEŠ
  night: "𒈪", // mūšum / GE6
  month: "𒌚", // waraḫum / ITI
  year: "𒈬", // šattum / MU
  term: "𒀉𒌈", // ittum, "term/time"
  first: "𒅆", // maḫrīum, "first/earlier"
  later: "𒂠", // warkīum / EGIR, "later/after"
  old: "𒆷𒁉𒊒𒌝", // labirum, "old/former"
  anew: "𒂊𒅖𒋛𒅖", // eššiš, "anew"
  end: "𒋗", // qītum / ŠU, "end"

  // People, institutions, and authority.
  person: "𒇽", // awīlum / LÚ
  people: "𒌦", // nišū / UN
  owner: "𒂗", // bēlum / EN
  king: "𒈗", // šarrum / LUGAL
  city: "𒌷", // ālum / URU
  assembly: "𒌺", // puḫrum / UKKIN
  judge: "𒁲𒋻", // DI.TAR, attested logogram for dajjānum, "judge"
  witness: "𒋛𒁍𒌝", // šībum, "witness/elder"
  authority: "𒅗 𒊭 𒈗", // "word of the king"
  citizen: "𒇽 𒊭 𒌷", // "person of the city"

  // Scribal and evidentiary concepts.
  tablet: "𒁾", // ṭuppum / DUB
  word: "𒀀𒉿𒌈", // awatum
  message: "𒅆𒅁𒊒𒌝", // ši-ip-ru-um, normalized šiprum, "message/command"
  command: "𒋾𒅕𒌈", // ṭērtum
  name: "𒈬", // šumum / MU
  write: "𒊭𒁕𒊒𒌝", // šaṭārum
  readSee: "𒀀𒈠𒊒𒌝", // A.MA.RU.UM, normalized amārum, "see/inspect"
  know: "𒄿𒁺𒌝", // idûm, "know"
  hear: "𒊭𒈠𒌑𒌝", // šamā'um
  say: "𒆠𒁉", // ki-bi, attested imperative of qabā'um, "say!"
  seal: "𒅗𒈾𒆪𒌝", // ka-na-ku-um, normalized kanākum, "to seal"
  proof: "𒋛𒁍𒌝 · 𒅗𒈾𒆪𒌝", // modern rubric: witness · sealing
  trueFirm: "𒄀𒉡𒌝", // gi-nu-um, kīnum, "established/firm/regular"
  judgment: "𒁲𒉡𒌝", // dīnum
  oath: "𒈠𒈪𒌈", // māmītum
  agreement: "𒈠𒈪𒌈 · 𒅗𒈾𒆪𒌝", // modern rubric: oath · sealing
  account: "𒁾 · 𒋃", // modern rubric: tablet · reckoning
  ledger: "𒁾𒈨𒌍 · 𒅗𒈾𒆪𒌝", // modern rubric: tablets · sealing
  payload: "𒊮 𒊭 𒁾", // "heart/interior of the tablet"

  // Places, paths, and crafted things.
  house: "𒂍", // bītum / E2
  place: "𒆠", // ašrum / KI
  gate: "𒆍", // KÁ, bībum, "gate"
  road: "𒆜", // ḫarrānum / KASKAL
  roads: "𒆜𒈨𒌍", // roads
  brick: "𒋞", // SIG₄, libittum, "brick/block"
  bind: "𒊏𒅗𒋧", // rakāsum, "tie/bind"
  release: "𒌑𒋢𒊒𒌝", // uššurum, "release"
  chain: "𒋩𒋩𒊒𒌝", // SUR.SUR.RU.UM, šuršurrum, "chain"
  bridge: "𒆜 · 𒀀", // modern rubric: road · water
  foundation: "𒁼", // SUḪUŠ, išdum, "foundation/root"
  tool: "𒄑", // GIŠ, a crafted implement
  eye: "𒅆", // īnum / IGI
  ear: "𒄒", // uznum / GEŠTU
  mouth: "𒅗", // pûm / KA
  hand: "𒋗", // qātum / ŠU
  image: "𒀩", // ṣalmum / ALAM
  protected: "𒁍𒊻𒊒𒌝", // pu-uz-ru-um, normalized puzrum, "shelter/protection"
  guard: "𒈾𒍝𒊒𒌝", // na-ṣa-ru-um, normalized naṣārum, "watch/guard"
  bolt: "𒋛𒅅𒆠𒊒𒌝", // sikkirum, "door bolt" (never used alone as "key")
  open: "𒉺𒋫𒀀𒌝", // patā'um
  close: "𒉺𒊏𒆪𒌝", // pa-ra-ku-um, normalized parākum, "close in/set apart"
  enter: "𒂊𒊒𒌒", // e-ru-ub, attested imperative of erēbum, "enter!"
  go: "𒀀𒆷𒆪𒌝", // A.LA.KU.UM, normalized alākum
  return: "𒋫𒀀𒊒𒌝", // ta-a-ru-um, normalized târum

  // Action and state.
  make: "𒂊𒁉𒋗𒌝", // epēšum
  create: "𒁀𒈾𒀀𒌝", // banā'um, "build/beget"
  set: "𒊭𒅗𒉡𒌝", // šakānum, "place/set"
  choose: "𒁉𒀀𒊒𒌝", // biārum
  send: "𒌅𒌴𒁕", // ṭu-ur₄-da, attested imperative of ṭarādum, "send!"
  receive: "𒈠𒄩𒊒𒌝", // ma-ḫa-ru-um, normalized maḫārum
  give: "𒈾𒁕𒉡𒌝", // nadānum
  divide: "𒍝𒀀𒍪𒌝", // za-a-zu-um, normalized zâzum
  hold: "𒅗𒇻𒌝", // kalûm, "hold/hold back"
  wait: "𒆪𒌑𒌝", // qu'ūm, "wait"
  stay: "𒉿𒊭𒁍𒌝", // wašābum, "sit/stay"
  live: "𒋾𒆷", // balāṭum / TI.LA
  exist: "𒁀𒊭𒌝", // bašā'um, "be/exist"
  succeed: "𒄿𒋛𒅕", // i-si-ir, attested finite form of jašārum, "it succeeds/is right"
  complete: "𒂵𒈨𒊒𒌝", // ga-me-ru-um, gamirum, "complete/perfect"
  good: "𒁕𒄠𒆪𒌝", // damqum, "good/beautiful"
  bad: "𒆷𒄠𒉡𒌝", // lamnum, "bad"
  strong: "𒂵𒀸𒊒𒌝", // gašrum, "strong/mighty"
  different: "𒈾𒆠𒊒𒌝", // nakirum, "different"
  change: "𒊭𒉌𒌝", // šanûm, "make second/change"
  destroy: "𒁀𒇷𒆪𒌝", // balāqum, "destroy"
  increase: "𒈠𒀀𒁺𒌝", // ma'ādum, "be plentiful"
  safe: "𒊭𒀠𒈬𒌝", // šalmum, "safe/sound"

  // Economic and administrative concepts.
  silver: "𒆬𒌓", // kaspum / KUG.BABBAR
  wallet: "𒋢𒇻𒌒 · 𒆬𒌓", // modern rubric: luppum "pouch" · silver
  asset: "𒆬𒌓 𒊭 𒂗", // "silver/property of the owner"
  balance: "𒋛𒌈 · 𒆬𒌓", // modern rubric: SI.TUM "remainder" · silver
  measure: "𒋗𒌈", // šūtum, "measure"
  count: "𒋃", // manûm / ŠID, "count/reckon"
  total: "𒋗𒆸", // ŠU.NIGIN₂, "total"
  price: "𒋛𒈬", // šīmum, "price/equivalent"
  pay: "𒊭𒅗𒇻𒌝", // šaqālum, "weigh out/pay"
  debt: "𒄷𒁍𒌌𒌝", // ḫubullum
  gift: "𒄀𒋧", // GI.SUM, source spelling of qīšum, "gift"
  hire: "𒆠𒅅𒊒", // KI.IG.RU, normalized kigru, "hire"
  work: "𒆥", // KIN, "work/task"; avoids ilkum, specifically corvée
  subscription: "𒊭𒅗𒇻𒌝 · 𒁄", // modern rubric: payment · term (BALA)
  stake: "𒆬𒌓 𒊏𒅗𒋧", // "bound silver"
  unstake: "𒆬𒌓 𒌑𒋢𒊒𒌝", // "released silver"
  transaction: "𒈾𒁕𒉡𒌝 𒌋 𒈠𒄩𒊒𒌝", // modern calque: "giving and receiving"
  block: "𒋞", // deliberate blockchain metaphor: libittum, "brick/block"
  finality: "𒄀𒉡𒌝 𒌋 𒂵𒈨𒊒𒌝", // modern calque: "firm and complete"
  network: "𒆜𒈨𒌍 · 𒊏𒅗𒋧", // modern rubric: roads · binding
  endpoint: "𒆍 · 𒆜", // modern calque: "gate of the road"
  private: "𒆷 𒄿𒈾 𒅆 𒊭 𒌦", // poetic calque: "not before the eyes of the people"
  public: "𒄿𒈾 𒅆 𒊭 𒌦", // "before the eyes of the people"
  automatic: "𒄿𒈾 𒊏𒈠𒉡", // "by itself"
  local: "𒄿𒈾 𒆠 𒀀𒉌𒌝", // "in this place"
  manual: "𒄿𒈾 𒋗", // "by hand"
  offline: "𒆜𒈨𒌍 𒆷 𒊏𒅗𒋧", // "roads not bound"
  error: "𒆷 𒆠𒉡𒌝", // "not firm/correct"
  unavailable: "𒆷 𒁀𒊭𒌝", // "does not exist/is not present"
  failed: "𒆷 · 𒄿𒋛𒅕", // editorial clause: "it does not succeed"
  unknown: "𒆷 𒄿𒁺𒌝", // "not known"
  required: "𒋾𒅕𒌈", // "command/requirement"
  possible: "𒂵𒀸𒊒𒌝", // "has strength/ability"
  optional: "𒁉𒀀𒊒𒌝", // "chosen/choice"
  warning: "𒀀𒉿𒌈 𒊭 𒈾𒍝𒊒𒌝", // "word of guarding"
  settings: "𒊭𒅗𒉡𒌝", // "setting/placing"
  advanced: "𒄩𒀸𒋢𒌝", // ḫa-as-su-um, normalized ḫassum, "wise/thoughtful"
  camera: "𒅆 𒊭 𒄑", // "eye of the device"
  audio: "𒄒 𒌋 𒅗", // "ear and mouth"
  meeting: "𒌺 𒊭 𒀀𒉿𒌈", // "assembly of words"
  governance: "𒁲𒋻 · 𒌺", // modern rubric: DI.TAR "judgment" · UKKIN "assembly"
  vote: "𒀀𒉿𒌈 𒄿𒈾 𒌺", // "word in the assembly"
  proposal: "𒀀𒉿𒌈 𒅆 𒌺", // "word before the assembly"
  validator: "𒋛𒁍𒌝 𒊭 𒄀𒉡𒌝", // "witness of firmness"
  key: "𒁍𒊻𒊒𒌝 · 𒅗𒈾𒆪𒌝", // functional rubric: protection · sealing
  workspace: "𒂍 · 𒆥", // modern rubric: house · work
} as const;

export const OLD_AKKADIAN_UI = Object.freeze({
  account: OA.account,
  active: OA.live,
  balance: OA.balance,
  bridge: OA.bridge,
  close: OA.close,
  copy: OA.write,
  council: OA.assembly,
  create: OA.create,
  daily: OA.day,
  dark: OA.night,
  error: OA.error,
  explore: OA.readSee,
  language: `${OA.mouth} ${OA.word}`,
  light: OA.day,
  network: OA.network,
  offline: OA.offline,
  open: OA.open,
  ready: OA.trueFirm,
  receive: OA.receive,
  restore: OA.return,
  save: OA.guard,
  send: OA.send,
  services: OA.work,
  settings: OA.settings,
  share: OA.divide,
  stake: OA.stake,
  stats: OA.count,
  subscriptions: OA.subscription,
  total: OA.total,
  wallet: OA.wallet,
  workspace: OA.workspace,
});

type GlossGroup = readonly [gloss: string, words: readonly string[]];

/**
 * Specific semantic families come before broad ones. The map deliberately
 * keeps distinctions that matter to a wallet: failure is not absence,
 * privacy is not offline operation, and a block is not a generic tablet.
 */
const OLD_AKKADIAN_GLOSS_GROUPS: readonly GlossGroup[] = [
  // Wallet recovery and review calques reuse the reviewed dictionary forms.
  [OA.image, ["appearance"]],
  [`${OA.protected} ${OA.word}`, ["password", "passwords"]],
  [OA.unavailable, ["lost"]],
  [`${OA.open} ${OA.anew}`, ["reopen"]],
  [OA.pay, ["debit"]],
  [OA.trueFirm, ["sure"]],
  [OA.of, ["belongs"]],
  [`${OA.between} ${OA.word}`, ["spaces"]],
  [OA.name, ["reference"]],
  [OA.safe, ["intact"]],
  [OA.great, ["most"]],
  [OA.return, ["restoration"]],
  [OA.bad, ["rejection"]],
  [OA.account, ["account", "accounting", "identity"]],
  [OA.wallet, ["wallet", "wallets"]],
  [OA.transaction, ["transaction", "transactions", "tx"]],
  [OA.block, ["block", "blocks"]],
  [OA.finality, ["finality", "finalized", "finalization", "finalize"]],
  [
    OA.network,
    [
      "network",
      "networks",
      "chain",
      "chains",
      "consensus",
      "peer",
      "peers",
      "node",
      "nodes",
    ],
  ],
  [OA.endpoint, ["endpoint", "endpoints"]],
  [
    OA.stake,
    ["stake", "staking", "bond", "bonded", "bonding", "nominate", "nomination"],
  ],
  [OA.unstake, ["unstake", "unbond", "unbonding"]],
  [OA.subscription, ["subscription", "subscriptions", "recurring"]],
  [OA.governance, ["governance", "parliament"]],
  [OA.proposal, ["proposal", "proposals", "referendum", "referenda"]],
  [OA.vote, ["vote", "votes", "voting", "ballot", "ballots", "tally", "aye"]],
  [`${OA.not} ${OA.vote}`, ["nay", "abstain"]],
  [
    OA.validator,
    [
      "validator",
      "validators",
      "verifier",
      "verifiers",
      "prover",
      "provers",
      "operator",
      "operators",
    ],
  ],
  [OA.citizen, ["citizen", "citizens", "citizenship"]],
  [
    OA.assembly,
    ["assembly", "council", "electorate", "sortition", "challenge"],
  ],
  [
    OA.agreement,
    ["agreement", "contract", "policy", "policies", "lease", "manifest"],
  ],
  [
    OA.authority,
    [
      "authority",
      "permission",
      "permissions",
      "privilege",
      "role",
      "eligibility",
      "capability",
      "capabilities",
    ],
  ],
  [
    OA.proof,
    [
      "proof",
      "proofs",
      "evidence",
      "witness",
      "signature",
      "signatures",
      "signed",
      "signing",
      "verify",
      "verified",
      "verification",
      "hash",
    ],
  ],
  [OA.key, ["key", "keys", "keypair"]],
  [
    OA.private,
    [
      "private",
      "privacy",
      "confidential",
      "encrypted",
      "shield",
      "shielded",
      "anonymous",
      "secret",
      "hide",
      "hidden",
    ],
  ],
  [OA.public, ["public", "transparent", "visible"]],
  [OA.automatic, ["automatic", "automatically", "auto", "derived"]],
  [OA.manual, ["manual", "manually", "hand"]],
  [OA.local, ["local", "locally", "native"]],
  [OA.offline, ["offline"]],
  [
    OA.unavailable,
    [
      "unavailable",
      "missing",
      "absent",
      "none",
      "empty",
      "nothing",
      "unsupported",
    ],
  ],
  [OA.failed, ["fail", "failed", "failure", "unable"]],
  [OA.error, ["error", "invalid", "mismatch", "wrong", "orphan", "malformed"]],
  [OA.unknown, ["unknown"]],
  [
    OA.required,
    [
      "must",
      "required",
      "requires",
      "require",
      "requirement",
      "needs",
      "needed",
      "need",
      "should",
    ],
  ],
  [
    OA.possible,
    [
      "can",
      "could",
      "may",
      "possible",
      "supported",
      "eligible",
      "enable",
      "enabled",
    ],
  ],
  [OA.optional, ["optional", "choice"]],
  [OA.warning, ["warning", "caution", "attention"]],
  [
    OA.trueFirm,
    [
      "true",
      "valid",
      "canonical",
      "exact",
      "immutable",
      "authoritative",
      "confirmed",
      "effective",
      "genuine",
      "real",
      "deterministic",
    ],
  ],
  [
    OA.different,
    ["different", "differs", "alternate", "alternates", "mismatch"],
  ],
  [
    OA.complete,
    [
      "complete",
      "completed",
      "ready",
      "prepared",
      "done",
      "finish",
      "finished",
      "settled",
      "success",
      "successful",
    ],
  ],
  [OA.exist, ["available", "exists", "exist", "present", "provided", "found"]],
  [`${OA.network} ${OA.trueFirm}`, ["online"]],
  [`${OA.make} ${OA.live}`, ["running", "operational"]],
  [OA.live, ["active", "live", "life"]],
  [OA.safe, ["safe", "secure", "security", "sound", "healthy", "health"]],
  [OA.good, ["good", "accepted", "approved", "positive", "yes"]],
  [OA.bad, ["bad", "denied", "reject", "rejected", "negative"]],
  [OA.strong, ["strong", "strength", "power"]],
  [`${OA.write} ${OA.name}`, ["register", "registered", "registration"]],
  [`${OA.make} ${OA.asset}`, ["mint", "minted", "issue", "issued"]],
  [
    `${OA.set} ${OA.live}`,
    [
      "deploy",
      "deployed",
      "deployment",
      "launch",
      "launched",
      "start",
      "begin",
    ],
  ],
  [
    OA.make,
    [
      "generate",
      "generated",
      "generating",
      "build",
      "built",
      "prepare",
      "prepared",
    ],
  ],
  [OA.increase, ["add"]],
  [OA.create, ["create", "created", "creating"]],
  [
    OA.make,
    [
      "make",
      "made",
      "apply",
      "applied",
      "execute",
      "executed",
      "action",
      "actions",
      "operation",
      "operations",
      "process",
      "instruction",
      "instructions",
      "control",
      "controls",
      "manage",
      "managed",
    ],
  ],
  [
    OA.set,
    [
      "set",
      "setting",
      "settings",
      "configure",
      "configured",
      "configuration",
      "default",
      "profile",
      "mode",
      "option",
      "preference",
      "setup",
      "switch",
      "edit",
    ],
  ],
  [OA.choose, ["choose", "chosen", "select", "selected", "selection"]],
  [`${OA.person} · ${OA.send}`, ["sender", "senders"]],
  [`${OA.person} · ${OA.receive}`, ["recipient", "receivers"]],
  [
    OA.send,
    [
      "send",
      "sent",
      "sending",
      "submit",
      "submitted",
      "submitting",
      "broadcast",
      "publish",
      "published",
      "export",
      "outgoing",
    ],
  ],
  [
    OA.receive,
    [
      "receive",
      "received",
      "fetch",
      "fetched",
      "fetching",
      "load",
      "loaded",
      "loading",
      "import",
      "incoming",
      "inbound",
      "ingress",
      "join",
      "joined",
      "joining",
      "collect",
      "collected",
    ],
  ],
  [
    OA.give,
    [
      "give",
      "given",
      "grant",
      "fund",
      "funded",
      "funding",
      "payout",
      "allowance",
      "allowances",
    ],
  ],
  [
    OA.divide,
    [
      "share",
      "shared",
      "sharing",
      "divide",
      "distribution",
      "distributed",
      "portion",
      "replica",
      "replicas",
    ],
  ],
  [
    OA.hold,
    [
      "hold",
      "holder",
      "holders",
      "keep",
      "preserve",
      "retained",
      "locked",
      "lock",
      "withhold",
    ],
  ],
  [
    OA.guard,
    [
      "save",
      "saved",
      "saving",
      "store",
      "stored",
      "storage",
      "backup",
      "protect",
      "protected",
      "vault",
    ],
  ],
  [OA.release, ["release", "released", "unlock", "leave", "remove"]],
  [
    OA.wait,
    [
      "wait",
      "waiting",
      "pending",
      "queue",
      "queued",
      "indexing",
      "collecting",
      "gathering",
      "awaiting",
      "progress",
    ],
  ],
  [OA.stay, ["stay", "stays", "remain", "remains", "pause", "paused", "idle"]],
  [OA.open, ["open", "opening"]],
  [`${OA.not} ${OA.hear}`, ["mute", "muted"]],
  [OA.hear, ["unmute"]],
  [`${OA.release} ${OA.network}`, ["disconnect", "disconnected"]],
  [OA.end, ["cancel", "canceled", "canceling", "stop", "stopped", "exit"]],
  [`${OA.not} ${OA.possible}`, ["blocked", "disabled"]],
  [OA.close, ["close", "closed", "closing"]],
  [
    OA.return,
    [
      "return",
      "restore",
      "restored",
      "recover",
      "recovery",
      "reset",
      "refresh",
      "refreshed",
      "retry",
      "again",
      "fallback",
      "back",
      "repair",
      "resume",
      "reconcile",
    ],
  ],
  [
    OA.go,
    ["go", "move", "moved", "continue", "next", "through", "via", "flow"],
  ],
  [OA.enter, ["enter", "input", "paste", "upload"]],
  [
    OA.write,
    ["write", "writes", "written", "copy", "copied", "clipboard", "recorded"],
  ],
  [
    OA.readSee,
    [
      "read",
      "reading",
      "see",
      "seen",
      "show",
      "shown",
      "view",
      "review",
      "reviewed",
      "inspect",
      "inspection",
      "explore",
      "search",
      "find",
      "found",
      "check",
      "checked",
      "checking",
      "scan",
      "scanned",
      "decode",
      "decoded",
      "observe",
      "observed",
      "monitor",
      "preview",
    ],
  ],
  [OA.know, ["know", "known", "understand"]],
  [OA.hear, ["hear", "audio", "sound", "voice", "microphone", "mic"]],
  [OA.say, ["say", "answer", "answered", "response", "respond"]],
  [
    OA.message,
    [
      "message",
      "messages",
      "packet",
      "packets",
      "request",
      "requests",
      "offer",
      "invite",
      "signal",
      "signaling",
      "memo",
      "note",
      "phrase",
      "word",
      "words",
      "comment",
      "prompt",
    ],
  ],
  [`${OA.mouth} ${OA.word}`, ["language"]],
  [OA.name, ["name", "named", "alias", "label", "title", "symbol"]],
  [
    OA.tablet,
    [
      "data",
      "datum",
      "record",
      "records",
      "file",
      "files",
      "document",
      "artifact",
      "report",
      "snapshot",
    ],
  ],
  [
    `${OA.tablet} ${OA.word}`,
    ["metadata", "details", "detail", "information", "summary"],
  ],
  [OA.payload, ["payload", "content", "contents", "context"]],
  [OA.command, ["schema", "definition", "code"]],
  [OA.other, ["revision", "version"]],
  [OA.name, ["class"]],
  [OA.ledger, ["ledger", "history", "archive", "registry", "index"]],
  [
    OA.camera,
    [
      "camera",
      "cameras",
      "image",
      "images",
      "video",
      "screen",
      "frame",
      "frames",
      "media",
      "scanner",
    ],
  ],
  [OA.audio, ["call", "calls", "conference"]],
  [
    `${OA.person} · ${OA.meeting}`,
    ["participant", "participants", "guest", "caller"],
  ],
  [`${OA.owner} · ${OA.meeting}`, ["host"]],
  [OA.meeting, ["meeting", "meetings", "kaigi", "session", "sessions"]],
  [
    OA.tool,
    [
      "device",
      "devices",
      "app",
      "application",
      "browser",
      "system",
      "interface",
      "module",
      "controller",
      "worker",
      "runtime",
      "hardware",
      "helper",
      "environment",
      "platform",
    ],
  ],
  [
    OA.workspace,
    [
      "workspace",
      "dashboard",
      "page",
      "area",
      "project",
      "repository",
      "instance",
      "apartment",
    ],
  ],
  [
    OA.road,
    [
      "route",
      "routes",
      "path",
      "lane",
      "lanes",
      "direction",
      "traffic",
      "tunnel",
      "relay",
      "stage",
      "window",
      "workflow",
      "prefix",
      "source",
      "destination",
      "target",
    ],
  ],
  [
    OA.bridge,
    [
      "bridge",
      "connection",
      "connect",
      "connected",
      "connecting",
      "pair",
      "pairing",
      "link",
      "links",
    ],
  ],
  [OA.foundation, ["foundation", "anchor", "genesis", "base", "root"]],
  [OA.gate, ["gateway", "access", "port"]],
  [OA.place, ["place", "location", "room", "domain", "world", "remote"]],
  [OA.city, ["mainnet", "testnet"]],
  [OA.owner, ["owner", "authority", "merchant", "user"]],
  [OA.person, ["member"]],
  [OA.person, ["person", "people", "alice"]],
  [OA.people, ["roster", "members", "community"]],
  [
    OA.price,
    [
      "price",
      "quote",
      "quoted",
      "cost",
      "fee",
      "fees",
      "commission",
      "charge",
      "charged",
      "billing",
      "bill",
    ],
  ],
  [
    OA.pay,
    [
      "pay",
      "paid",
      "payment",
      "payments",
      "invoice",
      "invoices",
      "settlement",
      "settle",
      "deduct",
    ],
  ],
  [OA.debt, ["debt", "owed", "due"]],
  [
    OA.gift,
    ["gift", "reward", "rewards", "yield", "claim", "claimable", "faucet"],
  ],
  [
    OA.work,
    [
      "work",
      "service",
      "services",
      "job",
      "plan",
      "plans",
      "deployment",
      "compute",
      "model",
    ],
  ],
  [
    OA.asset,
    [
      "asset",
      "assets",
      "token",
      "tokens",
      "coin",
      "currency",
      "funds",
      "treasury",
      "supply",
      "cash",
    ],
  ],
  [
    OA.balance,
    [
      "balance",
      "balances",
      "holding",
      "holdings",
      "position",
      "remaining",
      "remainder",
    ],
  ],
  [
    OA.measure,
    [
      "amount",
      "value",
      "unit",
      "units",
      "limit",
      "limits",
      "duration",
      "height",
      "scale",
      "threshold",
      "margin",
      "ratio",
      "rate",
      "usage",
      "size",
      "length",
      "capacity",
      "quantity",
    ],
  ],
  [
    OA.count,
    [
      "count",
      "counts",
      "number",
      "metric",
      "metrics",
      "stats",
      "statistics",
      "telemetry",
      "cadence",
      "pressure",
      "saturation",
      "concentration",
      "distribution",
      "average",
      "avg",
      "index",
    ],
  ],
  [OA.total, ["total", "totals", "all", "whole", "full"]],
  [OA.silver, ["silver", "money", "funding"]],
  [OA.day, ["day", "daily", "today", "date"]],
  [OA.days, ["days"]],
  [
    OA.term,
    [
      "time",
      "period",
      "term",
      "epoch",
      "expiry",
      "expires",
      "expired",
      "hour",
      "hours",
      "minute",
      "minutes",
      "second",
      "seconds",
      "recent",
      "schedule",
      "scheduled",
      "delay",
    ],
  ],
  [OA.first, ["first", "primary", "previous", "earlier", "before", "top"]],
  [OA.later, ["later", "latest", "last", "after", "future"]],
  [
    OA.anew,
    [
      "new",
      "fresh",
      "renew",
      "renewed",
      "updated",
      "update",
      "upgrade",
      "rollout",
    ],
  ],
  [OA.end, ["end", "ended", "finish", "expiry"]],
  [
    OA.change,
    ["change", "changed", "switch", "alternate", "fluctuate", "rebase"],
  ],
  [
    OA.increase,
    [
      "increase",
      "grow",
      "growth",
      "more",
      "upper",
      "above",
      "exceeds",
      "greater",
    ],
  ],
  [
    OA.small,
    [
      "small",
      "lower",
      "below",
      "less",
      "few",
      "brief",
      "short",
      "minimum",
      "min",
    ],
  ],
  [OA.great, ["great", "large", "major", "maximum", "max"]],
];

/** Less frequent catalog vocabulary, grouped by the meaning carried in UI. */
const OLD_AKKADIAN_SUPPLEMENTAL_GLOSS_GROUPS: readonly GlossGroup[] = [
  [`${OA.place} ${OA.name}`, ["address", "addresses", "coordinates", "region"]],
  [
    `${OA.trueFirm} ${OA.tablet}`,
    ["state", "status", "posture", "outcome", "readiness"],
  ],
  [`${OA.road} ${OA.of} ${OA.days}`, ["lifecycle", "lifecycles"]],
  [
    OA.readSee,
    [
      "explorer",
      "navigation",
      "navigate",
      "menu",
      "overview",
      "surface",
      "surfaces",
      "glance",
      "lookup",
      "quick",
      "diagnostics",
      "test",
      "testing",
      "look",
      "detect",
      "detected",
    ],
  ],
  [
    `${OA.make} ${OA.live}`,
    ["activity", "activation", "act", "operate", "operational"],
  ],
  [
    OA.trueFirm,
    [
      "approve",
      "approval",
      "approvals",
      "approving",
      "allow",
      "allowed",
      "allowing",
      "authorize",
      "authorized",
      "confirm",
      "confirmation",
      "confirming",
      "expected",
      "match",
      "matches",
      "equal",
      "regular",
      "stable",
      "steady",
      "strict",
      "strictly",
      "validity",
      "validate",
      "validation",
      "verified",
      "normalized",
    ],
  ],
  [
    `${OA.set} ${OA.judgment}`,
    ["enact", "enacted", "enactment", "decision", "decisions", "decides"],
  ],
  [
    OA.send,
    [
      "transfer",
      "transfers",
      "advertise",
      "advertised",
      "advertises",
      "deliver",
      "delivered",
      "delivery",
      "post",
      "posted",
      "pushed",
      "handoff",
      "handoffs",
      "retarget",
      "transition",
      "transitions",
      "outbound",
    ],
  ],
  [
    OA.public,
    [
      "appear",
      "appears",
      "expose",
      "exposes",
      "displayed",
      "reveal",
      "writable",
    ],
  ],
  [OA.seal, ["commit", "committed", "commitment", "seal", "sign", "signer"]],
  [OA.bind, ["bind", "binding", "bindings", "bound", "wired"]],
  [`${OA.destroy} ${OA.asset}`, ["burn", "burned", "clawback", "slashed"]],
  [
    `${OA.release} ${OA.private}`,
    ["unshield", "unshielding", "redemption", "sweep"],
  ],
  [OA.bind, ["sync", "syncing", "reconciliation"]],
  [OA.good, ["accept", "accepts", "accepted", "thanks"]],
  [
    OA.bad,
    [
      "refuse",
      "refuses",
      "ignored",
      "ineligible",
      "inconsistent",
      "misconfigured",
    ],
  ],
  [OA.choose, ["pick"]],
  [`${OA.increase} ${OA.measure}`, ["refill"]],
  [
    OA.make,
    [
      "try",
      "assemble",
      "synthesize",
      "fabricates",
      "provision",
      "creation",
      "execution",
      "orchestration",
      "composer",
      "runs",
      "run",
      "operate",
      "render",
      "rendered",
    ],
  ],
  [
    OA.return,
    [
      "reload",
      "recheck",
      "rescan",
      "restart",
      "rollback",
      "re-entering",
      "cleanup",
      "backoff",
    ],
  ],
  [
    OA.create,
    ["derive", "derivation", "deriving", "proposing", "produced", "assemble"],
  ],
  [
    OA.write,
    [
      "encode",
      "encodes",
      "codecs",
      "compressed",
      "format",
      "template",
      "literal",
      "literals",
    ],
  ],
  [`${OA.open} ${OA.protected}`, ["decrypted", "decrypt"]],
  [
    OA.hold,
    [
      "contain",
      "contains",
      "include",
      "includes",
      "cover",
      "held",
      "reserved",
      "pinned",
    ],
  ],
  [OA.receive, ["get", "take", "come", "arrived", "gather", "capture"]],
  [OA.go, ["reach", "drive", "flight", "out", "bidirectional"]],
  [OA.release, ["clear", "cleared", "skip"]],
  [OA.increase, ["fill", "promote", "higher", "highest", "largest", "top-up"]],
  [
    OA.small,
    ["dropped", "falls", "fall", "down", "low", "lowercase", "partial"],
  ],
  [
    OA.unavailable,
    ["blank", "incomplete", "inactive", "missed", "suspended", "jailed"],
  ],
  [OA.close, ["freeze", "frozen", "hang", "draining"]],
  [OA.stay, ["seated"]],
  [OA.trueFirm, ["warm"]],
  [OA.live, ["hot"]],
  [`${OA.not} ${OA.live}`, ["cold"]],
  [OA.message, ["ask", "asks", "want", "invitation"]],
  [OA.judgment, ["decision", "outcome"]],
  [OA.command, ["algorithm", "algorithms", "protocol", "rules", "trigger"]],
  [`${OA.small} ${OA.tablet}`, ["briefs"]],
  [`${OA.divide} ${OA.tablet}`, ["section", "sections"]],
  [
    OA.tablet,
    [
      "package",
      "packages",
      "envelope",
      "envelopes",
      "buffer",
      "buffers",
      "component",
      "components",
      "material",
      "catalog",
      "object",
      "field",
      "fields",
      "section",
      "sections",
      "entry",
      "entries",
      "list",
      "event",
      "events",
      "audit",
      "briefs",
      "raw",
      "codecs",
      "template",
    ],
  ],
  [`${OA.proposal} ${OA.tablet}`, ["draft", "drafts"]],
  [
    OA.name,
    [
      "kind",
      "kinds",
      "type",
      "typed",
      "form",
      "id",
      "ids",
      "class",
      "term",
      "shape",
      "sequence",
      "title",
      "untitled",
      "owner/model-name",
    ],
  ],
  [
    OA.measure,
    [
      "integer",
      "integers",
      "zero",
      "hex",
      "byte",
      "bytes",
      "character",
      "chars",
      "letter",
      "letters",
      "underscores",
      "hyphens",
      "range",
      "bounds",
      "actual",
      "absolute",
      "cap",
      "nanos",
      "bps",
      "uint64",
      "validity",
      "coordinates",
      "pacing",
      "latency",
      "lag",
      "gap",
      "runway",
      "pulse",
      "velocity",
      "term",
      "pacing",
      "estimate",
      "estimated",
      "least",
      "enough",
    ],
  ],
  [
    OA.asset,
    [
      "nfts",
      "issuance",
      "collateral",
      "market",
      "mine",
      "outputs",
      "inventory",
    ],
  ],
  [OA.transaction, ["trade", "mutation", "exchange", "counterparty"]],
  [`${OA.pay} ${OA.seal}`, ["receipt", "receipts", "refunded"]],
  [
    OA.assembly,
    [
      "pool",
      "group",
      "collection",
      "membership",
      "body",
      "bodies",
      "seven-body",
    ],
  ],
  [`${OA.all} ${OA.place}`, ["global", "universal"]],
  [
    OA.place,
    ["dataspace", "dataspaces", "region", "plane", "external", "foreign"],
  ],
  [
    OA.person,
    ["anyone", "someone", "counterparty", "survivor", "them", "yourself"],
  ],
  [OA.owner, ["my", "mine", "provider"]],
  [OA.authority, ["credentials", "exemption", "gate", "authorization"]],
  [OA.key, ["authenticator", "credentials", "webauthn", "os-backed"]],
  [OA.bridge, ["connector", "channel", "wired"]],
  [OA.network, ["server", "servers", "nexus"]],
  [
    OA.tool,
    ["button", "tool", "tools", "phone", "renderer", "software", "frontend"],
  ],
  [OA.workspace, ["drive", "repo", "repository", "plane", "panel", "deck"]],
  [OA.image, ["curve", "chart", "map", "gauges", "logo", "projection"]],
  [
    OA.count,
    [
      "even",
      "concentrated",
      "extremely",
      "median",
      "midpoint",
      "gini",
      "lorenz",
      "whale",
      "econometrics",
      "rpm",
      "net",
      "chart",
      "curve",
      "gauges",
    ],
  ],
  [OA.first, ["initial", "canary", "head", "starter"]],
  [OA.later, ["successor", "past", "longer"]],
  [OA.old, ["legacy", "retired", "older", "previous"]],
  [OA.month, ["month", "monthly"]],
  [OA.year, ["yearly"]],
  [OA.term, ["quarterly", "h", "hr", "sec", "ms", "d", "once"]],
  [OA.anew, ["quarterly", "monthly", "yearly"]],
  [OA.work, ["management", "orchestration", "production"]],
  [OA.complete, ["production-ready", "reviewable", "shareable"]],
  [OA.gift, ["coffee", "lunch", "earn"]],
  [OA.good, ["thanks", "warm"]],
  [
    OA.trueFirm,
    ["direct", "directly", "explicit", "explicitly", "neutral", "standard"],
  ],
  [OA.other, ["instead", "otherwise", "alternate"]],
  [OA.and, ["but", "plus", "versus"]],
  [OA.without, ["outside"]],
  [OA.not, ["cannot", "unless"]],
  [OA.all, ["some", "anyone", "universal", "global"]],
  [OA.one, ["single", "sole"]],
  [OA.other, ["separately", "independently"]],
  [OA.inOn, ["per", "across"]],
  [OA.of, ["caller's"]],
  [OA.trueFirm, ["inclusive"]],
  [
    OA.road,
    [
      "ingress",
      "outbound",
      "inbound",
      "leg",
      "hops",
      "runway",
      "channel",
      "server-pushed",
      "cross-chain",
      "bsc-source",
      "ton-source",
      "taira-origin",
      "direction",
    ],
  ],
  [OA.private, ["adversarial", "red-team"]],
  [OA.advanced, ["advanced", "expert", "developer", "deep", "technical"]],
  [OA.great, ["high", "higher", "highest", "largest"]],
  [OA.small, ["low", "lower", "minus"]],
  [OA.safe, ["safety"]],
  [OA.good, ["relevant"]],
  [OA.bad, ["shocks"]],
  [OA.word, ["reason", "language"]],
  [OA.tablet, ["commitment", "collateral", "bindings", "coordinates"]],
  [OA.silver, ["spend", "spendable", "refunded"]],
  [OA.subscription, ["subscribe", "billing"]],
  [OA.vote, ["cast", "conviction"]],
  [OA.proposal, ["proposer", "proposal-bound"]],
  [OA.validator, ["nominator", "nominators", "posture"]],
  [OA.public, ["plain", "frozen-electorate"]],
  [OA.private, ["unshield", "unshielding"]],
  [OA.name, ["testu", "cmz", "wonderland"]],
  [OA.city, ["taira", "minamoto"]],
  [OA.increase, ["up"]],
  [OA.not, ["off", "non"]],
  [OA.send, ["submission"]],
  [OA.close, ["avoid", "excluded"]],
  [OA.exist, ["becomes", "were"]],
  [OA.public, ["display", "displays"]],
  [OA.count, ["enumeration"]],
  [OA.live, ["health", "booting"]],
  [`${OA.create} ${OA.account}`, ["onboarding"]],
  [OA.readSee, ["querying"]],
  [OA.hold, ["reservation", "retain"]],
  [OA.know, ["resolve", "resolved", "resolves", "resolving"]],
  [OA.make, ["step", "cranks", "tap", "solving"]],
  [OA.possible, ["supports", "let"]],
  [OA.place, ["there"]],
  [OA.set, ["turn", "custom", "installed"]],
  [OA.two, ["two"]],
  [OA.other, ["ad-hoc", "generic"]],
  [`${OA.make} ${OA.change}`, ["attempt", "attempt-and-transition", "vary"]],
  [OA.image, ["bars"]],
  [OA.tablet, ["checklist", "features", "filter", "provenance"]],
  [`${OA.and} ${OA.different}`, ["comma-separated"]],
  [OA.give, ["delegated"]],
  [OA.different, ["differ"]],
  [OA.strong, ["fast"]],
  [OA.complete, ["final"]],
  [OA.road, ["follows", "governed"]],
  [OA.what, ["how", "mean"]],
  [OA.self, ["intentionally"]],
  [OA.night, ["dark"]],
  [OA.day, ["light"]],
  [OA.old, ["retrospective"]],
  [`${OA.not} ${OA.seal}`, ["unsigned"]],
  [`SoraCloud ${OA.complete}`, ["soracloud-enabled"]],
  [OA.write, ["kana-based"]],
];

const OLD_AKKADIAN_EXACT_GLOSSES: Readonly<Record<string, string>> = {
  please: "", // The compact imperative retains the request without inventing a politeness particle.
  the: "", // Akkadian has no definite article.
  s: "", // English possessive/plural UI annotation residue, e.g. note(s).
  a: "", // Akkadian has no indefinite article.
  an: "", // Akkadian has no indefinite article.
  and: OA.and,
  or: OA.or,
  but: OA.and,
  not: OA.not,
  no: OA.not,
  never: `${OA.not} ${OA.all}`,
  neither: `${OA.not} ${OA.and}`,
  if: OA.if,
  because: OA.because,
  unless: `${OA.if} ${OA.not}`,
  so: OA.then,
  then: OA.then,
  of: OA.of,
  its: OA.of,
  their: OA.of,
  your: OA.of,
  our: OA.of,
  to: OA.toFor,
  for: OA.toFor,
  in: OA.inOn,
  on: OA.inOn,
  at: OA.inOn,
  into: OA.inOn,
  by: OA.inOn,
  via: OA.inOn,
  with: OA.with,
  without: OA.without,
  from: OA.fromAfter,
  after: OA.fromAfter,
  until: OA.until,
  through: OA.inOn,
  when: OA.when,
  while: OA.when,
  where: OA.place,
  here: `${OA.place} ${OA.this}`,
  now: OA.now,
  current: OA.now,
  currently: OA.now,
  still: `${OA.until} ${OA.now}`,
  yet: `${OA.until} ${OA.now}`,
  already: `${OA.now} ${OA.complete}`,
  as: OA.like,
  like: OA.like,
  than: OA.like,
  between: OA.between,
  this: OA.this,
  these: OA.this,
  that: OA.this,
  those: OA.this,
  same: OA.one,
  another: OA.other,
  instead: OA.other,
  otherwise: `${OA.if} ${OA.other}`,
  other: OA.other,
  self: OA.self,
  own: OA.self,
  one: OA.one,
  each: OA.all,
  every: OA.all,
  both: OA.and,
  any: OA.all,
  some: OA.all,
  only: OA.one,
  per: OA.inOn,
  is: "", // Present-tense nominal clauses need no copula.
  are: "",
  be: "",
  been: "",
  being: "",
  was: "", // The compact UI register omits rather than inventing tense.
  were: "",
  has: OA.hold,
  have: OA.hold,
  having: OA.hold,
  does: OA.make,
  do: OA.make,
  did: OA.make,
  use: OA.hand,
  used: OA.hand,
  using: OA.hand,
  will: OA.later,
  would: OA.possible,
  cannot: `${OA.not} ${OA.possible}`,
  i: "𒀀𒈾𒆪", // anāku
  we: "𒉌𒉡", // nīnu
  you: "𒀜𒋫", // atta
  they: "𒋗𒉡", // šunu
  it: OA.this,
  he: OA.person,
  she: OA.person,
};

const TOKEN_TO_OLD_AKKADIAN = new Map<string, string>(
  Object.entries(OLD_AKKADIAN_EXACT_GLOSSES),
);
for (const [gloss, words] of [
  ...OLD_AKKADIAN_GLOSS_GROUPS,
  ...OLD_AKKADIAN_SUPPLEMENTAL_GLOSS_GROUPS,
]) {
  for (const word of words) {
    if (!TOKEN_TO_OLD_AKKADIAN.has(word)) {
      TOKEN_TO_OLD_AKKADIAN.set(word, gloss);
    }
  }
}

const IRREGULAR_LEMMAS: Readonly<Record<string, string>> = {
  bodies: "body",
  children: "person",
  feet: "foot",
  indices: "index",
  men: "person",
  people: "people",
  statuses: "status",
  women: "person",
  wrote: "write",
};

const wordCandidates = (token: string): string[] => {
  const lower = token.toLowerCase();
  const candidates = [lower, IRREGULAR_LEMMAS[lower]];
  const addStem = (stem: string) => {
    candidates.push(stem, `${stem}e`);
    if (/(.)\1$/u.test(stem)) {
      candidates.push(stem.slice(0, -1));
    }
  };
  if (lower.endsWith("ies")) candidates.push(`${lower.slice(0, -3)}y`);
  if (lower.endsWith("ing")) addStem(lower.slice(0, -3));
  if (lower.endsWith("ed")) addStem(lower.slice(0, -2));
  if (lower.endsWith("es")) candidates.push(lower.slice(0, -2));
  if (lower.endsWith("s")) candidates.push(lower.slice(0, -1));
  if (lower.endsWith("ly")) candidates.push(lower.slice(0, -2));
  if (lower.endsWith("er")) candidates.push(lower.slice(0, -2));
  if (lower.endsWith("est")) candidates.push(lower.slice(0, -3));
  return [...new Set(candidates.filter((value): value is string => !!value))];
};

const glossNaturalWord = (token: string): string | undefined => {
  for (const candidate of wordCandidates(token)) {
    if (TOKEN_TO_OLD_AKKADIAN.has(candidate)) {
      return TOKEN_TO_OLD_AKKADIAN.get(candidate);
    }
  }
  if (/[-/]/u.test(token)) {
    const parts = token
      .split(/[-/]/u)
      .map(glossNaturalWord)
      .filter((value): value is string => !!value);
    if (parts.length === token.split(/[-/]/u).length) {
      return parts.join(" ");
    }
  }
  return undefined;
};

const OLD_AKKADIAN_TOKEN_PATTERN =
  /\{[\w]+\}|https?:\/\/[^\s]+|\/v\d+\/[^\s]+|[A-Za-z][A-Za-z0-9']*(?:[-_.:/+@#][A-Za-z0-9']+)*|\d+(?:[.,]\d+)*|[%+→←↔/=<>]|[…!?;:,.()[\]·—–]/g;

const isPlaceholder = (token: string): boolean => /^\{[\w]+\}$/u.test(token);
const isNaturalWord = (token: string): boolean => /^[A-Za-z]/u.test(token);

export type HistoricalTechnicalTokenPredicate = (token: string) => boolean;

export const untranslatedOldAkkadianTokens = (
  english: string,
  isTechnicalToken: HistoricalTechnicalTokenPredicate,
): string[] =>
  (english.match(OLD_AKKADIAN_TOKEN_PATTERN) ?? []).filter(
    (token) =>
      isNaturalWord(token) &&
      !isPlaceholder(token) &&
      !isTechnicalToken(token) &&
      glossNaturalWord(token) === undefined,
  );

const formatCuneiformTokens = (tokens: readonly string[]): string =>
  tokens
    .join(" ")
    .replace(/\s+/gu, " ")
    .replace(/\s+([,.;:!?%)\]])/gu, "$1")
    .replace(/([([])\s+/gu, "$1")
    .replace(/\s+([·—–])\s+/gu, " $1 ")
    .trim();

/**
 * Composes a clause-order Old Akkadian semantic rubric. This is intentionally
 * not presented as continuous ancient prose: inflection cannot be invented for
 * modern technical concepts. Unknown natural words are conspicuously rendered
 * as "unknown word"; the catalog audit keeps that path unreachable for every
 * shipped UI message.
 */
export const composeOldAkkadianTranslation = (
  english: string,
  isTechnicalToken: HistoricalTechnicalTokenPredicate,
): string => {
  const output: string[] = [];
  const tokens = english.match(OLD_AKKADIAN_TOKEN_PATTERN) ?? [];
  for (const [index, token] of tokens.entries()) {
    if (
      token.toLowerCase() === "s" &&
      /^(?:\d|\{)/u.test(tokens[index - 1] ?? "")
    ) {
      output.push(OA.term);
      continue;
    }
    if (
      isPlaceholder(token) ||
      isTechnicalToken(token) ||
      /^\d/u.test(token) ||
      /^[%+→←↔/=<>]$/u.test(token)
    ) {
      output.push(token);
      continue;
    }
    if (isNaturalWord(token)) {
      output.push(glossNaturalWord(token) ?? `${OA.unknown} ${OA.word}`);
      continue;
    }
    output.push(token);
  }
  return formatCuneiformTokens(output) || OA.tablet;
};
