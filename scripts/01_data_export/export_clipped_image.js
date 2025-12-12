/*
Export Guizhou Province Boundary-Clipped Imagery
Uses precise administrative boundary from Assets
*/

var guizhou = ee.FeatureCollection('users/ee-rudy/guizhou')

print('Boundary loaded:', guizhou)

Map.centerObject(guizhou, 7)
Map.addLayer(guizhou, { color: 'red' }, 'Guizhou Boundary')

var s2 = ee
  .ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filterDate('2023-01-01', '2023-12-31')
  .filterBounds(guizhou)
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20))
  .select(['B4', 'B3', 'B2', 'B8'])

print('Image count:', s2.size())

var s2_mosaic = s2.median()
var s2_clipped = s2_mosaic.clip(guizhou)

var rgbVis = {
  bands: ['B4', 'B3', 'B2'],
  min: 0,
  max: 3000,
  gamma: 1.4,
}

Map.addLayer(s2_clipped, rgbVis, 'Sentinel-2 RGB (Clipped)')

Export.image.toDrive({
  image: s2_clipped.visualize(rgbVis),
  description: 'Guizhou_Province_RGB_Clipped',
  folder: 'GEE_Guizhou_StudyArea',
  scale: 100,
  region: guizhou,
  maxPixels: 1e9,
  crs: 'EPSG:4326',
  fileFormat: 'GeoTIFF',
})

print('Export task created')
print('Using precise boundary from Assets')
