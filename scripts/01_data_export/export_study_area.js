/*
Export Study Area Boundaries and Satellite Imagery
Exports 19 files: 1 GeoJSON + 18 TIFFs
*/

var regions = {
  guiyang: {
    name: 'Guiyang',
    center: [106.63, 26.65],
    size: 0.3,
    description: 'Urban center',
  },
  qiandongnan: {
    name: 'Qiandongnan',
    center: [108.5, 26.5],
    size: 0.4,
    description: 'Mountain forest',
  },
  qianxinan: {
    name: 'Qianxinan',
    center: [104.9, 25.1],
    size: 0.4,
    description: 'Karst terrain',
  },
  qianbei: {
    name: 'Qianbei',
    center: [107.0, 28.0],
    size: 0.35,
    description: 'Rolling hills',
  },
  qiannan: {
    name: 'Qiannan',
    center: [107.2, 25.5],
    size: 0.35,
    description: 'Mid-elevation',
  },
}

var guizhou = ee.Geometry.Rectangle([103.36, 24.37, 109.35, 29.13])

function createRegionGeometry(center, size) {
  var lon = center[0]
  var lat = center[1]
  var halfSize = size / 2
  return ee.Geometry.Rectangle([lon - halfSize, lat - halfSize, lon + halfSize, lat + halfSize])
}

var regionGeometries = {}
var regionFeatures = []

Object.keys(regions).forEach(function (key) {
  var region = regions[key]
  var geometry = createRegionGeometry(region.center, region.size)
  regionGeometries[key] = geometry

  var feature = ee.Feature(geometry, {
    region_id: key,
    region_name: region.name,
    description: region.description,
    center_lon: region.center[0],
    center_lat: region.center[1],
    size_deg: region.size,
  })

  regionFeatures.push(feature)
})

var regionsFC = ee.FeatureCollection(regionFeatures)

var s2 = ee
  .ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filterDate('2023-01-01', '2023-12-31')
  .filterBounds(guizhou)
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20))
  .select(['B4', 'B3', 'B2', 'B8'])
  .median()

var rgbVis = {
  bands: ['B4', 'B3', 'B2'],
  min: 0,
  max: 3000,
  gamma: 1.4,
}

var nirVis = {
  bands: ['B8', 'B4', 'B3'],
  min: 0,
  max: 3000,
  gamma: 1.2,
}

var dem = ee.Image('USGS/SRTMGL1_003')
var hillshade = ee.Terrain.hillshade(dem)

var demVis = {
  min: 0,
  max: 3000,
  palette: ['0000ff', '00ffff', '00ff00', 'ffff00', 'ff0000', 'ffffff'],
}

var hillshadeVis = {
  min: 0,
  max: 255,
  palette: ['000000', 'ffffff'],
}

Map.setCenter(106.5, 26.5, 7)
Map.addLayer(s2, rgbVis, 'Sentinel-2 RGB', true)
Map.addLayer(dem, demVis, 'DEM', false)
Map.addLayer(regionsFC, { color: 'red' }, 'Study Regions')

print('Creating export tasks...')

Export.table.toDrive({
  collection: regionsFC,
  description: 'Study_Regions_Boundaries',
  fileFormat: 'GeoJSON',
  folder: 'GEE_Guizhou_StudyArea',
})

var guizhouImage = s2.clip(guizhou)

Export.image.toDrive({
  image: guizhouImage.visualize(rgbVis),
  description: 'Guizhou_Province_RGB',
  folder: 'GEE_Guizhou_StudyArea',
  scale: 100,
  region: guizhou,
  maxPixels: 1e9,
  crs: 'EPSG:4326',
})

Export.image.toDrive({
  image: dem.clip(guizhou).visualize(demVis),
  description: 'Guizhou_Province_DEM',
  folder: 'GEE_Guizhou_StudyArea',
  scale: 100,
  region: guizhou,
  maxPixels: 1e9,
  crs: 'EPSG:4326',
})

Export.image.toDrive({
  image: hillshade.clip(guizhou).visualize(hillshadeVis),
  description: 'Guizhou_Province_Hillshade',
  folder: 'GEE_Guizhou_StudyArea',
  scale: 100,
  region: guizhou,
  maxPixels: 1e9,
  crs: 'EPSG:4326',
})

Object.keys(regions).forEach(function (key) {
  var geometry = regionGeometries[key]

  Export.image.toDrive({
    image: s2.clip(geometry).visualize(rgbVis),
    description: 'Region_' + key + '_RGB',
    folder: 'GEE_Guizhou_StudyArea',
    scale: 10,
    region: geometry,
    maxPixels: 1e9,
    crs: 'EPSG:4326',
  })

  Export.image.toDrive({
    image: s2.clip(geometry).visualize(nirVis),
    description: 'Region_' + key + '_NIR',
    folder: 'GEE_Guizhou_StudyArea',
    scale: 10,
    region: geometry,
    maxPixels: 1e9,
    crs: 'EPSG:4326',
  })

  Export.image.toDrive({
    image: dem.clip(geometry).visualize(demVis),
    description: 'Region_' + key + '_DEM',
    folder: 'GEE_Guizhou_StudyArea',
    scale: 30,
    region: geometry,
    maxPixels: 1e9,
    crs: 'EPSG:4326',
  })
})

print('Export tasks created: 19 files total')
print('Go to Tasks tab and click Run')
