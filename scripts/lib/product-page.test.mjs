import assert from 'node:assert/strict';
import test from 'node:test';
import { assertPublicHttps, normalizeProduct } from './product-import.mjs';
import { cleanLink, fetchProduct, findComposition, parseProductPage } from './product-page.mjs';

const page = (ld, head = '', body = '') => `<html><head><title>Shop</title>${head}${[ld].flat().map((x) => `<script type="application/ld+json">${typeof x === 'string' ? x : JSON.stringify(x)}</script>`).join('')}</head><body>${body}</body></html>`;
const read = (html, url = 'https://www.shop.example/p/hemd') => normalizeProduct(parseProductPage(html, url));

test('Variante, Preis und Größe passend zum Link', () => {
  const variant = (size, price, color) => ({ '@type': 'Product', name: `Hemd (${color}, ${size})`, size, color, image: [`https://img.example/${color}.jpg`], offers: { '@type': 'Offer', price, priceCurrency: 'EUR', url: `https://www.shop.example/p/hemd?vid=${size}${color}` } });
  const html = page({ '@type': 'ProductGroup', name: 'Leinenhemd', brand: { name: 'Marke X' }, hasVariant: [variant('S', 30, 'rot'), variant('M', 35, 'grün')] });
  const p = read(html, 'https://www.shop.example/p/hemd?vid=Mgrün');
  assert.deepEqual([p.name, p.brand, p.price, p.size, p.colors, p.images], ['Leinenhemd', 'Marke X', 35, 'M', ['gruen'], ['https://img.example/gruen.jpg'.replace('gruen', 'gr%C3%BCn')]]);
  // Ohne Auswahl im Link bleibt die Größe leer
  assert.equal(read(html).size, undefined);
});

test('Fremdwährung wird kein Euro-Preis', () => {
  const p = read(page({ '@type': 'Product', name: 'Jacka', offers: { price: 335, priceCurrency: 'SEK' } }));
  assert.equal(p.price, undefined);
});

test('Nur Open Graph', () => {
  const head = `<meta property="og:type" content="product"><meta property="og:title" content="Wollmantel &amp; Schal"><meta content="https://img.example/a.jpg" property="og:image"><meta property="product:price:amount" content="89,95"><meta property="og:image:alt" content="Damen - Mantel - weiß">`;
  const p = read(page([], head));
  assert.deepEqual([p.name, p.price, p.category, p.colors, p.images], ['Wollmantel & Schal', 89.95, 'jacke', ['weiss'], ['https://img.example/a.jpg']]);
});

test('Kaputtes JSON-LD stört nicht, Seiten ohne Produkt ergeben null', () => {
  assert.equal(read(page(['{"@type":', { '@type': 'Product', name: 'Hoodie', offers: { price: '20.00' } }])).price, 20);
  assert.equal(parseProductPage(page({ '@type': 'WebSite', name: 'Shop' }), 'https://www.shop.example/'), null);
});

test('Material: Oberstoff statt Futter, keine fremden Angaben', () => {
  assert.equal(findComposition('Futter: 100% Polyester ¦ Obermaterial: 70% Wolle, 30% Polyamid ¦'), '70% Wolle, 30% Polyamid');
  assert.equal(findComposition('Sweater aus 100% Cotton / 500 GSM'), '');
  assert.equal(findComposition('Black 70% Baumwolle 30% Polyester Oversize Fit', false), '70% Baumwolle 30% Polyester');
});

test('Links säubern', () => {
  assert.equal(cleanLink('http://a.example/p?utm_source=x&vid=3#top'), 'https://a.example/p?vid=3');
  assert.equal(cleanLink('javascript:alert(1)'), undefined);
  assert.equal(cleanLink('https://nutzer:pw@a.example/'), undefined);
});

test('Keine Abrufe ins Heimnetz', async () => {
  for (const url of ['https://127.0.0.1/', 'https://192.168.178.1/', 'https://[::1]/', 'https://localhost/']) {
    await assert.rejects(assertPublicHttps(url), url);
    assert.equal((await fetchProduct(url)).status, 'error');
  }
});
