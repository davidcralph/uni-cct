/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
import { ReverseGeocodeCommand, SearchNearbyCommand } from '@aws-sdk/client-geo-places';

async function locateImage(imageWork, geoPlaces) {
  const { exif } = await imageWork.catch(() => ({}));
  const gps = Number.isFinite(exif?.latitude) && Number.isFinite(exif?.longitude);

  return gps ? locate(exif.latitude, exif.longitude, geoPlaces) : undefined;
}

async function locate(latitude, longitude, geoPlaces) {
  const position = [longitude, latitude];

  const [{ ResultItems: addresses = [] }, { ResultItems: nearby = [] }] = await Promise.all([
    geoPlaces.send(new ReverseGeocodeCommand({ QueryPosition: position, MaxResults: 1 })),
    geoPlaces.send(
      new SearchNearbyCommand({ QueryPosition: position, QueryRadius: 1000, MaxResults: 10 }),
    ),
  ]);

  const place = addresses[0];

  return {
    latitude,
    longitude,
    place: place
      ? {
          title: place.Title,
          address: place.Address?.Label ?? null,
          locality: place.Address?.Locality ?? null,
          country: place.Address?.Country?.Name ?? null,
          distanceMeters: place.Distance ?? null,
        }
      : null,
    nearby: nearby.map((item) => ({
      name: item.Title,
      category:
        item.Categories?.find((category) => category.Primary)?.Name ??
        item.Categories?.[0]?.Name ??
        null,
      distanceMeters: item.Distance ?? null,
    })),
  };
}

export { locateImage };
