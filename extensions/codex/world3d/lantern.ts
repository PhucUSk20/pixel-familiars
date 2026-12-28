import {GLADE,HILL} from './altar'
import type {Vec3} from './gl'
import type {HauntKind} from './haunts'
import {Builder,hex,seeded,type Color} from './geometry'
import {Chart,cloud,inside,tint,type Cover,type Ground,type Point,type Zone} from './chart'
import {LEVEL,type Place,type Region} from './place'
import * as g from './garden'

const {sin,cos,hypot,min,max,floor,round,PI}=Math
/**
 * Lantern Valley in 3D: the island of 2D Spark. Everything is placed in the coordinates of its painting,
 * which is 1586 x 992 pixels and seen at two to one. `up` is how many pixels something stands above the lake.
 */
const PX=17,RISE=PX*.8660254,CX=830,CY=610
type Spot=[px:number,py:number]
export const VIEW={yaw:PI/4,pitch:PI/6}
/** From the painting to the ground, for something seen at px, py on land `up` pixels above the lake. */
export function ground(px:number,py:number,up=0):Point{
  const a=(px-CX)/PX,b=(py+up-CY)/PX*2
  return [(b+a)*Math.SQRT1_2,(b-a)*Math.SQRT1_2]
}
export const level=(up:number)=>LEVEL+up/RISE
/** Back to the painting. Tests compare the map with it. */
export const painted=(x:number,y:number,z:number):Spot=>[CX+(x-z)*Math.SQRT1_2*PX,CY+(x+z)*Math.SQRT1_2*PX/2-(y-LEVEL)*RISE]

