import { PrismaClient } from "@prisma/client";
import * as argon2 from "argon2";

const prisma = new PrismaClient();

const ARGON_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536, // 64 MB
  timeCost: 3,
  parallelism: 4,
};

async function reset() {
  // Hash Argon2id para "CactosAdmin@2025!"
  const newHash = await argon2.hash("CactosAdmin@2025!", ARGON_OPTIONS);

  await prisma.user.update({

    where: { email: "admin@cactos.com.br" },
    data: { 
      passwordHash: newHash,
      mfaEnabled: true,
      mfaSecret: "JBSWY3DPEHPK3PXP" // Segredo oficial da doc
    }
  });

  console.log("✅ Admin sincronizado com SDD v6.0:");
  console.log("   Senha: CactosAdmin@2025!");
  console.log("   MFA: ATIVADO (Secret: JBSWY3DPEHPK3PXP)");
}

reset().then(() => prisma.$disconnect());
