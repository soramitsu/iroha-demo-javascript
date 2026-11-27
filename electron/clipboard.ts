const MAX_CLIPBOARD_BYTES = 64 * 1024;

export const requireClipboardText = (value: unknown): string => {
  if (typeof value !== "string" || !value.length)
    throw new Error("Clipboard text is required.");
  if (Buffer.byteLength(value, "utf8") > MAX_CLIPBOARD_BYTES)
    throw new Error("Clipboard text exceeds its byte limit.");
  return value;
};
