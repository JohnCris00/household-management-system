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
1. Clone the repo: `git clone <repo-url>` and `cd hms`
2. Copy `.env.example` to `.env` and fill in your own values (never commit `.env`).
3. Database: in Supabase open **SQL Editor**, paste `src/database/schema.sql`, run it. (If you ran an older schema before the comments feature, run `src/database/002_expense_comments.sql` once instead.)
4. Backend: set the `.env` values as environment variables (`DB_URL`, `DB_USER`, `DB_PASSWORD`), then `cd src/backend && mvn spring-boot:run` (runs on :8080).
5. Frontend: `cd src/frontend && npm install && npm run dev` (runs on :5173).
6. Log in with the seeded demo account `francis@hms.test` / `password123` (also `vince@hms.test`, `john@hms.test`).
7. TODO: run tests from `tests/`.

## Task board
TODO: paste your Trello/ClickUp board link here.

## Contributing
Read `CONTRIBUTING.md` before opening a pull request.
