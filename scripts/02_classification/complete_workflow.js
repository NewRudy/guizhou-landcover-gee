/*
Complete Classification Workflow
Compares AEF vs Sentinel-2 with terrain stratification
*/

var CONFIG = {
  year: 2023,
  numTrainingSamples: 50,
  numValidationSamples: 20,
  samplingScale: 30,
  numTrees: 50,
  seed: 42,
  elevationHigh: 1500,
  elevationMid: 800,
  exportFolder: 'GEE_Guizhou_Results',
  exportScale: 30,
}

print('Land Cover Classification - AEF vs Sentinel-2')
print('Config:', CONFIG)

var guizhou = ee.FeatureCollection('FAO/GAUL/2015/level1').filter(ee.Filter.eq('ADM1_NAME', 'Guizhou'))

Map.centerObject(guizhou, 7)
Map.addLayer(guizhou, { color: 'red' }, 'Study Area', false)

print('\n[1/5] Loading data...')

var aef = ee
  .ImageCollection('GOOGLE/SATELLITE_EMBEDDING/V1/ANNUAL')
  .filterDate(CONFIG.year + '-01-01', CONFIG.year + '-12-31')
  .filterBounds(guizhou)
  .first()

print('AEF bands:', aef.bandNames().size())

var s2 = ee
  .ImageCollection('COPERNICUS/S2_HARMONIZED')
  .filterDate(CONFIG.year + '-01-01', CONFIG.year + '-12-31')
  .filterBounds(guizhou)
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 30))
  .select(['B2', 'B3', 'B4', 'B8', 'B11'])
  .median()

var dw = ee
  .ImageCollection('GOOGLE/DYNAMICWORLD/V1')
  .filterDate(CONFIG.year + '-01-01', CONFIG.year + '-12-31')
  .filterBounds(guizhou)
  .select('label')
  .mode()

var dem = ee.Image('USGS/SRTMGL1_003').clip(guizhou)

print('Data loaded')

var dwPalette = ['419BDF', '397D49', '88B053', '7A87C6', 'E49635', 'DFC35A', 'C4281B', 'A59B8F', 'B39FE1']

Map.addLayer(s2, { bands: ['B4', 'B3', 'B2'], min: 0, max: 3000 }, 'Sentinel-2', false)
Map.addLayer(dw, { min: 0, max: 8, palette: dwPalette }, 'Ground Truth', false)

print('\n[2/5] Sampling and training...')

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

var aef_train = stratifiedSample(aef, dw, guizhou, CONFIG.numTrainingSamples)
var aef_val = stratifiedSample(aef, dw, guizhou, CONFIG.numValidationSamples)
var s2_train = stratifiedSample(s2, dw, guizhou, CONFIG.numTrainingSamples)
var s2_val = stratifiedSample(s2, dw, guizhou, CONFIG.numValidationSamples)

print('Training samples:', aef_train.size())

var rfParams = { numberOfTrees: CONFIG.numTrees, seed: CONFIG.seed }

var classifier_aef = ee.Classifier.smileRandomForest(rfParams).train(aef_train, 'landcover', aef.bandNames())

var classifier_s2 = ee.Classifier.smileRandomForest(rfParams).train(s2_train, 'landcover', s2.bandNames())

var eval_aef = aef_val.classify(classifier_aef).errorMatrix('landcover', 'classification')
var eval_s2 = s2_val.classify(classifier_s2).errorMatrix('landcover', 'classification')

print('Overall - AEF:', eval_aef.accuracy(), 'Kappa:', eval_aef.kappa())
print('Overall - S2:', eval_s2.accuracy(), 'Kappa:', eval_s2.kappa())

print('\n[3/5] Terrain stratification...')

var terrain_high = dem.gt(CONFIG.elevationHigh)
var terrain_mid = dem.gte(CONFIG.elevationMid).and(dem.lte(CONFIG.elevationHigh))
var terrain_low = dem.lt(CONFIG.elevationMid)

