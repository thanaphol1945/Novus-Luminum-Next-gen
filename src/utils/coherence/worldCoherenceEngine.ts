import type {
  BaseFacilityId,
  SessionState,
  WorldConfig,
} from '../../types';

export type AuthorityTier =
  | 'none_commoner'
  | 'merchant_guild'
  | 'noble_house'
  | 'sovereign_ruler';

export type SettingArchetype =
  | 'medieval_fantasy'
  | 'modern_academy'
  | 'cyberpunk_scifi'
  | 'folklore_mystery'
  | 'hybrid_sandbox';

export interface SettingLabelProfile {
  overviewTitle: string;
  overviewSubtitle: string;
  treasuryLabel: string;
  taxLabel: string;
  sovereignSectionLabel: string;
  ventureSectionTitle: string;
  venturePlaceholder: string;
  ventureEmptyHint: string;
  ventureAiPromptPrefix: string;
  marriageSectionTitle: string;
  marriageButtonLabel: string;
  marriageAiButtonLabel: string;
  marriageHousePlaceholder: string;
  marriageEmptyHint: string;
  relationshipsMarriageCta: string;
  strongholdTitle: string;
  strongholdSubtitle: string;
  strongholdClaimLabel: string;
  strongholdClaimedLabel: string;
  forgeSectionTitle: string;
  forgeHeaderSubtitle: string;
  forgeRecipesTitle: string;
  forgeCraftButtonLabel: string;
  forgeEmptyStashHint: string;
  facilityNames: Record<BaseFacilityId, string>;
}

export interface RoleMilestoneRequirement {
  id: string;
  label: string;
  current: number;
  target: number;
  unit: string;
  met: boolean;
}

export interface RoleProgressionMilestone {
  currentTier: AuthorityTier;
  currentRoleTitle: string;
  nextTier: AuthorityTier;
  nextRoleTitle: string;
  summary: string;
  storyQuestAction: string;
  overallPercent: number;
  readyForPromotion: boolean;
  requirements: RoleMilestoneRequirement[];
}

export interface SessionCoherenceProfile {
  authorityTier: AuthorityTier;
  settingArchetype: SettingArchetype;
  canViewRoyalTreasury: boolean;
  canDevelopKingdomDistricts: boolean;
  canEnactRoyalDecrees: boolean;
  canManageNobleHouse: boolean;
  canEstablishBusiness: boolean;
  canPoliticalMarriage: boolean;
  canManageStronghold: boolean;
  canClaimOutpost: boolean;
  showMilestoneCard: boolean;
  labels: SettingLabelProfile;
}

export function resolveSettingArchetype(
  world?: Partial<WorldConfig> | null,
): SettingArchetype {
  if (!world) return 'medieval_fantasy';
  if (world.isStorytellerBlank || world.id === 'storyteller-fantasy') {
    return 'hybrid_sandbox';
  }
  const combined = [
    world.id || '',
    world.title || '',
    world.badge || '',
    world.genre || '',
    world.tropeCategory || '',
    world.worldBoundaries || '',
    ...(world.toneTags || []),
  ]
    .join(' ')
    .toLowerCase();

  if (/(cyberpunk|sci-fi|scifi|2099|neon|นีออน|ไซเบอร์|แฮกเกอร์|ไซไฟ|mecha|หุ่นยนต์)/.test(combined)) {
    return 'cyberpunk_scifi';
  }
  if (/(kodama|shrine|ศาลเจ้า|มิโกะ|ป่าหมอก|folk horror|spirited|คติชน|ลี้ลับ)/.test(combined)) {
    return 'folklore_mystery';
  }
  if (
    /(academy|สถาบัน|นักเรียน|โรงเรียน|นักศึกษา|college|campus)/.test(combined) &&
    !/(medieval|ราชสำนัก|ดยุก|ขุนนาง|isekai|ต่างโลก|อาณาจักร)/.test(combined)
  ) {
    return 'modern_academy';
  }
  if (
    /(zero-necromancer|ดันเจี้ยน|gate-00|ฮันเตอร์|hunter)/.test(combined) &&
    !/(ราชสำนัก|ดยุก|ขุนนาง|medieval|ยุคกลาง|อาณาจักร|kingdom)/.test(combined)
  ) {
    return 'modern_academy';
  }
  if (
    /(medieval|isekai|rofan|ราชสำนัก|ดยุก|มาร์ควิส|ขุนนาง|อาณาจักร|kingdom|ยุคกลาง|villainess|ต่างโลก)/.test(
      combined,
    )
  ) {
    return 'medieval_fantasy';
  }
  if (world.isSandbox || world.unboundCreativity) {
    return 'hybrid_sandbox';
  }
  return 'medieval_fantasy';
}

