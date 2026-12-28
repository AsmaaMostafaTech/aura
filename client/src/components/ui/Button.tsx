import { forwardRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ButtonVariant = 'primary' | 'outline' | 'ghost' | 'accent' | 'light' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-canvas hover:bg-espresso dark:hover:bg-ivory dark:hover:text-espresso',
  outline: 'border border-line-strong text-ink hover:border-ink hover:bg-ink/[0.04]',
  ghost: 'text-ink hover:bg-ink/[0.05]',
  accent: 'bg-accent text-accent-ink hover:brightness-110',
  light: 'bg-ivory text-espresso hover:bg-beige',
  danger: 'bg-danger/10 text-danger hover:bg-danger/15',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-[13px] gap-1.5',
  md: 'h-12 px-7 text-[14px] gap-2',
  lg: 'h-14 px-9 text-[15px] gap-2.5',
  icon: 'h-11 w-11 justify-center',
};

interface BaseProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  full?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
  children?: ReactNode;
  className?: string;
  silent?: boolean; // disables the press animation
}

type ButtonAsButton = BaseProps & Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof BaseProps> & { to?: undefined; href?: undefined };
type ButtonAsLink = BaseProps & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof BaseProps> & { to: string; href?: undefined; target?: string };
type ButtonAsAnchor = BaseProps & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof BaseProps> & { href: string; to?: undefined; target?: string };
export type ButtonProps = ButtonAsButton | ButtonAsLink | ButtonAsAnchor;

/** AURA button — restrained, typographic, with a subtle press animation. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(props, ref) {
  const { variant = 'primary', size = 'md', loading, full, icon, iconRight, children, className, silent, ...rest } = props;
  const classes = cn(
    'group/btn relative inline-flex select-none items-center justify-center whitespace-nowrap font-sans font-semibold uppercase tracking-[0.14em] transition-[background-color,border-color,color,transform,filter] duration-300 ease-out-expo disabled:pointer-events-none disabled:opacity-40',
    variants[variant],
    sizes[size],
    full && 'w-full',
    className,
  );
  const content = (
    <>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : icon ? <span className="shrink-0 transition-transform duration-500 ease-out-expo group-hover/btn:-translate-x-0.5">{icon}</span> : null}
      {children && <span>{children}</span>}
      {iconRight && <span className="shrink-0 transition-transform duration-500 ease-out-expo group-hover/btn:translate-x-1">{iconRight}</span>}
    </>
  );
  const tap = silent ? undefined : { scale: 0.98 };

  if ('to' in rest && rest.to) {
    const { to, target, ...a } = rest as ButtonAsLink;
    return (
      <motion.div className={full ? 'w-full' : undefined} whileTap={tap}>
        <Link to={to} target={target} className={classes} ref={ref as never}>
          {content}
        </Link>
      </motion.div>
    );
  }
  if ('href' in rest && rest.href) {
    const { silent: _s, ...a } = rest as ButtonAsAnchor;
    return (
      <a className={cn(classes, 'active:scale-[0.98]')} ref={ref as never} {...a}>
        {content}
      </a>
    );
  }
  const { silent: _s, ...b } = rest as ButtonAsButton;
  void tap;
  return (
    <button className={cn(classes, 'active:scale-[0.98]')} ref={ref} disabled={loading || b.disabled} {...b}>
      {content}
    </button>
  );
});
