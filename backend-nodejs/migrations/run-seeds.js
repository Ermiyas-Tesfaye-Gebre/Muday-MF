const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
const env = require('../src/config/env');

// Generates a minimal valid PNG receipt placeholder with simple striped header so admin image preview works immediately
function ensureSampleReceiptFile(filename, labelText) {
  const targetDir = path.resolve(process.cwd(), env.upload.dir);
  fs.mkdirSync(targetDir, { recursive: true });
  const fullPath = path.join(targetDir, filename);

  if (!fs.existsSync(fullPath)) {
    // Minimal clean SVG receipt rendered cleanly in <img> or <object>, saved with .svg or valid PNG
    // Let's write a valid 1x1? No, SVG is crisp if saved as .svg, OR let's generate a real crisp PNG or PDF!
    // Actually our upload validator allows JPG/PNG/WEBP/PDF. Let's generate a clean valid PDF receipt using PDFKit for sample files!
    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument({ size: 'A5', margin: 28 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    return new Promise((resolve) => {
      doc.on('end', () => {
        const buffer = Buffer.concat(chunks);
        fs.writeFileSync(fullPath, buffer);
        const hash = crypto.createHash('sha256').update(buffer).digest('hex');
        resolve({ relativePath: `${env.upload.dir}/${filename}`, hash });
      });
      doc.rect(18, 18, doc.page.width - 36, doc.page.height - 36).stroke('#0F3D2E');
      doc.fontSize(14).fillColor('#0F3D2E').text('OFFICIAL BANK DEPOSIT SLIP (SAMPLE)', { align: 'center' });
      doc.moveDown(0.5);
      doc.fontSize(10).fillColor('#333333').text('MUDAY SAVING AND CREDIT COOPERATIVE', { align: 'center' });
      doc.moveDown(1);
      doc.fontSize(10).text(labelText, { align: 'left' });
      doc.moveDown(1);
      doc.fontSize(8).fillColor('#666666').text('Digitally seeded sample bank slip for administrative verification preview.');
      doc.end();
    });
  }

  const buffer = fs.readFileSync(fullPath);
  const hash = crypto.createHash('sha256').update(buffer).digest('hex');
  return Promise.resolve({ relativePath: `${env.upload.dir}/${filename}`, hash });
}

async function seedDemoData() {
  const conn = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: env.db.database,
    charset: 'utf8mb4',
    timezone: '+03:00',
  });

  try {
    const [existingUsers] = await conn.query('SELECT COUNT(*) AS cnt FROM users');
    if (existingUsers[0].cnt > 0) {
      console.log('[seed] Users table already populated; skipping demo user/payment seed.');
      return;
    }

    console.log('[seed] Seeding demo admins, regional members, sample receipts & logs...');

    const adminHash = await bcrypt.hash('Admin@12345', 10);
    const memberHash = await bcrypt.hash('Member@12345', 10);

    const demoUsers = [
      {
        member_code: 'MS-AA-2026-000001',
        region_category_id: 1,
        role: 'SUPER_ADMIN',
        account_status: 'ACTIVE_MEMBER',
        phone_number: '+251911000001',
        email: 'admin@mudaysacco.et',
        telegram_username: '@muday_superadmin',
        telegram_chat_id: '100000001',
        preferred_language: 'en',
        password_hash: adminHash,
        first_name_en: 'Dawit',
        father_name_en: 'Tadesse',
        grandfather_name_en: 'Bekele',
        full_name_am: 'ዳዊት ታደሰ በቀለ',
        gender: 'MALE',
        national_kebele_id: 'ET-AA-0001',
        sub_city_or_zone: 'Bole Sub-City',
        woreda_kebele: 'Woreda 03',
        subscribed_share_count: 20,
        approved_share_count: 20,
        approved_share_amount_etb: 10000.0,
        approved_savings_amount_etb: 12000.0,
        monthly_saving_commitment_etb: 2000.0,
        initial_share_paid: true,
        last_paid_billing_period: '2026-12',
      },
      {
        member_code: 'MS-OR-2026-000001',
        region_category_id: 3,
        role: 'FINANCE_ADMIN',
        account_status: 'ACTIVE_MEMBER',
        phone_number: '+251911000002',
        email: 'finance@mudaysacco.et',
        telegram_username: '@muday_finance',
        telegram_chat_id: '100000002',
        preferred_language: 'am',
        password_hash: adminHash,
        first_name_en: 'Bontu',
        father_name_en: 'Regassa',
        grandfather_name_en: 'Tufa',
        full_name_am: 'ቦንቱ ረጋሳ ቱፋ',
        gender: 'FEMALE',
        national_kebele_id: 'ET-OR-0002',
        sub_city_or_zone: 'Adama City',
        woreda_kebele: 'Kebele 04',
        subscribed_share_count: 15,
        approved_share_count: 15,
        approved_share_amount_etb: 7500.0,
        approved_savings_amount_etb: 6000.0,
        monthly_saving_commitment_etb: 1500.0,
        initial_share_paid: true,
        last_paid_billing_period: '2026-12',
      },
      {
        member_code: 'MS-AA-2026-000002',
        region_category_id: 1,
        role: 'MEMBER',
        account_status: 'ACTIVE_MEMBER',
        phone_number: '+251911234567',
        email: 'abebe@mudaysacco.et',
        telegram_username: '@abebe_kebede',
        telegram_chat_id: '519044112',
        preferred_language: 'am',
        password_hash: memberHash,
        first_name_en: 'Abebe',
        father_name_en: 'Kebede',
        grandfather_name_en: 'Tessema',
        full_name_am: 'አበበ ከበደ ተሰማ',
        gender: 'MALE',
        national_kebele_id: 'ET-AA-1042',
        sub_city_or_zone: 'Bole Sub-City',
        woreda_kebele: 'Woreda 05',
        subscribed_share_count: 10,
        approved_share_count: 10,
        approved_share_amount_etb: 5000.0,
        approved_savings_amount_etb: 5000.0,
        monthly_saving_commitment_etb: 2500.0,
        initial_share_paid: true,
        last_paid_billing_period: '2026-11', // Overdue for 2026-12 or pending review
      },
      {
        member_code: 'MS-OR-2026-000002',
        region_category_id: 3,
        role: 'MEMBER',
        account_status: 'ACTIVE_MEMBER',
        phone_number: '+251912345678',
        email: 'chaltu@mudaysacco.et',
        telegram_username: '@chaltu_g',
        telegram_chat_id: '519044113',
        preferred_language: 'en',
        password_hash: memberHash,
        first_name_en: 'Chaltu',
        father_name_en: 'Gemechu',
        grandfather_name_en: 'Dabala',
        full_name_am: 'ጫልቱ ገመቹ ደበላ',
        gender: 'FEMALE',
        national_kebele_id: 'ET-OR-2088',
        sub_city_or_zone: 'East Shewa Zone (Adama)',
        woreda_kebele: 'Gadaa Kebele',
        subscribed_share_count: 12,
        approved_share_count: 12,
        approved_share_amount_etb: 6000.0,
        approved_savings_amount_etb: 4000.0,
        monthly_saving_commitment_etb: 2000.0,
        initial_share_paid: true,
        last_paid_billing_period: '2026-12',
      },
      {
        member_code: 'MS-AM-2026-000001',
        region_category_id: 4,
        role: 'MEMBER',
        account_status: 'PENDING_INITIAL_SHARE',
        phone_number: '+251913456789',
        email: 'mekdes@mudaysacco.et',
        telegram_username: '@mekdes_alemu',
        telegram_chat_id: null,
        preferred_language: 'am',
        password_hash: memberHash,
        first_name_en: 'Mekdes',
        father_name_en: 'Alemu',
        grandfather_name_en: 'Girma',
        full_name_am: 'መቅደስ አለሙ ግርማ',
        gender: 'FEMALE',
        national_kebele_id: 'ET-AM-3011',
        sub_city_or_zone: 'Bahir Dar City',
        woreda_kebele: 'Tana Sub-City',
        subscribed_share_count: 10,
        approved_share_count: 0,
        approved_share_amount_etb: 0.0,
        approved_savings_amount_etb: 0.0,
        monthly_saving_commitment_etb: 1000.0,
        initial_share_paid: false,
        last_paid_billing_period: null,
        daysAgo: 12,
      },
      {
        member_code: 'MS-AA-2026-000003',
        region_category_id: 1,
        role: 'MEMBER',
        account_status: 'PENDING_INITIAL_SHARE',
        phone_number: '+251914567890',
        email: 'samuel@mudaysacco.et',
        telegram_username: '@samuel_h',
        telegram_chat_id: '519044115',
        preferred_language: 'en',
        password_hash: memberHash,
        first_name_en: 'Samuel',
        father_name_en: 'Haile',
        grandfather_name_en: 'Mariam',
        full_name_am: 'ሳሙኤል ኃይሌ ማርያም',
        gender: 'MALE',
        national_kebele_id: 'ET-AA-4055',
        sub_city_or_zone: 'Yeka Sub-City',
        woreda_kebele: 'Woreda 08',
        subscribed_share_count: 10,
        approved_share_count: 0,
        approved_share_amount_etb: 0.0,
        approved_savings_amount_etb: 0.0,
        monthly_saving_commitment_etb: 1500.0,
        initial_share_paid: false,
        last_paid_billing_period: null,
        daysAgo: 9,
      },
      {
        member_code: 'MS-SD-2026-000001',
        region_category_id: 11,
        role: 'MEMBER',
        account_status: 'ACTIVE_MEMBER',
        phone_number: '+251915678901',
        email: 'dawit.sd@mudaysacco.et',
        telegram_username: null,
        telegram_chat_id: null,
        preferred_language: 'am',
        password_hash: memberHash,
        first_name_en: 'Bereket',
        father_name_en: 'Mathewos',
        grandfather_name_en: 'Lema',
        full_name_am: 'በረከት ማቴዎስ ለማ',
        gender: 'MALE',
        national_kebele_id: 'ET-SD-5001',
        sub_city_or_zone: 'Hawassa City',
        woreda_kebele: 'Tabor Sub-City',
        subscribed_share_count: 10,
        approved_share_count: 10,
        approved_share_amount_etb: 5000.0,
        approved_savings_amount_etb: 3000.0,
        monthly_saving_commitment_etb: 1000.0,
        initial_share_paid: true,
        last_paid_billing_period: '2026-10', // Overdue for monthly saving
      },
      {
        member_code: 'MS-DD-2026-000001',
        region_category_id: 2,
        role: 'MEMBER',
        account_status: 'ACTIVE_MEMBER',
        phone_number: '+251916789012',
        email: 'fatuma@mudaysacco.et',
        telegram_username: '@fatuma_dd',
        telegram_chat_id: '519044118',
        preferred_language: 'am',
        password_hash: memberHash,
        first_name_en: 'Fatuma',
        father_name_en: 'Ahmed',
        grandfather_name_en: 'Yusuf',
        full_name_am: 'ፋጡማ አህመድ ዩሱፍ',
        gender: 'FEMALE',
        national_kebele_id: 'ET-DD-6001',
        sub_city_or_zone: 'Sabian',
        woreda_kebele: 'Kebele 02',
        subscribed_share_count: 14,
        approved_share_count: 14,
        approved_share_amount_etb: 7000.0,
        approved_savings_amount_etb: 4500.0,
        monthly_saving_commitment_etb: 1500.0,
        initial_share_paid: true,
        last_paid_billing_period: '2026-12',
      },
      {
        member_code: 'MS-FD-2026-000001',
        region_category_id: 15,
        role: 'MEMBER',
        account_status: 'PENDING_INITIAL_SHARE',
        phone_number: '+251917890123',
        email: 'yelena.diaspora@mudaysacco.et',
        telegram_username: '@yelena_fd',
        telegram_chat_id: '519044119',
        preferred_language: 'en',
        password_hash: memberHash,
        first_name_en: 'Hanna',
        father_name_en: 'Solomon',
        grandfather_name_en: 'Worku',
        full_name_am: 'ሃና ሰለሞን ወርቁ',
        gender: 'FEMALE',
        national_kebele_id: 'ET-FD-7001',
        sub_city_or_zone: 'Diaspora Hub - Washington DC',
        woreda_kebele: 'Federal Registry',
        subscribed_share_count: 25,
        approved_share_count: 0,
        approved_share_amount_etb: 0.0,
        approved_savings_amount_etb: 0.0,
        monthly_saving_commitment_etb: 3000.0,
        initial_share_paid: false,
        last_paid_billing_period: null,
        daysAgo: 15,
      },
    ];

    const userIdsByEmail = {};
    for (const u of demoUsers) {
      const createdOffset = u.daysAgo ? `DATE_SUB(NOW(), INTERVAL ${u.daysAgo} DAY)` : 'NOW()';
      const [res] = await conn.execute(
        `INSERT INTO users (
          member_code, region_category_id, role, account_status, phone_number, email,
          telegram_username, telegram_chat_id, telegram_verified_at, password_hash, preferred_language, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ${u.telegram_chat_id ? 'NOW()' : 'NULL'}, ?, ?, ${createdOffset})`,
        [
          u.member_code,
          u.region_category_id,
          u.role,
          u.account_status,
          u.phone_number,
          u.email,
          u.telegram_username,
          u.telegram_chat_id,
          u.password_hash,
          u.preferred_language,
        ]
      );
      const userId = res.insertId;
      userIdsByEmail[u.email] = userId;

      const fullNameEn = `${u.first_name_en} ${u.father_name_en} ${u.grandfather_name_en}`;
      await conn.execute(
        `INSERT INTO member_profiles (
          user_id, first_name_en, father_name_en, grandfather_name_en, full_name_en, full_name_am,
          gender, national_kebele_id, sub_city_or_zone, woreda_kebele, subscribed_share_count,
          approved_share_count, approved_share_amount_etb, approved_savings_amount_etb,
          monthly_saving_commitment_etb, initial_share_paid, initial_share_paid_at, last_paid_billing_period
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${u.initial_share_paid ? 'NOW()' : 'NULL'}, ?)`,
        [
          userId,
          u.first_name_en,
          u.father_name_en,
          u.grandfather_name_en,
          fullNameEn,
          u.full_name_am,
          u.gender,
          u.national_kebele_id,
          u.sub_city_or_zone,
          u.woreda_kebele,
          u.subscribed_share_count,
          u.approved_share_count,
          u.approved_share_amount_etb,
          u.approved_savings_amount_etb,
          u.monthly_saving_commitment_etb,
          u.initial_share_paid,
          u.last_paid_billing_period,
        ]
      );
    }

    // Initialize member_code_sequences so subsequent registrations increment cleanly
    const seqData = [
      [1, 2026, 3],
      [2, 2026, 1],
      [3, 2026, 2],
      [4, 2026, 1],
      [11, 2026, 1],
      [15, 2026, 1],
    ];
    for (const [regId, yr, lastSeq] of seqData) {
      await conn.execute(
        `INSERT INTO member_code_sequences (region_category_id, reg_year, last_seq)
         VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE last_seq = GREATEST(last_seq, VALUES(last_seq))`,
        [regId, yr, lastSeq]
      );
    }

    // Create sample PDF receipt files
    const slip1 = await ensureSampleReceiptFile(
      'sample_abebe_initial_share.pdf',
      'Member: Abebe Kebede Tessema (MS-AA-2026-000002)\nBank: Commercial Bank of Ethiopia - Bole Medhanialem Branch\nRef: FT26301A11209\nAmount: 5,000.00 ETB (Initial Share Purchase)'
    );
    const slip2 = await ensureSampleReceiptFile(
      'sample_abebe_dec_saving.pdf',
      'Member: Abebe Kebede Tessema (MS-AA-2026-000002)\nBank: Commercial Bank of Ethiopia - Bole Medhanialem Branch\nRef: FT26336K81920\nAmount: 2,500.00 ETB (December 2026 Monthly Saving)'
    );
    const slip3 = await ensureSampleReceiptFile(
      'sample_chaltu_dec_saving.pdf',
      'Member: Chaltu Gemechu Dabala (MS-OR-2026-000002)\nBank: Awash Bank - Adama Main Branch\nRef: AW26335M44109\nAmount: 2,000.00 ETB (December 2026 Monthly Saving)'
    );
    const slip4 = await ensureSampleReceiptFile(
      'sample_fatuma_combined.pdf',
      'Member: Fatuma Ahmed Yusuf (MS-DD-2026-000001)\nBank: Dashen Bank - Dire Dawa Sabian Branch\nRef: DB26334P77012\nAmount: 3,500.00 ETB (Combined Share + Monthly Saving)'
    );

    const adminId = userIdsByEmail['admin@mudaysacco.et'];
    const abebeId = userIdsByEmail['abebe@mudaysacco.et'];
    const chaltuId = userIdsByEmail['chaltu@mudaysacco.et'];
    const fatumaId = userIdsByEmail['fatuma@mudaysacco.et'];

    const samplePayments = [
      {
        tracking: 'PAY-2026-000001',
        user_id: abebeId,
        region_id: 1,
        type: 'INITIAL_SHARE',
        period: '2026-10',
        amount: 5000.0,
        share_comp: 5000.0,
        save_comp: 0.0,
        date: '2026-10-15 10:20:00',
        loc: 'Addis Ababa - Bole Sub-City',
        bank_id: 1,
        branch: 'Commercial Bank of Ethiopia - Bole Medhanialem Branch',
        ref: 'FT26301A11209',
        file: slip1,
        orig: 'abebe_initial_share_cbe.pdf',
        status: 'APPROVED',
        verifier: adminId,
        note: 'Verified against CBE statement',
        allocs: [['INITIAL_SHARE', 5000.0, 10, '2026-10']],
      },
      {
        tracking: 'PAY-2026-000002',
        user_id: abebeId,
        region_id: 1,
        type: 'MONTHLY_SAVING',
        period: '2026-12',
        amount: 2500.0,
        share_comp: 0.0,
        save_comp: 2500.0,
        date: '2026-12-02 09:45:00',
        loc: 'Addis Ababa - Bole Sub-City',
        bank_id: 1,
        branch: 'Commercial Bank of Ethiopia - Bole Medhanialem Branch',
        ref: 'FT26336K81920',
        file: slip2,
        orig: 'abebe_dec_2026_saving.pdf',
        status: 'PENDING',
        verifier: null,
        note: null,
        allocs: [['MONTHLY_SAVING', 2500.0, 0, '2026-12']],
      },
      {
        tracking: 'PAY-2026-000003',
        user_id: chaltuId,
        region_id: 3,
        type: 'MONTHLY_SAVING',
        period: '2026-12',
        amount: 2000.0,
        share_comp: 0.0,
        save_comp: 2000.0,
        date: '2026-12-01 14:10:00',
        loc: 'Adama City',
        bank_id: 2,
        branch: 'Awash Bank - Adama Main Branch',
        ref: 'AW26335M44109',
        file: slip3,
        orig: 'chaltu_awash_dec2026.pdf',
        status: 'APPROVED',
        verifier: adminId,
        note: 'Confirmed on Awash Bank portal',
        allocs: [['MONTHLY_SAVING', 2000.0, 0, '2026-12']],
      },
      {
        tracking: 'PAY-2026-000004',
        user_id: fatumaId,
        region_id: 2,
        type: 'COMBINED_SHARE_AND_SAVING',
        period: '2026-12',
        amount: 3500.0,
        share_comp: 2000.0,
        save_comp: 1500.0,
        date: '2026-12-01 11:30:00',
        loc: 'Dire Dawa - Sabian',
        bank_id: 3,
        branch: 'Dashen Bank - Dire Dawa Sabian Branch',
        ref: 'DB26334P77012',
        file: slip4,
        orig: 'fatuma_dashen_combined.pdf',
        status: 'APPROVED',
        verifier: adminId,
        note: 'Verified 4 additional shares + Dec monthly saving',
        allocs: [
          ['ADDITIONAL_SHARE', 2000.0, 4, '2026-12'],
          ['MONTHLY_SAVING', 1500.0, 0, '2026-12'],
        ],
      },
    ];

    for (const p of samplePayments) {
      const [res] = await conn.execute(
        `INSERT INTO payments (
          payment_tracking_no, user_id, member_region_id, payment_type, billing_period,
          amount_paid_etb, share_component_etb, saving_component_etb, payment_date,
          payment_location_city, bank_id, bank_branch_name, bank_reference_no,
          receipt_file_path, receipt_original_name, receipt_mime_type, receipt_file_hash,
          verification_status, verified_by_admin_id, verified_at, admin_review_note
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'application/pdf', ?, ?, ?, ${
          p.status === 'APPROVED' ? 'NOW()' : 'NULL'
        }, ?)`,
        [
          p.tracking,
          p.user_id,
          p.region_id,
          p.type,
          p.period,
          p.amount,
          p.share_comp,
          p.save_comp,
          p.date,
          p.loc,
          p.bank_id,
          p.branch,
          p.ref,
          p.file.relativePath,
          p.orig,
          p.file.hash,
          p.status,
          p.verifier,
          p.note,
        ]
      );

      for (const [cat, amt, shares, bp] of p.allocs) {
        await conn.execute(
          `INSERT INTO payment_allocations (payment_id, allocation_category, allocated_amount_etb, allocated_share_count, billing_period)
           VALUES (?, ?, ?, ?, ?)`,
          [res.insertId, cat, amt, shares, bp]
        );
      }
    }

    await conn.execute(
      `INSERT INTO audit_logs (actor_user_id, action_type, entity_type, entity_id, summary_en, summary_am)
       VALUES (?, 'SYSTEM_SEED', 'DATABASE', 'muday_sacco', 'Seeded initial 15 regions, partner banks, demo members and sample receipts', 'መነሻ 15 ክልሎች፣ አጋር ባንኮች፣ ናሙና አባላት እና ደረሰኞች ተመዝግበዋል')`,
      [adminId]
    );

    console.log('[seed] Demo seed completed successfully.');
    console.log('[seed] Super Admin login: admin@mudaysacco.et / Admin@12345');
    console.log('[seed] Demo Member login: abebe@mudaysacco.et / Member@12345');
  } finally {
    await conn.end();
  }
}

if (require.main === module) {
  seedDemoData()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[seed] Failed:', err);
      process.exit(1);
    });
}

module.exports = { seedDemoData };
