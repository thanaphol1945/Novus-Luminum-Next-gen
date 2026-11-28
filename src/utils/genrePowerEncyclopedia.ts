import type {
  CustomPowerSpec,
  GenreCategoryId,
  GenreCohesionResult,
  PowerCategoryId,
  RpgSkill,
  RpgState,
  RpgStats,
  SessionState,
  SovereignStartingPreset,
  StorytellerStarterTemplateId,
  SystemTitle,
  WorldConfig,
  WorldScale,
} from '../types.ts';

export interface GenreTagEntry {
  id: string;
  category: GenreCategoryId;
  label: string;
  thaiLabel: string;
  summary: string;
  keywords: string[];
}

export interface GenreCategoryMeta {
  id: GenreCategoryId;
  label: string;
  shortLabel: string;
}

export interface PowerTagEntry {
  id: string;
  category: PowerCategoryId;
  label: string;
  shortLabel: string;
  description: string;
  primaryStat: keyof RpgStats;
  secondaryStat: keyof RpgStats;
  starterSkillName: string;
  starterSkillMp: number;
  starterSkillDesc: string;
  roleTitleHint: string;
  keywords: string[];
}

export interface PowerCategoryMeta {
  id: PowerCategoryId;
  label: string;
  shortLabel: string;
}

export const GENRE_CATEGORIES: GenreCategoryMeta[] = [
  { id: 'isekai', label: 'ต่างโลก / เกิดใหม่', shortLabel: 'Isekai' },
  { id: 'dark', label: 'ดาร์ก / เอาตัวรอด', shortLabel: 'Dark / Seinen' },
  { id: 'action', label: 'แอ็กชัน / ยุทธภพ', shortLabel: 'Action / Murim' },
  { id: 'scifi', label: 'ไซไฟ / อวกาศ', shortLabel: 'Sci-Fi / Cosmic' },
  { id: 'romance', label: 'โรแมนติก / ฮาเร็ม / การเมือง', shortLabel: 'Romance / Harem' },
  { id: 'mystery', label: 'สืบสวน / ลี้ลับ / ชีวิต', shortLabel: 'Mystery / Life' },
];

export const GENRE_ENCYCLOPEDIA: GenreTagEntry[] = [
  // Isekai & Reincarnation (11)
  { id: 'Isekai', category: 'isekai', label: 'Isekai', thaiLabel: 'ต่างโลกอัญเชิญ/หลงมิติ', summary: 'ถูกอัญเชิญหรือข้ามมิติสู่โลกใบใหม่ที่กฎแตกต่างจากเดิม', keywords: ['ต่างโลก', 'isekai', 'อัญเชิญ'] },
  { id: 'Fantasy', category: 'isekai', label: 'Fantasy', thaiLabel: 'แฟนตาซีมหาเวทและอารยธรรม', summary: 'โลกแห่งเวทมนตร์ กิลด์นักผจญภัย เผ่าพันธุ์โบราณ และโบราณสถานลี้ลับ', keywords: ['แฟนตาซี', 'fantasy', 'เวทมนตร์', 'เผ่าพันธุ์'] },
  { id: 'Medieval', category: 'isekai', label: 'Medieval', thaiLabel: 'ยุคกลางศักดินา/ขุนนาง', summary: 'ปราสาทหิน ตระกูลขุนนาง สภาศักดินา การค้าคาราวาน และการแต่งงานเชื่อมพันธมิตร', keywords: ['ยุคกลาง', 'medieval', 'ขุนนาง', 'ศักดินา', 'อาณาจักร'] },
  { id: 'Villainess / Otome', category: 'isekai', label: 'Villainess / Otome', thaiLabel: 'ตัวประกอบ/นางร้ายพลิกชะตา', summary: 'เกิดใหม่ในเกมจีบหนุ่มหรือนิยายเพื่อหลีกเลี่ยงจุดจบหายนะ', keywords: ['นางร้าย', 'ตัวประกอบ', 'otome', 'villainess'] },
  { id: 'Regression', category: 'isekai', label: 'Regression', thaiLabel: 'ย้อนเวลาแก้ไขอดีต', summary: 'หวนคืนสู่อดีตพร้อมความทรงจำอนาคตเพื่อพลิกเกมชะตา', keywords: ['ย้อนเวลา', 'regression', 'คืนอดีต'] },
  { id: 'Transmigration', category: 'isekai', label: 'Transmigration', thaiLabel: 'วิญญาณสวมร่าง', summary: 'ตื่นขึ้นในร่างของตัวละครหรือขุนนางตกอับในอีกยุคสมัย', keywords: ['สวมร่าง', 'สิงร่าง', 'transmigration'] },
  { id: 'Slow Life', category: 'isekai', label: 'Slow Life', thaiLabel: 'สโลว์ไลฟ์/ทำฟาร์ม/เปิดร้าน', summary: 'ใช้ชีวิตเรียบง่าย เปิดโรงเตี๊ยม ตีดาบ หรือบุกเบิกหมู่บ้าน', keywords: ['สโลว์ไลฟ์', 'slow life', 'ทำฟาร์ม', 'เปิดร้าน'] },
  { id: 'Kingdom Building', category: 'isekai', label: 'Kingdom Building', thaiLabel: 'สร้างอาณาจักร/บริหารแคว้น', summary: 'พัฒนาเมือง สร้างกองทัพ ปฏิรูปเศรษฐกิจและเทคโนโลยี', keywords: ['สร้างเมือง', 'อาณาจักร', 'kingdom', 'บริหาร'] },
  { id: 'Summoned Hero', category: 'isekai', label: 'Summoned Hero', thaiLabel: 'ผู้กล้าถูกอัญเชิญ', summary: 'ศึกชิงบัลลังก์หรือปราบจอมมารพร้อมความลับของผู้อัญเชิญ', keywords: ['ผู้กล้า', 'จอมมาร', 'hero'] },
  { id: 'Dungeon Master', category: 'isekai', label: 'Dungeon Master', thaiLabel: 'จ้าวแห่งดันเจี้ยน', summary: 'สร้างและบริหารดันเจี้ยน รับมือนักผจญภัยและอาณาจักร', keywords: ['ดันเจี้ยน', 'dungeon', 'เขาวงกต'] },
  { id: 'Portal Fantasy', category: 'isekai', label: 'Portal Fantasy', thaiLabel: 'ประตูมิติเชื่อมสองโลก', summary: 'เดินทางไปมาระหว่างโลกยุคปัจจุบันกับโลกแฟนตาซี', keywords: ['ประตูมิติ', 'portal', 'เกต'] },
  { id: 'Magic Academy', category: 'isekai', label: 'Magic Academy', thaiLabel: 'สถาบันเวทมนตร์ต่างโลก', summary: 'ประชันฝีมือ ชิงไหวชิงพริบ และปมลับในรั้วสถาบัน', keywords: ['สถาบัน', 'โรงเรียน', 'academy'] },

  // Dark Fantasy & Seinen (10)
  { id: 'Dark Fantasy', category: 'dark', label: 'Dark Fantasy', thaiLabel: 'ดาร์กแฟนตาซีหม่นลึก', summary: 'โลกแฟนตาซีที่โหดร้าย ศีลธรรมสีเทา และเดิมพันด้วยชีวิต', keywords: ['ดาร์ก', 'dark', 'แฟนตาซีมืด'] },
  { id: 'Grimdark Survival', category: 'dark', label: 'Grimdark Survival', thaiLabel: 'ดิบเถื่อนเอาตัวรอด', summary: 'การดิ้นรนท่ามกลางสงคราม ภัยพิบัติ และทรัพยากรขาดแคลน', keywords: ['เอาตัวรอด', 'survival', 'grimdark'] },
  { id: 'Slavery / Rebellion', category: 'dark', label: 'Slavery / Rebellion', thaiLabel: 'ระบบทาสและปลดแอก', summary: 'ชนชั้นกดขี่ ตลาดมืด การค้าทาส และการลุกฮือปฏิวัติ', keywords: ['ทาส', 'กดขี่', 'slavery', 'กบฏ'] },
  { id: 'Post-Apocalyptic', category: 'dark', label: 'Post-Apocalyptic', thaiLabel: 'วันสิ้นโลก/ซอมบี้/ซากอารยธรรม', summary: 'โลกหลังหายนะ เศษซากเมือง และผู้รอดชีวิตที่แก่งแย่งกัน', keywords: ['วันสิ้นโลก', 'ซอมบี้', 'apocalypse'] },
  { id: 'Cosmic Horror', category: 'dark', label: 'Cosmic Horror', thaiLabel: 'สยองขวัญเทพภายนอก', summary: 'สิ่งลึกลับเหนือความเข้าใจของมนุษย์ที่กัดกินสติสัมปชัญญะ', keywords: ['เทพภายนอก', 'lovecraft', 'cosmic horror', 'คลั่ง'] },
  { id: 'Revenge Tragedy', category: 'dark', label: 'Revenge Tragedy', thaiLabel: 'ล้างแค้นหักหลัง', summary: 'การทวงคืนความยุติธรรมอย่างไร้ปรานีต่อผู้ทรยศ', keywords: ['ล้างแค้น', 'หักหลัง', 'revenge'] },
  { id: 'Dystopian Oppression', category: 'dark', label: 'Dystopian Oppression', thaiLabel: 'รัฐเผด็จการชนชั้น', summary: 'สังคมควบคุมเบ็ดเสร็จ กฎหมายอยุติธรรม และขบวนการใต้ดิน', keywords: ['เผด็จการ', 'dystopia', 'ชนชั้น'] },
  { id: 'Cursed World', category: 'dark', label: 'Cursed World', thaiLabel: 'โลกต้องคำสาป/มลทิน', summary: 'หมอกพิษ คำสาปโบราณ และราคาที่ต้องจ่ายเมื่อใช้พลัง', keywords: ['คำสาป', 'cursed', 'มลทิน'] },
  { id: 'Mercenary & War', category: 'dark', label: 'Mercenary & War', thaiLabel: 'ทหารรับจ้างและสมรภูมิ', summary: 'กลยุทธ์กองทัพ ค่าหัว การปิดล้อม และการเมืองในสนามรบ', keywords: ['สงคราม', 'ทหารรับจ้าง', 'war'] },
  { id: 'Bio-Horror / Flesh', category: 'dark', label: 'Bio-Horror / Flesh', thaiLabel: 'อสูรกายและวิวัฒนาการมืด', summary: 'การกลายพันธุ์ พิษชีวภาพ และการล่าอสูรกลายพันธุ์', keywords: ['กลายพันธุ์', 'อสูร', 'เนื้อหนัง'] },

  // Action, Shonen & Murim (10)
  { id: 'Murim / Wuxia', category: 'action', label: 'Murim / Wuxia', thaiLabel: 'ยุทธภพลมปราณ', summary: 'สำนักยุทธ์ พรรคมาร วรยุทธ์ล้ำลึก และคัมภีร์ลับ', keywords: ['มูริม', 'ยุทธภพ', 'ลมปราณ', 'wuxia', 'murim'] },
  { id: 'Xianxia / Cultivation', category: 'action', label: 'Xianxia / Cultivation', thaiLabel: 'บำเพ็ญเพียรตบะเซียน', summary: 'ขัดเกลาแก่นวิญญาณ ทะลวงขอบเขตเซียน และทัณฑ์สวรรค์', keywords: ['เซียน', 'บำเพ็ญ', 'xianxia', 'cultivation'] },
  { id: 'Shonen Battle', category: 'action', label: 'Shonen Battle', thaiLabel: 'อนิเมะแอ็กชันสายเลือดร้อน', summary: 'ก้าวข้ามขีดจำกัด ปลุกพลังแฝง และศัตรูที่แข็งแกร่งขึ้นเรื่อยๆ', keywords: ['โชเน็ง', 'anime battle', 'ต่อสู้'] },
  { id: 'Tower Climber', category: 'action', label: 'Tower Climber', thaiLabel: 'ปีนหอคอยทดสอบ', summary: 'พิชิตบททดสอบแต่ละชั้นเพื่อไต่ขึ้นสู่จุดสูงสุดของหอคอย', keywords: ['หอคอย', 'tower', 'บททดสอบ'] },
  { id: 'Hunter & Gate', category: 'action', label: 'Hunter & Gate', thaiLabel: 'ฮันเตอร์ปราบรอยแยก', summary: 'เกตมอนสเตอร์ กิลด์ฮันเตอร์ และอาร์ติแฟกต์ยุคใหม่', keywords: ['ฮันเตอร์', 'hunter', 'gate', 'รอยแยก'] },
  { id: 'Mecha / Super Robot', category: 'action', label: 'Mecha / Super Robot', thaiLabel: 'หุ่นยนต์รบและสงครามจักรกล', summary: 'บังคับโมบิลสูทหรือเกราะยักษ์ปะทะภัยคุกคามระดับกองทัพ', keywords: ['หุ่นยนต์', 'mecha', 'เกราะรบ'] },
  { id: 'Martial Tournament', category: 'action', label: 'Martial Tournament', thaiLabel: 'ประลองยุทธ์ชิงเจ้า', summary: 'ศึกประลองใต้หล้า วัดฝีมือตัวต่อตัวและเดิมพันเกียรติยศ', keywords: ['ประลอง', 'tournament', 'เวที'] },
  { id: 'Urban Exorcist', category: 'action', label: 'Urban Exorcist', thaiLabel: 'ปราบภูตผีในเมืองยุคใหม่', summary: 'องค์กรลับในเมืองใหญ่รับมือคำสาป โยไค และปีศาจแฝงกาย', keywords: ['ปราบผี', 'ไสยเวท', 'exorcist', 'urban'] },
  { id: 'Sky Pirate / Treasure', category: 'action', label: 'Sky Pirate / Treasure', thaiLabel: 'โจรสลัดนภา/ล่าสมบัติ', summary: 'เดินเรือฝ่าพายุ เกาะลอยฟ้า แผนที่โบราณ และค่าหัว', keywords: ['โจรสลัด', 'สมบัติ', 'pirate'] },
  { id: 'Assassin Underworld', category: 'action', label: 'Assassin Underworld', thaiLabel: 'นักฆ่าและโลกใต้ดิน', summary: 'สมาคมลอบสังหาร สัญญาเลือด และเกมเงาในยามวิกาล', keywords: ['นักฆ่า', 'assassin', 'ใต้ดิน'] },

  // Sci-Fi, Cyberpunk & Cosmic (10)
  { id: 'Sci-Fi / Cyberpunk', category: 'scifi', label: 'Sci-Fi / Cyberpunk', thaiLabel: 'ไซเบอร์พังก์เมืองนีออน', summary: 'เมกะคอร์ป แฮกเกอร์ ไซบอร์ก และตลาดมืดไฮเทค', keywords: ['ไซเบอร์', 'cyberpunk', 'แฮก', 'นีออน'] },
  { id: 'Space Opera', category: 'scifi', label: 'Space Opera', thaiLabel: 'สงครามกาแล็กซี', summary: 'จักรวรรดิดวงดาว กองยานอวกาศ และการทูตระหว่างเผ่าพันธุ์', keywords: ['อวกาศ', 'กาแล็กซี', 'space opera', 'ยานรบ'] },
  { id: 'Hard Sci-Fi Colony', category: 'scifi', label: 'Hard Sci-Fi Colony', thaiLabel: 'อาณานิคมอวกาศสมจริง', summary: 'เอาชีวิตรอดบนดาวเคราะห์นอกระบบและบริหารทรัพยากร', keywords: ['อาณานิคม', 'ดาวเคราะห์', 'colony'] },
  { id: 'Bio-Punk Genetics', category: 'scifi', label: 'Bio-Punk Genetics', thaiLabel: 'ชีววิศวกรรม/ตัดต่อยีน', summary: 'ห้องทดลองลับ การดัดแปลงพันธุกรรม และสายพันธุ์ใหม่', keywords: ['พันธุกรรม', 'ยีน', 'biopunk'] },
  { id: 'Time Travel / Paradox', category: 'scifi', label: 'Time Travel / Paradox', thaiLabel: 'ท่องกาลเวลา/พาราด็อกซ์', summary: 'แก้ไขเส้นเวลา รับมือผลพวงที่บิดเบี้ยวของมิติเวลา', keywords: ['เวลา', 'time travel', 'paradox'] },
  { id: 'VRMMO / LitRPG', category: 'scifi', label: 'VRMMO / LitRPG', thaiLabel: 'โลกเกมเสมือนจริง/ติดในเกม', summary: 'ระบบเกม เลเวล ไอเทมระดับตำนาน และกิลด์แข่งขัน', keywords: ['เกม', 'vrmmo', 'litrpg', 'ติดเกม'] },
  { id: 'Steampunk / Arcane Tech', category: 'scifi', label: 'Steampunk / Arcane Tech', thaiLabel: 'จักรกลไอน้ำผสมเวท', summary: 'เรือเหาะ เครื่องจักรเฟือง และพลังงานแร่มานา', keywords: ['ไอน้ำ', 'steampunk', 'จักรกลเวท'] },
  { id: 'AI Uprising / Android', category: 'scifi', label: 'AI Uprising / Android', thaiLabel: 'ปัญญาประดิษฐ์และแอนดรอยด์', summary: 'คำถามแห่งจิตสำนึก สงครามจักรกล และสายสัมพันธ์มนุษย์-AI', keywords: ['ai', 'แอนดรอยด์', 'หุ่นยนต์'] },
  { id: 'Cosmic / Outer-World', category: 'scifi', label: 'Cosmic / Outer-World', thaiLabel: 'นอกจักรวาล/พหุมิติ', summary: 'กฎเกณฑ์นอกขอบโลก ทวยเทพต่างมิติ และรอยแยกพหุจักรวาล', keywords: ['นอกจักรวาล', 'พหุมิติ', 'multiverse', 'outer'] },
  { id: 'Cosmic Evolution', category: 'scifi', label: 'Cosmic Evolution', thaiLabel: 'วิวัฒนาการระดับดวงดาว', summary: 'การเลื่อนระดับเผ่าพันธุ์และจิตสำนึกสู่มิติระดับสูง', keywords: ['วิวัฒนาการ', 'evolution', 'ดาราจักร'] },

  // Romance, Harem & Drama (10)
  { id: 'Harem / Multi-Heroine', category: 'romance', label: 'Harem / Multi-Heroine', thaiLabel: 'ฮาเร็มหลายบุคลิก', summary: 'สะสมสายสัมพันธ์กับนางเอกหลายคนที่มีนิสัยและปมชีวิตต่างกัน', keywords: ['ฮาเร็ม', 'harem', 'นางเอก', 'หลายบุคลิก'] },
  { id: 'Romance / Sensual (18+)', category: 'romance', label: 'Romance / Sensual (18+)', thaiLabel: 'โรแมนติกผู้ใหญ่เร่าร้อน', summary: 'ความปรารถนา แรงดึงดูดทางกาย และความสัมพันธ์ลึกซึ้ง 18+', keywords: ['18+', 'ล่อแหลม', 'sensual', 'ผู้ใหญ่'] },
  { id: 'Political Intrigue', category: 'romance', label: 'Political Intrigue', thaiLabel: 'ชิงบัลลังก์และเกมการเมือง', summary: 'การหักเหลี่ยมสภา ขุนนาง พันธมิตรลับ และการล้มล้างอำนาจ', keywords: ['การเมือง', 'บัลลังก์', 'ขุนนาง', 'intrigue'] },
  { id: 'Royal Court Drama', category: 'romance', label: 'Royal Court Drama', thaiLabel: 'ดราม่าราชสำนัก/ตระกูลใหญ่', summary: 'จารีตชนชั้นสูง งานเลี้ยงเต้นรำ และเกมช่วงชิงความโปรดปราน', keywords: ['ราชสำนัก', 'เจ้าหญิง', 'ดยุก', 'rofan'] },
  { id: 'Forbidden Love', category: 'romance', label: 'Forbidden Love', thaiLabel: 'รักต้องห้ามต่างฝ่าย', summary: 'ความรักระหว่างศัตรู ต่างชนชั้น หรือต้องปิดบังจากสังคม', keywords: ['รักต้องห้าม', 'forbidden', 'ศัตรู'] },
  { id: 'Master & Servant', category: 'romance', label: 'Master & Servant', thaiLabel: 'นาย-บ่าว/อัศวินองครักษ์', summary: 'ความภักดีที่แปรเปลี่ยนเป็นความหวั่นไหวและพันธะใจ', keywords: ['องครักษ์', 'นายบ่าว', 'servant', 'เมด'] },
  { id: 'Monster Girl / Demi-Human', category: 'romance', label: 'Monster Girl / Demi-Human', thaiLabel: 'รักต่างเผ่าพันธุ์/หูสัตว์', summary: 'เอลฟ์ มังกร ปีศาจ หรือครึ่งสัตว์ที่ข้ามกำแพงเผ่าพันธุ์', keywords: ['ต่างเผ่า', 'หูสัตว์', 'เอลฟ์', 'ปีศาจ'] },
  { id: 'Arranged Marriage', category: 'romance', label: 'Arranged Marriage', thaiLabel: 'วิวาห์การเมือง/สัญญาแต่งงาน', summary: 'เริ่มต้นจากผลประโยชน์และสัญญา ก่อนพัฒนาเป็นความผูกพันจริง', keywords: ['แต่งงาน', 'คู่หมั้น', 'วิวาห์'] },
  { id: 'School Romance', category: 'romance', label: 'School Romance', thaiLabel: 'รักวัยรุ่น/ชมรม/สภานักเรียน', summary: 'ชีวิตในรั้วโรงเรียน การแข่งขันชมรม และรักลับๆ ใต้หลังคา', keywords: ['โรงเรียน', 'นักเรียน', 'school'] },
  { id: 'Idol / Showbiz Drama', category: 'romance', label: 'Idol / Showbiz Drama', thaiLabel: 'วงการบันเทิง/ไอดอล/มายา', summary: 'เบื้องหลังแสงสี ชื่อเสียง แฟนคลับ และการช่วงชิงพื้นที่สื่อ', keywords: ['ไอดอล', 'ดารา', 'idol', 'บันเทิง'] },

  // Mystery, Occult & Life (10)
  { id: 'Mystery / Psychological', category: 'mystery', label: 'Mystery / Psychological', thaiLabel: 'สืบสวนจิตวิทยาหักเหลี่ยม', summary: 'อ่านใจ จับโกหก แผนซ้อนแผน และความจริงที่พลิกผัน', keywords: ['จิตวิทยา', 'สืบสวน', 'mystery', 'psychological'] },
  { id: 'Detective & Noir', category: 'mystery', label: 'Detective & Noir', thaiLabel: 'นักสืบคดีปริศนาสายมืด', summary: 'คดีฆาตกรรม องค์กรลับ และตรอกซอยที่ฝนตกตลอดคืน', keywords: ['นักสืบ', 'detective', 'noir', 'คดี'] },
  { id: 'Death Game / Trial', category: 'mystery', label: 'Death Game / Trial', thaiLabel: 'เกมมรณะเดิมพันชีวิต', summary: 'กติกาอำมหิต จับคนทรยศ และเอาชีวิตรอดผ่านไหวพริบ', keywords: ['เกมมรณะ', 'death game', 'จับโกหก'] },
  { id: 'Myth & Folklore', category: 'mystery', label: 'Myth & Folklore', thaiLabel: 'ตำนานเทพปกรณัม/โยไค', summary: 'ศาลเจ้า วิญญาณพื้นบ้าน ตำนานโบราณ และคำสาบานศักดิ์สิทธิ์', keywords: ['ตำนาน', 'ศาลเจ้า', 'โยไค', 'เทพ'] },
  { id: 'Alchemy & Crafting', category: 'mystery', label: 'Alchemy & Crafting', thaiLabel: 'ปรุงยา/ตีอาวุธระดับตำนาน', summary: 'เสาะหาวัตถุดิบหายาก หลอมศาสตราและโอสถที่ไม่เคยมีมาก่อน', keywords: ['ปรุงยา', 'ตีดาบ', 'crafting', 'alchemy'] },
  { id: 'Guild & Merchant Life', category: 'mystery', label: 'Guild & Merchant Life', thaiLabel: 'ชีวิตพ่อค้าและนักผจญภัย', summary: 'เก็งกำไร ขยายกองคาราวาน ทำสัญญา และสร้างเครือข่ายกิลด์', keywords: ['พ่อค้า', 'กิลด์', 'merchant', 'ค้าขาย'] },
  { id: 'Medical / Healer Fantasy', category: 'mystery', label: 'Medical / Healer Fantasy', thaiLabel: 'หมอเทวดา/นักปรุงยาผู้รักษา', summary: 'รักษาโรคประหลาด พิษต้องห้าม และช่วยชีวิตผู้คนท่ามกลางวิกฤต', keywords: ['หมอ', 'รักษา', 'healer', 'แพทย์'] },
  { id: 'Music & Bard World', category: 'mystery', label: 'Music & Bard World', thaiLabel: 'โลกแห่งดนตรีและบทเพลง', summary: 'ใช้ท่วงทำนอง ปลุกใจ ควบคุมอารมณ์ และขับขานตำนาน', keywords: ['ดนตรี', 'เพลง', 'bard'] },
  { id: 'Slice of Life', category: 'mystery', label: 'Slice of Life', thaiLabel: 'ชีวิตประจำวันอบอุ่นหัวใจ', summary: 'เรื่องราวเรื่อยเปื่อย มีเสน่ห์ บทสนทนาเป็นธรรมชาติ และมิตรภาพ', keywords: ['ชีวิตประจำวัน', 'slice of life', 'อบอุ่น'] },
  { id: 'Dreamscape / Surreal', category: 'mystery', label: 'Dreamscape / Surreal', thaiLabel: 'โลกความฝันเหนือตรรกะ', summary: 'มิติที่สถานที่เปลี่ยนรูปร่างตามจิตใต้สำนึกและความทรงจำ', keywords: ['ความฝัน', 'dream', 'เหนือจริง'] },
];

