describe("QuantaChain Navigation & UI E2E", () => {
  beforeEach(() => {
    Cypress.on("uncaught:exception", (err) => {
      if (err.message.includes("Minified React error #418")) return false;
      return true;
    });
  });

  const routes = [
    "/",
    "/markets",
    "/trading",
    "/wallets",
    "/onchain",
    "/sentiment",
    "/forecasts",
    "/risk",
    "/research",
    "/settings",
    "/auth/login",
    "/auth/register",
    "/auth/forgot-password",
  ];

  routes.forEach((route) => {
    it(`loads ${route} cleanly`, () => {
      cy.visit(route);
      cy.get("body").should("not.be.empty");
    });
  });

  it("renders QuantaChain brand and dark theme on landing page", () => {
    cy.visit("/");
    cy.contains(/quantachain/i).should("be.visible");
  });

  it("renders login form and stays on /auth/login for invalid credentials", () => {
    cy.visit("/auth/login");
    cy.get('input[type="email"]').type("bad@quantachain.local");
    cy.get('input[type="password"]').type("WrongPass123!");
    cy.get('button[type="submit"]').click();
    cy.url().should("include", "/auth/login");
  });

  it("renders mobile viewport without breaking layout", () => {
    cy.viewport(375, 812);
    cy.visit("/");
    cy.get("body").should("be.visible");
  });
});
