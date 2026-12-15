import { PrismaClient } from '@prisma/client';

let client: PrismaClient | undefined;

/** Lazily-created singleton so importing modules never requires a DB connection. */
export function getPrisma(): PrismaClient {
  client ??= new PrismaClient();
  return client;
}
