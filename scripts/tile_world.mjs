// Reproducible static tiles: canonical survey snapshot is never rewritten.
import {readFileSync,writeFileSync,mkdirSync,rmSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {partitionWorld} from '../src/tiles.ts'

const root=fileURLToPath(new URL('../',import.meta.url)),source=resolve(root,'public/world/downtown.json'),out=resolve(root,'public/world/tiles')
const w=JSON.parse(readFileSync(source,'utf8'))
const {manifest,payloads}=partitionWorld(w)
rmSync(out,{recursive:true,force:true});mkdirSync(out,{recursive:true})
writeFileSync(resolve(out,'manifest.json'),JSON.stringify(manifest))
for(const [id,tile] of payloads)writeFileSync(resolve(out,id+'.json'),JSON.stringify(tile))
console.log(`Generated ${manifest.tiles.length} sectors: ${manifest.stats.buildings} buildings and ${manifest.stats.trees} accepted tree locations`)
