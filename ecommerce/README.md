# HydroMax Shop – ST0525 Database Systems CA1 (AY2026/2027 S2)

Full-stack e-commerce web application built with **Node.js**, **Express.js**, and **PostgreSQL** featuring product review management, nested comments, and an Admin Sales Order Summary dashboard.

## Features Implemented
- **Review Management (CRUD):** Create (requires a `COMPLETED` order), view own reviews (`My Reviews`), update, and delete reviews with database-level validation.
- **Comment Management (Nested CRD):** View hierarchical comments under product reviews, post top-level comments or nested replies, and delete own comments. Review authors cannot post top-level comments on their own review, but can reply to other members' comments.
- **Admin Sales Order Summary Dashboard:** Powered by `public.get_sale_order_summary` with all joining, filtering (date range, product category, gender, order status, age group), dynamic sorting, and KPI aggregation handled strictly in PostgreSQL, plus CSV export.

## Database Setup
1. Create a PostgreSQL database and restore the original schema/data (the 5 original tables: `member`, `member_role`, `product`, `sale_order`, `sale_order_item` are unmodified).
2. Run the table creation scripts for `review` and `comment` (or restore the full database backup).
3. Run `functions_&_stored_procedures.sql` in **pgAdmin** to install all stored procedures and user-defined functions.

## Running the Application
1. Navigate to the `ecommerce` folder: run 'bash cd ecommerce' in the terminal
2. Install dependencies: run 'npm install' in the terminal
3. Configure your .env file with your PostgreSQL credentials (DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME) and JWT secret.
4. Start the server: run 'npm run start' in the terminal
5. Open http://localhost:3000 in your browser.