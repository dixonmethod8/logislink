import { describe, expect, it } from "vitest";
import { canReviewDocument, documentReviewSchema } from "./document-review-validation";

describe("Shipment evidence reviews", () => {
  it("does not let a participant review their own upload", () => {
    expect(canReviewDocument(true, false, "customer", "customer")).toBe(false);
  });
  it("allows the other shipment party to review evidence", () => {
    expect(canReviewDocument(true, false, "customer", "transporter")).toBe(true);
  });
  it("blocks unrelated accounts", () => {
    expect(canReviewDocument(false, false, "customer", "outsider")).toBe(false);
  });
  it("allows compliance admins to review", () => {
    expect(canReviewDocument(false, true, "customer", "admin")).toBe(true);
  });
  it("requires a correction reason", () => {
    expect(documentReviewSchema.safeParse({ documentId: "00000000-0000-4000-8000-000000000001", decision: "needs_correction", note: " " }).success).toBe(false);
  });
});