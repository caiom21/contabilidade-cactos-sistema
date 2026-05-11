import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function checkAdminData() {
  console.log("--- Verificando Integridade do Admin ---");
  
  try {
    const user = await prisma.user.findUnique({
      where: { email: "admin@cactos.com.br" },
      select: { 
        email: true, 
        mfaEnabled: true, 
        mfaSecret: true,
        passwordHash: true
      }
    });
    
    if (!user) {
      console.error("❌ Usuário admin@cactos.com.br não encontrado!");
      return;
    }

    console.log("Usuário:", user.email);
    console.log("MFA Ativo:", user.mfaEnabled);
    console.log("Segredo MFA no DB:", user.mfaSecret);
    console.log("Tipo de Hash de Senha:", user.passwordHash.startsWith("$2b$") ? "Bcrypt (OK)" : "Outro");
    console.log("Horário do Sistema (UTC):", new Date().toISOString());
    
  } catch (error: any) {
    console.error("❌ Erro na verificação:", error.message);
  } finally {
    await prisma.$disconnect();
  }
}

checkAdminData().catch(console.error);
