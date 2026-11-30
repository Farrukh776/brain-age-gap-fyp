"""Check that local FYP-I files are identical to the ones the reported results came from.

    python -m src.utils.fingerprint            # key tables, features, predictions, results
    python -m src.utils.fingerprint --scans    # also every preprocessed scan the models use

Compares SHA-256 fingerprints with configs/fingerprints.yaml (docs/REPRODUCIBILITY.md says how
they were checked). For the scans, one combined fingerprint is computed over the sorted list of
"<image_id>:<sha256 of the .nii.gz>" for the 2,489 scans in verify_processed.load_scans(), so no
ID is written anywhere. Prints file names and OK / DIFFERENT / MISSING only.
"""
import argparse
import hashlib
from pathlib import Path

import yaml

CONFIG = Path("configs/fingerprints.yaml")


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def scans_fingerprint(processed: Path) -> tuple:
    from src.preprocessing.verify_processed import load_scans
    ids = sorted(int(i) for i in load_scans()["image_id"])
    lines = "\n".join(f"{i}:{sha256(processed / f'{i}.nii.gz')}" for i in ids)
    return len(ids), hashlib.sha256(lines.encode()).hexdigest()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--scans", action="store_true", help="also fingerprint the processed scans")
    args = parser.parse_args()
    cfg = yaml.safe_load(CONFIG.read_text())
    bad = 0
    for rel, expected in cfg["files"].items():
        p = Path(rel)
        if not p.exists():
            print(f"MISSING    {rel}")
            bad += 1
            continue
        ok = sha256(p).startswith(expected)
        bad += not ok
        print(f"{'OK' if ok else 'DIFFERENT':10s} {rel}")
    if args.scans:
        pre = yaml.safe_load(open(cfg["preprocessing_config"]))
        n, digest = scans_fingerprint(Path(pre["paths"]["out_dir"]))
        exp = cfg["processed_scans"]
        ok = n == exp["n"] and digest.startswith(exp["sha256"])
        bad += not ok
        print(f"{'OK' if ok else 'DIFFERENT':10s} processed scans ({n}, combined fingerprint)")
    print("all identical" if bad == 0 else f"{bad} file(s) differ or are missing")


if __name__ == "__main__":
    main()
