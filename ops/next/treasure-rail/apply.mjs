import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { patchGame } from './game-patch.mjs'
import { patchRender } from './render-patch.mjs'

// Hash the same 11 text assets as the authenticated rail gateway. Binary
// originals, both sound recordings, logo and library stay on their old route.
const original = {
  'atmosphere.js':'39073f340a7bd0eedcc207bb6048fdefb8372cffd12ddd1f649c8d2f62196189',
  'audio.js':'7a41845f551f2a14c38fe815fbdb53d7a04181f269c53f0f4ba6ce0d614abc00',
  'cart.js':'1fdcc9f2e1eb6e958ad69146765a7155525b51d7f514b9fc66d0a910801fca84',
  'game.js':'edf150925fd6567ac9e0864ab8cf47eb41b4d96239a12405311203cb2e829fce',
  'index.html':'63ed0d4f3eae47cd5edb3de3a489eacdf9f9d9f34097a00d0e37b27671a7c2de',
  'quiz.mjs':'d224ec2b02d28e0aad5cdcc79c7074cb161a6174e8660b74ce240d20f52e7781',
  'ride.mjs':'3be119b22c1dd990cfbd0382c43eccc622745a4d263fe10763fe20f53949276a',
  'style.css':'421e18851b2b36056ed18c6d15f299d06f7d001fa11c4d507d09b23886ee7979',
  'track.js':'1217dbb12ccef814a0c20225bd269cc6265892279515f9b2af6eb0e507f507f9',
  'view.js':'e688a217dad8545475a32103a32cf7ee6128ce56efb8281d7dac48c5056593c5',
  'world.js':'800151869921798ebbeb1699d18273364d99a9ea54757a3fdd027bb97140e166'
}
const home='treasure-rail/'
export const assets=[
  'persistence.mjs','junction.js','screen.js','departure.css','lines.mjs',
  'seeds.mjs','switchyard.mjs','itinerary.mjs','journal.mjs',
  'express.js','station.js','workshop.js','tickets.js','night.css','emblems.js',
  'travelers.js','film.js','booth.js','film.css','book.js','sketch.js','valley.js'
]
export function apply(files) {
  const patch={}
  for(const [name,hash] of Object.entries(original)){
    const value=files[home+name]
    if(typeof value!=='string'||createHash('sha256').update(value).digest('hex')!==hash)
      throw Error('Treasure Rail 5e6b91e changed, inspect '+name)
  }
  for(const name of assets){
    if(Object.hasOwn(files,home+name))throw Error('Treasure Rail file already exists '+name)
    patch[home+name]=readFileSync(new URL(name,import.meta.url),'utf8')
  }
  const edit=(name,needle,value)=>{
    const key=home+name
    const input=patch[key]??files[key]
    if(!needle||input.split(needle).length!==2)throw Error('Inspect '+name+' anchor '+needle.slice(0,72))
    patch[key]=input.replace(needle,()=>value)
  }
  patchGame(edit)
  patchRender(edit)
  Object.assign(files,patch)
}
