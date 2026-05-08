import { DemandService } from "./DemandService";
import { DemandStatus } from "@prisma/client";

async function test() {
  console.log("Testing DemandService...");
  
  // This is a manual check script, usually would be a Jest test
  try {
    const demands = await DemandService.listDemands({});
    console.log(`Successfully listed ${demands.length} demands.`);
    
    // Test updateAtrasadas
    const updatedCount = await DemandService.updateAtrasadas();
    console.log(`Updated ${updatedCount.count} late demands.`);
    
  } catch (error) {
    console.error("Test failed:", error);
  }
}

// Only run if this file is executed directly
if (require.main === module) {
  test();
}
