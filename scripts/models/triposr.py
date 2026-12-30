"""Offline TripoSR inference. Use only a verified local model and DINO config."""
import hashlib
import os
from pathlib import Path
import sys
import types
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2] / ".model-work" / "local"
os.environ.update(HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1",
                  U2NET_HOME=str(ROOT), NUMBA_CACHE_DIR=str(ROOT / "jit"))
sys.path.insert(0, str(ROOT / "TripoSR-main"))
import numpy as np
from PIL import Image, ImageOps
import torch
from skimage.measure import marching_cubes
from omegaconf import OmegaConf

torch.set_num_threads(min(6, max(1, (os.cpu_count() or 2) // 2)))

# Upstream expects torchmcubes to return coordinates in reverse axis order.
def surface(volume, level):
    verts, faces, _, _ = marching_cubes(volume.cpu().numpy(), level=level)
    return torch.from_numpy(verts[:, ::-1].copy()), torch.from_numpy(faces.copy()).long()

adapter = types.ModuleType("torchmcubes")
adapter.marching_cubes = surface
sys.modules["torchmcubes"] = adapter
from tsr.system import TSR
from tsr.utils import resize_foreground
import tsr.models.tokenizers.image as tokenizer


def local_config(repo_id, filename):
    if (repo_id, filename) != ("facebook/dino-vitb16", "config.json"):
        raise ValueError("Unexpected encoder configuration")
    return str(ROOT / "dino.json")


def load():
    checkpoint = ROOT / "verified.ckpt"
    if not checkpoint.exists():
        checkpoint = ROOT / "model.ckpt"
    with checkpoint.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != "429e2c6b22a0923967459de24d67f05962b235f79cde6b032aa7ed2ffcd970ee":
            raise ValueError("Checkpoint integrity check failed")
    cfg = OmegaConf.load(ROOT / "config.yaml")
    OmegaConf.resolve(cfg)
    with patch.object(tokenizer, "hf_hub_download", local_config):
        model = TSR(cfg)
    state = torch.load(checkpoint, map_location="cpu", weights_only=True)
    model.load_state_dict(state)
    model.renderer.set_chunk_size(32768)
    return model.eval()


def prepare(source):
    im = ImageOps.exif_transpose(Image.open(source)).convert("RGBA")
    if im.getchannel("A").getextrema()[0] == 255:
        import rembg
        session = rembg.new_session("u2netp", providers=["CPUExecutionProvider"])
        im = rembg.remove(im, session=session)
    if im.getchannel("A").getbbox() is None:
        raise ValueError("No foreground")
    im = resize_foreground(im, 0.85)
    canvas = Image.new("RGB", im.size, (128, 128, 128))
    canvas.paste(im, mask=im.getchannel("A"))
    return canvas


if __name__ == "__main__":
    with torch.inference_mode():
        image = prepare(sys.argv[1])
        model = load()
        codes = model([image], device="cpu")
        mesh = model.extract_mesh(codes, True, resolution=128)[0]
        if mesh.is_empty or not np.isfinite(mesh.vertices).all():
            raise ValueError("Reconstruction failed")
        mesh.fix_normals()
        mesh.export(sys.argv[2], file_type="glb")
        print(len(mesh.vertices), "vertices", len(mesh.faces), "triangles")

