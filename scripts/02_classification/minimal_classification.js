/*
Minimal Classification for Quick Testing
Single region, no terrain stratification
*/

var REGIONS = {
  guiyang: {
    name: 'Guiyang',
    bounds: [106.65, 26.45, 106.75, 26.55],
  },
  qiandongnan: {
    name: 'Qiandongnan',
    bounds: [108.65, 26.15, 108.75, 26.25],
  },
  qianxinan: {
    name: 'Qianxinan',
    bounds: [105.15, 25.15, 105.25, 25.25],
  },
  qianbei: {
    name: 'Qianbei',
    bounds: [106.95, 27.65, 107.05, 27.75],
  },
  qiannan: {
    name: 'Qiannan',
    bounds: [107.45, 25.95, 107.55, 26.05],
  },
}

var ACTIVE_REGION = 'guiyang'

var CONFIG = {
  numTrainingSamples: 80,
  numValidationSamples: 40,
  numTrees: 50,
  seed: 42,
  samplingScale: 10,
  exportFolder: 'GEE_Guizhou_Minimal',
}

print('Minimal Classification - Region:', ACTIVE_REGION)

var regionInfo = REGIONS[ACTIVE_REGION]
var studyArea = ee.Geometry.Rectangle(regionInfo.bounds)

Map.centerObject(studyArea, 12)
Map.addLayer(studyArea, { color: 'red' }, 'Study Area')

print('[1/4] Loading data...')

var aef = ee.ImageCollection('GOOGLE/SATELLITE_EMBEDDING/V1/ANNUAL').filterDate('2023-01-01', '2023-12-31').filterBounds(studyArea).first().clip(studyArea)

var s2 = ee
  .ImageCollection('COPERNICUS/S2_HARMONIZED')
  .filterDate('2023-01-01', '2023-12-31')
  .filterBounds(studyArea)
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 30))
  .select(['B2', 'B3', 'B4', 'B8', 'B11'])
  .median()
  .clip(studyArea)

var dw = ee.ImageCollection('GOOGLE/DYNAMICWORLD/V1').filterDate('2023-01-01', '2023-12-31').filterBounds(studyArea).select('label').mode().clip(studyArea)

var dem = ee.Image('USGS/SRTMGL1_003').clip(studyArea)

var demStats = dem.reduceRegion({
  reducer: ee.Reducer.percentile([0, 50, 100]),
  geometry: studyArea,
  scale: 90,
  maxPixels: 1e9,
  bestEffort: true,
})

print('Elevation: min=' + demStats.get('elevation_p0') + 'm, median=' + demStats.get('elevation_p50') + 'm, max=' + demStats.get('elevation_p100') + 'm')

var dwPalette = ['419BDF', '397D49', '88B053', '7A87C6', 'E49635', 'DFC35A', 'C4281B', 'A59B8F', 'B39FE1']

Map.addLayer(s2, { bands: ['B4', 'B3', 'B2'], min: 0, max: 3000 }, 'Sentinel-2', false)
Map.addLayer(dw, { min: 0, max: 8, palette: dwPalette }, 'Ground Truth', false)

print('[2/4] Sampling and training...')

var stratifiedSample = function (image, label, region, numPoints) {
  var combined = image.addBands(label.rename('landcover'))
  return combined.stratifiedSample({
    numPoints: numPoints,
    classBand: 'landcover',
    region: region,
    scale: CONFIG.samplingScale,
    seed: CONFIG.seed,
    geometries: true,
  })
}

var aef_train = stratifiedSample(aef, dw, studyArea, CONFIG.numTrainingSamples)
var aef_val = stratifiedSample(aef, dw, studyArea, CONFIG.numValidationSamples)
var s2_train = stratifiedSample(s2, dw, studyArea, CONFIG.numTrainingSamples)
var s2_val = stratifiedSample(s2, dw, studyArea, CONFIG.numValidationSamples)

print('Training samples:', aef_train.size())
print('Validation samples:', aef_val.size())

var rfParams = { numberOfTrees: CONFIG.numTrees, seed: CONFIG.seed }

var classifier_aef = ee.Classifier.smileRandomForest(rfParams).train(aef_train, 'landcover', aef.bandNames())

var classifier_s2 = ee.Classifier.smileRandomForest(rfParams).train(s2_train, 'landcover', s2.bandNames())

print('[3/4] Evaluating...')

var eval_aef = aef_val.classify(classifier_aef).errorMatrix('landcover', 'classification')
var eval_s2 = s2_val.classify(classifier_s2).errorMatrix('landcover', 'classification')

var oa_aef = eval_aef.accuracy()
var kappa_aef = eval_aef.kappa()
var oa_s2 = eval_s2.accuracy()
var kappa_s2 = eval_s2.kappa()

print('Results:')
print('  AEF: OA=' + oa_aef + ', Kappa=' + kappa_aef)
print('  S2:  OA=' + oa_s2 + ', Kappa=' + kappa_s2)
print('  Improvement: ' + oa_aef.subtract(oa_s2).multiply(100) + '%')

print('[4/4] Exporting...')

var results = ee.FeatureCollection([
  ee.Feature(null, {
    region: ACTIVE_REGION,
    region_name: regionInfo.name,
    method: 'AEF',
    accuracy: oa_aef,
    kappa: kappa_aef,
    elevation_min: demStats.get('elevation_p0'),
    elevation_median: demStats.get('elevation_p50'),
    elevation_max: demStats.get('elevation_p100'),
  }),
  ee.Feature(null, {
    region: ACTIVE_REGION,
    region_name: regionInfo.name,
    method: 'S2',
    accuracy: oa_s2,
    kappa: kappa_s2,
    elevation_min: demStats.get('elevation_p0'),
    elevation_median: demStats.get('elevation_p50'),
    elevation_max: demStats.get('elevation_p100'),
  }),
])

Export.table.toDrive({
  collection: results,
  description: 'Accuracy_' + ACTIVE_REGION,
  folder: CONFIG.exportFolder,
  fileFormat: 'CSV',
})

print('Export task created')
print('Change ACTIVE_REGION to test other regions')