export const POWER_CATEGORIES: PowerCategoryMeta[] = [
  { id: 'arcana', label: 'เวทมนตร์ & อักขระ', shortLabel: 'Arcana' },
  { id: 'murim', label: 'ลมปราณ & ศาสตร์เซียน', shortLabel: 'Murim / Qi' },
  { id: 'anime', label: 'พลังอนิเมะเฉพาะตัว', shortLabel: 'Anime Powers' },
  { id: 'system', label: 'ระบบ & กฎเหนือจริง', shortLabel: 'THE SYSTEM' },
  { id: 'occult', label: 'ศาสตร์มืด & พันธสัญญา', shortLabel: 'Dark / Occult' },
  { id: 'scifi', label: 'ไซไฟ คอสมิก & ไร้พลัง', shortLabel: 'Tech / Realism' },
];

export const POWER_ENCYCLOPEDIA: PowerTagEntry[] = [
  // Arcana & Magic (10)
  {
    id: 'เวทมนตร์ & อักขระโบราณ',
    category: 'arcana',
    label: 'High Magic & Runes (วงแหวนเวทและอักขระโบราณ)',
    shortLabel: 'วงแหวนเวท & อักขระ',
    description: 'ร่ายคาถาหลายวงแหวน วางโครงสร้างรูนโบราณ และแปรผันมานาตามสมการเวท',
    primaryStat: 'int',
    secondaryStat: 'cha',
    starterSkillName: 'จารึกวงแหวนมานา',
    starterSkillMp: 12,
    starterSkillDesc: 'ถักทออักขระเวทกลางอากาศเพื่อยิงลำแสงมานาหรือเสริมเกราะป้องกัน',
    roleTitleHint: 'จอมเวทอักขระ',
    keywords: ['เวทมนตร์', 'อักขระ', 'magic', 'rune', 'มานา'],
  },
  {
    id: 'Elemental Mastery (ควบคุมธาตุบริสุทธิ์)',
    category: 'arcana',
    label: 'Elemental Mastery (ศาสตร์ควบคุมธาตุบริสุทธิ์)',
    shortLabel: 'ศาสตร์ธาตุบริสุทธิ์',
    description: 'บัญชาไฟ น้ำ ลม ดิน สายฟ้า และน้ำแข็งอย่างอิสระ',
    primaryStat: 'int',
    secondaryStat: 'agi',
    starterSkillName: 'ปะทุศาสตราธาตุ',
    starterSkillMp: 14,
    starterSkillDesc: 'เรียกพลังธาตุเข้าจู่โจมหรือแปรสภาพพื้นที่รอบตัวชั่วขณะ',
    roleTitleHint: 'ผู้ใช้ธาตุ',
    keywords: ['ธาตุ', 'ไฟ', 'สายฟ้า', 'น้ำแข็ง', 'elemental'],
  },
  {
    id: 'Spatial & Dimension Magic (เวทมิติและวาร์ป)',
    category: 'arcana',
    label: 'Spatial & Dimension Magic (เวทมิติและพับห้วงอวกาศ)',
    shortLabel: 'เวทมิติ & วาร์ป',
    description: 'เทเลพอร์ต เก็บของในมิติส่วนตัว และตัดเฉือนด้วยรอยแยกอวกาศ',
    primaryStat: 'int',
    secondaryStat: 'agi',
    starterSkillName: 'ก้าวข้ามรอยแยกมิติ',
    starterSkillMp: 15,
    starterSkillDesc: 'บิดเบือนระยะทางเพื่อหลบหลีกฉับพลันหรือสกัดกั้นการโจมตี',
    roleTitleHint: 'จอมเวทมิติ',
    keywords: ['มิติ', 'วาร์ป', 'spatial', 'teleport'],
  },
  {
    id: 'Chronomancy (เวทกาลเวลา)',
    category: 'arcana',
    label: 'Chronomancy (เวทกาลเวลาและย้อนจังหวะ)',
    shortLabel: 'เวทกาลเวลา',
    description: 'เร่ง ชะลอ หยุดเสี้ยววินาที หรือย้อนสภาพบาดแผลในกรอบเวลาจำกัด',
    primaryStat: 'int',
    secondaryStat: 'lck',
    starterSkillName: 'หน่วงเข็มนาฬิกา',
    starterSkillMp: 18,
    starterSkillDesc: 'ชะลอการรับรู้ของศัตรูในเสี้ยววินาทีเพื่อชิงจังหวะลงมือ',
    roleTitleHint: 'ผู้คุมกาลเวลา',
    keywords: ['เวลา', 'กาลเวลา', 'chrono', 'time'],
  },
  {
    id: 'Summoning & Pact Spirits (อัญเชิญภูต)',
    category: 'arcana',
    label: 'Summoning & Pact Spirits (อัญเชิญภูตและอสูรพันธะ)',
    shortLabel: 'อัญเชิญภูต/อสูร',
    description: 'ทำสัญญากับภูตธาตุ สัตว์อัญเชิญ หรือผู้พิทักษ์ต่างมิติ',
    primaryStat: 'cha',
    secondaryStat: 'int',
    starterSkillName: 'พันธะเรียกขานวิญญาณ',
    starterSkillMp: 14,
    starterSkillDesc: 'อัญเชิญภูตรับใช้หรือยืมพลังเฉพาะตัวมาช่วยในฉาก',
    roleTitleHint: 'ผู้อัญเชิญ',
    keywords: ['อัญเชิญ', 'ภูต', 'summon', 'spirit'],
  },
  {
    id: 'Illusion & Mind Weaving (เวทมายาและจิต)',
    category: 'arcana',
    label: 'Illusion & Mind Weaving (เวทมายาและชักใยจิต)',
    shortLabel: 'เวทมายา & จิต',
    description: 'สร้างภาพลวงตา อ่านเจตนา และบิดเบือนประสาทสัมผัส',
    primaryStat: 'int',
    secondaryStat: 'cha',
    starterSkillName: 'ม่านหมอกลวงตา',
    starterSkillMp: 10,
    starterSkillDesc: 'พรางตัวตนหรือสร้างภาพซ้อนเพื่อหลอกล่อคู่ต่อสู้',
    roleTitleHint: 'นักมายาจิต',
    keywords: ['มายา', 'ภาพลวงตา', 'illusion', 'mind'],
  },
  {
    id: 'Holy Light & Miracles (เวทศักดิ์สิทธิ์)',
    category: 'arcana',
    label: 'Holy Light & Miracles (เวทศักดิ์สิทธิ์และปาฏิหาริย์)',
    shortLabel: 'เวทศักดิ์สิทธิ์',
    description: 'รักษาบาดแผล ชำระล้างคำสาป และกางม่านพลังแห่งแสง',
    primaryStat: 'cha',
    secondaryStat: 'int',
    starterSkillName: 'แสงชำระและเยียวยา',
    starterSkillMp: 12,
    starterSkillDesc: 'ฟื้นฟูบาดแผลเบื้องต้นและขับไล่พลังมลทินในพื้นที่',
    roleTitleHint: 'นักบุญแห่งแสง',
    keywords: ['ศักดิ์สิทธิ์', 'รักษา', 'holy', 'light'],
  },
  {
    id: 'Astral & Starlight Magic (เวทดาราจักร)',
    category: 'arcana',
    label: 'Astral & Starlight Magic (เวทดาราจักรและดวงดาว)',
    shortLabel: 'เวทดาราจักร',
    description: 'ดึงพลังจากกลุ่มดาว ฝนดาวตก และการทำนายชะตาจากฟากฟ้า',
    primaryStat: 'int',
    secondaryStat: 'lck',
    starterSkillName: 'ประกายดาราพยากรณ์',
    starterSkillMp: 14,
    starterSkillDesc: 'เรียกแสงดาวนำทางเพื่อตรวจจับอันตรายและโจมตีจากมุมสูง',
    roleTitleHint: 'โหราดารา',
    keywords: ['ดาว', 'ดารา', 'astral', 'star'],
  },
  {
    id: 'True Name / Word Magic (วจนะสิทธิ์)',
    category: 'arcana',
    label: 'True Name / Word Magic (วจนะสิทธิ์ประกาศิต)',
    shortLabel: 'วจนะสิทธิ์',
    description: 'ทุกถ้อยคำที่เปล่งพร้อมมานาจะบังคับให้ปรากฏการณ์เกิดขึ้นจริง',
    primaryStat: 'cha',
    secondaryStat: 'int',
    starterSkillName: 'ถ้อยคำประกาศิต',
    starterSkillMp: 15,
    starterSkillDesc: 'เอ่ยคำสั่งสั้นๆ เพื่อสะกดการเคลื่อนไหวหรือเสริมแรงกระแทก',
    roleTitleHint: 'ผู้ถือครองวจนะ',
    keywords: ['วจนะ', 'คำสั่ง', 'word', 'true name'],
  },
  {
    id: 'Music & Soul Resonance (เวทมนตราบทเพลง)',
    category: 'arcana',
    label: 'Music & Soul Resonance (มนตราบทเพลงและคลื่นเสียง)',
    shortLabel: 'มนตราบทเพลง',
    description: 'เปลี่ยนทำนองดนตรีเป็นบัฟ ปลุกขวัญ ลบล้างมนตรา หรือโจมตีจิตใจ',
    primaryStat: 'cha',
    secondaryStat: 'agi',
    starterSkillName: 'ท่วงทำนองสะท้านวิญญาณ',
    starterSkillMp: 11,
    starterSkillDesc: 'ส่งคลื่นเสียงปลุกขวัญพันธมิตรหรือรบกวนสมาธิศัตรู',
    roleTitleHint: 'กวีมนตรา',
    keywords: ['เพลง', 'ดนตรี', 'เสียง', 'bard'],
  },

  // Murim, Qi & Cultivation (9)
  {
    id: 'ลมปราณ / ศาสตร์เซียน / มูริม',
    category: 'murim',
    label: 'Internal Qi / Dantian (ลมปราณตันเถียนและวรยุทธ์มูริม)',
    shortLabel: 'ลมปราณตันเถียน',
    description: 'โคจรปราณจากตันเถียน เสริมพลังหมัดเท้า วิชาก้าวพริบตา และต้านทานภายใน',
    primaryStat: 'str',
    secondaryStat: 'agi',
    starterSkillName: 'โคจรปราณเก้าชีพจร',
    starterSkillMp: 10,
    starterSkillDesc: 'เร่งลมปราณเข้าสู่กล้ามเนื้อเพื่อเพิ่มพลังปะทะและความคล่องตัวฉับพลัน',
    roleTitleHint: 'จอมยุทธ์ลมปราณ',
    keywords: ['ลมปราณ', 'มูริม', 'ตันเถียน', 'qi', 'murim'],
  },
  {
    id: 'Sword Intent & Aura (เจตจำนงแห่งดาบ)',
    category: 'murim',
    label: 'Sword Intent & Aura (ปราณกระบี่และเจตจำนงแห่งดาบ)',
    shortLabel: 'ปราณกระบี่/ดาบ',
    description: 'ควบแน่นปราณเป็นคมดาบไร้รูป ตัดผ่านโลหะและกดดันด้วยจิตสังหาร',
    primaryStat: 'str',
    secondaryStat: 'agi',
    starterSkillName: 'ประกายปราณสะบั้นฟ้า',
    starterSkillMp: 13,
    starterSkillDesc: 'ปลดปล่อยคลื่นปราณคมกริบออกจากคมอาวุธหรือฝ่ามือ',
    roleTitleHint: 'กระบี่ไร้เงา',
    keywords: ['ดาบ', 'กระบี่', 'sword', 'aura'],
  },
  {
    id: 'Xianxia Dao & Nascent Soul (บำเพ็ญเต๋าเซียน)',
    category: 'murim',
    label: 'Xianxia Dao & Nascent Soul (บำเพ็ญเต๋าและแก่นวิญญาณเซียน)',
    shortLabel: 'ศาสตร์เซียน/เต๋า',
    description: 'หลอมแก่นทองคำ ก่อทารกวิญญาณ เหินกระบี่ และหยั่งรู้กฎแห่งเต๋า',
    primaryStat: 'int',
    secondaryStat: 'str',
    starterSkillName: 'จิตสัมผัสแห่งเต๋า',
    starterSkillMp: 14,
    starterSkillDesc: 'แผ่ปราณวิญญาณรับรู้รอบทิศและควบคุมวัตถุธาตุด้วยจิต',
    roleTitleHint: 'ผู้บำเพ็ญเต๋า',
    keywords: ['เซียน', 'เต๋า', 'xianxia', 'dao'],
  },
  {
    id: 'Body Tempering / Vajra (หลอมกายาเหล็กไหล)',
    category: 'murim',
    label: 'Body Tempering / Vajra (หลอมกายาวัชระไร้เทียมทาน)',
    shortLabel: 'หลอมกายาวัชระ',
    description: 'ชุบร่างด้วยโอสถและแรงกดดันจนกระดูกแข็งแกร่งดุจเหล็กกล้า',
    primaryStat: 'str',
    secondaryStat: 'lck',
    starterSkillName: 'กายาเหล็กวัชระ',
    starterSkillMp: 10,
    starterSkillDesc: 'เกร็งกล้ามเนื้อและปราณรับแรงกระแทกโดยไม่ถอยแม้แต่ก้าวเดียว',
    roleTitleHint: 'นักรบกายาทอง',
    keywords: ['กายา', 'เหล็ก', 'body', 'vajra'],
  },
  {
    id: 'Demonic Qi / Heavenly Demon (ปราณมารฟ้า)',
    category: 'murim',
    label: 'Demonic Qi / Heavenly Demon (ปราณมารสวรรค์และวิชามาร)',
    shortLabel: 'ปราณมารสวรรค์',
    description: 'พลังปราณสีดำแดงอันดุดัน กลืนกินจิตต่อสู้และพลิกเป็นกำลังทำลายล้าง',
    primaryStat: 'str',
    secondaryStat: 'cha',
    starterSkillName: 'คลื่นปราณมารพิโรธ',
    starterSkillMp: 15,
    starterSkillDesc: 'ปลดปล่อยแรงกดดันสายมารข่มขวัญและฟาดฟันอย่างดุดัน',
    roleTitleHint: 'ทายาทมารสวรรค์',
    keywords: ['มาร', 'ปราณมาร', 'demonic', 'heavenly demon'],
  },
  {
    id: 'Array Formations (ค่ายกลเซียน)',
    category: 'murim',
    label: 'Array Formations (ค่ายกลแปดทิศและอาณาเขตยันต์)',
    shortLabel: 'ค่ายกลเซียน',
    description: 'วางกลไกค่ายกลกักขัง สะท้อนการโจมตี หรือรวบรวมปราณฟ้าดิน',
    primaryStat: 'int',
    secondaryStat: 'str',
    starterSkillName: 'ตั้งค่ายกลสี่ทิศ',
    starterSkillMp: 14,
    starterSkillDesc: 'วางธงหรือจุดปราณล้อมพื้นที่เพื่อลดทอนความเร็วศัตรู',
    roleTitleHint: 'ปรมาจารย์ค่ายกล',
    keywords: ['ค่ายกล', 'array', 'formation'],
  },
  {
    id: 'Spiritual Pill Alchemy (หลอมโอสถวิญญาณ)',
    category: 'murim',
    label: 'Spiritual Pill Alchemy (หลอมโอสถวิญญาณและพิษสมุนไพร)',
    shortLabel: 'หลอมโอสถเซียน',
    description: 'สกัดแก่นสมุนไพรด้วยไฟปราณเพื่อฟื้นพลัง ทะลวงคอขวด และถอนพิษ',
    primaryStat: 'int',
    secondaryStat: 'lck',
    starterSkillName: 'เพลิงหลอมโอสถฉุกเฉิน',
    starterSkillMp: 10,
    starterSkillDesc: 'สกัดฤทธิ์ยาหรือฟื้นฟูอาการบาดเจ็บจากพลังภายใน',
    roleTitleHint: 'นักหลอมโอสถ',
    keywords: ['โอสถ', 'ยา', 'alchemy', 'pill'],
  },
  {
    id: 'Talisman Sealing (ยันต์ผนึกวิญญาณ)',
    category: 'murim',
    label: 'Talisman Sealing (ยันต์กระดาษผนึกและสายฟ้าสวรรค์)',
    shortLabel: 'ยันต์ผนึก/อักขระเซียน',
    description: 'วาดยันต์ด้วยพู่กันปราณเพื่อผนึกอสูร เรียกสายฟ้า หรือสร้างเกราะ',
    primaryStat: 'int',
    secondaryStat: 'agi',
    starterSkillName: 'ซัดยันต์อัสนีผนึก',
    starterSkillMp: 12,
    starterSkillDesc: 'ปายันต์ปราณเกิดระเบิดสายฟ้าหรือตรึงร่างเป้าหมายชั่วคราว',
    roleTitleHint: 'นักพรตยันต์',
    keywords: ['ยันต์', 'ผนึก', 'talisman'],
  },
  {
    id: 'Yin-Yang Dual Harmony (หยินหยางประสาน)',
    category: 'murim',
    label: 'Yin-Yang Dual Harmony (สมดุลหยินหยางประสานกาย)',
    shortLabel: 'หยินหยางประสาน',
    description: 'ผสานปราณร้อน-เย็น หรือเสริมพลังร่วมกับคู่บทบาทให้แข็งแกร่งทวีคูณ',
    primaryStat: 'cha',
    secondaryStat: 'str',
    starterSkillName: 'วงล้อหยินหยางสะท้อน',
    starterSkillMp: 12,
    starterSkillDesc: 'หมุนเวียนปราณสองขั้วเพื่อเบี่ยงเบนแรงโจมตีและฟื้นสมดุลร่างกาย',
    roleTitleHint: 'ผู้กุมสมดุลหยินหยาง',
    keywords: ['หยินหยาง', 'yin yang', 'ประสาน'],
  },

  // Anime Signature Powers (9)
  {
    id: 'พลังอนิเมะเฉพาะตัว (เนตร/คำสาป/เขตแดน)',
    category: 'anime',
    label: 'Bloodline & Dojutsu (เนตรพิเศษและสายเลือดต้องห้าม)',
    shortLabel: 'เนตรพิเศษ/สายเลือด',
    description: 'เนตรที่มองเห็นการไหลของพลัง อ่านล่วงหน้า สร้างเพลิงนิรันดร์ หรือสะกดจิต',
    primaryStat: 'int',
    secondaryStat: 'agi',
    starterSkillName: 'เปิดเนตรอ่านวิถี',
    starterSkillMp: 11,
    starterSkillDesc: 'ปลุกเนตรประจำสายเลือดเพื่อจับจุดอ่อนและการเคลื่อนไหวล่วงหน้า',
    roleTitleHint: 'ผู้ถือครองเนตร',
    keywords: ['เนตร', 'สายเลือด', 'dojutsu', 'bloodline'],
  },
  {
    id: 'Domain Expansion & Cursed Energy (อาณาเขต/ไสยเวท)',
    category: 'anime',
    label: 'Domain Expansion & Cursed Energy (ไสยเวทคำสาปและกางอาณาเขต)',
    shortLabel: 'ไสยเวท & อาณาเขต',
    description: 'แปรเปลี่ยนอารมณ์ด้านลบเป็นพลังงานไสยเวท กางอาณาเขตที่การโจมตีไม่มีพลาด',
    primaryStat: 'int',
    secondaryStat: 'str',
    starterSkillName: 'กางเขตแดนจำลอง',
    starterSkillMp: 16,
    starterSkillDesc: 'แผ่อาณาเขตพลังงานเข้มข้นกดดันศัตรูและเพิ่มความแม่นยำสูงสุด',
    roleTitleHint: 'ผู้ใช้ไสยเวทอาณาเขต',
    keywords: ['อาณาเขต', 'ไสยเวท', 'domain', 'jujutsu'],
  },
  {
    id: 'Stand / Spirit Avatar (สแตนด์/อวาตาร์จิต)',
    category: 'anime',
    label: 'Stand / Spirit Avatar (อวาตาร์จิตวิญญาณข้างกาย)',
    shortLabel: 'สแตนด์/อวาตาร์จิต',
    description: 'เรียกผู้พิทักษ์ที่เกิดจากจิตวิญญาณออกมาต่อสู้พร้อมความสามารถเฉพาะตัว',
    primaryStat: 'agi',
    secondaryStat: 'str',
    starterSkillName: 'สำแดงร่างอวาตาร์จิต',
    starterSkillMp: 13,
    starterSkillDesc: 'เรียกร่างจิตวิญญาณจู่โจมประสานหรือรับการโจมตีแทนในพริบตา',
    roleTitleHint: 'ผู้ใช้อวาตาร์จิต',
    keywords: ['stand', 'สแตนด์', 'persona', 'อวาตาร์'],
  },
  {
    id: 'Devil Fruit / Paramecia Concept (พลังแปรสภาพ)',
    category: 'anime',
    label: 'Devil Fruit / Paramecia (พลังเปลี่ยนสสารและคุณสมบัติกาย)',
    shortLabel: 'พลังแปรสภาพ/ผลไม้',
    description: 'เปลี่ยนร่างกายเป็นธาตุ สร้างสสารประหลาด หรือบิดเบือนกฎฟิสิกส์เฉพาะตัว',
    primaryStat: 'str',
    secondaryStat: 'lck',
    starterSkillName: 'ปลดปล่อยคุณสมบัติพิเศษ',
    starterSkillMp: 12,
    starterSkillDesc: 'แปรสภาพร่างกายหรือสภาพแวดล้อมตามพลังเหนือธรรมชาติประจำตัว',
    roleTitleHint: 'ผู้มีพลังพิเศษแปรสภาพ',
    keywords: ['ผลปีศาจ', 'devil fruit', 'แปรสภาพ'],
  },
  {
    id: 'Grimoire / Unique Skill Awakening (คัมภีร์เวทเฉพาะตัว)',
    category: 'anime',
    label: 'Grimoire / Unique Awakening (คัมภีร์วิญญาณและยูนีกสกิล)',
    shortLabel: 'คัมภีร์วิญญาณ/ยูนีก',
    description: 'หนังสือเวทที่วิวัฒน์หน้ากระดาษใหม่ตามแรงปรารถนาและวิกฤตชีวิต',
    primaryStat: 'int',
    secondaryStat: 'cha',
    starterSkillName: 'เปิดหน้าคัมภีร์ต้องห้าม',
    starterSkillMp: 14,
    starterSkillDesc: 'อัญเชิญเวทเฉพาะตัวจากคัมภีร์วิญญาณประจำกาย',
    roleTitleHint: 'ผู้ถือคัมภีร์',
    keywords: ['คัมภีร์', 'grimoire', 'ยูนีกสกิล'],
  },
  {
    id: 'Elemental Breathing Forms (ปราณและกระบวนท่าธาตุ)',
    category: 'anime',
    label: 'Elemental Breathing Forms (เทคนิคลมหายใจและกระบวนท่าธาตุ)',
    shortLabel: 'ปราณกระบวนท่า',
    description: 'ควบคุมจังหวะหัวใจและลมหายใจเพื่อรีดศักยภาพมนุษย์ถึงขีดสุดด้วยกระบวนท่า',
    primaryStat: 'agi',
    secondaryStat: 'str',
    starterSkillName: 'กระบวนท่าที่หนึ่ง: วายุสะบั้น',
    starterSkillMp: 11,
    starterSkillDesc: 'รวบรวมลมหายใจเต็มปอดแล้วฟาดฟันในพริบตาเดียว',
    roleTitleHint: 'นักดาบแห่งปราณ',
    keywords: ['ปราณ', 'กระบวนท่า', 'breathing', 'ดาบพิฆาต'],
  },
  {
    id: 'Noble Phantasm / Relic Soul (ศาสตราวุธวิญญาณ)',
    category: 'anime',
    label: 'Noble Phantasm / Relic Soul (ศาสตราวุธในตำนานและคลังอาวุธ)',
    shortLabel: 'ศาสตราวุธตำนาน',
    description: 'เรียกอาวุธวีรชนหรือปลดปล่อยชื่อจริงของศาตราเพื่อปลดล็อกท่าไม้ตาย',
    primaryStat: 'str',
    secondaryStat: 'cha',
    starterSkillName: 'ปลดผนึกศาสตราวุธ',
    starterSkillMp: 16,
    starterSkillDesc: 'ขานชื่ออาวุธประจำกายเพื่อปลดปล่อยคลื่นพลังระดับตำนาน',
    roleTitleHint: 'ผู้ถือครองศาตรา',
    keywords: ['อาวุธตำนาน', 'noble phantasm', 'วีรชน'],
  },
  {
    id: 'Sin / Authority Blessings (พรบาปและอำนาจบัญชา)',
    category: 'anime',
    label: 'Sin / Authority Blessings (อำนาจแห่งบาปและพรอัศจรรย์)',
    shortLabel: 'อำนาจแห่งบาป/พร',
    description: 'ถือครองกฎเกณฑ์ระดับสูงอย่างความเย่อหยิ่ง โทสะ หรืออำนาจบิดเบือนผลลัพธ์',
    primaryStat: 'cha',
    secondaryStat: 'lck',
    starterSkillName: 'บัญชาอำนาจเฉพาะตัว',
    starterSkillMp: 15,
    starterSkillDesc: 'กดดันคู่ต่อสู้ด้วยสิทธิ์อำนาจเหนือธรรมชาติแลกกับภาระจิตใจ',
    roleTitleHint: 'ผู้ครองอำนาจ',
    keywords: ['บาป', 'พร', 'authority', 'sin'],
  },
  {
    id: 'Nen & Restriction Vows (เน็นและเงื่อนไขแลกเปลี่ยน)',
    category: 'anime',
    label: 'Nen & Restriction Vows (ออร่าเน็นและสัตย์สาบานแลกเปลี่ยน)',
    shortLabel: 'ออร่า & สัตย์แลกเปลี่ยน',
    description: 'กำหนดเงื่อนไขและข้อจำกัดให้พลังตัวเองยิ่งรุนแรงเป็นทวีคูณ',
    primaryStat: 'int',
    secondaryStat: 'agi',
    starterSkillName: 'ตั้งสัตย์สาบานจำกัดพลัง',
    starterSkillMp: 12,
    starterSkillDesc: 'ประกาศเงื่อนไขแลกเปลี่ยนเพื่อเร่งความรุนแรงของทักษะให้ทวีคูณ',
    roleTitleHint: 'ผู้ใช้เน็นยุทธศาสตร์',
    keywords: ['เน็น', 'nen', 'สัตย์สาบาน', 'เงื่อนไข'],
  },

  // System, LitRPG & Conceptual (7)
  {
    id: 'THE SYSTEM & อัปเลเวล',
    category: 'system',
    label: 'THE SYSTEM / Status Window (หน้าต่างสเตตัสและอัปเลเวล)',
    shortLabel: 'THE SYSTEM / อัปเลเวล',
    description: 'ได้รับหน้าต่างระบบ ภารกิจลับ แต้มสเตตัส และการประเมินเป้าหมาย',
    primaryStat: 'lck',
    secondaryStat: 'int',
    starterSkillName: 'สแกนสถานะระบบ',
    starterSkillMp: 6,
    starterSkillDesc: 'เปิดหน้าต่างวิเคราะห์จุดอ่อน เลเวล และแรงจูงใจของเป้าหมาย',
    roleTitleHint: 'ผู้เล่นแห่งระบบ',
    keywords: ['system', 'ระบบ', 'เลเวล', 'สเตตัส'],
  },
  {
    id: 'Skill Copy & Plunder (ชิงสกิล/กลืนกิน)',
    category: 'system',
    label: 'Skill Copy & Plunder (คัดลอกและช่วงชิงสกิล)',
    shortLabel: 'ชิง/คัดลอกสกิล',
    description: 'เรียนรู้หรือช่วงชิงความสามารถของศัตรูที่ปราบหรือสัมผัสได้',
    primaryStat: 'lck',
    secondaryStat: 'agi',
    starterSkillName: 'จำลองและชิงทักษะ',
    starterSkillMp: 14,
    starterSkillDesc: 'วิเคราะห์และลอกเลียนกระบวนท่าหรือสกิลที่ได้เห็นในฉาก',
    roleTitleHint: 'ผู้ช่วงชิงพลัง',
    keywords: ['ชิงสกิล', 'คัดลอก', 'กลืนกิน', 'plunder'],
  },
  {
    id: 'Infinite Inventory & Gacha (สุ่มกาชา/คลังมิติ)',
    category: 'system',
    label: 'Infinite Inventory & Gacha (สุ่มกาชาและคลังมิติไร้ขีดจำกัด)',
    shortLabel: 'กาชา & คลังมิติ',
    description: 'เสี่ยงดวงสุ่มไอเทม อาร์ติแฟกต์ หรือบัฟระดับตำนานจากร้านค้าระบบ',
    primaryStat: 'lck',
    secondaryStat: 'cha',
    starterSkillName: 'หมุนวงล้อกาชาชะตา',
    starterSkillMp: 12,
    starterSkillDesc: 'เรียกอาวุธหรือผลเอฟเฟกต์แบบสุ่มที่แปรผันตามค่าโชค',
    roleTitleHint: 'นักสุ่มแห่งชะตา',
    keywords: ['กาชา', 'สุ่ม', 'gacha', 'inventory'],
  },
  {
    id: 'Class & Job Evolution (เปลี่ยนอาชีพข้ามขั้น)',
    category: 'system',
    label: 'Class & Job Evolution (ระบบเปลี่ยนอาชีพและวิวัฒนาการคลาส)',
    shortLabel: 'เปลี่ยนอาชีพข้ามขั้น',
    description: 'ปลดล็อกอาชีพลับและผสานคลาสคู่เพื่อรับสกิลประจำตำแหน่ง',
    primaryStat: 'str',
    secondaryStat: 'int',
    starterSkillName: 'เร่งศักยภาพคลาส',
    starterSkillMp: 10,
    starterSkillDesc: 'ดึงโบนัสประจำสายอาชีพมาเสริมความชำนาญทุกการกระทำ',
    roleTitleHint: 'ผู้ข้ามขั้นอาชีพ',
    keywords: ['อาชีพ', 'คลาส', 'class', 'job'],
  },
  {
    id: 'Divine Favor & Faith Points (พรทวยเทพ)',
    category: 'system',
    label: 'Divine Favor & Faith (ระบบแต้มศรัทธาและพรแห่งทวยเทพ)',
    shortLabel: 'พรเทพ & แต้มศรัทธา',
    description: 'ยิ่งมีผู้เคารพศรัทธาหรือยำเกรงมากเท่าไหร่ พลังยิ่งทวีคูณ',
    primaryStat: 'cha',
    secondaryStat: 'lck',
    starterSkillName: 'เรียกพรแห่งความศรัทธา',
    starterSkillMp: 12,
    starterSkillDesc: 'แปลงความเชื่อมั่นของคนรอบข้างเป็นรัศมีคุ้มครองและพลังโจมตี',
    roleTitleHint: 'ผู้รับพรทวยเทพ',
    keywords: ['พรเทพ', 'ศรัทธา', 'divine', 'faith'],
  },
  {
    id: 'Concept Erasure / Reality Edit (เขียนกฎความจริง)',
    category: 'system',
    label: 'Concept Erasure / Reality Edit (แก้ไขหรือลบล้างกฎความจริง)',
    shortLabel: 'แก้ไขกฎความจริง',
    description: 'พลังระดับมโนทัศน์ที่สามารถลบล้างคุณสมบัติหรือเขียนเงื่อนไขใหม่',
    primaryStat: 'int',
    secondaryStat: 'lck',
    starterSkillName: 'แทรกแซงกฎเฉพาะหน้า',
    starterSkillMp: 18,
    starterSkillDesc: 'ลบล้างแรงเสียดทาน ความมืด หรือคำสาประดับต้นในระยะใกล้',
    roleTitleHint: 'ผู้เขียนกฎมิติ',
    keywords: ['กฎความจริง', 'concept', 'reality', 'ลบ'],
  },
  {
    id: 'Karma & Probability Control (บงการกรรม/โชค)',
    category: 'system',
    label: 'Karma & Probability Control (ชั่งตวงกรรมและบงการความน่าจะเป็น)',
    shortLabel: 'บงการกรรม & โชค',
    description: 'พลิกโอกาส 1% ให้เป็น 100% หรือสะท้อนบาปกรรมของผู้กระทำผิด',
    primaryStat: 'lck',
    secondaryStat: 'cha',
    starterSkillName: 'พลิกตราชั่งความน่าจะเป็น',
    starterSkillMp: 13,
    starterSkillDesc: 'เอียงผลลัพธ์เหตุการณ์คับขันให้เข้าข้างตัวเอกอย่างน่าอัศจรรย์',
    roleTitleHint: 'ผู้คุมตราชั่งกรรม',
    keywords: ['กรรม', 'โชค', 'karma', 'probability'],
  },

  // Dark, Occult & Bio-Alchemy (9)
  {
    id: 'เนโครแมนซี & พันธสัญญาวิญญาณ',
    category: 'occult',
    label: 'Necromancy & Undead Legion (เนโครแมนซีและกองทัพวิญญาณ)',
    shortLabel: 'เนโครแมนซี & วิญญาณ',
    description: 'อัญเชิญวิญญาณ ปลุกชีพอัศวินเงา และสนทนากับผู้วายชนม์',
    primaryStat: 'int',
    secondaryStat: 'cha',
    starterSkillName: 'เรียกขานเงาผู้วายชนม์',
    starterSkillMp: 14,
    starterSkillDesc: 'ปลุกวิญญาณรับใช้หรืออ่านความทรงจำสุดท้ายจากความมืด',
    roleTitleHint: 'เนโครแมนเซอร์',
    keywords: ['เนโครแมนซี', 'วิญญาณ', 'necromancy', 'undead'],
  },
  {
    id: 'Blood Magic & Sacrifice (โลหิตเวท/สังเวย)',
    category: 'occult',
    label: 'Blood Magic & Sacrifice (โลหิตเวทและการสังเวยพลังชีวิต)',
    shortLabel: 'โลหิตเวท',
    description: 'แปรเปลี่ยนเลือดเป็นหอก โซ่ตรวน และมนตราต้องห้ามที่ทรงพลัง',
    primaryStat: 'str',
    secondaryStat: 'cha',
    starterSkillName: 'ศาสตราโลหิตพันธนาการ',
    starterSkillMp: 12,
    starterSkillDesc: 'ควบแน่นโลหิตเป็นอาวุธหรือแส้ตรึงเป้าหมายอย่างฉับพลัน',
    roleTitleHint: 'ผู้ใช้โลหิตเวท',
    keywords: ['เลือด', 'โลหิต', 'blood', 'sacrifice'],
  },
  {
    id: 'Shadow Monarch / Umbrakinesis (จ้าวแห่งเงา)',
    category: 'occult',
    label: 'Shadow Monarch (ศาสตร์ควบคุมเงามืดและแทรกเงา)',
    shortLabel: 'จ้าวแห่งเงา',
    description: 'ดำดิ่งสู่เงา เคลื่อนย้ายระหว่างจุดมืด และควบคุมทหารเงา',
    primaryStat: 'agi',
    secondaryStat: 'int',
    starterSkillName: 'ก้าวย่างแฝงเงา',
    starterSkillMp: 11,
    starterSkillDesc: 'หลอมรวมร่างเข้ากับเงามืดเพื่อซุ่มโจมตีหรือลอบเร้น',
    roleTitleHint: 'นักเดินเงา',
    keywords: ['เงา', 'shadow', 'จักรพรรดิเงา'],
  },
  {
    id: 'Contract & Soul Binding (พันธสัญญาทาส/วิญญาณ)',
    category: 'occult',
    label: 'Contract & Soul Binding (พันธสัญญาผูกวิญญาณและตราประทับ)',
    shortLabel: 'ตราพันธสัญญาวิญญาณ',
    description: 'สลักตราสัญญาบังคับ ความภักดี หรือแลกเปลี่ยนพลังผ่านคำสาบาน',
    primaryStat: 'cha',
    secondaryStat: 'int',
    starterSkillName: 'ประทับตราสัญญา',
    starterSkillMp: 13,
    starterSkillDesc: 'สร้างพันธะเงื่อนไขที่คู่สัญญาไม่อาจฝ่าฝืนได้',
    roleTitleHint: 'ผู้คุมพันธสัญญา',
    keywords: ['สัญญา', 'ทาส', 'soul bind', 'contract'],
  },
  {
    id: 'Bio-Alchemy & Chimera (แปรธาตุชีวภาพ)',
    category: 'occult',
    label: 'Bio-Alchemy & Chimera (แปรธาตุชีวภาพและสร้างคิเมร่า)',
    shortLabel: 'แปรธาตุชีวภาพ',
    description: 'ผสานชิ้นส่วนอสูร ปรุงเซรุ่มกลายพันธุ์ และดัดแปลงร่างกาย',
    primaryStat: 'int',
    secondaryStat: 'str',
    starterSkillName: 'เร่งปฏิกิริยาแปรธาตุ',
    starterSkillMp: 12,
    starterSkillDesc: 'ดัดแปลงโครงสร้างวัตถุหรือสมานเนื้อเยื่อด้วยแปรธาตุ',
    roleTitleHint: 'นักแปรธาตุชีวภาพ',
    keywords: ['แปรธาตุ', 'คิเมร่า', 'alchemy', 'chimera'],
  },
  {
    id: 'Poison & Curse Weaving (พิษร้ายและคำสาป)',
    category: 'occult',
    label: 'Poison & Curse Weaving (ศาสตร์พิษมรณะและทอคำสาป)',
    shortLabel: 'พิษร้าย & คำสาป',
    description: 'สังเคราะห์พิษไร้สี ฝังคำสาปกัดกร่อน และต้านทานสารพิษทุกชนิด',
    primaryStat: 'int',
    secondaryStat: 'lck',
    starterSkillName: 'หมอกคำสาปอ่อนแรง',
    starterSkillMp: 11,
    starterSkillDesc: 'ปล่อยไอพิษและคำสาปลดทอนกำลังของศัตรูอย่างเงียบเชียบ',
    roleTitleHint: 'จ้าวแห่งพิษและคำสาป',
    keywords: ['พิษ', 'คำสาป', 'poison', 'curse'],
  },
  {
    id: 'Vampiric & Parasitic Symbiosis (แวมไพร์/ปรสิต)',
    category: 'occult',
    label: 'Vampiric & Symbiote (แวมไพร์และปรสิตกลืนชีวิต)',
    shortLabel: 'แวมไพร์ / ปรสิต',
    description: 'ฟื้นฟูร่างกายเหนือมนุษย์ ดูดซับพลังชีวิต และแปลงร่างในยามราตรี',
    primaryStat: 'str',
    secondaryStat: 'agi',
    starterSkillName: 'เขี้ยวสูบพลังชีวิต',
    starterSkillMp: 11,
    starterSkillDesc: 'โจมตีพร้อมดึงเรี่ยวแรงบางส่วนมาฟื้นฟูตัวเอง',
    roleTitleHint: 'ผู้ถือครองสายเลือดราตรี',
    keywords: ['แวมไพร์', 'ปรสิต', 'vampire', 'symbiote'],
  },
  {
    id: 'Nightmare & Fear Harvest (จ้าวแห่งฝันร้าย)',
    category: 'occult',
    label: 'Nightmare & Fear Harvest (บิดเบือนฝันร้ายและความหวาดกลัว)',
    shortLabel: 'ศาสตร์ฝันร้าย',
    description: 'เก็บเกี่ยวความกลัวของเป้าหมายเป็นพลัง และรุกล้ำความฝัน',
    primaryStat: 'cha',
    secondaryStat: 'int',
    starterSkillName: 'กระซิบฝันร้าย',
    starterSkillMp: 13,
    starterSkillDesc: 'ปลุกความหวาดหวั่นลึกที่สุดในใจของคู่ต่อสู้ให้ชะงักงัน',
    roleTitleHint: 'ผู้ทอฝันร้าย',
    keywords: ['ฝันร้าย', 'กลัว', 'nightmare', 'fear'],
  },
  {
    id: 'Abyssal Pact (พันธะห้วงลึกอเวจี)',
    category: 'occult',
    label: 'Abyssal Pact (พลังปีศาจและเพลิงอเวจี)',
    shortLabel: 'พลังห้วงอเวจี',
    description: 'เรียกเพลิงสีดำจากขุมนรก แลกเปลี่ยนความปรารถนากับปีศาจโบราณ',
    primaryStat: 'cha',
    secondaryStat: 'str',
    starterSkillName: 'เพลิงอเวจีแผดเผา',
    starterSkillMp: 15,
    starterSkillDesc: 'จุดเปลวไฟสีดำที่เผาผลาญทั้งกายหยาบและมานาป้องกัน',
    roleTitleHint: 'ผู้ทำสัญญากับอเวจี',
    keywords: ['อเวจี', 'นรก', 'abyss', 'demon'],
  },

  // Tech, Cosmic & Martial Realism (10)
  {
    id: 'ไซเบอร์เนติกส์ & นาโนเทค',
    category: 'scifi',
    label: 'Cybernetics & Chrome Implants (ไซเบอร์เนติกส์เสริมร่าง)',
    shortLabel: 'ไซเบอร์เนติกส์',
    description: 'อวัยวะจักรกล โอเวอร์คล็อกระบบประสาท และแฮกระบบรอบตัว',
    primaryStat: 'str',
    secondaryStat: 'agi',
    starterSkillName: 'โอเวอร์คล็อกประสาทเทียม',
    starterSkillMp: 10,
    starterSkillDesc: 'เร่งความเร็วการตอบสนองและแฮกอุปกรณ์อิเล็กทรอนิกส์ในพริบตา',
    roleTitleHint: 'ไซเบอร์เนติกรันเนอร์',
    keywords: ['ไซเบอร์', 'ไซบอร์ก', 'cybernetics', 'chrome'],
  },
  {
    id: 'Nanotech Swarm (นาโนแมชชีนแปรสภาพ)',
    category: 'scifi',
    label: 'Nanotech Swarm (ฝูงนาโนบอทแปรรูปอาวุธและเกราะ)',
    shortLabel: 'นาโนเทค',
    description: 'ฝูงจักรกลจิ๋วที่แปรเปลี่ยนเป็นใบมีด โล่ หรือซ่อมแซมบาดแผลอัตโนมัติ',
    primaryStat: 'int',
    secondaryStat: 'agi',
    starterSkillName: 'แปรสภาพฝูงนาโนบอท',
    starterSkillMp: 12,
    starterSkillDesc: 'จัดเรียงนาโนแมชชีนเป็นอาวุธหรือเกราะป้องกันตามต้องการ',
    roleTitleHint: 'ผู้บังคับนาโนเทค',
    keywords: ['นาโน', 'nanotech', 'บอท'],
  },
  {
    id: 'Mecha & Tactical Exosuit (เกราะรบ/หุ่นยนต์)',
    category: 'scifi',
    label: 'Mecha & Tactical Exosuit (ชุดเกราะยุทธวิธีและหุ่นยนต์รบ)',
    shortLabel: 'เกราะรบ / เมคา',
    description: 'เรียกชุดเกราะรบหรือเชื่อมต่อระบบขับเคลื่อนหุ่นยนต์ยักษ์',
    primaryStat: 'str',
    secondaryStat: 'int',
    starterSkillName: 'สวมเกราะยุทธวิธีฉุกเฉิน',
    starterSkillMp: 14,
    starterSkillDesc: 'กางชุดเกราะบูสเตอร์และปืนพลังงานขนาดพกพา',
    roleTitleHint: 'นักบินเมคา',
    keywords: ['หุ่นยนต์', 'เกราะรบ', 'mecha', 'exosuit'],
  },
  {
    id: 'Esper & Psychokinesis (พลังจิตเทเลคิเนซิส)',
    category: 'scifi',
    label: 'Esper & Psychokinesis (พลังจิตเคลื่อนย้ายมวลสาร)',
    shortLabel: 'พลังจิตเอสเปอร์',
    description: 'ควบคุมวัตถุด้วยคลื่นสมอง สร้างบาเรียพลังจิต และสแกนคลื่นความคิด',
    primaryStat: 'int',
    secondaryStat: 'agi',
    starterSkillName: 'แรงกดดันเทเลคิเนซิส',
    starterSkillMp: 12,
    starterSkillDesc: 'ตรึงหรือเหวี่ยงวัตถุและศัตรูด้วยคลื่นจิตความหนาแน่นสูง',
    roleTitleHint: 'เอสเปอร์ระดับสูง',
    keywords: ['พลังจิต', 'esper', 'psychokinesis', 'เทเลคิเนซิส'],
  },
  {
    id: 'Gravity & Quantum Physics (แรงโน้มถ่วง/ควอนตัม)',
    category: 'scifi',
    label: 'Gravity & Quantum Control (ควบคุมแรงโน้มถ่วงและควอนตัม)',
    shortLabel: 'แรงโน้มถ่วง & ควอนตัม',
    description: 'บิดเบือนแรงดึงดูด ทำให้หนักขึ้น 100 เท่า หรือทะลุผ่านสสาร',
    primaryStat: 'int',
    secondaryStat: 'lck',
    starterSkillName: 'พับสนามแรงโน้มถ่วง',
    starterSkillMp: 16,
    starterSkillDesc: 'กดพื้นที่เป้าหมายด้วยแรงดึงดูดมหาศาลหรือลดน้ำหนักตัวเองให้ลอยตัว',
    roleTitleHint: 'ผู้คุมกฎแรงโน้มถ่วง',
    keywords: ['แรงโน้มถ่วง', 'ควอนตัม', 'gravity', 'quantum'],
  },
  {
    id: 'พลังเทพภายนอก & คอสมิก',
    category: 'scifi',
    label: 'Outer God Cosmic Resonance (คลื่นพลังเทพภายนอกและคอสมิก)',
    shortLabel: 'พลังเทพภายนอก & คอสมิก',
    description: 'ดึงเศษเสี้ยวอำนาจจากห้วงอวกาศลึก นอกกรอบความเป็นจริงของโลก',
    primaryStat: 'int',
    secondaryStat: 'cha',
    starterSkillName: 'เสียงสะท้อนจากนอกจักรวาล',
    starterSkillMp: 18,
    starterSkillDesc: 'ปลดปล่อยคลื่นพลังงานต่างมิติที่ฉีกทึ้งกฎฟิสิกส์รอบข้าง',
    roleTitleHint: 'ผู้สั่นพ้องคอสมิก',
    keywords: ['เทพภายนอก', 'คอสมิก', 'cosmic', 'outer'],
  },
  {
    id: 'Star-Forge & Antimatter (ปฏิสสาร/เตาปฏิกรณ์)',
    category: 'scifi',
    label: 'Star-Forge & Antimatter (ปฏิสสารและพลาสมาดวงดาว)',
    shortLabel: 'ปฏิสสาร & พลาสมา',
    description: 'กำเนิดพลังงานฟิวชัน พลาสมาร้อนแรง และลำแสงปฏิสสาร',
    primaryStat: 'int',
    secondaryStat: 'str',
    starterSkillName: 'ปลดปล่อยพลาสม่าดวงดาว',
    starterSkillMp: 16,
    starterSkillDesc: 'ยิงมวลพลาสม่าความร้อนสูงเข้าสลายแนวป้องกัน',
    roleTitleHint: 'ผู้คุมพลังงานดวงดาว',
    keywords: ['พลาสมา', 'ปฏิสสาร', 'plasma', 'antimatter'],
  },
  {
    id: 'Tactical Firearms & Ballistics (ยุทธวิธีอาวุธยุคใหม่)',
    category: 'scifi',
    label: 'Tactical Firearms & Ballistics (แม่นปืนยุทธวิธีและอาวุธหนัก)',
    shortLabel: 'ยุทธวิธีปืน & กระสุน',
    description: 'คำนวณวิถีกระสุน ยิงจุดตาย วางระเบิด และยุทธวิธีรบพิเศษ',
    primaryStat: 'agi',
    secondaryStat: 'int',
    starterSkillName: 'ยิงสกัดจุดตาย',
    starterSkillMp: 8,
    starterSkillDesc: 'เล็งประณีตเข้าจุดอ่อนหรือทำลายอาวุธของคู่ต่อสู้',
    roleTitleHint: 'มือปืนยุทธวิธี',
    keywords: ['ปืน', 'กระสุน', 'ยุทธวิธี', 'sniper'],
  },
  {
    id: 'ไร้พลังพิเศษ (สมจริง/เอาตัวรอด)',
    category: 'scifi',
    label: 'Pure Martial & Realism (ไร้พลังวิเศษ — สมจริง/เอาตัวรอด)',
    shortLabel: 'ไร้พลังพิเศษ (สมจริง)',
    description: 'ไม่มีเวทมนตร์หรือซูเปอร์พาวเวอร์ อาศัยทักษะร่างกาย ไหวพริบ และอาวุธจริง',
    primaryStat: 'str',
    secondaryStat: 'agi',
    starterSkillName: 'จังหวะปลดอาวุธและเอาตัวรอด',
    starterSkillMp: 5,
    starterSkillDesc: 'อาศัยการอ่านมุมมอง แรงเหวี่ยง และทักษะการต่อสู้จริงพลิกสถานการณ์',
    roleTitleHint: 'นักรบผู้เชี่ยวชาญ',
    keywords: ['ไร้พลัง', 'สมจริง', 'เอาตัวรอด', 'realism'],
  },
  {
    id: 'Social Manipulation & Spycraft (จารกรรมและจิตวิทยา)',
    category: 'scifi',
    label: 'Social Manipulation & Spycraft (จิตวิทยาและจารกรรมชั้นสูง)',
    shortLabel: 'จิตวิทยา & จารกรรม',
    description: 'บงการข่าวลือ ปลอมแปลงตัวตน เจรจาต่อรอง และอ่านภาษากายอย่างทะลุปรุโปร่ง',
    primaryStat: 'cha',
    secondaryStat: 'int',
    starterSkillName: 'อ่านไพ่ตายและชักจูง',
    starterSkillMp: 7,
    starterSkillDesc: 'จับพิรุธจากการพูดและเบี่ยงเบนสถานการณ์ด้วยการเจรจา',
    roleTitleHint: 'นักวางแผนเงา',
    keywords: ['จารกรรม', 'สายลับ', 'จิตวิทยา', 'ต่อรอง'],
  },
];

