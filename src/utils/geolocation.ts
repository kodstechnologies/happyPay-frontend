import { getRetailerProfile } from "../services/api/retailer/retailerProfileApi";

export interface Coordinates {
  latitude: string;
  longitude: string;
  accuracy?: number;
}

export interface GeolocationOptions {
  fallbackLatitude?: string;
  fallbackLongitude?: string;
  timeout?: number;
}

export interface ShopCoordinates {
  latitude: number;
  longitude: number;
}

export interface ShopProximity {
  user: Coordinates;
  shop: ShopCoordinates | null;
  distanceKm: number | null;
  withinServiceArea: boolean;
  accuracyMeters: number | null;
  message: string;
}

const CACHE_KEY = "hp_active_location_v2";
const DEFAULT_FALLBACK_LATITUDE = "28.7041";
const DEFAULT_FALLBACK_LONGITUDE = "77.1025";
const DEFAULT_TIMEOUT_MS = 8000;
const FRESH_LOCATION_TIMEOUT_MS = 15000;
const LOCATION_SETTLE_MS = 7000;
const PRECISE_ACCURACY_METERS = 120;
export const AEPS_SERVICE_RADIUS_KM = 5;

let memoryCoords: Coordinates | null = null;
let registeredShop: ShopCoordinates | null = null;
let lastProximity: ShopProximity | null = null;
let shopLoadPromise: Promise<ShopCoordinates | null> | null = null;

/**
 * Validates that a coordinate string/number is non-empty, numeric, and NOT zero.
 */
export const isValidCoordinate = (val?: string | number | null): boolean => {
  if (val === undefined || val === null) return false;
  const str = String(val).trim();
  if (str === "" || str === "0" || str === "0.0" || str === "NaN") return false;
  const num = Number(str);
  return !Number.isNaN(num) && num !== 0;
};

export const getDistanceKm = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export const formatDistanceKm = (distanceKm: number): string => {
  if (distanceKm < 1) {
    return `${distanceKm.toFixed(2)} km`;
  }
  if (distanceKm < 10) {
    return `${distanceKm.toFixed(2)} km`;
  }
  return `${distanceKm.toFixed(1)} km`;
};

const toCoordinates = (pos: GeolocationPosition): Coordinates => ({
  latitude: String(pos.coords.latitude),
  longitude: String(pos.coords.longitude),
  accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : undefined,
});

const geolocationErrorMessage = (error?: GeolocationPositionError | null): string => {
  if (!error) {
    return "Failed to obtain your current location.";
  }
  if (error.code === error.PERMISSION_DENIED) {
    return "Location permission was denied. Please allow location in your browser settings to proceed with AePS transactions.";
  }
  if (error.code === error.TIMEOUT) {
    return "Location request timed out. Please turn on device location / GPS and retry.";
  }
  return "Failed to obtain your current location. Please turn on device location and retry.";
};

/**
 * Reads cached coordinates from memory or sessionStorage.
 */
export const getCachedCoordinates = (): Coordinates | null => {
  if (
    memoryCoords &&
    isValidCoordinate(memoryCoords.latitude) &&
    isValidCoordinate(memoryCoords.longitude)
  ) {
    return memoryCoords;
  }
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        isValidCoordinate(parsed?.latitude) &&
        isValidCoordinate(parsed?.longitude)
      ) {
        memoryCoords = parsed;
        return parsed;
      }
    }
  } catch {
    // sessionStorage not available or parsing failed
  }
  return null;
};

/**
 * Saves valid coordinates to memory and sessionStorage.
 */
export const setCachedCoordinates = (coords: Coordinates): void => {
  if (isValidCoordinate(coords.latitude) && isValidCoordinate(coords.longitude)) {
    memoryCoords = coords;
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify(coords));
    } catch {
      // sessionStorage quota or security restriction
    }
  }
};

/**
 * Returns true if genuine coordinates are currently available in cache.
 */
export const hasValidCoordinates = (): boolean => {
  return getCachedCoordinates() !== null;
};

