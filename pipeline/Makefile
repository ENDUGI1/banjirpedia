# Banjirpedia data pipeline — reproducible with `make all`.
# Raw inputs are re-fetchable and gitignored; processed GeoJSON is committed
# into apps/web/public/data and served statically.

PYTHON ?= python
SRC := src

.PHONY: all events hazard install clean

all: events hazard

install:
	$(PYTHON) -m pip install -r requirements.txt

# Steps 01–02: historical flood points → events.geojson
events:
	$(PYTHON) $(SRC)/01_fetch_dibi.py
	$(PYTHON) $(SRC)/02_clean_events.py

# Step 03: DEMNAS elevation heuristic → hazard.geojson
hazard:
	$(PYTHON) $(SRC)/03_hazard_zones.py

clean:
	rm -rf data/raw/*
