import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

async function reset() {
  // Hash Bcrypt para "CactosAdmin@2025!"
  const newHash = await hash("CactosAdmin@2025!", 12);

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
