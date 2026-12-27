// @ts-check
import { expect, test } from "@playwright/test";

/** The released games, as the cards must present them. Add a game here when you add its card. */
const GAMES = [
  {
    name: "Limpid Chess",
    site: "https://limpidchess.lonebee.games/",
    platforms: ["Android", "Web"],
    actions: [
      ["Play in the browser", "https://limpidchess.lonebee.games/play/"],
      ["Get it on Google Play", "https://play.google.com/store/apps/details?id=game.limpidchess"],
    ],
  },
  {
    name: "Draw my code",
    site: "https://drawmycode.lonebee.games/",
    platforms: ["Web"],
    actions: [["Play today's puzzle", "https://drawmycode.lonebee.games/"]],
  },
];

/** The prototypes, as the cards of /prototypes/ must present them. */
const PROTOTYPES = [
  {
    name: "Draw my code Junior",
    site: "https://drawmycodejunior.lonebee.games/",
    platforms: ["Web"],
    actions: [["Play in the browser", "https://drawmycodejunior.lonebee.games/"]],
  },
  {
    name: "Trilemma",
    site: "https://trilemma.lonebee.games/",
    platforms: ["Web"],
    actions: [["Play in the browser", "https://trilemma.lonebee.games/"]],
  },
];

/** The games in the works. */
const NEXT = [
  { name: "Draw my code Junior", platforms: ["Web", "Mobile"] },
  { name: "Truth Table Game", platforms: ["Web", "Mobile"] },
];

const ITCH = "https://lone-bee.itch.io/";

/**
 * Checks a playable game's card: its name and link, pitch, image, platforms and actions.
 * @param {import("@playwright/test").Locator} card
 * @param {(typeof GAMES)[number]} game
 * @param {number} level the heading level of the card's title
 */
async function expectCard(card, game, level) {
  await expect(card).toHaveAccessibleName(game.name);
  const title = card.getByRole("heading", { level });
  await expect(title).toHaveText(game.name);
  await expect(title.getByRole("link")).toHaveAttribute("href", game.site);
  await expect(card.locator(".card-text")).not.toBeEmpty();
  await expect(card.getByRole("img")).toHaveAttribute("alt", /\S/);
  await expect(card.locator(".tags li")).toHaveText(game.platforms);
  const actions = card.locator(".actions a");
  await expect(actions).toHaveText(game.actions.map(([text]) => text));
  for (const [j, [, href]] of game.actions.entries()) await expect(actions.nth(j)).toHaveAttribute("href", href);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("the hero names the studio and leads to the games and to itch.io", async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lone Bee");
  const hero = page.locator(".hero");
  await expect(hero.getByRole("link", { name: "See the games" })).toHaveAttribute("href", "#games");
  await expect(hero.getByRole("link", { name: "Follow on itch.io" })).toHaveAttribute("href", ITCH);
});

for (const { path, current } of [
  { path: "/", current: [] },
  { path: "/prototypes/", current: ["Prototypes"] },
  { path: "/no/such/page", current: [] },
]) {
  test(`${path}: the navigation leads to pages and sections that exist, and marks the current page`, async ({ page }) => {
    await page.goto(path);
    const nav = page.getByRole("navigation", { name: "Site" });
    const links = nav.getByRole("link");
    await expect(links).toHaveText(["Games", "Prototypes", "Follow"]);
    await expect(nav.locator('[aria-current="page"]')).toHaveText(current);
    for (const href of await links.evaluateAll((as) => as.map((a) => /** @type {HTMLAnchorElement} */ (a).href))) {
      const response = await page.goto(href);
      // A link to an anchor of the page already open answers nothing: it only scrolls.
      if (response) expect(response.status(), href).toBe(200);
      const { hash } = new URL(href);
      if (hash) await expect(page.locator(hash)).toHaveCount(1);
    }
  });
}

test("every released game has a complete card", async ({ page }) => {
  const cards = page.locator("#games article");
  await expect(cards).toHaveCount(GAMES.length);
  for (const [i, game] of GAMES.entries()) {
    await expectCard(cards.nth(i), game, 3);
  }
});

test("every prototype has a complete card, on its own page", async ({ page }) => {
  await page.goto("/prototypes/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Prototypes");
  const cards = page.locator("main article");
  await expect(cards).toHaveCount(PROTOTYPES.length);
  for (const [i, game] of PROTOTYPES.entries()) {
    await expectCard(cards.nth(i), game, 2);
  }
});

