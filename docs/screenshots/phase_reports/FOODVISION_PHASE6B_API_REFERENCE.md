# FOODVISION AI — PHASE 6B API REFERENCE
## Food Segmentation & Visual Isolation Specification (Version 3.0)

**Document ID:** `FOODVISION-PHASE6B-API-2026-V1`  
**Base URL:** `http://127.0.0.1:8000` (or configured server origin)  
**API Prefix:** `/api/v3/segmentation`  
**Authentication:** Local single-user (`default_user`), no credentials required  
**Status:** ACTIVE & PRODUCTION READY  

---

## 1. ENDPOINTS SUMMARY

| Method | Endpoint | Description | Consumes | Produces |
|:---|:---|:---|:---|:---|
| `POST` | `/api/v3/segmentation/predict` | Segment food items, isolate pixel boundaries, and return SVG polygon points | `multipart/form-data` | `application/json` |
| `GET` | `/api/v3/segmentation/models` | Retrieve metadata, checkpoint hashes, and quality classifications for segmentation models | None | `application/json` |

---

## 2. ENDPOINT DETAILS

### 2.1 Food Region Segmentation & Visual Isolation

`POST /api/v3/segmentation/predict`

Executes instance segmentation on the uploaded food photograph using `YOLOv8n-seg`. Isolates distinct food instances, generates decimated normalized polygon vertices, outputs pre-formatted SVG polygon strings, performs fine-grained ConvNeXt-Tiny crop refinement, and computes mask area percentages.

#### Query Parameters

| Parameter | Type | Required | Default | Range | Description |
|:---|:---:|:---:|:---:|:---:|:---|
| `confidence_threshold` | `float` | No | `0.25` | `[0.05, 0.95]` | Minimum segmenter confidence required to accept a food region |
| `iou_threshold` | `float` | No | `0.45` | `[0.10, 0.90]` | Non-Maximum Suppression (NMS) intersection-over-union threshold |
| `classify_crops` | `bool` | No | `true` | `true/false` | Whether to refine detected crops with ConvNeXt-Tiny Food-101 classifier |
| `generate_png_overlay` | `bool` | No | `false` | `true/false` | Whether to render and return an optional base64-encoded transparent RGBA mask PNG |

#### Request Body (`multipart/form-data`)

- `file`: Raw image binary stream (`image/jpeg`, `image/png`, `image/webp`). Max file size: 15 MB.

#### Successful Response (`200 OK`)

```json
{
  "model_name": "YOLOv8n-Seg-FoodVision-Hybrid",
  "model_version": "3.0.0",
  "checkpoint_sha256": "A7CD8F929E1903D78A12A48EFECAB430209F18DC46CB96C3599A5980C63C423C",
  "image_dimensions": {
    "width": 960,
    "height": 640
  },
  "regions_count": 2,
  "regions": [
    {
      "region_id": "seg_0",
      "detection_id": "det_0",
      "label": "Pizza",
      "confidence": 0.9692,
      "box_normalized": {
        "x1": 0.0208,
        "y1": 0.0312,
        "x2": 0.4583,
        "y2": 0.4688
      },
      "box_pixels": {
        "x1": 20,
        "y1": 20,
        "x2": 440,
        "y2": 300,
        "width": 420,
        "height": 280
      },
      "polygon_normalized": [
        [0.0825, 0.0412],
        [0.2104, 0.0312],
        [0.3802, 0.0754],
        [0.4485, 0.2215],
        [0.3912, 0.4421],
        [0.1542, 0.4612],
        [0.0321, 0.3125]
      ],
      "polygon_svg_points": "82.5,41.2 210.4,31.2 380.2,75.4 448.5,221.5 391.2,442.1 154.2,461.2 32.1,312.5",
      "points_count": 72,
      "area_percentage": 15.1,
      "fine_grained_class": "Pizza",
      "fine_grained_confidence": 0.9692,
      "color_hex": "#10B981"
    },
    {
      "region_id": "seg_1",
      "detection_id": "det_1",
      "label": "Hamburger",
      "confidence": 0.6561,
      "box_normalized": {
        "x1": 0.5000,
        "y1": 0.0312,
        "x2": 0.9583,
        "y2": 0.4688
      },
      "box_pixels": {
        "x1": 480,
        "y1": 20,
        "x2": 920,
        "y2": 300,
        "width": 440,
        "height": 280
      },
      "polygon_normalized": [
        [0.5210, 0.0512],
        [0.8921, 0.0425],
        [0.9452, 0.2812],
        [0.8214, 0.4521],
        [0.5102, 0.4215]
      ],
      "polygon_svg_points": "521.0,51.2 892.1,42.5 945.2,281.2 821.4,452.1 510.2,421.5",
      "points_count": 86,
      "area_percentage": 12.37,
      "fine_grained_class": "Hamburger",
      "fine_grained_confidence": 0.7812,
      "color_hex": "#06B6D4"
    }
  ],
  "food_inventory": [
    "Hamburger",
    "Pizza"
  ],
  "overlay_png_base64": null,
  "processing_time_ms": 501.95,
  "is_fallback": false,
  "fallback_reason": null
}
```

