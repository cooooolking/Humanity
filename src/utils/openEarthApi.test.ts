import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOpenEarthApiUrls } from './openEarthApi.ts';

test('buildOpenEarthApiUrls produces valid EPSG:4326 equirectangular NASA GIBS and Esri URLs', () => {
  const urls = buildOpenEarthApiUrls(2048, 1024);

  assert.match(urls.nasaBlueMarble, /^https:\/\/gibs\.earthdata\.nasa\.gov\/wms\/epsg4326\/best\/wms\.cgi/);
  assert.match(urls.nasaBlueMarble, /LAYERS=BlueMarble_ShadedRelief_Bathymetry/);
  assert.match(urls.nasaBlueMarble, /BBOX=-180,-90,180,90/);
  assert.match(urls.nasaBlueMarble, /WIDTH=2048&HEIGHT=1024/);

  assert.match(urls.esriSatellite, /World_Imagery\/MapServer\/export/);
  assert.match(urls.esriSatellite, /bbox=-180,-90,180,90&bboxSR=4326&imageSR=4326&size=2048,1024/);

  assert.match(urls.esriPhysical, /World_Physical_Map\/MapServer\/export/);
  assert.match(urls.esriRelief, /World_Shaded_Relief\/MapServer\/export/);
  assert.match(urls.nasaLandWaterMask, /LAYERS=OSM_Land_Water_Map/);
});

test('buildOpenEarthApiUrls clamps extreme dimensions safely while capping mask/relief resolution', () => {
  const huge = buildOpenEarthApiUrls(16384, 8192);
  assert.match(huge.esriSatellite, /size=4096,2048/);
  assert.match(huge.esriRelief, /size=2048,1024/);
  assert.match(huge.nasaLandWaterMask, /WIDTH=2048&HEIGHT=1024/);

  const tiny = buildOpenEarthApiUrls(100, 50);
  assert.match(tiny.nasaBlueMarble, /WIDTH=512&HEIGHT=256/);
});
