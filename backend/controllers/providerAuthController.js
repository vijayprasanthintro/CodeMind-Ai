const User = require('../models/User');
const env = require('../config/env');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const { randomToken } = require('../utils/crypto');
const { signAccessToken, cookieName, cookieOptions } = require('../utils/token');
const { getOrCreateSettings } = require('../services/settingsService');
const { trackEvent } = require('../services/activityService');
const { createOAuthState, verifyOAuthState } = require('../services/oauthStateService');
const {
  isConfigured: googleConfigured,
  buildGoogleAuthorizeUrl,
  exchangeGoogleCode,
  fetchGoogleProfile
} = require('../services/googleOAuthService');
const {
  isConfigured: githubConfigured,
  buildGitHubAuthorizeUrl,
  exchangeGitHubCode,
  fetchGitHubLoginProfile
} = require('../services/githubLoginService');

const ID_FIELDS = { google: 'googleId', github: 'githubId' };
const LABELS = { google: 'Google', github: 'GitHub' };

function frontendBase() {
  return String(env.frontendUrl).replace(/\/+$/, '');
}

function redirectError(res, message) {
  const safeMessage = String(message || 'Sign-in failed')
    .replace(/[\r\n]/g, ' ')
    .slice(0, 120);
  return res.redirect(`${frontendBase()}/login?auth=error&message=${encodeURIComponent(safeMessage)}`);
}

function redirectSuccess(res, provider) {
  return res.redirect(`${frontendBase()}/login?auth=success&provider=${provider}`);
}

function providerErrorLabel(provider, error) {
  const value = String(error || '');
  if (value === 'access_denied') return `${LABELS[provider]} sign-in was cancelled.`;
  if (value === 'consent_required') return `${LABELS[provider]} sign-in requires your consent.`;
  if (value === 'server_error' || value === 'temporarily_unavailable') {
    return `${LABELS[provider]} sign-in is temporarily unavailable.`;
  }
  return `${LABELS[provider]} sign-in could not be completed.`;
}

function failureMessage(error, provider) {
  const message = String(error?.message || '');
  if (/not verified/i.test(message)) {
    return provider === 'google'
      ? 'Google email is not verified'
      : 'GitHub account has no verified email address to use for sign-in';
  }
  if (/no verified email/i.test(message)) {
    return 'GitHub account has no verified email address to use for sign-in';
  }
  if (/inactive/i.test(message)) return 'This account is inactive';
  if (/different account/i.test(message)) {
    return 'This provider account is linked to a different account';
  }
  return `${LABELS[provider]} sign-in failed. Please try again.`;
}

function normalizeProfile(provider, profile) {
  const providerId = String(profile?.id || '');
  const email = String(profile?.email || '')
    .trim()
    .toLowerCase();
  if (!providerId || !email) throw ApiError.badRequest('Provider profile is missing identity information');

  let name = String(profile.name || profile.username || email.split('@')[0] || '')
    .trim()
    .slice(0, 60);
  if (name.length < 2) name = `${email.split('@')[0]} User`.slice(0, 60);

  return {
    providerId,
    email,
    name,
    avatarUrl: String(profile.avatarUrl || '')
      .trim()
      .slice(0, 2048),
    emailVerified: profile.emailVerified === true
  };
}

/**
 * Finds the provider owner, links by verified email when safe, or creates an
 * OAuth-only user. Existing password accounts are preserved by email.
 */
