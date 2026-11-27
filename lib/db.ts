import { PrismaClient } from "@prisma/client";

const shared = globalThis as typeof globalThis & { streamtubePrisma?: PrismaClient };
export const db = shared.streamtubePrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") shared.streamtubePrisma = db;
