-- =====================================================================
--  CONTACT MANAGEMENT SYSTEM  |  DBMS Mini Project  |  MySQL 8.0.16+
--  Entities : User, Contact, Category   (approved ER diagram, unchanged)
--  Run with : mysql -u root -p < contact_management_system.sql
--  NOTE     : Triggers/procedures use DELIMITER, so run this file with the
--             mysql CLI or MySQL Workbench (not as one string via mysql2).
-- =====================================================================

DROP DATABASE IF EXISTS contact_management_system;
CREATE DATABASE contact_management_system
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE contact_management_system;

-- =====================================================================
-- 1. TABLES
-- =====================================================================

CREATE TABLE `User` (
  user_id     INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  name        VARCHAR(100)  NOT NULL,
  email       VARCHAR(150)  NOT NULL,
  password    VARCHAR(255)  NOT NULL,              -- bcrypt hash, never plain text
  created_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_user        PRIMARY KEY (user_id),
  CONSTRAINT uq_user_email  UNIQUE (email),
  CONSTRAINT chk_user_email CHECK (email REGEXP '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$')
) ENGINE=InnoDB;

CREATE TABLE Category (
  category_id    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_name  VARCHAR(50)  NOT NULL,
  CONSTRAINT pk_category      PRIMARY KEY (category_id),
  CONSTRAINT uq_category_name UNIQUE (category_name)
) ENGINE=InnoDB;

