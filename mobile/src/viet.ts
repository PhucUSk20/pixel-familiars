import type {Slot} from '../../extensions/codex/spark-glb'
import type {Card} from '../../extensions/codex/world3d/lore'
import type {BellMode,Mode,channels} from '../../extensions/codex/spark-mix'
import type {Disaster,Feast,Rarity,RuinKind,SeasonChoice,SignKind,SoulStyle} from '../../extensions/codex/world3d/choices'
import type {Graphics} from '../../extensions/codex/world3d/graphics'
import type {LightState,SessionLight} from '../../extensions/codex/session-state'

export const TYPES:Record<Card['types'][number],string>={fire:'Lửa',water:'Nước',ice:'Băng',electric:'Điện',psychic:'Siêu linh',dragon:'Rồng',ghost:'Ma',dark:'Bóng tối',
  fairy:'Tiên',steel:'Thép',fighting:'Giác đấu',ground:'Đất',flying:'Bay',normal:'Thường',grass:'Cỏ',poison:'Độc'}

/** Who they are, by the id of the map. */
export const STORIES:Record<string,string>={
  dialga:'Thời gian bắt đầu trôi khi Dialga ra đời. Tương truyền nhịp tim của nó giữ cho từng giờ tiếp nối nhau.',
  palkia:'Palkia cai quản không gian và sống trong khe hở cạnh thế giới này. Nơi nó bẻ cong không trung, những vùng đất xa nhau chạm vào nhau.',
  giratina:'Bị trục xuất vì sự hung bạo, Giratina dõi theo thế giới này từ Thế giới Biến dạng, nơi trên và dưới không còn ý nghĩa.',
  arceus:'Arceus nở ra từ một quả trứng ở nơi chưa có gì tồn tại. Truyền thuyết Sinnoh kể rằng nó đã tạo nên vạn vật.',
  regigigas:'Tương truyền Regigigas từng dùng dây kéo cả lục địa. Sau giấc ngủ dài, nó cần thời gian để lấy lại sức mạnh.',
  heatran:'Heatran sống trong hang núi lửa, dùng móng hình chữ thập bò trên vách và trần đá. Máu nó sôi như dung nham.',
  'mewtwo-m':'Được tạo ra từ gen của Mew trong phòng thí nghiệm, nó tự hỏi mình là ai rồi rời đi để tự tìm câu trả lời. Sức mạnh của nó thăng hoa thành Mega Mewtwo X.',
  'mewtwo-f':'Một Mewtwo khác với quá khứ của riêng mình. Nó đến để che chở những sinh vật bị con người biến thành vũ khí, và thăng hoa thành Mega Mewtwo Y.',
  lugia:'Người canh giữ biển cả ngủ dưới đáy sâu. Một nhịp cánh của Lugia đủ gây bão suốt bốn mươi ngày, nên nó luôn tránh xa bờ.',
  'ho-oh':'Ho-Oh ban sự sống mới cho ba Pokémon sau khi ngọn tháp cháy, rồi bay khắp trời tìm một người có trái tim trong sáng.',
  groudon:'Groudon nâng đất liền lên bằng ánh sáng làm khô nước lũ. Kyogre là kẻ thù xưa; khi hai bên gặp nhau, thế giới rung chuyển.',
  kyogre:'Kyogre mở rộng biển bằng những cơn mưa bất tận và ngủ trong rãnh sâu đại dương. Groudon là kẻ thù xưa của nó.',
  rayquaza:'Rayquaza sống hàng thiên niên kỷ trong tầng ozon. Khi Groudon và Kyogre giao chiến, nó hạ xuống để trấn an cả hai.',
  latias:'Latias hiểu lòng người. Cô bẻ cong ánh sáng quanh lớp lông để ẩn mình trước kẻ có ý xấu. Latios là anh trai của cô.',
  latios:'Latios có thể cho người khác thấy điều mình từng thấy hay đang nghĩ. Cậu chỉ chiến đấu vì người có trái tim nhân hậu. Latias là em gái của cậu.',
  deoxys:'Một virus từ vũ trụ biến đổi khi trúng tia laser và trở thành Deoxys. Viên tinh thể trước ngực chính là bộ não của nó.',
  reshiram:'Reshiram giúp người muốn dựng nên thế giới của sự thật. Lửa ở đuôi nó khuấy động không khí và đổi cả thời tiết địa cầu.',
  zekrom:'Zekrom giúp người muốn dựng nên thế giới của lý tưởng. Nó ẩn trong mây giông, và chiếc đuôi tạo ra sấm sét.',
  kyurem:'Chiếc vỏ trống còn lại khi một con rồng tách thành Reshiram và Zekrom. Nó đợi trong giá lạnh, chờ sự thật hoặc lý tưởng lấp đầy.',
  xerneas:'Khi cặp sừng tỏa bảy sắc, người ta nói Xerneas ban phát sự sống vĩnh hằng. Nó từng ngủ nghìn năm trong hình một cái cây.',
  yveltal:'Khi cánh và lông đuôi xòe ra rực đỏ, Yveltal hút lấy sự sống xung quanh. Sau đó nó lại ngủ trong hình chiếc kén.',
  zygarde:'Zygarde canh giữ sự cân bằng của tự nhiên. Khi cân bằng lâm nguy, mọi tế bào của nó tụ lại thành hình dạng hoàn chỉnh này.',
  hoopa:'Những chiếc vòng của Hoopa kéo mọi thứ xuyên không gian. Ở dạng được giải phong, sức mạnh từng quá lớn nên nó bị nhốt vào một chiếc bình.',
  solgaleo:'Linh thú nuốt mặt trời. Solgaleo được tôn kính như sứ giả mở lối sang thế giới khác.',
  lunala:'Linh thú gọi mặt trăng. Lunala uống ánh sáng và biến ngày rực rỡ nhất thành đêm.',
  necrozma:'Necrozma từng soi sáng cả một thế giới rồi mất ánh sáng vì lòng tham của con người. Từ đó nó đi tìm ánh sáng trong đau đớn.',
  zacian:'Vị anh hùng chém đứt mọi thứ bằng một nhát. Mang thanh kiếm gỉ thuở xưa, Zacian cùng Zamazenta chống lại Ngày Đen Tối.',
  zamazenta:'Vị anh hùng không gì lay chuyển nổi. Mang tấm khiên gỉ thuở xưa, Zamazenta cùng Zacian chống lại Ngày Đen Tối.',
  eternatus:'Eternatus rơi xuống cùng một thiên thạch hai mươi nghìn năm trước. Lõi trong ngực nó hút năng lượng từ vùng đất Galar.',
  'calyrex-ice':'Vị vua từng trị vì Galar, nay đoàn tụ với Glastrier. Cả hai cùng cưỡi như một, và mùa đông theo sau từng bước chân.',
  'calyrex-shadow':'Vị vua từng trị vì Galar, nay đoàn tụ với Spectrier. Cả hai như một, phi xuyên màn đêm.',
  koraidon:'Koraidon đến từ quá khứ xa xưa và giống sinh vật mà sách cổ gọi là Vua Có Cánh.',
  miraidon:'Miraidon đến từ tương lai xa xôi và giống sinh vật mà sách cổ gọi là Mãng Xà Sắt.',
  terapagos:'Terapagos ngủ trong pha lê bên dưới Vùng Số Không. Ánh sáng của năng lượng Terastal được cho là bắt nguồn từ nó.',
}
/** What is different in another form. */
export const FORMS:Partial<Record<Slot,string>>={
  'Terapagos Terastal':'Nó bọc mình trong năng lượng Terastal; chiếc mai thành tấm khiên mà đòn đầu tiên không thể phá.',
  'Terapagos Stellar':'Hình dạng hoàn chỉnh: cả một thế giới pha lê nằm trên mai, bao quanh là ánh sáng của mọi hệ.',
  'Koraidon Apex Build':'Sức mạnh trọn vẹn đã trở lại: nó đứng thẳng, chùm lông mào xòe ra, trong cổ họng là hơi thở của mặt trời cổ đại.',
  'Miraidon Ultimate Mode':'Sức mạnh trọn vẹn đã trở lại: nó lơ lửng trên dòng điện của chính mình, lông ánh sáng mở ra quanh đầu.',
  'Dialga Origin':'Ở dạng Khởi Nguyên, Dialga giống đấng sáng tạo hơn, và thời gian chảy theo ý nó.',
  'Palkia Origin':'Ở dạng Khởi Nguyên, Palkia đứng bằng bốn chân và nhào nặn không gian không giới hạn.',
  'Giratina Origin':'Đây là hình dạng của nó trong Thế giới Biến dạng, nơi nó không cần đến đôi chân.',
  'Mega Mewtwo X':'Tâm trí giờ điều khiển cơ bắp: chỉ một cú đá đủ làm rung chuyển cả tòa nhà.',
  'Mega Mewtwo Y':'Cơ thể nhỏ lại vì toàn bộ sức mạnh đã dồn vào tâm trí.',
  'Primal Groudon':'Groudon lấy lại năng lượng tự nhiên từng mất. Dung nham chảy khắp cơ thể.',
  'Primal Kyogre':'Kyogre lấy lại năng lượng tự nhiên từng mất. Biển cả tỏa sáng xuyên qua cơ thể.',
  'Mega Rayquaza':'Rayquaza ăn thiên thạch qua bao thời đại, và sức mạnh ấy giúp nó tự biến đổi để bảo vệ hành tinh.',
  'Deoxys Attack':'Ở dạng này, Deoxys bỏ hết phòng thủ để đổi lấy sức công phá.',
  'Deoxys Defense':'Ở dạng này, cơ thể Deoxys khép lại thành tấm khiên.',
  'Deoxys Speed':'Ở dạng này, Deoxys nhẹ đi và nhanh hơn mọi dạng khác.',
  'White Kyurem':'Kyurem đã đón Reshiram vào mình. Ngọn lửa của sự thật giờ cháy bên trong lớp băng.',
  'Black Kyurem':'Kyurem đã đón Zekrom vào mình. Tia sét của lý tưởng giờ chạy xuyên qua lớp băng.',
  'Mega Zygarde':'Toàn bộ trật tự tụ lại thành một vũ khí, dành cho hiểm họa mà không gì khác ngăn nổi.',
  'Necrozma Dusk Mane':'Necrozma giữ lấy Solgaleo và uống ánh sáng của mặt trời.',
  'Necrozma Dawn Wings':'Necrozma giữ lấy Lunala và uống ánh sáng của mặt trăng.',
  'Ultra Necrozma':'Trong khoảnh khắc, ánh sáng trở về, và cùng với nó là hình dạng thuở xưa.',
  'Eternamax Eternatus':'Toàn bộ năng lượng của Power Spot đổ vào nó. Chính điều này đã gây ra Ngày Đen Tối.',
}
export const HOMES:Record<string,string>={
  'Walks on land and water':'Đi trên đất và mặt nước','Flies':'Bay','Floats above the ground':'Lơ lửng trên mặt đất','Swims':'Bơi','Walks and flies':'Đi bộ và bay','Stays high in the sky':'Ở trên trời cao'}
