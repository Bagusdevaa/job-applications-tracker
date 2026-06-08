import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decryptToken, encryptToken } from "./token-cipher";

const key = randomBytes(32).toString("base64");

describe("token-cipher", () => {
  it("round-trips plaintext back to the original", () => {
    const secret = "1//0gFAKE_google_refresh_token";
    expect(decryptToken(encryptToken(secret, key), key)).toBe(secret);
  });

  it("produces a different ciphertext each call (random IV)", () => {
    expect(encryptToken("same", key)).not.toBe(encryptToken("same", key));
  });

  it("throws when the ciphertext is tampered with", () => {
    const bytes = Buffer.from(encryptToken("tamper-me", key), "base64");
    bytes[bytes.length - 1] ^= 0x01;
    expect(() => decryptToken(bytes.toString("base64"), key)).toThrow();
  });

  it("throws when decrypting with the wrong key", () => {
    const enc = encryptToken("secret", key);
    expect(() => decryptToken(enc, randomBytes(32).toString("base64"))).toThrow();
  });

  it("rejects a key that is not 32 bytes", () => {
    expect(() => encryptToken("x", randomBytes(16).toString("base64"))).toThrow();
  });
});
