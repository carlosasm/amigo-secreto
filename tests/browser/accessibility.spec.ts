import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("no detected WCAG A/AA issues in join and host forms @a11y", async ({
  page,
}) => {
  await page.goto("/");
  const scan = () =>
    new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
  expect((await scan()).violations).toEqual([]);
  await page.getByRole("button", { name: "Crear partida" }).click();
  await expect(page.getByText("Clave de administración")).toBeVisible();
  expect((await scan()).violations).toEqual([]);
});
