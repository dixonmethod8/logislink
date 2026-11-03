import { z } from "zod";

export const documentReviewSchema = z.object({
  documentId: z.string().uuid(),
  decision: z.enum(["reviewed", "needs_correction"]),
  note: z.string().trim().min(3, "Explain the review result").max(1000),
});

export function canReviewDocument(party: boolean, admin: boolean, uploader: string, caller: string) {
  return admin || (party && uploader !== caller);
}