const zone=(ground_:Ground,up:number,points:Spot[]):Zone=>({ground:ground_,y:level(up),outline:points.map(([x,y])=>ground(x,y,up))})
/** Outline of the whole island: x, y and height of its edge. */
const COAST:[number,number,number][]=[
  [12,545,28],[60,566,27],[100,585,25],[145,612,23],[200,643,22],[240,665,21],[300,699,20],[370,734,20],[440,757,22],[490,778,22],[550,803,20],[590,818,17],[622,838,14],[645,860,10],[676,884,6],[700,897,-14],[720,905,-14],[748,905,-2],[800,926,2],[850,946,2],[905,960,2],[960,972,2],[1040,985,2],[1110,985,2],[1180,970,2],[1240,925,-10],[1268,912,-10],[1292,902,8],[1340,886,10],[1400,858,12],[1441,826,12],
  [1456,764,46],[1500,741,46],[1540,722,46],[1590,694,48],[1614,640,50],[1622,560,54],[1600,490,57],[1500,441,57],[1400,391,57],[1332,352,57],[1290,344,57],[1250,362,57],[1238,428,0],[1222,418,18],[1196,404,46],[1168,386,64],[1152,344,84],[1130,322,96],[1080,280,104],[1000,238,104],[940,214,104],[880,206,104],[850,196,112],[800,182,112],[772,166,112],[738,144,112],[700,150,120],
  [650,134,136],[560,142,136],[498,176,136],[440,205,120],[420,205,106],[325,186,106],[250,205,106],[188,246,106],[152,290,106],[188,322,80],[214,440,4],[178,446,26],[120,440,28],[62,472,28],[24,512,28],
]
const LAND:Zone[]=[
  {ground:'grass',y:level(20),outline:COAST.map(([x,y,up])=>ground(x,y,up))},
  zone('grass',10,[[700,790],[900,760],[1080,770],[1290,735],[1330,725],[1420,730],[1470,745],[1456,800],[1441,828],[1400,860],[1340,886],[1292,900],[1268,892],[1240,905],[1180,958],[1110,973],[1040,973],[960,964],[905,952],[850,938],[800,918],[748,893],[720,881],[700,873],[676,880],[645,860],[600,840]]),
]
const WATER:Zone[]=[
  // The lake, from the western pool under all bridges to the gap in the north-east.
  zone('water',0,[[204,440],[262,425],[300,425],[318,440],[334,470],[342,498],[383,512],[460,548],[520,540],[600,530],[640,520],[690,540],[800,560],[905,580],[1100,480],[1180,452],[1239,424],[1300,452],[1400,506],[1530,562],[1520,600],[1420,606],[1390,640],[1330,660],[1300,720],[1290,742],[1236,748],[1180,762],[1110,775],[1070,790],[1000,790],[962,792],[925,790],[880,762],[800,766],[716,776],[706,745],[705,700],[668,668],[620,642],[560,622],[520,614],[470,602],[425,590],[415,622],[404,648],[388,672],[350,684],[318,672],[290,642],[287,616],[245,596],[236,540],[238,500],[226,460]]),
  zone('water',19,[[380,440],[470,446],[500,470],[560,500],[540,536],[490,542],[460,532],[432,520],[419,510],[383,491]]),
  zone('water',38,[[466,456],[500,456],[540,466],[606,500],[640,500],[636,534],[604,546],[560,545],[516,520],[486,506]]),
  zone('water',62,[[386,402],[405,386],[440,374],[470,380],[520,392],[560,382],[598,372],[640,392],[630,420],[604,440],[600,470],[606,500],[534,471],[525,461],[493,460],[491,472],[472,460],[462,431],[430,417],[417,415]]),
  zone('water',77,[[596,364],[612,350],[650,358],[690,350],[715,342],[735,328],[762,338],[760,375],[774,392],[760,414],[735,430],[718,442],[695,440],[672,416],[655,394],[638,383]]),
  zone('water',92,[[798,268],[834,270],[840,300],[818,322],[790,338],[758,352],[733,342],[748,318],[786,298],[796,284]]),
  zone('water',105,[[796,264],[836,266],[854,247],[884,238],[938,262],[950,240],[945,212],[880,204],[852,204],[818,232],[798,245]]),
  // The channel through the rice fields and the pond among the rocks. Both leave over the edge.
  zone('water',-14,[[692,900],[722,874],[744,852],[766,847],[784,862],[779,880],[757,894],[730,912]]),
  zone('water',-10,[[1108,886],[1130,874],[1172,886],[1230,893],[1262,900],[1276,916],[1244,932],[1200,907],[1160,914],[1112,906]]),
  zone('water',-4,[[1040,916],[1078,910],[1118,924],[1102,938],[1060,934]]),
]
const TERRACES:Zone[]=[
  // West: the village, the reed islets and the wooded bank below the maple grove.
  zone('grass',30,[[14,543],[36,516],[66,480],[104,452],[150,444],[182,450],[218,455],[236,474],[238,506],[230,524],[204,536],[184,562],[152,586],[120,580],[60,564]]),
  zone('grass',5,[[288,480],[318,476],[336,508],[342,546],[302,562],[268,552],[294,516]]),
  zone('grass',9,[[288,578],[338,560],[386,554],[411,570],[406,590],[372,600],[318,604]]),
  zone('moss',56,[[308,428],[345,442],[384,456],[387,440],[345,418],[316,400]]),
  zone('grass',106,[[152,290],[188,246],[250,205],[325,186],[420,205],[442,220],[500,284],[506,318],[530,328],[522,352],[480,344],[440,330],[404,340],[386,356],[383,398],[350,388],[322,372],[250,340],[188,312]]),
  // The shrine hill.
  zone('grass',112,[[702,158],[738,142],[772,164],[800,180],[850,194],[856,206],[806,238],[800,262],[796,288],[764,303],[718,300],[704,318],[690,328],[650,328],[600,318],[560,322],[530,333],[498,338],[498,300],[540,262],[640,262],[672,222]]),
  zone('grass',136,[[498,174],[560,140],[650,132],[704,158],[702,204],[676,222],[668,246],[642,264],[610,263],[560,268],[522,262],[500,284],[440,250],[440,215]]),
  // The headland with the paved court, and the lower court that leads to the long bridge.
  zone('grass',76,[[610,404],[640,397],[672,418],[695,444],[722,444],[746,430],[774,410],[776,394],[762,374],[766,346],[800,334],[836,324],[866,324],[902,350],[926,385],[906,402],[880,411],[850,409],[828,414],[800,446],[770,462],[730,467],[690,469],[650,464],[620,453],[602,437]]),
  zone('grass',57,[[792,476],[800,500],[832,508],[870,521],[905,537],[925,541],[960,528],[1010,506],[1062,478],[1086,468],[1120,447],[1160,429],[1204,411],[1190,400],[1166,390],[1152,376],[1120,372],[1085,390],[1040,396],[1000,398],[930,392],[884,414],[830,428]]),
  zone('moss',36,[[640,500],[690,500],[760,518],[800,505],[828,520],[832,546],[800,556],[740,562],[690,561],[648,547]]),
  zone('grass',42,[[806,566],[824,550],[850,544],[878,550],[888,570],[882,596],[850,604],[814,602]]),
  zone('moss',5,[[804,630],[814,646],[850,656],[876,652],[886,638],[906,641],[922,632],[892,622],[888,604],[826,606]]),
  zone('rock',5,[[888,592],[930,594],[958,578],[934,566],[898,576]]),
  // The wooded hill in the east with its winding stair.
  zone('moss',102,[[836,276],[846,262],[870,250],[906,265],[942,276],[950,250],[1000,236],[1080,278],[1130,320],[1124,344],[1086,344],[1060,332],[1036,334],[1012,350],[962,358],[920,356],[900,334],[886,312],[852,302],[838,292]]),
  zone('grass',80,[[1100,352],[1130,332],[1152,344],[1154,378],[1130,384],[1108,380]]),
  // North-east: the long wall and the forest behind the bridge.
  zone('grass',57,[[1240,378],[1250,360],[1290,342],[1334,350],[1400,389],[1500,439],[1602,488],[1624,560],[1560,540],[1506,505],[1440,478],[1360,432],[1300,402],[1246,386]]),
  zone('moss',46,[[1316,642],[1346,606],[1384,584],[1420,580],[1470,560],[1520,520],[1624,540],[1616,640],[1592,696],[1540,724],[1500,743],[1456,766],[1430,750],[1392,730],[1370,704],[1340,700],[1310,692],[1306,662]]),
  zone('grass',30,[[1082,742],[1110,722],[1166,718],[1184,742],[1152,772],[1100,788]]),
  // The islet of the irises.
  zone('grass',5,[[994,664],[1006,640],[1040,622],[1086,612],[1130,634],[1146,655],[1168,688],[1154,704],[1110,722],[1060,718],[1006,716],[997,700],[1010,690]]),
  zone('grass',28,[[1018,640],[1044,624],[1086,618],[1106,640],[1092,654],[1074,664],[1046,672],[1022,660]]),
  // South: forest bank, court and the rice terraces.
  zone('moss',24,[[446,640],[500,618],[560,618],[620,640],[676,664],[700,692],[640,700],[592,716],[540,730],[500,748],[430,734],[386,700],[392,672],[414,650]]),
  zone('grass',38,[[584,716],[640,688],[702,690],[714,712],[712,738],[682,748],[652,758],[600,732]]),
  zone('rice',27,[[522,730],[560,723],[590,734],[640,756],[628,776],[590,798],[568,790],[524,764]]),
  zone('rice',8,[[610,832],[640,800],[668,792],[700,814],[718,830],[700,846],[670,857],[640,846]]),
  zone('rice',9,[[686,786],[700,770],[722,762],[800,762],[872,757],[918,778],[852,810],[790,842],[778,841],[740,826],[728,812]]),
  zone('rice',7,[[820,850],[872,824],[944,794],[962,850],[956,880],[926,901],[870,876]]),
  zone('rice',1,[[778,886],[790,868],[814,861],[926,906],[916,936],[890,953],[840,931],[784,906]]),
]
const slope=(ground_:Ground,from:[number,number,number],to:[number,number,number],width:number):Zone=>{
  const a=ground(...from),b=ground(...to),l=hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l*width/2,nz=(b[0]-a[0])/l*width/2
  return {ground:ground_,y:level(from[2]),outline:[[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]],slope:{from:a,to:b,y:level(to[2])}}
}
/** Stairs, each from its foot to its top. */
export const STAIRS:{from:[number,number,number];to:[number,number,number];width:number}[]=[
  {from:[694,290,112],to:[655,252,136],width:3},
  {from:[850,555,42],to:[836,505,57],width:2.4},
  {from:[822,474,57],to:[806,440,76],width:2.6},
  {from:[850,336,76],to:[868,300,102],width:2.6},
  {from:[1088,404,57],to:[1064,328,102],width:2.4},
  {from:[1102,674,5],to:[1076,650,28],width:2.4},
  {from:[1330,768,10],to:[1388,712,46],width:3},
  {from:[790,346,76],to:[768,312,112],width:2.2},
]
const path=(up:number,width:number,...points:Spot[]):Cover=>({ground:'pave',line:points.map(([x,y])=>ground(x,y,up)),width})
const court=(up:number,...points:Spot[]):Cover=>({ground:'pave',outline:points.map(([x,y])=>ground(x,y,up))})
const COVERS:Cover[]=[
  court(112,[676,300],[668,262],[702,232],[742,212],[772,230],[748,252],[738,280],[716,296]),
  path(112,2.2,[690,292],[640,304],[580,304],[524,322],[514,336]),path(112,2,[738,238],[722,214],[744,206]),path(112,1.9,[716,292],[756,298]),
  court(76,[790,382],[842,350],[884,352],[924,384],[880,402],[830,400],[800,408]),
  path(76,1.9,[806,404],[776,428],[732,440],[690,446],[656,428],[640,408]),path(76,2,[842,362],[828,338],[850,332]),
  path(57,2,[820,470],[846,478],[890,472],[940,446],[980,438]),path(57,2,[840,480],[826,500]),
  court(57,[978,440],[1012,398],[1046,398],[1082,410],[1078,440],[1040,456],[1000,452]),path(57,2.1,[1060,446],[1080,462]),
  path(102,1.8,[870,296],[886,284],[930,282]),path(102,1.9,[1062,326],[1046,300],[1020,286]),
  court(38,[592,714],[640,692],[694,696],[706,712],[652,742],[628,738]),
  court(30,[118,514],[164,498],[206,520],[182,542],[150,532]),path(30,1.7,[180,540],[172,566]),
  path(10,2,[796,856],[844,830],[936,786]),
  court(10,[1230,740],[1262,732],[1290,756],[1262,778],[1240,768]),
  path(42,1.8,[802,566],[828,556],[850,548]),
  // The maple grove: a paved yard, a ploughed bed and fallen leaves.
  {ground:'leaf',outline:([[152,290],[188,246],[250,205],[325,186],[420,205],[442,220],[480,262],[440,300],[380,345],[322,372],[250,340],[188,312]] as Spot[]).map(([x,y])=>ground(x,y,106))},
  court(106,[262,318],[300,292],[352,300],[368,322],[330,348],[300,344]),path(106,2,[360,310],[430,292],[480,300],[512,322]),
  {ground:'earth',outline:([[176,282],[222,254],[262,272],[214,304]] as Spot[]).map(([x,y])=>ground(x,y,106))},
]

