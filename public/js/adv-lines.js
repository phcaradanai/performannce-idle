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
  'adv.say.bossIntro.aerin': ['อยู่ข้างหลังฉันไว้ ฉันจะรับหน้าเอง', 'ใจเย็นๆ ทุกคน เราเจอมาหนักกว่าเงาตัวใหญ่ๆ นี่อีก'],
  'adv.say.bossIntro.lira': ['เวทมนตร์นี่เก่าแก่นะ เก่ากว่าท้องทะเลเสียอีก', 'อย่าสูดประกายเข้าไปนะ… หรือจะสูดก็ได้ มันสวยดี'],
  'adv.say.bossIntro.pip': ['เอ่อ… ตัวใหญ่กว่าในใบปลิวเยอะเลยนะ', 'ทุกคนอย่าตกใจ เดี๋ยวฉันตกใจแทนให้เอง'],
  'adv.say.awe.aerin': ['ดูแสงนั่นสิ นี่แหละเหตุผลที่เราออกเดินทาง', 'ถนนทุกสายควรไปจบที่ที่ใจดีแบบนี้'],
  'adv.say.awe.lira': ['ฉันต้องการกระดาษ ขอกระดาษทั้งหมดเลย เดี๋ยวนี้!', 'อากาศฮัมเบาๆ เหมือนจะกระซิบความลับให้เรา'],
  'adv.say.awe.pip': ['แบบนี้ได้ด้วยเหรอ สวยเกินกว่าจะได้รับอนุญาต', 'รายงานสอดแนม: สมบูรณ์แบบ ขนมเต็มสิบ'],
  'adv.say.cheer.aerin': ['เราเจอแล้ว จำช่วงเวลานี้ไว้เงียบๆ นะ', 'อาณาจักรต้องอยากฟังเรื่องนี้แน่'],
  'adv.say.cheer.lira': ['มันร้องเพลงอยู่! ได้ยินไหม?', 'ฉันขอตั้งชื่อว่า “วันธรรมดาที่เป็นสีทอง”'],
  'adv.say.cheer.pip': ['ฉันไม่ได้จับนะ! …ยังไม่ได้จับ', 'เจอก่อนได้ก่อน? เจอก่อนต้อง “บรรยาย” ให้สวยต่างหาก'],
  'adv.say.victory.aerin': ['มันยอมแล้ว สู้ได้ดีมากทั้งสองคน', 'พักเถอะผู้พิทักษ์ เราแค่ขอผ่านเท่านั้น'],
  'adv.say.victory.lira': ['ชู่ว… มันยิ้มทั้งที่หลับอยู่', 'ราบรื่นดีเยี่ยม… ส่วนใหญ่น่ะ'],
  'adv.say.victory.pip': ['ขอบันทึกไว้ว่าฉันกล้าหาญ… ส่วนใหญ่', 'ฮ่า! เห็นธนูฉันไหม ฉันก็ไม่เห็นเหมือนกัน!'],
};
addText(en, th, { en: {}, th: {} });