export const WEATHER:Record<string,string>={
  'brings the rain':'Mang mưa đến','calls the primordial sea':'Gọi biển nguyên thủy','drives the clouds away':'Xua tan mây','makes the sun blaze':'Khiến mặt trời rực cháy','calms the sky':'Làm dịu bầu trời',
  'wakes the storm':'Đánh thức cơn bão','leaves a rainbow':'Để lại cầu vồng','warms the air':'Sưởi ấm không khí','gathers the thunderclouds':'Gom mây giông','brings the cold':'Mang giá lạnh đến','brings the snow':'Mang tuyết đến',
  'drinks the light':'Uống ánh sáng','swallows the sun':'Nuốt mặt trời','swallows the moon':'Nuốt mặt trăng','gives the light back':'Trả lại ánh sáng','darkens the day':'Làm ngày tối lại','brings the Darkest Day':'Mang Ngày Đen Tối đến',
  'clears the sky with Teraform Zero':'Quét sạch bầu trời bằng Teraform Zero','awakens the sun':'Đánh thức mặt trời'}

export const SEASON:Record<SeasonChoice,string>={calendar:'Theo lịch',cycle:'Bốn mùa tự trôi',spring:'Xuân',summer:'Hạ',autumn:'Thu',winter:'Đông',off:'Nguyên bản'}
export const SOUL:Record<SoulStyle,string>={mixed:'Hỗn hợp',flame:'Đốm lửa',grove:'Mộc linh',fox:'Hồ ly ánh trăng',moon:'Thỏ sao',bell:'Chuông trời',pilgrim:'Lữ khách u linh'}
export const FEAST:Record<Feast,string>={newyear:'Giao thừa dương lịch',tet:'Tết Nguyên đán',moon:'Đêm Trung thu',eclipse:'Nhật thực',bloodmoon:'Trăng máu',clouds:'Biển mây',meteors:'Mưa sao băng',aurora:'Cực quang mùa đông'}
export const DISASTER:Record<Disaster,string>={time:'Dialga · Thời gian đứng lại rồi chảy ngược',space:'Palkia · Không gian vỡ thành mảnh trôi nổi',mirror:'Giratina · Thung lũng đảo ngược hiện trên trời',
  magma:'Groudon · Đất nứt, dung nham chảy xuống hồ',flood:'Kyogre · Biển dâng phủ thung lũng',storm:'Rayquaza · Bão lớn khép quanh thung lũng',genesis:'Arceus · Ánh sáng thiêng tạo lại mặt đất'}
