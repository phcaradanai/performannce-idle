import { addText } from './i18n.js';

const worlds = {
  moths: ['Lamplighter moths', 'The streetlights drew a ribbon of moths across town.', 'ฝูงผีเสื้อโคมไฟ', 'แสงโคมเรียกฝูงผีเสื้อให้บินเป็นสายผ่านเมือง'],
  kites: ['Kite school', 'The children took their paper kites out together.', 'ขบวนว่าว', 'เด็ก ๆ พากันว่าวกระดาษออกมาเล่นพร้อมกัน'],
  seeds: ['Wish seeds', 'Silver seeds floated uphill on a warm breeze.', 'เมล็ดคำอธิษฐาน', 'สายลมอุ่นพัดเมล็ดสีเงินลอยขึ้นเนิน'],
  skiff: ['The Cloud Post', 'A patchwork airship carried the evening mail over the roofs.', 'ไปรษณีย์เมฆ', 'เรือเหาะผ้าปะบรรทุกจดหมายเย็นข้ามหลังคาบ้าน'],
  tram: ['The Honeybell Tram', 'A brass tram crossed the kingdom and rang twice at the square.', 'รถรางระฆังน้ำผึ้ง', 'รถรางทองเหลืองแล่นผ่านอาณาจักรและสั่นระฆังสองครั้งที่ลานเมือง'],
  owls: ['The Teacup Procession', 'Three little owl wagons rolled down the lane with lights on.', 'ขบวนรถถ้วยชา', 'รถนกฮูกตัวน้อยสามคันเปิดไฟแล่นไปตามทาง'],
  wyrm: ['The Ribbon Dragon', 'A long jade dragon uncoiled from a cloud and dipped over town.', 'มังกรริบบิ้น', 'มังกรหยกตัวยาวคลายตัวออกจากเมฆแล้วโฉบผ่านเมือง'],
  halo: ['The Dawn Herald', 'A winged traveller scattered dawnlight over the kingdom.', 'ทูตแห่งรุ่งอรุณ', 'ผู้เดินทางมีปีกโปรยแสงรุ่งอรุณเหนืออาณาจักร'],
  comet: ['The Glass Comet', 'A blue comet broke into a train of slow-moving sparks.', 'ดาวหางแก้ว', 'ดาวหางสีฟ้าแตกตัวเป็นทางประกายไฟที่ค่อย ๆ เคลื่อนผ่าน'],
  fish: ['The Lantern Shoal', 'A shoal of luminous fish swam through the air after dusk.', 'ฝูงปลาโคม', 'ฝูงปลาเรืองแสงว่ายผ่านอากาศหลังพลบค่ำ'],
  biplane: ['The Poppy Flyer', 'A little biplane traced a loop and dropped a trail of petals.', 'เครื่องบินปีกดอกป๊อปปี้', 'เครื่องบินสองปีกบินวนแล้วโปรยกลีบดอกไม้เป็นทาง'],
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
  'glass.peek': 'A wave at the glass', 'glass.knock': 'A welcome back', 'glass.morning': 'A morning greeting',
  'glass.night': 'The night watch', 'glass.washer': 'The window washer', 'glass.plane': 'A letter through the glass',
};
const th = {
  'decor.title': 'งานประดับเมือง', 'decor.note': 'ใช้ทรัพยากรในคลังสั่งทำของประดับถาวร เลือกจัดแสดงได้ตามใจ',
  'decor.buy': 'สั่งทำ', 'decor.hide': 'ซ่อน', 'decor.show': 'จัดแสดง', 'decor.on': 'กำลังจัดแสดง', 'decor.off': 'อยู่ในคอลเล็กชัน',
  'decor.lure': 'จุดโคมนำทาง', 'decor.lure.d': 'เชิญเหตุการณ์หายากภายในไม่กี่นาที โคมจะสว่างจนกว่าจะมีผู้ตอบรับ',
  'decor.lure.on': 'จุดโคมแล้ว', 'wonder.sightings': 'สิ่งมหัศจรรย์ที่ผ่านเมือง', 'wonder.open': 'อ่านในพงศาวดาร',
  'glass.peek': 'โบกมือที่กระจก', 'glass.knock': 'ต้อนรับกลับบ้าน', 'glass.morning': 'คำทักทายยามเช้า',
  'glass.night': 'ยามเฝ้าราตรี', 'glass.washer': 'คนเช็ดกระจก', 'glass.plane': 'จดหมายผ่านกระจก',
};
for (const [group, entries] of [['wonder', worlds], ['decor', collection]]) {
  for (const [key, [name, desc, thai, thaiDesc]] of Object.entries(entries)) {
    en[group + '.' + key] = name; th[group + '.' + key] = thai;
    en[group + '.' + key + '.d'] = desc; th[group + '.' + key + '.d'] = thaiDesc;
  }
}
addText(en, th, { en: {}, th: {} });
