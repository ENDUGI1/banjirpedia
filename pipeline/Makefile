# Banjirpedia data pipeline — reproducible with `make all`.
# Everything runs inside pipeline/.venv; nothing touches the global Python.
# Downloads are cached in data/raw (gitignored); outputs land in
# apps/web/public/data/samarinda and are committed.

VENV   := .venv
PYTHON := $(if $(wildcard $(VENV)/Scripts/python.exe),$(VENV)/Scripts/python,$(VENV)/bin/python)
SRC    := src

.PHONY: all install geography bpbd events hazard rainfall clean

all: geography events hazard rainfall

install:
	python -m venv $(VENV)
	$(PYTHON) -m pip install -r requirements.txt

# 00 — kelurahan boundaries + rivers (OpenStreetMap)
geography:
	$(PYTHON) $(SRC)/00_fetch_osm.py

# 01 — re-extract flood rows from BPBD's PDFs (evidence for manual curation)
bpbd:
	$(PYTHON) $(SRC)/01_extract_bpbd.py

# 02 — curated, sourced events → events.geojson
events: geography
	$(PYTHON) $(SRC)/02_build_events.py

# 03 — HAND hazard zones (Copernicus DEM + OSM rivers)
hazard: events
	$(PYTHON) $(SRC)/03_hazard_zones.py

# 04 — rainfall history (Open-Meteo / ERA5)
rainfall: events
	$(PYTHON) $(SRC)/04_rainfall.py

clean:
	rm -rf data/raw/*