/** Trees: foot, height of the land, height and half width of the crown, all in pixels of the painting. */
type Wood=[px:number,py:number,up:number,tall:number,wide:number,leaf?:g.Leaf,bloom?:number]
const TREES:Wood[]=[
  [62,524,30,96,42],[166,466,28,94,45],[208,604,22,92,42],[238,630,22,84,38],[270,654,22,104,46,'green'],
  [568,170,136,136,56,'green',.34],[536,176,136,104,46,'green',.34],[706,176,136,66,36,'green',.3],[522,258,136,142,54,'green',.34],[480,216,120,104,40],
  [456,326,106,100,46],[434,314,106,88,40],
  [902,264,102,146,48],[944,268,102,134,46,'green',.34],[998,276,102,82,34,'deep'],[936,358,102,100,44],[974,344,102,84,36],[1002,346,102,92,38],[1108,342,102,122,48],
  [526,626,24,112,48],[574,630,24,74,38],[660,682,24,112,52],[400,704,24,72,40],[440,732,24,120,48,'green',.42],[462,716,24,96,44],[516,752,24,122,54],
  [1386,604,46,72,44],[1410,706,46,96,46],[1454,696,46,84,38],[1484,690,46,112,46],[1504,676,46,104,44],[1530,656,46,88,38],[1572,650,48,92,42],[1340,676,46,70,34],
  [1022,938,2,168,80],[1228,864,10,112,46,'green',.36],[1298,886,10,74,38],[1406,816,12,78,34],[1150,808,12,70,38],[1104,962,2,58,28,'deep'],
  // The maple grove.
  [214,248,106,96,40,'amber'],[262,222,106,112,46,'amber'],[318,212,106,120,48,'red'],[356,222,106,112,46,'red'],[402,232,106,104,42,'red'],[448,252,106,92,40,'red'],[388,310,106,88,42,'red'],[300,232,106,92,40,'red'],[424,238,106,80,34,'amber'],
]
/** Low growth: position, land, size in units, leaves and flowers. */
const BUSHES:[number,number,number,number,g.Leaf?,string?][]=[
  [156,484,30,1,'green'],[212,490,30,1.4,'green'],[216,514,30,1.3,'green'],[198,500,30,1.1],[234,484,30,.9,'deep'],[340,430,56,1.6],[366,440,56,1.5,'deep'],[326,416,56,1.3],[352,428,56,1.2,'deep'],[336,470,4,.9,'deep'],[370,444,56,1.2],
  [330,356,106,1.4],[348,372,106,1.5,'deep'],[372,384,106,1.4],[376,350,106,1.2],[492,318,106,1.2],[494,336,106,1],[414,336,106,1],[312,364,106,1.1,'deep'],
  [540,304,112,.8],[620,322,112,.7],[676,322,112,.7],[640,264,112,1,'deep'],[780,262,112,.9,'deep'],[786,282,112,.8],
  [664,426,76,1.5],[640,438,76,1.1,'green','#cfcbe9'],[684,434,76,.9],[616,442,76,1],[754,384,76,.8,'deep'],[770,360,76,.8,'deep'],
  [840,300,102,.8,'deep'],[1022,344,102,1.2,'deep'],[1040,346,102,1,'deep'],[960,352,102,.8,'deep'],[1120,340,102,.8],
  [1322,664,46,1.7],[1316,690,46,1.5],[1336,694,46,1.6],[1352,654,46,1.3,'deep'],[1372,688,46,1.3,'deep'],[1420,740,46,1.2,'deep'],[1584,668,48,1.6,'deep'],[1600,620,50,1.7,'deep'],[1540,700,46,1.3,'deep'],
  [1104,744,30,1.7,'deep'],[1128,732,30,1.5],[1152,736,30,1.5,'green'],[1170,732,30,1.3],[1130,760,30,1.8],[1160,756,30,1.6],[1108,768,30,1.4,'deep'],[1190,772,10,1.5],[1214,790,10,1.3],[1090,800,8,1.5],[1070,830,6,1.4,'deep'],
  [70,512,30,.9,'deep'],[840,590,42,.9],[872,586,42,.8],[860,634,5,.8],[560,700,24,.9,'deep'],[606,690,24,1,'deep'],[668,690,24,.8,'deep'],[690,742,38,.8],
]
/** Beds of irises and other flowers: middle, land, spread and number. */
const BEDS:[number,number,number,number,number,string][]=[
  [178,462,28,30,70,'#8f8fd4'],[60,532,28,28,46,'#8d8ed0'],[560,250,136,34,90,'#9f98dc'],[700,196,136,16,30,'#a59ddc'],[712,176,120,20,36,'#9a94d6'],[838,190,112,24,56,'#8f83cf'],[330,570,9,34,60,'#8f86d2'],[650,452,76,34,70,'#c3bdf0'],[736,512,36,34,56,'#a9a4e0'],
  [1030,690,5,34,110,'#8a86d6'],[1112,652,5,30,110,'#8a86d6'],[1024,640,5,18,60,'#a09ae0'],[1066,664,28,22,46,'#9d97de'],[1090,628,28,18,50,'#8a86d6'],[1140,690,5,20,40,'#9d97de'],[1180,732,10,20,54,'#8a86d6'],[1150,716,30,22,46,'#9d97de'],
  [1296,754,10,18,40,'#a6a4e4'],[1090,792,10,16,40,'#a6a4e4'],[1060,930,2,30,50,'#c9cdf2'],[1430,690,46,16,24,'#b2afe8'],[652,772,16,20,40,'#b4b2ea'],[920,262,102,22,40,'#7f86cc'],[880,452,57,34,46,'#f3d6df'],[1150,404,57,30,40,'#f0f0df'],[1420,420,57,44,46,'#f2e9e4'],[1330,384,57,34,24,'#f2f0dd'],
  [420,272,106,40,30,'#efc98a'],[284,520,5,20,26,'#c9cdf2'],[660,320,112,40,40,'#e9efc4'],[470,660,24,40,24,'#f3d6df'],
]
const LAMPS:[number,number,number,number?][]=[
  [292,498,5],[320,536,5,1.2],[609,294,112],[912,274,102],[886,300,102,.8],[1065,392,57],[1098,382,57],[1049,364,80],[1084,342,102],[848,452,57,.8],[842,446,57,.8],[1066,642,28],[1228,738,10],[666,300,112,.8],[916,448,57,.8],[952,462,57,.8],[1012,322,102,.8],[868,284,102,.8],
]
const TORCHES:[number,number,number,number][]=[[506,352,106,46],[533,340,112,46],[645,412,76,40],[622,424,76,36],[1072,468,57,40],[1088,458,57,42],[790,846,9,38],[806,860,8,40],[793,186,112,44]]
export const FLOATING:[number,number,number][]=[[481,405,62],[572,427,62],[703,411,77],[730,367,77],[660,384,77],[830,695,0],[974,696,0],[1126,552,0],[1168,666,0],[1078,749,0],[299,476,0],[246,500,0]]
/** Gates: feet, land, size, whether the beam runs down to the right, colour. */
export const GATES:[number,number,number,number,boolean,boolean][]=[
  [272,472,0,62,false,true],[284,480,0,62,false,true],[296,487,0,60,false,true],[260,465,0,62,false,true],[272,546,0,58,true,true],[699,390,77,58,false,true],
  [702,292,112,60,false,false],[791,210,112,46,false,false],[779,338,92,58,false,false],[812,364,76,54,false,false],[808,446,76,54,false,false],[938,458,57,58,true,false],[962,470,57,58,true,false],[1064,458,57,56,false,false],[1054,330,102,58,false,false],[1072,322,102,52,false,false],
  [1052,642,28,56,false,true],[1208,740,10,56,false,true],
]
const FIRES:[number,number,number][]=[[354,578,9],[949,502,57]]
/** Where the garden island floats, and where its stream meets the lake. */
export const GARDEN={px:1390,py:180,up:262,land:[1265,493] as Spot}
export const SHRINE={px:190,py:800,up:16}

