import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles, Send, X, Trash2, ChevronRight, AlertTriangle } from 'lucide-react';
import type { AssistantMessage, ProductSummary, RoomKey, StyleKey } from '@shared/types';
import { assistantApi, productsApi } from '@/services';
import { useUiStore } from '@/store/ui';
import { useAuthStore } from '@/store/auth';
import { cn, uid } from '@/lib/utils';
import { Button, Spinner, Badge } from '@/components/ui';
import { ProductRow } from '@/components/product/ProductCard';
import { useAddToCart } from '@/components/product/ProductCard';
import { useNavigate } from 'react-router-dom';

const SUGGESTIONS = [
  'Create a japandi living room under $6,000',
  'Which sofa works in a small Scandinavian apartment?',
  'Suggest a darker alternative to the Seren Sofa',
  'What is the difference between bouclé and velvet?',
  'Help me furnish a calm bedroom in linen and ash',
];
const STYLES: { key: StyleKey; label: string }[] = [
  { key: 'modern', label: 'Modern' },
  { key: 'scandinavian', label: 'Scandinavian' },
  { key: 'japandi', label: 'Japandi' },
  { key: 'midCentury', label: 'Mid-Century' },
  { key: 'minimalist', label: 'Minimalist' },
  { key: 'industrial', label: 'Industrial' },
  { key: 'bohemian', label: 'Bohemian' },
];
const ROOMS: { key: RoomKey; label: string }[] = [
  { key: 'living', label: 'Living' },
  { key: 'bedroom', label: 'Bedroom' },
  { key: 'dining', label: 'Dining' },
  { key: 'office', label: 'Office' },
];
const BUDGETS = [{ key: 'low', label: 'Under $2,000', max: 200000 }, { key: 'mid', label: '$2,000–8,000', min: 200000, max: 800000 }, { key: 'high', label: 'No budget', max: 100000000 }];

export function getSocket() {
  const w = window as unknown as { __auraSocket?: ReturnType<typeof io> };
  if (!w.__auraSocket) w.__auraSocket = io({ autoConnect: true });
  return w.__auraSocket;
}

export function AssistantLauncher() {
  const setOpen = useUiStore((s) => s.setAssistantOpen);
  const { data: config } = useQuery({ queryKey: ['assistant-config'], queryFn: assistantApi.config, staleTime: 60_000 });
  const navigate = useNavigate();
  const path = window.location.pathname;
  if (path.startsWith('/admin') || path.startsWith('/design-intelligence') || path.startsWith('/planner')) return null;
  return (
    <motion.button initial={{ opacity: 0, scale: 0.8, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ delay: 1, type: 'spring', stiffness: 260, damping: 22 }} onClick={() => (config?.enabled ? setOpen(true) : navigate('/design-intelligence'))} aria-label="Open AURA Design Intelligence" className="group fixed bottom-6 right-6 z-[65] flex h-14 w-14 items-center justify-center rounded-full bg-ink text-canvas shadow-float transition-colors hover:bg-espresso dark:bg-ivory dark:text-espresso">
      <span className="absolute inset-0 animate-ping rounded-full bg-accent/30" style={{ animationDuration: '3.2s' }} />
      <Sparkles className="relative h-5 w-5" strokeWidth={1.5} />
      <span className="pointer-events-none absolute right-14 hidden whitespace-nowrap border border-line bg-surface px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-ink opacity-0 shadow-paper transition-opacity group-hover:opacity-100 sm:block">Design Intelligence</span>
    </motion.button>
  );
}

