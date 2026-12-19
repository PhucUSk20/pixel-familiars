type Pen=CanvasRenderingContext2D
// Anchors follow the crop rows on the four terraces of the Valley painting.
const posts=[[576,769],[664,804],[745,793],[836,779],[883,846],[827,893]]
export function riceFields(c:Pen,t:number){
  c.save()
  c.globalAlpha=1
  for(const [i,[x,y]] of posts.entries()){
    const blue=i%2===0
    const sleeve=blue?'#293656':'#75372a'
    const seam=blue?'#485781':'#a35938'
    c.save();c.translate(x,y)
    c.fillStyle='#19231477';c.beginPath();c.ellipse(4,0,10,3,-.27,0,Math.PI*2);c.fill()
    c.fillStyle='#432f22';c.fillRect(-1,-22,3,22)
    for(let j=-3;j<=3;j++){
      c.fillStyle=j%2?'#bb8348':'#dfb575'
      c.fillRect(j,-10,1,6+Math.cos(j*5+i))
    }
    c.save();c.translate(0,-14)
    c.rotate(-.34+.036*Math.sin(t*2+x))
    c.translate(0,14)
    c.fillStyle='#61412a';c.fillRect(-11,-15,23,2)
    c.fillStyle=sleeve;c.fillRect(-9,-16,19,5)
    c.fillStyle=seam;c.fillRect(-8,-16,15,1)
    c.fillStyle='#daba7b';c.fillRect(-10,-15,2,3);c.fillRect(9,-15,2,3)
    c.restore()
    c.fillStyle=sleeve;c.fillRect(-4,-18,9,10)
    c.fillStyle=seam;c.fillRect(-3,-17,2,8)
    c.fillStyle='#bc985a';c.fillRect(-3,-22,7,5)
    c.fillStyle='#593b28';c.fillRect(-6,-22,13,2)
    c.fillStyle='#deb875';c.fillRect(-6,-23,13,2);c.fillRect(-4,-25,9,2)
    c.fillStyle='#fae3a1';c.fillRect(-2,-26,5,2)
    c.restore()
  }
  c.restore()
}
