/**
 * Pide la ubicación real del navegador y la traduce a un nombre de ciudad
 * legible usando Nominatim (OpenStreetMap) — es un servicio público, sin
 * API key, pensado para volumen bajo de uso como el de esta app.
 * https://nominatim.org/release-docs/latest/api/Reverse/
 */
export function getBrowserLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Tu navegador no soporta geolocalización."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;

        if (
          !Number.isFinite(latitude) ||
          !Number.isFinite(longitude) ||
          latitude < -90 ||
          latitude > 90 ||
          longitude < -180 ||
          longitude > 180
        ) {
          reject(new Error("El dispositivo devolvió coordenadas inválidas."));
          return;
        }

        resolve({
          latitude,
          longitude,
          accuracy: Number.isFinite(accuracy) && accuracy >= 0 ? accuracy : null,
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error("Permiso de ubicación denegado. Podés escribir tu ciudad a mano."));
        } else {
          reject(new Error("No pudimos obtener tu ubicación."));
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
    );
  });
}

export async function reverseGeocodeCity(latitude, longitude) {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=14`,
      { headers: { Accept: "application/json" } }
    );
    if (!response.ok) return null;
    const data = await response.json();
    const address = data.address || {};
    return (
      address.city ||
      address.town ||
      address.village ||
      address.municipality ||
      address.city_district ||
      address.suburb ||
      address.neighbourhood ||
      address.hamlet ||
      address.county ||
      null
    );
  } catch {
    return null;
  }
}

export async function detectLocation() {
  const { latitude, longitude, accuracy } = await getBrowserLocation();
  const city = await reverseGeocodeCity(latitude, longitude);
  return { latitude, longitude, accuracy, city };
}
