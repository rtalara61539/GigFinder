-- Apply once to the existing GigFinder database before running the development seed.
-- Existing rows are preserved; the current database has no band records or links.
ALTER TABLE bands
  ADD CONSTRAINT uq_bands_band_name UNIQUE (band_name);

ALTER TABLE band_members
  DROP FOREIGN KEY fk_member_user,
  DROP INDEX fk_member_user,
  ADD UNIQUE KEY uq_band_member_user (user_id),
  ADD CONSTRAINT fk_band_member_musician_user
    FOREIGN KEY (user_id) REFERENCES musician_profiles (user_id)
    ON DELETE SET NULL ON UPDATE CASCADE;