var evaluateTerrain = function (terrainMask, terrainName) {
  var region = terrainMask.selfMask().reduceToVectors({
    geometry: guizhou,
    scale: 90,
    maxPixels: 1e9,
    bestEffort: true,
  })

  var aef_samples = stratifiedSample(aef, dw, region, 20)
  var s2_samples = stratifiedSample(s2, dw, region, 20)

  var clf_aef = ee.Classifier.smileRandomForest(30).train(aef_samples, 'landcover', aef.bandNames())
  var clf_s2 = ee.Classifier.smileRandomForest(30).train(s2_samples, 'landcover', s2.bandNames())

  var acc_aef = aef_samples.classify(clf_aef).errorMatrix('landcover', 'classification').accuracy()
  var acc_s2 = s2_samples.classify(clf_s2).errorMatrix('landcover', 'classification').accuracy()

  print(terrainName + ': AEF=' + acc_aef + ', S2=' + acc_s2 + ', Gain=' + acc_aef.subtract(acc_s2).multiply(100) + '%')

  return { terrain: terrainName, aef: acc_aef, s2: acc_s2 }
}

var t_high = evaluateTerrain(terrain_high, 'High (>' + CONFIG.elevationHigh + 'm)')
var t_mid = evaluateTerrain(terrain_mid, 'Mid (' + CONFIG.elevationMid + '-' + CONFIG.elevationHigh + 'm)')
var t_low = evaluateTerrain(terrain_low, 'Low (<' + CONFIG.elevationMid + 'm)')

print('\n[4/5] Generating classification maps...')

var classified_aef = aef.classify(classifier_aef)
var classified_s2 = s2.classify(classifier_s2)

Map.addLayer(classified_aef, { min: 0, max: 8, palette: dwPalette }, 'AEF Classification')
Map.addLayer(classified_s2, { min: 0, max: 8, palette: dwPalette }, 'S2 Classification', false)

var accuracy_diff = classified_aef.eq(dw).subtract(classified_s2.eq(dw))
Map.addLayer(accuracy_diff, { min: -1, max: 1, palette: ['red', 'white', 'green'] }, 'Accuracy Difference', false)

print('\n[5/5] Exporting results...')

Export.image.toDrive({
  image: classified_aef,
  description: 'AEF_Classification_' + CONFIG.year,
  folder: CONFIG.exportFolder,
  region: guizhou,
  scale: CONFIG.exportScale,
  maxPixels: 1e13,
})

Export.image.toDrive({
  image: classified_s2,
  description: 'S2_Classification_' + CONFIG.year,
  folder: CONFIG.exportFolder,
  region: guizhou,
  scale: CONFIG.exportScale,
  maxPixels: 1e13,
})

var results = ee.FeatureCollection([
  ee.Feature(null, {
    method: 'AEF+RF',
    accuracy: eval_aef.accuracy(),
    kappa: eval_aef.kappa(),
  }),
  ee.Feature(null, {
    method: 'S2+RF',
    accuracy: eval_s2.accuracy(),
    kappa: eval_s2.kappa(),
  }),
  ee.Feature(null, {
    terrain: 'High',
    method: 'AEF',
    accuracy: t_high.aef,
  }),
  ee.Feature(null, {
    terrain: 'High',
    method: 'S2',
    accuracy: t_high.s2,
  }),
  ee.Feature(null, {
    terrain: 'Mid',
    method: 'AEF',
    accuracy: t_mid.aef,
  }),
  ee.Feature(null, {
    terrain: 'Mid',
    method: 'S2',
    accuracy: t_mid.s2,
  }),
  ee.Feature(null, {
    terrain: 'Low',
    method: 'AEF',
    accuracy: t_low.aef,
  }),
  ee.Feature(null, {
    terrain: 'Low',
    method: 'S2',
    accuracy: t_low.s2,
  }),
])

Export.table.toDrive({
  collection: results,
  description: 'Accuracy_Results_' + CONFIG.year,
  folder: CONFIG.exportFolder,
  fileFormat: 'CSV',
})

print('\nExport tasks created')
print('Check Tasks tab to run exports')