// Backward-compatible flat lists for existing exports
export const GENRE_FLAT_LABELS: string[] = GENRE_ENCYCLOPEDIA.map((g) => g.label);
export const POWER_FLAT_OPTIONS: Array<{ id: string; label: string }> = POWER_ENCYCLOPEDIA.map((p) => ({
  id: p.id,
  label: p.shortLabel,
}));

export function findGenreEntry(raw: string): GenreTagEntry | undefined {
  const q = raw.trim().toLowerCase();
  if (!q) return undefined;
  return GENRE_ENCYCLOPEDIA.find(
    (g) =>
      g.id.toLowerCase() === q ||
      g.label.toLowerCase() === q ||
      g.thaiLabel.toLowerCase().includes(q),
  );
}

export function findPowerEntry(raw: string): PowerTagEntry | undefined {
  const q = raw.trim().toLowerCase();
  if (!q) return undefined;
  return POWER_ENCYCLOPEDIA.find(
    (p) =>
      p.id.toLowerCase() === q ||
      p.shortLabel.toLowerCase() === q ||
      p.label.toLowerCase() === q ||
      p.keywords.some((kw) => q.includes(kw.toLowerCase())),
  );
}

export function resolvePowerSpecsFromTags(powerTags?: string[]): PowerTagEntry[] {
  if (!Array.isArray(powerTags) || powerTags.length === 0) return [];
  const seen = new Set<string>();
  const resolved: PowerTagEntry[] = [];
  for (const tag of powerTags) {
    const match = findPowerEntry(tag);
    if (match && !seen.has(match.id)) {
      seen.add(match.id);
      resolved.push(match);
    }
  }
  return resolved;
}

