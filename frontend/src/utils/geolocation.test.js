import assert from "node:assert/strict";
import { test } from "node:test";
import { detectLocation } from "./geolocation.js";

async function withLocation(coords, run, address = { city: "Bogotá" }) {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const originalFetch = globalThis.fetch;
  let requestedOptions;
  let fetchCalled = false;

  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {
      geolocation: {
        getCurrentPosition(success, _error, options) {
          requestedOptions = options;
          success({ coords });
        },
      },
    },
  });
  globalThis.fetch = async () => {
    fetchCalled = true;
    return {
      ok: true,
      json: async () => ({ address }),
    };
  };

  try {
    await run(() => ({ requestedOptions, fetchCalled }));
  } finally {
    if (originalNavigator) {
      Object.defineProperty(globalThis, "navigator", originalNavigator);
    } else {
      delete globalThis.navigator;
    }
    globalThis.fetch = originalFetch;
  }
}

test("solicita ubicación precisa y acepta coordenadas aproximadas", async () => {
  await withLocation(
    { latitude: 4.711, longitude: -74.0721, accuracy: 2500 },
    async (getState) => {
      const location = await detectLocation();

      assert.deepEqual(location, {
        latitude: 4.711,
        longitude: -74.0721,
        accuracy: 2500,
        city: "Bogotá",
      });
      assert.equal(getState().requestedOptions.enableHighAccuracy, true);
      assert.equal(getState().requestedOptions.maximumAge, 0);
      assert.equal(getState().requestedOptions.timeout, 20000);
    }
  );
});

test("usa la localidad más cercana cuando no viene un nombre de ciudad", async () => {
  await withLocation(
    { latitude: 4.711, longitude: -74.0721, accuracy: 2500 },
    async () => {
      const location = await detectLocation();
      assert.equal(location.city, "Chapinero");
    },
    { suburb: "Chapinero", county: "Bogotá" }
  );
});

test("rechaza coordenadas fuera del rango geográfico", async () => {
  await withLocation(
    { latitude: 95, longitude: -74.0721, accuracy: 35 },
    async () => {
      await assert.rejects(detectLocation(), /coordenadas inválidas/);
    }
  );
});
