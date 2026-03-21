/**
 * Create Test User Script
 * Run: node create-test-user.js
 *
 * This script creates a test user in the database for development/testing purposes.
 * Make sure your DATABASE_URL environment variable is set.
 */

require('dotenv').config();
const { Pool } = require('pg');
const bcrypt = require('bcrypt');

const SALT_ROUNDS = 12;

// Test user configuration
const TEST_USER = {
  email: 'test@judgmind.ai',
  password: 'TestPassword123!'
};

async function createTestUser() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    console.error('❌ DATABASE_URL environment variable is required');
    console.error('   Please set it in your .env file or environment');
    console.error('   Example: DATABASE_URL=postgresql://user:password@localhost:5432/judgmind');
    process.exit(1);
  }

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
  });

  try {
    console.log('🔌 Connecting to database...');
    const client = await pool.connect();
    console.log('✅ Connected successfully\n');

    // Check if user already exists
    const existing = await client.query(
      'SELECT id, email FROM users WHERE email = $1',
      [TEST_USER.email]
    );

    if (existing.rows.length > 0) {
      console.log(`⚠️  User already exists:`);
      console.log(`   Email: ${existing.rows[0].email}`);
      console.log(`   ID: ${existing.rows[0].id}`);
      console.log('\nTo create a different user, modify the email in this script.');
      client.release();
      await pool.end();
      process.exit(0);
    }

    // Hash the password
    console.log('🔐 Hashing password...');
    const pwHash = await bcrypt.hash(TEST_USER.password, SALT_ROUNDS);
    console.log('✅ Password hashed\n');

    // Create the user
    console.log('👤 Creating test user...');
    const result = await client.query(
      'INSERT INTO users (email, pw_hash) VALUES ($1, $2) RETURNING id, email, created_at',
      [TEST_USER.email, pwHash]
    );

    const user = result.rows[0];

    console.log('\n✅ Test user created successfully!\n');
    console.log('═══════════════════════════════════════════════════');
    console.log('  TEST USER CREDENTIALS');
    console.log('═══════════════════════════════════════════════════');
    console.log(`  Email:    ${user.email}`);
    console.log(`  Password: ${TEST_USER.password}`);
    console.log(`  User ID:  ${user.id}`);
    console.log(`  Created:  ${user.created_at}`);
    console.log('═══════════════════════════════════════════════════\n');

    console.log('📝 You can now use these credentials to:');
    console.log('   - Log in to the JudgeMind app');
    console.log('   - Test API endpoints with tools like Postman/curl');
    console.log('   - Run automated tests\n');

    client.release();
  } catch (error) {
    console.error('❌ Error creating test user:', error.message);
    if (error.code === '23505') {
      console.error('   A user with this email already exists.');
    }
    process.exit(1);
  } finally {
    await pool.end();
  }
}

createTestUser();