/** A yaw for props whose length runs down to the right (true) or down to the left in the painting. */
const ALONG=0,ACROSS=-PI/2

export function lantern():Region{
  const chart=new Chart([...LAND,...WATER,...TERRACES,...STAIRS.map(s=>slope('stairs',s.from,s.to,s.width))],COVERS)
  const region:Region={
    id:'valley',name:'Lantern Valley',gen:10,radius:50,seed:823,home:ground(1000,440,57),roam:60,chart,
    base:()=>0,paint:()=>[0,0,0],
    rock:[],sea:{deep:hex('#255f69'),shallow:hex('#4a9391'),foam:hex('#e2f7ef')},ripples:1,grain:1,
    sky:{low:hex('#a3b2c6'),high:hex('#94a4ba'),cloud:hex('#b4c1d1'),stars:0,shade:[.45,.49,.54],air:[.7,.74,.77],sun:[.5,.46,.36]},
    dusk:{low:hex('#3a4a63'),high:hex('#1f2b42'),cloud:hex('#4a5c78'),stars:.8,shade:[.2,.25,.35],air:[.33,.41,.55],sun:[.13,.15,.2]},cycle:150,
    mist:{color:hex('#a3b2c6'),from:-2.6,to:-9.5},
    view:{...VIEW,half:23},
    weather:'petal',
    weatherAt:(x,z)=>{
      const [px,py]=painted(x,LEVEL,z)
      return px<500&&py>290&&py<500&&!inside(COAST_WEST,x,z)?'leaf':chart.ground(x,z)==='moss'||py>690?'firefly':'petal'
    },
    decorate(s){furnish(s,chart)},
  }
  const hub=ground(955,776,0)
  region.wheel={hub:[hub[0],level(26),hub[1]],yaw:ALONG,speed:.55}
  return region
}
/** The western pool, where no maple leaves fall. */
const COAST_WEST=([[20,560],[230,440],[340,500],[340,700]] as Spot[]).map(([x,y])=>ground(x,y,0))

