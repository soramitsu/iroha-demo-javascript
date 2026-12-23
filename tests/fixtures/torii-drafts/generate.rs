//! Emits the unsigned drafts in `drafts.json`, using Iroha's own instruction,
//! trigger and response types in the order `iroha_torii` returns them.
use iroha_crypto::{Algorithm, KeyPair};
use iroha_data_model::{
    account::{AccountId, address::ChainDiscriminantGuard},
    events::{
        execute_trigger::ExecuteTriggerEventFilter,
        time::{ExecutionTime, Schedule, TimeEventFilter},
    },
    isi::{
        self, ExecuteTrigger, Grant, InstructionBox, Register, RemoveKeyValue, SetKeyValue,
        Unregister, framed_instruction_payload,
    },
    nft::{Nft, NftId},
    permission::Permission,
    subscription::{SubscriptionState, SubscriptionStatus, SubscriptionTriggerRef},
    transaction::{Executable, IvmBytecode},
    trigger::{
        Trigger, TriggerId,
        action::{Action, Repeats},
    },
};
use iroha_executor_data_model::permission::trigger::CanExecuteTrigger;
use iroha_model_base::metadata::Metadata;
use iroha_primitives::json::Json;
use iroha_torii_shared::subscriptions::{
    self as s, SubscriptionActionDraftDetails, SubscriptionActionResponse, SubscriptionCancelMode,
    SubscriptionCreateResponse, SubscriptionInstructionDraft, SubscriptionRevision, owner, usage,
};
use norito::json::{self, Value};
use std::collections::BTreeMap;

const AT: u64 = 1_800_000_000_000;
const PERIOD: u64 = 2_592_000_000;

