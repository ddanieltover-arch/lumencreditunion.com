import { getPrisma, type SqlClient } from '../db/prisma';
import type { TransferRecord } from './transfers.service';

let schemaReady: Promise<void> | null = null;

async function ensureSchema(prisma: SqlClient): Promise<void> {
  if (!schemaReady) {
    schemaReady = prisma
      .$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS external_transfer_store (
          id TEXT PRIMARY KEY,
          member_id TEXT NOT NULL,
          status TEXT NOT NULL,
          transfer_json JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `)
      .then(() =>
        prisma.$executeRawUnsafe(`
          CREATE INDEX IF NOT EXISTS external_transfer_store_status_idx
          ON external_transfer_store (status)
        `),
      )
      .then(() => undefined)
      .catch((err: unknown) => {
        schemaReady = null;
        console.error('[ExternalTransferPersistence] Failed to ensure schema:', err);
        throw err;
      });
  }
  await schemaReady;
}

export async function loadPersistedExternalTransfers(): Promise<TransferRecord[]> {
  const prisma = getPrisma();
  if (!prisma) return [];
  try {
    await ensureSchema(prisma);
    const rows = (await prisma.$queryRawUnsafe(
      `SELECT transfer_json FROM external_transfer_store`,
    )) as Array<{ transfer_json: TransferRecord | string }>;
    return rows
      .map((row) => {
        const payload = row.transfer_json;
        return typeof payload === 'string' ? (JSON.parse(payload) as TransferRecord) : payload;
      })
      .filter(Boolean);
  } catch (err) {
    console.error('[ExternalTransferPersistence] load failed:', err);
    return [];
  }
}

export async function persistExternalTransfer(record: TransferRecord): Promise<void> {
  const prisma = getPrisma();
  if (!prisma) return;
  try {
    await ensureSchema(prisma);
    const json = JSON.stringify(record);
    await prisma.$executeRawUnsafe(
      `
      INSERT INTO external_transfer_store (id, member_id, status, transfer_json, updated_at)
      VALUES ($1, $2, $3, $4::jsonb, NOW())
      ON CONFLICT (id) DO UPDATE SET
        member_id = EXCLUDED.member_id,
        status = EXCLUDED.status,
        transfer_json = EXCLUDED.transfer_json,
        updated_at = NOW()
      `,
      record.id,
      record.senderMemberId,
      record.status,
      json,
    );
  } catch (err) {
    console.error('[ExternalTransferPersistence] save failed:', err);
  }
}