-- phone is VARCHAR(15) so a trigger can accept "+91 98xxx-xxxxx" style input
-- and normalise it; the CHECK still guarantees a clean 10-digit Indian mobile.
CREATE TABLE Contact (
  contact_id   INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  name         VARCHAR(100)  NOT NULL,
  phone        VARCHAR(15)   NOT NULL,
  email        VARCHAR(150)  NULL,
  address      VARCHAR(255)  NULL,
  notes        TEXT          NULL,
  created_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  user_id      INT UNSIGNED  NOT NULL,
  category_id  INT UNSIGNED  NOT NULL,
  CONSTRAINT pk_contact PRIMARY KEY (contact_id),
  CONSTRAINT uq_user_phone UNIQUE (user_id, phone),
  CONSTRAINT chk_contact_phone CHECK (phone REGEXP '^[6-9][0-9]{9}$'),
  CONSTRAINT chk_contact_email CHECK (email IS NULL OR
      email REGEXP '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$'),
  CONSTRAINT fk_contact_user     FOREIGN KEY (user_id)     REFERENCES `User`(user_id)
      ON DELETE CASCADE  ON UPDATE CASCADE,
  CONSTRAINT fk_contact_category FOREIGN KEY (category_id) REFERENCES Category(category_id)
      ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- =====================================================================
-- 2. INDEXES  (prove the speed-up with EXPLAIN, see section 9)
-- =====================================================================
CREATE INDEX idx_contact_user_name    ON Contact (user_id, name);
CREATE INDEX idx_contact_category     ON Contact (category_id);
CREATE INDEX idx_contact_user_created ON Contact (user_id, created_at);
CREATE INDEX idx_contact_email        ON Contact (user_id, email);
CREATE FULLTEXT INDEX ft_contact_search ON Contact (name, address, notes);

-- =====================================================================
-- 3. TRIGGERS
-- =====================================================================
DELIMITER $$

-- 3.1 Clean User data before insert/update
CREATE TRIGGER trg_user_before_insert BEFORE INSERT ON `User`
FOR EACH ROW
BEGIN
  SET NEW.name  = TRIM(NEW.name);
  SET NEW.email = LOWER(TRIM(NEW.email));
END$$

CREATE TRIGGER trg_user_before_update BEFORE UPDATE ON `User`
FOR EACH ROW
BEGIN
  SET NEW.name  = TRIM(NEW.name);
  SET NEW.email = LOWER(TRIM(NEW.email));
END$$

-- 3.2 Normalise Contact data before insert
--     "+91 98260-12345", "098260 12345", "91 9826012345"  ->  "9826012345"
CREATE TRIGGER trg_contact_before_insert BEFORE INSERT ON Contact
FOR EACH ROW
BEGIN
  SET NEW.name  = TRIM(NEW.name);
  SET NEW.phone = REPLACE(REPLACE(REPLACE(TRIM(NEW.phone), ' ', ''), '-', ''), '+', '');
  IF CHAR_LENGTH(NEW.phone) = 12 AND LEFT(NEW.phone, 2) = '91' THEN
    SET NEW.phone = RIGHT(NEW.phone, 10);
  ELSEIF CHAR_LENGTH(NEW.phone) = 11 AND LEFT(NEW.phone, 1) = '0' THEN
    SET NEW.phone = RIGHT(NEW.phone, 10);
  END IF;
  IF NEW.email IS NOT NULL THEN
    SET NEW.email = NULLIF(LOWER(TRIM(NEW.email)), '');
  END IF;
END$$

-- 3.3 Same normalisation on update
CREATE TRIGGER trg_contact_before_update BEFORE UPDATE ON Contact
FOR EACH ROW
BEGIN
  SET NEW.name  = TRIM(NEW.name);
  SET NEW.phone = REPLACE(REPLACE(REPLACE(TRIM(NEW.phone), ' ', ''), '-', ''), '+', '');
  IF CHAR_LENGTH(NEW.phone) = 12 AND LEFT(NEW.phone, 2) = '91' THEN
    SET NEW.phone = RIGHT(NEW.phone, 10);
  ELSEIF CHAR_LENGTH(NEW.phone) = 11 AND LEFT(NEW.phone, 1) = '0' THEN
    SET NEW.phone = RIGHT(NEW.phone, 10);
  END IF;
  IF NEW.email IS NOT NULL THEN
    SET NEW.email = NULLIF(LOWER(TRIM(NEW.email)), '');
  END IF;
END$$

-- 3.4 Friendly error when deleting a category that still has contacts
--     (the RESTRICT foreign key blocks it anyway; this gives a clear message)
CREATE TRIGGER trg_category_before_delete BEFORE DELETE ON Category
FOR EACH ROW
BEGIN
  DECLARE v_count INT;
  SELECT COUNT(*) INTO v_count FROM Contact WHERE category_id = OLD.category_id;
  IF v_count > 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Cannot delete category: contacts are still assigned to it';
  END IF;
END$$

DELIMITER ;

-- =====================================================================
-- 4. VIEWS
-- =====================================================================

-- 4.1 Contact + Category + User in one place (password is NOT exposed)
CREATE VIEW v_contact_details AS
SELECT c.contact_id, c.name, c.phone, c.email, c.address, c.notes,
       c.created_at, c.updated_at,
       cat.category_id, cat.category_name,
       u.user_id, u.name AS owner_name
FROM Contact  c
JOIN Category cat ON cat.category_id = c.category_id
JOIN `User`   u   ON u.user_id       = c.user_id;

-- 4.2 Contacts per category for each user
CREATE VIEW v_category_stats AS
SELECT c.user_id, cat.category_id, cat.category_name,
       COUNT(*)          AS total_contacts,
       MAX(c.created_at) AS last_added
FROM Contact c
JOIN Category cat ON cat.category_id = c.category_id
GROUP BY c.user_id, cat.category_id, cat.category_name;

-- 4.3 Contacts added per month for each user
CREATE VIEW v_monthly_additions AS
SELECT user_id,
       DATE_FORMAT(created_at, '%Y-%m') AS month_year,
       COUNT(*) AS contacts_added
FROM Contact
GROUP BY user_id, DATE_FORMAT(created_at, '%Y-%m');

-- 4.4 Duplicate detection: same e-mail used by 2+ contacts of one user
--     (same phone is already impossible because of uq_user_phone)
CREATE VIEW v_duplicate_emails AS
SELECT user_id, email,
       COUNT(*)                                   AS duplicate_count,
       GROUP_CONCAT(contact_id ORDER BY contact_id) AS contact_ids,
       GROUP_CONCAT(name ORDER BY contact_id SEPARATOR ' | ') AS names
FROM Contact
WHERE email IS NOT NULL
GROUP BY user_id, email
HAVING COUNT(*) > 1;

-- =====================================================================
-- 5. STORED PROCEDURES
-- =====================================================================
DELIMITER $$

-- 5.1 Add a contact (triggers clean the data, constraints validate it)
CREATE PROCEDURE sp_add_contact(
  IN p_user_id     INT UNSIGNED,
  IN p_name        VARCHAR(100),
  IN p_phone       VARCHAR(15),
  IN p_email       VARCHAR(150),
  IN p_address     VARCHAR(255),
  IN p_notes       TEXT,
  IN p_category_id INT UNSIGNED
)
BEGIN
  INSERT INTO Contact (name, phone, email, address, notes, user_id, category_id)
  VALUES (p_name, p_phone, NULLIF(p_email, ''), NULLIF(p_address, ''),
          NULLIF(p_notes, ''), p_user_id, p_category_id);
  SELECT LAST_INSERT_ID() AS new_contact_id;
END$$

-- 5.2 Combined search + filters + sort + pagination (one call does it all)
--     Pass NULL for any filter you do not want to apply.
--       p_keyword      : matches name / phone / email / address
--       p_category_id  : filter by category
--       p_letter       : first letter of name (A-Z bar)
--       p_email_domain : e.g. 'gmail.com'
--       p_missing      : 'email' | 'address' | 'notes'
--       p_from/p_to    : date range on created_at
--       p_sort         : name_asc | name_desc | newest | oldest | updated
CREATE PROCEDURE sp_search_contacts(
  IN p_user_id      INT UNSIGNED,
  IN p_keyword      VARCHAR(100),
  IN p_category_id  INT UNSIGNED,
  IN p_letter       CHAR(1),
  IN p_email_domain VARCHAR(100),
  IN p_missing      VARCHAR(10),
  IN p_from         DATE,
  IN p_to           DATE,
  IN p_sort         VARCHAR(10),
  IN p_limit        INT,
  IN p_offset       INT
)
BEGIN
  SELECT c.contact_id, c.name, c.phone, c.email, c.address, c.notes,
         c.created_at, c.updated_at, cat.category_id, cat.category_name,
         COUNT(*) OVER () AS total_rows            -- total matches, for pagination
  FROM Contact c
  JOIN Category cat ON cat.category_id = c.category_id
  WHERE c.user_id = p_user_id
    AND (p_keyword IS NULL OR p_keyword = ''
         OR c.name    LIKE CONCAT('%', p_keyword, '%')
         OR c.phone   LIKE CONCAT('%', p_keyword, '%')
         OR c.email   LIKE CONCAT('%', p_keyword, '%')
         OR c.address LIKE CONCAT('%', p_keyword, '%'))
    AND (p_category_id  IS NULL OR c.category_id = p_category_id)
    AND (p_letter       IS NULL OR p_letter = '' OR c.name LIKE CONCAT(p_letter, '%'))
    AND (p_email_domain IS NULL OR p_email_domain = ''
         OR c.email LIKE CONCAT('%@', p_email_domain))
    AND (p_missing IS NULL OR p_missing = ''
         OR (p_missing = 'email'   AND c.email   IS NULL)
         OR (p_missing = 'address' AND c.address IS NULL)
         OR (p_missing = 'notes'   AND c.notes   IS NULL))
    AND (p_from IS NULL OR c.created_at >= p_from)
    AND (p_to   IS NULL OR c.created_at <  DATE_ADD(p_to, INTERVAL 1 DAY))
  ORDER BY
    CASE WHEN p_sort = 'name_desc' THEN c.name END DESC,
    CASE WHEN p_sort = 'newest'    THEN c.created_at END DESC,
    CASE WHEN p_sort = 'oldest'    THEN c.created_at END ASC,
    CASE WHEN p_sort = 'updated'   THEN c.updated_at END DESC,
    c.name ASC                                      -- default / tie-breaker
  LIMIT p_limit OFFSET p_offset;
END$$

-- 5.3 Dashboard numbers for one user (returns 4 result sets)
CREATE PROCEDURE sp_dashboard(IN p_user_id INT UNSIGNED)
BEGIN
  -- (1) totals
  SELECT COUNT(*)                                                  AS total_contacts,
         SUM(created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY))        AS added_last_7_days,
         SUM(email   IS NULL)                                      AS without_email,
         COUNT(DISTINCT category_id)                               AS categories_used
  FROM Contact WHERE user_id = p_user_id;

  -- (2) contacts per category
  SELECT category_name, total_contacts
  FROM v_category_stats
  WHERE user_id = p_user_id
  ORDER BY total_contacts DESC;

  -- (3) contacts added per month
  SELECT month_year, contacts_added
  FROM v_monthly_additions
  WHERE user_id = p_user_id
  ORDER BY month_year;

  -- (4) top category
  SELECT category_name, total_contacts AS top_category_count
  FROM v_category_stats
  WHERE user_id = p_user_id
  ORDER BY total_contacts DESC, category_name
  LIMIT 1;
