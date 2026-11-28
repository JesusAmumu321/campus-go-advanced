import type { GeoPoint } from '@campusgo/shared';

export function getCurrentLocation(): Promise<GeoPoint> {
  if (!('geolocation' in navigator)) {
    return Promise.reject(new Error('Este navegador no ofrece geolocalización.'));
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          lat: coords.latitude,
          lng: coords.longitude,
          ...(coords.accuracy > 0 ? { accuracy: coords.accuracy } : {}),
        }),
      (error) => {
        const message =
          error.code === error.PERMISSION_DENIED
            ? 'Se denegó el permiso de ubicación. Puedes continuar sin adjuntarla.'
            : error.code === error.TIMEOUT
              ? 'La solicitud de ubicación excedió el tiempo de espera.'
              : 'No fue posible obtener la ubicación. Inténtalo nuevamente.';
        reject(new Error(message));
      },
      { enableHighAccuracy: false, maximumAge: 30_000, timeout: 12_000 },
    );
  });
}

export function urlBase64ToUint8Array(value: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) {
    bytes[index] = raw.charCodeAt(index);
  }
  return bytes;
}
