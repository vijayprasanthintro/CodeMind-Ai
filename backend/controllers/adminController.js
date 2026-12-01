const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const User = require('../models/User');
const {
  getPlatformSummary,
  listUsers,
  getUserDetail,
  updateUser,
  listAdminActivity,
  listAuditLogs,
  listPlatformProjects,
  listPlatformAnalysis,
  getPlatformAnalytics,
  recordAudit,
  getAdminProject,
  setProjectArchived,
  deleteUserAccount
} = require('../services/adminService');
const { getAiUsage, getSystemHealth, getSecurityPosture } = require('../services/adminUsageService');
const { trackEvent } = require('../services/activityService');
const { getAdminTheme, updatePlatformTheme, resetPlatformTheme } = require('../services/themeService');

const session = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: req.user.toPublicJSON() } });
});

const summary = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await getPlatformSummary() });
});

const aiUsage = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await getAiUsage() });
});

const systemHealth = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await getSystemHealth() });
});

const security = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await getSecurityPosture() });
});

const users = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await listUsers(req.query) });
});

const userDetail = asyncHandler(async (req, res) => {
  const user = await getUserDetail(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  res.json({ success: true, data: { user } });
});

const updateUserRole = asyncHandler(async (req, res) => {
  const targetId = String(req.params.id);
  const selfId = String(req.user._id);

  if (targetId === selfId && req.body.isActive === false) {
    throw ApiError.badRequest('You cannot deactivate your own admin account');
  }
  if (targetId === selfId && req.body.role && req.body.role !== 'admin') {
    throw ApiError.badRequest('You cannot remove your own admin role');
  }

  const target = await User.findById(targetId);
  if (!target) throw ApiError.notFound('User not found');
  const demoting = typeof req.body.role === 'string' && req.body.role !== 'admin' && target.role === 'admin';
  const deactivating = req.body.isActive === false && target.isActive && target.role === 'admin';
  if (demoting || deactivating) {
    const admins = await User.countDocuments({ role: 'admin', isActive: true });
    if (admins <= 1) {
      throw ApiError.badRequest('At least one active administrator must remain');
    }
  }

  const updated = await updateUser(targetId, req.body);
  if (!updated) throw ApiError.notFound('User not found');

  const metadata = {};
  if (req.body.role) metadata.role = req.body.role;
  if (typeof req.body.isActive === 'boolean') metadata.isActive = req.body.isActive;

  await Promise.all([
    recordAudit({
      admin: req.user,
      action: 'user.updated',
      targetUser: targetId,
      summary: `Updated ${updated.email}`,
      metadata
    }),
    trackEvent({
      user: req.user._id,
      category: 'admin',
      type: 'admin.user.updated',
      status: 'success',
      message: `Updated account ${updated.email}`,
      metadata: { role: metadata.role, status: String(metadata.isActive ?? '') }
    })
  ]);

  res.json({ success: true, data: { user: updated } });
});

const activity = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await listAdminActivity(req.query) });
});

const auditLogs = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await listAuditLogs(req.query) });
});

const projects = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await listPlatformProjects(req.query) });
});

const projectDetail = asyncHandler(async (req, res) => {
  const project = await getAdminProject(req.params.id);
  res.json({ success: true, data: { project } });
});

const archiveProject = asyncHandler(async (req, res) => {
  if (typeof req.body.archived !== 'boolean') {
    throw ApiError.badRequest('archived must be a boolean');
  }
  const project = await setProjectArchived(req.params.id, req.body.archived, req.user);
  res.json({ success: true, data: { project } });
});

const deleteUser = asyncHandler(async (req, res) => {
  if (req.body.confirm !== 'DELETE') {
    throw ApiError.badRequest('Send confirm: DELETE to delete this account');
  }
  const data = await deleteUserAccount(req.user, req.params.id);
  res.json({ success: true, data });
});

const analysis = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await listPlatformAnalysis(req.query) });
});

const analytics = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getPlatformAnalytics(req.query) });
});

const platformSettings = asyncHandler(async (_req, res) => {
  const theme = await getAdminTheme();
  res.json({
    success: true,
    data: {
      theme: {
        preset: theme.preset,
        activeTheme: theme.activeTheme,
        label: theme.label,
        updatedAt: theme.updatedAt
      },
      capabilities: {
        designStudio: true,
        userManagement: true,
        auditLog: true,
        platformAnalytics: true
      }
    }
  });
});

const designSettings = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await getAdminTheme() });
});

const updateDesign = asyncHandler(async (req, res) => {
  const current = await getAdminTheme();
  const theme = await updatePlatformTheme({
    preset: req.body.preset || current.preset,
    tokens: req.body.tokens,
    mode: req.body.mode,
    updatedBy: req.user._id
  });

  await Promise.all([
    recordAudit({
      admin: req.user,
      action: 'design.updated',
      summary: `Applied ${theme.label} theme`,
      metadata: { preset: theme.preset, mode: req.body.mode || 'all' }
    }),
    trackEvent({
      user: req.user._id,
      category: 'admin',
      type: 'admin.design.updated',
      message: `Applied ${theme.label} theme`,
      metadata: { method: req.body.mode || 'preset' }
    })
  ]);

  res.json({ success: true, data: { theme } });
});

const resetDesign = asyncHandler(async (req, res) => {
  const theme = await resetPlatformTheme(req.user._id);
  await Promise.all([
    recordAudit({
      admin: req.user,
      action: 'design.reset',
      summary: 'Reset platform theme to defaults'
    }),
    trackEvent({
      user: req.user._id,
      category: 'admin',
      type: 'admin.design.reset',
      message: 'Reset platform theme'
    })
  ]);
  res.json({ success: true, data: { theme } });
});

module.exports = {
  session,
  summary,
  aiUsage,
  systemHealth,
  security,
  users,
  userDetail,
  updateUserRole,
  deleteUser,
  activity,
  auditLogs,
  projects,
  projectDetail,
  archiveProject,
  analysis,
  analytics,
  platformSettings,
  designSettings,
  updateDesign,
  resetDesign
};
