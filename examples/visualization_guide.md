# Visualization Guide

Examples for visualizing classification results.

## GEE Visualization

### Classification Map

```javascript
// Load classification result
var classified = ee.Image('users/YOUR_USERNAME/AEF_Classification_2023')

// Define palette
var palette = [
  '419BDF',  // Water
  '397D49',  // Trees
  '88B053',  // Grass
  '7A87C6',  // Flooded
  'E49635',  // Crops
  'DFC35A',  // Shrub
  'C4281B',  // Built
  'A59B8F',  // Bare
  'B39FE1'   // Snow
]

// Visualize
Map.addLayer(classified, {
  min: 0,
  max: 8,
  palette: palette
}, 'Classification')

// Add legend
var legend = ui.Panel({
  style: {position: 'bottom-left'}
})

var classes = ['Water', 'Trees', 'Grass', 'Flooded', 
               'Crops', 'Shrub', 'Built', 'Bare', 'Snow']

classes.forEach(function(name, i) {
  var colorBox = ui.Label({
    style: {
      backgroundColor: '#' + palette[i],
      padding: '8px',
      margin: '0 0 4px 0'
    }
  })
  var description = ui.Label({
    value: name,
    style: {margin: '0 0 4px 6px'}
  })
  legend.add(ui.Panel([colorBox, description], ui.Panel.Layout.Flow('horizontal')))
})

Map.add(legend)
```

### Accuracy Difference

```javascript
// Compare AEF vs S2
var aef_class = ee.Image('users/YOUR_USERNAME/AEF_Classification_2023')
var s2_class = ee.Image('users/YOUR_USERNAME/S2_Classification_2023')
var ground_truth = dw  // Dynamic World

// Calculate accuracy
var aef_correct = aef_class.eq(ground_truth)
var s2_correct = s2_class.eq(ground_truth)

// Difference (1 = AEF better, -1 = S2 better, 0 = same)
var diff = aef_correct.subtract(s2_correct)

// Visualize
Map.addLayer(diff, {
  min: -1,
  max: 1,
  palette: ['red', 'white', 'green']
}, 'Accuracy Difference')

// Legend: Red = S2 better, Green = AEF better, White = same
```

## Python Visualization

### Load and Display

```python
import rasterio
import matplotlib.pyplot as plt
import numpy as np

# Load classification
with rasterio.open('AEF_Classification_2023.tif') as src:
    classification = src.read(1)
    extent = [src.bounds.left, src.bounds.right, 
              src.bounds.bottom, src.bounds.top]

# Define colors
colors = ['#419BDF', '#397D49', '#88B053', '#7A87C6', 
          '#E49635', '#DFC35A', '#C4281B', '#A59B8F', '#B39FE1']

# Plot
fig, ax = plt.subplots(figsize=(12, 10))
im = ax.imshow(classification, cmap='tab10', extent=extent)

# Add colorbar
cbar = plt.colorbar(im, ax=ax, ticks=range(9))
cbar.set_label('Land Cover Class')
cbar.ax.set_yticklabels(['Water', 'Trees', 'Grass', 'Flooded',
                          'Crops', 'Shrub', 'Built', 'Bare', 'Snow'])

ax.set_xlabel('Longitude')
ax.set_ylabel('Latitude')
ax.set_title('Land Cover Classification - Guizhou Province')

plt.tight_layout()
plt.savefig('classification_map.png', dpi=300, bbox_inches='tight')
plt.show()
```

### Accuracy Comparison

```python
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns

# Load results
df = pd.read_csv('Accuracy_Results_2023.csv')

# Filter overall results
overall = df[df['terrain'] == 'Overall']

# Plot
fig, ax = plt.subplots(figsize=(8, 6))

methods = overall['method']
accuracy = overall['accuracy'] * 100

bars = ax.bar(methods, accuracy, color=['#2ecc71', '#3498db'])
ax.set_ylabel('Overall Accuracy (%)')
ax.set_title('Classification Accuracy Comparison')
ax.set_ylim([75, 95])

# Add value labels
for bar in bars:
    height = bar.get_height()
    ax.text(bar.get_x() + bar.get_width()/2., height,
            f'{height:.1f}%',
            ha='center', va='bottom')

plt.tight_layout()
plt.savefig('accuracy_comparison.png', dpi=300, bbox_inches='tight')
plt.show()
```

### Terrain Stratification

```python
# Load terrain results
terrain_df = df[df['terrain'].isin(['High', 'Mid', 'Low'])]

# Pivot for plotting
pivot = terrain_df.pivot(index='terrain', columns='method', values='accuracy')
pivot = pivot * 100  # Convert to percentage

# Plot
fig, ax = plt.subplots(figsize=(10, 6))

x = np.arange(len(pivot.index))
width = 0.35

bars1 = ax.bar(x - width/2, pivot['AEF'], width, label='AEF', color='#2ecc71')
bars2 = ax.bar(x + width/2, pivot['S2'], width, label='S2', color='#3498db')

ax.set_xlabel('Terrain Type')
ax.set_ylabel('Accuracy (%)')
ax.set_title('Accuracy by Terrain Type')
ax.set_xticks(x)
ax.set_xticklabels(['High\n(>1500m)', 'Mid\n(800-1500m)', 'Low\n(<800m)'])
ax.legend()
ax.set_ylim([70, 95])

# Add value labels
for bars in [bars1, bars2]:
    for bar in bars:
        height = bar.get_height()
        ax.text(bar.get_x() + bar.get_width()/2., height,
                f'{height:.1f}',
                ha='center', va='bottom', fontsize=9)

plt.tight_layout()
plt.savefig('terrain_comparison.png', dpi=300, bbox_inches='tight')
plt.show()
```