fn frames(list: Vec<InstructionBox>) -> Vec<SubscriptionInstructionDraft> {
    list.iter()
        .map(|i| {
            let (w, f) = framed_instruction_payload(i).expect("frame");
            SubscriptionInstructionDraft {
                wire_id: w.to_owned(),
                payload_hex: hex::encode(f),
            }
        })
        .collect()
}
fn billing(id: &TriggerId, who: &AccountId, sub: &NftId, at: Option<u64>) -> Trigger {
    let time = at.map_or(ExecutionTime::PreCommit, |start_ms| {
        ExecutionTime::Schedule(Schedule {
            start_ms,
            period_ms: None,
        })
    });
    let mut m = Metadata::default();
    m.insert(s::subscription_billing_binding_key(sub), Json::new(true));
    m.insert(
        "subscription_ref".parse().unwrap(),
        Json::new(SubscriptionTriggerRef {
            subscription_nft_id: sub.clone(),
        }),
    );
    Trigger::new(
        id.clone(),
        Action::new(
            Executable::Ivm(IvmBytecode::from_compiled(
                s::SUBSCRIPTION_BILLING_PROGRAM.to_vec(),
            )),
            Repeats::Exactly(1),
            who.clone(),
            TimeEventFilter(time),
        )
        .expect("billing")
        .with_metadata(m),
    )
}
fn main() {
    let _g = ChainDiscriminantGuard::enter(369);
    let key = |b| {
        AccountId::new(
            KeyPair::from_seed(vec![b; 32], Algorithm::Ed25519)
                .public_key()
                .clone(),
        )
    };
    let (me, provider) = (key(41), key(42));
    let sub: NftId = "sub_demo$subscriptions.universal".parse().unwrap();
    let plan: iroha_data_model::asset::AssetDefinitionId =
        "61CtjvNd9T3THAR65GsMVHr82Bjc".parse().unwrap();
    let digest = iroha_crypto::Hash::new(sub.to_string().as_bytes());
    let bill: TriggerId = format!("sub_bill_{digest}").parse().unwrap();
    let use_id: TriggerId = format!("sub_usage_{digest}").parse().unwrap();
    let row = |status, next| SubscriptionState {
        plan_id: plan.clone(),
        provider: provider.clone(),
        subscriber: me.clone(),
        status,
        current_period_start_ms: AT,
        current_period_end_ms: AT + PERIOD,
        next_charge_ms: next,
        cancel_at_period_end: false,
        cancel_at_ms: None,
        failure_count: 0,
        usage_accumulated: BTreeMap::new(),
        billing_trigger_id: bill.clone(),
    };
    let mut out = json::Map::new();
    let v = |r: &dyn Fn() -> String| -> Value { json::from_json(&r()).unwrap() };
    for with_usage in [false, true] {
        let state = row(SubscriptionStatus::Active, AT);
        let mut m = Metadata::default();
        m.insert(SubscriptionRevision::INITIAL.key(), Json::new(true));
        m.insert("subscription".parse().unwrap(), Json::new(state.clone()));
        let mut list = vec![
            InstructionBox::from(Register::nft(Nft::new(sub.clone(), m))),
            InstructionBox::from(Register::trigger(billing(&bill, &me, &sub, Some(AT)))),
        ];
        if with_usage {
            let action = Action::new(
                Executable::Ivm(IvmBytecode::from_compiled(usage::program(&sub).unwrap())),
                Repeats::Indefinitely,
                me.clone(),
                ExecuteTriggerEventFilter::new()
                    .for_trigger(use_id.clone())
                    .under_authority(me.clone()),
            )
            .expect("usage");
            list.push(InstructionBox::from(Register::trigger(Trigger::new(
                use_id.clone(),
                action,
            ))));
            let p: Permission = CanExecuteTrigger {
                trigger: use_id.clone(),
            }
            .into();
            list.push(InstructionBox::from(Grant::account_permission(
                p,
                provider.clone(),
            )));
        }
        let r = SubscriptionCreateResponse {
            version: 1,
            authority: me.clone(),
            action: "create".into(),
            subscription_id: sub.clone(),
            plan_id: plan.clone(),
            billing_trigger_id: bill.clone(),
            usage_trigger_id: with_usage.then(|| use_id.clone()),
            first_charge_ms: AT,
            provider_usage_grant_included: with_usage,
            resulting_subscription: state,
            tx_instructions: frames(list),
        };
        out.insert(
            if with_usage { "create_usage" } else { "create" }.into(),
            v(&|| json::to_json(&r).unwrap()),
        );
    }
    let later = AT + 1_000;
    for name in [
        "pause",
        "resume",
        "charge_at",
        "charge_now",
        "keep",
        "cancel_period_end",
        "cancel_immediate",
    ] {
        use SubscriptionStatus::{Active, Canceled, Paused};
        let mut before = row(if name == "resume" { Paused } else { Active }, AT);
        if name == "keep" {
            before.cancel_at_period_end = true;
            before.cancel_at_ms = Some(AT + PERIOD);
        }
        let mut after = before.clone();
        let (action, op, charge, mode) = match name {
            "pause" => {
                after.status = Paused;
                ("pause", "unregister", None, None)
            }
            "resume" => {
                after.status = Active;
                after.current_period_start_ms = later;
                after.current_period_end_ms = later + PERIOD;
                after.next_charge_ms = later;
                ("resume", "register", Some(later), None)
            }
            "charge_at" | "charge_now" => {
                after.next_charge_ms = later;
                ("charge_now", "replace", Some(later), None)
            }
            "keep" => {
                after.cancel_at_period_end = false;
                after.cancel_at_ms = None;
                ("keep", "none", None, None)
            }
            "cancel_period_end" => {
                after.cancel_at_period_end = true;
                after.cancel_at_ms = Some(AT + PERIOD);
                (
                    "cancel",
                    "none",
                    None,
                    Some(SubscriptionCancelMode::PeriodEnd),
                )
            }
            _ => {
                after.status = Canceled;
                (
                    "cancel",
                    "unregister",
                    None,
                    Some(SubscriptionCancelMode::Immediate),
                )
            }
        };
        let rev = SubscriptionRevision {
            number: 7,
            paused: name == "resume",
        };
        let mut content = Metadata::default();
        content.insert("subscription".parse().unwrap(), Json::new(before.clone()));
        let expected = Nft {
            id: sub.clone(),
            content,
            owned_by: me.clone(),
        };
        assert!(
            owner::permits(
                &expected,
                rev.paused,
                if action == "charge_now" {
                    "charge-now"
                } else {
                    action
                },
                &after
            ),
            "{name}"
        );
        let guard = owner::build(&expected, &after).expect("guard");
        let gid = guard.id.clone();
        let mut list = vec![
            InstructionBox::from(Register::trigger(guard)),
            InstructionBox::from(RemoveKeyValue::nft(sub.clone(), rev.key())),
            InstructionBox::from(ExecuteTrigger::new(gid)),
        ];
        if name != "cancel_immediate" {
            list.push(InstructionBox::from(SetKeyValue::nft(
                sub.clone(),
                rev.next(after.status == Paused).unwrap().key(),
                Json::new(true),
            )));
        }
        let keep = action == "keep" || name == "cancel_period_end";
        let existed = op == "unregister" || op == "replace";
        if existed || keep {
            let b = s::subscription_billing_binding_key(&sub);
            list.push(InstructionBox::from(RemoveKeyValue::trigger(
                bill.clone(),
                b.clone(),
            )));
            if keep {
                list.push(InstructionBox::from(SetKeyValue::trigger(
                    bill.clone(),
                    b,
                    Json::new(true),
                )));
            }
        }
        if existed {
            list.push(InstructionBox::from(Unregister::trigger(bill.clone())));
        }
        if charge.is_some() {
            list.push(InstructionBox::from(Register::trigger(billing(
                &bill,
                &me,
                &sub,
                (name != "charge_now").then_some(later),
            ))));
        }
        let r = SubscriptionActionResponse {
            version: 1,
            authority: me.clone(),
            action: action.into(),
            subscription_id: sub.clone(),
            details: SubscriptionActionDraftDetails {
                billing_trigger_id: bill.clone(),
                billing_trigger_operation: op.into(),
                effective_charge_ms: charge,
                cancel_mode: mode,
                resulting_subscription: after,
            },
            tx_instructions: frames(list),
        };
        let mut entry = json::Map::new();
        entry.insert("current".into(), v(&|| json::to_json(&before).unwrap()));
        entry.insert("response".into(), v(&|| json::to_json(&r).unwrap()));
        out.insert(name.into(), Value::Object(entry));
    }
    let pair = KeyPair::from_seed(vec![41; 32], Algorithm::Ed25519);
    let signature = iroha_crypto::Signature::new(pair.private_key(), b"torii draft fixture");
    let signature_hex = hex::encode_upper(signature.payload());
    let join = isi::soracloud::JoinSoracloudHfSharedLease {
        repo_id: "openai/gpt-oss".into(),
        resolved_revision: "0123456789abcdef0123456789abcdef01234567".into(),
        service_name: "gpt_oss_inference".parse().unwrap(),
        apartment_name: None,
        storage_class: iroha_data_model::sorafs::pin_registry::StorageClass::Warm,
        lease_term_ms: 604_800_000,
        lease_asset_definition_id: plan.clone(),
        base_fee: "12.5".parse().unwrap(),
        provenance: iroha_data_model::smart_contract::manifest::ManifestProvenance {
            signer: pair.public_key().clone(),
            signature,
        },
    };
    let mut entry = json::Map::new();
    entry.insert(
        "signer".into(),
        Value::String(pair.public_key().to_string()),
    );
    entry.insert("signature".into(), Value::String(signature_hex));
    entry.insert(
        "tx_instructions".into(),
        v(&|| json::to_json(&frames(vec![InstructionBox::from(join.clone())])).unwrap()),
    );
    out.insert("soracloud_join".into(), Value::Object(entry));
    println!("{}", json::to_json_pretty(&Value::Object(out)).unwrap());
}
