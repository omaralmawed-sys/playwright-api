import { chromium } from "playwright";

export async function scrapeLinkedInProfile(profileUrl) {
    const browser = await chromium.launch({
        headless: true
    });

    const context = await browser.newContext({
        storageState: "storage/auth.json" // optional, später wichtig
    });

    const page = await context.newPage();

    await page.goto(profileUrl, {
        waitUntil: "networkidle",
        timeout: 60000
    });

    // Warten, bis Profil geladen ist
    await page.waitForSelector("h1");

    const data = await page.evaluate(() => {
        const text = el => el?.innerText.trim() || "";

        const experience = [...document.querySelectorAll("#experience li")]
            .map(li => text(li))
            .filter(Boolean);

        const skills = [...document.querySelectorAll("#skills li span")]
            .map(s => text(s))
            .filter(Boolean);

        return {
            fullName: text(document.querySelector("h1")),
            headline: text(document.querySelector(".text-body-medium")),
            location: text(document.querySelector(".text-body-small.inline")),
            experience,
            skills
        };
    });

    await browser.close();
    return data;
}
