"""Import fixed GitHub snapshots. Optional argument: directory of cached <slug>.tar.gz archives."""
import json
from pathlib import Path, PurePosixPath
import subprocess
import sys
import tarfile
import tempfile
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
PROJECTS = json.loads((ROOT / "src/app/godot-assets/projects.json").read_text())
SOUNDS = {".mp3", ".ogg", ".wav"}
MEDIA = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".glb"} | SOUNDS
NOTICES = {"license", "license.md", "license.txt", "unlicense", "readme.md", "credits.txt",
           "contributors.txt", "audio/license.md", "data/db/credits.json"}


def import_project(project, cache):
    slug, repo, rev = project["slug"], project["repo"], project["rev"]
    archive = cache / (slug + ".tar.gz")
    if not archive.exists():
        subprocess.run(["curl", "-fLsS", "--retry", "3", "-o", str(archive),
                        f"https://codeload.github.com/{repo}/tar.gz/{rev}"], check=True)
    out = ROOT / "public/godot-media" / slug
    assets, notices = [], []
    with tarfile.open(archive) as source:
        for item in source:
            if not item.isfile():
                continue
            parent, _, name = item.name.partition("/")
            path = PurePosixPath(name)
            if not parent.endswith("-" + rev) or path.is_absolute() or ".." in path.parts:
                raise ValueError(item.name)
            suffix = path.suffix.lower()
            if name.lower() in NOTICES:
                local = "notes/" + name + ".txt"
                notices.append({"path": name, "file": local})
            elif (suffix in MEDIA or (slug == "match3-pets" and name.startswith("assets/textures/cats/") and suffix == ".svg")) and not (
                {"addons", "tools", ".godot", ".github", "raw_assets", "linux"} & set(path.parts)
            ):
                local = "files/" + name
                assets.append(name)
            else:
                continue
            data = source.extractfile(item).read()
            if data.startswith(b"version https://git-lfs.github.com"):
                raise ValueError("Git LFS pointer: " + name)
            if suffix == ".svg":
                for el in ElementTree.fromstring(data).iter():
                    if el.tag.split("}")[-1] not in {"svg", "path"} or any(
                        k.lower().startswith("on") or "href" in k.lower() or "url(" in v.lower()
                        for k, v in el.attrib.items()
                    ):
                        raise ValueError("Unexpected SVG content: " + name)
            target = out / local
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
    assert project["lead"] in assets and notices and assets
    assets.sort(key=lambda p: (p != project["lead"], PurePosixPath(p).suffix.lower() in SOUNDS, p.casefold(), p))
    manifest = dict(repo=repo, revision=rev, files=assets, notices=sorted(notices, key=lambda n: n["path"]))
    (out / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")
    print(slug, len(assets), flush=True)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp:
        for project in PROJECTS:
            import_project(project, Path(sys.argv[1] if len(sys.argv) > 1 else temp))
