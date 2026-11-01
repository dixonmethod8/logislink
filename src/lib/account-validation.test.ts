import { describe, expect, it } from "vitest";
import { passwordChangeSchema, performPasswordChange } from "./account-validation";

const input = { currentPassword: "old-password", newPassword: "new-password", confirmation: "new-password" };
describe("Account password changes", () => {
  it("requires matching confirmation", () => {
    expect(passwordChangeSchema.safeParse({ ...input, confirmation: "another-password" }).success).toBe(false);
  });
  it("requires the current password", () => {
    expect(passwordChangeSchema.safeParse({ ...input, currentPassword: "" }).success).toBe(false);
  });
  it("requires eight new password characters", () => {
    expect(passwordChangeSchema.safeParse({ ...input, newPassword: "1234567", confirmation: "1234567" }).success).toBe(false);
    expect(passwordChangeSchema.safeParse({ ...input, newPassword: "12345678", confirmation: "12345678" }).success).toBe(true);
  });
  it("never updates when current-password verification fails", async () => {
    let updated = false;
    await expect(performPasswordChange(input, async () => { throw new Error("Incorrect password"); }, async () => { updated = true; })).rejects.toThrow("Incorrect password");
    expect(updated).toBe(false);
  });
  it("updates only after successful reauthentication", async () => {
    const steps: string[] = [];
    await performPasswordChange(input, async () => { steps.push("verified"); }, async () => { steps.push("updated"); });
    expect(steps).toEqual(["verified", "updated"]);
  });
});