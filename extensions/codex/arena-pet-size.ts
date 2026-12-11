type Point={x:number;y:number}
/** Scale a body point around its fixed sprite centre, including mirrored bodies. */
export function petPoint(origin:Point,point:Point,size:number,right=false,width=192,pivotX=width/2,pivotY=96):Point{
 return{x:origin.x+(right?width-pivotX:pivotX)+(right?-1:1)*(point.x-pivotX)*size,y:origin.y+pivotY+(point.y-pivotY)*size}
}
/** Only the sprite is resized: the scene context and actor position are unchanged. */
export function drawPetSprite(ctx:CanvasRenderingContext2D,image:CanvasImageSource,size:number,x=0,y=0,pivotX=96,pivotY=96):void{
 ctx.save();ctx.translate(x+pivotX,y+pivotY);ctx.scale(size,size);ctx.drawImage(image,-pivotX,-pivotY);ctx.restore()
}
