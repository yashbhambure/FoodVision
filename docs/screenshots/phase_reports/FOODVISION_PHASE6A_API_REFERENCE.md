# FOODVISION AI — PHASE 6A API REFERENCE
## Multi-Food Recognition & Detection Specification (Version 3.0)

**Document ID:** `FOODVISION-PHASE6A-API-2026-V1`  
**Base URL:** `http://127.0.0.1:8000` (or configured server origin)  
**API Prefix:** `/api/v3/recognition`  
**Authentication:** Local single-user (`default_user`), no credentials required  
**Status:** ACTIVE & PRODUCTION READY  

---

## 1. ENDPOINTS SUMMARY

| Method | Endpoint | Description | Consumes | Produces |
|:---|:---|:---|:---|:---|
| `POST` | `/api/v3/recognition/detect` | Detect multiple food objects and establish food inventory | `multipart/form-data` | `application/json` |
| `POST` | `/api/v3/recognition/classify` | Direct whole-image Food-101 classification | `multipart/form-data` | `application/json` |
| `GET` | `/api/v3/recognition/models` | Get metadata and status for active detector and classifier | None | `application/json` |

---

## 2. ENDPOINT DETAILS

### 2.1 Multi-Food Object Detection

`POST /api/v3/recognition/detect`

Runs lightweight YOLOv8n object detection on the uploaded image. Automatically applies target filtering, extracts bounding box crops, performs fine-grained ConvNeXt-Tiny classification, and returns normalized and pixel coordinates.

#### Query Parameters

| Parameter | Type | Required | Default | Range | Description |
|:---|:---:|:---:|:---:|:---:|:---|
| `confidence_threshold` | `float` | No | `0.25` | `[0.05, 0.95]` | Minimum detector confidence required to accept a bounding box |
| `iou_threshold` | `float` | No | `0.45` | `[0.10, 0.90]` | Non-Maximum Suppression (NMS) intersection-over-union threshold |
| `classify_crops` | `bool` | No | `true` | `true/false` | Whether to refine detected crops with ConvNeXt-Tiny Food-101 classifier |

#### Request Body (`multipart/form-data`)

- `file`: Raw image binary stream (`image/jpeg`, `image/png`, `image/webp`). Max file size: 15 MB.

#### Successful Response (`200 OK`)

```json
{
  "model_name": "YOLOv8n-FoodVision-Hybrid",
  "model_version": "3.0.0",
  "checkpoint_sha256": "F59B3D833E2FF32E194B5BB8E08D211DC7C5BDF144B90D2C8412C47CCFC83B36",
  "image_dimensions": {
    "width": 960,
    "height": 640
  },
  "detections_count": 3,
  "detections": [
    {
      "detection_id": "det_0",
      "label": "Pizza",
      "confidence": 0.9482,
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
      "fine_grained_class": "Pizza",
      "fine_grained_confidence": 0.9482,
      "area_percentage": 17.59
    },
    {
      "detection_id": "det_1",
      "label": "Hamburger",
      "confidence": 0.7881,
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
      "fine_grained_class": "Hamburger",
      "fine_grained_confidence": 0.8124,
      "area_percentage": 16.23
    }
  ],
  "food_inventory": [
    "Hamburger",
    "Pizza"
  ],
  "processing_time_ms": 366.67,
  "is_fallback": false,
  "fallback_reason": null
}
```

#### Fallback Response (`200 OK`)

When no food objects meet the confidence threshold:
```json
{
  "model_name": "ConvNeXt-Tiny-Fallback",
  "model_version": "2.0.0",
  "checkpoint_sha256": "08D362A43830090F8729ECB341BF6A6414BCDD01CA8EE69FB69D0B730F7F4753",
  "image_dimensions": {
    "width": 640,
    "height": 480
  },
  "detections_count": 1,
  "detections": [
    {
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
      "fine_grained_class": "Macarons",
      "fine_grained_confidence": 0.0389,
      "area_percentage": 100.0
    }
  ],
  "food_inventory": [
    "Macarons"
  ],
  "processing_time_ms": 511.76,
  "is_fallback": true,
  "fallback_reason": "No food bounding boxes detected above threshold"
}
```

---

### 2.2 Direct V3 Food Classification

`POST /api/v3/recognition/classify`

Executes direct whole-image classification through the ConvNeXt-Tiny production model under the v3 unified schema contract.

#### Request Body (`multipart/form-data`)

- `file`: Raw image binary stream.

#### Response (`200 OK`)

```json
{
  "model_name": "ConvNeXt-Tiny",
  "predicted_class": "Pizza",
  "confidence_percentage": 94.82,
  "top_predictions": [
    {
      "rank": 1,
      "class_name": "Pizza",
      "confidence": 0.9482,
      "percentage": "94.8%"
    },
    {
      "rank": 2,
      "class_name": "Lasagna",
      "confidence": 0.0182,
      "percentage": "1.8%"
    }
  ],
  "processing_time_ms": 232.14
}
```

---

### 2.3 Model Inventory & Health Metadata

`GET /api/v3/recognition/models`

Returns operational status, model versions, device assignments, and SHA-256 verification hashes for all active recognition engines.

#### Response (`200 OK`)

```json
{
  "detector": {
    "model_id": "foodvision_detector_v3",
    "name": "YOLOv8n Food Detector",
    "role": "multi_food_object_detection",
    "version": "3.0.0",
    "checkpoint_sha256": "F59B3D833E2FF32E194B5BB8E08D211DC7C5BDF144B90D2C8412C47CCFC83B36",
    "device": "cpu",
    "classes_count": 16,
    "status": "available"
  },
  "classifier": {
    "model_id": "foodvision_classifier_v2",
    "name": "ConvNeXt-Tiny Food-101 Classifier",
    "role": "fine_grained_classification_and_fallback",
    "version": "2.0.0",
    "checkpoint_sha256": "08D362A43830090F8729ECB341BF6A6414BCDD01CA8EE69FB69D0B730F7F4753",
    "device": "cpu",
    "classes_count": 101,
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
| `422 Unprocessable Entity` | Corrupt or invalid stream | File data cannot be decoded by Pillow | `{"detail": "Corrupt or unreadable image upload"}` |
| `500 Internal Server Error` | Model execution error | Unhandled runtime exception in inference | `{"detail": "Internal inference error: <message>"}` |