function furnish(s:Place,chart:Chart){
  const place=(px:number,py:number,up:number,r:number,top:number,draw:(b:Builder,x:number,y:number,z:number,random:()=>number)=>void)=>{const [x,z]=ground(px,py,up);s.put(x,z,r,top,(b,u,_,w,random)=>draw(b,u,level(up),w,random))}
  const at=(px:number,py:number,up:number,lift=0):Vec3=>{const [x,z]=ground(px,py,up);return [x,level(up)+lift,z]}
  const light=(px:number,py:number,up:number,lift=.6,radius=4.6,power=.9)=>s.glim(at(px,py,up,lift),radius,power)
  paving(s,chart);growth(s,chart)

  const glade=(px:number,py:number,up:number)=>{const [x,z]=ground(px,py,up);return Math.hypot(x-HILL[0],z-HILL[1])<GLADE}
  for(const [px,py,up,tall,wide,leaf,bloom] of TREES)if(!glade(px,py,up))place(px,py,up,max(.45,wide/PX*.2),tall/RISE,(b,x,y,z,random)=>g.tree(b,x,y,z,tall/RISE,wide/PX,random,leaf,bloom))
  for(const [px,py,up,size,leaf,flowers] of BUSHES)place(px,py,up,size*.55,size,(b,x,y,z,random)=>g.bush(b,x,y,z,size*.86,random,leaf,flowers))
  for(const [px,py,up,size] of LAMPS){s.lanterns.push(at(px,py,up,.46*(size??1)));place(px,py,up,.3,1,(b,x,y,z)=>g.lamp(b,x,y,z,size??1));light(px,py,up)}
  for(const [px,py,up,tall] of TORCHES){place(px,py,up,.25,tall/RISE,(b,x,y,z)=>g.torch(b,x,y,z,tall/RISE));light(px,py,up,tall/RISE,5.4,.85)}
  for(const [px,py,up] of FLOATING){place(px,py,up,0,.5,(b,x,y,z,random)=>g.floating(b,x,y,z,random));light(px,py,up,.4,3.6,.95)}
  // Where pets and spirits find something to do.
  const haunt=(kind:HauntKind,px:number,py:number,up:number,r:number,top=1)=>{const [x,z]=ground(px,py,up);s.haunt(kind,x,z,r,top)}
  for(const [px,py,up] of FIRES)haunt('hearth',px,py,up,.7,.55)
  haunt('hearth',870,392,76,1.2,1.75);haunt('hearth',1000,424,57,1.1,2.1);haunt('hearth',651,726,38,1,1.7)
  for(const [px,py,up] of [[652,268,112],[745,204,112],[876,280,102],...GATES] as [number,number,number][])haunt('shrine',px,py,up,.9)
  // The maple grove at the back: its raked yard, the ploughed bed and the leaves under the trees.
  haunt('shrine',314,318,106,1.2);haunt('garden',212,280,106,1.8);haunt('garden',424,272,106,2);haunt('garden',262,262,106,1.6)
  for(const [px,py,up,r] of [[584,762,27,2.2],[664,826,8,2],[800,800,9,2.6],[896,848,7,2.4],[854,914,1,2.6]])haunt('field',px,py,up,r)
  for(const [px,py,up,spread,n] of BEDS)if(n>=60)haunt('garden',px,py,up,min(2.8,spread/PX*.7))
  for(const [px,py,up,size,right,red] of GATES)place(px,py,up,.5,size/RISE,(b,x,y,z)=>g.torii(b,x,y,z,size/RISE,right?ALONG:ACROSS,red))
  for(const [px,py,up] of FIRES){place(px,py,up,.7,1,(b,x,y,z)=>g.campfire(b,x,y,z));light(px,py,up,.7,7,1.1)}
  for(const {from,to,width} of STAIRS)place(...from,0,1,(b,x,y,z,random)=>g.steps(b,[x,y,z],at(...to),width,random))

  // ---- The shrine hill ----
  place(612,232,136,3.9,6,(b,x,y,z,random)=>g.shrineHall(b,x,y,z,PI/2,.94,random));light(652,240,136,1.8,8.5,1.15);light(684,268,112,1,5,.7)
  place(745,186,112,1.5,4,(b,x,y,z,random)=>g.shrine(b,x,y,z,0,.92,random));light(736,204,112,1.5,6)
  place(876,262,102,1.5,4,(b,x,y,z,random)=>g.shrine(b,x,y,z,0,.96,random));light(866,280,102,1.5,6)
  place(870,392,76,1.2,2,(b,x,y,z)=>g.brazier(b,x,y,z,1.35));light(870,392,76,1.7,8,1.2)
  place(1000,424,57,1.1,3.6,(b,x,y,z)=>g.beacon(b,x,y,z,1.15));light(1000,424,57,2.1,8,1.15)
  place(651,726,38,1.1,2.6,(b,x,y,z)=>g.beacon(b,x,y,z,.92));light(651,726,38,1.7,7,1.05)
  place(1254,772,10,.5,2,(b,x,y,z)=>g.stoneLantern(b,x,y,z,1.5));light(1254,772,10,1.6,6)
  for(const [px,py,up,turn,color] of [[653,292,112,ALONG,'#8f3b30'],[717,268,112,ACROSS,'#8f3b30'],[1034,470,57,ALONG,'#a2512c'],[1088,446,57,ALONG,'#a2512c'],[543,366,106,ALONG,'#8f3b30'],[806,478,57,ALONG,'#8f3b30']] as [number,number,number,number,string][])
    place(px,py-(px===543?34:0),up,.2,2.8,(b,x,y,z)=>g.banner(b,x,y,z,2.9,turn,color))

  // ---- Houses ----
  // Roof ridges and the stretches of gentle current between the falls.
  for(const [px,py,up,k] of [[116,496,30,.86],[126,568,28,.94]]){
    const [x,z]=ground(px,py,up)
    s.chimneys.push([x,level(up)+4.8*k,z])
  }
  for(const [up,x,z,u,w] of [[105,914,223,827,252],[92,815,299,783,318],[77,737,373,665,378],[62,581,408,478,418],[38,499,490,609,530],[19,422,479,496,537],[0,548,587,798,612]]){
    s.currents.push([...ground(x,z,up),...ground(u,w,up)])
  }
  place(116,496,30,2.4,5.5,(b,x,y,z,random)=>g.townhouse(b,x,y,z,ACROSS,.86,random));light(140,504,30,1.4,7,1)
  place(126,568,28,2.4,5.5,(b,x,y,z,random)=>g.townhouse(b,x,y,z,ALONG,.94,random));light(110,590,27,1.4,7,1);light(156,566,28,1.4,6,.9)
  place(1322,826,11,2.9,4,(b,x,y,z,random)=>g.storehouse(b,x,y,z,ALONG,1,random));light(1322,846,11,1,7,1.05)

  // ---- Bridges. Swimmers keep clear of the piers ----
  const span=(a:[number,number,number],c:[number,number,number],width:number,arches:number,sea:number,hump=0)=>{
    const p=at(...a),q=at(...c),l=hypot(q[0]-p[0],q[2]-p[2])
    s.bridges.push({from:p,to:q,hump})
    s.put((p[0]+q[0])/2,(p[2]+q[2])/2,0,0,(b,_x,_y,_z,random)=>g.bridge(b,p,q,width,arches,level(sea),random,hump))
    const n=round(l/2.2)
    for(let i=1;i<n;i++)s.put(p[0]+(q[0]-p[0])*i/n,p[2]+(q[2]-p[2])*i/n,1.4,(p[1]+q[1])/2-LEVEL+1.6,()=>{})
  }
  span([1080,468,57],[1392,604,48],2.5,7,0)
  span([588,696,39],[812,566,42],2.3,4,0)
  span([520,346,106],[646,412,78],2.2,2,62)
  span([712,300,112],[772,336,92],2,1,77)
  span([318,596,10],[414,646,22],1.9,1,0,.75)

  // ---- The rice terraces ----
  const hub=ground(955,776,0)
  s.put(hub[0],hub[1],1.7,4,(b,x,_y,z,random)=>g.wheel(b,x,level(26),z,2.05,ALONG,random))
  ;([[576,769,27],[664,824,8],[745,803,9],[836,789,9],[893,850,7],[837,905,1]] as Spot3[]).forEach(([px,py,up],i)=>place(px,py,up,.3,1.5,(b,x,y,z)=>g.scarecrow(b,x,y,z,.5+i*.35,i%2===0)))
  place(880,758,9,.2,1,(b,x,y,z)=>{b.tube([x,y-.1,z],[x,y+.7,z],.26,.26,hex('#38322f'),8)});place(814,872,7,.2,1,(b,x,y,z)=>{b.tube([x,y-.1,z],[x,y+.7,z],.26,.26,hex('#38322f'),8)})

  // ---- Rocks ----
  for(const [px,py,up,size,count] of [[1130,836,8,2.1,9],[1160,866,4,1.7,7],[1178,934,0,3.2,16],[1130,962,2,2.6,12],[1216,944,0,2.2,9],[1262,884,8,1.8,7],[960,940,2,2,8],[930,932,1,1.5,6],[770,506,40,1.5,6],[756,492,57,1.4,5],[940,528,57,2,8],[968,516,57,1.2,4],[1422,678,46,1.4,5],[1080,962,2,1.6,6],[1204,418,46,1.5,5],[356,590,9,1.2,4]] as [number,number,number,number,number][])
    place(px,py,up,size*.7,size*1.2,(b,x,y,z,random)=>g.blocks(b,x,y,z,size,count,random))
  for(const [px,py,up,size] of [[352,548,0,.5],[340,522,0,.6],[398,560,0,.9],[250,494,0,.7],[806,636,0,.6],[930,588,0,.8],[956,580,0,.7],[720,418,77,.6],[708,404,77,.5],[812,256,105,.5],[846,254,105,.6],[836,300,92,.7],[1152,720,0,1],[1086,724,0,.8],[1000,712,0,.7],[1212,432,0,1.1],[1236,436,0,.7],[1250,748,2,.6],[716,768,2,.9],[600,428,62,.8],[606,470,62,.9],[384,470,40,1],[700,696,0,.9]] as [number,number,number,number][])
    place(px,py,up,0,size,(b,x,y,z,random)=>g.boulder(b,x,y-.1,z,size,random))
  // Pads of water lilies.
  for(const [px,py,up,n] of [[780,686,0,5],[840,722,0,5],[930,718,0,4],[882,668,0,3],[1270,480,0,4],[1300,520,0,4],[1230,560,0,3],[430,560,0,4],[560,424,62,4],[540,440,62,3],[720,398,77,3],[340,640,0,3],[920,612,0,3]] as [number,number,number,number][])
    place(px,py,up,0,.3,(b,x,y,z,random)=>{for(let i=0;i<n;i++){const a=random()*6.28,d=random()*1.7;g.lily(b,x+cos(a)*d,y,z+sin(a)*d,.24+random()*.2,random,random()<.4)}})

  // ---- The maple grove ----
  place(264,276,106,1.5,4,(b,x,y,z,random)=>g.shrine(b,x,y,z,0,.86,random,g.TILE,hex('#8f3a2d')));light(270,290,106,1.4,6,1)
  for(let i=0;i<7;i++)place(304+i*8.4,296+i*4.2,106,i%6?0:.4,2.4,(b,x,y,z)=>g.torii(b,x,y,z,2.5,ACROSS,true))
  place(304,344,106,.8,1.6,(b,x,y,z)=>{b.box([x,y+.3,z],[1.3,.7,1.3],hex('#8d918a'));b.box([x,y+.7,z],[1.5,.12,1.5],hex('#a1a49c'));g.torii(b,x,y+.72,z,.9,ALONG,false,false)})
  s.put(...ground(220,262,106),0,1,(b,_x,_y,_z)=>g.fence(b,[at(178,280,106),at(222,254,106),at(262,272,106)]))
  place(222,280,106,1.4,.5,(b,x,y,z,random)=>{for(let i=0;i<7;i++){const [u,w]=ground(222+(i-3)*7,280+(i-3)*3.4,106);b.box([u,y+.05,w],[.34,.26,2.6],mixed('#5a4132','#6d5140',random),0)}void x;void z})
  for(const [px,py] of [[196,318],[250,334],[340,352],[402,322]] as Spot[]){place(px,py,106,.35,1.6,(b,x,y,z)=>g.stoneLantern(b,x,y,z,.95));light(px,py,106,1,4.4,.8)}

  floatingShrine(s);floatingGarden(s)
  for(const [px,py] of [[1210,170],[1570,170],[1390,60]] as Spot[])s.peaks.push([...ground(px,py,GARDEN.up)].flatMap((v,i)=>i?[level(GARDEN.up),v]:[v]) as Vec3)
  // The strongest lights also shine on the pets.
  s.lamp(...ground(652,240,136),2,[.95,.62,.3],8)
  s.lamp(...ground(870,392,76),1.8,[1.1,.6,.26],7.5)
  s.lamp(...ground(1000,424,57),2.4,[.95,.68,.34],8)
  s.lamp(...ground(1322,850,11),1.6,[.8,.52,.25],6)
}
type Spot3=[number,number,number]
const mixed=(a:string,b:string,random:()=>number):Color=>{const t=random(),p=hex(a),q=hex(b);return p.map((v,i)=>v+(q[i]-v)*t) as Color}

