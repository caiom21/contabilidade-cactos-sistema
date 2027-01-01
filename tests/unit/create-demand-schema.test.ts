import { createDemandSchema } from "@/lib/validations/demand";

const validDemand = {
  description: "Preparar demonstrativo contábil",
  deadline: "2027-01-02T20:00:00.000Z",
  clientId: "11111111-1111-4111-8111-111111111111",
  sectorId: "22222222-2222-4222-8222-222222222222",
  responsibleIds: ["33333333-3333-4333-8333-333333333333"],
};

describe("createDemandSchema", () => {
  it("preserves the selected delivery time as a Date", () => {
    const result = createDemandSchema.safeParse(validDemand);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.deadline.toISOString()).toBe(validDemand.deadline);
    }
  });

  it("requires a user or a complete broadcast destination", () => {
    expect(
      createDemandSchema.safeParse({
        ...validDemand,
        responsibleIds: [],
      }).success
    ).toBe(false);

    expect(
      createDemandSchema.safeParse({
        ...validDemand,
        responsibleIds: [],
        broadcastType: "SECTOR",
        targetId: "44444444-4444-4444-8444-444444444444",
      }).success
    ).toBe(true);
  });

  it("rejects an invalid delivery date", () => {
    expect(
      createDemandSchema.safeParse({
        ...validDemand,
        deadline: "not-a-date",
      }).success
    ).toBe(false);
  });
});
