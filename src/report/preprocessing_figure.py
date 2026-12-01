"""Before/after preprocessing figure for the FYP-I report and slides (step 10).

Run from the repo root:  python -m src.report.preprocessing_figure [--rank 9]

Ranks the 2,489 scans used by the models (standard single-start registration only) by template
correlation and takes the one at --rank (default 9: of the 12 best, the one whose brain edge fits
the template outline most closely by eye; 1 had cortex outside the outline), reruns the first preprocessing steps on its raw DICOMs,
and draws axial, coronal and sagittal slices: raw, after N4 bias correction, and the stored
preprocessed scan (affine-registered to MNI, cropped, normalised) with the template brain outline.
No image or subject ID is printed or drawn.

Writes outputs/figures/preprocessing_example.png only (local: it is an image of one ADNI scan).
"""
import argparse
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
import SimpleITK as sitk  # noqa: E402
import yaml  # noqa: E402

from src.preprocessing.preprocess import find_scan_folders, load_template, n4_correct, read_dicom, register  # noqa: E402
from src.preprocessing.verify_processed import load_scans  # noqa: E402

OUT = Path("outputs/figures/preprocessing_example.png")
INK, MUTED = "#0b0b0b", "#52514e"
RED = "#eb6834"


from src.report.flatten import flatten  # noqa: E402

def pick_scan(cfg: dict, rank: int = 9) -> int:
    qc = pd.read_csv(Path(cfg["paths"]["qc_dir"]) / "qc_metrics.csv")
    used = set(load_scans()["image_id"].astype(int))
    qc = qc[(qc["status"] == "ok") & (qc["registration"] == "single start") & qc["image_id"].isin(used)]
    qc = qc.drop_duplicates("image_id", keep="last")
    return int(qc.sort_values("template_correlation", ascending=False).iloc[rank - 1]["image_id"])


def raw_slices(image: sitk.Image, point):
    """Axial, coronal and sagittal slices of the unregistered scan through one physical point."""
    i, j, k = image.TransformPhysicalPointToIndex(point)
    arr = sitk.GetArrayFromImage(image)  # (z, y, x)
    return arr[k], arr[:, j, :], arr[:, :, i], image.GetSpacing()


def show(ax, img, aspect, outline=None, vrange=None, origin="lower"):
    lo, hi = vrange if vrange else np.percentile(img, [1, 99.5])
    ax.imshow(img, cmap="gray", origin=origin, vmin=lo, vmax=hi, aspect=aspect, interpolation="bilinear")
    if outline is not None:
        ax.contour(outline, levels=[0.5], colors=RED, linewidths=0.9, origin=origin)
    ax.set_xticks([])
    ax.set_yticks([])
    for side in ax.spines.values():
        side.set_visible(False)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--rank", type=int, default=9, help="rank by template correlation (1 = best)")
    args = parser.parse_args()
    cfg = yaml.safe_load(open("configs/preprocessing.yaml"))
    image_id = pick_scan(cfg, args.rank)
    folder = find_scan_folders(Path(cfg["paths"]["raw_scans"]))[image_id]
    raw = read_dicom(folder, cfg["steps"]["orient"])
    n4 = n4_correct(raw, cfg["steps"]["n4_shrink_factor"])

    template, mask, start = load_template(Path(cfg["paths"]["template_dir"]), cfg["output"]["shape"])
    brain = sitk.GetArrayFromImage(sitk.RegionOfInterest(mask, cfg["output"]["shape"], start)) > 0
    done = sitk.GetArrayFromImage(sitk.ReadImage(str(Path(cfg["paths"]["out_dir"]) / f"{image_id}.nii.gz")))
    mid = [s // 2 for s in done.shape]

    # The raw slices go through the same brain point as the processed slices: the registration
    # (rerun, deterministic) maps that template point back into the raw scan.
    transform = register(n4, template, mask)
    centre = template.TransformIndexToPhysicalPoint([int(a + m) for a, m in zip(start, mid[::-1])])
    point = transform.TransformPoint(centre)
    ax_raw, cor_raw, sag_raw, sp = raw_slices(raw, point)
    ax_n4, cor_n4, sag_n4, _ = raw_slices(n4, point)
    rows = [
        ("Axial", [(ax_raw, sp[1] / sp[0], None, None), (ax_n4, sp[1] / sp[0], None, None),
                   (done[mid[0]], 1, brain[mid[0]], (-2.5, 2.5))]),
        ("Coronal", [(cor_raw, sp[2] / sp[0], None, None), (cor_n4, sp[2] / sp[0], None, None),
                     (done[:, mid[1]], 1, brain[:, mid[1]], (-2.5, 2.5))]),
        ("Sagittal", [(sag_raw, sp[2] / sp[1], None, None), (sag_n4, sp[2] / sp[1], None, None),
                      (done[:, :, mid[2]], 1, brain[:, :, mid[2]], (-2.5, 2.5))]),
    ]
    titles = ["a  Raw T1 (as downloaded)", "b  After N4 bias correction",
              "c  Registered to MNI, cropped, normalised"]
    fig, axes = plt.subplots(3, 3, figsize=(7.4, 7.6))
    for r, (name, cells) in enumerate(rows):
        for c, (img, aspect, outline, vr) in enumerate(cells):
            show(axes[r, c], img, aspect, outline, vr, origin="upper" if r == 0 else "lower")
            if r == 0:
                axes[r, c].set_title(titles[c], loc="left", color=INK, fontsize=8.8)
        axes[r, 0].set_ylabel(name, color=MUTED, fontsize=9)
    fig.text(0.99, 0.01, "red line: MNI template brain outline (affine alignment; small edge mismatches expected)", ha="right", color=MUTED, fontsize=7.5)
    fig.tight_layout(h_pad=1.2, w_pad=0.6)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(OUT, dpi=300, bbox_inches="tight", facecolor="white")
    flatten(OUT)
    print(f"Saved {OUT}")


if __name__ == "__main__":
    main()
