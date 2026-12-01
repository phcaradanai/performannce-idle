import { addText } from './i18n.js';

const worlds = {
  moths: ['Lamplighter moths', 'The streetlights drew a ribbon of moths across town.', 'ฝูงผีเสื้อโคมไฟ', 'แสงโคมเรียกฝูงผีเสื้อให้บินเป็นสายผ่านเมือง'],
  kites: ['Kite school', 'The children took their paper kites out together.', 'ขบวนว่าว', 'เด็ก ๆ พากันว่าวกระดาษออกมาเล่นพร้อมกัน'],
  seeds: ['Wish seeds', 'Silver seeds floated uphill on a warm breeze.', 'เมล็ดคำอธิษฐาน', 'สายลมอุ่นพัดเมล็ดสีเงินลอยขึ้นเนิน'],
  skiff: ['The Cloud Post', 'A patchwork airship carried the evening mail over the roofs.', 'ไปรษณีย์เมฆ', 'เรือเหาะผ้าปะบรรทุกจดหมายเย็นข้ามหลังคาบ้าน'],
  tram: ['The Honeybell Tram', 'A brass tram rattled past the kingdom.', 'รถรางระฆังน้ำผึ้ง', 'รถรางทองเหลืองแล่นผ่านอาณาจักร'],
  owls: ['The Teacup Procession', 'Three owl wagons hurried past with their lamps lit.', 'ขบวนรถถ้วยชา', 'รถนกฮูกสามคันเปิดโคมไฟแล่นผ่านเมือง'],
  wyrm: ['The Ribbon Dragon', 'A long jade dragon rippled across the upper sky, leaving a pale green wake.', 'มังกรริบบิ้น', 'มังกรหยกตัวยาวเลื้อยข้ามฟ้า ทิ้งแสงเขียวอ่อนเป็นทาง'],
  halo: ['The Dawn Herald', 'A winged traveller scattered dawnlight over the kingdom.', 'ทูตแห่งรุ่งอรุณ', 'ผู้เดินทางมีปีกโปรยแสงรุ่งอรุณเหนืออาณาจักร'],
  comet: ['The Glass Comet', 'A blue comet flashed overhead, shedding ribbons of ice-blue light.', 'ดาวหางแก้ว', 'ดาวหางสีฟ้าพุ่งผ่านเหนือศีรษะ ทิ้งริ้วแสงสีฟ้าใส'],
  fish: ['The Lantern Shoal', 'A shoal of luminous fish swam across the upper sky.', 'ฝูงปลาโคม', 'ฝูงปลาเรืองแสงว่ายข้ามฟ้าเบื้องบน'],
  biplane: ['The Poppy Flyer', 'A rose-painted prop plane zipped over the rooftops.', 'เครื่องบินปีกดอกป๊อปปี้', 'เครื่องบินใบพัดสีชมพูบินฉิวเหนือหลังคาบ้าน'],
  redline: ['The Redline Rider', 'A scarlet motorbike tore across the lower meadow, kicking up a ribbon of dust.', 'นักบิดรถแดง', 'มอเตอร์ไซค์สีแดงพุ่งข้ามทุ่งด้านล่างจนฝุ่นฟุ้งเป็นทาง'],
  coupe: ['The Marigold Coupe', 'A honey-gold coupe rushed past the kingdom with its headlamp aglow.', 'รถคูเป้ดาวเรือง', 'รถคูเป้สีทองแล่นฉิวผ่านอาณาจักรพร้อมไฟหน้าสว่างวาบ'],
  courier: ['The Parcel Dash', 'A covered delivery cart bounced across the meadow, its pennant snapping in the wind.', 'รถส่งพัสดุสายด่วน', 'รถส่งพัสดุมีหลังคากระเด้งข้ามทุ่ง ธงปลิวสะบัดตามลม'],
  quill: ['The Cobalt Quill', 'A blue, bristling little creature sprinted past in a streak of frost-blue light.', 'เจ้าขนหนามสีน้ำเงิน', 'เจ้าตัวขนหนามสีน้ำเงินวิ่งฉิวผ่านทุ่ง ทิ้งริ้วแสงสีฟ้าเย็น'],
  boltRunner: ['The Emberbolt', 'A runner in scarlet and copper flashed across the grass with lightning at their heels.', 'นักวิ่งสายฟ้าเพลิง', 'นักวิ่งชุดแดงทองแดงพุ่งข้ามทุ่ง มีสายฟ้าแลบตามส้นเท้า'],
  whirlybird: ['The Sky Gazette', 'A news helicopter skimmed above the rooftops, its little beacon blinking.', 'เฮลิคอปเตอร์ข่าวฟ้า', 'เฮลิคอปเตอร์ข่าวบินผ่านเหนือหลังคาบ้านพร้อมไฟดวงเล็กกะพริบ'],
  saucer: ['The Mint Moon Saucer', 'A silver saucer glided overhead and cast a brief mint-green beam.', 'จานบินจันทร์สีมินต์', 'จานบินสีเงินลอยข้ามฟ้าและฉายลำแสงเขียวมินต์ชั่วครู่'],
  sundiver: ['The Sundiver', 'A caped flier streaked across the sky, trailing a wash of amber light.', 'นักเหินฟ้าสุริยัน', 'นักเหินฟ้าคลุมผ้าลู่ลมพุ่งข้ามขอบฟ้า ทิ้งริ้วแสงสีอำพันตามหลัง'],
  steamTrain: ['The Meadow Steamliner', 'A sage-green locomotive chuffed across the clover belt, trailing soft puffs of steam.', 'รถไฟไอน้ำชมทุ่ง', 'หัวรถจักรสีเขียวเซจพ่นไอน้ำขาวฟุ้งแล่นฉึกฉักเลียบทุ่งหญ้า'],
  noodleCart: ['The Midnight Broth Cart', 'Warm lantern light and fragrant noodle steam drifted along the quiet lane.', 'รถเข็นบะหมี่โคมอุ่น', 'แสงตะเกียงอบอุ่นและกลิ่นน้ำซุปหอมกรุ่นลอยอวลไปตามทางเดินริมทุ่ง'],
  pennyFarthing: ['The High-Wheel Gent', 'A top-hatted cyclist coasted by on an absurdly tall brass-spoked wheel.', 'คุณชายจักรยานล้อโต', 'สุภาพบุรุษหมวกทรงสูงปั่นจักรยานล้อใหญ่ซี่ทองเหลืองผ่านเมืองไปอย่างสง่า'],
  catBus: ['The Tabby Express', 'A twelve-pawed marmalade cat-carriage bounded past with warm golden windows.', 'รถด่วนลายเสือส้ม', 'รถแมวส้มสิบสองขาหน้าต่างส่องแสงอุ่นกระโจนผ่านชายทุ่งไปอย่างร่าเริง'],
  broomWitch: ['The Herb Witch’s Errand', 'A lavender-caped broom rider skimmed the clouds with a swaying lantern.', 'แม่มดสมุนไพรยามเย็น', 'แม่มดผ้าคลุมลาเวนเดอร์ขี่ไม้กวาดห้อยตะเกียงโฉบผ่านแนวเมฆไปอย่างคล่องแคล่ว'],
  paperBoat: ['The Cloud Armada', 'Three folded paper boats sailed effortlessly across the high breeze.', 'ขบวนเรือกระดาษลอยฟ้า', 'เรือพับกระดาษสามลำแล่นใบลอยล่องตามสายลมบนท้องฟ้าได้อย่างน่าอัศจรรย์'],
  kiteDragon: ['The Silk Kite Dragon', 'A crimson-and-gold silk dragon danced down wind ribbons above the roofs.', 'ว่าวมังกรผ้าไหม', 'มังกรผ้าไหมสีแดงทองเริงระบำไปกับสายลมเหนือหลังคาหมู่บ้าน'],
  clockworkOwl: ['The Brass Nightwatch', 'A ticking clockwork owl beat golden wings overhead to wind the dusk stars.', 'นกฮูกกลไกทองเหลือง', 'นกฮูกไขลานปีกทองเหลืองกระพือปีกดังกิ๊กกั๊กข้ามฟ้าในยามสนธยา'],
  fireflyWhale: ['The Sky-Lantern Whale', 'A gentle cerulean whale drifted through high mist carrying four warm lanterns.', 'วาฬโคมหิ่งห้อย', 'วาฬสีฟ้าครามแหวกว่ายม่านเมฆอย่างเชื่องช้าพร้อมดวงไฟหิ่งห้อยสี่ดวง'],
  moonRabbit: ['The Mooncake Voyager', 'A snow-white rabbit rode a crescent skiff across the quiet sky.', 'กระต่ายน้อยเรือเสี้ยวจันทร์', 'กระต่ายขาวตัวจิ๋วพายเรือเสี้ยวจันทร์สีทองลอยเอื่อยผ่านนภาอันเงียบสงบ'],
  pinkDoor: ['The Rose Portal', 'A mysterious pink doorway opened on the path. A nervous boy in a yellow shirt noticed you watching, peeked at the kingdom, and slipped quietly back inside.', 'ประตูสีชมพูพิศวง', 'ประตูสีชมพูปรากฏกลางทาง เด็กชายเสื้อเหลืองเดินออกมาตัวสั่นนิดๆ สบตากับคุณผ่านหน้าจอ ก่อนจะมองสำรวจอาณาจักรแล้วกลับเข้าไปอย่างสุภาพ'],
  batNoble: ['The Velvet Count', 'A bat transformed into a plum-caped noble, bowed to the viewer, then flew straight into the glass with a dizzy crack.', 'เคานต์ค้างคาวกำมะหยี่', 'ค้างคาวน้อยแปลงร่างเป็นขุนนางผ้าคลุมม่วงคำนับผู้ชม ก่อนจะบินชนกระจกหน้าจอจนร้าวแล้วค่อยๆ บินจากไปอย่างงุนงง'],
  rivalDuel: ['The Meadow Showdown', 'Two rivals in white and scarlet traded spinning kicks and fiery uppercuts before clashing and blasting apart in opposite arcs.', 'ศึกประลองริมทุ่ง', 'สองยอดฝีมือชุดขาวและแดงดวลเพลงหมัดกลางทุ่ง ทั้งลูกเตะหมุนตัวและอัปเปอร์คัตเพลิง ก่อนจะปะทะกันจนกระเด็นแยกไปคนละทิศ'],
  glassMoth: ['The Glass Moth', 'A moon moth leaned against the glass and followed your movement.', 'ผีเสื้อจันทร์ที่กระจก', 'ผีเสื้อจันทร์เกาะกระจกและมองตามการเคลื่อนไหวของคุณ'],
};
const collection = {
  wreath: ['Ribbon Arches', 'Three ribboned arches along the road.', 'ซุ้มริบบิ้น', 'ซุ้มประดับริบบิ้นสามซุ้มตามแนวถนน'],
  lantern: ['Porcelain Lanterns', 'Porcelain lanterns glow along the lanes after dark.', 'โคมกระเบื้อง', 'โคมกระเบื้องส่องแสงตามทางยามค่ำ'],
  bloom: ['Asters for the Road', 'Beds of tall asters brighten the road through all four seasons.', 'แปลงแอสเตอร์ริมทาง', 'แปลงดอกแอสเตอร์สูงแต่งแต้มถนนตลอดสี่ฤดู'],
  bells: ['Wind Chime Orchard', 'Copper leaves and bell towers sway when the wind rises.', 'สวนระฆังลม', 'ใบทองแดงและหอระฆังไหวเมื่อลมพัด'],
  moon: ['Moonstone Walk', 'Carved pillars with moonstones glow along the promenade.', 'ทางเดินหินจันทรา', 'เสาหินแกะสลักประดับหินจันทราเรืองแสงตามทางเดิน'],
  rook: ['The Gilded Roost', 'A row of gilded birdhouses with pennants above the lane.', 'เรือนนกสีทอง', 'เรือนนกเคลือบทองเรียงรายพร้อมธงเหนือทางเดิน'],
};
const en = {
  'decor.title': 'Town commissions', 'decor.note': 'Spend the treasury on permanent decorations. Display any combination.',
  'decor.buy': 'Commission', 'decor.hide': 'Hide', 'decor.show': 'Display', 'decor.on': 'On display', 'decor.off': 'In collection',
  'decor.lure': 'Light a Wayfarer Beacon', 'decor.lure.d': 'Invite a rare spectacle within a few minutes. The signal burns until a visitor answers.',
  'decor.lure.on': 'Beacon lit', 'wonder.sightings': 'Passing wonders', 'wonder.open': 'Read in Chronicle',
  'wonder.lane.ground': 'Meadow lane', 'wonder.lane.sky': 'Sky lane', 'wonder.rare': 'Rare sighting',
  'glass.peek': 'A wave at the glass', 'glass.knock': 'A welcome back', 'glass.morning': 'A morning greeting',
  'glass.night': 'The night watch', 'glass.washer': 'The window washer', 'glass.plane': 'A letter through the glass',
  'eg.tip': 'Click to react',
  'eg.pinkDoor.look': 'Eek! Someone is watching…',
  'eg.pinkDoor.click': 'Oh! A shy wave — he dropped +{n} lucky gold!',
  'eg.batNoble.look': 'Ah… an audience!',
  'eg.batNoble.dazed': '…Nothing happened.',
  'eg.batNoble.click': 'The startled Count bows awkwardly! (+{n} gold)',
  'eg.rivalDuel.clash': 'HYAA!!',
  'eg.rivalDuel.click': 'Cheers fuel their spirit! (+{n} gold)',
};
const th = {
  'decor.title': 'งานประดับเมือง', 'decor.note': 'ใช้ทรัพยากรในคลังสั่งทำของประดับถาวร เลือกจัดแสดงได้ตามใจ',
  'decor.buy': 'สั่งทำ', 'decor.hide': 'ซ่อน', 'decor.show': 'จัดแสดง', 'decor.on': 'กำลังจัดแสดง', 'decor.off': 'อยู่ในคอลเล็กชัน',
  'decor.lure': 'จุดโคมนำทาง', 'decor.lure.d': 'เชิญเหตุการณ์หายากภายในไม่กี่นาที โคมจะสว่างจนกว่าจะมีผู้ตอบรับ',
  'decor.lure.on': 'จุดโคมแล้ว', 'wonder.sightings': 'สิ่งมหัศจรรย์ที่ผ่านเมือง', 'wonder.open': 'อ่านในพงศาวดาร',
  'wonder.lane.ground': 'แนวทุ่ง', 'wonder.lane.sky': 'แนวฟ้า', 'wonder.rare': 'การพบเห็นหายาก',
  'glass.peek': 'โบกมือที่กระจก', 'glass.knock': 'ต้อนรับกลับบ้าน', 'glass.morning': 'คำทักทายยามเช้า',
  'glass.night': 'ยามเฝ้าราตรี', 'glass.washer': 'คนเช็ดกระจก', 'glass.plane': 'จดหมายผ่านกระจก',
  'eg.tip': 'คลิกเพื่อทักทาย',
  'eg.pinkDoor.look': 'เอ๊ะ… มีคนแอบดูอยู่เหรอ?',
  'eg.pinkDoor.click': 'เขาโบกมือให้เบาๆ แล้วทำเหรียญหล่นไว้ +{n} ทอง!',
  'eg.batNoble.look': 'โอ้… มีผู้ชมเสียด้วย!',
  'eg.batNoble.dazed': '…เมื่อกี้ไม่มีอะไรเกิดขึ้น',
  'eg.batNoble.click': 'ท่านเคานต์สะดุ้งเล็กน้อยแล้วยิ้มแก้เขิน (+{n} ทอง)',
  'eg.rivalDuel.clash': 'ย้ากก!!',
  'eg.rivalDuel.click': 'เสียงเชียร์ปลุกใจนักสู้ทั้งสอง! (+{n} ทอง)',
};
for (const [group, entries] of [['wonder', worlds], ['decor', collection]]) {
  for (const [key, [name, desc, thai, thaiDesc]] of Object.entries(entries)) {
    en[group + '.' + key] = name; th[group + '.' + key] = thai;
    en[group + '.' + key + '.d'] = desc; th[group + '.' + key + '.d'] = thaiDesc;
  }
}
addText(en, th, { en: {}, th: {} });
