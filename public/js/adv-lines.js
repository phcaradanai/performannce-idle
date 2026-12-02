// In-character lines for the big beats of an expedition. Each hero reacts in their own voice, so the story is
// carried by who says what (and by where the camera is) rather than by narration.
import { addText } from './i18n.js';

const en = {
  'adv.say.bossIntro.aerin': ['Stay behind me. I\'ll hold its gaze.', 'Steady, everyone. We\'ve faced worse than a big shadow.'],
  'adv.say.bossIntro.lira': ['That magic is old. Older than the sea itself.', 'Don\'t breathe in the glitter. Or do. It\'s pretty.'],
  'adv.say.bossIntro.pip': ['Okay, that\'s… bigger than the brochure said.', 'Nobody panic. I\'m panicking for all of us.'],
  'adv.say.awe.aerin': ['Look at that light. This is why we walk.', 'Every road should end somewhere this kind.'],
  'adv.say.awe.lira': ['I need paper. All the paper. Right now.', 'The air hums like it\'s about to tell us a secret.'],
  'adv.say.awe.pip': ['Is this allowed? It\'s too pretty to be allowed.', 'Scouting report: perfect. Ten out of ten snacks.'],
  'adv.say.cheer.aerin': ['We found it. Let\'s remember this quietly.', 'The kingdom will want to hear about this.'],
  'adv.say.cheer.lira': ['It sings! Can you hear it sing?', 'I\'m calling this one "Tuesday, but golden".'],
  'adv.say.cheer.pip': ['I didn\'t touch it! …yet.', 'Finders keepers? Finders describe it nicely.'],
  'adv.say.victory.aerin': ['It yields. Well fought, both of you.', 'Rest easy, guardian. We only wanted to pass.'],
  'adv.say.victory.lira': ['Shh, it\'s smiling in its sleep.', 'That went splendidly. Mostly splendidly.'],
  'adv.say.victory.pip': ['I\'d like it noted that I was brave. Mostly.', 'Ha! Did you see my arrow? Neither did I!'],
};
const th = {
  'adv.say.bossIntro.aerin': ['อยู่ข้างหลังฉันไว้นะ เดี๋ยวฉันรับหน้าเอง!', 'ใจเย็นๆ ทุกคน ศึกหนักกว่านี้เราก็ผ่านด้วยกันมาแล้ว!'],
  'adv.say.bossIntro.lira': ['เวทมนตร์โบราณเข้มข้นขนาดนี้… แปลว่ามาถูกทางแล้วล่ะ', 'ระวังละอองเวทด้วยนะทุกคน… แต่จะว่าไปสีมันสวยจังแฮะ'],
  'adv.say.bossIntro.pip': ['เดี๋ยวๆ… ในแผนที่วาดตัวเล็กกว่านี้ตั้งเยอะ!', 'ไม่มีใครต้องแตกตื่นนะ เดี๋ยวปิ๊ปเหมาหน้าที่นั้นให้เอง!'],
  'adv.say.awe.aerin': ['แสงสวยขนาดนี้ หายเหนื่อยเป็นปลิดทิ้งเลยเนอะ', 'อยากให้ทุกเส้นทางจบลงด้วยทิวทัศน์ที่แสนดีแบบนี้จัง'],
  'adv.say.awe.lira': ['ขอกระดาษกับพู่กันด่วนเลย! วิวสวยขนาดนี้ต้องวาดเก็บไว้ให้ได้!', 'สัมผัสได้ถึงกระแสเวทอุ่นๆ เหมือนบรรยากาศกำลังกระซิบเล่าเรื่องเลย'],
  'adv.say.awe.pip': ['สวยเกินจริงไปมาก! นี่มันหลุดออกมาจากนิทานชัดๆ!', 'รายงานจากแนวหน้า: วิวสวยเต็มสิบ แถมอากาศดีจนอยากปูเสื่อนอน!'],
  'adv.say.cheer.aerin': ['เราเจอกันจนได้… เก็บภาพตรงนี้ไว้ในความทรงจำให้ดีนะ', 'ชาวเมืองที่อาณาจักรต้องตื่นเต้นแน่ถ้าได้ฟังเรื่องนี้'],
  'adv.say.cheer.lira': ['เหมือนมีท่วงทำนองลอยมากับสายลมเลย… ทุกคนได้ยินเหมือนกันไหม?', 'ขอตั้งชื่อความประทับใจวันนี้ว่า “บ่ายวันธรรมดาที่แสนมหัศจรรย์”'],
  'adv.say.cheer.pip': ['สาบานเลยว่าปิ๊ปยังไม่ได้แตะอะไรเลยนะ! …แค่มองตาไม่กะพริบเฉยๆ', 'ใครเจอก่อนได้สิทธิตั้งชื่อเรื่องเล่านะ ขอจองชื่อเท่ๆ ก่อนเลย!'],
  'adv.say.victory.aerin': ['ฝ่ายนั้นยอมถอยแล้ว ทั้งสองคนยอดเยี่ยมมากเลย', 'ขอให้หลับสบายนะผู้พิทักษ์ พวกเราแค่ขอผ่านทางเท่านั้นเอง'],
  'adv.say.victory.lira': ['ชู่ว์ ดูสิ เหมือนเจ้าตัวใหญ่จะยิ้มในฝันอยู่เลยนะ', 'จบสวยสมใจ… แหะๆ ถึงตอนแรกจะเกือบวิ่งหนีก็เถอะ!'],
  'adv.say.victory.pip': ['ฝากจดลงพงศาวดารด้วยว่าฉันยืนหยัดสู้เต็มที่… เป็นบางจังหวะน่ะนะ!', 'ฮ่า! เห็นธนูดอกเมื่อกี้ไหม ขนาดฉันยังมองตามไม่ทันเลย!'],
};
addText(en, th, { en: {}, th: {} });