export function resolveAuthorityTier(
  session: Partial<SessionState> & { world?: Partial<WorldConfig> | null },
): AuthorityTier {
  const world: Partial<WorldConfig> = session.world || {};
  const kingdom = session.kingdom;
  const ventures = Array.isArray(session.ventures) ? session.ventures : [];
  const marriages = Array.isArray(session.marriages) ? session.marriages : [];
  const factions = session.politics?.factions || [];
  const maxStanding = factions.reduce(
    (max, f) => Math.max(max, Number(f.playerStanding) || 0),
    0,
  );
  const level = Number(session.rpg?.level) || 1;
  const roleText = `${world.protagonist?.role || ''} ${kingdom?.sovereignRank || ''}`.toLowerCase();
  const maxDistrictLv = (kingdom?.districts || []).reduce(
    (max, d) => Math.max(max, Number(d.level) || 0),
    0,
  );

  // 1. Sovereign Ruler check (explicit sovereign role OR achieved via legitimacy + domain progress)
  const hasExplicitSovereignRole =
    /(จักรพรรดิ|กษัตริย์|ราชา|ราชินี|เจ้าผู้ครอง|ผู้ปกครองสูงสุด|ประมุขอาณาจักร|emperor|empress|sovereign|monarch|king\b|queen\b)/.test(
      roleText,
    ) && !/(อดีต|ปลอม|รอการ|ไล่ล่า)/.test(roleText);

  const legitimacy = Number(kingdom?.royalLegitimacy) || 0;
  const prosperity = Number(kingdom?.prosperity) || 0;
  const earnedSovereign =
    legitimacy >= 75 && (prosperity >= 65 || maxDistrictLv >= 2 || (ventures.length >= 2 && maxStanding >= 60));

  if (hasExplicitSovereignRole || earnedSovereign) {
    return 'sovereign_ruler';
  }

  // 2. Noble House / Organization Head
  const hasNobleRole =
    /(ดยุก|แกรนด์ดยุก|มาร์ควิส|เคานต์|บารอน|บุตรี|องค์หญิง|องค์ชาย|ทายาทตระกูล|ขุนนาง|duke|marquis|noble|เจ้าสำนัก|หัวหน้าองค์กร|ผบ\.|ผู้นำตระกูล)/.test(
      roleText,
    );
  const marriedIntoPower = marriages.some((m) => m.status === 'married') && legitimacy >= 45;
  if (world.sovereignPreset === 'noble_house' || hasNobleRole || marriedIntoPower) {
    return 'noble_house';
  }

  // 3. Merchant / Guild Founder / Business Operator
  const hasMerchantRole =
    /(พ่อค้า|นายห้าง|กิลด์มาสเตอร์|ผู้ประกอบการ|เจ้าของกิจการ|หัวหน้ากิลด์|หัวหน้าหน่วย|merchant|guild master|founder|ceo|director)/.test(
      roleText,
    );
  const investmentCount = session.economy?.investments?.length || 0;
  if (
    world.sovereignPreset === 'merchant_founder' ||
    hasMerchantRole ||
    ventures.length >= 1 ||
    investmentCount >= 2 ||
    (maxStanding >= 35 && level >= 3)
  ) {
    return 'merchant_guild';
  }

  // 4. Wanderer / Student / Solo Specialist
  return 'none_commoner';
}

