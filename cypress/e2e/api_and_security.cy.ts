describe("QuantaChain API & Security E2E", () => {
  const publicEndpoints = [
    "/api/v1/health/live",
    "/api/v1/health/ready",
    "/api/v1/market/overview",
    "/api/v1/market/assets",
    "/api/v1/market/news",
  ];

  publicEndpoints.forEach((ep) => {
    it(`GET ${ep} returns 200`, () => {
      cy.request(ep).its("status").should("eq", 200);
    });
  });

  const protectedEndpoints = [
    "/api/v1/auth/me",
    "/api/v1/admin/overview",
    "/api/v1/admin/tests/catalog",
    "/api/v1/trading/orders",
    "/api/v1/wallets",
    "/api/v1/wallets/networks",
    "/api/v1/notifications",
  ];

  protectedEndpoints.forEach((ep) => {
    it(`GET ${ep} rejects unauthenticated request`, () => {
      cy.request({ url: ep, failOnStatusCode: false })
        .its("status")
        .should("be.oneOf", [401, 403]);
    });
  });

  it("POST /api/v1/auth/login returns 401 envelope on bad credentials", () => {
    cy.request({
      method: "POST",
      url: "/api/v1/auth/login",
      body: { email: "nobody@example.com", password: "WrongPassword1!" },
      failOnStatusCode: false,
    }).then((res) => {
      expect(res.status).to.eq(401);
      expect(res.body).to.have.property("error");
    });
  });

  it("GET /api/v1/health/live returns status alive", () => {
    cy.request("/api/v1/health/live").then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body.status).to.eq("alive");
    });
  });
});
