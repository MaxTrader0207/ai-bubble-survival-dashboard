"""data/*.json 的讀寫：每個元素一行，方便在 GitHub 上看差異與手動修改。"""
import json, pathlib
DATA = pathlib.Path(__file__).resolve().parent.parent / "data"
_c = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))

def load(name):
    return json.loads((DATA / (name + ".json")).read_text(encoding="utf-8"))

def _pretty(v):
    if isinstance(v, list):
        return "[\n" + ",\n".join("  " + _c(x) for x in v) + "\n ]"
    if isinstance(v, dict):
        return "{\n" + ",\n".join("  " + _c(k) + ": " + _c(x) for k, x in v.items()) + "\n }"
    return _c(v)

def dump(name, obj):
    if isinstance(obj, dict):
        txt = "{\n" + ",\n".join(" " + _c(k) + ": " + _pretty(x) for k, x in obj.items()) + "\n}\n"
    else:
        txt = "[\n" + ",\n".join(" " + _c(x) for x in obj) + "\n]\n"
    (DATA / (name + ".json")).write_text(txt, encoding="utf-8")