END$$

-- 5.4 Merge two duplicate contacts inside ONE TRANSACTION
--     Keeps p_keep_id, fills its empty fields from p_remove_id, joins notes,
--     then deletes p_remove_id. Any failure -> ROLLBACK, nothing changes.
CREATE PROCEDURE sp_merge_contacts(
  IN p_user_id   INT UNSIGNED,
  IN p_keep_id   INT UNSIGNED,
  IN p_remove_id INT UNSIGNED
)
BEGIN
  DECLARE v_found INT DEFAULT 0;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF p_keep_id = p_remove_id THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Choose two different contacts to merge';
  END IF;

  START TRANSACTION;

  SELECT COUNT(*) INTO v_found
  FROM Contact
  WHERE user_id = p_user_id AND contact_id IN (p_keep_id, p_remove_id);

  IF v_found <> 2 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Both contacts must exist and belong to this user';
  END IF;

  UPDATE Contact k
  JOIN   Contact r ON r.contact_id = p_remove_id
  SET k.email   = COALESCE(k.email,   r.email),
      k.address = COALESCE(k.address, r.address),
      k.notes   = CASE
                    WHEN k.notes IS NULL THEN r.notes
                    WHEN r.notes IS NULL THEN k.notes
                    ELSE CONCAT(k.notes, ' | ', r.notes)
                  END
  WHERE k.contact_id = p_keep_id AND k.user_id = p_user_id;

  DELETE FROM Contact WHERE contact_id = p_remove_id AND user_id = p_user_id;

  COMMIT;
  SELECT 'Contacts merged successfully' AS message;
