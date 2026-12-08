import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { AuthShell } from '@/components/auth-shell';
import { GoogleSignInButton } from '@/components/google-sign-in-button';
import { PasswordRequirements } from '@/components/password-requirements';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/context/auth-context';
import { ApiError } from '@/lib/api';
import { signUpSchema, type SignUpFormValues } from '@/lib/validation';

export function SignUpPage() {
  const navigate = useNavigate();
  const { signUp, signInWithGoogle } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [isGooglePending, setIsGooglePending] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      name: '',
      email: '',
      password: '',
    },
  });

  const passwordValue = watch('password', '');

  const onSubmit = async (values: SignUpFormValues) => {
    setServerError(null);
    try {
      await signUp(values);
      navigate('/app', { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.details && error.details.length > 0) {
          for (const detail of error.details) {
            if (
              detail.field === 'name' ||
              detail.field === 'email' ||
              detail.field === 'password'
            ) {
              setError(detail.field, {
                type: 'server',
                message: detail.messages[0],
              });
            }
          }
        }
        setServerError(error.message);
      } else {
        setServerError('Unable to create your account right now. Please try again.');
      }
    }
  };

  const handleGoogleCredential = async (credential: string) => {
    setServerError(null);
    setIsGooglePending(true);
    try {
      await signInWithGoogle(credential);
      navigate('/app', { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        setServerError(error.message);
      } else {
        setServerError(
          'Unable to continue with Google right now. Please try again.',
        );
      }
    } finally {
      setIsGooglePending(false);
    }
  };

  return (
    <AuthShell
      mode="signup"
      title="Create your Solis account"
      subtitle="Set up your account details. You will be signed in right away."
      footer={
        <p>
          Already have an account?{' '}
          <Link to="/signin" className="solis-link">
            Sign in
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <AnimatePresence initial={false}>
          {serverError && (
            <motion.div
              key="signup-error"
              role="alert"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="flex items-start gap-2.5 rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{serverError}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="space-y-2">
          <Label htmlFor="signup-name">Full name</Label>
          <Input
            id="signup-name"
            type="text"
            autoComplete="name"
            placeholder="Alex Morgan"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'signup-name-error' : undefined}
            {...register('name')}
          />
          {errors.name && (
            <p
              id="signup-name-error"
              role="alert"
              className="text-[13px] text-destructive"
            >
              {errors.name.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="signup-email">Email address</Label>
          <Input
            id="signup-email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="alex@solis.example"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'signup-email-error' : undefined}
            {...register('email')}
          />
          {errors.email && (
            <p
              id="signup-email-error"
              role="alert"
              className="text-[13px] text-destructive"
            >
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="signup-password">Password</Label>
          <div className="relative">
            <Input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Create a strong password"
              className="pr-12"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={
                errors.password ? 'signup-password-error' : undefined
              }
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {errors.password && (
            <p
              id="signup-password-error"
              role="alert"
              className="text-[13px] text-destructive"
            >
              {errors.password.message}
            </p>
          )}
          <PasswordRequirements value={passwordValue} />
        </div>

        <Button
          type="submit"
          disabled={isSubmitting || isGooglePending}
          className="w-full font-semibold"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Creating account...</span>
            </>
          ) : (
            <>
              <span>Create account</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </Button>

        <GoogleSignInButton
          mode="signup"
          disabled={isSubmitting}
          isLoading={isGooglePending}
          onCredential={handleGoogleCredential}
          onError={(message) => setServerError(message)}
        />
      </form>
    </AuthShell>
  );
}