#### Fallback Response (`200 OK`)

When no food masks exceed the threshold:
```json
{
  "model_name": "ConvNeXt-Tiny-Fallback",
  "model_version": "2.0.0",
  "checkpoint_sha256": "08D362A43830090F8729ECB341BF6A6414BCDD01CA8EE69FB69D0B730F7F4753",
  "image_dimensions": {
    "width": 640,
    "height": 480
  },
  "regions_count": 1,
  "regions": [
    {
      "region_id": "seg_fallback_1",
      "detection_id": "det_fallback_1",
      "label": "Macarons",
      "confidence": 0.0389,
      "box_normalized": {
        "x1": 0.0,
        "y1": 0.0,
        "x2": 1.0,
        "y2": 1.0
      },
      "box_pixels": {
        "x1": 0,
        "y1": 0,
        "x2": 640,
        "y2": 480,
        "width": 640,
        "height": 480
      },
      "polygon_normalized": [
        [0.0, 0.0],
        [1.0, 0.0],
        [1.0, 1.0],
        [0.0, 1.0]
      ],
      "polygon_svg_points": "0,0 1000,0 1000,1000 0,1000",
      "points_count": 4,
      "area_percentage": 100.0,
      "fine_grained_class": "Macarons",
      "fine_grained_confidence": 0.0389,
      "color_hex": "#10B981"
    }
  ],
  "food_inventory": [
    "Macarons"
  ],
  "overlay_png_base64": null,
  "processing_time_ms": 335.89,
  "is_fallback": true,
  "fallback_reason": "No food masks found above threshold"
}
```

---

### 2.2 Segmentation Models Metadata & Provenance

`GET /api/v3/segmentation/models`

Returns status, model version, device assignments, SHA-256 verification hashes, and quality classifications for all active segmentation models.

#### Response (`200 OK`)

```json
{
  "instance_segmenter": {
    "model_id": "foodvision_segmenter_v3",
    "name": "YOLOv8n-Seg Food Instance Segmenter",
    "role": "multi_food_visual_isolation_and_pixel_masks",
    "version": "3.0.0",
    "checkpoint_sha256": "A7CD8F929E1903D78A12A48EFECAB430209F18DC46CB96C3599A5980C63C423C",
    "device": "cpu",
    "classes_count": 16,
    "quality_classification": "validated_instance_segmenter",
    "status": "available"
  },
  "ingredient_baseline": {
    "model_id": "foodvision_ingredient_baseline_v1",
    "name": "MobileNetV3-Large + LR-ASPP Ingredient Baseline",
    "role": "semantic_ingredient_segmentation",
    "version": "1.0.0",
    "checkpoint_sha256": "CB440E6E01FA3CAE82AEDA6A514F1030BE2FE884C41571A3B9DD28E85D669DBA",
    "device": "cpu",
    "classes_count": 104,
    "quality_classification": "initialized_baseline",
    "status": "available"
  }
}
```

---

## 3. ERROR CODES & RESPONSES

| Status Code | Reason | Cause | Response Payload |
|:---:|:---|:---|:---|
| `400 Bad Request` | Unsupported file type | Uploaded file is not JPEG, PNG, or WebP | `{"detail": "Uploaded file must be a JPEG, PNG, or WebP image"}` |
| `413 Request Entity Too Large` | Oversized payload | Upload size exceeds 15 MB limit | `{"detail": "File size exceeds the 15 MB limit"}` |
| `422 Unprocessable Entity` | Corrupt or unreadable image | File data cannot be decoded by Pillow | `{"detail": "Corrupt or unreadable image upload"}` |
| `500 Internal Server Error` | Model execution error | Unhandled runtime exception in inference | `{"detail": "Segmentation failed: <message>"}` |

