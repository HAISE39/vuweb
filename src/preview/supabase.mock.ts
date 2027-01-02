// Mock Supabase khusus preview desain (dev-only, dipetakan lewat vite.preview.config.ts).
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as fixtures from './data';

// Salinan konstanta dari src/lib/supabase.ts supaya preview tidak memuat client asli.
export const SITE_URL = 'https://web.vellixao.my.id';
export function authRedirectUrl(path = '/app') {
  const isLocal = /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname);
  const origin = isLocal ? window.location.origin : SITE_URL;
  return `${origin}${path}`;
}
export const ADMIN_EMAIL = 'aurcusojapan@gmail.com';
export const MAX_ROOMS = 5;
export const PANEL_BASE_URLS = {
  panel1: 'https://stream.vellixao.my.id',
  panel2: 'https://lleaah.vellixao.my.id',
} as const;
export const PANEL_LABELS = {
  panel1: 'Panel 1 (stream.vellixao.my.id)',
  panel2: 'Panel 2 (lleaah.vellixao.my.id)',
} as const;
export function buildStreamUrl(imvuRoomId: string, panel: 'panel1' | 'panel2' = 'panel1') {
  return `${PANEL_BASE_URLS[panel]}/${imvuRoomId.trim()}.mp3`;
}
export const CUSTOM_LINK_DOMAIN = 'vellixao.my.id';
export const CUSTOM_NAME_RE = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;
export const CUSTOM_NAME_RESERVED = ['stream', 'www', 'web', 'api', 'admin', 'mail'];
export function buildCustomLinkUrl(name: string, imvuRoomId?: string | null) {
  const path = imvuRoomId ? `/${imvuRoomId.trim()}.mp3` : '/stream';
  return `https://${name}.${CUSTOM_LINK_DOMAIN}${path}`;
}

type Row = Record<string, any>;
type Filter = (row: Row) => boolean;

const db: Record<string, Row[]> = {
  buyers: [{ ...fixtures.buyerRow }],
  bot_rooms: fixtures.rooms.map((r) => ({ ...r })),
  playlists: fixtures.playlists.map((p) => ({ ...p })),
  playlist_tracks: fixtures.tracks.map((t) => ({ ...t })),
  activity_log: fixtures.activity.map((a) => ({ ...a })),
  custom_links: fixtures.customLinks.map((l) => ({ ...l })),
};

let seq = 100;
const nextId = (prefix: string) => `${prefix}-mock-${++seq}`;

class MockBuilder {
  private table: string;
  private op: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private payload: Row | Row[] | null = null;
  private filters: Filter[] = [];
  private orderBy: { col: string; asc: boolean } | null = null;
  private limitN: number | null = null;
  private singleMode: 'none' | 'single' | 'maybe' = 'none';

  constructor(table: string) {
    this.table = table;
  }

  select(cols?: string) {
    void cols;
    return this;
  }
  insert(payload: Row | Row[]) {
    this.op = 'insert';
    this.payload = payload;
    return this;
  }
  update(payload: Row) {
    this.op = 'update';
    this.payload = payload;
    return this;
  }
  delete() {
    this.op = 'delete';
    return this;
  }
  eq(col: string, val: unknown) {
    this.filters.push((r) => r[col] === val);
    return this;
  }
  neq(col: string, val: unknown) {
    this.filters.push((r) => r[col] !== val);
    return this;
  }
  in(col: string, vals: unknown[]) {
    this.filters.push((r) => vals.includes(r[col]));
    return this;
  }
  order(col: string, opts?: { ascending?: boolean }) {
    this.orderBy = { col, asc: opts?.ascending !== false };
    return this;
  }
  limit(n: number) {
    this.limitN = n;
    return this;
  }
  single() {
    this.singleMode = 'single';
    return this;
  }
  maybeSingle() {
    this.singleMode = 'maybe';
    return this;
  }
  then<T1 = unknown, T2 = never>(
    onfulfilled?: ((value: { data: unknown; error: null }) => T1 | PromiseLike<T1>) | null,
    onrejected?: ((reason: unknown) => T2 | PromiseLike<T2>) | null
  ) {
    return Promise.resolve(this.run()).then(onfulfilled, onrejected);
  }