export function buildSettingLabels(
  archetype: SettingArchetype,
  tier: AuthorityTier,
): SettingLabelProfile {
  const isSovereign = tier === 'sovereign_ruler';
  const isNoble = tier === 'noble_house';

  if (archetype === 'cyberpunk_scifi') {
    return {
      overviewTitle: 'เครือข่ายการเงินและขั้วอำนาจองค์กร (Corporate & Syndicate Grid)',
      overviewSubtitle:
        'ค่าครองชีพ เครดิตตลาดมืด และภาษีเขตอิงตามพื้นที่ปฏิบัติการและกฎหมายความมั่นคงในปัจจุบัน',
      treasuryLabel: isSovereign
        ? 'กองทุนบริหารมหานคร (City Treasury)'
        : isNoble
          ? 'งบดุลองค์กร / ซินดิเคต (Syndicate Reserve)'
          : 'เครดิตทีมปฏิบัติการ (Squad Reserve)',
      taxLabel: 'ค่าธรรมเนียม / ภาษีเขต',
      sovereignSectionLabel: isSovereign
        ? 'การควบคุมโครงสร้างเมือง & กฤษฎีกาความมั่นคง'
        : 'เป้าหมายเลื่อนขั้นอำนาจ & เครือข่ายธุรกิจ',
      ventureSectionTitle: 'กิจการไซเบอร์และเครือข่ายข่าวกรอง (Tech & Intel Ventures)',
      venturePlaceholder: 'ชื่อกิจการ (เช่น คลินิกไซเบอร์แวร์, สำนักข่าวกรองใต้ดิน)...',
      ventureEmptyHint: 'ยังไม่มีเครือข่ายธุรกิจ — ก่อตั้งธุรกิจเทคโนโลยีหรือเครือข่ายข่าวสารได้เมื่อถึงเกณฑ์หรือผ่านเนื้อเรื่อง',
      ventureAiPromptPrefix: '*เดินทางไปตรวจสอบเซิร์ฟเวอร์และเจรจาขยายเครือข่ายธุรกิจของ',
      marriageSectionTitle: 'พันธสัญญาควบรวมเครือข่าย & คู่สัญญาตระกูลทุน',
      marriageButtonLabel: 'ยื่นพันธสัญญาเครือข่าย',
      marriageAiButtonLabel: 'เปิดฉากเจรจาพันธสัญญาใน AI',
      marriageHousePlaceholder: 'องค์กร / ตระกูลทุน...',
      marriageEmptyHint: 'ยังไม่มีพันธสัญญาควบรวมเครือข่ายกับองค์กรหรือตระกูลทุน',
      relationshipsMarriageCta: 'ทำสัญญาพันธมิตรใกล้ชิด',
      strongholdTitle: 'เซฟเฮาส์และศูนย์ปฏิบัติการ (Safehouse & Ops Hub)',
      strongholdSubtitle: 'ศูนย์ปฏิบัติการส่วนตัวและระบบสนับสนุนภารกิจในเขตเมือง',
      strongholdClaimLabel: 'ตั้งเซฟเฮาส์ที่นี่',
      strongholdClaimedLabel: 'เซฟเฮาส์หลักอยู่ที่นี่',
      forgeSectionTitle: 'อุปกรณ์ไซเบอร์แวร์ การจัดทีม และห้องแล็บปรับแต่ง (Cyberware, Squad & Lab)',
      forgeHeaderSubtitle: 'คำนวณสมรรถนะสุทธิจากค่าฐาน + อุปกรณ์ไซเบอร์ + ห้องแล็บ · ส่วนลดโมดิฟาย',
      forgeRecipesTitle: 'พิมพ์เขียวโมดิฟายและสร้างอุปกรณ์ (Cyber Modding Schematics)',
      forgeCraftButtonLabel: 'ประกอบ / โมดิฟาย',
      forgeEmptyStashHint: 'ยังไม่มีอุปกรณ์สำรองในล็อกเกอร์ ลองประกอบจากพิมพ์เขียวด้านล่าง',
      facilityNames: {
        forge: 'ห้องแล็บไซเบอร์แวร์ (Cyberware Lab)',
        guildhall: 'เครือข่ายนายหน้าข้อมูล (Data Exchange)',
        intel_bureau: 'ศูนย์ดักฟังและแฮ็ก (Netrunner Hub)',
        training_grounds: 'ห้องจำลองยุทธวิธี VR (VR Combat Sim)',
        infirmary: 'คลินิกชีวภาพ (Biomed Bay)',
      },
    };
  }

  if (archetype === 'modern_academy') {
    return {
      overviewTitle: 'ทุนดำเนินงาน สภานักเรียน และพันธมิตร (Academy Fund & Council)',
      overviewSubtitle:
        'ค่าครองชีพ กองทุนปฏิบัติการ และข้อบังคับสภาอิงตามเขตสถาบันและระดับอิทธิพลปัจจุบัน',
      treasuryLabel: isSovereign
        ? 'งบประมาณสมาคมกลาง (Association Budget)'
        : isNoble
          ? 'กองทุนหน่วย / สภา (Council Fund)'
          : 'ทุนสำรองส่วนตัว / ทีม (Ops Reserve)',
      taxLabel: 'ค่าธรรมเนียมสมาคม',
      sovereignSectionLabel: isSovereign
        ? 'อำนาจบริหารสมาคมฮันเตอร์ & ข้อบังคับกลาง'
        : 'เส้นทางเลื่อนขั้นบทบาท & กิจการสนับสนุน',
      ventureSectionTitle: 'หน่วยปฏิบัติการและกิจการสนับสนุน (Squad & Venture)',
      venturePlaceholder: 'ชื่อกลุ่ม/กิจการ (เช่น หน่วยลาดตระเวนอิสระ, ร้านอุปกรณ์ฮันเตอร์)...',
      ventureEmptyHint: 'ยังไม่มีกิจการหรือหน่วยอิสระ — สะสมชื่อเสียงและทุนเพื่อปลดล็อกหรือขออนุมัติในเนื้อเรื่อง',
      ventureAiPromptPrefix: '*เข้าไปตรวจเยี่ยมและขยายเครือข่ายสนับสนุนของ',
      marriageSectionTitle: 'พันธสัญญาร่วมสาบานและตระกูลฮันเตอร์',
      marriageButtonLabel: 'เสนอพันธสัญญาตระกูล',
      marriageAiButtonLabel: 'เปิดฉากเจรจาใน AI',
      marriageHousePlaceholder: 'หน่วย / ตระกูลฮันเตอร์...',
      marriageEmptyHint: 'ยังไม่มีพันธสัญญาร่วมสาบานระหว่างตระกูลหรือหน่วย',
      relationshipsMarriageCta: 'ทำสัญญาร่วมสาบาน',
      strongholdTitle: 'หอพักและห้องเตรียมยุทธวิธี (Quarters & Tactical Locker)',
      strongholdSubtitle: 'พื้นที่พักฟื้นและปรับแต่งอุปกรณ์ประจำหน่วยปฏิบัติการ',
      strongholdClaimLabel: 'ย้ายจุดพักหลักมาที่นี่',
      strongholdClaimedLabel: 'จุดพักหลักอยู่ที่นี่',
      forgeSectionTitle: 'ยุทโธปกรณ์ การจัดทีม และเวิร์กช็อปอักขระ (Gear, Squad & Rune Bench)',
      forgeHeaderSubtitle: 'พลังปฏิบัติการสุทธิจากค่าฐาน + อุปกรณ์ + ศูนย์สนับสนุน · ส่วนลดปรับแต่ง',
      forgeRecipesTitle: 'โต๊ะปรับแต่งอักขระและอุปกรณ์สนาม (Field Crafting Bench)',
      forgeCraftButtonLabel: 'สร้าง / ปรับแต่งอุปกรณ์',
      forgeEmptyStashHint: 'ยังไม่มีอุปกรณ์สำรองในล็อกเกอร์ ลองสร้างจากโต๊ะปรับแต่งด้านล่าง',
      facilityNames: {
        forge: 'โต๊ะปรับแต่งอักขระสนาม (Rune Workbench)',
        guildhall: 'ศูนย์รับภารกิจสมาคม (Commission Desk)',
        intel_bureau: 'ห้องวิเคราะห์คลื่นรอยแยก (Rift Recon Unit)',
        training_grounds: 'ลานฝึกจำลองการต่อสู้ (Sparring Arena)',
        infirmary: 'ห้องพยาบาลสถาบัน (Medical Bay)',
      },
    };
  }

  if (archetype === 'folklore_mystery') {
    return {
      overviewTitle: 'ปัจจัยยังชีพ ศาลเจ้า และขั้วอิทธิพลลี้ลับ (Shrine & Spirit Dynamics)',
      overviewSubtitle:
        'เสบียง วัตถุพิธี และข้อห้ามเขตอาคมอิงตามสภาพพื้นที่และอิทธิพลของวิญญาณประจำถิ่น',
      treasuryLabel: isSovereign
        ? 'คลังสมบัติเขตแดนอาคม (Domain Reserve)'
        : 'ทุนและเครื่องบรรณาการศาลเจ้า (Shrine Fund)',
      taxLabel: 'เครื่องบรรณาการเขต',
      sovereignSectionLabel: isSovereign
        ? 'การปกครองเขตอาคม & กฎพันธสัญญาโบราณ'
        : 'เส้นทางผู้พิทักษ์ & การสร้างพันธมิตรศาลเจ้า',
      ventureSectionTitle: 'เรือนพิธีและเครือข่ายการค้าลี้ลับ (Shrine & Curio Ventures)',
      venturePlaceholder: 'ชื่อกิจการ (เช่น เรือนน้ำชาป่าหมอก, ร้านเครื่องรางโบราณ)...',
      ventureEmptyHint: 'ยังไม่มีกิจการหรือเรือนพิธี — ดำเนินเรื่องเพื่อสร้างสายสัมพันธ์และรับสิทธิ์ตั้งเรือน',
      ventureAiPromptPrefix: '*แวะไปดูแลกิจการและพิธีกรรมของ',
      marriageSectionTitle: 'พันธสัญญานามจริงและสายสัมพันธ์ศาลเจ้า',
      marriageButtonLabel: 'ยื่นคำมั่นพันธสัญญา',
      marriageAiButtonLabel: 'เปิดฉากทำพันธะใน AI',
      marriageHousePlaceholder: 'ศาลเจ้า / ตระกูลผู้พิทักษ์...',
      marriageEmptyHint: 'ยังไม่มีพันธสัญญานามจริงหรือคำมั่นสายเลือด',
      relationshipsMarriageCta: 'ผูกพันธะนามจริง',
      strongholdTitle: 'เรือนพักศาลเจ้าและอาณาเขตยันต์ (Sanctuary Quarters)',
      strongholdSubtitle: 'เขตปลอดภัยสำหรับพักฟื้น ชำระล้างคำสาป และเตรียมยันต์พิธี',
      strongholdClaimLabel: 'ตั้งจุดพักเขตอาคมที่นี่',
      strongholdClaimedLabel: 'จุดพักเขตอาคมอยู่ที่นี่',
      forgeSectionTitle: 'เครื่องราง การจัดทีม และแท่นจารึกยันต์ (Talismans, Party & Altar)',
      forgeHeaderSubtitle: 'พลังรวมจากค่าฐาน + เครื่องราง + แท่นพิธี · ส่วนลดประกอบพิธี',
      forgeRecipesTitle: 'แท่นจารึกยันต์และประกอบเครื่องราง (Talisman & Curio Altar)',
      forgeCraftButtonLabel: 'จารึก / ประกอบพิธี',
      forgeEmptyStashHint: 'ยังไม่มีเครื่องรางสำรอง ลองจารึกจากแท่นพิธีด้านล่าง',
      facilityNames: {
        forge: 'แท่นจารึกยันต์อาคม (Talisman Altar)',
        guildhall: 'ศาลาแลกเปลี่ยนของลี้ลับ (Curio Exchange)',
        intel_bureau: 'หอบันทึกคติชนและวิญญาณ (Spirit Archive)',
        training_grounds: 'ลานสมาธิและฝึกจิต (Meditation Court)',
        infirmary: 'บ่อน้ำพุชำระล้าง (Purification Spring)',
      },
    };
  }

  // medieval_fantasy & hybrid_sandbox
  return {
    overviewTitle: 'ศูนย์จำลองเศรษฐกิจและการเมือง (Connected Economy & Politics)',
    overviewSubtitle:
      'ราคาสินค้าและภาษีอิงตามพื้นที่และกฎหมายที่มีผลบังคับใช้จริงในเนื้อเรื่อง',
    treasuryLabel: isSovereign
      ? 'คลังหลวงอาณาจักร (Royal Treasury)'
      : isNoble
        ? 'คลังตระกูลขุนนาง (House Treasury)'
        : 'กองทุนกิลด์ / ทุนกลุ่ม (Guild Fund)',
    taxLabel: 'อัตราภาษีพื้นที่ปัจจุบัน',
    sovereignSectionLabel: isSovereign
      ? 'การปกครองอาณาจักร · ธุรกิจ · วิวาห์การเมือง'
      : isNoble
        ? 'ตระกูลขุนนาง · ธุรกิจ · วิวาห์การเมือง'
        : 'เป้าหมายเลื่อนขั้น & เครือข่ายธุรกิจ',
    ventureSectionTitle: 'เครือข่ายธุรกิจและกิจการส่วนตัว (Business Ventures)',
    venturePlaceholder: 'ชื่อกิจการใหม่ (เช่น สมาคมโอสถแสงจันทร์)...',
    ventureEmptyHint: 'ยังไม่มีกิจการ — ก่อตั้งธุรกิจได้ทุกเมื่อ หรือดำเนินการผ่านฉากเนื้อเรื่อง AI',
    ventureAiPromptPrefix: '*เดินทางไปตรวจเยี่ยมและเจรจาขยายผลประโยชน์ทางธุรกิจของ',
    marriageSectionTitle: 'สัญญาวิวาห์การเมือง & พันธมิตรตระกูล (Political Marriages)',
    marriageButtonLabel: 'ยื่นข้อเสนอวิวาห์การเมือง',
    marriageAiButtonLabel: 'จัดฉากวิวาห์ใน AI',
    marriageHousePlaceholder: 'ตระกูล / ราชวงศ์...',
    marriageEmptyHint: 'ยังไม่มีสัญญาวิวาห์การเมือง — ยื่นข้อเสนอกับขุนนาง ตระกูลคู่แข่ง หรือเชื่อมตัวละครที่มีอยู่ได้เลย',
    relationshipsMarriageCta: 'เจรจาวิวาห์การเมือง',
    strongholdTitle: 'ฐานที่มั่นและสิ่งปลูกสร้าง (Stronghold)',
    strongholdSubtitle: 'ศูนย์บัญชาการ ผลิตยุทโธปกรณ์ และสร้างรายได้สนับสนุนการเดินทาง',
    strongholdClaimLabel: 'ตั้งฐานที่มั่นที่นี่',
    strongholdClaimedLabel: 'ฐานที่มั่นหลักอยู่ที่นี่',
    forgeSectionTitle: 'อุปกรณ์สวมใส่ การจัดทีม และโรงหลอมคราฟต์ (Gear, Party & Forge)',
    forgeHeaderSubtitle: 'ค่าพลังรวมจริงคำนวณจากฐาน + อุปกรณ์ + ฐานที่มั่น + Chronicle Perks · ส่วนลดโรงหลอม',
    forgeRecipesTitle: 'โต๊ะคราฟต์และหลอมศาสตรา (Arcane Forge Recipes)',
    forgeCraftButtonLabel: 'หลอมสร้าง / คราฟต์',
    forgeEmptyStashHint: 'ยังไม่มีอุปกรณ์สำรองในคลัง ลองหลอมสร้างจากโรงหลอมด้านล่าง',
    facilityNames: {
      forge: 'โรงหลอมและแปรธาตุ (Arcane Forge)',
      guildhall: 'หอการค้าและกิลด์ (Trade Guildhall)',
      intel_bureau: 'สำนักข่าวกรอง (Intel Bureau)',
      training_grounds: 'ลานฝึกยุทธ์ (Training Grounds)',
      infirmary: 'เรือนโอสถและฟื้นฟู (Sanctuary Infirmary)',
    },
  };
}

