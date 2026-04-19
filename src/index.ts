import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { secureHeaders } from 'hono/secure-headers'
import { jwt, sign, verify } from 'hono/jwt'

type Bindings = {
  DB: D1Database
  R2_BUCKET: R2Bucket
  JWT_SECRET: string
}

type Variables = {
  user: {
    id: number
    role: string
  }
}

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>()

app.use('*', secureHeaders())
app.use('/api/*', cors({
  origin: (origin) => {
    if (!origin) return null;
    // Allow all subdomains of the project and localhost
    if (origin.endsWith('.office-os-e2h.pages.dev') || origin === 'https://office-os-e2h.pages.dev' || origin === 'http://localhost:5173') {
      return origin;
    }
    return null;
  },
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  exposeHeaders: ['Content-Length'],
  maxAge: 600,
  credentials: true,
}))

app.get('/', (c) => {
  return c.html(`
    <div style="font-family: sans-serif; padding: 2rem; background: #0f172a; color: white; min-height: 100vh;">
      <h1 style="color: #10b981;">🚀 Office-OS Backend is Live</h1>
      <p>The Cloudflare Worker is operational and connected to D1 and R2.</p>
      <div style="background: #1e293b; padding: 1rem; border-radius: 8px; border: 1px solid #334155;">
        <code>Status: 200 OK</code>
      </div>
    </div>
  `)
})

// Hardcoded office coordinates (Replace with actual office coordinates)
const OFFICE_LAT = 40.7128; // Example: NYC
const OFFICE_LON = -74.0060;
const RADIUS_METERS = 100;

// Helper function: Haversine distance formula to calculate distance in meters
function getDistanceFromLatLonInM(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371e3; // Radius of the earth in meters
  const dLat = deg2rad(lat2 - lat1);  
  const dLon = deg2rad(lon2 - lon1); 
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) * 
    Math.sin(dLon/2) * Math.sin(dLon/2)
    ; 
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
  const d = R * c; 
  return d;
}

function deg2rad(deg: number) {
  return deg * (Math.PI/180)
}

// ------------------------------------
// Middlewares
// ------------------------------------

// 1. JWT Middleware (Auth extraction & verification)
const verifyAuth = async (c: any, next: any) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized: Missing or invalid token format' }, 401);
  }
  
  const token = authHeader.split(' ')[1];
  try {
    const payload = await verify(token, c.env.JWT_SECRET, 'HS256');
    c.set('user', payload);
    await next();
  } catch (e) {
    return c.json({ error: 'Forbidden: Invalid or expired token' }, 403);
  }
}

// 2. RBAC Middleware (Role checking)
const requireRole = (allowedRoles: string[]) => {
  return async (c: any, next: any) => {
    const user = c.get('user');
    if (!user || !allowedRoles.includes(user.role)) {
      return c.json({ error: 'Forbidden: Insufficient Permissions' }, 403);
    }
    await next();
  }
}

// ------------------------------------
// Cryptography Helpers (Web Crypto API)
// ------------------------------------

// PBKDF2 configurations for production hardening
const ITERATIONS = 100000;
const HASH_ALGO = 'SHA-256';

async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const passwordData = encoder.encode(password);
  
  // Use a crypto-random salt for every hash
  const salt = crypto.getRandomValues(new Uint8Array(16));
  
  // Import the base key
  const baseKey = await crypto.subtle.importKey('raw', passwordData, 'PBKDF2', false, ['deriveBits', 'deriveKey']);
  
  // Derive the hash bits
  const hashBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt, iterations: ITERATIONS, hash: HASH_ALGO },
    baseKey, 256
  );
  
  // Storage format: hex(salt):hex(hash)
  const saltHex = Array.from(salt).map(b => b.toString(16).padStart(2, '0')).join('');
  const hashHex = Array.from(new Uint8Array(hashBits)).map(b => b.toString(16).padStart(2, '0')).join('');
  
  return `${saltHex}:${hashHex}`;
}

