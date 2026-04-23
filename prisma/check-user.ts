import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function check() {
  const admin = await prisma.user.findUnique({
    where: { email: "admin@cactos.com.br" },
    select: { id: true, email: true, passwordHash: true, mfaSecret: true, mfaEnabled: true }
  });
  
  if (!admin) {
    console.log("❌ Admin não encontrado!");
  } else {
    console.log("✅ Admin encontrado:");
    console.log(`ID: ${admin.id}`);
    console.log(`Email: ${admin.email}`);
    console.log(`Hash: ${admin.passwordHash}`);
    console.log(`MFA Habilitado: ${admin.mfaEnabled}`);
    console.log(`MFA Secret: ${admin.mfaSecret}`);
  }
}

check().then(() => prisma.$disconnect());
