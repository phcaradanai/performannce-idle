// English + Thai strings for the Atelier cosmetics, 16 slots, 5 themed collections, and unlock conditions.
import { addText } from './i18n.js';

addText({
  'tab.atelier': 'Atelier',
  'cos.title': 'Royal Atelier',
  'cos.note': 'Craft & collect architectural details, roads, gardens, lamps, and village fashions. Mix and match freely across every kingdom.',
  'cos.grp.arch': 'Architecture', 'cos.grp.paths': 'Paths & Lights', 'cos.grp.nature': 'Nature', 'cos.grp.plaza': 'Plaza & Folk', 'cos.grp.collections': 'Collections',
  'cos.slot.buildingStyle': 'Building Style', 'cos.slot.roof': 'Roofs', 'cos.slot.door': 'Doors', 'cos.slot.window': 'Windows',
  'cos.slot.road': 'Roads', 'cos.slot.fence': 'Fences', 'cos.slot.bridge': 'Pond Bridge', 'cos.slot.lamp': 'Streetlights',
  'cos.slot.tree': 'Trees', 'cos.slot.flower': 'Flower Species', 'cos.slot.garden': 'Gardens',
  'cos.slot.fountain': 'Fountain & Well', 'cos.slot.decor': 'Plaza Decor', 'cos.slot.statue': 'Statues', 'cos.slot.outfit': 'Villager Outfits', 'cos.slot.hair': 'Hair & Hats',
  'cos.buy': 'Craft', 'cos.equip': 'Equip', 'cos.equipped': 'Equipped ✓', 'cos.preview': 'Preview', 'cos.previewing': 'Previewing', 'cos.rare': '✦ Rare',
  'cos.unlocked': 'Crafted {name}!', 'cos.equippedNote': 'Equipped in the kingdom right away.',
  'cos.colNote': 'Complete curated style sets across the kingdom. Mix any parts freely whenever you like.',
  'cos.colProg': '{have} / {total} pieces crafted', 'cos.colDone': 'Set complete ✦',
  'cos.req.rank': 'Requires {rank}', 'cos.req.met': 'Greet {n} guests', 'cos.req.locs': 'Settle {n} realms', 'cos.req.seen': 'Discover {n} sights',
  'cos.col.cottage': 'Storybook Cottage', 'cos.col.komorebi': 'Komorebi Courtyard', 'cos.col.harbor': 'Harbor Breeze', 'cos.col.botanist': 'Botanist Meadow', 'cos.col.astral': 'Starlight Atelier',

  // Building styles
  'cos.buildingStyle.default': 'Timber & Plaster', 'cos.buildingStyle.default.d': 'Warm countryside cottages with timber framing.',
  'cos.buildingStyle.stucco': 'Sunlit Stucco', 'cos.buildingStyle.stucco.d': 'Peach-warm limewash walls and rounded masonry.',
  'cos.buildingStyle.coastal': 'Harbor Clapboard', 'cos.buildingStyle.coastal.d': 'Painted seaside timber planks with trim.',
  'cos.buildingStyle.manor': 'Slate Stone Manor', 'cos.buildingStyle.manor.d': 'Dressed ashlar stonework with pale corner quoins.',
  'cos.buildingStyle.pavilion': 'Blossom Pavilion', 'cos.buildingStyle.pavilion.d': 'Airy timber pillars, verandas, and curved eaves.',

  // Roofs
  'cos.roof.default': 'Classic Shingle', 'cos.roof.default.d': 'The kingdom’s familiar scalloped shingles.',
  'cos.roof.terracotta': 'Terracotta Tile', 'cos.roof.terracotta.d': 'Warm baked clay barrel tiles that glow at golden hour.',
  'cos.roof.thatch': 'Golden Thatch', 'cos.roof.thatch.d': 'Thick honey-straw eaves woven like a tea cosy.',
  'cos.roof.verdigris': 'Verdigris Copper', 'cos.roof.verdigris.d': 'Sea-green aged copper roofs with crisp ridges.',
  'cos.roof.sakura': 'Sakura Glaze', 'cos.roof.sakura.d': 'Blossom-pink glazed tiles catching morning light.',
  'cos.roof.slate': 'Starlight Slate', 'cos.roof.slate.d': 'Deep dusk-blue slate with pale silver trim.',

  // Doors
  'cos.door.default': 'Oak Arch', 'cos.door.default.d': 'Sturdy oiled oak doors with warm grain.',
  'cos.door.brass': 'Brass-Studded', 'cos.door.brass.d': 'Dark timber doors studded with polished brass.',
  'cos.door.tealCarved': 'Harbor Teal', 'cos.door.tealCarved.d': 'Sea-painted panelled doors with cream molding.',
  'cos.door.roseArch': 'Rose-Wreathed Arch', 'cos.door.roseArch.d': 'Climbing tea roses framing every threshold.',
  'cos.door.moonLattice': 'Moon Lattice', 'cos.door.moonLattice.d': 'Carved twilight woodwork around a glowing circular door.',

  // Windows
  'cos.window.default': 'Mullioned Glass', 'cos.window.default.d': 'Cozy arched panes with timber muntins.',
  'cos.window.flowerbox': 'Shuttered Flowerbox', 'cos.window.flowerbox.d': 'Painted shutters and overflowing sill blossoms.',
  'cos.window.porthole': 'Brass Porthole', 'cos.window.porthole.d': 'Round brass-rimmed windows from maritime craft.',
  'cos.window.shoji': 'Warm Shoji Screen', 'cos.window.shoji.d': 'Paper-lattice screens glowing softly like lanterns.',
  'cos.window.stained': 'Rose Stained Glass', 'cos.window.stained.d': 'Jewelled pastel glass gleaming warm at night.',

  // Roads
  'cos.road.default': 'Country Dirt', 'cos.road.default.d': 'Packed earth and smooth travelling pebbles.',
  'cos.road.cobble': 'Sunstone Cobble', 'cos.road.cobble.d': 'Hand-fitted warm flagstones with tidy borders.',
  'cos.road.brick': 'Herringbone Brick', 'cos.road.brick.d': 'Warm rose-clay bricks laid in artisan patterns.',
  'cos.road.stepping': 'Mossy Stepping Stones', 'cos.road.stepping.d': 'Flat meadow stones nestled softly in clover.',
  'cos.road.petalLane': 'Petal-Strewn Lane', 'cos.road.petalLane.d': 'A gentle stone lane dusted in falling blossoms.',

  // Fences
  'cos.fence.none': 'Open Meadow', 'cos.fence.none.d': 'Keep lawns and verges open and free.',
  'cos.fence.picket': 'Cream Picket', 'cos.fence.picket.d': 'Tidy pointed pickets bordering the village lanes.',
  'cos.fence.wattle': 'Woven Wattle', 'cos.fence.wattle.d': 'Hand-woven willow hurdles around the fields.',
  'cos.fence.stoneWall': 'Mossy Low Stone', 'cos.fence.stoneWall.d': 'Dry-stacked fieldstone walls topped with green moss.',
  'cos.fence.ivyHedge': 'Blooming Ivy Hedge', 'cos.fence.ivyHedge.d': 'Clipped green hedgerows speckled with roses.',
  'cos.fence.lacquerRail': 'Lacquer Balustrade', 'cos.fence.lacquerRail.d': 'Cinnabar-painted timber rails along the promenade.',

  // Bridges
  'cos.bridge.none': 'Open Pond', 'cos.bridge.none.d': 'Leave the duck pond bank uncluttered.',
  'cos.bridge.timberBridge': 'Timber Footbridge', 'cos.bridge.timberBridge.d': 'A humble arched plank bridge over the duck pond.',
  'cos.bridge.stoneBridge': 'Carved Stone Arch', 'cos.bridge.stoneBridge.d': 'Moss-kissed stonework reflecting on the water.',
  'cos.bridge.vineBridge': 'Vine Trellis Bridge', 'cos.bridge.vineBridge.d': 'Wisteria and ivy arching gently across the pond.',
  'cos.bridge.crimsonBridge': 'Crimson Moon Bridge', 'cos.bridge.crimsonBridge.d': 'Lacquered vermilion arch with brass post caps.',

  // Lamps
  'cos.lamp.default': 'Iron Lantern', 'cos.lamp.default.d': 'Familiar wrought-iron road lanterns.',
  'cos.lamp.paperGlobe': 'Paper Globe Lamps', 'cos.lamp.paperGlobe.d': 'Curved timber crooks holding warm paper moons.',
  'cos.lamp.fireflyJar': 'Firefly Jars', 'cos.lamp.fireflyJar.d': 'Glass jars sparkling softly with captured fireflies.',
  'cos.lamp.brassLamp': 'Brass Filigree', 'cos.lamp.brassLamp.d': 'Ornate curled-brass street lamps along the walk.',
  'cos.lamp.crystalLamp': 'Crystal Sconces', 'cos.lamp.crystalLamp.d': 'Carved pillars cradling softly humming Core crystals.',

  // Trees
  'cos.tree.default': 'Meadow Mix', 'cos.tree.default.d': 'Natural oaks, birches, blossoms, and pines.',
  'cos.tree.willow': 'Weeping Willows', 'cos.tree.willow.d': 'Curtains of pale green leaves swaying in the breeze.',
  'cos.tree.ginkgo': 'Golden Ginkgo', 'cos.tree.ginkgo.d': 'Fan-leafed trees bathed in warm honey-gold.',
  'cos.tree.silverBirch': 'Silver Birch', 'cos.tree.silverBirch.d': 'Chalky white trunks with airy chartreuse crowns.',
  'cos.tree.cypress': 'Tuscan Cypress', 'cos.tree.cypress.d': 'Slender emerald spires framing the lanes.',
  'cos.tree.sakura': 'Sakura Grove', 'cos.tree.sakura.d': 'Cloudlike pale pink cherry canopies across town.',

  // Flower species
  'cos.flower.default': 'Wild Meadow', 'cos.flower.default.d': 'Mixed field blossoms speckled in the grass.',
  'cos.flower.lavender': 'Lavender Spires', 'cos.flower.lavender.d': 'Fragrant violet spikes swaying along the edges.',
  'cos.flower.tulip': 'Painted Tulips', 'cos.flower.tulip.d': 'Cupped coral, butter, and blush garden tulips.',
  'cos.flower.poppy': 'Crimson Poppies', 'cos.flower.poppy.d': 'Velvet poppy petals nodding beside the road.',
  'cos.flower.bluebell': 'Sky Bluebells', 'cos.flower.bluebell.d': 'Arching stems hung with clear sky-blue bells.',
  'cos.flower.sunflower': 'Sunflowers', 'cos.flower.sunflower.d': 'Tall golden faces turned cheerfully toward the sun.',
  'cos.flower.rose': 'Garden Roses', 'cos.flower.rose.d': 'Lush blush and crimson roses on leafy stems.',
  'cos.flower.lotus': 'Sacred Lotus', 'cos.flower.lotus.d': 'Dewy pink lotus blooms emerging in radiant symmetry.',

  // Gardens
  'cos.garden.none': 'Natural Turf', 'cos.garden.none.d': 'Keep the village square grassy and simple.',
  'cos.garden.herb': 'Cottage Herb Patch', 'cos.garden.herb.d': 'Raised timber beds of rosemary, sage, and thyme.',
  'cos.garden.sunflowerPlot': 'Sunflower Terrace', 'cos.garden.sunflowerPlot.d': 'Bright bordered rows of blooming sunflowers.',
  'cos.garden.zen': 'Zen Gravel & Moss', 'cos.garden.zen.d': 'Raked cream sand ripples around mossy boulders.',
  'cos.garden.roseGarden': 'Rose Topiary Court', 'cos.garden.roseGarden.d': 'Boxwood borders cradling clipped rose bushes.',

  // Fountains
  'cos.fountain.default': 'Village Well', 'cos.fountain.default.d': 'The faithful stone well in the village heart.',
  'cos.fountain.birdbath': 'Stone Birdbath', 'cos.fountain.birdbath.d': 'Shallow fluted basin where sparrows splash.',
  'cos.fountain.lotusFountain': 'Lotus Basin', 'cos.fountain.lotusFountain.d': 'Carved stone lotus gently brimming with clear water.',
  'cos.fountain.lionFountain': 'Gilded Tier Fountain', 'cos.fountain.lionFountain.d': 'Tiered marble-and-gold fountain sparkling in the plaza.',
  'cos.fountain.starBasin': 'Astrolabe Basin', 'cos.fountain.starBasin.d': 'Turning brass celestial rings suspended above water.',

  // Decor
  'cos.decor.none': 'Quiet Square', 'cos.decor.none.d': 'Leave the lanes clean and uncrowded.',
  'cos.decor.benches': 'Benches & Mailbox', 'cos.decor.benches.d': 'Warm timber benches and a painted village postbox.',
  'cos.decor.teaTables': 'Cozy Tea Tables', 'cos.decor.teaTables.d': 'Linen tables with steaming porcelain teapots.',
  'cos.decor.bunting': 'Festival Bunting', 'cos.decor.bunting.d': 'Pastel pennants strung cheerfully across town.',
  'cos.decor.chimes': 'Wind Chimes', 'cos.decor.chimes.d': 'Hanging copper and bamboo bells singing in the breeze.',
  'cos.decor.stoneLanterns': 'Stone Toro Lanterns', 'cos.decor.stoneLanterns.d': 'Moss-softened stone lanterns lighting paths at dusk.',
  'cos.decor.gazebo': 'Garden Gazebo', 'cos.decor.gazebo.d': 'An open timber belvedere with perched white doves.',

  // Statues
  'cos.statue.none': 'Open Lawn', 'cos.statue.none.d': 'Keep the center lawn free of plinths.',
  'cos.statue.owlStatue': 'Mossy Owl Plinth', 'cos.statue.owlStatue.d': 'A carved wise owl keeping quiet watch over town.',
  'cos.statue.catStatue': 'Sleeping Cat', 'cos.statue.catStatue.d': 'In honour of Biscuit, curled up on warm stone.',
  'cos.statue.sundial': 'Brass Sundial', 'cos.statue.sundial.d': 'Engraved stone pedestal crowned with a brass dial.',
  'cos.statue.heraldStatue': 'Winged Herald', 'cos.statue.heraldStatue.d': 'An angelic sentinel cast in pale ivory stone.',
  'cos.statue.obelisk': 'Crystal Obelisk', 'cos.statue.obelisk.d': 'Resonant stone spire echoing the Core’s calm glow.',

  // Villager Outfits
  'cos.outfit.default': 'Meadow Tunics', 'cos.outfit.default.d': 'Simple everyday tunics in soft kingdom hues.',
  'cos.outfit.artisan': 'Artisan Aprons', 'cos.outfit.artisan.d': 'Linen work aprons with cozy woven neck scarves.',
  'cos.outfit.festival': 'Festival Capes', 'cos.outfit.festival.d': 'Cheerful shoulder capes trimmed in warm gold.',
  'cos.outfit.sailor': 'Harbor Stripes', 'cos.outfit.sailor.d': 'Crisp navy collars and breezy seaside stripes.',
  'cos.outfit.scholar': 'Scholar Cloaks', 'cos.outfit.scholar.d': 'Draped lavender stoles and hooded academy robes.',
  'cos.outfit.royal': 'Royal Atelier Silks', 'cos.outfit.royal.d': 'Gold-bordered silk mantles fit for a grand court.',

  // Villager Hair & Hats
  'cos.hair.default': 'Natural Mix', 'cos.hair.default.d': 'Everyday caps, hoods, and tidy village hair.',
  'cos.hair.braids': 'Braids & Ribbons', 'cos.hair.braids.d': 'Woven side braids tied with pastel silk ribbons.',
  'cos.hair.bobCurls': 'Cozy Bobs & Curls', 'cos.hair.bobCurls.d': 'Fluffy soft curls and rounded studio bobs.',
  'cos.hair.topknot': 'Topknots & Hairpins', 'cos.hair.topknot.d': 'Neat topknots fastened with wooden or blossom pins.',
  'cos.hair.hats': 'Berets & Sun Hats', 'cos.hair.hats.d': 'Tilted artist berets and woven straw sun hats.',
  'cos.hair.flowerCrown': 'Flower Crowns', 'cos.hair.flowerCrown.d': 'Wreaths of fresh blossoms worn through every season.',
}, {
  'tab.atelier': 'หัตถศิลป์',
  'cos.title': 'ห้องเครื่องหลวง',
  'cos.note': 'สะสมและแต่งแต้มอาณาจักรด้วยแบบบ้าน หลังคา ถนน สะพาน ดอกไม้ สวนสวย และเครื่องแต่งกายชาวบ้าน จับคู่ได้ตามใจ',
  'cos.grp.arch': 'สถาปัตยกรรม', 'cos.grp.paths': 'ถนนและแสงไฟ', 'cos.grp.nature': 'ธรรมชาติและสวน', 'cos.grp.plaza': 'ลานเมืองและผู้คน', 'cos.grp.collections': 'คอลเล็กชัน',
  'cos.slot.buildingStyle': 'แบบตัวอาคาร', 'cos.slot.roof': 'หลังคา', 'cos.slot.door': 'ประตู', 'cos.slot.window': 'หน้าต่าง',
  'cos.slot.road': 'พื้นถนน', 'cos.slot.fence': 'รั้วและพุ่มไม้', 'cos.slot.bridge': 'สะพานสระเป็ด', 'cos.slot.lamp': 'เสาโคมไฟ',
  'cos.slot.tree': 'พรรณไม้', 'cos.slot.flower': 'สายพันธุ์ดอกไม้', 'cos.slot.garden': 'แปลงสวน',
  'cos.slot.fountain': 'บ่อน้ำและน้ำพุ', 'cos.slot.decor': 'ของแต่งลานเมือง', 'cos.slot.statue': 'ประติมากรรม', 'cos.slot.outfit': 'ชุดชาวบ้าน', 'cos.slot.hair': 'ทรงผมและหมวก',
  'cos.buy': 'สร้าง', 'cos.equip': 'เลือกใช้', 'cos.equipped': 'ใช้อยู่ ✓', 'cos.preview': 'ลองชม', 'cos.previewing': 'กำลังชม', 'cos.rare': '✦ หายาก',
  'cos.unlocked': 'สร้าง{name}แล้ว!', 'cos.equippedNote': 'นำมาประดับในอาณาจักรทันที',
  'cos.colNote': 'ชุดของตกแต่งเข้าเซตทั่วอาณาจักร หยิบชิ้นไหนมาผสมข้ามชุดก็ได้ตามชอบ',
  'cos.colProg': 'มีแล้ว {have} / {total} ชิ้น', 'cos.colDone': 'ครบชุดแล้ว ✦',
  'cos.req.rank': 'ต้องถึงขั้น{rank}', 'cos.req.met': 'ทักทายแขก {n} ราย', 'cos.req.locs': 'ตั้งถิ่นฐาน {n} แคว้น', 'cos.req.seen': 'พบสิ่งน่าชม {n} ครั้ง',
  'cos.col.cottage': 'กระท่อมนิทาน', 'cos.col.komorebi': 'เรือนแสงรำไร', 'cos.col.harbor': 'ลมเค็มท่าเรือ', 'cos.col.botanist': 'ทุ่งนักพฤกษศาสตร์', 'cos.col.astral': 'หอศิลป์แสงดาว',

  'cos.buildingStyle.default': 'ไม้สักปูนขาว', 'cos.buildingStyle.default.d': 'กระท่อมชนบทโครงไม้อบอุ่นเรียบง่าย',
  'cos.buildingStyle.stucco': 'ปูนฉาบสีตะวัน', 'cos.buildingStyle.stucco.d': 'ผนังปูนอบอุ่นสีพีชและซุ้มโค้งละมุน',
  'cos.buildingStyle.coastal': 'ไม้กระดานชายฝั่ง', 'cos.buildingStyle.coastal.d': 'บ้านไม้ตีซ้อนเกล็ดทาสีลมทะเล',
  'cos.buildingStyle.manor': 'คฤหาสน์หินขัด', 'cos.buildingStyle.manor.d': 'กำแพงหินสลักเรียบพร้อมมุมหินสีอ่อน',
  'cos.buildingStyle.pavilion': 'ศาลาซากุระ', 'cos.buildingStyle.pavilion.d': 'เสาไม้โปร่ง ระเบียงไม้ และชายคาโค้งอ่อนช้อย',

  'cos.roof.default': 'กระเบื้องดั้งเดิม', 'cos.roof.default.d': 'หลังคากระเบื้องเกล็ดปลาสีคลาสสิก',
  'cos.roof.terracotta': 'กระเบื้องดินเผา', 'cos.roof.terracotta.d': 'กระเบื้องลอนดินเผาสีอุ่นเปล่งประกายยามเย็น',
  'cos.roof.thatch': 'หลังคามุงฟางทอง', 'cos.roof.thatch.d': 'ฟางสานหนานุ่มราวกับหมวกคลุมกาน้ำชา',
  'cos.roof.verdigris': 'ทองแดงคราบสนิมเขียว', 'cos.roof.verdigris.d': 'หลังคาทองแดงสีเขียวน้ำทะเลคมกริบ',
  'cos.roof.sakura': 'กระเบื้องเคลือบซากุระ', 'cos.roof.sakura.d': 'กระเบื้องเคลือบสีชมพูกลีบดอกไม้รับแสงเช้า',
  'cos.roof.slate': 'หินชนวนแสงดาว', 'cos.roof.slate.d': 'หลังคาหินชนวนสีครามสนธยาขลิบขอบเงิน',

  'cos.door.default': 'บานประตูไม้โอ๊ก', 'cos.door.default.d': 'ประตูไม้โอ๊กขัดน้ำมันแข็งแรงทนทาน',
  'cos.door.brass': 'ประตูหมุดทองเหลือง', 'cos.door.brass.d': 'ประตูไม้สีเข้มตอกหมุดทองเหลืองเงาวับ',
  'cos.door.tealCarved': 'ประตูแกะสลักสีคราม', 'cos.door.tealCarved.d': 'บานลูกฟักทาสีน้ำทะเลกรอบครีม',
  'cos.door.roseArch': 'ซุ้มประตูกุหลาบเลื้อย', 'cos.door.roseArch.d': 'เถากุหลาบผลิบานโอบล้อมกรอบประตู',
  'cos.door.moonLattice': 'ประตูดวงจันทร์', 'cos.door.moonLattice.d': 'ลายไม้ฉลุวงกลมเรืองแสงนุ่มยามค่ำคืน',

  'cos.window.default': 'หน้าต่างลูกฟักไม้', 'cos.window.default.d': 'หน้าต่างโค้งกรอบไม้แบ่งช่องอบอุ่น',
  'cos.window.flowerbox': 'บานเกล็ดและกระบะดอกไม้', 'cos.window.flowerbox.d': 'บานหน้าต่างมีหูช้างพร้อมดอกไม้บานริมขอบ',
  'cos.window.porthole': 'ช่องหน้าต่างเรือทองเหลือง', 'cos.window.porthole.d': 'หน้าต่างกลมขอบทองเหลืองสไตล์ช่างเรือ',
  'cos.window.shoji': 'ฉากกระดาษสาเรืองแสง', 'cos.window.shoji.d': 'บานเลื่อนตารางไม้กรุกระดาษสาอุ่นละมุน',
  'cos.window.stained': 'กระจกสีกุหลาบ', 'cos.window.stained.d': 'กระจกสีพาสเทลส่องประกายงดงามยามราตรี',

  'cos.road.default': 'ถนนดินชนบท', 'cos.road.default.d': 'ทางดินอัดแน่นโรยกรวดเดินสบาย',
  'cos.road.cobble': 'หินปูแสงตะวัน', 'cos.road.cobble.d': 'แผ่นหินสลับสีเรียงชิดขอบเรียบร้อย',
  'cos.road.brick': 'อิฐก้างปลาสีอุ่น', 'cos.road.brick.d': 'อิฐเผาสีดินแดงวางลวดลายช่างศิลป์',
  'cos.road.stepping': 'ทางเดินแผ่นหินมอสส์', 'cos.road.stepping.d': 'แผ่นหินธรรมชาติเรียงท่ามกลางใบโคลเวอร์',
  'cos.road.petalLane': 'ถนนโปรยกลีบดอกไม้', 'cos.road.petalLane.d': 'ทางเดินหินนวลแต้มกลีบดอกไม้ร่วงตลอดสาย',

  'cos.fence.none': 'ทุ่งโล่งโปร่งตา', 'cos.fence.none.d': 'ปล่อยริมทุ่งและขอบถนนเปิดกว้างตามธรรมชาติ',
  'cos.fence.picket': 'รั้วไม้สีครีม', 'cos.fence.picket.d': 'รั้วไม้ปลายแหลมเรียบร้อยตลอดริมทางหมู่บ้าน',
  'cos.fence.wattle': 'รั้วกิ่งหลิวสาน', 'cos.fence.wattle.d': 'รั้วจักสานทำมือล้อมรอบแปลงนาและลานบ้าน',
  'cos.fence.stoneWall': 'กำแพงหินเตี้ยคลุมมอสส์', 'cos.fence.stoneWall.d': 'หินทุ่งเรียงซ้อนคลุมมอสส์เขียวอ่อนนุ่ม',
  'cos.fence.ivyHedge': 'แนวพุ่มไม้ดอกกุหลาบ', 'cos.fence.ivyHedge.d': 'พุ่มไม้ตัดแต่งเขียวขจีแทรกดอกกุหลาบเลื้อย',
  'cos.fence.lacquerRail': 'ราวลูกกรงสีชาด', 'cos.fence.lacquerRail.d': 'ราวไม้ลงรักสีแดงชาดสง่างามริมทางเดิน',

  'cos.bridge.none': 'สระน้ำเปิดโล่ง', 'cos.bridge.none.d': 'เว้นขอบสระเป็ดให้โปร่งสบายไร้สิ่งกีดขวาง',
  'cos.bridge.timberBridge': 'สะพานไม้โค้ง', 'cos.bridge.timberBridge.d': 'สะพานไม้เรียบง่ายทอดข้ามสระเป็ดแสนอบอุ่น',
  'cos.bridge.stoneBridge': 'สะพานหินสลัก', 'cos.bridge.stoneBridge.d': 'สะพานโค้งหินสกัดสะท้อนเงาผืนน้ำใส',
  'cos.bridge.vineBridge': 'สะพานซุ้มเถาวัลย์', 'cos.bridge.vineBridge.d': 'เถาวัลย์และดอกไม้เลื้อยห้อยระย้าข้ามผิวน้ำ',
  'cos.bridge.crimsonBridge': 'สะพานจันทราน้ำชาด', 'cos.bridge.crimsonBridge.d': 'สะพานโค้งลงรักแดงหัวเสาทองเหลืองงามสง่า',

  'cos.lamp.default': 'โคมเหล็กดัด', 'cos.lamp.default.d': 'เสาโคมเหล็กดัดคุ้นตาประจำอาณาจักร',
  'cos.lamp.paperGlobe': 'โคมกระดาษทรงกลม', 'cos.lamp.paperGlobe.d': 'ก้านไม้โค้งห้อยโคมกระดาษแสงนวลราวพระจันทร์',
  'cos.lamp.fireflyJar': 'โหลหิ่งห้อย', 'cos.lamp.fireflyJar.d': 'โหลแก้วใสส่องแสงระยิบจากหิ่งห้อยยามค่ำ',
  'cos.lamp.brassLamp': 'เสาโคมทองเหลืองลวดลาย', 'cos.lamp.brassLamp.d': 'โคมทองเหลืองดัดโค้งวิจิตรตลอดริมถนน',
  'cos.lamp.crystalLamp': 'เสาโคมผลึกคริสตัล', 'cos.lamp.crystalLamp.d': 'เสาหินแกะสลักประคองผลึกแสงเดียวกับแกนคริสตัล',

  'cos.tree.default': 'ไม้ป่ารวมพันธุ์', 'cos.tree.default.d': 'ต้นโอ๊ก เบิร์ช ดอกไม้ และสนขึ้นผสมกลมกลืน',
  'cos.tree.willow': 'ต้นหลิวระย้า', 'cos.tree.willow.d': 'ม่านใบหลิวอ่อนพลิ้วไหวเบาๆ ตามแรงลม',
  'cos.tree.ginkgo': 'ต้นแปะก๊วยทอง', 'cos.tree.ginkgo.d': 'พุ่มใบพัดสีเหลืองอำพันอุ่นตาทั่วหมู่บ้าน',
  'cos.tree.silverBirch': 'ต้นเบิร์ชเงิน', 'cos.tree.silverBirch.d': 'ลำต้นสีขาวนวลตัดกับพุ่มใบเขียวอ่อนโปร่งเบา',
  'cos.tree.cypress': 'ต้นสนไซเปรส', 'cos.tree.cypress.d': 'ไม้พุ่มสูงเพรียวสีเขียวมรกตเรียงงามสองข้างทาง',
  'cos.tree.sakura': 'ดงซากุระบาน', 'cos.tree.sakura.d': 'เรือนยอดปุยเมฆสีชมพูอ่อนบานสะพรั่งทั้งเมือง',

  'cos.flower.default': 'ดอกไม้ทุ่งรวม', 'cos.flower.default.d': 'ดอกไม้ป่าน้อยใหญ่หลากสีขึ้นแทรกพรมหญ้า',
  'cos.flower.lavender': 'ช่อลาเวนเดอร์', 'cos.flower.lavender.d': 'ดอกสีม่วงหอมกรุ่นตั้งช่อพริ้วริมขอบทาง',
  'cos.flower.tulip': 'ทิวลิปแต่งแต้มสี', 'cos.flower.tulip.d': 'ดอกถ้วยสีปะการัง เหลืองเนย และชมพูอ่อน',
  'cos.flower.poppy': 'ป๊อปปี้สีชาด', 'cos.flower.poppy.d': 'กลีบดอกสีแดงละมุนโอนเอนข้างทางเดิน',
  'cos.flower.bluebell': 'ระฆังฟ้าบลูเบลล์', 'cos.flower.bluebell.d': 'ก้านดอกโค้งห้อยกระดิ่งสีฟ้าใสเรียงราย',
  'cos.flower.sunflower': 'ทานตะวันร่าเริง', 'cos.flower.sunflower.d': 'ดอกกลีบสีทองสูงสง่าหันหน้าตามแสงตะวัน',
  'cos.flower.rose': 'กุหลาบสวน', 'cos.flower.rose.d': 'พุ่มกุหลาบกลีบซ้อนสีชมพูระเรื่อและแดงนุ่ม',
  'cos.flower.lotus': 'บัวหลวงกลีบซ้อน', 'cos.flower.lotus.d': 'ดอกบัวสีชมพูนวลชูช่อสง่างามเหนือใบเขียว',

  'cos.garden.none': 'สนามหญ้าโล่ง', 'cos.garden.none.d': 'รักษาความเรียบง่ายของสนามหญ้ากลางลาน',
  'cos.garden.herb': 'แปลงสมุนไพรริมครัว', 'cos.garden.herb.d': 'กระบะไม้ปลูกโรสแมรี เสจ และโหระพาหอมกรุ่น',
  'cos.garden.sunflowerPlot': 'สวนขั้นบันไดทานตะวัน', 'cos.garden.sunflowerPlot.d': 'แถวดอกทานตะวันบานสะพรั่งริมแปลงสวน',
  'cos.garden.zen': 'สวนกรวดเซนและมอสส์', 'cos.garden.zen.d': 'ทรายคราดลายคลื่นรอบโขดหินคลุมมอสส์เขียว',
  'cos.garden.roseGarden': 'สวนกุหลาบตัดแต่ง', 'cos.garden.roseGarden.d': 'พุ่มไม้เตี้ยล้อมพุ่มกุหลาบออกดอกดก',

  'cos.fountain.default': 'บ่อน้ำหมู่บ้าน', 'cos.fountain.default.d': 'บ่อน้ำหินคู่บุญใจกลางชุมชน',
  'cos.fountain.birdbath': 'อ่างนกอาบน้ำ', 'cos.fountain.birdbath.d': 'อ่างหินขอบกลีบให้นกกระจอกแวะลงเล่นน้ำ',
  'cos.fountain.lotusFountain': 'อ่างน้ำพุกลีบบัว', 'cos.fountain.lotusFountain.d': 'แท่นหินกลีบบัวรินสายน้ำใสเย็นตาตลอดวัน',
  'cos.fountain.lionFountain': 'น้ำพุสามชั้นปิดทอง', 'cos.fountain.lionFountain.d': 'น้ำพุหินอ่อนซ้อนชั้นประดับยอดทองกลางจัตุรัส',
  'cos.fountain.starBasin': 'อ่างดาราศาสตร์วงแหวน', 'cos.fountain.starBasin.d': 'วงแหวนทองเหลืองหมุนลอยเหนือผิวน้ำเรืองแสง',

  'cos.decor.none': 'ลานโล่งสงบ', 'cos.decor.none.d': 'ปล่อยริมถนนและจัตุรัสให้โปร่งโล่ง',
  'cos.decor.benches': 'ม้านั่งและตู้จดหมาย', 'cos.decor.benches.d': 'ม้านั่งไม้แสนสบายกับตู้ไปรษณีย์ทาสีสดใส',
  'cos.decor.teaTables': 'ชุดโต๊ะน้ำชายามบ่าย', 'cos.decor.teaTables.d': 'โต๊ะผ้าปูขาวพร้อมกาน้ำชาอุ่นควันลอยกรุ่น',
  'cos.decor.bunting': 'ธงราวงานรื่นเริง', 'cos.decor.bunting.d': 'ธงสามเหลี่ยมสีพาสเทลโยงพาดทั่วหมู่บ้าน',
  'cos.decor.chimes': 'โมบายกระดิ่งลม', 'cos.decor.chimes.d': 'กระดิ่งไม้ไผ่และทองแดงกังวานแผ่วตามลม',
  'cos.decor.stoneLanterns': 'โคมหินโทโร', 'cos.decor.stoneLanterns.d': 'โคมหินคลุมมอสส์ส่องแสงอุ่นริมทางยามสนธยา',
  'cos.decor.gazebo': 'ศาลาชมสวนและเรือนนกพิราบ', 'cos.decor.gazebo.d': 'ศาลาไม้โปร่งในสวนพร้อมนกพิราบขาวเกาะพัก',

  'cos.statue.none': 'สนามหญ้าเปิดกว้าง', 'cos.statue.none.d': 'ไม่ตั้งแท่นประติมากรรมกลางสนาม',
  'cos.statue.owlStatue': 'รูปปั้นนกฮูกบนแท่นมอสส์', 'cos.statue.owlStatue.d': 'นกฮูกหินแกะสลักเฝ้ามองความสงบของหมู่บ้าน',
  'cos.statue.catStatue': 'รูปปั้นแมวนอนขด', 'cos.statue.catStatue.d': 'ปั้นเป็นเกียรติแก่เจ้าขนมปังยามงีบรับแดด',
  'cos.statue.sundial': 'นาฬิกาแดดทองเหลือง', 'cos.statue.sundial.d': 'แท่นหินสลักลายประดับเข็มนาฬิกาทองเหลือง',
  'cos.statue.heraldStatue': 'รูปปั้นผู้พิทักษ์มีปีก', 'cos.statue.heraldStatue.d': 'อนุสรณ์หินงาช้างสลักรูปผู้ส่งสารมีปีก',
  'cos.statue.obelisk': 'เสาผลึกคริสตัล', 'cos.statue.obelisk.d': 'เสาหินเรียวประดับผลึกกังวานรับแสงจากแกนหลัก',

  'cos.outfit.default': 'เสื้อผ้าพื้นเมือง', 'cos.outfit.default.d': 'เสื้อคลุมเรียบง่ายสีนุ่มสบายตา',
  'cos.outfit.artisan': 'ชุดผ้ากันเปื้อนช่างฝีมือ', 'cos.outfit.artisan.d': 'ผ้ากันเปื้อนลินินพร้อมผ้าพันคอถักอบอุ่น',
  'cos.outfit.festival': 'ผ้าคลุมงานเทศกาล', 'cos.outfit.festival.d': 'ผ้าคลุมไหล่สีสดใสขลิบดิ้นทองร่าเริง',
  'cos.outfit.sailor': 'ชุดกะลาสีลมทะเล', 'cos.outfit.sailor.d': 'ปกเสื้อทหารเรือสีครามกับลายทางสดใส',
  'cos.outfit.scholar': 'ชุดคลุมปราชญ์หอสมุด', 'cos.outfit.scholar.d': 'ผ้าพาดบ่าสีลาเวนเดอร์และเสื้อคลุมผู้รอบรู้',
  'cos.outfit.royal': 'ชุดไหมห้องเครื่องหลวง', 'cos.outfit.royal.d': 'อาภรณ์ไหมขลิบทองงดงามสมเกียรติราชสำนัก',

  'cos.hair.default': 'ทรงผมธรรมชาติ', 'cos.hair.default.d': 'ทรงผมเรียบง่าย หมวกแก๊ป และฮู้ดประจำวัน',
  'cos.hair.braids': 'ผมเปียผูกริบบิ้น', 'cos.hair.braids.d': 'ถักเปียคู่สองข้างผูกโบผ้าไหมสีละมุน',
  'cos.hair.bobCurls': 'ผมบ๊อบและลอนหยัก', 'cos.hair.bobCurls.d': 'ปอยผมหยิกนุ่มฟูและทรงบ๊อบกลมแสนน่ารัก',
  'cos.hair.topknot': 'มวยผมปักปิ่น', 'cos.hair.topknot.d': 'เกล้ามวยเรียบร้อยประดับปิ่นไม้หรือดอกไม้',
  'cos.hair.hats': 'หมวกเบเรต์และหมวกสาน', 'cos.hair.hats.d': 'หมวกเบเรต์ศิลปินเอียงเก๋และหมวกสานกันแดด',
  'cos.hair.flowerCrown': 'มงกุฎดอกไม้สด', 'cos.hair.flowerCrown.d': 'พวงมาลาประดับดอกไม้หลากสีตลอดทุกฤดูกาล',
}, { en: {}, th: {} });
