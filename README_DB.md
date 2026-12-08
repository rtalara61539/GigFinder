# GigFinder backend setup

The backend is a Node.js/Express API backed by the existing XAMPP MariaDB database `gigfinder`. It reuses the existing `users`, `musician_profiles`, `musician_genres`, `locations`, `bands`, `band_members`, `portfolios`, `events`, and `bookings` tables.

## Existing XAMPP database

For the existing GigFinder database, run `db/upgrade_backend_for_xampp.sql` once in phpMyAdmin. It only creates missing tables and preserves existing records. Do not import `db/gigfinder_schema.sql` or run `db/upgrade_add_backend.sql` against this database: those files describe an older, incompatible schema.

## Configure and run

The local `.env` file is configured for XAMPP's default `root` account with an empty password. Update `DB_PASSWORD` if your MySQL account uses a password. Keep Apache and MySQL running in the XAMPP Control Panel.

```powershell
npm install
npm start
```

The API listens on `http://localhost:3000`. Open the site through Apache (for example, `http://localhost/GigFinder/`); do not open HTML files directly from disk. `GET http://localhost:3000/api/health` checks the database connection.

Use a dedicated MySQL account rather than `root` for non-local deployments. Set `COOKIE_SECURE=true` when the API is served over HTTPS. Do not commit `.env`.

## Development-only musician and band data

The seed creates 10 fictional Davao del Sur band profiles, each with five separately authenticated musician members, plus eight client accounts for local testing. Every musician gets an individual profile; members are linked to exactly one band. Placeholder artwork is local; no emails are sent.

Apply the relationship migration once before seeding:

```powershell
C:\xampp\mysql\bin\mysql.exe --protocol=TCP -h 127.0.0.1 -P 3306 -u root -D gigfinder < db\upgrade_band_member_links.sql
```

Run the seed only against the local development database:

```powershell
# Required only if the local credentials file does not yet contain all client logins.
$env:DEVELOPMENT_CLIENT_PASSWORD = '<development client password>'
npm run seed:dev -- --confirm-development
Remove-Item Env:\DEVELOPMENT_CLIENT_PASSWORD
```

The client password is supplied at first seed time rather than embedded in source; the seeder saves it in the local credentials file and reuses it on reruns. The seeder refuses production mode and non-local databases, preserves unrelated records, and uses unique emails/band names so reruns update the same records rather than duplicating them. Passwords are stored as bcrypt hashes in MySQL. Local login credentials are written to `db\development_seed_credentials.json`, which is ignored by Git; keep this development-only file private and do not use these accounts in production.

## API included

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, and `GET /api/auth/me`
- `GET /api/profile` and `PATCH /api/profile`
- `GET /api/musicians` (active, verified public profiles; optional `search`, `genre`, `performer_type`, `location`, `available_only`, and `sort=trending` filters; trending prioritizes accepted/completed bookings, total booking activity, then recent registration)
- `GET /api/musicians/:id` for a public musician/band profile, including linked members or band affiliation
- `GET /api/public/stats` for active, verified individual musician and band counts plus non-cancelled event records
- `GET /api/admin/analytics` for current database counts and booking analytics (admin session required)
- `GET /api/bookings`, `POST /api/bookings`, and `PATCH /api/bookings/:id/status`
- `PATCH /api/bookings/:id/cancel` for authorized client or musician cancellation
- `GET /api/musicians/:id/schedule` for public availability
- `GET|POST /api/musician/schedule` and `PUT|DELETE /api/musician/schedule/:id` for musician schedule management
- `musician-login.html` is the dedicated musician-only login page; login requests may include `expected_role: "musician"` to enforce the portal role
- `POST /api/bookings/:id/reschedule` requests a new date and time
- `GET /api/reschedules` lists authorized rescheduling requests
- `PATCH /api/reschedules/:id/status` approves or rejects a rescheduling request
- `GET /api/notifications` lists persistent notifications
- `PATCH /api/notifications/:id/read` marks one notification as read
- `PATCH /api/notifications/read-all` marks all notifications as read

Run `db/upgrade_objective1.sql` once to add booking cancellation audit fields and the event end-time field. The existing `schedules` and `notifications` tables are reused.

The browser session uses a random HttpOnly cookie; only its SHA-256 hash is stored in MySQL. Passwords are stored as bcrypt hashes. Booking creation requires a selected musician and a signed contract, and creates an event, booking, and pending offline payment record in one transaction. Online/Stripe payments are not enabled.