export function inferPowerCategoryFromText(text: string): PowerCategoryId | undefined {
  const matched = findPowerEntry(text);
  if (matched) return matched.category;
  const q = text.toLowerCase();
  if (/(เวท|มานา|รูน|ธาตุ|มิติ|ภูต|กาลเวลา|magic|spell|arcane)/.test(q)) return 'arcana';
  if (/(ปราณ|มูริม|เซียน|กระบี่|ดาบ|วรยุทธ์|โอสถ|qi|murim|dao)/.test(q)) return 'murim';
  if (/(เนตร|ไสยเวท|อาณาเขต|สแตนด์|คัมภีร์|บาป|เน็น|stand|domain)/.test(q)) return 'anime';
  if (/(ระบบ|เลเวล|กาชา|ชิงสกิล|สเตตัส|system|level)/.test(q)) return 'system';
  if (/(เนโคร|โลหิต|เงา|คำสาป|พิษ|ปรสิต|อเวจี|ทาส|shadow|blood|curse)/.test(q)) return 'occult';
  if (/(ไซเบอร์|นาโน|หุ่น|เมคา|พลังจิต|แรงโน้มถ่วง|คอสมิก|ปืน|สมจริง|cyber|nano|cosmic)/.test(q)) {
    return 'scifi';
  }
  return undefined;
}