END$$

DELIMITER ;

-- =====================================================================
-- 6. SAMPLE DATA
-- =====================================================================

INSERT INTO Category (category_name) VALUES
  ('Family'), ('Friends'), ('Work'), ('College'), ('Emergency'), ('Services'), ('Others');

-- Demo login for BOTH users -> password:  Password@123   (real bcrypt hash)
INSERT INTO `User` (name, email, password, created_at) VALUES
  ('Aarav Mehta',  'aarav@example.com', '$2b$10$V8IydrryKoHuYbizW6tpPuCujaYqh07DT1gd/hghvETB3l2Cxh1S6', '2026-07-01 10:00:00'),
  ('Priya Verma',  'priya@example.com', '$2b$10$V8IydrryKoHuYbizW6tpPuCujaYqh07DT1gd/hghvETB3l2Cxh1S6', '2026-07-05 11:30:00');

-- User 1 (Aarav): 32 contacts spread over several months
-- category ids: 1 Family, 2 Friends, 3 Work, 4 College, 5 Emergency, 6 Services, 7 Others
INSERT INTO Contact (name, phone, email, address, notes, created_at, user_id, category_id) VALUES
 ('Rajesh Mehta',      '9826010001', 'rajesh.mehta@gmail.com',  'Arera Colony, Bhopal, MP',       'Father',                          '2026-07-02 09:00:00', 1, 1),
 ('Sunita Mehta',      '9826010002', 'sunita.mehta@gmail.com',  'Arera Colony, Bhopal, MP',       'Mother',                          '2026-07-02 09:05:00', 1, 1),
 ('Neha Mehta',        '9826010003', NULL,                      'Indore, MP',                     'Elder sister',                    '2026-07-02 09:10:00', 1, 1),
 ('Mohit Sharma',      '9425020004', 'mohit.sharma@gmail.com',  'MP Nagar, Bhopal',               'Best friend since school',        '2026-07-10 18:20:00', 1, 2),
 ('Ankit Verma',       '9425020005', 'ankit.verma@yahoo.com',   'Jabalpur, MP',                   NULL,                              '2026-07-12 20:00:00', 1, 2),
 ('Sneha Joshi',       '8827030006', 'sneha.joshi@gmail.com',   'Kolar Road, Bhopal',             'Study partner',                   '2026-07-15 14:00:00', 1, 2),
 ('Rohan Patel',       '7000040007', 'rohan.patel@outlook.com', 'Ahmedabad, Gujarat',             'Met at hackathon',                '2026-08-01 12:00:00', 1, 2),
 ('Kavya Nair',        '9893050008', 'kavya.nair@gmail.com',    NULL,                             'Cousin',                          '2026-08-03 16:30:00', 1, 1),
 ('Vikram Singh',      '9755060009', 'vikram.singh@infosys.com','Pune, Maharashtra',              'Team lead',                       '2026-08-05 10:15:00', 1, 3),
 ('Pooja Agarwal',     '9926070010', 'pooja.agarwal@tcs.com',   'Indore, MP',                     'HR contact',                      '2026-08-07 11:00:00', 1, 3),
 ('Amit Tiwari',       '9300080011', 'amit.tiwari@wipro.com',   'Noida, UP',                      'Mentor',                          '2026-08-10 17:45:00', 1, 3),
 ('Deepak Choudhary',  '8602090012', NULL,                      'Bhopal',                         NULL,                              '2026-08-12 13:10:00', 1, 3),
 ('Prof. R. K. Saxena','9425100013', 'rk.saxena@lnct.ac.in',    'LNCT Campus, Bhopal',            'DBMS faculty',                    '2026-08-20 09:30:00', 1, 4),
 ('Prof. Meena Gupta', '9425100014', 'meena.gupta@lnct.ac.in',  'LNCT Campus, Bhopal',            'Mini project guide',              '2026-08-20 09:35:00', 1, 4),
 ('Harsh Dubey',       '7415110015', 'harsh.dubey@gmail.com',   'LNCT Hostel, Bhopal',            'Project teammate',                '2026-09-01 19:00:00', 1, 4),
 ('Ishita Rao',        '9617120016', 'ishita.rao@gmail.com',    'Kolar, Bhopal',                  'Project teammate',                '2026-09-01 19:05:00', 1, 4),
 ('Nikhil Yadav',      '8989130017', 'nikhil.yadav@gmail.com',  'Bhopal',                         'Project teammate',                '2026-09-02 08:40:00', 1, 4),
 ('Police Control Room','7552140018', NULL,                     'Bhopal',                         'Emergency helpline',              '2026-09-05 10:00:00', 1, 5),
 ('Ambulance Service', '9109150019', NULL,                      'Bhopal',                         'Emergency',                       '2026-09-05 10:05:00', 1, 5),
 ('Dr. Anil Kapoor',   '9826160020', 'dr.kapoor@clinic.in',     'Hamidia Road, Bhopal',           'Family doctor',                   '2026-09-06 12:00:00', 1, 5),
 ('Ramesh Electrician','9770170021', NULL,                      'Arera Colony, Bhopal',           'Available evenings',              '2026-09-18 15:00:00', 1, 6),
 ('Sharma Tailors',    '9407180022', NULL,                      'New Market, Bhopal',             NULL,                              '2026-09-20 16:00:00', 1, 6),
 ('Gas Agency',        '9301190023', 'gasagency.bpl@gmail.com', 'Hoshangabad Road, Bhopal',       'LPG booking',                     '2026-10-02 10:00:00', 1, 6),
 ('Zomato Support',    '8800200024', NULL,                      NULL,                             NULL,                              '2026-10-05 21:00:00', 1, 7),
 ('Tarun Malhotra',    '9111210025', 'tarun.malhotra@gmail.com','Delhi',                          'Internship referral',             '2026-10-12 11:20:00', 1, 3),
 ('Simran Kaur',       '9584220026', 'simran.kaur@gmail.com',   'Chandigarh',                     'Met at IIT event',                '2026-10-20 18:00:00', 1, 2),
 ('Arjun Reddy',       '9000230027', 'arjun.reddy@gmail.com',   'Hyderabad, Telangana',           'Hackathon judge',                 '2026-11-03 13:00:00', 1, 3),
 ('Divya Menon',       '8281240028', 'divya.menon@gmail.com',   'Kochi, Kerala',                  NULL,                              '2026-11-10 09:45:00', 1, 2),
 ('Yash Jain',         '9876250029', 'yash.jain@gmail.com',     'Indore',                         'Gym partner',                     '2026-11-18 07:30:00', 1, 2),
 ('Mohit S.',          '9425260030', 'mohit.sharma@gmail.com',  NULL,                             'Second number of Mohit',          '2026-11-25 20:10:00', 1, 2),  -- duplicate e-mail on purpose (demo for duplicate detection / merge)
 ('Sanjay Bhargava',   '9926270031', 'sanjay.b@gmail.com',      'Ujjain, MP',                     'Uncle',                           '2026-12-02 10:00:00', 1, 1),
 ('Rahul Dev',         '7000280032', 'rahul.dev@gmail.com',     'Bhopal',                         'Placement cell coordinator',      '2026-12-07 15:30:00', 1, 4);