async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!storedHash.includes(':')) return false; // Fail legacy plaintext passwords
  
  const [saltHex, originalHashHex] = storedHash.split(':');
  const encoder = new TextEncoder();
  
  const salt = new Uint8Array(saltHex.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)));
  const baseKey = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits', 'deriveKey']);
  
  const derivedBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: HASH_ALGO },
    baseKey, 256
  );
  
  const derivedHex = Array.from(new Uint8Array(derivedBits)).map(b => b.toString(16).padStart(2, '0')).join('');
  return derivedHex === originalHashHex;
}

// ------------------------------------
// Core API Endpoints
// ------------------------------------

// POST /api/auth/login
app.post('/api/auth/login', async (c) => {
  try {
    const { email, password } = await c.req.json();
    
    if (!email || !password || !email.includes('@')) {
      return c.json({ error: 'Valid email and password are required' }, 400);
    }
    const stmt = c.env.DB.prepare('SELECT id, name, role, status, password_hash FROM Users WHERE email = ?');
    const user: any = await stmt.bind(email).first();
    
    if (!user) {
      return c.json({ error: 'Invalid credentials' }, 401);
    }

    // Verify cryptographic signature
    const isValid = await verifyPassword(password, user.password_hash);
    
    if (!isValid) {
      return c.json({ error: 'Invalid credentials' }, 401);
    }

    // Check account status
    if (user.status !== 'Active') {
      if (user.status === 'Pending') {
        return c.json({ error: 'Your account is pending approval by an administrator.' }, 403);
      }
      return c.json({ error: 'Your account has been rejected or deactivated.' }, 403);
    }

    // Generate JWT token with ID and Role
    const payload = {
      id: user.id,
      role: user.role,
      exp: Math.floor(Date.now() / 1000) + (60 * 60 * 24) // 24 hours expiration
    };
    
    const token = await sign(payload, c.env.JWT_SECRET);
    
    return c.json({ 
      token, 
      user: { id: user.id, name: user.name, role: user.role } 
    });
  } catch (error) {
    return c.json({ error: 'Internal Server Error' }, 500);
  }
});

// POST /api/auth/register (Public Registration)
app.post('/api/auth/register', async (c) => {
  try {
    const { name, email, password } = await c.req.json();
    
    if (!name || !email || !password || !email.includes('@')) {
      return c.json({ error: 'All fields are required and email must be valid' }, 400);
    }

    const checkStmt = c.env.DB.prepare('SELECT id FROM Users WHERE email = ?');
    const existingUser = await checkStmt.bind(email).first();
    if (existingUser) {
      return c.json({ error: 'Email already registered' }, 400);
    }

    const hashedPassword = await hashPassword(password);
    const today = new Date().toISOString().split('T')[0];

    const stmt = c.env.DB.prepare(`
      INSERT INTO Users (name, email, password_hash, role, status, hourly_rate, start_date)
      VALUES (?, ?, ?, 'Base Employee', 'Pending', 0, ?)
      RETURNING id, name, email
    `);
    
    const result = await stmt.bind(name, email, hashedPassword, today).first();

    return c.json({ success: true, user: result, message: 'Registration submitted. Awaiting admin approval.' }, 201);
  } catch (error) {
    return c.json({ error: 'Internal Server Error' }, 500);
  }
});

// GET /api/auth/me
app.get('/api/auth/me', verifyAuth, async (c) => {
  try {
    const user = c.get('user');
    
    const stmt = c.env.DB.prepare('SELECT id, name, email, role, start_date, hourly_rate FROM Users WHERE id = ?');
    const dbUser = await stmt.bind(user.id).first();
    
    if (!dbUser) {
      return c.json({ error: 'User not found' }, 404);
    }
    
    return c.json({ user: dbUser });
  } catch (error) {
    return c.json({ error: 'Internal Server Error' }, 500);
  }
});

