import { describe, expect, it } from "vitest";
import { greet } from "../../src/domain/index.ts";

describe("greet", () => {
  it("greets by name", () => {
    expect(greet(" Ada ")).toBe("Hello, Ada.");
  });

  it("falls back to the world when the name is blank", () => {
    expect(greet("  ")).toBe("Hello, world.");
  });
});
