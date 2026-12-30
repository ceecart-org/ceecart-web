import { z } from 'zod';

const emailSchema = z.string().trim().toLowerCase().email().max(255);
const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must not exceed 128 characters');

export const RegisterCustomerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(20).optional(),
});

export const LoginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export const VerifyEmailSchema = z.object({
  token: z.string().trim().min(32).max(128),
});

export const ForgotPasswordSchema = z.object({
  email: emailSchema,
  mode: z.enum(['link', 'otp']).optional(),
});

export const ResetPasswordSchema = z.object({
  token: z.string().trim().min(32).max(128),
  newPassword: passwordSchema,
});

export const ResetPasswordOtpSchema = z.object({
  email: emailSchema,
  otp: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit OTP code sent to your email'),
  newPassword: passwordSchema,
});

export const GuestTrackOrderSchema = z.object({
  orderNumber: z.string().trim().min(4).max(32),
  token: z.string().trim().min(32).max(128),
});
