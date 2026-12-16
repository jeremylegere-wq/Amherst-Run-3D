# Heritage district — reference and modeling notes

**Updated in v0.10.0:** see [ARCHITECTURAL_CRAFT.md](ARCHITECTURAL_CRAFT.md) for eight refined models, new heritage-description references and the standalone GLB workflow. This document preserves the original v0.2.0 modeling history.

The v0.2.0 exterior models are original, procedural interpretations of Amherst's historic architecture. The project's geographic snapshot is unchanged from v0.1.0. Building footprints, base elevations, height inputs and tree candidates retain their original provenance (see DATA_CREDITS.md); ornamental features, roof pitches, window layout, facade orientation, material colours, and inferred additions above the source masses are not survey-grade. No heritage photo, copyrighted texture, model, or reference project's artwork is bundled.

| Inherited building label | Reference and observed cues | v0.2 interpretation |
| --- | --- | --- |
| Court House | [Nova Scotia Courts: History of the Courts](https://courts.ns.ca/education/history-of-nova-scotia-courts), Cumberland County entry. Red sandstone, tall windows, arched entry. | Sandstone mass, rounded arches, layered cornice, quoins, central pediment. |
| Old Post Office | [Canadian Register of Historic Places: Old Amherst Post Office](https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=7268). Contrasting red/grey masonry, Gothic openings, central clock tower, pitched roof. | Pointed window relief, two entrance bays, inferred pitched roof cap and four-sided clock tower with geometric clock faces. |
| First Baptist Church | [Canadian Register: 66 Victoria Street East](https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=8260), [church exterior history](https://firstbaptistamherst.com/church/building). Sandstone, two curved turrets, varied gables and pointed openings. | Two different-height turrets, inferred roof mass, tall pointed windows, restrained colored glazing. |
| Dominion Building | [Canadian Register: Amherst Dominion Public Building](https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=14641), [Town of Amherst asset assessment (2015), p. 8](https://www.amherst.ca/documents/town-studies/financial-modelling-asset-management/1656-2015-asset-management-assessment/file.html#page=11). Classical sandstone building with prominent columned entrance. | Neutral grey-tan stone, rectangular bays, simplified columned front and entablature. Rear mass remains generalized. |
| Station | [Canadian Register: VIA Rail/CNR Station](https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=4564). Long sandstone mass, hipped roof, arched masonry openings, canopy and chimneys. | Existing measured footprint and hipped roof, arched opening relief, station canopy and chimneys. |
| Trinity-St. Stephen's United Church | [Canadian Register: 1 Ratchford Street](https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=8275). Red sandstone, pointed openings and square castellated bell tower. | Tall pointed windows, square crenellated tower and inferred roof cap. |

The cenotaph position is present in the geographic input. Its shape, surrounding paths and benches are illustrative, not verified against a survey or photograph. The clock dials are decorative and do not show actual time. The landmark jump uses a street-facing edge heuristic and tests its viewpoint for footprint collision and unobstructed approach.

## Future refinements

Collect properly licensed or user-owned street-level photo references, check front orientation and dimensions against map imagery, reconstruct individual roof planes and store surveyed details separately from artistic additions. Replace procedural landmark profiles with original GLB assets one by one when their silhouettes and facades can be validated. Keep the mapped building identity and measurements independent of the visual asset.

## Validation

The world-data test verifies the preserved footprint counts, data provenance, terrain interpolation and collision. A new test verifies all six landmark viewpoints are valid and unobstructed. The geometry test generates the complete scene in Node and checks finite mesh/instance data, exactly six architectural profiles and 1,654 rendered LiDAR-derived tree locations.
