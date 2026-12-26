/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
import { expect, test } from 'bun:test';
import piexif from 'piexifjs';

import { analyze, cannedAws, fixture } from './fakes.js';

const gps = {
  [piexif.GPSIFD.GPSLatitudeRef]: 'N',
  [piexif.GPSIFD.GPSLatitude]: piexif.GPSHelper.degToDmsRational(51.5007),
  [piexif.GPSIFD.GPSLongitudeRef]: 'W',
  [piexif.GPSIFD.GPSLongitude]: piexif.GPSHelper.degToDmsRational(0.1246),
};
const GPS_JPEG = Buffer.from(
  piexif.insert(piexif.dump({ GPS: gps }), fixture('photo.jpg').toString('binary')),
  'binary',
);

test('GPS coordinates in EXIF are reverse geocoded', async () => {
  const aws = cannedAws();
  const result = await analyze(GPS_JPEG, 'photo.jpg', { aws });

  expect(aws.inputs.ReverseGeocodeCommand.QueryPosition).toEqual([-0.1246, 51.5007]);
  expect(result.location).toEqual({
    latitude: 51.5007,
    longitude: -0.1246,
    place: {
      title: 'Westminster Bridge',
      address: 'Westminster Bridge, London',
      locality: 'London',
      country: 'United Kingdom',
      distanceMeters: 12,
    },
    nearby: [{ name: 'Big Ben', category: 'Landmark', distanceMeters: 150 }],
  });
});
