import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const shortLandscape = { width: 667, height: 375 };

describe("вход без книги", () => {
  it("на 667x375 /psihologiya/ открывает главу, а не обложку", async () => {
    await withPage(shortLandscape, "/psihologiya/", async (page) => {
      await page.waitForTimeout(500);
      const inView = await page.evaluate(() => {
        const h1 = document.querySelector<HTMLElement>('.page[data-chapter="psihologiya"] h1');
        const rect = h1!.getBoundingClientRect();
        return rect.bottom > 0 && rect.top < innerHeight;
      });
      expect(inView).toBe(true);
    });
  });
});