-- User 2 (Priya): shows that each user only sees their own data
INSERT INTO Contact (name, phone, email, address, notes, created_at, user_id, category_id) VALUES
 ('Mahesh Verma',  '9826300001', 'mahesh.verma@gmail.com', 'Jabalpur, MP',  'Father',        '2026-07-06 10:00:00', 2, 1),
 ('Anita Verma',   '9826300002', 'anita.verma@gmail.com',  'Jabalpur, MP',  'Mother',        '2026-07-06 10:05:00', 2, 1),
 ('Kritika Sen',   '9425300003', 'kritika.sen@gmail.com',  'Kolkata',       'Close friend',  '2026-08-14 17:00:00', 2, 2),
 ('Dr. Shalini Rao','9893300004','shalini.rao@hospital.in','Nagpur',        'Mentor',        '2026-09-09 11:00:00', 2, 3),
 ('Ravi Kumar',    '8319300005', NULL,                     'Raipur, CG',    NULL,            '2026-10-11 12:00:00', 2, 6),
 ('Tanvi Shah',    '9099300006', 'tanvi.shah@gmail.com',   'Surat, Gujarat','College friend','2026-11-01 19:30:00', 2, 4);

-- =====================================================================
-- 7. DEMO QUERIES  (run these in front of the judges)
-- =====================================================================

