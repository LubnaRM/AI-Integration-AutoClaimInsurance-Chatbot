-- Remove exact duplicate claims (keeps the oldest row per match).
DELETE FROM claims a
USING claims b
WHERE a.id > b.id
  AND a.customerid = b.customerid
  AND a.incidenttype = b.incidenttype
  AND a.damagedpart = b.damagedpart
  AND a.claimamountrequested = b.claimamountrequested
  AND a.amountpaid = b.amountpaid
  AND a.status = b.status
  AND a.claimdate = b.claimdate;