export const setRegisteredShopLocation = (
  latitude?: number | string | null,
  longitude?: number | string | null
): ShopCoordinates | null => {
  if (!isValidCoordinate(latitude) || !isValidCoordinate(longitude)) {
    registeredShop = null;
    return null;
  }
  registeredShop = {
    latitude: Number(latitude),
    longitude: Number(longitude),
  };
  return registeredShop;
};

export const getRegisteredShopLocation = (): ShopCoordinates | null => registeredShop;

export const getLastShopProximity = (): ShopProximity | null => lastProximity;

const loadRegisteredShopLocation = async (): Promise<ShopCoordinates | null> => {
  if (registeredShop) return registeredShop;
  if (shopLoadPromise) return shopLoadPromise;

  shopLoadPromise = (async () => {
    try {
      const profileResponse = await getRetailerProfile();
      const location = profileResponse?.data?.shop?.location;
      return setRegisteredShopLocation(location?.latitude, location?.longitude);
    } catch {
      return registeredShop;
    } finally {
      shopLoadPromise = null;
    }
  })();

  return shopLoadPromise;
};

const buildProximity = (user: Coordinates, shop: ShopCoordinates | null): ShopProximity => {
  const accuracyMeters =
    typeof user.accuracy === "number" && Number.isFinite(user.accuracy)
      ? user.accuracy
      : null;

  if (!shop) {
    const proximity: ShopProximity = {
      user,
      shop: null,
      distanceKm: null,
      withinServiceArea: true,
      accuracyMeters,
      message: "Shop location is not registered. Using your current device location.",
    };
    lastProximity = proximity;
    return proximity;
  }

  const distanceKm = getDistanceKm(
    Number(user.latitude),
    Number(user.longitude),
    shop.latitude,
    shop.longitude
  );
  const withinServiceArea = distanceKm <= AEPS_SERVICE_RADIUS_KM;
  const distanceLabel = formatDistanceKm(distanceKm);
  const accuracyNote =
    accuracyMeters != null && accuracyMeters > 1000
      ? ` Browser location accuracy is about ${formatDistanceKm(accuracyMeters / 1000)}.`
      : "";

  const proximity: ShopProximity = {
    user,
    shop,
    distanceKm,
    withinServiceArea,
    accuracyMeters,
    message: withinServiceArea
      ? `You are ${distanceLabel} from the shop.${accuracyNote}`
      : `You are ${distanceLabel} from the shop. Please move within ${AEPS_SERVICE_RADIUS_KM} km of the registered shop and try again.${accuracyNote}`,
  };
  lastProximity = proximity;
  return proximity;
};

/**
 * Always asks the browser for a live, high-accuracy reading of the user's
 * current location. Cached or IP-stale coordinates are never reused here.
 */
export const getFreshUserLocation = async (): Promise<Coordinates> => {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    throw new Error(
      "Geolocation is not supported by your browser. Location access is mandatory to process AePS transactions."
    );
  }

  return new Promise<Coordinates>((resolve, reject) => {
    let best: GeolocationPosition | null = null;
    let settled = false;
    let watchId = 0;
    let settleTimer = 0;
    let timeoutTimer = 0;

    const cleanup = () => {
      if (watchId) navigator.geolocation.clearWatch(watchId);
      if (settleTimer) window.clearTimeout(settleTimer);
      if (timeoutTimer) window.clearTimeout(timeoutTimer);
    };

    const scheduleSettle = () => {
      if (settleTimer) window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => finish(best), LOCATION_SETTLE_MS);
    };

    const finish = (pos: GeolocationPosition | null, error?: GeolocationPositionError) => {
      if (settled) return;
      settled = true;
      cleanup();

      if (!pos) {
        reject(new Error(geolocationErrorMessage(error)));
        return;
      }

      const coords = toCoordinates(pos);
      if (!isValidCoordinate(coords.latitude) || !isValidCoordinate(coords.longitude)) {
        reject(
          new Error(
            "Unable to obtain valid GPS coordinates. Please check your device location settings."
          )
        );
        return;
      }

      setCachedCoordinates(coords);
      resolve(coords);
    };

    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (!best || pos.coords.accuracy < best.coords.accuracy) {
          best = pos;
        }
        scheduleSettle();
        if (pos.coords.accuracy > 0 && pos.coords.accuracy <= PRECISE_ACCURACY_METERS) {
          finish(pos);
        }
      },
      (error) => {
        if (!best) finish(null, error);
      },
      {
        enableHighAccuracy: true,
        timeout: FRESH_LOCATION_TIMEOUT_MS,
        maximumAge: 0,
      }
    );

    timeoutTimer = window.setTimeout(() => {
      if (best) {
        finish(best);
        return;
      }
      finish(null, {
        code: 3,
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
        message: "Location request timed out.",
      } as GeolocationPositionError);
    }, FRESH_LOCATION_TIMEOUT_MS);
  });
};

