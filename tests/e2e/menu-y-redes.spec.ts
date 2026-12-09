import { test, expect, type Page } from '@playwright/test';
import { redesPublicadas, socialLinks, type SocialLink } from '../../src/data/social';

/**
 * Pedido de Be Online (9-dic-2026):
 *  - «Subir al menú compatibilidad y cobertura»: las dos van al primer nivel del menú, en escritorio y en celular.
 *    Cobertura sale de «Servicios» (ahí no la encontraban). Compatibilidad lleva al revisor de equipo de
 *    port.beonline.mx, el mismo destino que ya usaba el pie.
 *  - «Añadir botones de redes»: el pie pinta un botón por red con URL real; una red sin URL no se pinta.
 *
 * Todo `/api-proxy/**` se intercepta: ninguna petición real sale.
 */

async function sinRed(page: Page) {
  await page.route('**/api-proxy/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: true, data: [] }) }),
  );
  await page.route(/googletagmanager|google-analytics|facebook\.net|doubleclick/, (route) => route.abort());
}

test.describe('escritorio (1440 px)', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('Cobertura y Compatibilidad están en el primer nivel del menú, y Cobertura ya no está dentro de Servicios', async ({ page }) => {
    await sinRed(page);
    await page.goto('/');
    const menu = page.locator('header nav').first();

    const cobertura = menu.getByRole('link', { name: 'Cobertura', exact: true });
    const compat = menu.getByRole('link', { name: 'Compatibilidad', exact: true });
    await expect(cobertura).toBeVisible();
    await expect(cobertura).toHaveAttribute('href', '/cobertura/');
    await expect(compat).toBeVisible();
    await expect(compat).toHaveAttribute('href', 'https://port.beonline.mx/');

    // El desplegable de Servicios (oculto hasta pasar el cursor) queda con lo que se vende.
    const flyout = page.locator('[data-services-flyout]');
    await expect(flyout.locator('a')).toHaveText(['Telefonía móvil', 'Internet portátil']);
  });

  test('en /cobertura/ el enlace del menú se marca como la página actual', async ({ page }) => {
    await sinRed(page);
    await page.goto('/cobertura/');
    await expect(page.locator('header nav').first().getByRole('link', { name: 'Cobertura', exact: true }))
      .toHaveAttribute('aria-current', 'page');
  });

  for (const ancho of [768, 1024]) {
    test(`a ${ancho} px va la hamburguesa (el menú de siete opciones no cabe en una línea)`, async ({ page }) => {
      await page.setViewportSize({ width: ancho, height: 900 });
      await sinRed(page);
      await page.goto('/');
      await expect(page.locator('header nav').first()).toBeHidden();
      await page.getByRole('button', { name: 'Abrir menú' }).click();
      const panel = page.getByRole('dialog', { name: 'Menú principal' });
      await expect(panel.getByRole('link', { name: 'Cobertura', exact: true })).toBeVisible();
      await expect(panel.getByRole('link', { name: 'Compatibilidad', exact: true })).toBeVisible();
      const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(desborde).toBe(0);
    });
  }

  for (const ancho of [1280, 1440]) {
    test(`a ${ancho} px el menú cabe en una línea y no se encima con el logo ni con el botón`, async ({ page }) => {
      await page.setViewportSize({ width: ancho, height: 900 });
      await sinRed(page);
      await page.goto('/');
      const caja = async (sel: string) => (await page.locator(sel).first().boundingBox())!;
      const logo = await caja('header a[href="/"] img');
      const menu = await caja('header nav');
      const boton = await caja('header a[href="https://app.beonline.mx"]');
      expect(logo.x + logo.width).toBeLessThanOrEqual(menu.x);
      expect(menu.x + menu.width).toBeLessThanOrEqual(boton.x);
      // Una sola línea: todos los enlaces del menú comparten la misma altura de renglón.
      const altos = await page.locator('header nav').first().locator(':scope > a, :scope > div > button')
        .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
      expect(new Set(altos).size).toBe(1);
      const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(desborde).toBe(0);
    });
  }
});

test.describe('celular (390 px)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('el menú del celular trae Cobertura y Compatibilidad a la vista, con altura táctil', async ({ page }) => {
    await sinRed(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Abrir menú' }).click();
    const panel = page.getByRole('dialog', { name: 'Menú principal' });
    await expect(panel).toBeVisible();

    for (const [nombre, href] of [['Cobertura', '/cobertura/'], ['Compatibilidad', 'https://port.beonline.mx/']]) {
      const enlace = panel.getByRole('link', { name: nombre, exact: true });
      await expect(enlace).toBeVisible();
      await expect(enlace).toHaveAttribute('href', href);
      expect((await enlace.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    // El logo del panel carga (antes apuntaba a /logo-be-online.png, que daba 404).
    const logo = panel.getByRole('img', { name: 'Be Online' });
    await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(desborde).toBe(0);
  });
});

/*
 * Ronda Kimi 9-dic-2026, objeción 1: el panel bloquea el desplazamiento (`body.style.overflow = 'hidden'`) y solo
 * `close()` lo libera. Si la pantalla pasa de 1280 px con el panel abierto (tableta que gira), el CSS (`xl:hidden`)
 * esconde panel y hamburguesa, pero el bloqueo seguía: página congelada hasta recargar.
 */
test('al pasar de 1280 px con el panel abierto, el panel se cierra y la página vuelve a desplazarse', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 1366 });
  await sinRed(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Abrir menú' }).click();
  await expect(page.getByRole('dialog', { name: 'Menú principal' })).toBeVisible();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');

  await page.setViewportSize({ width: 1366, height: 1024 });
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe('');
  await expect(page.locator('[data-mobile-menu]')).not.toHaveClass(/is-open/);
  await expect(page.locator('[data-mobile-menu]')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('[data-mobile-menu-toggle]')).toHaveAttribute('aria-expanded', 'false');
});

