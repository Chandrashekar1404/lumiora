-- When a lead was given to its present counselor, and when it was marked lost.
-- Both are needed to measure a counselor's work within a period.
ALTER TABLE leads
    ADD COLUMN assigned_at DATETIME(6) NULL,
    ADD COLUMN lost_at DATETIME(6) NULL,
    ADD INDEX idx_leads_counselor_assigned (counselor_id, assigned_at);

-- Best known date for leads that already have a counselor. When a lead was lost
-- was never recorded, so lost_at stays empty for those.
UPDATE leads SET assigned_at = created_at WHERE counselor_id IS NOT NULL;