const DOMAIN_PAIR_SYNERGIES: Record<
  string,
  { title: string; prefix: string; concept: string; roleTitle: string }
> = {
  'arcana|murim': {
    title: 'วิถีดาบอักขระปราณ (Spellblade Qi)',
    prefix: 'อักขระปราณ',
    concept: 'หลอมวงแหวนเวทเข้ากับลมปราณภายใน ปลดปล่อยคมพลังทวีคูณ',
    roleTitle: 'จอมยุทธ์อักขระเวท',
  },
  'anime|arcana': {
    title: 'เนตรมนตราสถาปนา (Arcane Bloodline)',
    prefix: 'เนตรมนตรา',
    concept: 'ผสานพลังสายเลือดอนิเมะเข้ากับเวทมนตร์โบราณโดยไร้เวลาร่าย',
    roleTitle: 'ผู้ถือครองสายเลือดมนตรา',
  },
  'arcana|system': {
    title: 'สถาปัตยกรรมเวทระบบ (System Spellcraft)',
    prefix: 'ระบบเวท',
    concept: 'ใช้ระบบคำนวณและอัปเกรดสมการเวทมนตร์อัตโนมัติ',
    roleTitle: 'สถาปนิกเวทแห่งระบบ',
  },
  'arcana|occult': {
    title: 'มหาเวทต้องห้าม (Forbidden Occultism)',
    prefix: 'มนตราต้องห้าม',
    concept: 'ดึงพลังเงา โลหิต หรือคำสาปมาขับเคลื่อนวงแหวนเวทขั้นสูง',
    roleTitle: 'จอมเวทศาสตร์มืด',
  },
  'arcana|scifi': {
    title: 'เทคโน-อาร์คานา (Arcane Cybertech)',
    prefix: 'จักรกลเวท',
    concept: 'จารึกอักขระมานาลงบนแกนควอนตัมและฝูงนาโนบอท',
    roleTitle: 'วิศวกรเวทไซเบอร์',
  },
  'anime|murim': {
    title: 'กระบวนท่าปลดขีดจำกัด (Transcendent Anime Martial)',
    prefix: 'วิถีเหนือยุทธ์',
    concept: 'ยกระดับลมปราณมูริมด้วยพลังอาณาเขตและเนตรอนิเมะ',
    roleTitle: 'ยอดยุทธ์เนตรสวรรค์',
  },
  'murim|system': {
    title: 'วิถีเซียนแห่งระบบ (System Cultivator)',
    prefix: 'ตบะระบบ',
    concept: 'ทะลวงคอขวดลมปราณด้วยค่าสเตตัสและสกิลอัปเกรดไร้ขีดจำกัด',
    roleTitle: 'จอมยุทธ์ผู้ถือครองระบบ',
  },
  'murim|occult': {
    title: 'วิถีมารโลหิต (Abyssal Martial Qi)',
    prefix: 'ปราณอเวจี',
    concept: 'เปลี่ยนปราณยุทธ์เป็นคลื่นเงาและโลหิตกลืนวิญญาณ',
    roleTitle: 'จอมยุทธ์มารเงา',
  },
  'murim|scifi': {
    title: 'จักรกลยุทธวิธีปราณ (Cyber-Murim Synthesis)',
    prefix: 'ปราณไซเบอร์',
    concept: 'ผสานการโคจรลมปราณเข้ากับการโอเวอร์คล็อกประสาทและเกราะรบ',
    roleTitle: 'จอมยุทธ์จักรกล',
  },
  'anime|system': {
    title: 'ยูนีกซิงโครแห่งระบบ (System Awakening)',
    prefix: 'ตื่นรู้ระบบ',
    concept: 'ระบบประเมินและขยายขีดจำกัดของเนตร/อาณาเขต/อวาตาร์อย่างไร้เพดาน',
    roleTitle: 'ผู้ตื่นรู้แห่งระบบ',
  },
  'anime|occult': {
    title: 'ไสยเวทคำสาปราตรี (Cursed Abyssal Power)',
    prefix: 'ต้องสาปอนิเมะ',
    concept: 'หลอมรวมคำสาป เงา และสายเลือดต้องห้ามเข้าเป็นพลังระดับภัยพิบัติ',
    roleTitle: 'ผู้ถือครองคำสาปราตรี',
  },
  'anime|scifi': {
    title: 'เอสเปอร์ข้ามมิติ (Cosmic Anime Resonance)',
    prefix: 'คลื่นอนิเมะ',
    concept: 'ประสานอวาตาร์หรือเขตแดนเข้ากับควอนตัม นาโนเทค และพลังคอสมิก',
    roleTitle: 'ผู้สั่นพ้องมิติ',
  },
  'occult|system': {
    title: 'ราชันแห่งระบบมืด (Dark System Monarch)',
    prefix: 'บัญชาเงา',
    concept: 'ควบคุมกองทัพวิญญาณ สัญญาทาส และคำสาปผ่านหน้าต่างระบบ',
    roleTitle: 'จักรพรรดิเงาแห่งระบบ',
  },
  'scifi|system': {
    title: 'ระบบปฏิบัติการควอนตัม (Quantum System OS)',
    prefix: 'ซิงก์ควอนตัม',
    concept: 'ผสานหน้าต่างระบบเข้ากับนาโนบอท แรงโน้มถ่วง และเครือข่ายข้อมูล',
    roleTitle: 'โอเปอเรเตอร์ระบบจักรวาล',
  },
  'occult|scifi': {
    title: 'ไซเบอร์-ออคคัลต์ (Eldritch Tech Horror)',
    prefix: 'จักรกลคำสาป',
    concept: 'ผสานชีววิศวกรรม/คอสมิกเข้ากับโลหิตเวทและเทพภายนอก',
    roleTitle: 'ผู้ปรับแต่งจักรกลอเวจี',
  },
};

