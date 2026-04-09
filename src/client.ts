import { FastKvClient } from "fastkv-client";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const addr = process.argv[2] || "127.0.0.1:8080";

  console.log(`Attempting connection to ${addr}...`);
  const client = await FastKvClient.connect(addr);
  console.log("Successfully connected!");

  console.log("--- BASIC SET/GET ---");
  console.log("SET name Amit =>", await client.set("name", "Amit"));
  console.log("GET name =>", await client.get("name"));

  console.log("\n--- EXISTS ---");
  console.log("EXISTS name =>", await client.exists("name"));

  console.log("\n--- DELETE ---");
  console.log("DEL name =>", await client.del("name"));
  console.log("GET name =>", await client.get("name"));

  console.log("\n--- SET WITH EXPIRY ---");
  console.log("SET temp 123 --expiry 3 =>", await client.setWithExpiry("temp", "123", 3));
  console.log("GET temp (immediate) =>", await client.get("temp"));

  console.log("Waiting 4 seconds...");
  await sleep(4000);

  console.log("GET temp (after expiry) =>", await client.get("temp"));

  console.log("\n--- MULTIPLE KEYS ---");
  await client.set("a", "1");
  await client.set("b", "2");
  await client.set("c", "3");

  console.log("GET a =>", await client.get("a"));
  console.log("GET b =>", await client.get("b"));
  console.log("GET c =>", await client.get("c"));

  console.log("\n--- PERSISTENCE (SAVE/LOAD) ---");

  console.log("Saving to file...");
  console.log("SAVE data.bin =>", await client.save("data.bin"));

  console.log("Deleting keys...");
  await client.del("a");
  await client.del("b");
  await client.del("c");

  console.log("GET a =>", await client.get("a"));

  console.log("Loading from file...");
  console.log("LOAD data.bin =>", await client.load("data.bin"));

  console.log("GET a =>", await client.get("a"));
  console.log("GET b =>", await client.get("b"));
  console.log("GET c =>", await client.get("c"));

  console.log("\n--- FINAL CHECK ---");
  console.log("EXISTS a =>", await client.exists("a"));
  console.log("EXISTS unknown =>", await client.exists("unknown"));

  console.log("\nAll operations tested successfully!");

  client.disconnect();
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
