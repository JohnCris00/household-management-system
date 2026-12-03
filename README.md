# Household Management System (HMS)

Expenses, chores, and supplies - in one place.

## Summary
HMS is a web application for shared households (apartments, boarding houses). It replaces group chats and guesswork with one shared, relational-database-backed record.

## Problem
- **Money:** who paid, who owes, was it settled? Payments are logged informally or not at all.
- **Chores:** tasks are assigned verbally, with no clear owner and no proof of completion.
- **Supplies:** groceries and consumables are untracked, so items run out or are bought twice.

## Users
Housemates in a shared household; the household owner manages members.

## Features
- **PLT-01** Database schema and seed data (Must)
- **ACC-01** User registration and login (Must)
- **ACC-02** Create household and add members (Must)
- **ACC-03** Member roles and profile (Should)
- **EXP-01** Record an expense (Must)
- **EXP-02** Categorize and filter expenses (Should)
- **EXP-03** Split an expense (Must)
- **EXP-04** Settle splits and show who owes whom (Must)
- **EXP-05** Comment on an expense to raise a concern about a split without confronting anyone (Should)
- **CHR-01** Create and assign a chore (Must)
- **CHR-02** Mark a chore as done (Must)
- **CHR-03** Verify or reject a chore (Must)
- **CHR-04** Chore list with status and overdue highlight (Should)
- **CHR-05** Recurring chores (Could)
- **INV-01** Add and edit inventory items (Must)
- **INV-02** Low-stock flag (Must)
- **INV-03** Log a restock (optionally link to expense) (Should)
- **RPT-01** Household dashboard (Should)
- **RPT-02** Reminders for due chores and low stock (Could)

See `docs/requirements.md` for user stories and acceptance criteria.

## Tech stack
- **Front end:** React (Vite) - `src/frontend`
- **Back end:** Spring Boot 3 (Java 17), REST API with JdbcTemplate - `src/backend`
- **Database:** Supabase (PostgreSQL) - schema and seed in `src/database/schema.sql`

## Team
| Member | Role |
| --- | --- |
| Francis Jake Barrera | TODO |
| Vince Jayson Cabag | TODO |
| John Cris Cabusas | TODO |

College of Computer Studies, Department of Information Technology, Cebu Institute of Technology - University.

## Setup
Clone the repository and open its folder:

```powershell
git clone https://github.com/JohnCris00/household-management-system.git
Set-Location household-management-system
```

### Prerequisites
- Java 17 and Maven
- Node.js 18 or newer and npm
- A Supabase project with its PostgreSQL database available

### Configure the database
In Supabase, open **SQL Editor**, paste the contents of `src/database/schema.sql`, and run it. This creates the tables and demo records for a fresh database. If you already created the tables from an older version of the schema, run `src/database/002_expense_comments.sql` once to add the expense comments table.

### Start the backend (Windows PowerShell)
In PowerShell, set the connection values from your Supabase project's **Database** settings. Keep the password private and do not commit it.

```powershell
$env:DB_URL = "jdbc:postgresql://YOUR_SUPABASE_SESSION_POOLER:5432/postgres?sslmode=require"
$env:DB_USER = "YOUR_DATABASE_USER"
$env:DB_PASSWORD = "YOUR_DATABASE_PASSWORD"
$env:CORS_ORIGIN = "http://localhost:5173"
Set-Location src/backend
mvn spring-boot:run
```

The API starts at `http://localhost:8080`. Keep this terminal open while using the app.

### Start the frontend
Open a second terminal from the repository root and run:

```powershell
Set-Location src/frontend
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). The frontend uses `http://localhost:8080/api` by default; to change it, copy `src/frontend/.env.example` to `src/frontend/.env` and edit `VITE_API_URL`.

Sign in with the seeded demo account `francis@hms.test` and password `password123`. The other demo accounts are `vince@hms.test` and `john@hms.test`; all use the same demo password.

## Contributing
Read `CONTRIBUTING.md` before opening a pull request.