export const refreshShopProximity = async (): Promise<ShopProximity> => {
  const [user, shop] = await Promise.all([
    getFreshUserLocation(),
    loadRegisteredShopLocation(),
  ]);
  return buildProximity(user, shop);
};

/**
 * 1. DASHBOARD INITIALIZER:
 * Requests a live browser location on Dashboard mount.
 */
export const initDashboardLocation = async (): Promise<Coordinates | null> => {
  if (typeof navigator === "undefined" || !navigator.geolocation) return null;
  try {
    return await getFreshUserLocation();
  } catch {
    return getCachedCoordinates();
  }
};

/**
 * 2. AEPS ENTRY INITIALIZER:
 * Called on first entering the AePS service. Always takes a live user reading.
 */
export const initAepsLocation = async (): Promise<Coordinates | null> => {
  if (typeof navigator === "undefined" || !navigator.geolocation) return null;
  try {
    const proximity = await refreshShopProximity();
    return proximity.user;
  } catch {
    return null;
  }
};

/**
 * 3. TRANSACTION GATEKEEPER:
 * Before ANY AePS API is called, capture the user's live lat/long and
 * compare it with the registered shop location.
 */
export const ensureConfirmedLocation = async (): Promise<Coordinates> => {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    throw new Error(
      "Geolocation is not supported by your browser. Location access is mandatory to process AePS transactions."
    );
  }

  const proximity = await refreshShopProximity();
  if (!proximity.withinServiceArea) {
    throw new Error(proximity.message);
  }
  return proximity.user;
};

/**
 * Backward-compatible helper for other services (DMT, CMS, UPI Cashpoint).
 * Prefers a live user reading, then cache, then fallback.
 */
export const getGeolocationCoordinates = async (
  options: GeolocationOptions = {}
): Promise<Coordinates> => {
  try {
    return await getFreshUserLocation();
  } catch {
    const cached = getCachedCoordinates();
    if (cached) return cached;
  }

  const {
    fallbackLatitude = DEFAULT_FALLBACK_LATITUDE,
    fallbackLongitude = DEFAULT_FALLBACK_LONGITUDE,
    timeout = DEFAULT_TIMEOUT_MS,
  } = options;

  const resolvedFallbackLat = isValidCoordinate(fallbackLatitude)
    ? fallbackLatitude
    : DEFAULT_FALLBACK_LATITUDE;
  const resolvedFallbackLon = isValidCoordinate(fallbackLongitude)
    ? fallbackLongitude
    : DEFAULT_FALLBACK_LONGITUDE;

  return new Promise<Coordinates>((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve({ latitude: resolvedFallbackLat, longitude: resolvedFallbackLon });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = String(pos.coords.latitude);
        const lon = String(pos.coords.longitude);
        if (isValidCoordinate(lat) && isValidCoordinate(lon)) {
          const coords = { latitude: lat, longitude: lon, accuracy: pos.coords.accuracy };
          setCachedCoordinates(coords);
          resolve(coords);
        } else {
          resolve({ latitude: resolvedFallbackLat, longitude: resolvedFallbackLon });
        }
      },
      () => {
        resolve({ latitude: resolvedFallbackLat, longitude: resolvedFallbackLon });
      },
      { timeout, enableHighAccuracy: true, maximumAge: 0 }
    );
  });
};
