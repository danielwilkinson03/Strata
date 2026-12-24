"""Makes a saved model smaller without changing how it looks.

Blender writes directions, picture positions and bone shares as long decimal numbers. Short whole numbers are
exact enough for them and take a quarter of the room. The app's model loader reads both kinds.
"""
import json
import struct

import numpy as np

BYTE, UBYTE, USHORT, FLOAT = 5120, 5121, 5123, 5126
VERTICES = 34962


def _short(name, a):
    """The smaller numbers, their kind, and bytes for each vertex. None leaves them alone."""
    if name == "NORMAL":
        a = a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9)
        out = np.zeros((len(a), 4), np.int8)
        out[:, :3] = np.round(a * 127)
        return out, BYTE
    if name.startswith("TEXCOORD") and a.min() >= 0 and a.max() <= 1:
        return np.round(a * 65535).astype("<u2"), USHORT
    if name.startswith("WEIGHTS"):
        out = np.round(a * 255).astype(int)
        # The shares have to add up exactly, so the largest takes the rounding.
        out[np.arange(len(a)), out.argmax(1)] += 255 - out.sum(1)
        return out.astype(np.uint8), UBYTE
    return None


def slim(path):
    with open(path, "rb") as f:
        data = f.read()
    size = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20 : 20 + size])
    body = data[28 + size :]
    views, accessors = doc["bufferViews"], doc["accessors"]
    chunks = [body[v.get("byteOffset", 0) :][: v["byteLength"]] for v in views]
    shared = [a.get("bufferView") for a in accessors]
    done = set()
    for mesh in doc["meshes"]:
        for part in mesh["primitives"]:
            for name, i in part["attributes"].items():
                a = accessors[i]
                view = a.get("bufferView")
                if i in done or view is None or a["componentType"] != FLOAT or shared.count(view) > 1 or a.get("byteOffset"):
                    continue
                if views[view].get("byteStride"):
                    continue
                wide = {"VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]]
                small = _short(name, np.frombuffer(chunks[view], "<f4").reshape(-1, wide))
                if small is None:
                    continue
                done.add(i)
                numbers, kind = small
                chunks[view] = numbers.tobytes()
                a.update(componentType=kind, normalized=True)
                a.pop("min", None)
                a.pop("max", None)
                views[view].update(byteStride=4, target=VERTICES)
    if not done:
        return
    for key in ("extensionsUsed", "extensionsRequired"):
        doc[key] = sorted({*doc.get(key, []), "KHR_mesh_quantization"})
    out = b""
    for v, c in zip(views, chunks):
        v.update(byteOffset=len(out), byteLength=len(c))
        out += c + b"\0" * (-len(c) % 4)
    doc["buffers"][0]["byteLength"] = len(out)
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(out)))
        f.write(struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(out), b"BIN\0") + out)