### Confusion Matrix

```python
from sklearn.metrics import confusion_matrix
import seaborn as sns

# Assuming you have predictions and ground truth
# Load from exported data or compute from classification

# Example data structure
classes = ['Water', 'Trees', 'Grass', 'Flooded', 
           'Crops', 'Shrub', 'Built', 'Bare', 'Snow']

# Create confusion matrix (example)
cm = confusion_matrix(y_true, y_pred, labels=range(9))

# Normalize
cm_norm = cm.astype('float') / cm.sum(axis=1)[:, np.newaxis]

# Plot
fig, ax = plt.subplots(figsize=(12, 10))

sns.heatmap(cm_norm, annot=True, fmt='.2f', cmap='Blues',
            xticklabels=classes, yticklabels=classes,
            cbar_kws={'label': 'Proportion'})

ax.set_xlabel('Predicted Class')
ax.set_ylabel('True Class')
ax.set_title('Confusion Matrix - AEF Classification')

plt.tight_layout()
plt.savefig('confusion_matrix.png', dpi=300, bbox_inches='tight')
plt.show()
```

## QGIS Visualization

### Load Classification

1. Open QGIS
2. Layer → Add Layer → Add Raster Layer
3. Select `AEF_Classification_2023.tif`
4. Right-click layer → Properties
5. Symbology → Paletted/Unique values
6. Click Classify
7. Assign colors and labels

### Style File

Save as `classification.qml`:

```xml
<!DOCTYPE qgis PUBLIC 'http://mrcc.com/qgis.dtd' 'SYSTEM'>
<qgis version="3.0">
  <pipe>
    <rasterrenderer type="paletted">
      <colorPalette>
        <paletteEntry value="0" color="#419BDF" label="Water"/>
        <paletteEntry value="1" color="#397D49" label="Trees"/>
        <paletteEntry value="2" color="#88B053" label="Grass"/>
        <paletteEntry value="3" color="#7A87C6" label="Flooded"/>
        <paletteEntry value="4" color="#E49635" label="Crops"/>
        <paletteEntry value="5" color="#DFC35A" label="Shrub"/>
        <paletteEntry value="6" color="#C4281B" label="Built"/>
        <paletteEntry value="7" color="#A59B8F" label="Bare"/>
        <paletteEntry value="8" color="#B39FE1" label="Snow"/>
      </colorPalette>
    </rasterrenderer>
  </pipe>
</qgis>
```

## Web Visualization

### Leaflet Map

```html
<!DOCTYPE html>
<html>
<head>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.7.1/dist/leaflet.css"/>
  <script src="https://unpkg.com/leaflet@1.7.1/dist/leaflet.js"></script>
</head>
<body>
  <div id="map" style="width: 100%; height: 600px;"></div>
  <script>
    var map = L.map('map').setView([26.5, 106.5], 7);
    
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
    
    // Add classification overlay
    var imageUrl = 'path/to/classification.png';
    var imageBounds = [[24.37, 103.36], [29.13, 109.35]];
    L.imageOverlay(imageUrl, imageBounds).addTo(map);
    
    // Add legend
    var legend = L.control({position: 'bottomright'});
    legend.onAdd = function(map) {
      var div = L.DomUtil.create('div', 'legend');
      div.innerHTML = '<h4>Land Cover</h4>';
      div.innerHTML += '<i style="background: #419BDF"></i> Water<br>';
      div.innerHTML += '<i style="background: #397D49"></i> Trees<br>';
      // ... add more classes
      return div;
    };
    legend.addTo(map);
  </script>
</body>
</html>
```

## Export for Publication

### High-Resolution Figure

```python
# Create publication-quality figure
fig, axes = plt.subplots(2, 2, figsize=(16, 14))

# (a) Study area
ax = axes[0, 0]
# ... plot study area

# (b) AEF classification
ax = axes[0, 1]
# ... plot AEF result

# (c) S2 classification
ax = axes[1, 0]
# ... plot S2 result

# (d) Accuracy comparison
ax = axes[1, 1]
# ... plot accuracy bars

# Add labels
for i, ax in enumerate(axes.flat):
    ax.text(0.02, 0.98, f'({chr(97+i)})', 
            transform=ax.transAxes,
            fontsize=14, fontweight='bold',
            va='top')

plt.tight_layout()
plt.savefig('figure_classification_results.png', 
            dpi=600, bbox_inches='tight')
```

## Tips

1. **Color Schemes**: Use colorblind-friendly palettes
2. **Resolution**: Export at 300+ DPI for publications
3. **Labels**: Include scale bars and north arrows
4. **Legends**: Clear class names and colors
5. **Comparison**: Side-by-side or difference maps