// POST /api/attendance/clock-in
app.post('/api/attendance/clock-in', verifyAuth, requireRole(['Base Employee', 'Admin', 'HR', 'Finance']), async (c) => {
  try {
    const { latitude, longitude, task_description } = await c.req.json();
    const user = c.get('user');

    if (latitude == null || longitude == null) {
      return c.json({ error: 'Latitude and Longitude are strictly required' }, 400);
    }

    // Haversine check
    const distance = getDistanceFromLatLonInM(latitude, longitude, OFFICE_LAT, OFFICE_LON);

    if (distance > RADIUS_METERS) {
      return c.json({ 
        error: 'Geofence violation: You must be exactly within 100 meters of the office coordinates to clock in.', 
        distance_meters: Math.round(distance) 
      }, 403);
    }

    const todayDate = new Date().toISOString().split('T')[0];

    // Log the shift start time. Note: created_at handles the exact timestamp of insertion!
    const stmt = c.env.DB.prepare(`
      INSERT INTO Timesheets (user_id, date, hours_worked, task_description, status) 
      VALUES (?, ?, 0, ?, 'Pending')
      RETURNING id, created_at
    `);
    
    // Default hours_worked to 0 for shift start
    const result = await stmt.bind(user.id, todayDate, task_description || 'Shift Segment Started').first();

    return c.json({ 
      success: true, 
      message: 'Clock-in successful', 
      distance_meters: Math.round(distance),
      record: result 
    }, 201);
    
  } catch (error) {
    return c.json({ error: 'Internal Server Error' }, 500);
  }
});

// GET /api/attendance (Real user timesheets)
app.get('/api/attendance', verifyAuth, async (c) => {
  try {
    const user = c.get('user');
    const stmt = c.env.DB.prepare('SELECT * FROM Timesheets WHERE user_id = ? ORDER BY date DESC, created_at DESC LIMIT 50');
    const { results } = await stmt.all();
    return c.json({ timesheets: results });
  } catch (error) {
    return c.json({ error: 'Internal Server Error' }, 500);
  }
});

// ------------------------------------
// HR & Payroll Endpoints
// ------------------------------------

// GET /api/hr/employees
app.get('/api/hr/employees', verifyAuth, requireRole(['Admin', 'HR']), async (c) => {
  try {
    const stmt = c.env.DB.prepare('SELECT id, name, email, role, start_date, hourly_rate FROM Users ORDER BY start_date DESC');
    const { results } = await stmt.all();
    return c.json({ employees: results });
  } catch (error) {
    return c.json({ error: 'Internal Server Error' }, 500);
  }
});

// POST /api/hr/employees
app.post('/api/hr/employees', verifyAuth, requireRole(['Admin', 'HR']), async (c) => {
  try {
    const { name, email, role, hourly_rate, start_date } = await c.req.json();
    
    // Default safe password for MVP onboarding
    const defaultPassword = 'OfficeOS2026!';
    const hashedPassword = await hashPassword(defaultPassword);
    
    // Prevent duplicate emails
    const checkStmt = c.env.DB.prepare('SELECT id FROM Users WHERE email = ?');
    const existingUser = await checkStmt.bind(email).first();
    if (existingUser) {
      return c.json({ error: 'Email already registered' }, 400);
    }

    const stmt = c.env.DB.prepare(`
      INSERT INTO Users (name, email, password_hash, role, hourly_rate, start_date)
      VALUES (?, ?, ?, ?, ?, ?)
      RETURNING id, name, email, role
    `);
    
    const result = await stmt.bind(name, email, hashedPassword, role, hourly_rate || 0, start_date).first();

    return c.json({ success: true, employee: result }, 201);
  } catch (error) {
    return c.json({ error: 'Internal Server Error' }, 500);
  }
});

