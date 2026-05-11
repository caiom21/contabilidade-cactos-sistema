import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function main() {
  const admin = await prisma.user.findUnique({
    where: { email: "admin@cactos.com.br" },
    select: { passwordHash: true }
  });
  console.log("Admin Hash:", admin?.passwordHash);
}

main().finally(() => prisma.$disconnect());