export const RUIN:Record<RuinKind,string>={gate:'Cổng Trời · Cánh cổng mở giữa tầng mây',court:'Tòa Phán Xét · Chiếc cân cổ đo sức các huyền thoại',tomb:'Mộ Hư Không · Chín sợi xích khóa một quan tài',
  stars:'Đài Thiên Văn · Những vòng lớn xoay theo đội hình pet',tree:'Cây Thế Giới · Cây thiêng mọc lên từ lòng hồ'}
export const RARE:Record<Rarity,string>={Rare:'Hiếm','Very rare':'Rất hiếm',Legendary:'Huyền thoại',Mythic:'Thần thoại'}
export const SIGN:Record<SignKind,{name:string;title:string}>={
  souls:{name:'Mưa sao hồn',title:'Sao rơi như những linh hồn đi tìm huyền thoại chúng từng biết. Cây Thế Giới có thể đáp lời.'},
  bloodmoon:{name:'Trăng đỏ',title:'Thù xưa thức giấc dưới vầng trăng đỏ. Mộ Hư Không có thể mở.'},
  totality:{name:'Nhật thực toàn phần',title:'Mặt trăng che mặt trời, sao hiện giữa ban ngày. Đài Thiên Văn có thể xuất hiện.'},
  twins:{name:'Hai mặt trăng',title:'Vầng trăng thứ hai mọc lên, mặt hồ dâng về phía cả hai. Cổng Trời có thể mở.'},
  nine:{name:'Chín thế giới thẳng hàng',title:'Ánh sáng của chín thế giới rọi xuống mặt hồ. Tòa Phán Xét hoặc Arceus có thể đáp lời.'},
  rent:{name:'Bầu trời bị xé đôi',title:'Một bầu trời khác nhìn qua vết rách. Giratina hoặc Palkia có thể vươn qua.'},
  lastday:{name:'Ngày cuối của thung lũng',title:'Một thế giới rực cháy rơi xuống, mọi huyền thoại đứng cùng nhau. Cú va chạm có thể đánh thức Cổ Thần.'},
}
export const MODE:Record<Mode,string>={living:'Thế giới sống',zen:'Thiền',focus:'Tập trung sâu',rainy:'Ngày mưa',night:'Đêm'}
export const MODE_NOTE:Record<Mode,string>={living:'Đầy đủ gió, nước, pet, giao chiến và chuông.',zen:'Chủ yếu tiếng nước và gió, không có giao chiến.',focus:'Gần như yên tĩnh; chuông chỉ vang khi AI xong task.',rainy:'Tiếng mưa là chính.',night:'Côn trùng đêm và gió nhẹ.'}
export const BELL:Record<BellMode,string>={all:'Xong task và gửi prompt',done:'Chỉ khi AI xong task',off:'Không kêu'}
export const CHANNEL:Record<keyof typeof channels,string>={volume:'Tổng',water:'Suối và biển',wind:'Gió và lá',rain:'Mưa và giông',nature:'Chim, côn trùng',petVolume:'Pet',battle:'Giao chiến',bell:'Chuông đền'}
export const GRAPHICS:Record<Graphics,string>={eco:'Tiết kiệm · 12 FPS',balanced:'Cân bằng · 24 FPS',high:'Cao · 30 FPS',cinematic:'Điện ảnh · tới 60 FPS',adaptive:'Tự động theo tải'}
export const MAP=(gen:number)=>gen===0?'Đấu trường':gen>9?'Thung lũng':'Đảo Gen '+gen