export function AssistantPanel({ inline }: { inline?: boolean }) {
  const open = useUiStore((s) => s.assistantOpen);
  const setOpen = useUiStore((s) => s.setAssistantOpen);
  return (
    <AnimatePresence>
      {(open || inline) && (
        <motion.aside
          initial={{ x: inline ? 0 : 480, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: inline ? 0 : 480, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 280, damping: 32 }}
          className={cn('flex flex-col bg-canvas text-ink', inline ? 'h-full min-h-[640px] border border-line' : 'fixed inset-y-0 right-0 z-[75] w-full max-w-[460px] border-l border-line shadow-float')}
          data-lenis-prevent
        >
          <AssistantBody onClose={inline ? undefined : () => setOpen(false)} />
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export function AssistantBody({ onClose }: { onClose?: () => void }) {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const { data: config } = useQuery({ queryKey: ['assistant-config'], queryFn: assistantApi.config, staleTime: 60_000 });
  const { data: history } = useQuery({ queryKey: ['assistant-history'], queryFn: () => assistantApi.history(40), enabled: !!user, staleTime: 0 });
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [style, setStyle] = useState<StyleKey | null>(null);
  const [room, setRoom] = useState<RoomKey | null>(null);
  const [budget, setBudget] = useState<(typeof BUDGETS)[number] | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const addToCart = useAddToCart();
  const navigate = useNavigate();

  useEffect(() => {
    if (history?.length) setMessages(history);
  }, [history]);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || busy || !config?.enabled) return;
    setInput('');
    setError(null);
    const userMsg: AssistantMessage = { id: uid('m'), role: 'user', content, products: [], createdAt: new Date().toISOString() };
    const pending: AssistantMessage = { id: uid('m'), role: 'assistant', content: '', products: [], createdAt: new Date().toISOString() };
    setMessages((m) => [...m, userMsg, pending]);
    setBusy(true);
    const socket = getSocket();
    const requestId = pending.id;
    let done = false;
    const onToken = ({ requestId: rid, delta }: { requestId: string; delta: string }) => {
      if (rid !== requestId) return;
      setMessages((m) => m.map((x) => (x.id === requestId ? { ...x, content: x.content + delta } : x)));
    };
    const onDone = ({ requestId: rid, message }: { requestId: string; message: AssistantMessage }) => {
      if (rid !== requestId) return;
      done = true;
      setMessages((m) => m.map((x) => (x.id === requestId ? { ...message, id: requestId } : x)));
      finish();
    };
    const onError = ({ requestId: rid, message }: { requestId: string; message: string }) => {
      if (rid !== requestId) return;
      done = true;
      setError(message);
      setMessages((m) => m.filter((x) => x.id !== requestId));
      finish();
    };
    const finish = () => {
      socket.off('assistant:token', onToken);
      socket.off('assistant:done', onDone);
      socket.off('assistant:error', onError);
      setBusy(false);
      qc.invalidateQueries({ queryKey: ['assistant-history'] });
    };
    socket.on('assistant:token', onToken);
    socket.on('assistant:done', onDone);
    socket.on('assistant:error', onError);
    try {
      const res = await assistantApi.chat({
        message: content,
        history: messages.filter((m) => m.content).slice(-10).map((m) => ({ role: m.role, content: m.content })),
        context: { style, room, budget: budget ? { min: 'min' in budget ? budget.min : undefined, max: budget.max } : null },
        ...({ socketId: socket.id } as object),
      });
      if (!done) setMessages((m) => m.map((x) => (x.id === requestId ? { ...res, id: requestId } : x)));
      finish();
    } catch (e) {
      if (!done) {
        setError(e instanceof Error ? e.message : 'The assistant is unavailable right now');
        setMessages((m) => m.filter((x) => x.id !== requestId));
      }
      finish();
    }
  };

  const clearHistory = async () => {
    try {
      await assistantApi.clear();
    } catch {
      /* anonymous */
    }
    setMessages([]);
  };

  return (
    <>
      <div className="flex items-center justify-between border-b border-line px-6 py-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-canvas dark:bg-ivory dark:text-espresso">
            <Sparkles className="h-4 w-4" strokeWidth={1.5} />
          </span>
          <div>
            <div className="font-display text-[20px] leading-none">AURA Design Intelligence</div>
            <div className="mt-1 text-[11px] uppercase tracking-[0.16em] text-ink-muted">{config?.enabled ? `Online · ${config.model}` : 'Offline'}</div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <button onClick={clearHistory} aria-label="Clear conversation" className="flex h-9 w-9 items-center justify-center text-ink-muted transition-colors hover:text-ink">
              <Trash2 className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
          {onClose && (
            <button onClick={onClose} aria-label="Close assistant" className="flex h-9 w-9 items-center justify-center text-ink-muted transition-colors hover:text-ink">
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>

      {!config?.enabled ? (
        <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-line bg-surface-2 text-ink-muted">
            <AlertTriangle className="h-5 w-5" strokeWidth={1.5} />
          </div>
          <h3 className="mt-5 font-display text-[24px]">Design Intelligence is resting</h3>
          <p className="mt-2 max-w-sm text-[14px] leading-relaxed text-ink-muted">Live AI consultations are currently offline. Meanwhile, browse our curated collection by style below or plan your space interactively in the Room Planner.</p>
          <StyleGuide />
        </div>
      ) : (
        <>
          <div ref={listRef} className="flex-1 space-y-6 overflow-y-auto px-6 py-6" data-lenis-prevent>
            {messages.length === 0 && (
              <div>
                <p className="font-display text-[26px] leading-tight text-ink">Let's design a room you'll never want to leave.</p>
                <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">Tell me the room, the mood and the budget. I'll compose a coordinated set from the AURA collection — and explain why each piece belongs.</p>
                <div className="mt-5 flex flex-wrap gap-1.5">
                  {STYLES.map((s) => (
                    <button key={s.key} onClick={() => setStyle(style === s.key ? null : s.key)} className={cn('border px-2.5 py-1 text-[11px] transition-colors', style === s.key ? 'border-ink bg-ink text-canvas' : 'border-line text-ink-soft hover:border-ink')}>{s.label}</button>
                  ))}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ROOMS.map((r) => (
                    <button key={r.key} onClick={() => setRoom(room === r.key ? null : r.key)} className={cn('border px-2.5 py-1 text-[11px] transition-colors', room === r.key ? 'border-ink bg-ink text-canvas' : 'border-line text-ink-soft hover:border-ink')}>{r.label}</button>
                  ))}
                  {BUDGETS.map((b) => (
                    <button key={b.key} onClick={() => setBudget(budget?.key === b.key ? null : b)} className={cn('border px-2.5 py-1 text-[11px] transition-colors', budget?.key === b.key ? 'border-ink bg-ink text-canvas' : 'border-line text-ink-soft hover:border-ink')}>{b.label}</button>
                  ))}
                </div>
                <div className="mt-6 space-y-1.5">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} onClick={() => send(s)} className="flex w-full items-center justify-between border-b border-line py-2.5 text-left text-[13px] text-ink-soft transition-colors hover:text-ink">
                      {s}
                      <ChevronRight className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.5} />
                    </button>
                  ))}
                </div>
              </div>
            )}
            <AnimatePresence initial={false}>
              {messages.map((m) => (
                <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                  <div className={cn('max-w-[88%]', m.role === 'user' ? 'bg-ink px-4 py-3 text-[14px] leading-relaxed text-canvas dark:bg-ivory dark:text-espresso' : '')}>
                    {m.role === 'assistant' && (
                      <div className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">
                        <Sparkles className="h-3 w-3" /> AURA Intelligence
                      </div>
                    )}
                    <div className="whitespace-pre-wrap text-[14px] leading-relaxed">
                      {m.content}
                      {m.role === 'assistant' && !m.content && busy && (
                        <span className="inline-flex items-center gap-1 py-1">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent [animation-delay:150ms]" />
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent [animation-delay:300ms]" />
                        </span>
                      )}
                    </div>
                    {m.products.length > 0 && (
                      <div className="mt-3 border-t border-line">
                        {m.products.slice(0, 6).map((p: ProductSummary) => (
                          <ProductRow
                            key={p.id}
                            product={p}
                            onOpen={() => navigate(`/product/${p.slug}`)}
                            onAdd={() => addToCart(p)}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            {error && (
              <div className="border border-danger/30 bg-danger/5 px-4 py-3 text-[13px] text-danger" role="alert">
                {error}
              </div>
            )}
          </div>
          <div className="border-t border-line px-4 py-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="flex items-end gap-2 border border-line-strong bg-surface p-2 focus-within:border-ink"
            >
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                rows={1}
                placeholder={user ? 'Describe the room you have in mind…' : 'Sign in to chat with the assistant…'}
                disabled={!user}
                className="max-h-28 min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2 text-[14px] outline-none placeholder:text-ink-faint"
              />
              <button type="submit" disabled={!input.trim() || busy || !user} aria-label="Send" className="flex h-10 w-10 shrink-0 items-center justify-center bg-ink text-canvas transition-colors hover:bg-espresso disabled:opacity-30 dark:bg-ivory dark:text-espresso">
                {busy ? <Spinner className="h-4 w-4 text-canvas dark:text-espresso" /> : <Send className="h-4 w-4" strokeWidth={1.5} />}
              </button>
            </form>
            {!user && (
              <Button variant="outline" size="sm" full className="mt-2" to="/login">
                Sign in to start
              </Button>
            )}
            <p className="mt-2 text-center text-[10px] uppercase tracking-[0.16em] text-ink-muted">Answers may reference live prices · Verify in the product page</p>
            {(style || room || budget) && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {style && <Badge tone="accent">Style · {STYLES.find((s) => s.key === style)?.label}</Badge>}
                {room && <Badge tone="accent">Room · {ROOMS.find((r) => r.key === room)?.label}</Badge>}
                {budget && <Badge tone="accent">{budget.label}</Badge>}
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}

/** Deterministic "browse by style" fallback used when no AI key is configured. */
function StyleGuide() {
  const [style, setStyle] = useState<StyleKey>('japandi');
  const { data } = useQuery({ queryKey: ['products', 'style-guide', style], queryFn: () => productsApi.list({ style, pageSize: 4, sort: 'featured' }), staleTime: 60_000 });
  const navigate = useNavigate();
  return (
    <div className="mt-8 w-full max-w-sm text-left">
      <div className="eyebrow text-ink-muted">Browse the collection by style</div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {STYLES.map((s) => (
          <button key={s.key} onClick={() => setStyle(s.key)} className={cn('border px-2.5 py-1 text-[11px] transition-colors', style === s.key ? 'border-ink bg-ink text-canvas' : 'border-line text-ink-soft hover:border-ink')}>{s.label}</button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {(data?.items ?? []).map((p) => (
          <button key={p.id} onClick={() => navigate(`/product/${p.slug}`)} className="group text-left">
            <div className="aspect-[4/3] overflow-hidden bg-surface-2">
              <img src={p.image} alt={p.name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
            </div>
            <div className="mt-1 truncate text-[11px] font-semibold text-ink">{p.name}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