async function resolveOAuthUser(provider, profile) {
  const idField = ID_FIELDS[provider];
  const { providerId, email, name, avatarUrl, emailVerified } = normalizeProfile(provider, profile);

  let user = await User.findOne({ [idField]: providerId });
  if (user) {
    if (!user.isActive) throw ApiError.forbidden('This account is inactive');
    const updates = {};
    if (!user.emailVerified && emailVerified) updates.emailVerified = true;
    if (!user.avatarUrl && avatarUrl) updates.avatarUrl = avatarUrl;
    if (Object.keys(updates).length) {
      Object.assign(user, updates);
      await user.save();
    }
    return user;
  }

  const byEmail = await User.findOne({ email });
  if (byEmail) {
    if (!byEmail.isActive) throw ApiError.forbidden('This account is inactive');
    const claimedByOther = await User.findOne({ [idField]: providerId, _id: { $ne: byEmail._id } });
    if (claimedByOther) throw ApiError.conflict('This provider account is linked to a different account');

    const updates = { $set: { [idField]: providerId } };
    if (!byEmail.emailVerified && emailVerified) updates.$set.emailVerified = true;
    if (!byEmail.avatarUrl && avatarUrl) updates.$set.avatarUrl = avatarUrl;

    user = await User.findOneAndUpdate(
      { _id: byEmail._id, $or: [{ [idField]: null }, { [idField]: { $exists: false } }] },
      updates,
      { new: true }
    );
    if (user) return user;

    // Another request may have won the race: only accept it if it is the same user.
    const winner = await User.findOne({ [idField]: providerId });
    if (winner && String(winner._id) === String(byEmail._id)) return winner;
    throw ApiError.conflict('This provider account is linked to a different account');
  }

  try {
    user = await User.create({
      name,
      email,
      // OAuth-only accounts cannot be password-guessed; bcrypt hashing happens in the model hook.
      passwordHash: randomToken(32),
      [idField]: providerId,
      emailVerified,
      avatarUrl
    });
  } catch (error) {
    if (error?.code === 11000) {
      user = await User.findOne({ [idField]: providerId });
      if (!user) {
        const existing = await User.findOne({ email });
        if (existing && !existing.isActive) throw ApiError.forbidden('This account is inactive');
        if (existing && !existing[idField]) {
          existing[idField] = providerId;
          if (!existing.emailVerified && emailVerified) existing.emailVerified = true;
          if (!existing.avatarUrl && avatarUrl) existing.avatarUrl = avatarUrl;
          await existing.save();
          return existing;
        }
        throw ApiError.conflict('This email is already in use. Sign in with your existing account first.');
      }
    } else {
      throw error;
    }
  }

  return user;
}

async function handleCallback(req, res, provider) {
  const errorParam = typeof req.query.error === 'string' ? req.query.error : '';
  if (errorParam) return redirectError(res, providerErrorLabel(provider, errorParam));

  const code = typeof req.query.code === 'string' ? req.query.code : '';
  if (!code) return redirectError(res, 'Missing authorization code');

  try {
    verifyOAuthState(req.query.state, provider);
  } catch (error) {
    return redirectError(res, 'Invalid or expired sign-in state. Please try again.');
  }

  try {
    const accessToken =
      provider === 'google' ? await exchangeGoogleCode(code) : await exchangeGitHubCode(code);
    const profile =
      provider === 'google'
        ? await fetchGoogleProfile(accessToken)
        : await fetchGitHubLoginProfile(accessToken);
    const user = await resolveOAuthUser(provider, profile);

    if (!user.isActive) throw ApiError.forbidden('This account is inactive');

    await getOrCreateSettings(user._id);
    user.lastLoginAt = new Date();
    await user.save();

    await trackEvent({
      user: user._id,
      category: 'auth',
      type: 'auth.login',
      message: `Signed in with ${LABELS[provider]}`,
      metadata: { provider }
    });

    // Only the httpOnly cookie carries the token; it is never placed in the URL.
    res.cookie(cookieName, signAccessToken(user), cookieOptions());
    return redirectSuccess(res, provider);
  } catch (error) {
    logger.warn(`[oauth] ${provider} callback failed: ${error?.message || error}`);
    return redirectError(res, failureMessage(error, provider));
  }
}

const googleStart = asyncHandler(async (req, res) => {
  if (!googleConfigured()) {
    return redirectError(res, 'Google sign-in is not configured on this server');
  }
  const state = createOAuthState('google');
  res.set('Cache-Control', 'no-store');
  return res.redirect(buildGoogleAuthorizeUrl(state));
});

const googleCallback = asyncHandler(async (req, res) => handleCallback(req, res, 'google'));

const githubStart = asyncHandler(async (req, res) => {
  if (!githubConfigured()) {
    return redirectError(res, 'GitHub sign-in is not configured on this server');
  }
  const state = createOAuthState('github');
  res.set('Cache-Control', 'no-store');
  return res.redirect(buildGitHubAuthorizeUrl(state));
});

const githubCallback = asyncHandler(async (req, res) => handleCallback(req, res, 'github'));

module.exports = {
  googleStart,
  googleCallback,
  githubStart,
  githubCallback
};
