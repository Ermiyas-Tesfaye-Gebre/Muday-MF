-- MUDAY SAVING AND CREDIT COOPERATIVE (Muday SACCO)
-- Migration 002: Seed 15 Standardized Regional Categories, Partner Banks, Bilingual Templates & Settings

INSERT INTO regional_categories
  (id, category_code, member_prefix, name_en, name_am, jurisdiction_type, capital_hub, display_order, is_active)
VALUES
  (1,  'REG-AA', 'MS-AA', 'Addis Ababa City Administration',     'አዲስ አበባ ከተማ አስተዳደር',           'CHARTERED_CITY',   'Addis Ababa',   1,  TRUE),
  (2,  'REG-DD', 'MS-DD', 'Dire Dawa City Administration',       'ድሬዳዋ ከተማ አስተዳደር',              'CHARTERED_CITY',   'Dire Dawa',     2,  TRUE),
  (3,  'REG-OR', 'MS-OR', 'Oromia Regional State',               'ኦሮሚያ ክልል',                      'REGIONAL_STATE',   'Adama / Finfinne', 3, TRUE),
  (4,  'REG-AM', 'MS-AM', 'Amhara Regional State',               'አማራ ክልል',                       'REGIONAL_STATE',   'Bahir Dar',     4,  TRUE),
  (5,  'REG-TG', 'MS-TG', 'Tigray Regional State',               'ትግራይ ክልል',                      'REGIONAL_STATE',   'Mekelle',       5,  TRUE),
  (6,  'REG-SM', 'MS-SM', 'Somali Regional State',               'ሶማሌ ክልል',                       'REGIONAL_STATE',   'Jijiga',        6,  TRUE),
  (7,  'REG-AF', 'MS-AF', 'Afar Regional State',                 'አፋር ክልል',                       'REGIONAL_STATE',   'Semera',        7,  TRUE),
  (8,  'REG-BG', 'MS-BG', 'Benishangul-Gumuz Regional State',    'ቤኒሻንጉል ጉሙዝ ክልል',              'REGIONAL_STATE',   'Assosa',        8,  TRUE),
  (9,  'REG-GM', 'MS-GM', 'Gambela Regional State',              'ጋምቤላ ክልል',                      'REGIONAL_STATE',   'Gambela',       9,  TRUE),
  (10, 'REG-HR', 'MS-HR', 'Harari Regional State',               'ሐረሪ ክልል',                       'REGIONAL_STATE',   'Harar',         10, TRUE),
  (11, 'REG-SD', 'MS-SD', 'Sidama Regional State',               'ሲዳማ ክልል',                       'REGIONAL_STATE',   'Hawassa',       11, TRUE),
  (12, 'REG-SW', 'MS-SW', 'South West Ethiopia Peoples'' Region', 'ደቡብ ምዕራብ ኢትዮጵያ ህዝቦች ክልል',     'REGIONAL_STATE',   'Bonga',         12, TRUE),
  (13, 'REG-SE', 'MS-SE', 'South Ethiopia Regional State',       'ደቡብ ኢትዮጵያ ክልል',                'REGIONAL_STATE',   'Wolaita Sodo',  13, TRUE),
  (14, 'REG-CE', 'MS-CE', 'Central Ethiopia Regional State',     'ማዕከላዊ ኢትዮጵያ ክልል',              'REGIONAL_STATE',   'Hosaina',       14, TRUE),
  (15, 'REG-FD', 'MS-FD', 'Federal / Special Zones & Diaspora',  'ፌዴራል / ልዩ ዞኖች እና ዲያስፖራ አባላት', 'SPECIAL_CATEGORY', 'Federal / Global', 15, TRUE)
ON DUPLICATE KEY UPDATE
  name_en = VALUES(name_en),
  name_am = VALUES(name_am),
  jurisdiction_type = VALUES(jurisdiction_type),
  capital_hub = VALUES(capital_hub),
  display_order = VALUES(display_order);

INSERT INTO partner_banks
  (bank_code, bank_name_en, bank_name_am, muday_account_number, is_active)
VALUES
  ('CBE',      'Commercial Bank of Ethiopia',     'የኢትዮጵያ ንግድ ባንክ',        '1000489201458', TRUE),
  ('AWASH',    'Awash Bank',                      'አዋሽ ባንክ',                '01320987451200', TRUE),
  ('DASHEN',   'Dashen Bank',                     'ዳሽን ባንክ',                '5023189402101', TRUE),
  ('BOA',      'Bank of Abyssinia',               'አቢሲኒያ ባንክ',              '88492013451', TRUE),
  ('COOP',     'Cooperative Bank of Oromia',      'የኦሮሚያ ህብረት ስራ ባንክ',      '1024000894123', TRUE),
  ('HIBRET',   'Hibret Bank',                     'ህብረት ባንክ',                '20911458902101', TRUE),
  ('NIB',      'Nib International Bank',          'ንብ ኢንተርናሽናል ባንክ',       '7000018945210', TRUE),
  ('ZEMEN',    'Zemen Bank',                      'ዘመን ባንክ',                '1031410089412', TRUE),
  ('BUNNA',    'Bunna Bank',                      'ቡና ባንክ',                  '3011200948102', TRUE),
  ('TSD',      'Tsedey Bank',                     'ፀደይ ባንክ',                '1012894501201', TRUE),
  ('TELEBIRR', 'Telebirr Merchant Deposit',       'ቴሌብር',                    'MSACCO-884210', TRUE),
  ('CBE_BIRR', 'CBE Birr Mobile Banking',         'ሲቢኢ ብር',                  'MSACCO-CBE-4410', TRUE)
