'use strict';

/**
 * Types a fake adapter of a unit test, which only has the members the tested code uses, as the adapter.
 *
 * @template {object} T
 * @param {T} fake - Fake adapter.
 * @returns {T & import('../lib/types').SolectrusAdapter} The same object.
 */
function fakeAdapter(fake) {
	return /** @type {T & import('../lib/types').SolectrusAdapter} */ (/** @type {unknown} */ (fake));
}

module.exports = { fakeAdapter };
