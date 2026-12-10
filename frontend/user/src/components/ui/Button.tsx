'use client';

import { cn } from '@/lib/utils';
import { ButtonHTMLAttributes } from 'react';
import { btnPrimary, btnSecondary } from './buttonTone';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary';
  fullWidth?: boolean;
}

export const Button = ({
  variant = 'primary',
  fullWidth,
  className,
  children,
  ...props
}: ButtonProps) => {
  return (
    <button
      className={cn(
        variant === 'primary' ? btnPrimary : btnSecondary,
        fullWidth && 'w-full',
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
};
