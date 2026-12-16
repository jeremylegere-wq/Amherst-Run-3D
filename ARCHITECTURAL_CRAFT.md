# Milestone 10 — Crafted Amherst (v0.10.0)

This pass prioritises individually recognisable architecture while preserving the pinned geographic dataset. The runtime uses original procedural meshes, relief and surface materials; no reference photographs, third-party architecture models or artwork from other virtual-city experiences are embedded.

## The authored district

| Mapped identity | Updated model |
|---|---|
| Court House | Five-part symmetrical front, fan-detail arches, square and arched upper openings, stepped/classical door surround, layered cornice, inferred pitched roof and two chimney silhouettes. |
| Old Post Office | Nine-bay front and paired door composition, Gothic window relief, stone bands and contrasting trim, original four-faced clock tower, dormers, cupola and slate-toned roof. |
| First Baptist Church | Distinct paired circular turrets, steep roof profile, narrow and broad pointed openings, coloured glazing and vertical buttress relief. |
| Trinity-St. Stephen's United Church | Different square castellated tower with belfry openings, side buttresses, lancet-style coloured glazing and roof profile. |
| Dominion Building | Six full-height columns, layered capitals, entablature/frieze, rectangular windows, entrance canopy and parapet. |
| Station | Long masonry composition, arched openings, broad platform canopy with fascia and supports, existing source-based hipped roof and chimney details. |
| Dayle's Dept. Store | Three-level illustrative masonry composition, differentiated upper openings, ground-level shopfronts, muted awnings and existing source-name plaque. |
| County Museum (Grove Cottage) | Wood cladding, corner boards, classical entry interpretation, window trim and roof dormers, on the irregular mapped footprint. |

The six original heritage guide destinations remain; the two additional models use the existing named travel destinations. All eight are keyed by their exact inherited map labels. The source name is not a claim about current business occupancy. Ordinary near-LOD houses and commercial buildings also gain additional trim, transoms, mullions, base panels and sill details via a bounded facade-relative plan. Material changes soften overly uniform stone-course contrast.

## Architecture and geometry

- `src/heritage.ts` holds the individually composed originals and their colours, rough massing and roof parameters. Major forms survive mid-distance LOD. Fine detail is built at near LOD and batched into a small group of geometry and instance meshes.
- `src/landmark-roofs.ts` constructs a continuous roof surface over a triangulated source outline. Subdivided shared edges use the same height function, including around recesses. The distance field assigns higher elevations toward the interior and preserves eave altitude along the boundary. A fixed-resolution normalizer keeps the height scale consistent across tiers. This is a low-poly distance-field approximation, not a surveyed straight skeleton or a hand-measured roof.
- For selected inherited flat-roof landmark masses, a portion of the source height is interpreted as roof rise rather than a flat wall cap. Main eave plus ridge height remains within that source height. Towers, ornamental pediments, dormers, trim, chimneys and previous source-specified roof heights are artistic additions and may extend above it.
- Near roof structures use inward anchors with polygon and edge-clearance checks. Named building locations, footprint coordinates, elevation and original height fields are unchanged. Walk/drive collision uses the source outlines as before, not every decorative projection.
- Grove Cottage's approach is selected from the named Church Street side when present; the viewpoint selector tries a wider façade composition where the source geometry permits.

## Standalone model workflow

From the repository root:

```sh
npm ci
npm run models
```

The premodel hook regenerates the pinned map tiles. Eight editable GLB 2.0 assets and a geographic manifest are then written to `artifacts/landmarks/`. For a different output location: `npm run models -- ./my-landmark-assets`.

The export script pulls exactly the same near-detail building assembly used by the web explorer and flattens instance meshes into portable standard mesh primitives with vertex colours. Models use metres, Y-up, and coordinates relative to a documented geographic anchor (`[x, elevation, z]`). The generated manifest retains model identity, source commit, approximate source height, triangle count and byte size. Use Blender or another glTF-capable editor to inspect or refine the geometry. Exported GLBs do **not** have the runtime's procedural material textures, dynamic atmosphere, UI, labels or geo-tiles. They are generated artifacts and are not checked into Git. The game still renders the source assembly at runtime; replacement-model loading can be added separately.

## Architectural reference notes

These public heritage descriptions inform the original artistic geometry qualitatively; no photographs, exact elevation plans, textures or real signage are copied into the project.

- [Court House, Canadian Register of Historic Places](https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=8258): classical entrance treatment, carved fan motifs and mixed window crowns.
- [Old Amherst Post Office](https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=7268): paired entries, pointed openings, nine-part elevation, dormers and clock tower with cupola.
- [First Baptist Church](https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=8260): turrets, varied openings, stained glass and buttresses.
- [Trinity-St. Stephen's United Church](https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=8275): contrasting sandstone, castellations, tall pointed glazing.
- [Dominion Public Building](https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=14641): granite columns and classical frieze, bronze entry treatment.
- [Railway station](https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=4564): railway heritage context, long station form.
- [Cumberland County tourism guide](https://www.cumberlandcounty.ns.ca/images/Tourism/Amherst_Brochure_Map_web.pdf): qualitative downtown market/street context; Dayle's new retail elevation is illustrative.
- [Grove Cottage / County Museum](https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=8298): wood cladding, doorway with surrounding glazing, dormer detailing and irregular historic mass.

A more exact reconstruction would require reliable elevation imagery or survey measurements, explicit front/side orientation verification, and an art pass on each individual façade. No new geographic, zoning or measured land-use layer is included in this milestone. Desktop hardware frame rate remains unbenchmarked.

## Validation

Tests cover all eight source identities, unchanged footprint and height data, continuity and bounds of concave roof mesh samples, valid viewpoints, finite near/mid/far mesh geometry and budgets, bounded façade parts, actual GLB headers and accessors, portable coordinate anchors, and all earlier geodata, simulation, rendering and exploration invariants.
