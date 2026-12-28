import { test } from 'node:test'
import assert from 'node:assert/strict'
import { catalogURL, products, sample } from '../lib/scour.mjs'
test('Scour table filters and paging stay on the public catalog', () => {
  const url = catalogURL('tables', 1)
  assert.equal(url.searchParams.get('origin_iso_codes[]'), 'ASI')
  assert.throws(() => catalogURL('../', 1))
  assert.throws(() => catalogURL('tables', -1))
  const img = '<img alt="Table" src="' + sample[0].image + '">'
  const html =
    '<a href="/products/table">' +
    img +
    img +
    '</a><a href="https://other.test/products/bad">' +
    img +
    '</a><a href="/products/bad"><img alt="Bad" src="x"></a><a href="/tables?page=2">Next</a>'
  assert.deepEqual(products(html, url), {
    items: [
      {
        name: 'Table',
        image: sample[0].image,
        marketUrl: 'https://scour.design/products/table',
      },
    ],
    more: true,
  })
})
