import { PrismaClient, Prisma } from "@prisma/client";
import { constServer } from "@propsto/constants/server";
import { PrismaPg } from "@prisma/adapter-pg";

const prismaClientSingleton = () => {
  const adapter = new PrismaPg({ connectionString: constServer.DATABASE_URL });
  return new PrismaClient({ adapter });
};

declare const globalThis: {
  prismaGlobal: ReturnType<typeof prismaClientSingleton>;
} & typeof global;

const prisma = globalThis.prismaGlobal ?? prismaClientSingleton();

export { prisma as db, Prisma, PrismaClient };

if (constServer.PROPSTO_ENV !== "production") globalThis.prismaGlobal = prisma;
