import { Link } from 'react-router-dom';
import { Button } from '@/components/ui';

export default function NotFoundPage() {
  return (
    <section className="container-x flex min-h-[70vh] flex-col items-center justify-center py-24 text-center">
      <div className="eyebrow text-accent">404</div>
      <h1 className="mt-4 text-display-lg text-ink">This room doesn't exist.</h1>
      <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ink-muted">The page you were looking for has been moved, or never existed. Let's get you back to somewhere beautiful.</p>
      <div className="mt-8 flex gap-3">
        <Button to="/">Back home</Button>
        <Button to="/shop" variant="outline">Explore collection</Button>
      </div>
    </section>
  );
}
