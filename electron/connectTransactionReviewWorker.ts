// Worker-thread entry, built to dist/main/connectTransactionReviewWorker.cjs.
// The main process starts it with only payload bytes and public binding
// constraints; it never receives a session key, token or signing key.
import { parentPort } from "node:worker_threads";
import { installGlobalIrohaJsNativeBinding } from "./irohaJsNativeDir";
import { runConnectTransactionReviewWorker } from "./connectTransactionReviewWorkerCore";

// The same provenance-checked native binding preload installs; a binding that
// fails its checks fails the worker, and every review is refused.
installGlobalIrohaJsNativeBinding(import.meta.url);
runConnectTransactionReviewWorker(parentPort);
