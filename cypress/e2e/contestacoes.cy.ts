describe("Contestações Flow", () => {
  beforeEach(() => {
    // Mock Session
    cy.intercept("GET", "/api/auth/session", {
      statusCode: 200,
      body: {
        user: {
          id: "test-user-id",
          name: "Test User",
          email: "test@example.com",
          role: "ADMIN"
        },
        expires: new Date(Date.now() + 3600 * 1000).toISOString()
      }
    }).as("getSession");

    // Intercept API calls to avoid depending on real DB state
    cy.intercept("GET", "/api/contestation", {
      statusCode: 200,
      body: [
        {
          id: "test-draft-id",
          clientId: "test-client-id",
          documentId: "test-doc-id",
          icmsDestacado: "10000",
          icmsCorreto: "8000",
          divergencia: "2000",
          status: "draft",
          createdAt: new Date().toISOString(),
          document: {
            fileName: "NF-TESTE.pdf",
            nfeAccessKey: "35230512345678901234550010000000011234567890",
            client: {
              nomeRazaoSocial: "Empresa de Teste Ltda"
            }
          }
        }
      ]
    }).as("getContestations");

    cy.intercept("POST", "/api/contestation/batch-pdf", {
      statusCode: 200,
      body: new ArrayBuffer(8),
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="contestacao-lote.pdf"'
      }
    }).as("generatePdf");

    // Login (mocked or bypass if possible, but here we assume we are already auth or session is persistent)
    // For this test, we'll just visit the page
    cy.visit("/contestacoes");
  });

  it("deve exibir a lista de contestações", () => {
    cy.wait("@getContestations");
    
    cy.contains("h1", "Contestações").should("be.visible");
    cy.contains("Empresa de Teste Ltda").should("be.visible");
    cy.contains("NF-TESTE.pdf").should("be.visible");
    cy.contains("R$ 20,00").should("be.visible");
  });

  it("deve permitir gerar o PDF em lote", () => {
    cy.wait("@getContestations");
    
    const downloadBtn = cy.contains("button", "Gerar PDF em Lote");
    downloadBtn.should("be.visible").and("not.be.disabled");
    
    downloadBtn.click();
    
    // Check if the button shows loading state (if implemented)
    // cy.get('svg.animate-spin').should('be.visible');
    
    cy.wait("@generatePdf");
    
    // In Cypress, verifying downloads can be tricky without additional plugins,
    // but we've verified the API call was made.
  });
});
