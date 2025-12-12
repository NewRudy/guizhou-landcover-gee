/*
SVM vs Random Forest Comparison
Tests 4 combinations: AEF+RF, S2+RF, AEF+SVM, S2+SVM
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
}

var ACTIVE_REGION = 'guiyang'

var CONFIG = {
  numTrainingSamples: 60,
  numValidationSamples: 80,
  numTrees: 50,
  svmKernelType: 'RBF',
  svmGamma: 0.5,
  svmCost: 10,
  seed: 42,
  samplingScale: 10,
  exportFolder: 'GEE_Guizhou_SVM',
}

print('SVM Comparison - Region:', ACTIVE_REGION)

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

print('Data loaded')

print('[2/4] Sampling...')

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

print('Samples ready')

print('[3/4] Training 4 classifiers...')

var rf_aef = ee.Classifier.smileRandomForest({
  numberOfTrees: CONFIG.numTrees,
  seed: CONFIG.seed,
}).train(aef_train, 'landcover', aef.bandNames())

var rf_s2 = ee.Classifier.smileRandomForest({
  numberOfTrees: CONFIG.numTrees,
  seed: CONFIG.seed,
}).train(s2_train, 'landcover', s2.bandNames())

var svm_aef = ee.Classifier.libsvm({
  kernelType: CONFIG.svmKernelType,
  gamma: CONFIG.svmGamma,
  cost: CONFIG.svmCost,
}).train(aef_train, 'landcover', aef.bandNames())

var svm_s2 = ee.Classifier.libsvm({
  kernelType: CONFIG.svmKernelType,
  gamma: CONFIG.svmGamma,
  cost: CONFIG.svmCost,
}).train(s2_train, 'landcover', s2.bandNames())

var eval_rf_aef = aef_val.classify(rf_aef).errorMatrix('landcover', 'classification')
var eval_rf_s2 = s2_val.classify(rf_s2).errorMatrix('landcover', 'classification')
var eval_svm_aef = aef_val.classify(svm_aef).errorMatrix('landcover', 'classification')
var eval_svm_s2 = s2_val.classify(svm_s2).errorMatrix('landcover', 'classification')

var oa_rf_aef = eval_rf_aef.accuracy()
var oa_rf_s2 = eval_rf_s2.accuracy()
var oa_svm_aef = eval_svm_aef.accuracy()
var oa_svm_s2 = eval_svm_s2.accuracy()

print('Results:')
print('  AEF+RF:  ' + oa_rf_aef)
print('  S2+RF:   ' + oa_rf_s2)
print('  AEF+SVM: ' + oa_svm_aef)
print('  S2+SVM:  ' + oa_svm_s2)

print('\nComparisons:')
print('  Feature (RF):  AEF vs S2 = ' + oa_rf_aef.subtract(oa_rf_s2).multiply(100) + '%')
print('  Feature (SVM): AEF vs S2 = ' + oa_svm_aef.subtract(oa_svm_s2).multiply(100) + '%')
print('  Classifier (AEF): RF vs SVM = ' + oa_rf_aef.subtract(oa_svm_aef).multiply(100) + '%')
print('  Classifier (S2):  RF vs SVM = ' + oa_rf_s2.subtract(oa_svm_s2).multiply(100) + '%')

print('[4/4] Exporting...')

var results = ee.FeatureCollection([
  ee.Feature(null, {
    region: ACTIVE_REGION,
    method: 'AEF+RF',
    classifier: 'RandomForest',
    features: 'AEF',
    accuracy: oa_rf_aef,
    kappa: eval_rf_aef.kappa(),
  }),
  ee.Feature(null, {
    region: ACTIVE_REGION,
    method: 'S2+RF',
    classifier: 'RandomForest',
    features: 'S2',
    accuracy: oa_rf_s2,
    kappa: eval_rf_s2.kappa(),
  }),
  ee.Feature(null, {
    region: ACTIVE_REGION,
    method: 'AEF+SVM',
    classifier: 'SVM',
    features: 'AEF',
    accuracy: oa_svm_aef,
    kappa: eval_svm_aef.kappa(),
  }),
  ee.Feature(null, {
    region: ACTIVE_REGION,
    method: 'S2+SVM',
    classifier: 'SVM',
    features: 'S2',
    accuracy: oa_svm_s2,
    kappa: eval_svm_s2.kappa(),
  }),
])

Export.table.toDrive({
  collection: results,
  description: 'SVM_Comparison_' + ACTIVE_REGION,
  folder: CONFIG.exportFolder,
  fileFormat: 'CSV',
})

print('Export task created')
