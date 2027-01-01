ALTER TABLE courts ADD COLUMN state VARCHAR(50) NOT NULL DEFAULT 'Delhi';

UPDATE courts SET state = 'Haryana' WHERE court = 'Gurugram';
UPDATE courts SET state = '' WHERE court = 'Supreme Court of India';

INSERT IGNORE INTO courts (court, district, building, floor, court_no, high_court, state) VALUES
    ('Court Complex, Jewar', '', '', '', '', 0, 'Uttar Pradesh'),
    ('Court Complex, Jewar', 'Gautam Buddha Nagar', '', '', '', 0, 'Uttar Pradesh'),
    ('G B Nagar District Court Complex', '', '', '', '', 0, 'Uttar Pradesh'),
    ('G B Nagar District Court Complex', 'Gautam Buddha Nagar', '', '', '', 0, 'Uttar Pradesh'),
    ('Commercial Court Gautam Buddha Nagar', '', '', '', '', 0, 'Uttar Pradesh'),
    ('Commercial Court Gautam Buddha Nagar', 'Gautam Buddha Nagar', '', '', '', 0, 'Uttar Pradesh'),
    ('Motor Accident Claim Tribunal, Gautam Buddha Nagar', '', '', '', '', 0, 'Uttar Pradesh'),
    ('Motor Accident Claim Tribunal, Gautam Buddha Nagar', 'Gautam Buddha Nagar', '', '', '', 0, 'Uttar Pradesh');