/** Flagstones, rows of rice and litter, laid on the ground in the pattern of the painting. */
function paving(s:Place,chart:Chart){
  s.put(0,0,0,0,(b,_x,_y,_z,random)=>{
    const step=.8
    for(let k=-66;k<=66;k++)for(let i=-66;i<=66;i++){
      const x=(i+(k&1)*.5)*step,z=k*step,kind=chart.ground(x,z)
      if(kind!=='pave'||random()<.05)continue
      const w=step*(.86+random()*.1),d=step*(.86+random()*.1),y=chart.height(x,z)
      if(chart.zoneAt(x,z)?.ground==='water'||chart.zoneAt(x+.5,z+.5)!==chart.zoneAt(x-.5,z-.5))continue
      const color=tint('pave',x*2.1,z*2.1,random())
      b.box([x+(random()-.5)*.06,y-.01,z+(random()-.5)*.06],[w,.12+random()*.05,d],random()<.12?mixed('#6c7c58','#7f8d66',random):color,(random()-.5)*.05)
    }
    // Seedlings stand in rows along the fields.
    for(let k=-96;k<=150;k++)for(let i=-96;i<=150;i++){
      const x=i*.27,z=k*.6
      if(hypot(x,z)>54||chart.zoneAt(x,z)?.ground!=='rice')continue
      const y=chart.height(x,z),h=.34+.14*random(),u=x+(random()-.5)*.1,color=mixed('#6b973c','#a3c457',random)
      b.slot=22
      for(let j=0;j<3;j++){const a=j*2.1+i,l=.13+random()*.07;b.triangle([u-.05,y-.02,z],[u+.05,y-.02,z+.03],[u+cos(a)*l,y+h,z+sin(a)*l],color,[u,y-1,z])}
      b.slot=0
    }
  })
}
/** Grass, reeds and flowers. */
function growth(s:Place,chart:Chart){
  s.put(0,0,0,0,(b,_x,_y,_z,random)=>{
    const greens=['#4d7140','#618647','#789a50','#93b05c'].map(hex),dark=['#2f4f39','#3d613f','#507546'].map(hex),litter=['#c26a33','#d98b3f','#9a4a2c','#e0a64c'].map(hex)
    for(let i=0;i<10500;i++){
      const x=(random()-.5)*104,z=(random()-.5)*104,kind=chart.ground(x,z)
      if(!kind||kind==='pave'||kind==='stairs'||kind==='rice'||kind==='water'||kind==='rock'||kind==='earth')continue
      const dense=cloud(x*.4,z*.4)
      if(dense<.34)continue
      const y=chart.height(x,z),edge=chart.shore(x,z)<.8
      if(kind==='leaf'){if(random()<.6){const a=random()*6;b.triangle([x,y+.05,z],[x+cos(a)*.2,y+.07,z+sin(a)*.2],[x+cos(a+1.4)*.18,y+.06,z+sin(a+1.4)*.18],litter[floor(random()*4)],[x,y-1,z])}else g.blades(b,x,y,z,.26,mixed('#7c8444','#a08a45',random),random);continue}
      const set=kind==='moss'?dark:greens
      g.blades(b,x,y,z,(edge?.62:.27)+.26*dense*random(),set[floor(random()*set.length)],random,random()<.035?hex(random()<.5?'#f4eee0':'#f0c9d4'):undefined)
    }
    for(const [px,py,up,spread,count,color] of BEDS)for(let i=0;i<count;i++){
      const a=random()*PI*2,d=spread*Math.sqrt(random()),[x,z]=ground(px+cos(a)*d,py+sin(a)*d*.5,up),kind=chart.ground(x,z)
      if(!kind||kind==='water'||kind==='pave'||kind==='rice'||kind==='stairs')continue
      g.blades(b,x,chart.height(x,z),z,.42+random()*.3,mixed('#3f6b41','#6d9a4c',random),random,hex(color))
    }
  })
}

