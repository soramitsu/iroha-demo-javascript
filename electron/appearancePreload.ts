import { ipcRenderer } from "electron";
import type {
  AppearanceBridge,
  AppearanceState,
} from "../src/types/appearance";
export const appearanceBridge: AppearanceBridge = {
  getAppearance: () => ipcRenderer.invoke("appearance:get"),
  setAppearance: (preference) =>
    ipcRenderer.invoke("appearance:set", preference),
  appearanceReady: (applied) => ipcRenderer.invoke("appearance:ready", applied),
  onAppearanceChanged(listener) {
    const receive = (_event: unknown, state: AppearanceState) =>
      listener(state);
    ipcRenderer.on("appearance:changed", receive);
    return () => ipcRenderer.removeListener("appearance:changed", receive);
  },
};
