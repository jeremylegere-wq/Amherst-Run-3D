# Geographic data attribution

The bundled `public/world/downtown.json` and generated regional sector data contain derived databases from Amherst Run, https://github.com/jeremylegere-wq/amherst-run/tree/34720da800c454ff1cad3612447b27c8c79a8eac.

- Map data © OpenStreetMap contributors. Original OpenStreetMap data and derivative database portions are licensed under the Open Database Licence (ODbL) 1.0: https://www.openstreetmap.org/copyright and https://opendatacommons.org/licenses/odbl/1-0/.
- Road data: Nova Scotia Road Network. Contains information licensed under the Open Government Licence – Nova Scotia: https://novascotia.ca/opendata/licence.asp.
- Building heights, roof shapes, ground and tree heights: Natural Resources Canada HRDEM LiDAR, survey NS-NSDNR_2020. Contains information licensed under the Open Government Licence – Canada: https://open.canada.ca/en/open-government-licence-canada.
- Original elevation data also cites Terrain Tiles (Mapzen; sources include NRCan CDEM and SRTM).

The downtown snapshot is included in source form; the regional database is reproducible from full hash-verified pinned upstream files using scripts/export_town.py and scripts/tile_world.mjs. The generated JSON and survey binaries are delivered as inspectable static files, so the geographic database is inspectable and redistributable under the applicable source-data terms. The source-provenance object is embedded in the data alongside the geometry. Separate code and procedural rendering textures are not geographic source data. No other application/game assets have been copied.
