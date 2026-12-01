#!/usr/bin/env node
/**
 * Secure one-time administrator bootstrap/promotion.
 *
 * Never creates a hardcoded credential and never prints a password.
 * Supply values through environment variables or a hidden interactive prompt.
 *
 * Environment variables:
 *   ADMIN_EMAIL                    Required
 *   ADMIN_PASSWORD                 Required only when creating an account
 *   ADMIN_NAME                     Optional for a new account
 *   CONFIRM_ADMIN_BOOTSTRAP=yes    Required for every change
 *   OVERWRITE_ADMIN_PASSWORD=yes   Required to replace an existing password
 *   ALLOW_ADDITIONAL_ADMIN=yes     Required when another active admin exists
 *
 * PowerShell example:
 *   $env:ADMIN_EMAIL = "admin@example.com"
 *   $env:ADMIN_PASSWORD = "<your-strong-password>"
 *   $env:CONFIRM_ADMIN_BOOTSTRAP = "yes"
 *   npm run admin:bootstrap
 */
const readline = require('readline');
const mongoose = require('mongoose');
const env = require('../config/env');
const User = require('../models/User');

const YES = 'yes';

function safeHost(uri) {
  try {
    const normalized = String(uri).replace(/^mongodb\+srv:\/\//, 'mongodb://');
    return new URL(normalized).host || 'configured MongoDB';
  } catch (error) {
    return 'configured MongoDB';
  }
}

function ask(prompt, hidden = false) {
  return new Promise((resolve) => {
    const input = process.stdin;
    const output = process.stdout;
    const rl = readline.createInterface({ input, output, terminal: true });

    if (hidden && typeof rl._writeToOutput === 'function') {
      rl._writeToOutput = (text) => {
        if (text.includes('\n')) output.write(text);
        else output.write('*'.repeat(Math.max(text.length, 0)));
      };
    }

    rl.question(prompt, (answer) => {
      rl.close();
      resolve(String(answer || '').trim());
    });
  });
}

async function resolveOptions() {
  const interactive = Boolean(process.stdin.isTTY) || process.env.ADMIN_INTERACTIVE === YES;

  let email = String(process.env.ADMIN_EMAIL || process.argv[2] || '').trim().toLowerCase();
  const name = String(process.env.ADMIN_NAME || '').trim();
  let password = process.env.ADMIN_PASSWORD || '';

  if (!email && interactive) {
    console.log('Leave ADMIN_PASSWORD unset and enter it at the hidden prompt.');
    const promptedEmail = await ask('Administrator email: ');
    if (!promptedEmail) throw new Error('Administrator email is required');
    email = promptedEmail.toLowerCase();
  }
  if (!email) {
    throw new Error('ADMIN_EMAIL (or an email argument) is required');
  }

  if (!password && interactive) {
    password = await ask('Administrator password (hidden): ', true);
  }

  let confirmed = process.env.CONFIRM_ADMIN_BOOTSTRAP === YES;
  if (!confirmed && interactive) {
    confirmed = (await ask('Type "yes" to confirm administrator changes: ')).toLowerCase() === YES;
  }
  if (!confirmed) {
    throw new Error('Refusing to change administrator access without CONFIRM_ADMIN_BOOTSTRAP=yes');
  }

  return { email, name, password };
}

async function main() {
  const { email, name, password } = await resolveOptions();
  const allowAdditional = process.env.ALLOW_ADDITIONAL_ADMIN === YES;
  const overwritePassword = process.env.OVERWRITE_ADMIN_PASSWORD === YES;

  console.log(`Connecting to ${safeHost(env.mongoUri)}`);
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 15000, maxPoolSize: 5 });

  const existingAdmins = await User.countDocuments({ role: 'admin', isActive: true });
  if (existingAdmins > 0 && !allowAdditional) {
    throw new Error(
      'An active administrator already exists. Set ALLOW_ADDITIONAL_ADMIN=yes only if you intend to add another administrator.'
    );
  }

  const user = await User.findOne({ email });
  if (!user) {
    if (!password) throw new Error('ADMIN_PASSWORD is required to create the first administrator');
    await User.create({
      name: name || 'CodeMind Administrator',
      email,
      passwordHash: password,
      role: 'admin',
      isActive: true
    });
    console.log(`Created active administrator: ${email}`);
    return;
  }

  const isAlreadyAdmin = user.role === 'admin' && user.isActive;
  if (password && !overwritePassword) {
    throw new Error(
      'Refusing to overwrite an existing password. Set OVERWRITE_ADMIN_PASSWORD=yes only if you explicitly authorize it.'
    );
  }

  if (isAlreadyAdmin && !password) {
    console.log(`${email} is already an active administrator. Nothing changed.`);
    return;
  }

  user.role = 'admin';
  user.isActive = true;
  if (password) user.passwordHash = password;
  await user.save();

  console.log(
    password
      ? `Promoted ${email} to active administrator and updated the password.`
      : `Promoted ${email} to active administrator. The existing password was preserved.`
  );
}

main()
  .catch((error) => {
    console.error(`Administrator bootstrap failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => {});
  });
