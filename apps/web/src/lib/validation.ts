import { z } from 'zod';

export const passwordChecks = [
  {
    id: 'length',
    label: 'At least 8 characters',
    test: (value: string) => value.length >= 8,
  },
  {
    id: 'letter',
    label: 'At least one letter',
    test: (value: string) => /[A-Za-z]/.test(value),
  },
  {
    id: 'number',
    label: 'At least one number',
    test: (value: string) => /\d/.test(value),
  },
  {
    id: 'special',
    label: 'At least one special character',
    test: (value: string) => /[^A-Za-z0-9\s]/.test(value),
  },
] as const;

export const signUpSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'Name must be at least 3 characters long')
    .max(80, 'Name must be at most 80 characters long'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address')
    .max(160, 'Email must be at most 160 characters long'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .max(128, 'Password must be at most 128 characters long')
    .regex(/[A-Za-z]/, 'Password must contain at least one letter')
    .regex(/\d/, 'Password must contain at least one number')
    .regex(
      /[^A-Za-z0-9\s]/,
      'Password must contain at least one special character',
    ),
});

export const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});

export type SignUpFormValues = z.infer<typeof signUpSchema>;
export type SignInFormValues = z.infer<typeof signInSchema>;
