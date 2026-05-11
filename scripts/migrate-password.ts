import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

async function migrateAdminPassword() {
  console.log("--- Migrando senha do Admin para Bcrypt (Compatibilidade Total) ---");
  
  try {
    const password = "CactosAdmin@2025!";
    const newHash = await hash(password, 12);
    
    const user = await prisma.user.update({
      where: { email: "admin@cactos.com.br" },
      data: { 
        passwordHash: newHash,
        mfaEnabled: false // Mantendo desativado para o teste final
      }
    });
    
    console.log("✅ Senha migrada com sucesso para:", user.email);
    console.log("Hash gerado (Bcrypt):", newHash);
    console.log("\nPor favor, tente o login novamente AGORA.");
  } catch (error: any) {
    console.error("❌ Erro na migração:", error.message);
  } finally {
    await prisma.$disconnect();
  }
}

migrateAdminPassword().catch(console.error);
