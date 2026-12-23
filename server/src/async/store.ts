/**
 * Almacenamiento de partidas por correspondencia.
 *
 * Cada partida es UNA fila: un JSON con asientos, ajustes y estado completo, y
 * un número de versión. Escribir exige la versión leída (control optimista):
 * si otro pedido guardó antes, la escritura falla y el servicio reintenta
 * sobre el estado nuevo. Así dos jugadas simultáneas nunca se pisan.
 */

import type { Account, AsyncGameRecord } from './record';

export interface StoredGame {
    record: AsyncGameRecord;
    version: number;
}

export interface GameStore {
    get(id: string): Promise<StoredGame | null>;
    insert(record: AsyncGameRecord): Promise<void>;
    /** Guarda si la versión sigue siendo `expectedVersion`. Devuelve false si alguien escribió antes. */
    update(record: AsyncGameRecord, expectedVersion: number): Promise<boolean>;
    /** Partidas donde la cuenta tiene asiento, de la más nueva a la más vieja. */
    gamesOf(accountId: string): Promise<AsyncGameRecord[]>;

    // Cuentas (alias + PIN), con el mismo control de versión que las partidas.
    getAccount(key: string): Promise<{ account: Account; version: number } | null>;
    /** false si el alias ya existe. */
    insertAccount(account: Account): Promise<boolean>;
    updateAccount(account: Account, expectedVersion: number): Promise<boolean>;
}

// ---------------------------------------------------------------- memoria (desarrollo)

export class MemoryStore implements GameStore {
    private rows = new Map<string, { json: string; version: number }>();

    async get(id: string) {
        const row = this.rows.get(id);
        return row ? { record: JSON.parse(row.json) as AsyncGameRecord, version: row.version } : null;
    }
    async insert(record: AsyncGameRecord) {
        if (this.rows.has(record.id)) throw new Error('La partida ya existe.');
        this.rows.set(record.id, { json: JSON.stringify(record), version: 1 });
    }
    async update(record: AsyncGameRecord, expectedVersion: number) {
        const row = this.rows.get(record.id);
        if (!row || row.version !== expectedVersion) return false;
        this.rows.set(record.id, { json: JSON.stringify(record), version: expectedVersion + 1 });
        return true;
    }
    async gamesOf(accountId: string) {
        return [...this.rows.values()].map(r => JSON.parse(r.json) as AsyncGameRecord)
            .filter(r => r.seats.some(s => s.accountId === accountId))
            .sort((a, b) => b.createdAt - a.createdAt);
    }

    private accounts = new Map<string, { json: string; version: number }>();
    async getAccount(key: string) {
        const row = this.accounts.get(key);
        return row ? { account: JSON.parse(row.json) as Account, version: row.version } : null;
    }
    async insertAccount(account: Account) {
        if (this.accounts.has(account.key)) return false;
        this.accounts.set(account.key, { json: JSON.stringify(account), version: 1 });
        return true;
    }
    async updateAccount(account: Account, expectedVersion: number) {
        const row = this.accounts.get(account.key);
        if (!row || row.version !== expectedVersion) return false;
        this.accounts.set(account.key, { json: JSON.stringify(account), version: expectedVersion + 1 });
        return true;
    }
}

// ---------------------------------------------------------------- Postgres (producción)

/** Lo mínimo que se necesita de un cliente Postgres (pg.Pool, PGlite, Neon, Supabase). */
export interface Queryable {
    query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>;
}

const SCHEMA = `
create table if not exists atomo_games (
    id text primary key,
    version integer not null,
    phase text not null,
    data jsonb not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
)`;

const ACCOUNTS_SCHEMA = `
create table if not exists atomo_accounts (
    key text primary key,
    version integer not null,
    data jsonb not null,
    created_at timestamptz not null default now()
)`;

export class PostgresStore implements GameStore {
    private ready: Promise<void> | null = null;
    constructor(private db: Queryable) {}

    private init() {
        this.ready ??= this.db.query(SCHEMA).then(() => this.db.query(ACCOUNTS_SCHEMA)).then(() => undefined);
        return this.ready;
    }

    async get(id: string) {
        await this.init();
        const { rows } = await this.db.query('select data, version from atomo_games where id = $1', [id]);
        if (!rows[0]) return null;
        const data = typeof rows[0].data === 'string' ? JSON.parse(rows[0].data) : rows[0].data;
        return { record: data as AsyncGameRecord, version: Number(rows[0].version) };
    }

    async insert(record: AsyncGameRecord) {
        await this.init();
        await this.db.query('insert into atomo_games (id, version, phase, data) values ($1, 1, $2, $3)', [record.id, record.phase, JSON.stringify(record)]);
    }

    async update(record: AsyncGameRecord, expectedVersion: number) {
        await this.init();
        const { rows } = await this.db.query(
            'update atomo_games set data = $1, phase = $2, version = version + 1, updated_at = now() where id = $3 and version = $4 returning version',
            [JSON.stringify(record), record.phase, record.id, expectedVersion],
        );
        return rows.length === 1;
    }

    async gamesOf(accountId: string) {
        await this.init();
        const { rows } = await this.db.query(
            `select data from atomo_games where data->'seats' @> $1::jsonb order by created_at desc limit 50`,
            [JSON.stringify([{ accountId }])],
        );
        return rows.map(r => (typeof r.data === 'string' ? JSON.parse(r.data) : r.data) as AsyncGameRecord);
    }

    async getAccount(key: string) {
        await this.init();
        const { rows } = await this.db.query('select data, version from atomo_accounts where key = $1', [key]);
        if (!rows[0]) return null;
        const data = typeof rows[0].data === 'string' ? JSON.parse(rows[0].data) : rows[0].data;
        return { account: data as Account, version: Number(rows[0].version) };
    }

    async insertAccount(account: Account) {
        await this.init();
        const { rows } = await this.db.query(
            'insert into atomo_accounts (key, version, data) values ($1, 1, $2) on conflict (key) do nothing returning key',
            [account.key, JSON.stringify(account)],
        );
        return rows.length === 1;
    }

    async updateAccount(account: Account, expectedVersion: number) {
        await this.init();
        const { rows } = await this.db.query(
            'update atomo_accounts set data = $1, version = version + 1 where key = $2 and version = $3 returning version',
            [JSON.stringify(account), account.key, expectedVersion],
        );
        return rows.length === 1;
    }
}