export function getCrossPowerSynergy(
  catA?: PowerCategoryId,
  catB?: PowerCategoryId,
): { title: string; prefix: string; concept: string; roleTitle: string; isCross: boolean } {
  if (!catA || !catB || catA === catB) {
    return {
      title: 'หลอมรวมศาสตร์เดียวกัน (Pure Mastery Fusion)',
      prefix: 'มหาศาสตร์',
      concept: 'กลั่นความเชี่ยวชาญสายเดียวกันให้บริสุทธิ์และลดการใช้มานา',
      roleTitle: 'ปรมาจารย์เฉพาะทาง',
      isCross: false,
    };
  }
  const key = [catA, catB].sort().join('|');
  const found = DOMAIN_PAIR_SYNERGIES[key];
  if (found) {
    return { ...found, isCross: true };
  }
  return {
    title: 'ผสานพลังข้ามศาสตร์ (Cross-Discipline Synthesis)',
    prefix: 'ผสานศาสตร์',
    concept: 'ประสานหลักการต่างศาสตร์เข้าด้วยกันเพื่อสร้างเทคนิคเฉพาะตัวที่ไม่เคยมีมาก่อน',
    roleTitle: 'ผู้ผสานศาสตร์พลัง',
    isCross: true,
  };
}

export function buildCrossPowerSummary(powerTags?: string[]): {
  specs: PowerTagEntry[];
  categories: PowerCategoryId[];
  isHybrid: boolean;
  synergyLabel: string;
  synergyConcept: string;
  suggestedRoleTitle: string;
  statBonuses: Partial<RpgStats>;
} {
  const specs = resolvePowerSpecsFromTags(powerTags);
  const categories = Array.from(new Set(specs.map((s) => s.category)));
  const statBonuses: Partial<RpgStats> = {};

  specs.slice(0, 4).forEach((spec) => {
    statBonuses[spec.primaryStat] = (statBonuses[spec.primaryStat] || 0) + 2;
    statBonuses[spec.secondaryStat] = (statBonuses[spec.secondaryStat] || 0) + 1;
  });

  if (categories.length >= 2) {
    const pair = getCrossPowerSynergy(categories[0], categories[1]);
    return {
      specs,
      categories,
      isHybrid: true,
      synergyLabel: pair.title,
      synergyConcept: pair.concept,
      suggestedRoleTitle: pair.roleTitle,
      statBonuses,
    };
  }

  if (specs.length >= 1) {
    return {
      specs,
      categories,
      isHybrid: false,
      synergyLabel: specs[0].shortLabel,
      synergyConcept: specs[0].description,
      suggestedRoleTitle: specs[0].roleTitleHint,
      statBonuses,
    };
  }

  return {
    specs: [],
    categories: [],
    isHybrid: false,
    synergyLabel: 'อิสระตามเนื้อเรื่อง',
    synergyConcept: 'พัฒนาพลังตามการกระทำและการค้นพบในโลก',
    suggestedRoleTitle: 'ผู้เริ่มต้นเส้นทาง',
    statBonuses: {},
  };
}

export const CORE_STORYTELLER_GENRES = [
  'Isekai',
  'Dark Fantasy',
  'Fantasy',
  'Harem / Multi-Heroine',
  'Medieval',
] as const;

export interface StorytellerStarterTemplate {
  id: StorytellerStarterTemplateId;
  title: string;
  subtitle: string;
  promptText: string;
  genres: string[];
  worldScale: WorldScale;
  sovereignPreset: SovereignStartingPreset;
  haremEnabled: boolean;
  powerSpecs: CustomPowerSpec[];
  protagonistRoleHint: string;
  companionMode: 'auto' | 'solo' | 'companion';
  companionNote: string;
}

