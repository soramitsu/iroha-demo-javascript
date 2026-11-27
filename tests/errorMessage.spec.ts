import { describe, expect, it } from "vitest";
import {
  sanitizeErrorMessage,
  toUserFacingErrorMessage,
} from "@/utils/errorMessage";

describe("sanitizeErrorMessage", () => {
  it("keeps ordinary messages intact", () => {
    expect(sanitizeErrorMessage("network timeout")).toBe("network timeout");
  });

  it("strips unreadable binary prefixes before readable error details", () => {
    expect(
      sanitizeErrorMessage(
        "ERR_UNEXPECTED_NETWORK_PREFIX — NRT0`\uFFFD6W\uFFFD5 invalid account_id `sorauExample` : ERR_UNEXPECTED_NETWORK_PREFIX",
      ),
    ).toBe(
      "ERR_UNEXPECTED_NETWORK_PREFIX — invalid account_id `sorauExample` : ERR_UNEXPECTED_NETWORK_PREFIX",
    );
  });

  it("drops unreadable prefixes when no leading error code is present", () => {
    expect(
      sanitizeErrorMessage(
        "NRT0`\uFFFD6W\uFFFD5 invalid account_id `sorauExample`",
      ),
    ).toBe("invalid account_id `sorauExample`");
  });

  it("strips unreadable binary fragments after generic error codes", () => {
    expect(
      sanitizeErrorMessage(
        "route_unavailable — NRT0y?v\uFFFDv\uFFFD\uFFFDp\uFFFDz\uFFFDie no authoritative peer binding is registered for lane 1 dataspace 1",
      ),
    ).toBe(
      "route_unavailable — no authoritative peer binding is registered for lane 1 dataspace 1",
    );
  });

  it("collapses HTML gateway responses to readable text", () => {
    expect(
      sanitizeErrorMessage(
        "<html><head><title>502 Bad Gateway</title></head><body><center><h1>502 Bad Gateway</h1></center><hr><center>nginx/1.29.8</center></body></html>",
      ),
    ).toBe("502 Bad Gateway");
  });
});

describe("toUserFacingErrorMessage", () => {
  it("falls back when the original error is empty", () => {
    expect(toUserFacingErrorMessage(new Error(""), "Request failed.")).toBe(
      "Request failed.",
    );
  });
});
