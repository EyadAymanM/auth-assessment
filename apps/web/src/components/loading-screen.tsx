import { Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { BrandMark } from '@/components/brand-mark';

interface LoadingScreenProps {
  label?: string;
}

export function LoadingScreen({
  label = 'Verifying your session',
}: LoadingScreenProps) {
  return (
    <div
      className="flex min-h-dvh flex-col items-center justify-center bg-background px-6 text-foreground"
      role="status"
      aria-live="polite"
    >
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col items-center gap-5"
      >
        <BrandMark />
        <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
          <Loader2
            className="h-4 w-4 animate-spin text-primary"
            aria-hidden="true"
          />
          <span>{label}</span>
        </div>
      </motion.div>
    </div>
  );
}