export const STATE:Record<LightState,string>={working:'Đang làm',testing:'Đang chạy test',approval:'Chờ bạn duyệt',completed:'Đã xong',failed:'Gặp lỗi',idle:'Đang nghỉ'}
export const sessionName=({kind,number}:Pick<SessionLight,'kind'|'number'>)=>(kind==='claude'?'Claude ':'Codex ')+number

const EXACT:Record<string,string>={
  'Sound on · M to mute':'Đã bật âm thanh',
  'Silent · M to resume':'Đã tắt âm thanh',
  'The mountain stirs · H eclipse · Shift H blood moon':'Cổ Thần đang thức tỉnh',
  'Follow the gold path · approach the crystal on foot':'Đi theo lối vàng đến tinh thể',
  'Wait until the other event ends':'Hãy chờ sự kiện hiện tại kết thúc',
  'You kneel before the altar':'Đang cầu nguyện',
  'Checks passed · the legends answer':'Kiểm tra đã đạt · các huyền thoại đáp lời',
  'A check failed · clouds gather':'Có kiểm tra bị lỗi · mây đen kéo đến',
  'Something great is going on already':'Một sự kiện lớn đang diễn ra',
  'Return to the view of the Valley first':'Hãy về toàn cảnh thung lũng trước',
  'The Ancient waits until the Valley is quiet':'Cổ Thần đợi thung lũng yên tĩnh',
  'The Ancient waits until the altar is quiet':'Cổ Thần đợi bệ thờ yên tĩnh',
  'The Ancients sleep below Lantern Valley':'Cổ Thần ngủ dưới Thung lũng Đèn lồng. Hãy về đó trước',
  'The disasters of the legends happen in Lantern Valley':'Thiên tai chỉ xảy ra ở Thung lũng Đèn lồng',
  'The ruins of the lost age appear over Lantern Valley':'Tàn tích chỉ hiện ở Thung lũng Đèn lồng',
  'The signs come over Lantern Valley':'Điềm trời chỉ hiện ở Thung lũng Đèn lồng',
  'The stone shrine appears in Lantern Valley':'Đền đá chỉ hiện ở Thung lũng Đèn lồng',
  'Disasters are all movement, so they rest while reduced motion is on':'Điện thoại đang bật giảm chuyển động nên thiên tai tạm nghỉ',
  'The ruins are all movement, so they rest while reduced motion is on':'Điện thoại đang bật giảm chuyển động nên tàn tích tạm nghỉ',
  'The signs are all movement, so they rest while reduced motion is on':'Điện thoại đang bật giảm chuyển động nên điềm trời tạm nghỉ',
  'Nights fall in the Valley and the Arena. Go there to see it':'Hãy về Thung lũng hoặc Đấu trường để xem',
  'The camera stands still':'Camera đứng yên',
  'The camera turns slowly · R to stop':'Camera đang xoay chậm',
  'A slow tour of the island · pinch to zoom, press C to stop':'Đang tham quan đảo · chụm tay để phóng to',
  'The pets roam the whole map now · F calls them back':'Pet đi khắp bản đồ',
  'The pets come back to where you look':'Pet quay về nơi bạn đang nhìn',
  'Back above the island':'Trở lại toàn cảnh',
  'After this duel':'Hãy đợi trận đấu này xong',
  'Somebody gathers power…':'Một pet đang tụ sức mạnh…',
  'A duel is on already':'Đang có một trận đấu',
  'A duel needs two pets':'Cần ít nhất hai pet để đấu',
  'A duel is next, as soon as everybody is ready':'Trận đấu sẽ bắt đầu khi mọi pet sẵn sàng',
  'A challenge is called…':'Lời thách đấu đã vang lên…',
  'Nobody can change just now. Try again in a moment':'Chưa pet nào đổi dạng được. Hãy thử lại sau',
  'No two pets found room for a duel. Try again in a moment':'Chưa đủ chỗ cho trận đấu. Hãy thử lại sau',
  'The temple bell rings':'Chuông đền vang lên',
  'Lantern lit':'Đã thắp đèn lồng',
  'All three seals are open':'Cả ba ấn đã mở',
}
const LIKE:[RegExp,(...found:string[])=>string][]=[
  [/^You ride (.+)/,name=>name],
  [/^Recovering · (.+)/,left=>left],
  [/^Watching (.+?) · /,name=>'Đang theo dõi '+name],
  [/^Now watching (.+)/,name=>'Đang theo dõi '+name],
  [/^(.+) answers with a roar\.$/,name=>name+' gầm đáp lại'],
  [/^(.+) gathers its power…$/,name=>name+' đang tụ sức mạnh…'],
  [/^(.+) is changing right now$/,name=>name+' đang đổi dạng'],
  [/^(.+) lives here now$/,name=>name+' từ nay ở lại đảo'],
  [/^(.+) comes and goes again$/,name=>name+' lại đến rồi đi'],
  [/^(.+) begins as soon as the Valley is quiet$/,name=>name+' sẽ bắt đầu khi thung lũng yên tĩnh'],
  [/^The altar calls (.+) first$/,name=>'Bệ thờ đang gọi '+name+' đến trước'],
  [/^(.+) is not in your collection, or switched off under Pets$/,name=>name+' đang bị ẩn hoặc không có trong bộ sưu tập'],
  [/^(.+) (?:appears|comes) as soon as the Valley is quiet$/,()=>'Sẽ bắt đầu khi thung lũng yên tĩnh'],
  [/^(.+) did not come this time$/,()=>'Lần này chưa xuất hiện được. Hãy thử lại sau'],
  [/^(\d)\/3 · Wait for the bell to glow$/,n=>n+'/3 · Chờ chuông phát sáng'],
  [/^Three seals · /,()=>'Ba ấn · Chạm chuông khi nó sáng'],
  [/ · Stones rise over the lake$/,()=>'Đền đá đang dựng trên mặt hồ'],
  [/^Nobody is close enough to ride$|^Walk up to a pet to ride it\./,()=>'Hãy đến gần một pet để cưỡi'],
]
/** The messages of the island that help on a phone. Others stay unsaid. */
export function translate(text:string):string|undefined{
  if(EXACT[text])return EXACT[text]
  for(const [pattern,say] of LIKE){
    const found=pattern.exec(text)
    if(found)return say(...found.slice(1))
  }
}
