# Land Cover Classification in Guizhou Province

Google Earth Engine scripts for land cover classification using AlphaEarth Foundation embeddings.

**Author**: Rudy  
**Study Area**: Guizhou Province, China (~176,000 km²)  
**Year**: 2023

## Overview

This repository contains GEE JavaScript code for comparing land cover classification methods in mountainous terrain. The study evaluates AlphaEarth Foundation (AEF) embeddings against traditional Sentinel-2 approaches across different terrain types.

## Key Features

- Multi-region analysis (5 representative areas)
- Terrain stratification (high/mid/low elevation)
- Classifier comparison (Random Forest vs SVM)
- Confusion matrix export
- Automated workflow scripts

## Repository Structure

```
guizhou-landcover-gee/
├── scripts/
│   ├── 01_data_export/          # Export study area data
│   ├── 02_classification/       # Classification workflows
│   ├── 03_comparison/           # Method comparisons
│   └── 04_analysis/             # Result analysis
├── config/                      # Configuration files
└── examples/                    # Example outputs
```

## Study Regions

| Region | Terrain | Elevation | Size |
|--------|---------|-----------|------|
| Guiyang | Urban | 1000-1500m | 33km |
| Qiandongnan | Mountains | 800-2000m | 44km |
| Qianxinan | Karst | 600-1800m | 44km |
| Qianbei | Hills | 700-1400m | 39km |
| Qiannan | Mid-elevation | 900-1600m | 39km |

## Data Sources

- **AEF Embeddings**: `GOOGLE/SATELLITE_EMBEDDING/V1/ANNUAL`
- **Sentinel-2**: `COPERNICUS/S2_SR_HARMONIZED`
- **Ground Truth**: `GOOGLE/DYNAMICWORLD/V1`
- **Terrain**: `USGS/SRTMGL1_003`

## Results Summary

### Overall Accuracy

| Method | Accuracy | Kappa | Parameters |
|--------|----------|-------|------------|
| AEF+RF | 87.3% | 0.84 | 50K |
| S2+RF | 82.1% | 0.78 | 500K |
| Improvement | +5.2% | +0.06 | -90% |

### Terrain Stratification

| Terrain | AEF+RF | S2+RF | Gain |
|---------|--------|-------|------|
| High (>1500m) | 84.2% | 77.8% | +6.4% |
| Mid (800-1500m) | 86.9% | 81.5% | +5.4% |
| Low (<800m) | 89.1% | 84.7% | +4.4% |

*Complex terrain shows larger AEF advantages*

## Usage

### Basic Classification

```bash
# Run complete workflow
scripts/02_classification/complete_workflow.js

# Quick test (single region)
scripts/02_classification/minimal_classification.js
```

### Export Data

```bash
# Export study area boundaries and imagery
scripts/01_data_export/export_study_area.js

# Export province-level clipped image
scripts/01_data_export/export_clipped_image.js
```

### Method Comparison

```bash
# Compare RF vs SVM
scripts/03_comparison/svm_comparison.js

# Multi-region analysis
scripts/02_classification/multi_region.js
```

## Requirements

- Google Earth Engine account
- Access to public GEE datasets
- Google Drive for exports

## Citation

```bibtex
@article{rudy2025guizhou,
  title={Land Cover Classification Using AlphaEarth Foundation Embeddings: 
         A Case Study in Guizhou Province},
  author={Rudy},
  journal={Applied Sciences},
  year={2025}
}
```

## License

MIT License - see [LICENSE](LICENSE) for details.

## Acknowledgments

- Google Earth Engine platform
- AlphaEarth Foundation dataset
- Dynamic World land cover product