export const STORYTELLER_STARTER_TEMPLATES: StorytellerStarterTemplate[] = [
  {
    id: 'isekai_dark_sovereign',
    title: 'ขุนนางต่างโลกในแดนดาร์กแฟนตาซี',
    subtitle: 'Isekai · Dark Fantasy · Medieval · Harem · สร้างอาณาจักร',
    promptText:
      'ลืมตาในแคว้นชายแดนยุคกลางที่ถูกคำสาปหมอกมืดและเกมอำนาจของราชสำนักบีบคั้น คุณถือครองความรู้ต่างโลกพร้อมศาสตร์ต้องห้าม เพื่อพลิกดินแดนรกร้างให้กลายเป็นอาณาจักรของตน จะเปิดกิจการการค้า ผูกพันธมิตรวิวาห์การเมือง หรือรวบรวมเหล่านางเอกผู้ภักดีก็เลือกได้อิสระ',
    genres: ['Isekai', 'Dark Fantasy', 'Fantasy', 'Harem / Multi-Heroine', 'Medieval', 'Kingdom Building'],
    worldScale: 'kingdom',
    sovereignPreset: 'noble_house',
    haremEnabled: true,
    powerSpecs: [
      {
        id: 'tpl-power-abyss-edict',
        encyclopediaId: 'พันธสัญญาเงา & เนโครแมนซี่',
        name: 'บัญชาเงารัตติกาล',
        category: 'occult',
        description: 'ควบคุมเงาและอัญเชิญอัศวินวิญญาณจากสมรภูมิมาพิทักษ์แคว้นและสืบข่าวในราชสำนัก',
        originOrActivation: 'ตื่นรู้เมื่อเลือดขุนนางหยดลงบนตราประจำตระกูลต้องสาป',
        limitationOrCost: 'ยิ่งเรียกเงามากเท่าไร อุณหภูมิรอบกายและมานาจะลดฮวบ ต้องชำระด้วยศิลาโลหิต',
      },
      {
        id: 'tpl-power-sovereign-ledger',
        encyclopediaId: 'System หน้าต่างสถานะ & เควสต์',
        name: 'เนตรยุทธศาสตร์และสมดุลแคว้น',
        category: 'system',
        description: 'มองเห็นระดับความภักดี ความมั่งคั่ง และศักยภาพแท้จริงของขุนนาง พ่อค้า และพันธมิตร',
        originOrActivation: 'หน้าต่างระบบต่างโลกที่ประสานเข้ากับจิตสำนึกหลังข้ามมิติ',
        limitationOrCost: 'อ่านได้เฉพาะผู้ที่สบตาหรือสัมผัสเอกสารสัญญาโดยตรง ใช้ซ้ำติดต่อกันทำให้ปวดศีรษะ',
      },
    ],
    protagonistRoleHint: 'ทายาทต่างโลกผู้ครอบครองแคว้นชายแดน',
    companionMode: 'auto',
    companionNote: 'องครักษ์หญิงหรือเลขาธิการสาวผู้กุมความลับของแคว้นและจงรักภักดีอย่างลึกซึ้ง',
  },
  {
    id: 'medieval_merchant_baron',
    title: 'จ้าวพาณิชย์ต่างโลกสู่บัลลังก์เงา',
    subtitle: 'Isekai · Fantasy · Medieval · Guild & Merchant · การเมือง',
    promptText:
      'เริ่มต้นจากกองคาราวานเล็กๆ ในเมืองท่าแฟนตาซียุคกลาง ใช้ความรู้สมัยใหม่ผสานเวทอักขระและธุรกิจกิลด์ สร้างเครือข่ายร้านค้า โรงปรุงยา และอสังหาริมทรัพย์ จนขุนนางและราชวงศ์ต้องเข้ามาเจรจาพันธมิตร',
    genres: ['Isekai', 'Fantasy', 'Medieval', 'Guild & Merchant Life', 'Political Intrigue'],
    worldScale: 'kingdom',
    sovereignPreset: 'merchant_founder',
    haremEnabled: true,
    powerSpecs: [
      {
        id: 'tpl-power-arcane-appraise',
        encyclopediaId: 'เวทมนตร์ & อักขระโบราณ',
        name: 'อักขระประเมินมูลค่าและแปรธาตุ',
        category: 'arcana',
        description: 'วิเคราะห์แร่มานา ยาโบราณ และสลักรูนเพิ่มคุณภาพสินค้าให้เหนือกว่ากิลด์ใดในยุคกลาง',
        originOrActivation: 'สืบทอดจากการหลอมรวมแหวนตระกูลพ่อค้าเข้ากับมานาต่างโลก',
        limitationOrCost: 'ต้องใช้เหรียญทองหรือผลึกมานาเป็นสื่อกลางทุกครั้งที่เขียนรูนถาวร',
      },
    ],
    protagonistRoleHint: 'มหาเศรษฐีหน้าใหม่และหัวหน้าสมาคมการค้า',
    companionMode: 'companion',
    companionNote: 'นักบัญชีหญิงเผ่าเอลฟ์หรือหัวหน้าหน่วยคุ้มกันคาราวานผู้ชาญฉลาด',
  },
  {
    id: 'fallen_noble_marriage',
    title: 'วิวาห์การเมืองในราชสำนักต้องสาป',
    subtitle: 'Dark Fantasy · Medieval · Arranged Marriage · Political Intrigue',
    promptText:
      'ตระกูลขุนนางของคุณตกเป็นเป้าสังเวยทางการเมืองกลางยุคกลางแฟนตาซี ทางรอดเดียวคือการเจรจาวิวาห์การเมืองกับตระกูลใหญ่หรือราชวงศ์ศัตรู พร้อมวางหมากทั้งธุรกิจลับและเวทมนตร์ต้องห้ามเพื่อยึดอำนาจคืน',
    genres: ['Dark Fantasy', 'Fantasy', 'Medieval', 'Arranged Marriage', 'Political Intrigue', 'Harem / Multi-Heroine'],
    worldScale: 'kingdom',
    sovereignPreset: 'noble_house',
    haremEnabled: true,
    powerSpecs: [
      {
        id: 'tpl-power-bloodline-seal',
        encyclopediaId: 'พันธสัญญาเงา & เนโครแมนซี่',
        name: 'ตราพันธสัญญาโลหิตราชวงศ์',
        category: 'occult',
        description: 'บังคับใช้คำสัตย์ปฏิญาณในสนธิสัญญาและการแต่งงาน หากอีกฝ่ายทรยศจะได้รับแรงสะท้อนคำสาป',
        originOrActivation: 'ปลุกขึ้นระหว่างพิธีหมั้นหมายภายใต้แสงจันทร์สีเลือด',
        limitationOrCost: 'ผู้ร่ายเองก็ต้องรักษาคำพูดในสัญญาอย่างเคร่งครัด มิฉะนั้นพลังจะย้อนเข้าตัว',
      },
      {
        id: 'tpl-power-sword-etiquette',
        encyclopediaId: 'ปราณกระบี่ / ศาสตร์มูริม',
        name: 'เพลงดาบอัศวินราชสำนัก',
        category: 'murim',
        description: 'ผสานลมปราณเข้ากับท่ารำดาบชั้นสูง ใช้ดวลเกียรติยศและสังหารนักฆ่าเงาในวังหลวง',
        originOrActivation: 'ฝึกฝนอย่างลับๆ ตั้งแต่วัยเยาว์เพื่อเตรียมรับมือการลอบสังหาร',
        limitationOrCost: 'กินพละกำลังสูงหากใช้ต่อเนื่องเกินสามกระบวนท่าในพื้นที่ปิด',
      },
    ],
    protagonistRoleHint: 'ทายาทขุนนางตกอับผู้วางหมากวิวาห์',
    companionMode: 'auto',
    companionNote: 'คู่หมั้นทางการเมืองผู้เย็นชาแต่แฝงความลับและความปรารถนาลึกซึ้ง',
  },
  {
    id: 'crimson_harem_warlord',
    title: 'จอมทัพต่างโลกผู้พิชิตเจ็ดแคว้น',
    subtitle: 'Isekai · Dark Fantasy · Harem · Medieval · Mercenary & War',
    promptText:
      'ถูกอัญเชิญมาในยุคสงครามศักดิ์สิทธิ์ที่เจ็ดอาณาจักรห้ำหั่นกัน คุณไม่ยอมเป็นเพียงหมากของผู้กล้า แต่ตั้งกองกำลังอิสระ ยึดปราสาท สร้างเมือง และรวบรวมยอดหญิงทั้งอัศวิน มหาจอมเวท และองค์หญิงศัตรูเข้ามาใต้ธงเดียวกัน',
    genres: ['Isekai', 'Dark Fantasy', 'Fantasy', 'Harem / Multi-Heroine', 'Medieval', 'Mercenary & War'],
    worldScale: 'kingdom',
    sovereignPreset: 'secret_realm',
    haremEnabled: true,
    powerSpecs: [
      {
        id: 'tpl-power-sovereign-flame',
        encyclopediaId: 'Elemental Mastery (ควบคุมธาตุบริสุทธิ์)',
        name: 'เพลิงราชันทลายปราการ',
        category: 'arcana',
        description: 'เปลวเพลิงสีครามที่เผาผลาญได้ทั้งเกราะเหล็กและคาถาป้องกันของศัตรูในสมรภูมิ',
        originOrActivation: 'หลอมรวมจิตวิญญาณผู้ถูกอัญเชิญเข้ากับแก่นธาตุโบราณ',
        limitationOrCost: 'ใช้พลังงานกายและมานาสูงมากในเขตที่ฝนตกหรือห่างแหล่งไฟ',
      },
    ],
    protagonistRoleHint: 'จอมทัพอิสระผู้ท้าทายบัลลังก์',
    companionMode: 'companion',
    companionNote: 'รองแม่ทัพหญิงผู้ภักดีหรือเชลยศักดิ์สูงจากอาณาจักรคู่แข่ง',
  },
  {
    id: 'sandbox_freeform',
    title: 'ผ้าใบอิสระ (กำหนดเอง 100%)',
    subtitle: 'Blank Canvas · เลือกแนว พลัง และสถานะตั้งต้นเองทั้งหมด',
    promptText: '',
    genres: ['Isekai', 'Dark Fantasy', 'Fantasy', 'Harem / Multi-Heroine', 'Medieval'],
    worldScale: 'kingdom',
    sovereignPreset: 'wanderer',
    haremEnabled: true,
    powerSpecs: [],
    protagonistRoleHint: 'ผู้เดินทางข้ามมิติ',
    companionMode: 'auto',
    companionNote: '',
  },
];

export function synthesizeGenreCohesion(
  genresInput: string[],
  powerInput: Array<string | CustomPowerSpec> = [],
  worldScale: WorldScale = 'kingdom',
): GenreCohesionResult {
  const uniqueGenres = Array.from(new Set(genresInput.map((g) => g.trim()).filter(Boolean)));
  const lower = uniqueGenres.join(' ').toLowerCase();

  const hasIsekai = /(isekai|ต่างโลก|reincarnation|regression|transmigration)/.test(lower);
  const hasDark = /(dark|grimdark|cursed|revenge|slavery|ดาร์ก)/.test(lower);
  const hasFantasy = /(fantasy|magic|arcane|แฟนตาซี|เวท)/.test(lower);
  const hasMedieval = /(medieval|royal|court|arranged marriage|kingdom|ยุคกลาง|ขุนนาง|วิวาห์)/.test(lower);
  const hasHarem = /(harem|romance|ฮาเร็ม)/.test(lower);
  const hasCommerceOrPolitics = /(merchant|guild|kingdom|political|arranged marriage|การเมือง|พ่อค้า|สร้างเมือง)/.test(lower);

  const scaleLabel: Record<WorldScale, string> = {
    local: 'เมืองและชุมชนชายแดน',
    kingdom: 'แคว้นขุนนาง ราชสำนัก และอาณาจักร',
    planetary: 'ทวีปและมหาอำนาจระดับโลก',
    cosmic: 'ห้วงอวกาศและทวยเทพดวงดาว',
    multiverse: 'พหุจักรวาลและกฎแห่งมิติ',
  };

  const powerLabels = powerInput
    .map((p) => (typeof p === 'string' ? p : p.name))
    .filter(Boolean);

  const worldLawAnchor = hasDark && hasFantasy
    ? 'โลกแฟนตาซียุคกลางที่มานามีราคาต้องจ่าย (Power Comes With Cost) คำสาปและเกมอำนาจมีผลจริงต่อเมืองและผู้คน'
    : hasIsekai && hasMedieval
      ? 'อารยธรรมศักดินายุคกลางที่ความรู้จากต่างโลกและเวทมนตร์สามารถปฏิรูปเศรษฐกิจ กองทัพ และการเมืองได้จริง'
      : 'กฎโลกมีเหตุผลรองรับร่วมกันระหว่างระบบสังคม ศาสนา และต้นกำเนิดพลัง';

  const socialHierarchyRule = hasMedieval || hasCommerceOrPolitics
    ? 'มีชนชั้นราชวงศ์ ขุนนาง สมาคมพ่อค้า และกิลด์นักผจญภัยที่ต่อรองกันด้วยอำนาจ ทรัพย์สิน ธุรกิจ และพันธสัญญาวิวาห์การเมือง'
    : 'โครงสร้างสังคมเปิดทางให้ผู้มีความสามารถสร้างบารมี เครือข่าย และเขตอิทธิพลของตนเองอย่างอิสระ';

  const powerInteractionRule =
    powerLabels.length >= 2
      ? `พลังหลายสาย (${powerLabels.slice(0, 4).join(' + ')}) ทำงานบนแก่นตรรกะเดียวกันและสามารถประสานหรือขัดแย้งกันในฉากได้อย่างมีเหตุผล`
      : powerLabels.length === 1
        ? `พลังหลัก (${powerLabels[0]}) เติบโตตามการใช้งานจริงและการตัดสินใจในโลก`
        : 'พลังของผู้เล่นจะตื่นรู้และปรับสมดุลเข้ากับกฎของแนวเรื่องที่เลือกอย่างเป็นธรรมชาติ';

  const recommendedToneBalance = [
    hasDark ? 'ความหม่นลึกและเดิมพันจริงจัง' : null,
    hasIsekai || hasFantasy ? 'ความตื่นตาของการบุกเบิกโลกแฟนตาซี' : null,
    hasMedieval ? 'กลิ่นอายราชสำนักยุคกลางและการวางหมาก' : null,
    hasHarem ? 'แรงดึงดูดและเคมีตัวละครหลายคนที่ไม่ทำลายความจริงจังของเนื้อเรื่อง' : null,
  ]
    .filter(Boolean)
    .join(' + ') || 'สมดุลระหว่างเนื้อเรื่อง การพัฒนาตัวละคร และระบบบริหารโลก';

  const harmonizedSummary = `${uniqueGenres.slice(0, 5).join(' · ') || 'Fantasy'} — ผสานความลงตัวระดับ${scaleLabel[worldScale]}: ${worldLawAnchor}`;

  const aiDirectorBlock = [
    `[Multi-Genre Cohesion Blueprint]`,
    `- แนวเรื่องที่หลอมรวม: ${uniqueGenres.join(', ') || 'Fantasy, Isekai, Medieval'}`,
    `- กฎแกนกลางของโลก: ${worldLawAnchor}`,
    `- โครงสร้างอำนาจและอิสระผู้เล่น: ${socialHierarchyRule}`,
    `- กฎการทำงานของระบบพลัง: ${powerInteractionRule}`,
    `- โทนการเล่าเรื่องที่ต้องรักษาให้กลมกลืน: ${recommendedToneBalance}`,
    `- อิสระเชิงกลยุทธ์: เปิดโอกาสให้ผู้เล่นทำธุรกิจ สร้างอาณาจักร แต่งงานทางการเมือง หรือเล่นเกมการเมืองได้อย่างมีผลลัพธ์ระยะยาวโดยไม่หลุดโทนโลก`,
  ].join('\n');

  return {
    genres: uniqueGenres,
    harmonizedSummary,
    worldLawAnchor,
    socialHierarchyRule,
    powerInteractionRule,
    recommendedToneBalance,
    aiDirectorBlock,
  };
}

