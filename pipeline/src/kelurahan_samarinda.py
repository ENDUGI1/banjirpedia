"""
Kelurahan centroids for Samarinda, along the Karang Mumus / Mahakam corridor.

DIBI records are reported at kabupaten/kota granularity and local news usually
names a kelurahan, not a coordinate. We geocode to the kelurahan *centroid* and
flag every such point `precision: "kelurahan"` so the UI never implies GPS
accuracy it does not have.

Coordinates are approximate administrative centroids (lng, lat), good enough for
a labelled centroid marker and honest about it. If a future pass ingests the
official BPS kelurahan boundary polygons, replace this table with true centroids.
"""

from __future__ import annotations

# kelurahan -> (lng, lat, kecamatan)
KELURAHAN: dict[str, tuple[float, float, str]] = {
    "Temindung Permai": (117.1562, -0.4861, "Sungai Pinang"),
    "Sungai Pinang Dalam": (117.1748, -0.4779, "Sungai Pinang"),
    "Mugirejo": (117.1852, -0.4703, "Sungai Pinang"),
    "Gunung Lingai": (117.1701, -0.4622, "Sungai Pinang"),
    "Bandara": (117.1566, -0.4553, "Sungai Pinang"),
    "Sidodadi": (117.1451, -0.4942, "Samarinda Ulu"),
    "Dadi Mulya": (117.1402, -0.4884, "Samarinda Ulu"),
    "Air Hitam": (117.1352, -0.4783, "Samarinda Ulu"),
    "Gunung Kelua": (117.1522, -0.4703, "Samarinda Ulu"),
    "Jawa": (117.1481, -0.4901, "Samarinda Ulu"),
    "Sempaja Selatan": (117.1503, -0.4552, "Samarinda Utara"),
    "Sempaja Utara": (117.1552, -0.4452, "Samarinda Utara"),
    "Lempake": (117.1702, -0.4301, "Samarinda Utara"),
    "Sungai Siring": (117.2001, -0.3902, "Samarinda Utara"),
    "Pelita": (117.1602, -0.5001, "Samarinda Ilir"),
    "Sidomulyo": (117.1682, -0.4922, "Samarinda Ilir"),
    "Sungai Dama": (117.1651, -0.5052, "Samarinda Ilir"),
    "Selili": (117.1622, -0.4972, "Samarinda Ilir"),
    "Pasar Pagi": (117.1531, -0.5051, "Samarinda Kota"),
    "Bugis": (117.1551, -0.5022, "Samarinda Kota"),
    "Karang Mumus": (117.1601, -0.5031, "Samarinda Kota"),
    "Loa Bakung": (117.0952, -0.5052, "Sungai Kunjang"),
    "Karang Asam Ulu": (117.1201, -0.4952, "Sungai Kunjang"),
    "Loa Buah": (117.1002, -0.5152, "Sungai Kunjang"),
    "Rapak Dalam": (117.1352, -0.5202, "Loa Janan Ilir"),
    "Simpang Tiga": (117.1152, -0.5352, "Loa Janan Ilir"),
}


def centroid(name: str) -> tuple[float, float, str] | None:
    """Return (lng, lat, kecamatan) for a kelurahan, or None if unknown."""
    return KELURAHAN.get(name.strip())


def known_names() -> list[str]:
    return sorted(KELURAHAN)
