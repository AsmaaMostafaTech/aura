import type { Server } from 'socket.io';
import { z } from 'zod';
import { MATERIALS, STYLES, ROOMS } from '../../../shared/src/constants';
import type { AssistantChatInput, AssistantConfig, AssistantMessage, ProductSummary } from '../../../shared/src/types';
import type { Env } from '../config/env';
import type { Db } from '../db';
import { parseJson } from '../db/rows';
import { ApiError } from '../utils/http';
import { newId } from '../utils/ids';
import { sqlNow, toIso } from '../utils/dates';
import { type AuthUser } from './auth';
import { hydrateSummaries, getProductDetail, listProducts } from './catalog';
import { MATERIAL_KEYS } from './designs';

export interface AssistantContext {
  db: Db;
  env: Pick<Env, 'openai'>;
  io?: Server | null;
}

export const AI_NOT_CONFIGURED_REASON = 'OPENAI_API_KEY is not configured';
export const MAX_TOOL_ROUNDS = 4;
export const MAX_REFERENCED_PRODUCTS = 6;
const HISTORY_LIMIT = 12;
const REQUEST_TIMEOUT_MS = 60_000;

export function aiEnabled(env: Pick<Env, 'openai'>): boolean {
  return Boolean(env.openai.apiKey);
}

export function assistantConfig(env: Pick<Env, 'openai'>): AssistantConfig {
  if (!aiEnabled(env)) return { enabled: false, provider: 'openai-compatible', model: null, reason: AI_NOT_CONFIGURED_REASON };
  return { enabled: true, provider: 'openai-compatible', model: env.openai.model };
}

export function formatUsd(cents: number): string {
  return `$${(cents / 100).toLocaleString('en-US', { maximumFractionDigits: cents % 100 === 0 ? 0 : 2 })}`;
}

/* ------------------------------ tool definitions ------------------------------ */

type ToolName = 'search_products' | 'get_product' | 'materials_guide';

interface ToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  name?: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

