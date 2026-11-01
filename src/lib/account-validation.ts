import { z } from "zod";

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password").max(200),
  newPassword: z.string().min(8, "Use at least 8 characters for your new password").max(200),
  confirmation: z.string().min(1, "Confirm your new password").max(200),
}).refine((data) => data.newPassword === data.confirmation, {
  message: "The new passwords do not match", path: ["confirmation"],
}).refine((data) => data.newPassword !== data.currentPassword, {
  message: "Choose a password different from your current password", path: ["newPassword"],
});

export async function performPasswordChange(
  input: unknown,
  reauthenticate: (password: string) => Promise<void>,
  update: (password: string, currentPassword: string) => Promise<void>,
) {
  const data = passwordChangeSchema.parse(input);
  await reauthenticate(data.currentPassword);
  await update(data.newPassword, data.currentPassword);
}