export function resolveSessionCoherence(
  session: Partial<SessionState> & { world?: Partial<WorldConfig> | null },
): SessionCoherenceProfile {
  const settingArchetype = resolveSettingArchetype(session.world);
  const authorityTier = resolveAuthorityTier(session);
  const labels = buildSettingLabels(settingArchetype, authorityTier);

  const world: Partial<WorldConfig> = session.world || {};
  const marriageSignalText = `${world.title || ''} ${world.genre || ''} ${world.synopsis || ''} ${(world.toneTags || []).join(' ')}`.toLowerCase();
  const hasMarriageTheme =
    /(arranged marriage|royal court|ราชสำนัก|ดยุก|ขุนนาง|villainess|harem|วิวาห์|แต่งงาน|หมั้น)/.test(
      marriageSignalText,
    );

  const canEnactRoyalDecrees = authorityTier === 'sovereign_ruler';
  const canDevelopKingdomDistricts = authorityTier === 'sovereign_ruler';
  const canManageNobleHouse =
    authorityTier === 'noble_house' || authorityTier === 'sovereign_ruler';
  const canViewRoyalTreasury =
    authorityTier === 'noble_house' || authorityTier === 'sovereign_ruler';
  const canEstablishBusiness =
    authorityTier !== 'none_commoner' || settingArchetype === 'hybrid_sandbox';
  const canPoliticalMarriage =
    authorityTier === 'sovereign_ruler' ||
    authorityTier === 'noble_house' ||
    settingArchetype === 'hybrid_sandbox' ||
    (hasMarriageTheme && authorityTier !== 'none_commoner');
  const canManageStronghold =
    authorityTier !== 'none_commoner' ||
    settingArchetype === 'hybrid_sandbox' ||
    (session.stronghold?.totalLevel || 0) >= 2;
  const canClaimOutpost = canManageStronghold;
  const showMilestoneCard = authorityTier !== 'sovereign_ruler';

  return {
    authorityTier,
    settingArchetype,
    canViewRoyalTreasury,
    canDevelopKingdomDistricts,
    canEnactRoyalDecrees,
    canManageNobleHouse,
    canEstablishBusiness,
    canPoliticalMarriage,
    canManageStronghold,
    canClaimOutpost,
    showMilestoneCard,
    labels,
  };
}

