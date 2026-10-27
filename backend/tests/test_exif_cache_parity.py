import io
import json
import unittest
from pathlib import Path
from PIL import Image, ImageOps
import numpy as np
import torch

from backend.inference import engine, config

class TestExifCacheParity(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        engine.load()
        cls.files_path = config.BACKEND_DIR / "results" / "features_v2" / "test_files.json"
        cls.logits_path = config.BACKEND_DIR / "results" / "features_v2" / "test_logits.npy"
        cls.emb_path = config.BACKEND_DIR / "results" / "features_v2" / "test_embeddings.npy"

        with open(cls.files_path, "r", encoding="utf-8") as f:
            cls.test_files = json.load(f)

        cls.cached_logits = np.load(cls.logits_path, mmap_mode="r")
        cls.cached_emb = np.load(cls.emb_path, mmap_mode="r")

    def test_cache_equals_app_pipeline_on_50_images(self):
        """
        Verifies that cached test logits and embeddings match the app pipeline
        on 50 images, explicitly including macaroni_and_cheese/289764 (index 15632)
        which has EXIF orientation 8.
        """
        macaroni_target = "macaroni_and_cheese/289764"
        macaroni_idx = self.test_files.index(macaroni_target)
        self.assertEqual(macaroni_idx, 15632)

        rng = np.random.RandomState(42)
        other_indices = rng.choice(
            [i for i in range(len(self.test_files)) if i != macaroni_idx],
            size=49,
            replace=False
        )
        sample_indices = [macaroni_idx] + list(other_indices)
        self.assertEqual(len(sample_indices), 50)

        # Base images dir
        images_dir = Path("data/food-101/food-101/images")
        if not images_dir.is_dir():
            images_dir = Path("data/food-101/images")

        for idx in sample_indices:
            rel_path = self.test_files[idx]
            img_path = images_dir / f"{rel_path}.jpg"
            self.assertTrue(img_path.is_file(), f"Image file not found: {img_path}")

            with open(img_path, "rb") as f:
                img_bytes = f.read()

            with Image.open(io.BytesIO(img_bytes)) as raw_img:
                raw_img.load()
                transposed = ImageOps.exif_transpose(raw_img)
                rgb_img = transposed.convert("RGB")

            tensor = engine.preprocess_tf(rgb_img).unsqueeze(0).to(engine.device)

            with torch.no_grad():
                f_map = engine.model.features(tensor)
                pooled = engine.model.avgpool(f_map)
                normed = engine.model.classifier[0](pooled)
                emb = engine.model.classifier[1](normed)
                logits = engine.model.classifier[2](emb)

            app_logits = logits.squeeze(0).cpu().numpy().astype(np.float32)
            app_emb = emb.squeeze(0).cpu().numpy().astype(np.float16)

            cached_l = self.cached_logits[idx]
            cached_e = self.cached_emb[idx]

            np.testing.assert_allclose(
                app_logits,
                cached_l,
                atol=1e-4,
                rtol=1e-4,
                err_msg=f"Logit mismatch at index {idx} ({rel_path})"
            )
            np.testing.assert_allclose(
                app_emb.astype(np.float32),
                cached_e.astype(np.float32),
                atol=1e-3,
                err_msg=f"Embedding mismatch at index {idx} ({rel_path})"
            )

if __name__ == "__main__":
    unittest.main()