// GET /api/payroll/calculate/:userId
app.get('/api/payroll/calculate/:userId', verifyAuth, requireRole(['Admin', 'Finance', 'HR']), async (c) => {
  try {
    const targetUserId = c.req.param('userId');
    const { startDate, endDate } = c.req.query();
    
    const userStmt = c.env.DB.prepare('SELECT hourly_rate, name FROM Users WHERE id = ?');
    const employee = await userStmt.bind(targetUserId).first();
    
    if (!employee) {
      return c.json({ error: 'Employee not found' }, 404);
    }
    
    let query = 'SELECT SUM(hours_worked) as total_approved_hours FROM Timesheets WHERE user_id = ? AND status = "Approved"';
    const bindings: any[] = [targetUserId];

    if (startDate && endDate) {
      query += ' AND date >= ? AND date <= ?';
      bindings.push(startDate, endDate);
    }

    const timesheetStmt = c.env.DB.prepare(query);
    const result: any = await timesheetStmt.bind(...bindings).first();
    
    const totalHours = result?.total_approved_hours || 0;
    const grossPay = totalHours * (employee.hourly_rate as number);
    
    return c.json({
      employee_name: employee.name,
      hourly_rate: employee.hourly_rate,
      total_approved_hours: totalHours,
      gross_payout: grossPay,
      period: { startDate: startDate || 'All-Time', endDate: endDate || 'All-Time' }
    });
  } catch (error) {
    return c.json({ error: 'Internal Server Error' }, 500);
  }
});

// ------------------------------------
// Expenses & AP Ledger Endpoints
// ------------------------------------

// POST /api/expenses (Base Employee submits binary multipart)
app.post('/api/expenses', verifyAuth, async (c) => {
  try {
    const user = c.get('user');
    const body = await c.req.parseBody();
    
    const amount = parseFloat(body['amount'] as string);
    const category = body['category'];
    const file = body['receipt'] as File;
    
    if (isNaN(amount) || amount <= 0 || !category) {
      return c.json({ error: 'Valid positive amount and category are required' }, 400);
    }

    let storageKey = null;
    if (file && file.size > 0) {
      storageKey = `receipts/${Date.now()}-${file.name}`;
      await c.env.R2_BUCKET.put(storageKey, await file.arrayBuffer(), {
        httpMetadata: { contentType: file.type }
      });
    }

    const stmt = c.env.DB.prepare(`
      INSERT INTO Expenses (user_id, amount, category, receipt_url, status) 
      VALUES (?, ?, ?, ?, 'Pending')
      RETURNING id, created_at
    `);
    
    const result = await stmt.bind(user.id, amount, category, storageKey).first();
    
    return c.json({ success: true, expense: result }, 201);
  } catch (error) {
    return c.json({ error: 'Internal Server Error' }, 500);
  }
});

// GET /api/expenses/receipt/:key (Proxy authenticated R2 stream)
app.get('/api/expenses/receipt/:key', verifyAuth, async (c) => {
  const key = `receipts/${c.req.param('key')}`;
  const object = await c.env.R2_BUCKET.get(key);
  
  if (!object) return c.json({ error: 'File not found' }, 404);
  
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  
  return new Response(object.body, { headers });
});

// GET /api/ledger (Live company financial history)
app.get('/api/ledger', verifyAuth, requireRole(['Admin', 'Finance']), async (c) => {
  try {
    const stmt = c.env.DB.prepare('SELECT * FROM Ledger ORDER BY created_at DESC');
    const { results } = await stmt.all();
    return c.json({ ledger: results });
  } catch (error) {
    return c.json({ error: 'Internal Server Error' }, 500);
  }
});

// GET /api/expenses (Admin/Finance read all, Base reads own)
app.get('/api/expenses', verifyAuth, async (c) => {
  try {
    const user = c.get('user');
    
    let stmt;
    if (user.role === 'Admin' || user.role === 'Finance') {
      stmt = c.env.DB.prepare(`
        SELECT e.*, u.name as employee_name
        FROM Expenses e
        JOIN Users u ON e.user_id = u.id
        ORDER BY e.created_at DESC
      `);
      const { results } = await stmt.all();
      return c.json({ expenses: results });
    } else {
      stmt = c.env.DB.prepare('SELECT * FROM Expenses WHERE user_id = ? ORDER BY created_at DESC');
      const { results } = await stmt.bind(user.id).all();
      return c.json({ expenses: results });
    }
  } catch (error) {
    return c.json({ error: 'Internal Server Error' }, 500);
  }
});

