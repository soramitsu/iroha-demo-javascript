export type AppearancePreference = "system" | "light" | "dark";
export interface AppearanceState {
  preference: AppearancePreference;
  effective: "light" | "dark";
}
export interface AppearanceReadyResult {
  ready: boolean;
  state: AppearanceState;
}
export interface AppearanceBridge {
  getAppearance(): Promise<AppearanceState>;
  setAppearance(preference: AppearancePreference): Promise<AppearanceState>;
  appearanceReady(applied: AppearanceState): Promise<AppearanceReadyResult>;
  onAppearanceChanged(listener: (state: AppearanceState) => void): () => void;
}