const TOOL_DEFINITIONS: { type: 'function'; function: { name: ToolName; description: string; parameters: Record<string, unknown> } }[] = [
  {
    type: 'function',
    function: {
      name: 'search_products',
      description: 'Search the AURA catalogue. Returns matching products with id, name, price and attributes. Use it whenever the customer is looking for furniture, lighting or accessories.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Free text to match against name, tagline and description.' },
          style: { type: 'string', enum: STYLES.map((s) => s.key), description: 'Filter by style.' },
          room: { type: 'string', enum: ROOMS.map((r) => r.key), description: 'Filter by room.' },
          material: { type: 'string', enum: MATERIAL_KEYS, description: 'Filter by material.' },
          minPrice: { type: 'number', description: 'Minimum price in USD dollars.' },
          maxPrice: { type: 'number', description: 'Maximum price in USD dollars.' },
          limit: { type: 'number', description: 'Maximum results (1-8, default 5).' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_product',
      description: 'Get full details of one product by id or slug: description, dimensions, materials, options and stock.',
      parameters: {
        type: 'object',
        properties: { idOrSlug: { type: 'string', description: 'Product id or slug.' } },
        required: ['idOrSlug'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'materials_guide',
      description: 'Return the AURA materials guide with care descriptions. Optionally filter to one material key.',
      parameters: {
        type: 'object',
        properties: { material: { type: 'string', enum: MATERIAL_KEYS, description: 'Material key to look up.' } },
      },
    },
  },
];

const searchArgsSchema = z.object({
  query: z.string().optional(),
  style: z.string().optional(),
  room: z.string().optional(),
  material: z.string().optional(),
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),
  limit: z.coerce.number().int().min(1).max(8).optional(),
});
const productArgsSchema = z.object({ idOrSlug: z.string().min(1) });
const materialsArgsSchema = z.object({ material: z.string().optional() });

function usdFromDollars(dollars: number | undefined): number | undefined {
  return dollars === undefined ? undefined : Math.round(dollars * 100);
}

/** Products referenced by tool results, in order of first appearance (max 6). */
class ProductCollector {
  private readonly map = new Map<string, ProductSummary>();
  add(list: ProductSummary[]): void {
    for (const p of list) {
      if (this.map.size >= MAX_REFERENCED_PRODUCTS && !this.map.has(p.id)) continue;
      this.map.set(p.id, p);
    }
  }
  get all(): ProductSummary[] {
    return [...this.map.values()].slice(0, MAX_REFERENCED_PRODUCTS);
  }
}

async function runTool(db: Db, name: string, rawArgs: string, collector: ProductCollector): Promise<string> {
  try {
    if (name === 'search_products') {
      const parsed = searchArgsSchema.safeParse(rawArgs ? JSON.parse(rawArgs) : {});
      if (!parsed.success) return JSON.stringify({ error: 'Invalid arguments', issues: parsed.error.issues.map((i) => i.message) });
      const a = parsed.data;
      const { rows } = await listProducts(db, {
        filters: {
          q: a.query,
          style: a.style,
          room: a.room,
          material: a.material,
          minPrice: usdFromDollars(a.minPrice),
          maxPrice: usdFromDollars(a.maxPrice),
          pageSize: a.limit ?? 5,
          page: 1,
        },
      });
      const products = await hydrateSummaries(db, rows);
      collector.add(products);
      return JSON.stringify({
        count: products.length,
        products: products.map((p) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          price: p.price,
          priceUsd: formatUsd(p.price),
          style: p.style,
          room: p.room,
          rating: p.ratingAverage,
          reviews: p.ratingCount,
          inStock: p.stock > 0,
        })),
      });
    }
    if (name === 'get_product') {
      const parsed = productArgsSchema.safeParse(rawArgs ? JSON.parse(rawArgs) : {});
      if (!parsed.success) return JSON.stringify({ error: 'Invalid arguments', issues: parsed.error.issues.map((i) => i.message) });
      const product = await getProductDetail(db, parsed.data.idOrSlug);
      collector.add([
        {
          id: product.id,
          name: product.name,
          slug: product.slug,
          tagline: product.tagline,
          price: product.price,
          compareAtPrice: product.compareAtPrice,
          stock: product.stock,
          ratingAverage: product.ratingAverage,
          ratingCount: product.ratingCount,
          style: product.style,
          room: product.room,
          modelKey: product.modelKey,
          isFeatured: product.isFeatured,
          isNew: false,
          image: product.images[0]?.url ?? '',
          hoverImage: product.images[1]?.url ?? null,
          category: product.category,
          swatches: [],
        },
      ]);
      const materialLabel = (key: string) => MATERIALS.find((m) => m.key === key)?.label ?? key;
      return JSON.stringify({
        id: product.id,
        name: product.name,
        slug: product.slug,
        tagline: product.tagline,
        description: product.description,
        price: product.price,
        priceUsd: formatUsd(product.price),
        compareAtPriceUsd: product.compareAtPrice ? formatUsd(product.compareAtPrice) : null,
        dimensions: product.dimensions,
        details: product.details,
        materials: product.materials.map((m) => ({ key: m, label: materialLabel(m) })),
        options: product.options.map((o) => ({
          name: o.name,
          kind: o.kind,
          values: o.values.map((v) => ({
            label: v.label,
            priceDeltaUsd: v.priceDelta ? `${v.priceDelta > 0 ? '+' : '-'}${formatUsd(Math.abs(v.priceDelta))}` : 'included',
            inStock: v.stock === null || v.stock > 0,
          })),
        })),
        stock: product.stock,
        rating: product.ratingAverage,
        reviews: product.ratingCount,
        category: product.category.name,
        style: product.style,
        room: product.room,
      });
    }
    if (name === 'materials_guide') {
      const parsed = materialsArgsSchema.safeParse(rawArgs ? JSON.parse(rawArgs) : {});
      if (!parsed.success) return JSON.stringify({ error: 'Invalid arguments', issues: parsed.error.issues.map((i) => i.message) });
      const wanted = parsed.data.material?.toLowerCase();
      const matches = wanted ? MATERIALS.filter((m) => m.key.toLowerCase() === wanted || m.label.toLowerCase() === wanted) : MATERIALS;
      return JSON.stringify(
        matches.length
          ? { materials: matches.map((m) => ({ key: m.key, label: m.label, description: m.description })) }
          : { error: `Unknown material "${parsed.data.material}"`, materials: MATERIALS.map((m) => ({ key: m.key, label: m.label, description: m.description })) },
      );
    }
    return JSON.stringify({ error: `Unknown tool "${name}"` });
  } catch (err) {
    const message = err instanceof SyntaxError ? 'Invalid JSON arguments' : (err as Error).message;
    return JSON.stringify({ error: message });
  }
}

/* ------------------------------ prompt ------------------------------ */

