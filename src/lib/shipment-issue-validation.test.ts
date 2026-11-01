import { expect, it } from "vitest";
import { canRequestIssueAdvice, shipmentIssueSchema } from "./shipment-issue-validation";
it("limits issue advice to the shipment customer", () => {
  expect(canRequestIssueAdvice("customer", "transporter")).toBe(false);
  expect(canRequestIssueAdvice("customer", "customer")).toBe(true);
});
it("rejects empty issue descriptions and invalid shipment IDs", () => {
  expect(shipmentIssueSchema.safeParse({ shipmentId: "unknown", issue: "", language: "en" }).success).toBe(false);
});