ON DUPLICATE KEY UPDATE
  bank_name_en = VALUES(bank_name_en),
  bank_name_am = VALUES(bank_name_am),
  muday_account_number = VALUES(muday_account_number);

INSERT INTO notification_templates
  (template_code, obligation_type, title_en, title_am, subject_en, subject_am, body_en, body_am)
VALUES
  (
    'TPL_INITIAL_SHARE_REMINDER',
    'UNPAID_INITIAL_SHARE',
    'Initial Share Payment Reminder',
    'የመጀመሪያ አክሲዮን ክፍያ ማስታወሻ',
    'Action Required: Complete Your Initial Share Purchase - MUDAY SAVING AND CREDIT COOPERATIVE',
    'የመጀመሪያ አክሲዮን ክፍያ ማስታወሻ - ሙዳይ ብድር እና ቁጠባ ህ/ስ/ማ',
    'Dear {{member_name_en}} (Member ID: {{member_code}} | Category: {{region_name_en}}), thank you for registering with MUDAY SAVING AND CREDIT COOPERATIVE. Please complete your pending {{payment_type_en}} ({{amount_due_etb}} ETB) at any partner bank branch and upload your payment receipt, bank name, branch, location, and payment date via your account at {{portal_url}}.',
    'ውድ {{member_name_am}} (የአባልነት መለያ፡ {{member_code}} | ምድብ፡ {{region_name_am}})፣ በሙዳይ ብድር እና ቁጠባ ኃላፊነቱ የተወሰነ የህብረት ስራ ማህበር በመመዝገብዎ እናመሰግናለን። የአባልነትዎን የመጀመሪያ አክሲዮን ክፍያ ({{amount_due_etb}} ብር) በባንክ ከከፈሉ በኋላ የከፈሉበትን ደረሰኝ፣ ባንክ፣ ቅርንጫፍ እና ቀን በድረ-ገጻችን {{portal_url}} ላይ በመግባት እንዲያሳውቁ በአክብሮት እናስታውሳለን።'
  ),
  (
    'TPL_MONTHLY_SAVING_REMINDER',
    'OVERDUE_MONTHLY_SAVING',
    'Monthly Compulsory Savings Reminder',
    'የወርሃዊ መደበኛ ቁጠባ ማስታወሻ',
    'Monthly Savings Reminder ({{billing_month}}) - MUDAY SAVING AND CREDIT COOPERATIVE',
    'የ{{billing_month}} ወርሃዊ ቁጠባ ማስታወሻ - ሙዳይ ብድር እና ቁጠባ ህ/ስ/ማ',
    'Dear {{member_name_en}} (Member ID: {{member_code}} | Category: {{region_name_en}}), this is a friendly reminder to deposit your monthly savings contribution ({{amount_due_etb}} ETB) for {{billing_month}} at any partner bank branch and submit your deposit receipt at {{portal_url}}.',
    'ውድ {{member_name_am}} (የአባልነት መለያ፡ {{member_code}} | ምድብ፡ {{region_name_am}})፣ የ{{billing_month}} ወርሃዊ መደበኛ ቁጠባዎን ({{amount_due_etb}} ብር) በአጋር ባንኮች ገቢ አድርገው ደረሰኝዎን በ{{portal_url}} ላይ እንዲያስገቡ በአክብሮት እናስታውሳለን።'
  ),
  (
    'TPL_RECEIPT_APPROVED',
    'RECEIPT_APPROVED',
    'Payment Receipt Approved',
    'የክፍያ ደረሰኝዎ ጸድቋል',
    'Payment Verified & Approved ({{tracking_no}}) - MUDAY SAVING AND CREDIT COOPERATIVE',
    'የክፍያ ደረሰኝዎ ተረጋግጦ ጸድቋል ({{tracking_no}}) - ሙዳይ ብድር እና ቁጠባ ህ/ስ/ማ',
    'Dear {{member_name_en}} ({{member_code}}), your {{payment_type_en}} receipt of {{amount_due_etb}} ETB (Tracking: {{tracking_no}}) has been verified and approved. Download your official cooperative receipt at {{portal_url}}.',
    'ውድ {{member_name_am}} ({{member_code}})፣ ያስገቡት የ{{amount_due_etb}} ብር {{payment_type_am}} ደረሰኝ (መለያ፡ {{tracking_no}}) ተረጋግጦ ጸድቋል። ኦፊሴላዊ ደረሰኝዎን {{portal_url}} ላይ ማውረድ ይችላሉ።'
  ),
  (
    'TPL_RECEIPT_REJECTED',
    'RECEIPT_REJECTED',
    'Payment Receipt Requires Correction',
    'የክፍያ ደረሰኝ ማስተካከያ ያስፈልገዋል',
    'Receipt Resubmission Needed ({{tracking_no}}) - MUDAY SAVING AND CREDIT COOPERATIVE',
    'የክፍያ ደረሰኝዎ ውድቅ ተደርጓል ({{tracking_no}}) - ሙዳይ ብድር እና ቁጠባ ህ/ስ/ማ',
    'Dear {{member_name_en}} ({{member_code}}), your payment submission ({{tracking_no}}) was not approved. Reason: {{review_note}}. Please log in to {{portal_url}} and submit a corrected receipt.',
    'ውድ {{member_name_am}} ({{member_code}})፣ ያስገቡት የክፍያ ደረሰኝ ({{tracking_no}}) አልጸደቀም። ምክንያት፡ {{review_note}}። እባክዎ {{portal_url}} ላይ በመግባት ትክክለኛውን ደረሰኝ በድጋሚ ያስገቡ።'
  ),
  (
    'TPL_GENERAL_NOTICE',
    'GENERAL_NOTICE',
    'Cooperative General Notice',
    'የማህበሩ አጠቃላይ ማሳወቂያ',
    'Announcement from MUDAY SAVING AND CREDIT COOPERATIVE',
    'ከሙዳይ ብድር እና ቁጠባ ህ/ስ/ማ የተላከ ማሳወቂያ',
    'Dear {{member_name_en}} ({{member_code}} | {{region_name_en}}), {{custom_note}} Visit {{portal_url}} for details.',
    'ውድ {{member_name_am}} ({{member_code}} | {{region_name_am}})፣ {{custom_note}} ለዝርዝር መረጃ {{portal_url}} ይጎብኙ።'
  )