-- 7.1 Search "mehta" for user 1, newest first, first page of 10
--     CALL sp_search_contacts(userId, keyword, category, letter, domain, missing, from, to, sort, limit, offset)
-- CALL sp_search_contacts(1, 'mehta', NULL, NULL, NULL, NULL, NULL, NULL, 'newest', 10, 0);

-- 7.2 Only College contacts (category 4)
-- CALL sp_search_contacts(1, NULL, 4, NULL, NULL, NULL, NULL, NULL, 'name_asc', 10, 0);

-- 7.3 A-Z bar: names starting with 'S'
-- CALL sp_search_contacts(1, NULL, NULL, 'S', NULL, NULL, NULL, NULL, 'name_asc', 10, 0);

-- 7.4 Everyone using a gmail.com address
-- CALL sp_search_contacts(1, NULL, NULL, NULL, 'gmail.com', NULL, NULL, NULL, 'name_asc', 50, 0);

-- 7.5 Contacts with no e-mail
-- CALL sp_search_contacts(1, NULL, NULL, NULL, NULL, 'email', NULL, NULL, 'name_asc', 50, 0);

-- 7.6 Added between 1 Nov and 30 Nov 2026
-- CALL sp_search_contacts(1, NULL, NULL, NULL, NULL, NULL, '2026-11-01', '2026-11-30', 'oldest', 50, 0);