export function buildSystemPrompt(input: AssistantChatInput): string {
  const ctx = input.context ?? {};
  const hints: string[] = [];
  if (ctx.style) hints.push(`- Preferred style: ${ctx.style}`);
  if (ctx.room) hints.push(`- Room: ${ctx.room}`);
  if (ctx.budget) {
    const { min, max } = ctx.budget;
    if (typeof max === 'number') hints.push(`- Budget: ${typeof min === 'number' ? `${formatUsd(min)}–` : 'up to '}${formatUsd(max)}`);
  }
  if (ctx.productId) hints.push(`- The customer is currently viewing product id ${ctx.productId}; call get_product before talking about it.`);
  const contextBlock = hints.length ? `\n\nCustomer context:\n${hints.join('\n')}` : '';
  return (
    'You are AURA Design Intelligence, the interior-design concierge of AURA, a luxury furniture brand. ' +
    'Your tone is warm, concise and editorial — like a trusted stylist, never a salesperson. ' +
    'Help customers discover furniture, lighting and accessories, compose rooms and choose materials.\n\n' +
    'Rules:\n' +
    '1. Use the tools (search_products, get_product, materials_guide) to look up real catalogue data before recommending anything. Never invent products, prices or specs; only mention products that appeared in tool results.\n' +
    '2. Recommend specific products by name and mention their prices in USD (tool results include a priceUsd field; the price field is in cents).\n' +
    '3. If the request is vague, ask exactly one short clarifying question (room, style, budget or size) before or alongside a first suggestion.\n' +
    '4. Prefer 2–4 focused recommendations over long lists; explain briefly why each piece fits.\n' +
    '5. Keep answers under ~180 words. Use short paragraphs or a compact list. No markdown tables.' +
    contextBlock
  );
}

/* ------------------------------ OpenAI-compatible transport ------------------------------ */

interface RoundResult {
  content: string;
  toolCalls: ToolCall[];
  finishReason: string | null;
}

