// Reproducible static regional sectors; downtown remains an unchanged test fixture.
import {readFileSync,writeFileSync,mkdirSync,rmSync,copyFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {partitionTown} from '../src/tiles.ts'
const root=fileURLToPath(new URL('../',import.meta.url)),cache=resolve(root,'.cache/town'),out=resolve(root,'public/world/tiles')
execFileSync('python3',['scripts/export_town.py'],{cwd:root,stdio:'inherit'})
const w=JSON.parse(readFileSync(resolve(cache,'town.json'),'utf8'))
const {manifest,payloads}=partitionTown(w)
rmSync(out,{recursive:true,force:true});mkdirSync(out,{recursive:true})
writeFileSync(resolve(out,'manifest.json'),JSON.stringify(manifest))
for(const [id,tile] of payloads)writeFileSync(resolve(out,id+'.json'),JSON.stringify(tile))
for(const f of ['terrain-height.bin','woodland.bin'])copyFileSync(resolve(cache,f),resolve(out,f))
console.log(`Generated ${manifest.tiles.length} regional sectors: ${manifest.stats.buildings} buildings and ${manifest.stats.trees} accepted tree locations`)