test("games in the works are listed, without links", async ({ page }) => {
  const section = page.locator("#in-the-works");
  const cards = section.locator("article");
  await expect(cards).toHaveCount(NEXT.length);
  for (const [i, game] of NEXT.entries()) {
    const card = cards.nth(i);
    await expect(card.getByRole("heading", { level: 3 })).toHaveText(game.name);
    await expect(card.locator(".tags li")).toHaveText(game.platforms);
    await expect(card.getByRole("link")).toHaveCount(0);
  }
  const note = section.locator(".section-note");
  await expect(note).toContainText("Roblox");
  await expect(note).toContainText("CrazyGames");
  // Their cards have no link, so the note names the ones to play now, by the button that leads there.
  for (const { name } of NEXT.filter((game) => PROTOTYPES.some((prototype) => prototype.name === game.name))) {
    await expect(note).toContainText(name);
  }
  await expect(section.getByRole("link", { name: "Try the prototypes" })).toHaveAttribute("href", "/prototypes/");
});

/**
 * What a screen reader says for an element: its text, with each image's alt text in its place.
 * @param {import("@playwright/test").Locator} locator
 */
const spoken = (locator) =>
  locator.evaluate((root) => {
    /** @param {Node} node @returns {string} */
    const say = (node) =>
      node instanceof HTMLImageElement ? ` ${node.alt} ` : node.nodeType === Node.TEXT_NODE ? (node.textContent ?? "") : [...node.childNodes].map(say).join("");
    return say(root).replace(/\s+/g, " ").trim();
  });

test("the tagline and the footer say it with pixel glyphs, read aloud as words", async ({ page }) => {
  expect(await spoken(page.locator(".hero-tagline"))).toBe("I craft games with love");
  expect(await spoken(page.locator(".site-footer p"))).toBe("© Lone Bee · No cookies · Crafted with love in the Pyrenees France");
  for (const glyph of await page.locator("img.glyph").all()) {
    await expect(glyph).toHaveJSProperty("complete", true);
  }
});

test("followers find itch.io, GitHub and the email address", async ({ page }) => {
  const follow = page.locator("#follow");
  await expect(follow.getByRole("link", { name: "Follow on itch.io" })).toHaveAttribute("href", ITCH);
  await expect(follow.getByRole("link", { name: "GitHub" })).toHaveAttribute("href", "https://github.com/Hatscat");
  await expect(follow.getByRole("link", { name: "lone.bee.dev@gmail.com" })).toHaveAttribute("href", "mailto:lone.bee.dev@gmail.com");
});

for (const path of ["/", "/prototypes/", "/404.html"]) {
  test(`${path}: links are safe and stay in the tab`, async ({ page }) => {
    await page.goto(path);
    const links = await page.locator("a").evaluateAll((as) =>
      as.map((a) => ({ href: a.getAttribute("href") ?? "", target: a.getAttribute("target") })),
    );
    expect(links.length).toBeGreaterThan(0);
    for (const { href, target } of links) {
      expect(href, "https, an anchor, a page of the site (or one of its anchors) or an email").toMatch(
        /^(https:\/\/|#[a-z][\w-]*$|\/([a-z][\w-]*\/)*(#[a-z][\w-]*)?$|mailto:)/,
      );
      expect(target).toBeNull();
      if (href.startsWith("#")) await expect(page.locator(href)).toHaveCount(1);
    }
  });

  test(`${path}: images carry alt text and their size`, async ({ page }) => {
    await page.goto(path);
    const images = await page.locator("img").evaluateAll((imgs) =>
      imgs.map((img) => ({ src: img.getAttribute("src"), alt: img.getAttribute("alt"), w: img.getAttribute("width"), h: img.getAttribute("height") })),
    );
    for (const image of images) {
      expect(image.alt, `${image.src} has an alt attribute`).not.toBeNull();
      expect(image.w, `${image.src} has a width`).toMatch(/^\d+$/);
      expect(image.h, `${image.src} has a height`).toMatch(/^\d+$/);
    }
  });

  test(`${path}: one h1, and heading levels never skip`, async ({ page }) => {
    await page.goto(path);
    const levels = await page.locator("h1, h2, h3, h4, h5, h6").evaluateAll((hs) => hs.map((h) => Number(h.tagName[1])));
    expect(levels.filter((l) => l === 1)).toHaveLength(1);
    levels.forEach((level, i) => {
      if (i > 0) expect(level - levels[i - 1]).toBeLessThanOrEqual(1);
    });
  });

  test(`${path}: the copy is finished, in US English`, async ({ page, request }) => {
    const source = await (await request.get(path)).text();
    expect(source, "no unfilled placeholder").not.toMatch(/\b[A-Z]{2,}(?:_[A-Z0-9]+)+\b/);
    await page.goto(path);
    const text = (await page.locator("body").innerText()).toLowerCase();
    for (const word of ["lorem", "todo", "colour", "favourite", "behaviour", "centre", "organise", "licence", "grey"]) {
      expect(text, `"${word}"`).not.toContain(word);
    }
  });
}