ON DUPLICATE KEY UPDATE
  title_en = VALUES(title_en),
  title_am = VALUES(title_am),
  subject_en = VALUES(subject_en),
  subject_am = VALUES(subject_am),
  body_en = VALUES(body_en),
  body_am = VALUES(body_am);

INSERT INTO system_settings
  (setting_key, setting_value, value_type, description_en, description_am)
VALUES
  ('org_name_en', 'MUDAY SAVING AND CREDIT COOPERATIVE', 'STRING', 'Official cooperative name in English', 'የህብረት ስራ ማህበሩ ኦፊሴላዊ የእንግሊዝኛ ስም'),
  ('org_name_am', 'ሙዳይ ብድር እና ቁጠባ ኃላፊነቱ የተወሰነ የህብረት ስራ ማህበር', 'STRING', 'Official cooperative name in Amharic', 'የህብረት ስራ ማህበሩ ኦፊሴላዊ የአማርኛ ስም'),
  ('share_unit_price_etb', '500.00', 'NUMBER', 'Par value of one cooperative share in ETB', 'የአንድ አክሲዮን ዋጋ በብር'),
  ('min_initial_shares', '10', 'NUMBER', 'Minimum shares required to activate membership', 'አባልነትን ለማንቃት የሚያስፈልገው ዝቅተኛ የአክሲዮን ብዛት'),
  ('default_monthly_saving_etb', '1000.00', 'NUMBER', 'Default monthly compulsory saving amount in ETB', 'መደበኛ ወርሃዊ የቁጠባ መጠን በብር'),
  ('monthly_due_day', '10', 'NUMBER', 'Monthly savings due day of the month', 'የወርሃዊ ቁጠባ የመጨረሻ የክፍያ ቀን'),
  ('initial_share_grace_days', '7', 'NUMBER', 'Days after registration before initial share reminder flags', 'ከምዝገባ በኋላ የመጀመሪያ አክሲዮን ማስታወሻ የሚጀምርበት ቀናት'),
  ('auto_reminders_enabled', 'true', 'BOOLEAN', 'Enable scheduled daily delinquency reminders', 'በየቀኑ በራስ-ሰር የክፍያ ማስታወሻ እንዲላክ አንቃ'),
  ('reminder_throttle_hours', '24', 'NUMBER', 'Minimum hours between bulk reminders for the same obligation', 'በተደጋጋሚ ማሳወቂያዎች መካከል ያለው ዝቅተኛ የሰዓት ልዩነት'),
  ('support_phone', '+251-11-667-8900', 'STRING', 'Official cooperative support phone', 'የማህበሩ የድጋፍ ስልክ ቁጥር'),
  ('support_email', 'support@mudaysacco.et', 'STRING', 'Official cooperative support email', 'የማህበሩ የድጋፍ ኢሜይል'),
  ('telegram_channel_url', 'https://t.me/MudaySaccoOfficial', 'STRING', 'Official Telegram channel URL', 'የማህበሩ ኦፊሴላዊ ቴሌግራም ቻናል')
ON DUPLICATE KEY UPDATE
  description_en = VALUES(description_en),
  description_am = VALUES(description_am);