  private rows(): Row[] {
    if (!db[this.table]) db[this.table] = [];
    return db[this.table];
  }

  private pick(data: unknown) {
    if (this.singleMode === 'single') {
      const arr = Array.isArray(data) ? data : [data];
      return { data: arr[0] ?? null, error: null };
    }
    if (this.singleMode === 'maybe') {
      const arr = Array.isArray(data) ? data : [data];
      return { data: arr[0] ?? null, error: null };
    }
    return { data, error: null };
  }

  private run(): { data: unknown; error: null } {
    const rows = this.rows();

    if (this.op === 'insert') {
      const items = Array.isArray(this.payload) ? this.payload : [this.payload as Row];
      const inserted = items.map((item) => ({
        id: item.id ?? nextId(this.table),
        created_at: item.created_at ?? new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ...item,
      }));
      rows.push(...inserted);
      return this.pick(inserted);
    }

    if (this.op === 'update') {
      const targets = rows.filter((r) => this.filters.every((f) => f(r)));
      for (const t of targets) Object.assign(t, this.payload as Row, { updated_at: new Date().toISOString() });
      return this.pick(null);
    }

    if (this.op === 'delete') {
      const kept = rows.filter((r) => !this.filters.every((f) => f(r)));
      db[this.table] = kept;
      return this.pick(null);
    }

    let result = rows.filter((r) => this.filters.every((f) => f(r)));
    if (this.orderBy) {
      const { col, asc } = this.orderBy;
      result = [...result].sort((a, b) => {
        const av = a[col];
        const bv = b[col];
        const cmp = typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av ?? '').localeCompare(String(bv ?? ''));
        return asc ? cmp : -cmp;
      });
    }
    if (this.limitN !== null) result = result.slice(0, this.limitN);
    const copy = result.map((r) => ({ ...r }));
    return this.pick(copy);
  }
}

const ok = (data: unknown = null) => Promise.resolve({ data, error: null });

export const supabase = {
  from(table: string) {
    return new MockBuilder(table);
  },
  rpc(fn: string, args?: Record<string, any>) {
    if (fn === 'admin_list_buyers') return ok(fixtures.adminBuyers.map((b) => ({ ...b })));
    if (fn === 'admin_all_activity') return ok(fixtures.adminActivity.map((a) => ({ ...a })).slice(0, args?.p_limit ?? 80));
    if (fn === 'admin_list_slots') return ok(fixtures.adminSlots.map((s) => ({ ...s })));
    if (fn === 'admin_update_buyer_plan') {
      const row = fixtures.adminBuyers.find((b) => b.id === args?.p_buyer_id);
      if (row) {
        row.plan = args?.p_plan;
        row.expired_at = args?.p_expired_at;
      }
      return ok();
    }
    if (fn === 'admin_update_buyer_status') {
      const row = fixtures.adminBuyers.find((b) => b.id === args?.p_buyer_id);
      if (row) {
        if (args?.p_status) row.status = args.p_status;
        if ('p_reason' in (args ?? {})) row.rejected_reason = args?.p_reason ?? null;
        if (args?.p_panel) {
          row.panel = args.p_panel;
          const list = db.custom_links.filter((l) => l.buyer_id === row.id);
          for (const l of list) l.panel = args.p_panel;
        }
      }
      return ok();
    }
    if (fn === 'admin_delete_buyer') {
      const idx = fixtures.adminBuyers.findIndex((b) => b.id === args?.p_buyer_id);
      if (idx >= 0) fixtures.adminBuyers.splice(idx, 1);
      return ok();
    }
    if (fn === 'admin_update_custom_link') {
      const link = fixtures.adminLinks[args?.p_buyer_id];
      if (link) link.name = args?.p_name;
      const main = db.custom_links.find((l) => l.buyer_id === args?.p_buyer_id);
      if (main) main.name = args?.p_name;
      return ok();
    }
    return ok();
  },
  auth: {
    getSession: async () => {
      const user = { id: fixtures.buyerId, email: fixtures.buyerRow.email, user_metadata: { full_name: 'HAISE39' } };
      return { data: { session: { access_token: 'preview', user } }, error: null };
    },
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    signOut: async () => ({ error: null }),
    signInWithOAuth: async () => ({ data: {}, error: null }),
  },
};

export default supabase;
