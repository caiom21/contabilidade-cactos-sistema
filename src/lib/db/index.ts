import { PrismaClient } from "@prisma/client";

// Fix for BigInt serialization: https://github.com/GoogleChromeLabs/jsbi/issues/30#issuecomment-521460510
(BigInt.prototype as unknown as { toJSON(): string }).toJSON = function (this: bigint) {
  return this.toString();
};

const prismaClientSingleton = () => {
  // Fix for Serverless/Netlify IPv4 + Connection pooling issues on Supabase
  let dbUrl = process.env.DATABASE_URL || "";
  
  // Transform direct connection (5432) into pooler connection (6543) for Serverless environments
  if (dbUrl.includes(".supabase.co") && dbUrl.includes(":5432")) {
    dbUrl = dbUrl.replace(":5432", ":6543");
  }
  
  // Ensure pgbouncer is set for Supabase Pooler
  if (dbUrl.includes(":6543") && !dbUrl.includes("pgbouncer=true")) {
    dbUrl += (dbUrl.includes("?") ? "&" : "?") + "pgbouncer=true";
  }

  return new PrismaClient({
    datasourceUrl: dbUrl,
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });
};

type PrismaClientSingleton = ReturnType<typeof prismaClientSingleton>;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClientSingleton | undefined;
};

export const prisma = globalForPrisma.prisma ?? prismaClientSingleton();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