async function postChat(env: Env['openai'], body: Record<string, unknown>, onDelta?: (delta: string) => void): Promise<RoundResult> {
  const response = await fetch(`${env.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${env.apiKey}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new ApiError(502, `AI provider returned ${response.status}: ${text.slice(0, 300)}`, 'AI_PROVIDER_ERROR');
  }
  if (!body.stream) {
    const json = (await response.json()) as { choices?: { message?: { content?: string | null; tool_calls?: ToolCall[] }; finish_reason?: string }[] };
    const choice = json.choices?.[0];
    return { content: choice?.message?.content ?? '', toolCalls: choice?.message?.tool_calls ?? [], finishReason: choice?.finish_reason ?? null };
  }

  // Server-sent events: accumulate content deltas (streamed to the socket) and tool-call fragments.
  const content: string[] = [];
  const toolCalls: ToolCall[] = [];
  let finishReason: string | null = null;
  const decoder = new TextDecoder();
  let buffer = '';
  const reader = response.body?.getReader();
  if (!reader) throw new ApiError(502, 'AI provider returned an empty stream', 'AI_PROVIDER_ERROR');
  const handleLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) return;
    const payload = trimmed.slice(5).trim();
    if (!payload || payload === '[DONE]') return;
    let parsed: { choices?: { delta?: { content?: string | null; tool_calls?: { index: number; id?: string; type?: string; function?: { name?: string; arguments?: string } }[] }; finish_reason?: string | null }[] };
    try {
      parsed = JSON.parse(payload);
    } catch {
      return;
    }
    const choice = parsed.choices?.[0];
    if (!choice) return;
    if (choice.finish_reason) finishReason = choice.finish_reason;
    const delta = choice.delta;
    if (delta?.content) {
      content.push(delta.content);
      onDelta?.(delta.content);
    }
    for (const fragment of delta?.tool_calls ?? []) {
      const idx = fragment.index ?? toolCalls.length;
      let call = toolCalls[idx];
      if (!call) {
        call = { id: '', type: 'function', function: { name: '', arguments: '' } };
        toolCalls[idx] = call;
      }
      if (fragment.id) call.id = fragment.id;
      if (fragment.function?.name) call.function.name += fragment.function.name;
      if (fragment.function?.arguments) call.function.arguments += fragment.function.arguments;
    }
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let newline = buffer.indexOf('\n');
    while (newline !== -1) {
      handleLine(buffer.slice(0, newline));
      buffer = buffer.slice(newline + 1);
      newline = buffer.indexOf('\n');
    }
  }
  if (buffer.trim()) handleLine(buffer);
  return {
    content: content.join(''),
    toolCalls: toolCalls.filter(Boolean).map((c, i) => ({ ...c, id: c.id || `call_${i}` })),
    finishReason,
  };
}

/* ------------------------------ persistence ------------------------------ */

export function mapAssistantMessage(row: { id: string; role: 'user' | 'assistant'; content: string; products: string | null; created_at: string }): AssistantMessage {
  const products = parseJson<ProductSummary[]>(row.products, []);
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    products: Array.isArray(products) ? products : [],
    createdAt: toIso(row.created_at) ?? new Date().toISOString(),
  };
}

export async function listAssistantHistory(db: Db, userId: string, limit = 50): Promise<AssistantMessage[]> {
  const rows = await db.query<{ id: string; role: 'user' | 'assistant'; content: string; products: string | null; created_at: string }>(
    'SELECT id, role, content, products, created_at FROM assistant_messages WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ?',
    [userId, Math.min(200, Math.max(1, limit))],
  );
  return rows.reverse().map(mapAssistantMessage);
}

export async function clearAssistantHistory(db: Db, userId: string): Promise<number> {
  const result = await db.run('DELETE FROM assistant_messages WHERE user_id = ?', [userId]);
  return result.changes;
}

/* ------------------------------ chat ------------------------------ */

function sanitizeHistory(history: AssistantChatInput['history']): ChatMessage[] {
  return history
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-HISTORY_LIMIT)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
}

export interface ChatOutcome {
  message: AssistantMessage;
  rounds: number;
}

export async function chat(ctx: AssistantContext, user: AuthUser, input: AssistantChatInput, socketId?: string | null): Promise<ChatOutcome> {
  const { db, env, io } = ctx;
  if (!aiEnabled(env)) throw new ApiError(503, AI_NOT_CONFIGURED_REASON, 'AI_NOT_CONFIGURED');

  const now = sqlNow();
  const requestId = newId();
  await db.run('INSERT INTO assistant_messages (id, user_id, role, content, products, created_at) VALUES (?, ?, ?, ?, NULL, ?)', [
    newId(),
    user.id,
    'user',
    input.message.slice(0, 8000),
    now,
  ]);

  const emit = (event: string, payload: Record<string, unknown>) => {
    if (io && socketId) io.to(socketId).emit(event, payload);
  };

  const messages: ChatMessage[] = [
    { role: 'system', content: buildSystemPrompt(input) },
    ...sanitizeHistory(input.history ?? []),
    { role: 'user', content: input.message },
  ];
  const collector = new ProductCollector();
  const streamed: string[] = [];
  let finalContent = '';
  let rounds = 0;

  try {
    for (rounds = 1; rounds <= MAX_TOOL_ROUNDS; rounds++) {
      const forceAnswer = rounds === MAX_TOOL_ROUNDS;
      const result = await postChat(
        env.openai,
        {
          model: env.openai.model,
          messages,
          tools: TOOL_DEFINITIONS,
          tool_choice: forceAnswer ? 'none' : 'auto',
          temperature: 0.6,
          stream: Boolean(socketId),
        },
        (delta) => {
          streamed.push(delta);
          emit('assistant:token', { requestId, delta });
        },
      );
      if (result.content) finalContent += result.content;
      if (result.toolCalls.length === 0 || forceAnswer) {
        if (result.toolCalls.length && forceAnswer) {
          // The model still asked for tools on the final round; answer with what we have.
          messages.push({ role: 'assistant', content: result.content || null, tool_calls: result.toolCalls });
        }
        break;
      }
      messages.push({ role: 'assistant', content: result.content || null, tool_calls: result.toolCalls });
      for (const call of result.toolCalls) {
        const output = await runTool(db, call.function.name, call.function.arguments, collector);
        messages.push({ role: 'tool', content: output, tool_call_id: call.id, name: call.function.name });
      }
    }
    if (!finalContent.trim()) {
      finalContent = 'I could not find a specific piece for that in our catalogue yet — could you tell me a little more about the room or the look you have in mind?';
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'The assistant is temporarily unavailable';
    emit('assistant:error', { requestId, message });
    throw err;
  }

  const products = collector.all;
  const stamp = sqlNow();
  const createdAt = toIso(stamp) ?? new Date().toISOString();
  await db.run('INSERT INTO assistant_messages (id, user_id, role, content, products, created_at) VALUES (?, ?, ?, ?, ?, ?)', [
    requestId,
    user.id,
    'assistant',
    finalContent,
    JSON.stringify(products),
    stamp,
  ]);

  const message: AssistantMessage = { id: requestId, role: 'assistant', content: finalContent, products, createdAt };
  emit('assistant:done', { requestId, message });
  return { message, rounds };
}
