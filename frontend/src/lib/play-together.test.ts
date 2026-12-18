import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("Play Together toolbar", () => {
  it("GamePage uses Play Together popover and bordered Switch Game", () => {
    const game = readFileSync(join(root, "pages/GamePage.tsx"), "utf8");
    expect(game).toMatch(/PlayTogether/);
    expect(game).toMatch(/Switch Game/);
    expect(game).not.toMatch(/variant="ghost"/);
    // Switch Game must be outline (bordered), same family as other toolbar buttons
    expect(game).toMatch(
      /variant="outline"[\s\S]{0,280}Switch Game/,
    );
    expect(game).not.toMatch(/Rooms/);
    expect(game).not.toMatch(/RoomPanel/);
  });

  it("PlayTogether popover covers solo create/join and in-room share/leave", () => {
    const src = readFileSync(join(root, "components/PlayTogether.tsx"), "utf8");
    expect(src).toMatch(/Play Together/);
    expect(src).toMatch(/Popover/);
    expect(src).toMatch(/PopoverTrigger/);
    expect(src).toMatch(/PopoverContent/);
    expect(src).toMatch(/Create room/);
    expect(src).toMatch(/Join/);
    expect(src).toMatch(/Room code/);
    expect(src).toMatch(/Share link|Copy link/);
    expect(src).toMatch(/Leave room/);
    expect(src).toMatch(/navigator\.share/);
    expect(src).toMatch(/\/r\/\$\{/);
    expect(src).toMatch(/\/api\/rooms\/create/);
    expect(src).toMatch(/\/api\/rooms\/join/);
  });

  it("App routes /r/:code and /join/:code to RoomLinkPage", () => {
    const app = readFileSync(join(root, "App.tsx"), "utf8");
    expect(app).toMatch(/path="\/r\/:code"/);
    expect(app).toMatch(/path="\/join\/:code"/);
    expect(app).toMatch(/RoomLinkPage/);
  });

  it("RoomLinkPage auto-joins via enter-link and shows not-found glass UI", () => {
    const page = readFileSync(join(root, "pages/RoomLinkPage.tsx"), "utf8");
    expect(page).toMatch(/\/api\/rooms\/enter-link/);
    expect(page).toMatch(/Room not found/);
    expect(page).toMatch(/LiquidGlassShell/);
    expect(page).toMatch(/Back to home/);
    expect(page).toMatch(/initialRoom/);
  });

  it("index.html ships default OG, twitter, theme-color, and icons", () => {
    const html = readFileSync(join(root, "../index.html"), "utf8");
    expect(html).toMatch(/og:type/);
    expect(html).toMatch(/og:title" content="GRMPY BINGO"/);
    expect(html).toMatch(/og:image" content="\/og-default\.png"/);
    expect(html).toMatch(/twitter:card" content="summary_large_image"/);
    expect(html).toMatch(/theme-color" content="#000000"/);
    expect(html).toMatch(/favicon\.svg/);
    expect(html).toMatch(/apple-touch-icon/);
  });
});
