import { describe, expect, it, vi } from "vitest";
import { createUuidV4 } from "@/lib/uuid";

describe("createUuidV4", () => {
  it("uses the native randomUUID implementation when available", () => {
    const randomUUID = vi.fn(() => "11111111-1111-4111-8111-111111111111");

    expect(createUuidV4({ randomUUID })).toBe("11111111-1111-4111-8111-111111111111");
    expect(randomUUID).toHaveBeenCalledOnce();
  });

  it("creates a valid v4 UUID with getRandomValues when randomUUID is unavailable", () => {
    const getRandomValues = (bytes: Uint8Array) => {
      bytes.fill(0);
      return bytes;
    };

    expect(createUuidV4({ getRandomValues })).toBe("00000000-0000-4000-8000-000000000000");
  });

  it("returns null when no cryptographic random source exists", () => {
    expect(createUuidV4({})).toBeNull();
  });
});
