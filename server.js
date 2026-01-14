// server.js
import express from "express";
import fs from "fs";
import { scrapeLinkedInProfile } from "./scraper/linkedin.js";

const PORT = process.env.PORT || 8080;
const statePath = "./linkedin-state.json";

// =========================================================
// Session vorbereiten (Cloud Run kompatibel)
// =========================================================
if (process.env.LINKEDIN_STATE) {
  fs.writeFileSync(statePath, process.env.LINKEDIN_STATE);
  console.log("✅ LinkedIn Session geladen");
} else {
  console.warn("⚠️ Keine LinkedIn Session gefunden");
}

// =========================================================
// App
// =========================================================
const app = express();
app.use(express.json());

// =========================================================
// Endpoint
// =========================================================
app.post("/scrape/linkedin", async (req, res) => {
  try {
    const { url } = req.body;

    if (
      !url ||
      typeof url !== "string" ||
      !url.startsWith("https://www.linkedin.com/")
    ) {
      return res.status(400).json({
        error: "Invalid LinkedIn profile URL"
      });
    }

    console.log("🔗 Scrape:", url);

    const data = await scrapeLinkedInProfile(url, {
      sessionPath: statePath,
      closeBrowser: true
    });

    if (data.error) {
      return res.status(500).json(data);
    }

    res.json({
      status: "success",
      data
    });

  } catch (err) {
    console.error("❌ Server Error:", err);
    res.status(500).json({
      error: "Internal server error"
    });
  }
});

// =========================================================
// Start
// =========================================================
app.listen(PORT, () => {
  console.log(`✅ Playwright API läuft auf Port ${PORT}`);
});