export function customPowerSpecsToStarterSkills(powerSpecs: CustomPowerSpec[] = []): RpgSkill[] {
  return powerSpecs
    .filter((spec) => spec.name.trim() || spec.description.trim())
    .slice(0, 6)
    .map((spec, idx) => {
      const matchedEntry = spec.encyclopediaId
        ? POWER_ENCYCLOPEDIA.find((entry) => entry.id === spec.encyclopediaId)
        : resolvePowerSpecsFromTags([spec.name])[0];
      const category =
        spec.category ||
        matchedEntry?.category ||
        inferPowerCategoryFromText(`${spec.name} ${spec.description}`);
      const detailParts = [
        spec.description.trim(),
        spec.originOrActivation?.trim() ? `ที่มา/เงื่อนไข: ${spec.originOrActivation.trim()}` : '',
        spec.limitationOrCost?.trim() ? `ข้อจำกัด: ${spec.limitationOrCost.trim()}` : '',
      ].filter(Boolean);
      return {
        id: `skill-custom-${spec.id || idx + 1}`,
        name: spec.name.trim() || matchedEntry?.starterSkillName || `พลังเฉพาะตัว #${idx + 1}`,
        mpCost: matchedEntry?.starterSkillMp ?? 12,
        description: detailParts.join(' · ') || matchedEntry?.starterSkillDesc || 'พลังเฉพาะตัวที่ผู้เล่นกำหนดเอง',
        powerOrigin: matchedEntry?.shortLabel || spec.name.trim() || 'กำหนดเอง',
        powerCategory: category,
        tier: 'Basic' as const,
        evolutionStage: 'Basic' as const,
      };
    });
}

export function buildStarterSkillsFromWorld(world: WorldConfig): RpgSkill[] {
  const customSkills = customPowerSpecsToStarterSkills(world.powerSpecs);
  if (customSkills.length > 0) {
    if (customSkills.length >= 2) {
      const cat0 = customSkills[0].powerCategory || 'arcana';
      const cat1 = customSkills[1].powerCategory || 'system';
      const syn = getCrossPowerSynergy(cat0, cat1);
      if (syn.isCross) {
        customSkills.push({
          id: 'skill-cross-seed',
          name: `${syn.prefix}: ประสานแก่นแท้`,
          mpCost: 16,
          description: `${syn.concept} (ผสาน ${customSkills[0].name} × ${customSkills[1].name})`,
          powerOrigin: `${customSkills[0].powerOrigin || cat0} × ${customSkills[1].powerOrigin || cat1}`,
          powerCategory: cat0,
          synergyDomains: [cat0, cat1],
          isCrossDiscipline: true,
          tier: 'Awakened',
          evolutionStage: 'Awakened',
          awakened: true,
          fusedFrom: [customSkills[0].name, customSkills[1].name],
        });
      }
    }
    return customSkills;
  }

  const specs = resolvePowerSpecsFromTags(world.powerTags);
  const inferredTags =
    specs.length > 0
      ? specs
      : resolvePowerSpecsFromTags(
          (world.powerSystem || '')
            .split(/[,•·+|/]+/)
            .map((s) => s.trim())
            .filter(Boolean),
        );

  const activeSpecs = inferredTags.slice(0, 4);
  const skills: RpgSkill[] = activeSpecs.map((spec, idx) => ({
    id: `skill-power-${idx + 1}`,
    name: spec.starterSkillName,
    mpCost: spec.starterSkillMp,
    description: `${spec.starterSkillDesc} [สาย: ${spec.shortLabel}]`,
    powerOrigin: spec.shortLabel,
    powerCategory: spec.category,
    tier: 'Basic',
    evolutionStage: 'Basic',
  }));

  if (activeSpecs.length >= 2) {
    const syn = getCrossPowerSynergy(activeSpecs[0].category, activeSpecs[1].category);
    if (syn.isCross) {
      skills.push({
        id: 'skill-cross-seed',
        name: `${syn.prefix}: ประสานแก่นแท้`,
        mpCost: 16,
        description: `${syn.concept} (ผสาน ${activeSpecs[0].shortLabel} × ${activeSpecs[1].shortLabel})`,
        powerOrigin: `${activeSpecs[0].shortLabel} × ${activeSpecs[1].shortLabel}`,
        powerCategory: activeSpecs[0].category,
        synergyDomains: [activeSpecs[0].category, activeSpecs[1].category],
        isCrossDiscipline: true,
        tier: 'Awakened',
        evolutionStage: 'Awakened',
        awakened: true,
        fusedFrom: [activeSpecs[0].starterSkillName, activeSpecs[1].starterSkillName],
      });
    }
  }

  return skills;
}

export function synthesizeCrossDisciplineFusion(
  skillA: RpgSkill,
  skillB: RpgSkill,
): {
  skill: Omit<RpgSkill, 'masteryXp' | 'masteryXpToNext' | 'useCount' | 'evolutionRequirement'>;
  isCrossDiscipline: boolean;
  synergyTitle: string;
} {
  const catA = skillA.powerCategory || inferPowerCategoryFromText(`${skillA.powerOrigin || ''} ${skillA.name} ${skillA.description}`);
  const catB = skillB.powerCategory || inferPowerCategoryFromText(`${skillB.powerOrigin || ''} ${skillB.name} ${skillB.description}`);
  const syn = getCrossPowerSynergy(catA, catB);

  const cleanA = skillA.name.split('[')[0].replace(/^(ตื่นรู้|มหาศาสตร์|วิวัฒน์|ผสานศาสตร์|อักขระปราณ|เนตรมนตรา|ระบบเวท|มนตราต้องห้าม|จักรกลเวท|วิถีเหนือยุทธ์|ตบะระบบ|ปราณอเวจี|ปราณไซเบอร์|ตื่นรู้ระบบ|ต้องสาปอนิเมะ|คลื่นอนิเมะ|บัญชาเงา|ซิงก์ควอนตัม|จักรกลคำสาป):\s*/i, '').trim();
  const cleanB = skillB.name.split('[')[0].replace(/^(ตื่นรู้|มหาศาสตร์|วิวัฒน์|ผสานศาสตร์|อักขระปราณ|เนตรมนตรา|ระบบเวท|มนตราต้องห้าม|จักรกลเวท|วิถีเหนือยุทธ์|ตบะระบบ|ปราณอเวจี|ปราณไซเบอร์|ตื่นรู้ระบบ|ต้องสาปอนิเมะ|คลื่นอนิเมะ|บัญชาเงา|ซิงก์ควอนตัม|จักรกลคำสาป):\s*/i, '').trim();

  const bothAdvanced = Boolean(skillA.awakened && skillB.awakened);
  const oneAdvanced = Boolean(skillA.awakened || skillB.awakened);
  const tier: RpgSkill['tier'] = bothAdvanced
    ? 'Origin'
    : oneAdvanced
      ? 'Mythic'
      : 'Awakened';

  const mpEfficiency = syn.isCross ? 0.65 : 0.72;
  const combinedCost = Math.max(8, Math.round((skillA.mpCost + skillB.mpCost) * mpEfficiency));
  const originLabelA = skillA.powerOrigin || catA || 'พื้นฐาน';
  const originLabelB = skillB.powerOrigin || catB || 'พื้นฐาน';
  const synergyDomains = Array.from(
    new Set([catA, catB, ...(skillA.synergyDomains || []), ...(skillB.synergyDomains || [])].filter(Boolean)),
  ) as PowerCategoryId[];

  const skillName = `${syn.prefix}: ${cleanA.slice(0, 14)} × ${cleanB.slice(0, 14)}`;
  const desc = syn.isCross
    ? `หลอมรวมข้ามศาสตร์ [${syn.title}] จาก "${skillA.name}" + "${skillB.name}" — ${syn.concept}`
    : `หลอมรวม "${skillA.name}" เข้ากับ "${skillB.name}" ปลดปล่อยอานุภาพระดับ ${tier} และชิงความได้เปรียบเด็ดขาดในฉาก`;

  return {
    isCrossDiscipline: syn.isCross,
    synergyTitle: syn.title,
    skill: {
      id: `skill-fused-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: skillName,
      mpCost: combinedCost,
      description: desc,
      awakened: true,
      tier,
      evolutionStage: tier,
      fusedFrom: [skillA.name, skillB.name],
      masteryLevel: Math.max(1, Math.round(((skillA.masteryLevel || 1) + (skillB.masteryLevel || 1)) * 0.65)),
      powerOrigin:
        originLabelA === originLabelB ? originLabelA : `${originLabelA} × ${originLabelB}`,
      powerCategory: catA || catB,
      synergyDomains,
      isCrossDiscipline: syn.isCross,
    },
  };
}

export function buildPowerSynergyDirectorBlock(
  world: Pick<WorldConfig, 'powerTags' | 'powerSystem' | 'powerSpecs' | 'genre' | 'toneTags' | 'worldScale' | 'genreCohesion'>,
  skills: RpgSkill[] = [],
): string {
  const effectiveTags =
    world.powerTags && world.powerTags.length > 0
      ? world.powerTags
      : (world.powerSpecs || []).map((s) => s.encyclopediaId || s.name).filter(Boolean);
  const summary = buildCrossPowerSummary(effectiveTags);
  const crossSkills = skills.filter((s) => s.isCrossDiscipline);
  const lines: string[] = [];

  if (world.powerSpecs && world.powerSpecs.length > 0) {
    lines.push('- พลังที่ผู้เล่นออกแบบและกำหนดเงื่อนไขเอง (ต้องเคารพความสามารถและข้อจำกัดนี้ในทุกฉาก):');
    world.powerSpecs.forEach((spec, idx) => {
      const origin = spec.originOrActivation ? ` | ที่มา/ปลุกพลัง: ${spec.originOrActivation}` : '';
      const limit = spec.limitationOrCost ? ` | ข้อจำกัด/ราคา: ${spec.limitationOrCost}` : '';
      lines.push(`  ${idx + 1}. ${spec.name}: ${spec.description}${origin}${limit}`);
    });
  }

  if (summary.specs.length > 0) {
    lines.push(
      `- ศาสตร์พลังที่ผสานในโลกนี้: ${summary.specs.map((s) => `${s.shortLabel} (${s.primaryStat.toUpperCase()}/${s.secondaryStat.toUpperCase()})`).join(' + ')}`,
    );
  }
  if (summary.isHybrid) {
    lines.push(
      `- กฎการผสานพลังข้ามศาสตร์ (${summary.synergyLabel}): ${summary.synergyConcept} — เมื่อตัวเอกใช้ทักษะต่างศาสตร์ร่วมกัน ให้ผลลัพธ์เชิงเนื้อเรื่องและกลยุทธ์สะท้อนความเข้ากันได้จริง และเสนอ newSkill / protagonistUpdate.role ("${summary.suggestedRoleTitle}") / systemTitleUnlocked ให้สมกับพลังผสม`,
    );
  }
  if (crossSkills.length > 0) {
    lines.push(
      `- สกิลผสานข้ามศาสตร์ที่ตัวเอกมีแล้ว: ${crossSkills.slice(0, 4).map((s) => `${s.name}[${s.powerOrigin || 'Hybrid'}]`).join(', ')}`,
    );
  }

  const cohesion =
    world.genreCohesion ||
    (world.toneTags?.length
      ? synthesizeGenreCohesion(
          world.toneTags,
          world.powerSpecs?.length ? world.powerSpecs : world.powerTags || [],
          world.worldScale || 'kingdom',
        )
      : null);
  if (cohesion?.aiDirectorBlock) {
    lines.push(cohesion.aiDirectorBlock);
  }

  return lines.length > 0 ? `\n${lines.join('\n')}` : '';
}

export function evaluateCrossPowerTitleAndRole(
  rpg: RpgState,
  session: Pick<SessionState, 'arcNumber' | 'episodeNumber' | 'world'>,
): { title: SystemTitle | null; evolvedRole: string | null } {
  const existingTitles = rpg.titles || [];
  const hasTitle = (name: string) => existingTitles.some((t) => t.name === name);
  const crossSkills = rpg.skills.filter((s) => s.isCrossDiscipline);
  const summary = buildCrossPowerSummary(session.world.powerTags);
  const stamp = `ARC ${session.arcNumber} · EP.${session.episodeNumber}`;

  let title: SystemTitle | null = null;
  if (crossSkills.length >= 1 && !hasTitle('ผู้หลอมรวมข้ามศาสตร์')) {
    title = {
      id: `title-cross-power-${Date.now()}`,
      name: 'ผู้หลอมรวมข้ามศาสตร์',
      description: `ผสานศาสตร์พลังต่างขั้วเข้าด้วยกันสำเร็จ (${summary.synergyLabel})`,
      bonusLabel: 'MP Cost สกิลข้ามศาสตร์ -35%',
      unlockedAt: stamp,
    };
  } else if (crossSkills.length >= 2 && !hasTitle('จ้าวแห่งปฐมศาสตร์ผสม')) {
    title = {
      id: `title-cross-master-${Date.now()}`,
      name: 'จ้าวแห่งปฐมศาสตร์ผสม',
      description: 'ครอบครองและพัฒนาสกิลผสานข้ามศาสตร์หลายแขนงใน RPG',
      bonusLabel: 'Cross-Synergy Resonance +2',
      unlockedAt: stamp,
    };
  }

  let evolvedRole: string | null = null;
  if (crossSkills.length >= 1 && summary.isHybrid) {
    const currentRole = session.world.protagonist?.role || '';
    if (!currentRole.includes(summary.suggestedRoleTitle)) {
      const baseRole = currentRole.split('(')[0].trim();
      evolvedRole = baseRole
        ? `${baseRole} · ${summary.suggestedRoleTitle}`
        : summary.suggestedRoleTitle;
    }
  }

  return { title, evolvedRole };
}

export function pickRandomGenreMashup(count = 3): string[] {
  const buckets = [...GENRE_CATEGORIES];
  const picked: string[] = [];
  for (let i = buckets.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [buckets[i], buckets[j]] = [buckets[j], buckets[i]];
  }
  for (const cat of buckets.slice(0, count)) {
    const candidates = GENRE_ENCYCLOPEDIA.filter((g) => g.category === cat.id);
    if (candidates.length > 0) {
      const choice = candidates[Math.floor(Math.random() * candidates.length)];
      picked.push(choice.id);
    }
  }
  return picked;
}

export function pickRandomPowerMashup(count = 2): string[] {
  const buckets = [...POWER_CATEGORIES];
  const picked: string[] = [];
  for (let i = buckets.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [buckets[i], buckets[j]] = [buckets[j], buckets[i]];
  }
  for (const cat of buckets.slice(0, count)) {
    const candidates = POWER_ENCYCLOPEDIA.filter((p) => p.category === cat.id);
    if (candidates.length > 0) {
      const choice = candidates[Math.floor(Math.random() * candidates.length)];
      picked.push(choice.id);
    }
  }
  return picked;
}
