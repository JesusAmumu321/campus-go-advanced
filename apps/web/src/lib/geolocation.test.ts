import { afterEach, describe, expect, it, vi } from 'vitest';
import { getCurrentLocation } from './geolocation';

const originalGeolocation = Object.getOwnPropertyDescriptor(navigator, 'geolocation');

afterEach(() => {
  vi.restoreAllMocks();
  if (originalGeolocation) {
    Object.defineProperty(navigator, 'geolocation', originalGeolocation);
  } else {
    Reflect.deleteProperty(navigator, 'geolocation');
  }
});

describe('getCurrentLocation', () => {
  it('requests one current position with bounded options', async () => {
    const getCurrentPosition: Geolocation['getCurrentPosition'] = (success) => {
      success({
        coords: {
          latitude: 28.63,
          longitude: -106.07,
          accuracy: 18,
          altitude: null,
          altitudeAccuracy: null,
          heading: null,
          speed: null,
          toJSON: () => ({}),
        },
        timestamp: Date.now(),
        toJSON: () => ({}),
      });
    };
    const request = vi.fn(getCurrentPosition);
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: request },
    });

    await expect(getCurrentLocation()).resolves.toEqual({
      lat: 28.63,
      lng: -106.07,
      accuracy: 18,
    });
    expect(request).toHaveBeenCalledOnce();
    expect(request.mock.calls[0]?.[2]).toEqual({
      enableHighAccuracy: false,
      maximumAge: 30_000,
      timeout: 12_000,
    });
  });

  it.each([
    [1, 'Se denegó el permiso de ubicación. Puedes continuar sin adjuntarla.'],
    [3, 'La solicitud de ubicación excedió el tiempo de espera.'],
  ])('reports geolocation error code %i', async (code, message) => {
    const getCurrentPosition: Geolocation['getCurrentPosition'] = (_success, failure) => {
      failure?.({
        code,
        message: 'browser error',
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      });
    };
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    });

    await expect(getCurrentLocation()).rejects.toThrow(message);
  });
});
