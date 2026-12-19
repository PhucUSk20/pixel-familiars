export const plates = [
  ['No Plate','normal','#ffcb62'], ['Flame','fire','#ff643a'], ['Splash','water','#37caff'],
  ['Zap','electric','#ffe738'], ['Meadow','grass','#88ee56'], ['Icicle','ice','#abfaff'],
  ['Fist','fighting','#e74e40'], ['Toxic','poison','#ce72ff'], ['Earth','ground','#e4a452'],
  ['Sky','flying','#9dbaff'], ['Mind','psychic','#ff6baa'], ['Insect','bug','#b5da36'],
  ['Stone','rock','#c4ab6c'], ['Spooky','ghost','#906aff'], ['Draco','dragon','#765cff'],
  ['Dread','dark','#986284'], ['Iron','steel','#b5d1df'], ['Pixie','fairy','#ffaadd']
] as const
export const plateFor=(type?:string)=>plates.find(p=>p[1]===type)??plates[0]
