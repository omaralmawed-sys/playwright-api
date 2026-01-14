// server.js
import express from "express";
import { chromium } from "playwright";
import fs from "fs";
const PORT = process.env.PORT || 3000;
// =========================================================
// 1. APP INITIALISIEREN (DAS FEHLTE BEI DIR)
// =========================================================
const app = express();
app.use(express.json());

// =========================================================
// 2. LINKEDIN SCRAPE ENDPOINT
// =========================================================
app.post("/scrape/linkedin", async (req, res) => {
    try {
        const url = req.body?.url;

        if (!url) {
            return res.status(400).json({
                error: "Missing 'url' in request body"
            });
        }

        console.log("🔗 Scrape request für:", url);

        // =====================================================
        // 3. PLAYWRIGHT STARTEN (MIT SESSION)
        // =====================================================
        const browser = await chromium.launch({ headless: true });

        const context = await browser.newContext({
            storageState: "linkedin-state.json" // wird gleich erstellt
        });

        const page = await context.newPage();
        await page.goto(url, { waitUntil: "networkidle" });

        // =====================================================
        // 4. TEST-SCRAPE (MINIMAL)
        // =====================================================
        const data = await page.evaluate(() => {
            return {
                name: document.querySelector("h1")?.innerText || "",
                headline: document.querySelector(".text-body-medium")?.innerText || ""
            };
        });

        await browser.close();

        res.json({
            status: "success",
            data
        });

    } catch (e) {
        console.error("❌ Scrape Fehler:", e);
        res.status(500).json({ error: e.message });
    }
});

// =========================================================
// 5. SERVER STARTEN
// =========================================================
app.listen(PORT, () => {
    console.log("✅ Playwright API läuft auf http://localhost:3000");
});