/** A small island of its own land, hanging in the air. */
function islet(s:Place,spot:{px:number;py:number;up:number},zones:(at:(u:number,v:number)=>Point)=>[Zone[],Cover[]],draw:(b:Builder,chart:Chart,at:(u:number,v:number,h?:number)=>Vec3,random:()=>number)=>void){
  const [cx,cz]=ground(spot.px,spot.py,spot.up),y=level(spot.up)
  // u and v are pixels from the middle of the island in the painting.
  const local=(u:number,v:number):Point=>{const a=u/PX,b=v/PX*2;return [(b+a)*Math.SQRT1_2,(b-a)*Math.SQRT1_2]}
  const [land,covers]=zones(local),chart=new Chart(land,covers,.08)
  let water:Builder|undefined
  s.put(cx,cz,0,0,b=>{
    const random=seeded(431),old=b.shift
    b.shift=[cx,y,cz]
    water=new Builder(undefined,0);water.shift=[cx,y,cz]
    chart.build(b,water,5.6,false)
    draw(b,chart,(u,v,h=0)=>{const [x,z]=local(u,v);return [x,h,z]},random)
    b.shift=old
  })
  const isle=s.float(cx,cz,y,10.8,chart)
  s.pours.push(b=>{if(water)b.append(water)})
  /** Trunks, walls and stones that a body has to walk around, in the same pixels. */
  const bar=(...list:[u:number,v:number,r:number,top:number][])=>{for(const [u,v,r,top] of list){const [x,z]=local(u,v);s.obstacles.push({x:cx+x,z:cz+z,r,top,isle})}}
  const haunt=(kind:HauntKind,u:number,v:number,r:number,top=1)=>{const [x,z]=local(u,v);s.haunt(kind,cx+x,cz+z,r,top)}
  return {bar,haunt,at:(u:number,v:number,h=0):Vec3=>{const [x,z]=local(u,v);return [cx+x,y+h,cz+z]},chart}
}
const round_=(rx:number,ry:number,wob:number,at:(u:number,v:number)=>Point,n=26)=>Array.from({length:n},(_,i)=>{const a=i/n*PI*2,k=1+wob*sin(a*3+1)+wob*.7*sin(a*5);return at(cos(a)*rx*k,sin(a)*ry*k)})

