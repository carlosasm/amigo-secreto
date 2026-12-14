import { expect, test } from "@playwright/test";
test("private host, player reload and public display", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await page.getByText("Crear partida").click();
  const pass = page.getByLabel("Clave de administración");
  await pass.fill("bad");
  await page.getByText("Crear partida").click();
  await expect(page.getByRole("alert")).toBeVisible();
  await pass.fill("fixture");
  await page.getByText("Crear partida").click();
  await expect(page.getByText("Sala de espera")).toBeVisible();
  const player = await browser.newPage();
  await player.goto(page.url());
  await player.getByLabel("Tu nombre").fill("Ana");
  await player.getByText("Entrar a la partida").click();
  await expect(page.getByText("Ana", { exact: true })).toBeVisible();
  await player.reload();
  await expect(player.getByText("Sala de espera")).toBeVisible();
  await player.goto(page.url() + "&pantalla");
  await expect(player.getByText(/Pantalla pública/)).toBeVisible();
  await expect(player.getByText("Iniciar partida")).toHaveCount(0);
  const code = new URL(page.url()).searchParams.get("sala");
  const guests = await Promise.all(
    ["Beto", "Carla", "Dani", "Elena"].map(async (name) => {
      const guest = await browser.newPage({ viewport: page.viewportSize()! });
      await guest.goto("/?sala=" + code);
      await guest.getByLabel("Tu nombre").fill(name);
      await guest.getByText("Entrar a la partida").click();
      await expect(guest.getByText("Sala de espera")).toBeVisible();
      return guest;
    }),
  );
  await page.getByText("Iniciar partida").click();
  await page.getByText("Mostrar pregunta").click();
  await page.getByText("Abrir votación").click();
  await Promise.all(
    guests.map(async (guest) => {
      await guest.getByRole("button", { name: /Beto/ }).click();
      await guest.getByText("Confirmar voto").click();
    }),
  );
  await expect(page.getByText(/Votación cerrada/)).toBeVisible();
  await expect(player.getByText(/Votación cerrada/)).toBeVisible();
  await Promise.all(guests.map((guest) => guest.close()));
  await player.close();
});