export function getNextRoleMilestone(
  session: SessionState,
  profile: SessionCoherenceProfile = resolveSessionCoherence(session),
): RoleProgressionMilestone | null {
  if (profile.authorityTier === 'sovereign_ruler') return null;

  const gold = session.economy?.wallet ?? session.rpg?.gold ?? 0;
  const currencyUnit = session.economy?.currencyName || 'G';
  const maxStanding = (session.politics?.factions || []).reduce(
    (max, f) => Math.max(max, f.playerStanding || 0),
    0,
  );
  const level = session.rpg?.level || 1;
  const venturesCount = (session.ventures || []).length;
  const marriagesCount = (session.marriages || []).filter(
    (m) => m.status === 'married' || m.status === 'betrothed',
  ).length;
  const legitimacy = session.kingdom?.royalLegitimacy || 0;
  const prosperity = session.kingdom?.prosperity || 0;
  const arch = profile.settingArchetype;

  if (profile.authorityTier === 'none_commoner') {
    const nextTitle =
      arch === 'cyberpunk_scifi'
        ? 'หัวหน้าเครือข่าย / เจ้าของกิจการใต้ดิน'
        : arch === 'modern_academy'
          ? 'หัวหน้าหน่วยปฏิบัติการอิสระ / ตัวแทนสภา'
          : arch === 'folklore_mystery'
            ? 'ผู้พิทักษ์เรือนพิธี / พันธมิตรศาลเจ้า'
            : 'ผู้ประกอบการ / หัวหน้ากิลด์ย่อย';

    const reqs: RoleMilestoneRequirement[] = [
      { id: 'gold', label: 'ทุนทรัพย์หมุนเวียน', current: gold, target: 120, unit: currencyUnit, met: gold >= 120 },
      { id: 'standing', label: 'อิทธิพลกับฝ่ายหลัก', current: maxStanding, target: 25, unit: 'แต้ม', met: maxStanding >= 25 },
      { id: 'level', label: 'ระดับความสามารถตัวเอก', current: level, target: 2, unit: 'LV', met: level >= 2 },
    ];
    const pct = Math.round(
      (reqs.reduce((s, r) => s + Math.min(1, r.current / Math.max(1, r.target)), 0) / reqs.length) * 100,
    );
    return {
      currentTier: 'none_commoner',
      currentRoleTitle: session.world.protagonist.role || 'ผู้เริ่มต้นอิสระ',
      nextTier: 'merchant_guild',
      nextRoleTitle: nextTitle,
      summary:
        'บทบาทปัจจุบันยังไม่ถึงระดับบริหารกิจการหรือออกคำสั่งปกครอง จงสะสมทุน อิทธิพล หรือสร้างชื่อเสียงในเนื้อเรื่องเพื่อปลดล็อกสิทธิ์ตั้งกิจการและฐานปฏิบัติการ',
      storyQuestAction: `*ขอคำแนะนำและวางแผนไต่เต้าจาก "${session.world.protagonist.role}" เพื่อก้าวขึ้นสู่ตำแหน่ง "${nextTitle}" ผ่านเส้นทางความร่วมมือหรือกิจการในโลกนี้*`,
      overallPercent: pct,
      readyForPromotion: reqs.every((r) => r.met),
      requirements: reqs,
    };
  }

  if (profile.authorityTier === 'merchant_guild') {
    const nextTitle =
      arch === 'cyberpunk_scifi'
        ? 'ผู้บริหารองค์กรใหญ่ / เจ้าพ่อซินดิเคต'
        : arch === 'modern_academy'
          ? 'กรรมการสภาสูง / ผู้นำตระกูลผู้ปลุกพลัง'
          : 'ผู้นำตระกูลขุนนาง / ประมุขสหพันธ์';

    const reqs: RoleMilestoneRequirement[] = [
      { id: 'ventures', label: 'กิจการที่เปิดดำเนินการ', current: venturesCount, target: 1, unit: 'แห่ง', met: venturesCount >= 1 },
      { id: 'standing', label: 'ความไว้วางใจจากฝ่ายอำนาจ', current: maxStanding, target: 45, unit: 'แต้ม', met: maxStanding >= 45 },
      { id: 'gold', label: 'ทุนสำรองขยายอำนาจ', current: gold, target: 250, unit: currencyUnit, met: gold >= 250 },
    ];
    const pct = Math.round(
      (reqs.reduce((s, r) => s + Math.min(1, r.current / Math.max(1, r.target)), 0) / reqs.length) * 100,
    );
    return {
      currentTier: 'merchant_guild',
      currentRoleTitle: session.kingdom?.sovereignRank || session.world.protagonist.role || 'ผู้ประกอบการ',
      nextTier: 'noble_house',
      nextRoleTitle: nextTitle,
      summary:
        'คุณมีสิทธิ์ทำธุรกิจและบริหารฐานปฏิบัติการแล้ว แต่ยังไม่สามารถออกกฤษฎีกาหรือเก็บภาษีอาณาจักรได้ ต้องสร้างพันธมิตรระดับสูงหรือขยับสู่ผู้นำตระกูล/องค์กรก่อน',
      storyQuestAction: `*เดินเกมการเมืองและใช้เครือข่ายธุรกิจเพื่อขอรับบรรดาศักดิ์หรือก้าวขึ้นเป็น "${nextTitle}" อย่างเป็นทางการ*`,
      overallPercent: pct,
      readyForPromotion: reqs.every((r) => r.met),
      requirements: reqs,
    };
  }

  // noble_house -> sovereign_ruler
  const nextTitle =
    arch === 'cyberpunk_scifi'
      ? 'ผู้กุมอำนาจสูงสุดแห่งมหานคร (City Sovereign)'
      : arch === 'modern_academy'
        ? 'ประธานสภาสูงสุด / ผู้บัญชาการสมาคม'
        : 'ผู้ปกครองสูงสุด / จักรพรรดิผู้สถาปนาแคว้น';

  const reqs: RoleMilestoneRequirement[] = [
    { id: 'legitimacy', label: 'ความชอบธรรมทางการเมือง', current: legitimacy, target: 75, unit: '%', met: legitimacy >= 75 },
    { id: 'prosperity', label: 'ความเจริญและความมั่นคงฐานอำนาจ', current: prosperity, target: 65, unit: '%', met: prosperity >= 65 },
    { id: 'allies', label: 'กิจการหรือพันธมิตรสมรสหนุนหลัง', current: venturesCount + marriagesCount, target: 2, unit: 'สาย', met: venturesCount + marriagesCount >= 2 },
  ];
  const pct = Math.round(
    (reqs.reduce((s, r) => s + Math.min(1, r.current / Math.max(1, r.target)), 0) / reqs.length) * 100,
  );
  return {
    currentTier: 'noble_house',
    currentRoleTitle: session.kingdom?.sovereignRank || session.world.protagonist.role || 'ผู้นำตระกูล',
    nextTier: 'sovereign_ruler',
    nextRoleTitle: nextTitle,
    summary:
      'คุณสามารถบริหารตระกูล ธุรกิจ และพันธมิตรสมรสได้เต็มที่แล้ว แต่การออกพระบรมราชโองการ เก็บภาษีแผ่นดิน และพัฒนาเขตอาณาจักรจะปลดล็อกเมื่อมีความชอบธรรมถึงเกณฑ์ผู้ปกครองสูงสุด',
    storyQuestAction: `*รวบรวมขุนนางพันธมิตรและประกาศเจตจำนงสถาปนาอำนาจสูงสุดเพื่อก้าวสู่ตำแหน่ง "${nextTitle}"*`,
    overallPercent: pct,
    readyForPromotion: reqs.every((r) => r.met),
    requirements: reqs,
  };
}

