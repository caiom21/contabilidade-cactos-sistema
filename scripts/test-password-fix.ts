import { verifyPassword, hashPassword } from "../src/lib/auth/password";

async function test() {
  console.log("--- Testando Sistema de Senhas (Estabilização) ---");

  // 1. Testar hash legado (Argon2)
  // Este é um hash argon2 válido para a senha "CactosAdmin@2025!"
  const legacyHash = "$argon2id$v=19$m=65536,t=3,p=4$7+I/MDiW58K2RImDMp4Sog$hns9xnFS2CddXrCZDLBtdOC8pLb7W/LOb7ACdixaSUA";
  const password = "CactosAdmin@2025!";

  console.log("\n1. Verificando Hash Legado (Argon2)...");
  const resultLegacy = await verifyPassword(legacyHash, password);
  console.log("Resultado:", resultLegacy.valid ? "✅ SUCESSO" : "❌ FALHA");
  console.log("Precisa de Re-hash:", resultLegacy.needsRehash ? "✅ SIM (Esperado)" : "❌ NÃO");

  // 2. Testar novo hash (Bcrypt)
  console.log("\n2. Gerando Novo Hash (Bcrypt)...");
  const newHash = await hashPassword(password);
  console.log("Novo Hash:", newHash);
  console.log("É Bcrypt ($2a$ ou $2b$)?", newHash.startsWith("$2") ? "✅ SIM" : "❌ NÃO");

  console.log("\n3. Verificando Novo Hash...");
  const resultNew = await verifyPassword(newHash, password);
  console.log("Resultado:", resultNew.valid ? "✅ SUCESSO" : "❌ FALHA");
  console.log("Precisa de Re-hash:", resultNew.needsRehash ? "❌ SIM" : "✅ NÃO (Esperado)");

  if (resultLegacy.valid && resultNew.valid && newHash.startsWith("$2")) {
    console.log("\n🎉 TODOS OS TESTES PASSARAM!");
  } else {
    console.log("\n⚠️ ALGUNS TESTES FALHARAM.");
    process.exit(1);
  }
}

test().catch(console.error);