// PUT /api/expenses/:id (Finance updates status, creates Ledger if Paid)
app.put('/api/expenses/:id', verifyAuth, requireRole(['Admin', 'Finance']), async (c) => {
  try {
    const expenseId = c.req.param('id');
    const { status } = await c.req.json();
    const user = c.get('user');

    if (!['Pending', 'Approved', 'Rejected', 'Paid'].includes(status)) {
      return c.json({ error: 'Invalid status' }, 400);
    }
    
    const checkStmt = c.env.DB.prepare('SELECT id, amount, status FROM Expenses WHERE id = ?');
    const expense = await checkStmt.bind(expenseId).first();
    
    if (!expense) return c.json({ error: 'Expense not found' }, 404);
    
    const updateStmt = c.env.DB.prepare('UPDATE Expenses SET status = ? WHERE id = ? RETURNING *');
    const updatedExpense = await updateStmt.bind(status, expenseId).first();

    // Automated Ledger Integration
    if (status === 'Paid' && expense.status !== 'Paid') {
      const ledgerStmt = c.env.DB.prepare(`
        INSERT INTO Ledger (type, amount, description, related_record_id)
        VALUES ('AP', ?, ?, ?)
      `);
      await ledgerStmt.bind(expense.amount as number, `Employee Expense Payout: ID ${expenseId}`, expenseId).run();
    }
    
    return c.json({ success: true, expense: updatedExpense });
  } catch (error) {
    return c.json({ error: 'Internal Server Error' }, 500);
  }
});

// ------------------------------------
// Admin Approval & Stats Endpoints
// ------------------------------------

// GET /api/admin/pending-users
app.get('/api/admin/pending-users', verifyAuth, requireRole(['Admin', 'HR']), async (c) => {
  try {
    const stmt = c.env.DB.prepare("SELECT id, name, email, role, created_at FROM Users WHERE status = 'Pending' ORDER BY created_at DESC");
    const { results } = await stmt.all();
    return c.json({ users: results });
  } catch (error) {
    return c.json({ error: 'Internal Server Error' }, 500);
  }
});

// POST /api/admin/approve-user
app.post('/api/admin/approve-user', verifyAuth, requireRole(['Admin', 'HR']), async (c) => {
  try {
    const { userId, role, hourlyRate } = await c.req.json();
    
    if (!userId || !role) {
      return c.json({ error: 'User ID and Role are required' }, 400);
    }

    const stmt = c.env.DB.prepare(`
      UPDATE Users 
      SET role = ?, hourly_rate = ?, status = 'Active' 
      WHERE id = ? AND status = 'Pending'
      RETURNING id, name, email, role, status
    `);
    
    const result = await stmt.bind(role, hourlyRate || 0, userId).first();

    if (!result) {
      return c.json({ error: 'User not found or already processed' }, 404);
    }

    return c.json({ success: true, user: result });
  } catch (error) {
    return c.json({ error: 'Internal Server Error' }, 500);
  }
});

// GET /api/ledger/stats (Real AR/AP Summary)
app.get('/api/ledger/stats', verifyAuth, requireRole(['Admin', 'Finance']), async (c) => {
  try {
    const stmt = c.env.DB.prepare(`
      SELECT 
        SUM(CASE WHEN type = 'AR' THEN amount ELSE 0 END) as total_ar,
        SUM(CASE WHEN type = 'AP' THEN amount ELSE 0 END) as total_ap
      FROM Ledger
    `);
    const stats: any = await stmt.first();
    return c.json({ 
      ar: stats?.total_ar || 0, 
      ap: stats?.total_ap || 0 
    });
  } catch (error) {
    return c.json({ error: 'Internal Server Error' }, 500);
  }
});

export default app
