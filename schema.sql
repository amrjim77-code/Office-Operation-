-- 1. Users Table
CREATE TABLE IF NOT EXISTS Users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('Admin', 'Finance', 'HR', 'Base Employee')),
    hourly_rate REAL DEFAULT 0.0,
    start_date DATE NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. Timesheets Table
CREATE TABLE IF NOT EXISTS Timesheets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    date DATE NOT NULL,
    hours_worked REAL NOT NULL,
    task_description TEXT,
    status TEXT NOT NULL CHECK(status IN ('Pending', 'Approved', 'Rejected')) DEFAULT 'Pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
);

-- 3. LeaveRequests Table
CREATE TABLE IF NOT EXISTS LeaveRequests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    reason TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('Pending', 'Approved', 'Rejected')) DEFAULT 'Pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
);

-- 4. Expenses Table
CREATE TABLE IF NOT EXISTS Expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    category TEXT NOT NULL,
    receipt_url TEXT, -- URL from Cloudflare R2
    status TEXT NOT NULL CHECK(status IN ('Pending', 'Approved', 'Rejected', 'Paid')) DEFAULT 'Pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
);

-- 5. Invoices Table
CREATE TABLE IF NOT EXISTS Invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_name TEXT NOT NULL,
    amount REAL NOT NULL,
    date_issued DATE NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('Draft', 'Sent', 'Paid')) DEFAULT 'Draft',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 6. Ledger Table
CREATE TABLE IF NOT EXISTS Ledger (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL CHECK(type IN ('AR', 'AP')), -- Accounts Receivable (AR) / Accounts Payable (AP)
    amount REAL NOT NULL,
    description TEXT,
    related_record_id INTEGER, -- E.g., Invoice ID or Expense ID depending on type
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance on frequently queried columns
CREATE INDEX IF NOT EXISTS idx_users_email ON Users(email);
CREATE INDEX IF NOT EXISTS idx_timesheets_user_date ON Timesheets(user_id, date);
CREATE INDEX IF NOT EXISTS idx_timesheets_status ON Timesheets(status);
CREATE INDEX IF NOT EXISTS idx_leaverequests_user ON LeaveRequests(user_id);
CREATE INDEX IF NOT EXISTS idx_expenses_user ON Expenses(user_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON Invoices(status);
-- Seed Data
-- The password for all seed users is: OfficeOS2026!
INSERT INTO Users (name, email, password_hash, role, hourly_rate, start_date) VALUES 
('OfficeOS Admin', 'admin@officeos.com', 'e85dd9ca5e5470fb8baa2156b72d9512:3deaa04a90491441520c358633944fc66a201642ebdbb764137d60f954fc245c', 'Admin', 100.0, '2026-01-01'),
('Finance Lead', 'finance@officeos.com', 'e85dd9ca5e5470fb8baa2156b72d9512:3deaa04a90491441520c358633944fc66a201642ebdbb764137d60f954fc245c', 'Finance', 85.0, '2026-01-05'),
('HR Manager', 'hr@officeos.com', 'e85dd9ca5e5470fb8baa2156b72d9512:3deaa04a90491441520c358633944fc66a201642ebdbb764137d60f954fc245c', 'HR', 75.0, '2026-01-10'),
('Base Employee', 'employee@officeos.com', 'e85dd9ca5e5470fb8baa2156b72d9512:3deaa04a90491441520c358633944fc66a201642ebdbb764137d60f954fc245c', 'Base Employee', 50.0, '2026-02-01');

-- The password for all seed users is: OfficeOS2026!
