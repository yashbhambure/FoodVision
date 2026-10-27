import os

_HERE = os.path.dirname(os.path.abspath(__file__))
_ROOT = os.path.dirname(os.path.dirname(_HERE))  # project root
base = os.path.join(_ROOT, "data", "food-101", "food-101")
images_dir = os.path.join(base, "images")
meta_dir = os.path.join(base, "meta")

print("Classes:", len(os.listdir(images_dir)))
print("apple_pie images:", len(os.listdir(os.path.join(images_dir, "apple_pie"))))
print("train.txt lines:", sum(1 for _ in open(os.path.join(meta_dir, "train.txt"))))
print("test.txt lines:", sum(1 for _ in open(os.path.join(meta_dir, "test.txt"))))