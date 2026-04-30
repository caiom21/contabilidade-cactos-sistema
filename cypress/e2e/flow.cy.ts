describe("Login Flow", () => {
  it("should load the login page", () => {
    cy.visit("/login");
    
    // Check brand title
    cy.contains("h1", "Cactos Contabilidade").should("be.visible");
    cy.contains("p", "Sistema de Gestão Documental").should("be.visible");
    
    // Check form elements
    cy.get("#login-email").should("be.visible");
    cy.get("#login-password").should("be.visible");
    cy.get("#login-totp").should("be.visible");
    cy.get("#login-submit-btn").should("be.visible");
  });

  it("should show validation errors for empty fields", () => {
    cy.visit("/login");
    
    // Click submit without filling anything
    cy.get("#login-submit-btn").click();
    
    // Check validation errors (from Zod)
    // Assuming Zod error messages appear
    cy.contains("p", "Email inválido").should("be.visible");
    cy.contains("p", "Senha obrigatória").should("be.visible");
  });
});
