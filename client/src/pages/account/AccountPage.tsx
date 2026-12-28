import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Clock, Heart, Package, Ruler, User } from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import { Eyebrow } from '@/components/ui';
import { ProfileForm } from '@/components/account/ProfileForm';
import { PasswordForm } from '@/components/account/PasswordForm';
import { OrdersList } from '@/components/account/OrdersList';
import { SavedDesignsList } from '@/components/account/SavedDesignsList';
import { FollowingList } from '@/components/account/FollowingList';
import { RecentlyViewedList } from '@/components/account/RecentlyViewedList';
import { cn } from '@/lib/utils';

const TABS = [
  { key: 'profile', label: 'Profile', icon: User },
  { key: 'orders', label: 'Orders', icon: Package },
  { key: 'designs', label: 'Saved designs', icon: Ruler },
  { key: 'following', label: 'Following', icon: Heart },
  { key: 'recent', label: 'Recently viewed', icon: Clock },
] as const;
type TabKey = (typeof TABS)[number]['key'];

function isTab(v: string | null): v is TabKey {
  return TABS.some((t) => t.key === v);
}

export default function AccountPage() {
  const [params] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const raw = params.get('tab');
  const tab: TabKey = isTab(raw) ? raw : 'profile';
  const firstName = (user?.name ?? '').split(' ')[0] || 'there';

  return (
    <div className="container-x pt-28">
      <header className="border-b border-line pb-10">
        <Eyebrow className="block">Your account</Eyebrow>
        <h1 className="mt-4 text-display-md text-ink text-balance">Hello, {firstName}.</h1>
        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-muted">Your profile, orders, saved rooms and the collections you follow — all in one quiet place.</p>
      </header>

      <nav className="no-scrollbar flex gap-8 overflow-x-auto border-b border-line" aria-label="Account sections">
        {TABS.map((t) => {
          const active = t.key === tab;
          const Icon = t.icon;
          return (
            <Link key={t.key} to={`/account?tab=${t.key}`} aria-current={active ? 'page' : undefined} replace className={cn('relative flex shrink-0 items-center gap-2 whitespace-nowrap py-5 text-[12px] font-semibold uppercase tracking-[0.16em] transition-colors', active ? 'text-ink' : 'text-ink-muted hover:text-ink')}>
              <Icon className="h-4 w-4" strokeWidth={1.5} />
              {t.label}
              {active && <motion.span layoutId="account-tab" className="absolute inset-x-0 -bottom-px h-px bg-ink" transition={{ type: 'spring', stiffness: 400, damping: 36 }} />}
            </Link>
          );
        })}
      </nav>

      <section className="py-12 lg:py-16" aria-live="polite">
        {tab === 'profile' && (
          <div className="grid gap-14 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h2 className="font-display text-[28px] text-ink">Profile</h2>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">How we address you and how our delivery team can reach you.</p>
              <div className="mt-8">
                <ProfileForm />
              </div>
            </div>
            <div className="lg:col-span-5">
              <h2 className="font-display text-[28px] text-ink">Password</h2>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">Change your password. You will stay signed in on this device.</p>
              <div className="mt-8">
                <PasswordForm />
              </div>
            </div>
          </div>
        )}
        {tab === 'orders' && (
          <div>
            <h2 className="font-display text-[28px] text-ink">Your orders</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">Follow every piece from the workshop to your door.</p>
            <div className="mt-8">
              <OrdersList />
            </div>
          </div>
        )}
        {tab === 'designs' && (
          <div>
            <h2 className="font-display text-[28px] text-ink">Saved designs</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">Rooms you have planned in the planner. Open one to keep editing.</p>
            <div className="mt-10">
              <SavedDesignsList />
            </div>
          </div>
        )}
        {tab === 'following' && (
          <div>
            <h2 className="font-display text-[28px] text-ink">Following</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">Collections you follow, with their latest edits.</p>
            <div className="mt-10">
              <FollowingList />
            </div>
          </div>
        )}
        {tab === 'recent' && (
          <div>
            <h2 className="font-display text-[28px] text-ink">Recently viewed</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">Pick up where you left off.</p>
            <div className="mt-8">
              <RecentlyViewedList />
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