/*
 * Ronda Kimi 2, objeción 1: con ViewTransitions el script del menú vuelve a correr en cada navegación; en las páginas
 * donde el encabezado no persiste (legales, recarga, tienda…) cada vuelta agregaba otro oyente a `window`/`document`
 * que nunca se quitaba. Se cuentan los oyentes del menú (los que mencionan `__beoMenu`) tras varias navegaciones.
 */
test('navegar entre páginas no acumula oyentes del menú', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __oyentesMenu: string[] };
    w.__oyentesMenu = [];
    const original = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (tipo: string, fn: unknown, ...resto: unknown[]) {
      // Del menú: el de teclado (hoy delega a `onKeydown`; antes manejaba Escape ahí mismo) y el de ancho de pantalla.
      const src = typeof fn === 'function' ? String(fn) : '';
      if ((this === window || this === document) && /__beoMenu|onKeydown|"Escape"/.test(src)) {
        w.__oyentesMenu.push(tipo);
      }
      // @ts-expect-error firma variable
      return original.call(this, tipo, fn, ...resto);
    };
  });
  await sinRed(page);
  await page.goto('/aviso-de-privacidad/');
  await page.evaluate(() => ((window as unknown as { __mismaPagina: boolean }).__mismaPagina = true));
  for (const destino of ['/terminos-y-condiciones', '/aviso-de-privacidad', '/terminos-y-condiciones']) {
    await page.locator(`footer a[href="${destino}"]`).first().click();
    await page.waitForURL(`**${destino}**`);
    await page.waitForTimeout(300);
  }
  // Fue navegación de ViewTransitions (el mismo documento), no recargas completas.
  expect(await page.evaluate(() => (window as unknown as { __mismaPagina?: boolean }).__mismaPagina)).toBe(true);
  const oyentes = await page.evaluate(() => (window as unknown as { __oyentesMenu: string[] }).__oyentesMenu);
  expect(oyentes.filter((t) => t === 'resize')).toHaveLength(1);
  expect(oyentes.filter((t) => t === 'keydown')).toHaveLength(1);
});

test.describe('redes en el pie', () => {
  /*
   * Ronda Kimi, objeción 2: la versión anterior de esta prueba se saltaba sola en cuanto había URLs. Ahora corre
   * siempre, con o sin URLs: el pie pinta exactamente las redes que tienen URL, y ninguna sin ella.
   */
  test('el pie pinta exactamente las redes con URL; ni enlaces vacíos ni «#»', async ({ page }) => {
    await sinRed(page);
    await page.goto('/');
    const conUrl = redesPublicadas().map((r) => r.network);
    const sinUrl = socialLinks.map((r) => r.network).filter((n) => !conUrl.includes(n));
    await expect(page.locator('footer [data-redes]')).toHaveCount(conUrl.length > 0 ? 1 : 0);
    await expect(page.locator('footer [data-red]')).toHaveCount(conUrl.length);
    for (const n of conUrl) await expect(page.locator(`footer [data-red="${n}"]`)).toHaveCount(1);
    for (const n of sinUrl) await expect(page.locator(`footer [data-red="${n}"]`)).toHaveCount(0);
    await expect(page.locator('footer a[href="#"], footer a[href=""], footer a:not([href])')).toHaveCount(0);
  });

  test('con URLs, un botón por red, con nombre accesible, en otra pestaña y de 44 px', async ({ page }) => {
    const redes = redesPublicadas();
    test.skip(redes.length === 0, 'no hay redes con URL en src/data/social.ts');
    await sinRed(page);
    await page.goto('/');
    for (const red of redes) {
      const b = page.getByRole('link', { name: `Be Online en ${red.label}` });
      await expect(b).toHaveAttribute('href', red.href);
      await expect(b).toHaveAttribute('target', '_blank');
      const caja = (await b.boundingBox())!;
      expect(caja.width).toBeGreaterThanOrEqual(44);
      expect(caja.height).toBeGreaterThanOrEqual(44);
    }
  });

  test('solo cuentan las redes con URL https real', () => {
    const muestra: SocialLink[] = [
      { label: 'Facebook', network: 'facebook', href: 'https://www.facebook.com/ejemplo-sintetico' },
      { label: 'Instagram', network: 'instagram', href: '#' },
      { label: 'TikTok', network: 'tiktok', href: '' },
      { label: 'YouTube', network: 'youtube', href: 'http://youtube.com/@ejemplo' },
    ];
    expect(redesPublicadas(muestra).map((r) => r.network)).toEqual(['facebook']);
    // Ronda Kimi, objeción 3: lo que se valida es lo que se pinta (sin espacios alrededor).
    expect(redesPublicadas([{ label: 'Facebook', network: 'facebook', href: '  https://www.facebook.com/x  ' }]))
      .toEqual([{ label: 'Facebook', network: 'facebook', href: 'https://www.facebook.com/x' }]);
    // Las cuatro redes de Be Online siguen declaradas (aunque hoy no tengan URL).
    expect(socialLinks.map((r) => r.network).sort()).toEqual(['facebook', 'instagram', 'tiktok', 'youtube']);
  });
});
