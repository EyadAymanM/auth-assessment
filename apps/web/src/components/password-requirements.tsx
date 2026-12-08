import { Check } from 'lucide-react';
import { motion } from 'motion/react';
import { passwordChecks } from '@/lib/validation';
import { cn } from '@/lib/utils';

interface PasswordRequirementsProps {
  value: string;
}

export function PasswordRequirements({ value }: PasswordRequirementsProps) {
  const results = passwordChecks.map((check) => ({
    ...check,
    passed: check.test(value),
  }));
  const passedCount = results.filter((item) => item.passed).length;

  return (
    <div
      className="mt-3 space-y-2.5 rounded-md border border-border bg-secondary/50 p-3.5"
      aria-label="Password requirements"
    >
      <div className="flex items-center justify-between text-[13px]">
        <span className="font-medium text-foreground">Password checklist</span>
        <span className="font-mono text-muted-foreground">
          {passedCount}/{results.length}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {results.map((item, idx) => (
          <div
            key={item.id}
            className="h-1.5 overflow-hidden rounded-full bg-border"
          >
            <motion.div
              initial={false}
              animate={{
                scaleX: idx < passedCount ? 1 : 0,
              }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              style={{ originX: 0 }}
              className={cn(
                'h-full w-full rounded-full',
                passedCount === results.length ? 'bg-success' : 'bg-primary',
              )}
            />
          </div>
        ))}
      </div>

      <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {results.map((item) => (
          <li
            key={item.id}
            className={cn(
              'flex items-center gap-2 text-[13px] transition-colors duration-150',
              item.passed ? 'text-foreground' : 'text-muted-foreground',
            )}
          >
            <span
              className={cn(
                'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors duration-150',
                item.passed
                  ? 'border-success bg-success text-background'
                  : 'border-input bg-card',
              )}
              aria-hidden="true"
            >
              {item.passed && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
                >
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                </motion.span>
              )}
            </span>
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
