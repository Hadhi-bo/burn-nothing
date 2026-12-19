# Architecture: the full version

**Status: design only.** This document describes the system Burn Nothing would grow into. Today only the Burn Log app (static, offline-first, with optional Google Sheet sync) exists. Nothing below the "What exists today" section has been built, and no real burn has been done.

## What exists today

```
Phone (PWA, localStorage)  <--optional-->  Apps Script web app  -->  Google Sheet
```

The app stores farms, burns and sand tests on the device. If sync is switched on it copies them to a Google Sheet through `apps-script/Code.gs` using one shared secret. Roles (operator, farmer) are a viewing choice on the device, not a login.

## Target architecture

```
Burn Box (kiln) --BLE/Wi-Fi--> Operator phone (PWA) --HTTPS--> API --> Database
                                                      ^                |
Farmer (report, WhatsApp/PWA) -----------------------+                 +--> Partner portal (verified totals)
```

- **Client:** the same offline-first PWA. It queues records and uploads when there is signal.
- **API:** a small HTTPS service with sign-in, role checks and an append-only audit log.
- **Database:** relational (for example PostgreSQL). Records are never edited in place; corrections are new rows that point to the row they replace.
- **Partner portal:** read-only views of verified, aggregated data.

## Data model

All ids are random UUIDs. Every table has `created_at`, `updated_at` and `created_by`.

| Table | Key fields |
|---|---|
| **farms** | `id`, `code` (e.g. DH-001), `label`, `region`, `palm_count`, `consent_status`, `consent_date`. No personal names. |
| **operators** | `id`, `code` (e.g. OP-01), `training_date`, `status`. Linked to a sign-in account held separately from burn data. |
| **burns** | `id`, `farm_id`, `operator_id`, `date`, `waste_kg`, `biochar_kg`, `max_temp_c`, `smoke_level`, `checklist_before`, `checklist_during`, `permission_ref`, `kiln_id`, `status` (draft, submitted, verified, rejected), `verified_by`, `verified_at`. |
| **sensor_readings** | `id`, `burn_id`, `device_id`, `ts`, `temp_c`, `battery_v`, `seq`, `signature`. Many per burn. |
| **sand_tests** | `id`, `farm_id`, `date`, `material` (biochar or stand-in), `cups` (before and after weights), `gain_pct`, `stand_in` flag. |
| **reports** | `id`, `burn_id`, `language`, `text`, `generated_at`, `sent_via`. Generated from the burn, never typed by hand. |
| **reward_ledger** | `id`, `farm_id`, `burn_id`, `kg_diverted`, `rule_version`, `amount`, `currency`, `status` (pending, approved, paid, void). |
| **audit_log** | `id`, `ts`, `actor`, `action`, `table`, `row_id`, `before`, `after`. Append-only. |

Calculated values (yield, CO₂ estimate) are computed from stored weights with a versioned `method_id`, so figures can be recomputed when the method improves.

## Burn Box sensor data

The Burn Box is a small weather-sealed unit with a high-temperature thermocouple probe and a microcontroller.

1. **Sampling:** every 10 seconds the unit records kiln temperature into local memory with a sequence number. It keeps working with no phone nearby.
2. **Transfer:** when the operator opens the burn in the app, the phone pulls the readings over Bluetooth Low Energy (or the unit's own Wi-Fi access point). The app attaches them to the burn.
3. **Upload:** the app sends burn plus readings to the API when there is signal.
4. **Integrity:** each device holds its own key and signs batches of readings. The API checks the signature and the sequence numbers, and flags gaps or readings that do not fit physical limits.
5. **Use:** the app's warnings (low or high temperature) use the readings instead of operator entry. Manual entry stays as a fallback and is flagged as "operator entered".

Open question: sensor accuracy and the temperature thresholds must be calibrated on real burns. None of that has been done.

## Rewards for not burning

Idea: reward the farm for waste **kept out of open burning**, based on verified burns.

1. A burn reaches `verified` status only if it has a checklist, permission reference, plausible weights, and either sensor readings or a second check (a photo or a spot visit by a supervisor).
2. Each verified burn adds a ledger row: `kg_diverted = waste_kg`, under a published `rule_version`.
3. A partner or funder sets the rate (for example an amount per tonne, or in-kind inputs such as biochar and irrigation parts). **No rate has been set. Nothing has been paid.**
4. Payment is approved by a person, not automatically.

Risks to design for: weighing fraud, waste that would never have been burned anyway (additionality), and double counting. Mitigations: sensor data, supervisor spot checks, per-farm baselines, and unique burn ids.

## Partner view (municipality or funder)

A partner would see only aggregated, verified data:

- Totals for a period and area: kg of waste diverted, kg of biochar, average yield, estimated CO₂ stored (always labelled as an estimate with its method).
- Counts of burns by status, so unverified work is visible and not hidden.
- A downloadable report with the method and the list of data sources.
- Drill-down to farm codes only if the farm has consented. No personal data.

The partner role is read-only and cannot see unverified drafts.

## Security and privacy

- Real sign-in (email or phone one-time code, or a partner identity provider) replaces the shared secret. Roles are enforced on the server, never in the app.
- Personal data is collected only with recorded consent, kept apart from burn data, and deletable on request.
- Encryption in transit; encrypted backups; the audit log cannot be edited.
- Data stays in a region the partners accept. To be decided with them.

## Build order we would follow

1. Real burns with the current app and a paper backup. Calibrate warning thresholds.
2. Burn Box prototype logging to an SD card; compare with a hand thermometer.
3. Server with sign-in and the data model above.
4. Verification workflow and partner portal.
5. Rewards, only after a partner agrees the rules.

## Not built

Accounts and server-side roles, the API and database, Burn Box hardware and BLE transfer, signatures, verification workflow, reward ledger, partner portal.
