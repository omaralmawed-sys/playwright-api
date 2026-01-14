import { chromium } from "playwright";
import fs from "fs";

/* =========================================================
   1. BROWSER SETUP (Singleton)
========================================================= */

let browserInstance = null;

async function getBrowser() {
  if (!browserInstance || !browserInstance.isConnected()) {
    console.log("🚀 Launching browser...");
    browserInstance = await chromium.launch({
      headless: false,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage"
      ]
    });
  }
  return browserInstance;
}

/* =========================================================
   2. UTILS
========================================================= */

function validateSession(sessionPath) {
  if (!fs.existsSync(sessionPath)) {
    throw new Error("Session file not found");
  }

  const data = JSON.parse(fs.readFileSync(sessionPath, "utf-8"));
  if (!data.cookies || data.cookies.length === 0) {
    throw new Error("Session has no cookies");
  }
}

function buildDetailsUrl(profileUrl, section) {
  return profileUrl.replace(/\/$/, "") + `/details/${section}/`;
}

async function scrollPage(page, steps = 6, distance = 900) {
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, distance);
    await page.waitForTimeout(400);
  }
}

async function goToSection(page, profileUrl, section, scrollSteps = 6) {
  const url = buildDetailsUrl(profileUrl, section);
  console.log(`➡️ ${section.toUpperCase()}: ${url}`);

  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".pvs-list__paged-list-item", { timeout: 15000 });
  await scrollPage(page, scrollSteps);
}

/* =========================================================
   3. HEADER / BASISDATEN
========================================================= */

async function scrapeProfileHeader(page, profileUrl) {
  await page.goto(profileUrl, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("h1");

  return await page.evaluate(() => {
    const safe = s => document.querySelector(s)?.innerText.trim() || "";

    return {
      name: safe("h1") || safe(".text-heading-xlarge"),
      headline: safe(".text-body-medium.break-words"),
      location: safe(".text-body-small.inline.t-black--light.break-words")
    };
  });
}

/* =========================================================
   4. DETAILS – EXTRAKTOREN (STABIL)
========================================================= */

async function scrapeExperience(page) {
  return await page.evaluate(() => {
    return [...document.querySelectorAll(".pvs-list__paged-list-item")]
      .map(item => {
        const title =
          item.querySelector(".t-bold span[aria-hidden='true']")?.innerText.trim() || "";

        const company =
          item.querySelector("span.t-normal:not(.t-black--light) span[aria-hidden='true']")
            ?.innerText.trim() || "";

        const description =
          item.querySelector(".inline-show-more-text span[aria-hidden='true']")
            ?.innerText.trim() || "";

        return title ? { title, company, description } : null;
      })
      .filter(Boolean);
  });
}

async function scrapeEducation(page) {
  return await page.evaluate(() => {
    return [...document.querySelectorAll(".pvs-list__paged-list-item")]
      .map(item => {
        const school =
          item.querySelector(".t-bold span[aria-hidden='true']")?.innerText.trim() || "";

        const degree =
          item.querySelector(".t-normal span[aria-hidden='true']")?.innerText.trim() || "";

        return school ? { school, degree } : null;
      })
      .filter(Boolean);
  });
}

async function scrapeCertifications(page) {
  return await page.evaluate(() => {
    return [...document.querySelectorAll(".pvs-list__paged-list-item")]
      .map(item => {
        const name =
          item.querySelector(".t-bold span[aria-hidden='true']")?.innerText.trim() || "";
        const issuer =
          item.querySelector(".t-normal span[aria-hidden='true']")?.innerText.trim() || "";

        return name ? { name, issuer } : null;
      })
      .filter(Boolean);
  });
}

async function scrapeSkills(page) {
  return await page.evaluate(() => {
    return [...new Set(
      [...document.querySelectorAll(
        ".pvs-list__paged-list-item span[aria-hidden='true']"
      )]
        .map(e => e.innerText.trim())
        .filter(Boolean)
    )];
  });
}

async function scrapeLanguages(page) {
  return await page.evaluate(() => {
    return [...document.querySelectorAll(".pvs-list__paged-list-item")]
      .map(item => ({
        language:
          item.querySelector(".t-bold .visually-hidden")?.innerText.trim() || "",
        level:
          item.querySelector(".t-black--light .visually-hidden")?.innerText.trim() || ""
      }))
      .filter(l => l.language);
  });
}

/* =========================================================
   5. MAIN SCRAPER
========================================================= */

export async function scrapeLinkedInProfile(
  profileUrl,
  {
    sessionPath = "storage/auth.json",
    closeBrowser = false
  } = {}
) {
  validateSession(sessionPath);

  const browser = await getBrowser();
  const context = await browser.newContext({
    storageState: sessionPath,
    viewport: { width: 1920, height: 1080 }
  });

  const page = await context.newPage();

  console.log("🔍 Scraping profile:", profileUrl);

  const profile = await scrapeProfileHeader(page, profileUrl);

  await goToSection(page, profileUrl, "experience", 6);
  profile.experience = await scrapeExperience(page);

  await goToSection(page, profileUrl, "education", 4);
  profile.education = await scrapeEducation(page);

  await goToSection(page, profileUrl, "certifications", 3);
  profile.certifications = await scrapeCertifications(page);

  await goToSection(page, profileUrl, "skills", 8);
  profile.skills = await scrapeSkills(page);

  await goToSection(page, profileUrl, "languages", 3);
  profile.languages = await scrapeLanguages(page);

  profile.profileUrl = profileUrl;
  profile.scrapedAt = new Date().toISOString();

  await context.close();

  if (closeBrowser) {
    await browser.close();
    browserInstance = null;
  }

  console.log("✅ Scraping finished");

  return profile;
}

/* =========================================================
   6. MULTI PROFILE
========================================================= */

export async function scrapeMultipleProfiles(profileUrls, options = {}) {
  const results = [];

  for (const url of profileUrls) {
    try {
      const data = await scrapeLinkedInProfile(url, options);
      results.push({ url, success: true, data });
    } catch (e) {
      results.push({ url, success: false, error: e.message });
    }
  }

  return results;
}

/* =========================================================
   7. CLEANUP
========================================================= */

export async function closeBrowser() {
  if (browserInstance) {
    await browserInstance.close();
    browserInstance = null;
  }
}
