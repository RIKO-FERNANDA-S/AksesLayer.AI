// src/lib/prisma.ts
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import householdRepository, {
  generateFamilyCode,
  derivePublicLogisticsLabel,
} from "../../lib/prisma";

const globalForPrisma = globalThis as unknown as {
  prismaV7?: PrismaClient;
};

function createPrismaV7Client(): PrismaClient {
  const connectionString =
    process.env.DATABASE_URL ||
    "postgresql://postgres:postgres@localhost:5432/kawal_ai?schema=public";
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter } as any);
}

export const prisma: PrismaClient =
  globalForPrisma.prismaV7 ?? createPrismaV7Client();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prismaV7 = prisma;
}

export { householdRepository, generateFamilyCode, derivePublicLogisticsLabel };
export default householdRepository;