-- 7.7 FULLTEXT search (faster, relevance based)
-- SELECT contact_id, name, address, MATCH(name, address, notes) AGAINST ('Bhopal friend' IN NATURAL LANGUAGE MODE) AS score
-- FROM Contact WHERE user_id = 1
--   AND MATCH(name, address, notes) AGAINST ('Bhopal friend' IN NATURAL LANGUAGE MODE)
-- ORDER BY score DESC;

-- 7.8 Dashboard
-- CALL sp_dashboard(1);

-- 7.9 Views
-- SELECT * FROM v_contact_details WHERE user_id = 1 LIMIT 5;
-- SELECT * FROM v_category_stats  WHERE user_id = 1;
-- SELECT * FROM v_monthly_additions WHERE user_id = 1;

-- 7.10 Duplicate detection, then merge (keep 4 = Mohit Sharma, remove 30 = Mohit S.)
-- SELECT * FROM v_duplicate_emails WHERE user_id = 1;
-- CALL sp_merge_contacts(1, 4, 30);

-- 7.11 Add a contact through the procedure (messy phone/e-mail gets cleaned by the trigger)
-- CALL sp_add_contact(1, '  Test Person ', '+91 98765-43210', '  TEST@Gmail.COM ', 'Bhopal', 'trigger demo', 2);
-- SELECT name, phone, email FROM Contact WHERE user_id = 1 ORDER BY contact_id DESC LIMIT 1;

-- 7.12 Constraint demos (each of these should FAIL with an error)
-- INSERT INTO Contact (name, phone, user_id, category_id) VALUES ('Bad Phone', '1234567890', 1, 1);   -- starts with 1
-- INSERT INTO Contact (name, phone, user_id, category_id) VALUES ('Dup Phone', '9826010001', 1, 1);   -- uq_user_phone
-- INSERT INTO Contact (name, phone, email, user_id, category_id) VALUES ('Bad Mail','9999999999','abc',1,1);
-- DELETE FROM Category WHERE category_id = 1;                                                          -- trigger message

-- 7.13 Cascade demo: deleting a user removes all of their contacts
-- DELETE FROM `User` WHERE user_id = 2;
-- SELECT COUNT(*) FROM Contact WHERE user_id = 2;   -- 0

-- =====================================================================
-- 8. TRANSACTION DEMO (what the CSV bulk import does from Node.js)
-- =====================================================================
-- START TRANSACTION;
--   INSERT INTO Contact (name, phone, user_id, category_id) VALUES ('Import A', '9111111111', 1, 7);
--   INSERT INTO Contact (name, phone, user_id, category_id) VALUES ('Import B', '9111111111', 1, 7); -- duplicate phone -> error
-- ROLLBACK;   -- 'Import A' is NOT saved either: all or nothing

-- =====================================================================
-- 9. INDEX PROOF  (show EXPLAIN before and after)
-- =====================================================================
-- Without the index (force a full table scan):
-- EXPLAIN SELECT * FROM Contact IGNORE INDEX (idx_contact_user_name, idx_contact_user_created, idx_contact_email, uq_user_phone)
--   WHERE user_id = 1 AND name LIKE 'S%';
-- With the index:
-- EXPLAIN SELECT * FROM Contact WHERE user_id = 1 AND name LIKE 'S%';
-- Look at the "key" and "rows" columns: the indexed query reads far fewer rows.

-- =====================================================================
-- 10. HANDY ADMIN QUERIES
-- =====================================================================
-- SHOW TABLES;
-- SHOW TRIGGERS;
-- SHOW PROCEDURE STATUS WHERE Db = 'contact_management_system';
-- SHOW CREATE TABLE Contact;
