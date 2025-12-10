require("dotenv").config();
const { MongoClient } = require("mongodb");
const fs = require("fs");

const BATCH_SIZE = 500;
const DELAY_MS = 100;  // Safe delay for free-tier Atlas

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function upload() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    console.error("❌ Missing MONGODB_URI in .env");
    process.exit(1);
  }

  const client = new MongoClient(uri);

  try {
    console.log("📥 Loading data.json...");
    const data = JSON.parse(fs.readFileSync("data.json", "utf8"));
    const total = data.length;

    console.log(`📦 Total documents: ${total}`);

    await client.connect();
    const db = client.db("CarMechanics");
    const collection = db.collection("CarMechanicsCollectionAll");

    await collection.createIndex({ id: 1 }, { unique: true });
    console.log("🔐 Unique index on 'id' ensured.\n");

    let uploaded = 0;

    for (let i = 0; i < total; i += BATCH_SIZE) {
      const batch = data.slice(i, i + BATCH_SIZE);

      try {
        await collection.insertMany(batch, { ordered: false });
      } catch (err) {
        if (err.code !== 11000) {
          console.error("❌ Unexpected error:", err);
        }
      }

      uploaded += batch.length;

      const pct = ((uploaded / total) * 100).toFixed(2);
      process.stdout.write(`\r🚀 Uploading: ${uploaded}/${total} (${pct}%)`);

      // Prevent Atlas free-tier throttling
      await wait(DELAY_MS);
    }

    console.log("\n\n✅ Upload complete! No duplicates inserted.");
  } catch (err) {
    console.error("❌ Error:", err);
  } finally {
    await client.close();
  }
}

upload();