/** The island of the lantern shrine in the south-west. */
function floatingShrine(s:Place){
  const isle=islet(s,SHRINE,at=>[
    [{ground:'grass',y:0,outline:round_(164,82,.045,at)},{ground:'grass',y:.75,outline:[[-96,14],[-30,34],[14,20],[60,30],[150,2],[164,-10],[120,-64],[0,-90],[-110,-64],[-158,-14]].map(([u,v])=>at(u,v))}],
    [{ground:'pave',outline:[[28,48],[58,30],[92,46],[62,64]].map(([u,v])=>at(u,v))}],
  ],(b,chart,at,random)=>{
    const top=(u:number,v:number):Vec3=>{const p=at(u,v);p[1]=chart.height(p[0],p[2]);return p}
    const tree=(u:number,v:number,h:number,w:number,leaf:g.Leaf,bloom=0)=>g.tree(b,...top(u,v),h,w,random,leaf,bloom)
    for(const [u,v,h,w] of [[-128,-20,6.4,2.9],[-96,-46,7,3.2],[-56,-66,7.4,3.2],[86,-52,6.8,3.1],[120,-34,6.2,2.9],[146,-14,5.4,2.4],[-146,2,5,2.3]])tree(u,v,h,w,'deep')
    tree(-22,-62,7.2,3.1,'pink');tree(20,-68,8.2,3.7,'pink');tree(122,-8,4.8,2.2,'pink')
    g.bonsai(b,...top(-84,14),5.4,3,random,.4);g.bonsai(b,...top(104,14),5.2,2.7,random,2.2)
    g.shrineHall(b,...top(4,2),PI/2,.72,random,g.TILE)
    g.steps(b,at(72,40,0),at(38,20,.95),2,random,hex('#b7ab90'))
    g.torii(b,...top(74,44),3.2,ACROSS,true)
    for(const [u,v,yaw] of [[22,34,0],[52,12,0],[88,30,0]])g.banner(b,...top(u,v),2.6,yaw,'#7c6aa0')
    for(const [u,v] of [[-34,56],[0,60],[42,66],[82,60],[104,44],[128,30],[-70,40]])g.stoneLantern(b,...top(u,v),1.05)
    pasture(b,chart,random,520,'#eef0d2')
  })
  for(const [u,v] of [[-34,56],[0,60],[42,66],[82,60],[104,44],[128,30],[-70,40]])s.glim(isle.at(u,v,1.2),4.4,.9)
  isle.bar([4,2,3,5],[-84,14,.7,3],[104,14,.7,3],[74,44,.5,3],...[[-128,-20],[-96,-46],[-56,-66],[86,-52],[120,-34],[146,-14],[-146,2],[-22,-62],[20,-68],[122,-8]].map(([u,v])=>[u,v,.55,6] as [number,number,number,number]),...[[-34,56],[0,60],[42,66],[82,60],[104,44],[128,30],[-70,40]].map(([u,v])=>[u,v,.35,1.4] as [number,number,number,number]))
  isle.haunt('shrine',40,38,.9);isle.haunt('garden',-60,20,2);isle.haunt('open',-104,8,.6);isle.haunt('open',118,16,.6)
  s.glim(isle.at(40,14,2),9,1.15);s.glim(isle.at(-14,-6,2),6,.8)
}
/** The garden island high above the north-east. Its pond pours into the lake below. */
function floatingGarden(s:Place){
  const pond=[[-124,48],[-104,22],[-70,2],[-30,-4],[4,10],[20,32],[-10,48],[-60,62],[-110,68],[-150,66]] as Spot[]
  const isle=islet(s,GARDEN,at=>[
    [{ground:'grass',y:0,outline:round_(172,88,.04,at)},{ground:'moss',y:.95,outline:[[-150,-10],[-116,8],[-84,-8],[-62,-26],[-30,-40],[0,-88],[-100,-62]].map(([u,v])=>at(u,v))},{ground:'grass',y:.55,outline:[[44,-4],[80,16],[166,14],[168,-22],[110,-60],[30,-86],[4,-60],[20,-30]].map(([u,v])=>at(u,v))},
      {ground:'water',y:-.3,outline:pond.map(([u,v])=>at(u,v))},{ground:'water',y:.35,outline:[[-66,4],[-36,2],[-20,-34],[-38,-40],[-58,-18]].map(([u,v])=>at(u,v))}],
    [{ground:'pave',line:[[36,30],[20,6],[60,-2],[96,8]].map(([u,v])=>at(u,v)),width:1.7},{ground:'pave',line:[[-116,16],[-92,-18],[-64,-32]].map(([u,v])=>at(u,v)),width:1.6}],
  ],(b,chart,at,random)=>{
    const top=(u:number,v:number):Vec3=>{const p=at(u,v);p[1]=chart.height(p[0],p[2]);return p}
    for(const [u,v,h,w] of [[-150,-4,5,2.3],[-136,-26,6,2.6],[-84,-62,6.6,2.9],[36,-72,7.6,3.4],[96,-56,7,3.1],[8,-78,6.6,2.9]])g.tree(b,...top(u,v),h,w,random,'deep')
    g.tree(b,...top(154,-12),7.4,3.2,random,'green');g.tree(b,...top(116,-40),6,2.7,random,'green');g.bonsai(b,...top(98,46),3.6,2.2,random,1,'green')
    g.tree(b,...top(10,-28),6.8,3.8,random,'pink')
    for(let i=0;i<34;i++){const q=top(-128+random()*86,-34-random()*24);g.bamboo(b,...q,3.6+random()*1.6,random)}
    g.shrine(b,...top(-98,-30),0,.8,random,g.TILE,hex('#4d3a33'))
    for(const [u,v] of [[-112,-10],[-74,-16]]){const [x,y,z]=top(u,v);b.box([x,y+.4,z],[.36,.9,.36],hex('#838a83'));b.ellipsoid([x,y+1.02,z],[.17,.28,.17],hex('#ff9a3c'),1,1)}
    g.cottage(b,...top(92,-18),0,.84,random)
    g.footbridge(b,at(-62,20,.12),at(-14,4,.2),1.3,.62)
    g.torii(b,...top(26,14),3.6,ALONG,false)
    for(const [u,v,z] of [[-110,24,.7],[-96,14,.8],[-80,6,.7],[-14,-14,.8],[-6,0,.6],[14,14,.6],[26,30,.7],[20,42,.6],[2,50,.6],[-20,56,.6],[-52,66,.5],[-24,-30,.7],[-66,-10,.7]])g.boulder(b,...top(u,v),z,random)
    for(const [u,v] of [[-84,40],[-64,30],[-40,42],[-90,56],[-20,26],[-60,50],[-34,22],[-104,52]]){const p=at(u,v,-.3);g.lily(b,...p,.26+random()*.14,random,random()<.6)}
    for(const [u,v,c] of [[40,44,'#c9c6f0'],[70,40,'#f1d3da'],[58,30,'#8f86d2'],[120,26,'#f1d3da'],[30,58,'#eef0d2'],[-126,24,'#c9c6f0'],[70,-14,'#f3c3cd'],[134,8,'#f3c3cd']] as [number,number,string][])for(let i=0;i<26;i++){const a=random()*6.28,d=13*Math.sqrt(random());g.blades(b,...top(u+cos(a)*d,v+sin(a)*d*.5),.4+random()*.3,mixed('#3f6b41','#6d9a4c',random),random,hex(c))}
    pasture(b,chart,random,420,'#f1d3da')
  })
  for(const [u,v,h,r,p] of [[-112,-10,1.6,5,1],[-74,-16,1.6,5,1],[92,0,1.6,8,1.15],[128,4,1.4,5,.8],[-98,-14,1.8,5,.8]])s.glim(isle.at(u,v,h),r,p)
  isle.bar([-98,-30,1.2,3.4],[92,-18,2.3,4],[26,14,.5,3.6],[10,-28,.6,6],[98,46,.6,3],...[[-150,-4],[-136,-26],[-84,-62],[36,-72],[96,-56],[8,-78],[154,-12],[116,-40]].map(([u,v])=>[u,v,.55,6] as [number,number,number,number]),...[[-110,24],[-96,14],[-80,6],[-14,-14],[-6,0],[14,14],[26,30],[20,42]].map(([u,v])=>[u,v,.6,.8] as [number,number,number,number]))
  s.chimneys.push(isle.at(92,-18,.55+4.52*.84))
  isle.haunt('garden',60,32,2.4);isle.haunt('garden',126,18,1.8);isle.haunt('tree',10,-28,.7,6);isle.haunt('shrine',44,8,.8)
  s.bridges.push({from:isle.at(-62,20,.17),to:isle.at(-14,4,.25),hump:.62})
  // The stream leaps from the rim into the pool behind the long bridge.
  const lip=isle.at(-134,62,-.3),[lx,lz]=ground(...GARDEN.land,0),out=hypot(lx-lip[0],lz-lip[2])||1,nx=(lx-lip[0])/out,nz=(lz-lip[2])/out
  s.pours.push(b=>{
    // It slides over the rim, then falls straight.
    const n=24,p=(side:number,k:number):Vec3=>{const t=max(0,k-2)/(n-2),q=k<2?-.12+.12*k:.24+.76*Math.sqrt(t),w=(1.7-.45*t)*side,wave=.07*sin(k*1.9+side*2);return [lip[0]+(lx-lip[0])*q-(w+wave)*Math.SQRT1_2,lip[1]+.06+(LEVEL-lip[1])*t,lip[2]+(lz-lip[2])*q+(w+wave)*Math.SQRT1_2]}
    for(let k=0;k<n;k++)b.quad(p(-1,k),p(1,k),p(1,k+1),p(-1,k+1),[0,k<3||k>n-2?.9:0,1],[lip[0]-nx*9-4,p(0,k)[1],lip[2]-nz*9-4])
  })
  for(const [u,w] of [[0,0],[.8,-.6],[-.8,.6],[.3,.9]])s.spray.push([lx+u,LEVEL+.1,lz+w])
}
/** Short grass and small flowers on a floating island. */
function pasture(b:Builder,chart:Chart,random:()=>number,count:number,flower:string){
  for(let i=0;i<count*2.4;i++){
    const x=(random()-.5)*23,z=(random()-.5)*23,kind=chart.ground(x,z)
    if(kind!=='grass'&&kind!=='moss')continue
    g.blades(b,x,chart.height(x,z),z,.24+random()*.2,mixed('#4e7a40','#93b85a',random),random,random()<.3?hex(flower):undefined)
  }
}
