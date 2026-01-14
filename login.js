import { chromium } from "playwright";
import fs from "fs";

(async () => {
    const browser = await chromium.launch({ headless: false });
    const context = await browser.newContext();
    const page = await context.newPage();

    await page.goto("https://www.linkedin.com/login", {
        waitUntil: "networkidle"
    });

    console.log("👉 Bitte jetzt manuell bei LinkedIn einloggen...");
    console.log("👉 Danach ENTER im Terminal drücken");

    await new Promise(resolve => process.stdin.once("data", resolve));

    // Session speichern
    await context.storageState({ path: "linkedin-state.json" });

    console.log("✅ LinkedIn Session gespeichert (linkedin-state.json)");

    await browser.close();
})();
