-- Update existing slugs: remove leading country code 7 (77017221893 → 7017221893)
UPDATE "Business" SET slug = substring(slug from 2) WHERE length(slug) = 11 AND slug LIKE '7%';