export function buildCoherenceDirectorBlock(session: SessionState): string {
  const profile = resolveSessionCoherence(session);
  const milestone = getNextRoleMilestone(session, profile);
  const tierLabels: Record<AuthorityTier, string> = {
    none_commoner: 'บุคคลทั่วไป/นักเรียน/ผู้เชี่ยวชาญอิสระ (ยังไม่มีอำนาจปกครองหรือออกกฎหมาย)',
    merchant_guild: 'ผู้ประกอบการ/หัวหน้าหน่วยย่อย (เปิดธุรกิจได้ แต่ไม่มีอำนาจออกพระราชโองการ)',
    noble_house: 'ผู้นำตระกูล/ผู้บริหารระดับสูง (เจรจาพันธมิตร/วิวาห์ได้ แต่ยังไม่ใช่องค์อธิปัตย์)',
    sovereign_ruler: 'ผู้ปกครองสูงสุด (สามารถออกกฤษฎีกา เก็บภาษี และบริหารเขตปกครองเต็มรูปแบบ)',
  };

  return [
    `[Role, Authority & Setting Coherence Guardrails]`,
    `- Setting Archetype: ${profile.settingArchetype} | Authority Tier: ${tierLabels[profile.authorityTier]}`,
    `- กฎความสมเหตุสมผลของโลก:`,
    `  * ใช้คำศัพท์ อาชีพ สกุลเงิน และสถาบันให้ตรงกับยุคสมัยของ "${profile.settingArchetype}" เสมอ (เช่น โลก Cyber/Academy ห้ามเรียกศาลากลางว่าปราสาทยุคกลาง หรือเรียกนักเรียนว่าพระราชา)`,
    profile.canEnactRoyalDecrees
      ? `  * ตัวเอกเป็นผู้ปกครองสูงสุดแล้ว สามารถออกกฤษฎีกาและพัฒนาเขตอาณาจักรได้จริง`
      : `  * ห้ามให้ตัวเอกออกพระบรมราชโองการ เก็บภาษีแผ่นดิน หรือสั่งพัฒนาเขตอาณาจักรโดยพลการเด็ดขาด เว้นแต่จะผ่านเหตุการณ์เลื่อนขั้นจริง (ส่ง kingdomDeltas เฉพาะเมื่อเกิดผลทางการเมืองตามระดับบทบาทเท่านั้น)`,
    !profile.canPoliticalMarriage
      ? `  * โลกและบทบาทนี้ไม่รองรับการวิวาห์การเมืองราชสำนัก (ห้ามส่ง marriageUpdates เว้นแต่บริบทโลกเปลี่ยนสู่ชนชั้นสูง/ขุนนางอย่างสมเหตุสมผล)`
      : `  * สามารถส่ง marriageUpdates ได้หากเกิดการเจรจาพันธมิตรสมรสในฉาก`,
    milestone
      ? `  * เป้าหมายก้าวหน้าถัดไปของตัวเอก: "${milestone.nextRoleTitle}" (ความคืบหน้า ${milestone.overallPercent}%)`
      : `  * ตัวเอกครองอำนาจสูงสุดแล้ว`,
    `- กฎการเปิดฉากต่อสู้ (Tactical Combat): ส่ง tacticalEnemyHint เฉพาะเมื่อฉากนั้นเกิดการปะทะหรือศัตรูจู่โจมตัวเอกจริงๆ เท่านั้น ห้ามส่ง tacticalEnemyHint ในฉากสนทนาปกติ งานเลี้ยง การค้า หรือฉากสงบ`,
  ].join('\n');
}
