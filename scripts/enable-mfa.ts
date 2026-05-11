import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function reenableMFA() {
  console.log("--- Reativando MFA para admin@cactos.com.br ---");
  
  try {
    const user = await prisma.user.update({
      where: { email: "admin@cactos.com.br" },
      data: { mfaEnabled: true }
    });
    
    console.log("✅ MFA reativado para:", user.email);
    console.log("Agora o código de 6 dígitos será exigido novamente.");
  } catch (error: any) {
    console.error("❌ Erro ao reativar MFA:", error.message);
  } finally {
    await prisma.$disconnect();
  }
}

reenableMFA().catch(console.error);
